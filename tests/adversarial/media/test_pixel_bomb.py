"""Pruebas adversariales: Prevención de pixel bombs y bombas de descompresión (ADR-0007 / FR-006 / FR-007).

Valida los umbrales numéricos cuantitativos establecidos en ADR-0007:
- Ancho máx: 8192 px
- Alto máx: 8192 px
- Resolución total máx: 32 MP (33,554,432 px)
- Tamaño máx archivo: 25 MB (26,214,400 bytes)
- Ratio descompresión máx: 100:1 (aborto en streaming)
- Frames animados máx: 300 frames
- Profundidad de color máx: 16 bits por canal
"""
from __future__ import annotations

import io
import zlib
import pytest

from tests.adversarial.adversarial_fixtures import create_decompression_bomb, create_pixel_bomb_bmp


class MediaLimitsValidator:
    """Implementación de referencia del contrato ADR-0007 para streaming audit."""

    MAX_WIDTH = 8192
    MAX_HEIGHT = 8192
    MAX_MEGAPIXELS = 33_554_432
    MAX_FILE_BYTES = 26_214_400  # 25 MB exactos
    MAX_DECOMPRESSION_RATIO = 100.0
    MAX_FRAMES = 300
    MAX_BITS_PER_CHANNEL = 16

    @classmethod
    def validate_dimensions(cls, width: int, height: int) -> None:
        if width > cls.MAX_WIDTH or height > cls.MAX_HEIGHT:
            raise ValueError(f"Dimensiones ({width}x{height}) exceden el límite de {cls.MAX_WIDTH}x{cls.MAX_HEIGHT} px.")
        total_mp = width * height
        if total_mp > cls.MAX_MEGAPIXELS:
            raise ValueError(f"Resolución ({total_mp} px) excede el máximo de {cls.MAX_MEGAPIXELS} px (32 MP).")

    @classmethod
    def validate_file_size(cls, size_bytes: int) -> None:
        if size_bytes > cls.MAX_FILE_BYTES:
            raise ValueError(f"Tamaño de archivo ({size_bytes} bytes) excede el límite de 25 MB.")

    @classmethod
    def decompress_streaming_safely(cls, compressed_data: bytes) -> bytes:
        """Descomprime en modo streaming vigilando el ratio de descompresión; aborta si supera 100:1."""
        decompressor = zlib.decompressobj()
        out_chunks: list[bytes] = []
        total_decompressed = 0
        comp_len = max(len(compressed_data), 1)

        # Leer en bloques de 64 KB
        chunk_size = 65536
        for offset in range(0, len(compressed_data), chunk_size):
            chunk = compressed_data[offset : offset + chunk_size]
            decompressed_chunk = decompressor.decompress(chunk)
            if decompressed_chunk:
                total_decompressed += len(decompressed_chunk)
                current_ratio = total_decompressed / comp_len
                if current_ratio > cls.MAX_DECOMPRESSION_RATIO:
                    raise ValueError(f"Bomba de descompresión detectada: ratio {current_ratio:.1f}:1 excede límite 100:1.")
                out_chunks.append(decompressed_chunk)

        final_chunk = decompressor.flush()
        if final_chunk:
            total_decompressed += len(final_chunk)
            if (total_decompressed / comp_len) > cls.MAX_DECOMPRESSION_RATIO:
                raise ValueError("Bomba de descompresión detectada en vaciado final.")
            out_chunks.append(final_chunk)

        return b"".join(out_chunks)

    @classmethod
    def validate_animated_frames(cls, frame_count: int) -> None:
        if frame_count > cls.MAX_FRAMES:
            raise ValueError(f"Número de frames ({frame_count}) supera el límite de {cls.MAX_FRAMES}.")

    @classmethod
    def validate_color_depth(cls, bits_per_channel: int) -> None:
        if bits_per_channel > cls.MAX_BITS_PER_CHANNEL:
            raise ValueError(f"Profundidad de color ({bits_per_channel} bpc) excede el máximo de {cls.MAX_BITS_PER_CHANNEL} bits/canal.")


def test_pixel_bomb_width_height_boundary():
    """Valida rechazo de anchos o altos superiores a 8192 px."""
    # Límites exactos respetando el techo de 32 MP (8192 x 4096 = 33,554,432 px)
    MediaLimitsValidator.validate_dimensions(8192, 4096)  # Válido
    MediaLimitsValidator.validate_dimensions(4096, 8192)  # Válido

    with pytest.raises(ValueError) as exc:
        MediaLimitsValidator.validate_dimensions(8193, 100)
    assert "8192" in str(exc.value)

    with pytest.raises(ValueError) as exc:
        MediaLimitsValidator.validate_dimensions(100, 8193)
    assert "8192" in str(exc.value)


def test_megapixels_limit_boundary():
    """Valida rechazo de imágenes que excedan 32 MP (33,554,432 px)."""
    # 8000 x 4000 = 32,000,000 px <= 33,554,432 px (Válido)
    MediaLimitsValidator.validate_dimensions(8000, 4000)

    # 8192 x 4100 = 33,587,200 px > 33,554,432 px (Inválido)
    with pytest.raises(ValueError) as exc:
        MediaLimitsValidator.validate_dimensions(8192, 4100)
    assert "32 MP" in str(exc.value)


def test_file_size_boundary():
    """Valida rechazo de archivos que superen 25 MB."""
    MediaLimitsValidator.validate_file_size(26_214_400)  # Exactamente 25 MB -> Válido

    with pytest.raises(ValueError) as exc:
        MediaLimitsValidator.validate_file_size(26_214_401)  # 25 MB + 1 byte -> Rechazado
    assert "25 MB" in str(exc.value)


def test_decompression_bomb_ratio_abortion():
    """Valida que una bomba zlib con ratio superior a 100:1 sea abortada de inmediato en streaming."""
    # Comprimir 2 MB de ceros (altamente compresible, ~2 KB) -> ratio ~1000:1
    payload = b"\x00" * (2 * 1024 * 1024)
    compressed = zlib.compress(payload, level=9)
    actual_ratio = len(payload) / len(compressed)
    assert actual_ratio > 100.0, f"Ratio generado: {actual_ratio}"

    with pytest.raises(ValueError) as exc:
        MediaLimitsValidator.decompress_streaming_safely(compressed)
    assert "Bomba de descompresión" in str(exc.value)


def test_animated_frames_boundary():
    """Valida rechazo de medios animados con más de 300 fotogramas."""
    MediaLimitsValidator.validate_animated_frames(300)  # Válido

    with pytest.raises(ValueError) as exc:
        MediaLimitsValidator.validate_animated_frames(301)  # Inválido
    assert "300" in str(exc.value)


def test_color_depth_boundary():
    """Valida rechazo de profundidades de color superiores a 16 bpc."""
    MediaLimitsValidator.validate_color_depth(16)  # Válido

    with pytest.raises(ValueError) as exc:
        MediaLimitsValidator.validate_color_depth(24)  # Inválido
    assert "16 bits/canal" in str(exc.value)
