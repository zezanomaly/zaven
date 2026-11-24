"""Pruebas de contrato y de integración PostgreSQL para /v1/pages
(034-storefront-pages-cms · FR-002, FR-005, FR-011, SC-004).
"""
from __future__ import annotations

import copy
from datetime import datetime, timezone
from unittest.mock import AsyncMock, patch

import httpx
import pytest

from app.config import Settings
from app.main import create_app
from app.schemas_pages import PublicStorefrontPageOut, PublicStorefrontPagesOut
from app.services.pages_service import (
    DEFAULT_OFFICIAL_WHATSAPP_PHONE,
    _extract_official_whatsapp_phone,
)


def test_extract_official_whatsapp_phone_prefers_e164_and_falls_back_cleanly() -> None:
    assert (
        _extract_official_whatsapp_phone({"whatsapp": {"phone_e164": "573155550199"}})
        == "573155550199"
    )
    assert (
        _extract_official_whatsapp_phone({"whatsapp": {"phone_display": "+57 320 111 2233"}})
        == "573201112233"
    )
    assert _extract_official_whatsapp_phone(None) == DEFAULT_OFFICIAL_WHATSAPP_PHONE
    assert _extract_official_whatsapp_phone({"whatsapp": {"phone_display": "invalido"}}) == DEFAULT_OFFICIAL_WHATSAPP_PHONE


@pytest.mark.asyncio(loop_scope="session")
async def test_public_pages_headers_and_404_contract() -> None:
    st = Settings(  # type: ignore[call-arg]
        env="test",
        database_url_web="postgresql://u@localhost:5432/unused",
        database_url_admin="postgresql://u@localhost:5432/unused",
        consent_policy_version="v1",
        frontend_base_url="https://zaven.test",
        allow_legacy_api_key=True,
        admin_api_keys="",
        google_client_id="cid",
        google_client_secret="csec",
        google_redirect_uri="https://zaven.test/cb",
        admin_allowed_emails="admin@zaven.co",
        admin_allowed_domain="zaven.co",
        session_secret="s" * 40,
        mail_backend="console",
    )
    app = create_app(st)

    class _DummyCtx:
        async def __aenter__(self):
            return object()

        async def __aexit__(self, *args):
            return False

    class _DummyDb:
        def web(self):
            return _DummyCtx()

    app.state.db = _DummyDb()

    sample_out = PublicStorefrontPagesOut(
        pages={"nosotros": {"hero": {"title": "Publicado"}}},
        official_whatsapp_phone="573009876543",
        updated_at=datetime.now(tz=timezone.utc),
    )
    single_out = PublicStorefrontPageOut(
        page_key="nosotros",
        content={"hero": {"title": "Publicado"}},
        official_whatsapp_phone="573009876543",
        updated_at=datetime.now(tz=timezone.utc),
    )

    with (
        patch("app.services.pages_service.get_public_pages", new=AsyncMock(return_value=sample_out)),
        patch("app.services.pages_service.get_public_page", new=AsyncMock(return_value=single_out)),
    ):
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://test"
        ) as c:
            r_all = await c.get("/v1/pages")
            assert r_all.status_code == 200
            assert "public" in r_all.headers.get("cache-control", "")
            assert "max-age=60" in r_all.headers.get("cache-control", "")
            assert "s-maxage=300" in r_all.headers.get("cache-control", "")
            body = r_all.json()
            assert body["official_whatsapp_phone"] == "573009876543"
            assert "draft_payload" not in body
            assert "revision_id" not in body

            r_one = await c.get("/v1/pages/nosotros")
            assert r_one.status_code == 200
            assert r_one.json()["page_key"] == "nosotros"
            assert "draft_payload" not in r_one.json()


@pytest.mark.asyncio(loop_scope="session")
async def test_pg_public_pages_never_exposes_drafts_or_internal_ids(client, admin) -> None:
    """Integración PostgreSQL real: /v1/pages expone solo publicado y sin borradores ni IDs internos."""
    r = await client.get("/v1/pages")
    assert r.status_code == 200
    assert "public, max-age=60, s-maxage=300" == r.headers.get("cache-control")
    data = r.json()
    assert set(data["pages"].keys()) == {
        "nosotros",
        "contacto",
        "preguntas_frecuentes",
        "politica_de_privacidad",
        "terminos_y_condiciones",
    }
    assert data["official_whatsapp_phone"].startswith("573")
    assert len(data["official_whatsapp_phone"]) == 12
    assert "draft_payload" not in data
    assert "revision_id" not in data
    assert "updated_by" not in data

    # Clave inválida -> 404
    r_404 = await client.get("/v1/pages/no_existe")
    assert r_404.status_code == 404

    # Borrador en contacto NO cambia official_whatsapp_phone hasta publicar
    contacto = (await admin.get("/pages/contacto")).json()
    pub_before = (await client.get("/v1/pages/contacto")).json()["official_whatsapp_phone"]
    draft = copy.deepcopy(contacto["draft_payload"])
    draft["whatsapp"]["phone_display"] = "+57 311 222 3344"
    r_draft = await admin.put(
        "/pages/contacto/draft",
        json={"expected_revision_id": contacto["revision_id"], "draft_payload": draft},
    )
    assert r_draft.status_code == 200
    pub_after_draft = (await client.get("/v1/pages/contacto")).json()["official_whatsapp_phone"]
    assert pub_after_draft == pub_before
