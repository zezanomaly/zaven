"""Módulo de seguridad multimedia: Confinamiento de rutas, validación sintáctica,
escritura atómica, detección de tipos MIME y desinfección de archivos vectoriales SVG.

Conforme a ZAV-SEC-01 (Path Traversal), ZAV-SEC-02 (Stored XSS) y ZAV-SEC-05 (Confinamiento estricto).
"""
from __future__ import annotations

import hashlib
import io
import logging
import os
import re
import urllib.parse
import uuid
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any

from .errors import InvalidPathError, StorageKeyConflictError, UnsupportedMediaTypeError

log = logging.getLogger("zaven.media_security")

# FR-002: minúsculas, dígitos, punto, guion bajo y guion medio. Separador / únicamente.
STORAGE_KEY_PATTERN = re.compile(r"^[a-z0-9._-]+(\/[a-z0-9._-]+)*$")
MAX_STORAGE_KEY_LENGTH = 255

ALLOWED_MEDIA_MIMES = {
    "image/webp",
    "image/png",
    "image/jpeg",
    "image/avif",
    "image/svg+xml",
}


def validate_storage_key(raw_key: str) -> str:
    """
    Valida sintáctica y semánticamente la clave de almacenamiento antes de cualquier interacción con disco.
    Aplica decodificación recursiva de percent-encoding (hasta 3 iteraciones),
    normalización de separadores y verificación regex estricta.
    Lanza InvalidPathError (HTTP 400) ante cualquier anomalía.
    """
    if not raw_key or not isinstance(raw_key, str):
        raise InvalidPathError("Ruta de archivo no permitida.")

    # 1. Decodificación recursiva de percent-encoding (máx 3 pasadas para neutralizar doble/triple encoding)
    curr = raw_key
    for _ in range(3):
        unquoted = urllib.parse.unquote(curr)
        if unquoted == curr:
            break
        curr = unquoted

    # 2. Normalización de separadores Windows / POSIX
    curr = curr.replace("\\", "/")

    # 3. Detección temprana de letras de unidad Windows (ej. C:, D:) o dos puntos
    if re.match(r"^[a-zA-Z]:", curr) or ":" in curr:
        raise InvalidPathError("Ruta de archivo no permitida.")

    # 4. Prohibición de rutas absolutas, secuencias de escape y separadores iniciales/finales
    if curr.startswith("/") or curr.endswith("/") or ".." in curr:
        raise InvalidPathError("Ruta de archivo no permitida.")

    # 5. Longitud máxima
    if len(curr) > MAX_STORAGE_KEY_LENGTH:
        raise InvalidPathError("Ruta de archivo no permitida.")

    # 6. Validación de componentes individuales (sin componentes vacíos ni ocultos que inicien con punto)
    parts = curr.split("/")
    for part in parts:
        if not part or part.startswith("."):
            raise InvalidPathError("Ruta de archivo no permitida.")

    # 7. Coincidencia regex estricta
    if not STORAGE_KEY_PATTERN.match(curr):
        raise InvalidPathError("Ruta de archivo no permitida.")

    return curr


def resolve_canonical_media_path(base_dir: Path, storage_key: str) -> Path:
    """
    Resuelve la ruta canónica en disco y verifica que esté estrictamente confinada
    dentro del directorio base de almacenamiento (realpath prefix-match).
    Lanza InvalidPathError (HTTP 400) si se detecta escape o la ruta está fuera del contenedor.
    """
    clean_key = validate_storage_key(storage_key)
    base_resolved = base_dir.resolve()
    target_resolved = (base_resolved / clean_key).resolve()

    try:
        common = os.path.commonpath([str(target_resolved), str(base_resolved)])
    except ValueError:
        # En Windows: unidades distintas disparan ValueError
        raise InvalidPathError("Ruta de archivo no permitida.")

    if common != str(base_resolved) or target_resolved == base_resolved:
        raise InvalidPathError("Ruta de archivo no permitida.")

    return target_resolved


def detect_mime_type(content: bytes) -> str | None:
    """
    Detecta el tipo MIME real mediante análisis de magic bytes (inspección de cabecera binaria).
    Soporta: webp, png, jpeg, avif, svg+xml.
    """
    if not content or len(content) < 4:
        return None

    # PNG: \x89PNG\r\n\x1a\n
    if content.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"

    # JPEG: \xff\xd8\xff
    if content.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"

    # WEBP: RIFF....WEBP
    if len(content) >= 12 and content[:4] == b"RIFF" and content[8:12] == b"WEBP":
        return "image/webp"

    # AVIF: ....ftypavif o ....ftypavis
    if len(content) >= 12 and content[4:8] == b"ftyp" and content[8:12] in (b"avif", b"avis"):
        return "image/avif"

    # SVG: inspección de los primeros 512 bytes buscando <?xml y/o <svg
    sample = content[:512].lstrip(b"\xef\xbb\xbf \t\r\n")
    sample_lower = sample.lower()

    # Descartar explícitamente documentos HTML y texto genérico
    if sample_lower.startswith(b"<!doctype html") or sample_lower.startswith(b"<html"):
        return None

    if sample_lower.startswith(b"<?xml"):
        if b"<svg" in sample_lower:
            return "image/svg+xml"
        return None

    if sample_lower.startswith(b"<svg"):
        return "image/svg+xml"

    if sample_lower.startswith(b"<!--"):
        after_comment = re.sub(rb"^<!--.*?-->\s*", b"", sample_lower, flags=re.DOTALL)
        if after_comment.startswith(b"<svg"):
            return "image/svg+xml"

    return None


def sanitize_svg(content: bytes | str) -> bytes:
    """
    Desinfecta un documento XML/SVG eliminando:
    - Elementos <script> y su contenido
    - Atributos de evento inline (on*)
    - Esquemas de enlace no permitidos (javascript:, data:text/html, etc.)
    - Referencias a fuentes y recursos externos (<use>, <image>, etc.)
    - Declaraciones de hoja de estilo externa (<?xml-stylesheet?>)
    Retorna los bytes UTF-8 del SVG desinfectado y seguro.
    Lanza UnsupportedMediaTypeError si el archivo no es un XML/SVG válido.
    """
    if isinstance(content, str):
        raw_text = content
    else:
        try:
            raw_text = content.decode("utf-8")
        except UnicodeDecodeError:
            try:
                raw_text = content.decode("utf-8-sig")
            except Exception as exc:
                raise UnsupportedMediaTypeError("Archivo SVG con codificación inválida.") from exc

    # 1. Neutralizar procesamiento de hojas de estilo externas <?xml-stylesheet ... ?>
    cleaned_text = re.sub(r"<\?xml-stylesheet\b[^>]*\?>", "", raw_text, flags=re.IGNORECASE)

    # 2. Parseo XML seguro
    try:
        root = ET.fromstring(cleaned_text)
    except Exception as exc:
        raise UnsupportedMediaTypeError("Estructura XML de archivo SVG malformada.") from exc

    def _strip_ns(tag: str) -> str:
        return tag.split("}")[-1] if "}" in tag else tag

    root_tag = _strip_ns(root.tag).lower()
    if root_tag != "svg":
        raise UnsupportedMediaTypeError("El elemento raíz del archivo vectorial debe ser <svg>.")

    # 3. Recorrer árbol y remover elementos maliciosos / atributos no autorizados
    def _clean_element(elem: ET.Element) -> None:
        # Remover hijos no permitidos
        to_remove = []
        for child in list(elem):
            c_tag = _strip_ns(child.tag).lower()
            if c_tag in ("script", "font-face", "font-face-uri", "style"):
                to_remove.append(child)
            elif c_tag in ("use", "image"):
                # Verificar si referencia un archivo remoto
                has_external_ref = False
                for attr_name, attr_val in list(child.attrib.items()):
                    local_attr = _strip_ns(attr_name).lower()
                    if local_attr in ("href", "xlink:href"):
                        val = (attr_val or "").strip().lower()
                        if val.startswith("http://") or val.startswith("https://") or (not val.startswith("#") and not val.startswith("data:image/")):
                            has_external_ref = True
                            break
                if has_external_ref:
                    to_remove.append(child)
                else:
                    _clean_element(child)
            else:
                _clean_element(child)

        for child in to_remove:
            elem.remove(child)

        # Limpiar atributos del elemento
        for attr_name, attr_val in list(elem.attrib.items()):
            local_attr = _strip_ns(attr_name).lower()
            # Remover eventos inline (onload, onclick, onerror, etc.)
            if local_attr.startswith("on"):
                del elem.attrib[attr_name]
                continue

            # Validar enlaces href
            if local_attr in ("href", "xlink:href"):
                val = (attr_val or "").strip().lower()
                if val.startswith("javascript:") or val.startswith("vbscript:") or val.startswith("data:text"):
                    del elem.attrib[attr_name]
                    continue
                if val.startswith("http://") or val.startswith("https://"):
                    del elem.attrib[attr_name]
                    continue

    _clean_element(root)

    # 4. Serializar nuevamente a bytes UTF-8 limpios
    out_io = io.BytesIO()
    tree = ET.ElementTree(root)
    tree.write(out_io, encoding="utf-8", xml_declaration=True)
    return out_io.getvalue()


def store_media_file_atomic(
    base_dir: Path,
    storage_key: str,
    content: bytes,
    operator_id: str | None = None,
) -> tuple[Path, str, int]:
    """
    Guarda atómicamente un archivo multimedia dentro del contenedor base.
    Aplica:
    - Validación canónica contra escapes
    - Comprobación previa de colisiones (HTTP 409 storage_key_conflict si ya existe con sha256 distinto)
    - Deduplicación transparente si ya existe con idéntico sha256
    - Escritura atómica mediante archivo temporal `.tmp.<uuid>` y renombrado en el mismo filesystem
    Retorna tupla: (ruta_final, sha256_hex, tamano_bytes).
    """
    target_path = resolve_canonical_media_path(base_dir, storage_key)
    checksum = hashlib.sha256(content).hexdigest()
    size = len(content)

    if target_path.exists():
        existing_content = target_path.read_bytes()
        existing_checksum = hashlib.sha256(existing_content).hexdigest()
        if existing_checksum != checksum:
            raise StorageKeyConflictError(
                f"Ya existe un activo con el identificador '{storage_key}' y contenido diferente."
            )
        return target_path, checksum, size

    target_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = target_path.parent / f".tmp.{uuid.uuid4().hex}"
    try:
        tmp_path.write_bytes(content)
        os.replace(tmp_path, target_path)
    except Exception:
        if tmp_path.exists():
            try:
                tmp_path.unlink()
            except OSError:
                pass
        raise

    return target_path, checksum, size


def get_media_response_headers(mime_type: str, filename: str) -> dict[str, str]:
    """
    Genera cabeceras seguras obligatorias para la entrega de medios.
    Para SVG: forzado de descarga (attachment), CSP default-src 'none', nosniff, CORP, COEP.
    Para otros medios: nosniff, CORP, inline.
    """
    safe_filename = re.sub(r'["\r\n\\]', "", filename)
    if mime_type == "image/svg+xml":
        return {
            "Content-Security-Policy": "default-src 'none'; sandbox; form-action 'none'; frame-ancestors 'none'; base-uri 'none'",
            "X-Content-Type-Options": "nosniff",
            "Content-Disposition": f'attachment; filename="{safe_filename}"',
            "Cross-Origin-Resource-Policy": "same-origin",
            "Cross-Origin-Embedder-Policy": "require-corp",
            "Content-Type": "image/svg+xml; charset=utf-8",
            "Cache-Control": "public, max-age=86400",
        }

    return {
        "X-Content-Type-Options": "nosniff",
        "Cross-Origin-Resource-Policy": "cross-origin",
        "Content-Disposition": f'inline; filename="{safe_filename}"',
        "Content-Type": mime_type,
        "Cache-Control": "public, max-age=86400",
    }
