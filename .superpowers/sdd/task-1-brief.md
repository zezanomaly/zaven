# Task 1: Congelar la Configuración Global del Sistema (ACT-001)

## Files:
- Modify: `backend/api/app/config.py:23-26`
- Test: `backend/api/tests/test_config_immutability.py`

## Requirements:
Add `frozen=True` to `SettingsConfigDict` in `Settings`:
```python
class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_prefix="ZAVEN_",
        extra="ignore",
        frozen=True,
    )
```

## TDD Steps:
1. Create `backend/api/tests/test_config_immutability.py`:
```python
import pytest
from pydantic import ValidationError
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
```
2. Verify RED test:
`pytest backend/api/tests/test_config_immutability.py -v` (Fails before fix)
3. Apply implementation in `backend/api/app/config.py`.
4. Verify GREEN test:
`pytest backend/api/tests/test_config_immutability.py -v`
`pytest backend/api/tests/ -m "not e2e" -q` (54 passed)
5. Do NOT execute git commit or git push. Leave changes in working tree.
