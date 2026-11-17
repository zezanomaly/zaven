from unittest.mock import patch
import pytest
from pydantic import ValidationError

try:
    from backend.api.app.services.cloudinary_service import (
        CloudinaryService,
        MediaAssetRead,
        MediaAssetDeleteResult,
    )
except ImportError:
    from app.services.cloudinary_service import (
        CloudinaryService,
        MediaAssetRead,
        MediaAssetDeleteResult,
    )


def test_cloudinary_service_returns_frozen_value_object():
    svc = CloudinaryService(cloud_name="zaven_test", api_key="123", api_secret="abc")

    mock_response = {
        "secure_url": "https://res.cloudinary.com/zaven/image/upload/v1/sample.webp",
        "public_id": "zaven/sample",
        "width": 800,
        "height": 600,
        "bytes": 54321,
        "format": "webp",
    }

    with patch("cloudinary.uploader.upload", return_value=mock_response) as mock_upload:
        asset = svc.upload(b"fake_image_bytes", folder="zaven_test")
        assert isinstance(asset, MediaAssetRead)
        assert asset.public_url == mock_response["secure_url"]
        assert asset.storage_key == "zaven/sample"
        assert asset.width == 800
        assert asset.height == 600
        assert asset.bytes == 54321
        assert asset.format == "webp"
        mock_upload.assert_called_once()
        kwargs = mock_upload.call_args[1]
        assert kwargs["cloud_name"] == "zaven_test"
        assert kwargs["api_key"] == "123"
        assert kwargs["api_secret"] == "abc"
        assert kwargs["secure"] is True

    with pytest.raises(ValidationError):
        asset.public_url = "https://hacked.com/img.jpg"


def test_cloudinary_service_delete_returns_frozen_value_object():
    svc = CloudinaryService(cloud_name="zaven_test", api_key="123", api_secret="abc")

    mock_response = {"result": "ok"}

    with patch("cloudinary.uploader.destroy", return_value=mock_response) as mock_destroy:
        res = svc.delete("zaven/sample")
        assert isinstance(res, MediaAssetDeleteResult)
        assert res.result == "ok"
        mock_destroy.assert_called_once()
        kwargs = mock_destroy.call_args[1]
        assert kwargs["cloud_name"] == "zaven_test"
        assert kwargs["api_key"] == "123"
        assert kwargs["api_secret"] == "abc"
        assert kwargs["secure"] is True

    with pytest.raises(ValidationError):
        res.result = "deleted"
