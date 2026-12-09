"""Suite adversarial y basada en propiedades (Hypothesis) para Campañas Brevo
(036-brevo-email-campaigns · QG-7 · T042).

Soporta el perfil normativo `adversarial-ci` (`max_examples=10000`, `deadline=None`,
`suppress_health_check=[HealthCheck.too_slow]`).
"""
from __future__ import annotations

import os
import sys
from decimal import Decimal
from pathlib import Path

from cryptography.fernet import InvalidToken
from hypothesis import HealthCheck, example, given, settings as hp_settings, strategies as st
from pydantic import ValidationError
import pytest

API_ROOT = Path(__file__).resolve().parents[2] / "backend" / "api"
if str(API_ROOT) not in sys.path:
    sys.path.insert(0, str(API_ROOT))

from app.oauth import resolve_operator_role
from app.schemas_marketing import CampaignCreateIn, ContactsSyncIn
from app.services.brevo_client import _scrub_sensitive_text, map_brevo_status_to_canonical
from app.services.marketing_service import (
    FORBIDDEN_AUDIT_KEYS,
    compute_campaign_metrics,
    compute_rate_pct,
    decrypt_outbox_email,
    encrypt_outbox_email,
    sanitize_audit_metadata,
)

hp_settings.register_profile(
    "adversarial-ci",
    max_examples=10000,
    deadline=None,
    suppress_health_check=[HealthCheck.too_slow],
)
hp_settings.register_profile(
    "default",
    max_examples=500,
    deadline=None,
    suppress_health_check=[HealthCheck.too_slow],
)
hp_settings.load_profile(os.environ.get("HYPOTHESIS_PROFILE", "default"))

CANONICAL_STATES = frozenset({"draft", "scheduled", "sending", "sent", "failed", "cancelled"})


@given(
    sent=st.integers(min_value=-500, max_value=1_000_000),
    delivered=st.integers(min_value=-500, max_value=1_000_000),
    opens=st.integers(min_value=-500, max_value=1_000_000),
    clicks=st.integers(min_value=-500, max_value=1_000_000),
    unsubs=st.integers(min_value=-500, max_value=1_000_000),
    hard_b=st.integers(min_value=-500, max_value=100_000),
    soft_b=st.integers(min_value=-500, max_value=100_000),
)
def test_adversarial_metrics_zero_division_and_decimal_invariants(
    sent: int,
    delivered: int,
    opens: int,
    clicks: int,
    unsubs: int,
    hard_b: int,
    soft_b: int,
):
    """Jamás produce ZeroDivisionError ni NaN; 0.00 garantizado ante denominador <= 0."""
    rate_zero = compute_rate_pct(opens, 0)
    assert rate_zero == Decimal("0.00")

    m = compute_campaign_metrics(
        sent_count=sent,
        delivered_count=delivered,
        unique_opens_count=opens,
        unique_clicks_count=clicks,
        unsubscriptions_count=unsubs,
        hard_bounces_count=hard_b,
        soft_bounces_count=soft_b,
    )
    assert m.total_bounces == max(0, hard_b) + max(0, soft_b)
    assert m.delivery_rate_pct >= 0.0
    assert m.open_rate_pct >= 0.0
    assert m.click_rate_pct >= 0.0
    assert m.unsubscribe_rate_pct >= 0.0
    if delivered <= 0:
        assert m.open_rate_pct == 0.0
        assert m.click_rate_pct == 0.0
        assert m.unsubscribe_rate_pct == 0.0
    assert m.benchmarks.delivery_meets_target == (Decimal(str(m.delivery_rate_pct)) >= Decimal("98.00"))
    assert m.benchmarks.open_meets_target == (Decimal(str(m.open_rate_pct)) >= Decimal("25.00"))
    assert m.benchmarks.click_meets_target == (Decimal(str(m.click_rate_pct)) >= Decimal("3.00"))
    assert m.benchmarks.unsubscribe_within_target == (Decimal(str(m.unsubscribe_rate_pct)) < Decimal("0.50"))


@given(
    local_part=st.text(alphabet="abcdefghijklmnopqrstuvwxyz0123456789._-", min_size=1, max_size=24),
    domain=st.text(alphabet="abcdefghijklmnopqrstuvwxyz0123456789-", min_size=2, max_size=20),
    tld=st.sampled_from(["co", "com", "org", "net", "io"]),
    secret=st.text(alphabet="abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-", min_size=16, max_size=48),
)
def test_adversarial_outbox_fernet_aead_roundtrip_and_zero_plaintext(
    local_part: str,
    domain: str,
    tld: str,
    secret: str,
):
    """El ciphertext nunca expone el correo en claro, descifra exacto y falla con otra clave."""
    email = f"{local_part}@{domain}.{tld}".lower()
    ct = encrypt_outbox_email(email, secret)
    assert email.encode("utf-8") not in ct
    assert decrypt_outbox_email(ct, secret) == email
    with pytest.raises(InvalidToken):
        decrypt_outbox_email(ct, secret + "-wrong-key")


@given(
    forbidden_key=st.sampled_from(sorted(FORBIDDEN_AUDIT_KEYS)),
    val=st.text(min_size=1, max_size=40),
)
def test_adversarial_audit_rejects_all_forbidden_pii_and_secret_keys(forbidden_key: str, val: str):
    """Ninguna clave prohibida (email, api_key, secret, lead_id, id...) puede persistirse en auditoría."""
    with pytest.raises(ValueError):
        sanitize_audit_metadata({forbidden_key: val})
    with pytest.raises(ValueError):
        sanitize_audit_metadata({"nested": {forbidden_key: val}})


@given(
    prefix=st.text(alphabet="abcdefghijklmnopqrstuvwxyz ", min_size=0, max_size=20),
    token=st.text(alphabet="abcdefghijklmnopqrstuvwxyz0123456789", min_size=10, max_size=24),
)
def test_adversarial_scrub_hides_api_keys_and_emails(prefix: str, token: str):
    """Las respuestas de error sanitizadas nunca filtran claves xkeysib- ni correos."""
    api_key = f"xkeysib-{token}"
    raw = f"{prefix} failed for titular.{token[:6]}@ejemplo.co using {api_key}"
    cleaned = _scrub_sensitive_text(raw, api_key)
    assert api_key not in cleaned
    assert f"titular.{token[:6]}@ejemplo.co" not in cleaned


@given(
    raw_status=st.text(min_size=0, max_size=32),
    has_future=st.booleans(),
)
def test_adversarial_canonical_six_state_machine_closure(raw_status: str, has_future: bool):
    """El mapeador de estados siempre retorna uno de los 6 estados canónicos cerrados."""
    mapped = map_brevo_status_to_canonical(raw_status, has_future_schedule=has_future)
    assert mapped in CANONICAL_STATES


@given(
    user=st.text(alphabet="abcdefghijklmnopqrstuvwxyz0123456789._-", min_size=1, max_size=18),
    domain=st.sampled_from(["externo.com", "evil.co", "gmail.com", "zaven.co"]),
)
def test_adversarial_rbac_fail_closed_and_admin_precedence(user: str, domain: str):
    """RBAC fail-closed: nadie fuera de listas/dominio accede y admin siempre precede."""
    email = f"{user}@{domain}"
    role = resolve_operator_role(
        email,
        admin_emails={"admin@zaven.co"},
        marketing_emails={"mkt@externo.com"},
        allowed_domain="",
    )
    if email == "admin@zaven.co":
        assert role == "admin"
    elif email == "mkt@externo.com":
        assert role == "marketing"
    else:
        assert role is None

    # Precedencia admin si figura en ambas listas
    assert resolve_operator_role(email, {email}, {email}, "") == "admin"

    # T050: Con allowed_domain='zaven.co', el dominio es compuerta obligatoria y marketing jamás escala a admin
    role_domain_gated = resolve_operator_role(
        email,
        admin_emails={"admin@zaven.co"},
        marketing_emails={"mkt@zaven.co", "mkt@externo.com"},
        allowed_domain="zaven.co",
    )
    if domain != "zaven.co":
        assert role_domain_gated is None
    elif email == "admin@zaven.co":
        assert role_domain_gated == "admin"
    elif email == "mkt@zaven.co":
        assert role_domain_gated == "marketing"
    else:
        assert role_domain_gated is None


@given(
    ctrl=st.sampled_from(["\r", "\n", "\x00", "\x1f", "\x7f"]),
    text=st.text(alphabet="abcdefghijklmnopqrstuvwxyz ", min_size=3, max_size=30),
)
@example(ctrl="\r", text="   ")  # Regresión: control en el borde tras espacios no debe evadirse por str_strip_whitespace
@example(ctrl="\n", text="   ")
def test_adversarial_campaign_and_sync_schema_input_rejection(ctrl: str, text: str):
    """Rechaza inyecciones CRLF/control en asunto/nombre (aun en los bordes) y launch_notification sin collection_slug."""
    with pytest.raises(ValidationError):
        CampaignCreateIn(
            name=f"{text}{ctrl}Campaña",
            subject="Asunto válido",
            template_id=1,
            list_id=1,
            sender_id=1,
            dispatch_mode="draft",
        )
    with pytest.raises(ValidationError):
        CampaignCreateIn(
            name="Campaña Valida",
            subject=f"{text}{ctrl}inyectado",
            template_id=1,
            list_id=1,
            sender_id=1,
            dispatch_mode="draft",
        )
    with pytest.raises(ValidationError):
        ContactsSyncIn(list_id=1, purpose="launch_notification", collection_slug=None)
