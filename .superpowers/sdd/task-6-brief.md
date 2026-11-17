# Task 6: Encapsular SDK de Cloudinary como Anti-Corruption Layer Inmutable (ACT-007)

## Files:
- Modify: `backend/api/app/services/cloudinary_service.py`
- Modify: `backend/api/app/routers/admin/catalog.py` (callers of upload/delete)
- Test: `backend/api/tests/test_cloudinary_service.py` (create)

## Requirements:
1. In `backend/api/app/services/cloudinary_service.py`:
   - Define frozen Value Objects:
     ```python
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
     ```
   - In `CloudinaryService.__init__`:
     Do NOT call `cloudinary.config(...)` globally!
     Store `self._cloud_name = cloud_name`, `self._api_key = api_key`, `self._api_secret = api_secret`, `self._secure = True`.
   - In `upload(file_data: bytes, folder: str = "zaven") -> MediaAssetRead`:
     Pass credentials directly into `cloudinary.uploader.upload(..., cloud_name=self._cloud_name, api_key=self._api_key, api_secret=self._api_secret, secure=self._secure)`.
     Return `MediaAssetRead(...)`.
   - In `delete(public_id: str) -> MediaAssetDeleteResult`:
     Pass credentials directly into `cloudinary.uploader.destroy(..., cloud_name=self._cloud_name, api_key=self._api_key, api_secret=self._api_secret, secure=self._secure)`.
     Return `MediaAssetDeleteResult(...)`.
2. In `backend/api/app/routers/admin/catalog.py`:
   - Update `upload_media`:
     `upload_res = cloud_svc.upload(content, folder="zaven")`
     `row = await insert_row(conn, "media_assets", { "storage_key": upload_res.storage_key, "mime_type": mime, "width_px": upload_res.width, "height_px": upload_res.height, "byte_size": len(content), "checksum_sha256": checksum, "alt_text": clean_alt if not is_decorative else None, "is_decorative": is_decorative })`
     `return {**row, "public_url": upload_res.public_url}`
   - Update `delete_media_asset`:
     `cloud_svc.delete(asset["storage_key"])`

## TDD Steps:
1. Create `backend/api/tests/test_cloudinary_service.py`:
```python
from unittest.mock import patch
import pytest
from pydantic import ValidationError
from backend.api.app.services.cloudinary_service import CloudinaryService, MediaAssetRead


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
        mock_upload.assert_called_once()
        kwargs = mock_upload.call_args[1]
        assert kwargs["cloud_name"] == "zaven_test"
        assert kwargs["api_key"] == "123"

    with pytest.raises(ValidationError):
        asset.public_url = "https://hacked.com/img.jpg"
```
2. Verify RED test:
`pytest backend/api/tests/test_cloudinary_service.py -v`
3. Apply changes in `backend/api/app/services/cloudinary_service.py` and `backend/api/app/routers/admin/catalog.py`.
4. Verify GREEN test:
`pytest backend/api/tests/test_cloudinary_service.py -v`
`pytest backend/api/tests/ -m "not e2e" -q`
5. Do NOT execute git commit or git push. Leave changes in working tree.
