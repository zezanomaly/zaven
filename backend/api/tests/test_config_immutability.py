import pytest
from pydantic import ValidationError

try:
    from app.config import Settings
except ImportError:
    from backend.api.app.config import Settings


def test_settings_is_immutable():
    settings = Settings(
        database_url_web="postgresql://zaven_web:fake@localhost:5432/zaven",
        database_url_admin="postgresql://zaven_admin:fake@localhost:5432/zaven",
        consent_policy_version="v1.0",
        admin_api_keys="admin:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
    )
    with pytest.raises(ValidationError) as exc_info:
        settings.env = "prod"
    assert "frozen_instance" in str(exc_info.value) or "Instance is frozen" in str(exc_info.value)
