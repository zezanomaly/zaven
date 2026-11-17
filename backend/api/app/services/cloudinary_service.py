"""Servicio de integración con Cloudinary para carga y gestión de imágenes."""
from __future__ import annotations

from typing import Any

import cloudinary.uploader
from pydantic import BaseModel, ConfigDict


class MediaAssetRead(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    public_url: str
    storage_key: str
    width: int
    height: int
    bytes: int
    format: str


class MediaAssetDeleteResult(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    result: str


class CloudinaryService:
    def __init__(self, cloud_name: str, api_key: str, api_secret: str) -> None:
        self._cloud_name = cloud_name
        self._api_key = api_key
        self._api_secret = api_secret
        self._secure = True

    def upload(self, file_data: bytes, folder: str = "zaven") -> MediaAssetRead:
        """Sube un archivo de imagen a Cloudinary aplicando optimizaciones y retorna metadatos."""
        result: dict[str, Any] = cloudinary.uploader.upload(
            file_data,
            folder=folder,
            resource_type="image",
            transformation=[
                {"fetch_format": "auto"},
                {"quality": "auto:good"},
            ],
            cloud_name=self._cloud_name,
            api_key=self._api_key,
            api_secret=self._api_secret,
            secure=self._secure,
        )
        return MediaAssetRead(
            public_url=result["secure_url"],
            storage_key=result["public_id"],
            width=result.get("width", 0),
            height=result.get("height", 0),
            bytes=result.get("bytes", len(file_data)),
            format=result.get("format", ""),
        )

    def delete(self, public_id: str) -> MediaAssetDeleteResult:
        """Elimina un asset de Cloudinary por su public_id (storage_key)."""
        result: dict[str, Any] = cloudinary.uploader.destroy(
            public_id,
            resource_type="image",
            cloud_name=self._cloud_name,
            api_key=self._api_key,
            api_secret=self._api_secret,
            secure=self._secure,
        )
        return MediaAssetDeleteResult(
            result=result.get("result", "ok") if isinstance(result, dict) else str(result),
        )
