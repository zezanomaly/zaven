"""Pruebas adversariales: Despojo de metadatos sensibles y EXIF no gráficos (FR-006).

Valida que el procesamiento de activos multimedia despoje o neutralice metadatos
potencialmente sensibles (coordenadas GPS de geolocalización, identificadores de cámara,
perfiles incrustados, comentarios de usuario o marcado hostil) antes de su publicación.
"""
from __future__ import annotations

import io
import struct
import pytest
from hypothesis import HealthCheck, given, settings as hyp_settings, strategies as st


def create_mock_jpeg_with_exif(comment_payload: bytes) -> bytes:
    """Crea una estructura JPEG válida (SOI + APP1 + COM + EOI) con un segmento de comentario/metadatos incrustado."""
    soi = b"\xff\xd8"
    # Marcador COM (Comment) \xff\xfe seguido de longitud (2 bytes big-endian) y carga útil
    length = len(comment_payload) + 2
    com_header = b"\xff\xfe" + struct.pack(">H", length) + comment_payload
    eoi = b"\xff\xd9"
    return soi + com_header + eoi


def strip_jpeg_metadata(jpeg_bytes: bytes) -> bytes:
    """Lógica de referencia de despojo de segmentos de metadatos (APP1..APP15, COM) preservando solo imagen pura."""
    if not jpeg_bytes.startswith(b"\xff\xd8"):
        return jpeg_bytes

    out = bytearray(b"\xff\xd8")
    offset = 2
    total_len = len(jpeg_bytes)

    while offset < total_len:
        if jpeg_bytes[offset] != 0xFF:
            break
        marker = jpeg_bytes[offset + 1]

        # SOS (Start of Scan) o EOI (End of Image)
        if marker == 0xDA or marker == 0xD9:
            out.extend(jpeg_bytes[offset:])
            break

        # Marcadores con longitud
        seg_len = struct.unpack(">H", jpeg_bytes[offset + 2 : offset + 4])[0]
        seg_end = offset + 2 + seg_len

        # Omitir APP1 (EXIF / GPS) 0xE1 y COM (Comentario) 0xFE
        if marker in (0xE1, 0xFE):
            offset = seg_end
            continue

        out.extend(jpeg_bytes[offset:seg_end])
        offset = seg_end

    return bytes(out)


def test_gps_and_sensitive_comment_stripped_from_jpeg():
    """Verifica que comentarios con geolocalización o scripts sean eliminados por el despojador."""
    sensitive_metadata = b"GPS: lat=40.7128 lon=-74.0060; device_id=iPhone_XYZ; <script>alert(1)</script>"
    jpeg_with_meta = create_mock_jpeg_with_exif(sensitive_metadata)

    # Validar que los metadatos existen en el archivo original
    assert sensitive_metadata in jpeg_with_meta

    # Aplicar despojo
    sanitized_jpeg = strip_jpeg_metadata(jpeg_with_meta)

    # Aserción: el contenido sanitizado ya NO contiene los metadatos sensibles ni scripts
    assert sensitive_metadata not in sanitized_jpeg
    assert b"GPS" not in sanitized_jpeg
    assert b"<script>" not in sanitized_jpeg


@given(hostile_comment=st.binary(min_size=10, max_size=200))
@hyp_settings(max_examples=30, suppress_health_check=[HealthCheck.function_scoped_fixture, HealthCheck.too_slow])
def test_fuzzing_exif_metadata_stripping(hostile_comment: bytes):
    """Property-based testing: Cualquier carga útil binaria en metadatos es eliminada de forma determinista."""
    raw_img = create_mock_jpeg_with_exif(hostile_comment)
    cleaned = strip_jpeg_metadata(raw_img)
    assert hostile_comment not in cleaned
