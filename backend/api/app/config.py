"""Configuración por variables de entorno (prefijo ZAVEN_). Sin valores secretos por defecto."""
from __future__ import annotations

import os
from functools import lru_cache
from ipaddress import IPv4Network, IPv6Network, ip_network
from pathlib import Path
from typing import Any, Literal

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


def _read_secret(name: str, secrets_dir: Path) -> str | None:
    path = secrets_dir / name
    if path.is_file():
        try:
            return path.read_text(encoding="utf-8").strip()
        except OSError:
            return None
    return None


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_prefix="ZAVEN_",
        extra="ignore",
        frozen=True,
    )

    env: Literal["dev", "test", "prod"] = "dev"

    # Dos usuarios de base de datos distintos: el público solo ve vistas y llama funciones.
    database_url_web: str = ""
    database_url_admin: str = ""
    pool_min_size: int = Field(1, ge=1)
    pool_max_web: int = Field(10, ge=1)
    pool_max_admin: int = Field(3, ge=1)
    pool_open_timeout_s: float = Field(10.0, ge=1.0, le=60.0)
    pool_open_retries: int = Field(2, ge=0, le=5)
    pool_acquire_timeout_s: float = Field(5.0, ge=0.5, le=30.0)
    statement_timeout_ms: int = Field(5000, ge=100, le=60000)
    idle_in_tx_timeout_ms: int = Field(10000, ge=500, le=120000)

    # Consentimiento (Ley 1581): versión de la política que se muestra al titular.
    consent_policy_version: str = Field(min_length=1, max_length=64)
    confirmation_ttl_hours: int = Field(48, ge=1, le=168)
    frontend_base_url: str = "http://localhost:3000"
    cors_origins: list[str] = []

    # "actor:sha256hex,actor2:sha256hex" (modo legado, solo dev/test)
    admin_api_keys: str = ""

    # Google OAuth 2.0 / OIDC & Sesión HttpOnly
    google_client_id: str = ""
    google_client_secret: str = ""
    google_redirect_uri: str = "http://localhost:8000/auth/google/callback"
    admin_allowed_emails: str = ""
    marketing_allowed_emails: str = ""
    admin_allowed_domain: str = ""
    oauth_state_ttl_seconds: int = 300
    allow_legacy_api_key: bool = False
    session_secret: str = ""

    # Integración Brevo Email Marketing (036-brevo-email-campaigns)
    brevo_api_key: str = ""
    brevo_webhook_secret: str = ""
    brevo_default_list_id: int | None = None
    brevo_outbox_poll_seconds: int = Field(60, ge=0, le=3600)
    min_valid_consent_policy_version: str = ""

    # Cloudinary Object Storage
    cloudinary_cloud_name: str = ""
    cloudinary_api_key: str = ""
    cloudinary_api_secret: str = ""
    api_media_base_url: str = "http://localhost:8000"

    @property
    def is_cloudinary_configured(self) -> bool:
        """Retorna True si existen credenciales válidas y no es el nombre mock por defecto."""
        name = (self.cloudinary_cloud_name or "").strip()
        return bool(
            name
            and name != "zaven_cloudinary"
            and self.cloudinary_api_key
            and self.cloudinary_api_secret
        )

    mail_backend: Literal["console", "smtp"] = "console"
    mail_from: str = "ZAVEN <no-reply@example.com>"
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""

    # Límites en memoria (por proceso). En varias instancias, aplicar también en el gateway.
    lead_rate_limit: int = 5
    lead_rate_window_s: int = 60
    token_rate_limit: int = 20
    admin_fail_limit: int = 10
    trust_forwarded_for: bool = False

    # Seguridad y endurecimiento (ZAV-SEC-01..05)
    trusted_proxies: str = ""
    max_media_size_mb: int = Field(10, ge=1, le=50)
    legacy_media_endpoint: bool = False

    public_cache_seconds: int = 30

    @field_validator("trusted_proxies")
    @classmethod
    def _validate_trusted_proxies(cls, v: str) -> str:
        if not v or not v.strip():
            return ""
        for raw in v.split(","):
            item = raw.strip()
            if not item:
                continue
            try:
                ip_network(item, strict=False)
            except ValueError as exc:
                raise ValueError(f"Entrada CIDR inválida en ZAVEN_TRUSTED_PROXIES: '{item}'") from exc
        return v

    @property
    def parsed_trusted_proxies(self) -> tuple[IPv4Network | IPv6Network, ...]:
        if not self.trusted_proxies or not self.trusted_proxies.strip():
            return ()
        networks: list[IPv4Network | IPv6Network] = []
        for raw in self.trusted_proxies.split(","):
            item = raw.strip()
            if item:
                networks.append(ip_network(item, strict=False))
        return tuple(networks)

    @property
    def docs_enabled(self) -> bool:
        return self.env != "prod"

    @model_validator(mode="before")
    @classmethod
    def _resolve_secrets(cls, data: Any) -> Any:
        if isinstance(data, dict):
            secrets_path = Path(os.environ.get("ZAVEN_SECRETS_DIR", "/run/secrets"))

            # 1. admin_api_keys desde secreto si no viene especificado
            if not data.get("admin_api_keys"):
                secret_keys = _read_secret("admin_api_keys", secrets_path)
                if secret_keys:
                    data["admin_api_keys"] = secret_keys

            # 2. google_client_secret y session_secret desde secretos si no vienen especificados
            if not data.get("google_client_secret"):
                secret_oauth = _read_secret("google_client_secret", secrets_path)
                if secret_oauth:
                    data["google_client_secret"] = secret_oauth

            if not data.get("session_secret"):
                secret_session = _read_secret("session_secret", secrets_path)
                if secret_session:
                    data["session_secret"] = secret_session

            # 2a. Secretos de integración Brevo (FR-012)
            if not data.get("brevo_api_key"):
                secret_brevo = _read_secret("brevo_api_key", secrets_path)
                if secret_brevo:
                    data["brevo_api_key"] = secret_brevo
            if not data.get("brevo_webhook_secret"):
                secret_wh = _read_secret("brevo_webhook_secret", secrets_path)
                if secret_wh:
                    data["brevo_webhook_secret"] = secret_wh

            # 2b. Credenciales Cloudinary (admite CLOUDINARY_* o ZAVEN_CLOUDINARY_* o secretos Docker)
            for field, env_var in [
                ("cloudinary_cloud_name", "CLOUDINARY_CLOUD_NAME"),
                ("cloudinary_api_key", "CLOUDINARY_API_KEY"),
                ("cloudinary_api_secret", "CLOUDINARY_API_SECRET"),
            ]:
                val = _read_secret(field, secrets_path) or os.environ.get(env_var) or os.environ.get(f"ZAVEN_{env_var}")
                if val:
                    data[field] = val

            # 3. database_url_web y database_url_admin desde secretos si no vienen especificados
            host = os.environ.get("ZAVEN_DB_HOST", "db")
            port = os.environ.get("ZAVEN_DB_PORT", "5432")
            dbname = os.environ.get("ZAVEN_DB_NAME", "zaven")

            if not data.get("database_url_web"):
                secret_web = _read_secret("api_public_password", secrets_path)
                if secret_web:
                    data["database_url_web"] = f"postgresql://api_public:{secret_web}@{host}:{port}/{dbname}"

            if not data.get("database_url_admin"):
                secret_admin = _read_secret("api_admin_password", secrets_path)
                if secret_admin:
                    data["database_url_admin"] = f"postgresql://api_admin:{secret_admin}@{host}:{port}/{dbname}"

            # 4. En entorno Docker (ZAVEN_DB_HOST == 'db' o contenedor activo),
            # asegurar que el hostname resuelva al servicio 'db' en lugar de loopback (localhost / 127.0.0.1)
            is_docker = Path("/.dockerenv").exists() or (os.environ.get("ZAVEN_DB_HOST") == "db" and data.get("env") != "test")
            if is_docker:
                import re
                for key in ("database_url_web", "database_url_admin"):
                    val = data.get(key)
                    if isinstance(val, str) and val:
                        data[key] = re.sub(r"@(?:localhost|127\.0\.0\.1|::1)(?=[:/])", f"@{host}", val)

        return data

    @property
    def allowed_emails_set(self) -> set[str]:
        return {
            e.strip().lower()
            for e in self.admin_allowed_emails.split(",")
            if e.strip()
        }

    @property
    def marketing_allowed_emails_set(self) -> set[str]:
        return {
            e.strip().lower()
            for e in self.marketing_allowed_emails.split(",")
            if e.strip()
        }

    @property
    def is_brevo_configured(self) -> bool:
        return bool((self.brevo_api_key or "").strip())

    @property
    def allowed_domain_normalized(self) -> str:
        return self.admin_allowed_domain.strip().lower()

    @model_validator(mode="after")
    def _validate_pool_sizes(self) -> "Settings":
        max_allowed = min(self.pool_max_web, self.pool_max_admin)
        if self.pool_min_size > max_allowed:
            raise ValueError(
                f"pool_min_size ({self.pool_min_size}) no puede ser mayor que "
                f"el mínimo de pool_max_web ({self.pool_max_web}) y pool_max_admin ({self.pool_max_admin})."
            )
        return self

    @model_validator(mode="after")
    def _prod_guards(self) -> "Settings":
        if not self.database_url_web:
            raise ValueError("ZAVEN_DATABASE_URL_WEB es obligatorio (o proporcione el secreto 'api_public_password').")
        if not self.database_url_admin:
            raise ValueError("ZAVEN_DATABASE_URL_ADMIN es obligatorio (o proporcione el secreto 'api_admin_password').")
        if self.env == "prod":
            if self.allow_legacy_api_key:
                raise ValueError("PROHIBIDO: 'ZAVEN_ALLOW_LEGACY_API_KEY' no puede ser True en entorno de producción.")
            if not self.google_client_id:
                raise ValueError("En producción se requiere ZAVEN_GOOGLE_CLIENT_ID.")
            if not self.google_client_secret:
                raise ValueError("En producción se requiere ZAVEN_GOOGLE_CLIENT_SECRET.")
            if not self.session_secret:
                raise ValueError("En producción se requiere ZAVEN_SESSION_SECRET (mínimo 32 caracteres).")
            if len(self.session_secret) < 32:
                raise ValueError("En producción ZAVEN_SESSION_SECRET debe tener al menos 32 caracteres.")
            if not self.admin_allowed_emails and not self.admin_allowed_domain:
                raise ValueError("En producción se requiere configurar ZAVEN_ADMIN_ALLOWED_EMAILS o ZAVEN_ADMIN_ALLOWED_DOMAIN.")
            if self.mail_backend == "console":
                raise ValueError("En producción el correo no puede ser 'console' (registraría enlaces con token).")
            if not self.cloudinary_cloud_name:
                raise ValueError("En producción se requiere CLOUDINARY_CLOUD_NAME (o ZAVEN_CLOUDINARY_CLOUD_NAME).")
            if not self.cloudinary_api_key:
                raise ValueError("En producción se requiere CLOUDINARY_API_KEY (o ZAVEN_CLOUDINARY_API_KEY).")
            if not self.cloudinary_api_secret:
                raise ValueError("En producción se requiere CLOUDINARY_API_SECRET (o el secreto 'cloudinary_api_secret').")
        if self.mail_backend == "smtp" and not self.smtp_host:
            raise ValueError("ZAVEN_SMTP_HOST es obligatorio con mail_backend=smtp.")
        return self

    def admin_key_map(self) -> dict[str, str]:
        """actor -> sha256 hex. Formato inválido = error de arranque (falla rápido)."""
        out: dict[str, str] = {}
        for item in filter(None, (p.strip() for p in self.admin_api_keys.split(","))):
            actor, _, digest = item.partition(":")
            if not actor or len(digest) != 64 or any(c not in "0123456789abcdef" for c in digest):
                raise ValueError("ZAVEN_ADMIN_API_KEYS: formato 'actor:sha256hex' inválido.")
            out[actor] = digest
        return out

    @property
    def bundled_uploads_dir(self) -> Path:
        """Directorio empaquetado de activos multimedia incluidos con la imagen."""
        return Path(__file__).resolve().parent / "uploads"

    @property
    def uploads_dir(self) -> Path:
        """Directorio canónico local para persistencia de archivos multimedia (soporta ZAVEN_UPLOADS_DIR para volúmenes persistentes)."""
        env_override = os.environ.get("ZAVEN_UPLOADS_DIR", "").strip()
        p = Path(env_override) if env_override else self.bundled_uploads_dir
        p.mkdir(parents=True, exist_ok=True)
        return p


@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]
