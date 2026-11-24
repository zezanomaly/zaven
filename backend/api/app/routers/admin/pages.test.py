"""Pruebas de contrato HTTP/servicio y de integración PostgreSQL real para
/admin/v1/pages (034-storefront-pages-cms · US1..US6, FR-002..FR-013).
"""
from __future__ import annotations

import copy
import json
import uuid
from datetime import datetime, timezone
from typing import Any
from unittest.mock import patch

import httpx
import pytest
from pydantic import ValidationError

from app.config import Settings
from app.errors import ApiError
from app.main import create_app
from app.schemas_pages import (
    AboutPagePayloadIn,
    ContactPagePayloadIn,
    FaqPagePayloadIn,
    LegalPagePayloadIn,
    StorefrontPageDiscardIn,
    StorefrontPagePublishIn,
    TermsPagePayloadIn,
)
from app.security import hash_key
from app.services import pages_service


# ============================================================================
# Fixtures de semillas válidas para pruebas de esquemas y router ASGI
# ============================================================================


def _seed_pages() -> dict[str, dict[str, Any]]:
    return {
        "nosotros": {
            "seo": {
                "title": "Manifiesto y Confección Ética | ZAVEN",
                "description": "Camisetas pesadas de 240g y confección ética en Colombia.",
            },
            "hero": {
                "tag": "Manifiesto de Marca",
                "title": "No viniste a vestir igual",
                "lead": "ZAVEN nace como una respuesta al ruido y a la uniformidad masiva.",
            },
            "story": {
                "title": "El Peso del Carácter",
                "paragraphs": [
                    "Algodón peinado de **240 gramos por metro cuadrado**.",
                    "El grosor es el lienzo necesario para el arte.",
                ],
                "feature_card": {
                    "metric": "240g",
                    "label": "Algodón Estructurado",
                    "description": "Cuello reforzado de 3 cm.",
                },
            },
            "ethics": {
                "tag": "Impacto Local",
                "title": "Confección 100% Colombiana",
                "subtitle": "Condiciones justas y transparentes.",
                "pillars": [
                    {"id": "p-1", "title": "Talleres Éticos", "description": "Pagos justos en Colombia."}
                ],
            },
            "manifesto": {
                "quote": "\"Cada prenda es una declaración de identidad.\"",
                "author": "— Colectivo Creativo ZAVEN",
            },
            "cta": {
                "title": "Descubre el Drop Vigente",
                "description": "Explora la colección activa.",
                "primary_button": {"label": "Ver Catálogo", "destination": "/colecciones"},
                "secondary_button": {"label": "Contacto", "destination": "/contacto"},
            },
        },
        "contacto": {
            "seo": {"title": "Contacto | ZAVEN", "description": "Canales oficiales de ZAVEN."},
            "header": {
                "tag": "Atención Directa",
                "title": "Canales de Contacto",
                "lead": "Comunicación humana y sin fricción.",
            },
            "whatsapp": {
                "badge": "Canal Principal",
                "title": "WhatsApp Oficial",
                "description": "Atención ágil para compras asistidas.",
                "phone_label": "Línea de Atención:",
                "phone_display": "+57 300 987 6543",
                "phone_e164": "573009876543",
                "schedule_label": "Horario:",
                "schedule_value": "Lunes a Sábado: 9:00 AM – 7:00 PM (COT)",
                "response_time_label": "Tiempo de respuesta habitual:",
                "response_time_value": "Menos de 15 minutos",
                "prefilled_message": "Hola equipo ZAVEN.",
                "button_label": "Iniciar Conversación",
            },
            "secondary_channels": [
                {
                    "id": "ch-1",
                    "title": "Soporte y Consultas",
                    "description": "Consultas sobre pedidos.",
                    "email_label": "Correo institucional:",
                    "email": "contacto@zaven.co",
                    "response_time_label": "Respuesta estimada:",
                    "response_time_value": "24 horas hábiles",
                    "shortcut_label": "Política",
                    "shortcut_destination": "/politica-de-privacidad",
                }
            ],
            "info_card": {
                "visible": True,
                "title": "Origen de la Marca",
                "text": "Diseño y confección en Colombia.",
            },
        },
        "preguntas_frecuentes": {
            "seo": {"title": "Preguntas Frecuentes | ZAVEN", "description": "Centro de ayuda."},
            "header": {"tag": "Centro de Ayuda", "title": "Preguntas Frecuentes", "lead": "Respuestas claras."},
            "categories": [
                {
                    "id": "cat-cuidados",
                    "name": "Cuidados de la Prenda",
                    "anchor_id": "cuidados",
                    "items": [
                        {"id": "q-1", "question": "¿Cómo lavar?", "answer": "Con agua fría y al revés."}
                    ],
                }
            ],
            "cta": {
                "title": "¿Más dudas?",
                "description": "Escríbenos directamente.",
                "button_label": "Hablar con un Asesor",
                "whatsapp_message": "Hola, tengo una duda.",
            },
        },
        "politica_de_privacidad": {
            "seo": {"title": "Política de Privacidad | ZAVEN", "description": "Ley 1581 de 2012."},
            "header": {
                "tag": "Marco Legal",
                "title": "Política de Tratamiento de Datos Personales",
                "last_updated_date": "2026-10-30",
                "legal_note": "Ley 1581 de 2012",
            },
            "sections": [
                {
                    "id": "priv-1",
                    "title": "Responsable del Tratamiento",
                    "anchor_id": None,
                    "is_protected": False,
                    "paragraphs": ["**ZAVEN** usa `anonymize_ip: true` y responde en [privacidad@zaven.co](mailto:privacidad@zaven.co)."],
                    "items": [],
                }
            ],
        },
        "terminos_y_condiciones": {
            "seo": {"title": "Términos y Condiciones | ZAVEN", "description": "Ley 1480 de 2011."},
            "header": {
                "tag": "Estatuto del Consumidor",
                "title": "Términos y Condiciones de Compra",
                "last_updated_date": "2026-10-30",
                "legal_note": "República de Colombia",
            },
            "sections": [
                {
                    "id": "terms-1",
                    "title": "Generalidades",
                    "anchor_id": None,
                    "is_protected": False,
                    "paragraphs": ["Regula compras con **ZAVEN**."],
                    "items": [],
                },
                {
                    "id": "terms-retracto",
                    "title": "Derecho de Retracto (Artículo 47, Ley 1480 de 2011)",
                    "anchor_id": "retracto",
                    "is_protected": True,
                    "paragraphs": ["Cinco (5) días hábiles siguientes a la entrega."],
                    "items": [
                        {"id": "r-1", "label": "Condiciones:", "content": "Sin uso y con etiquetas."}
                    ],
                },
            ],
        },
    }


# ============================================================================
# Pruebas unitarias de esquemas estrictos Pydantic v2 (siempre ejecutables)
# ============================================================================


def test_schema_contact_rederives_phone_e164_on_round_trip_and_rejects_forged_e164() -> None:
    payload = _seed_pages()["contacto"]
    payload["whatsapp"]["phone_display"] = "+57 315 555 0199"
    payload["whatsapp"]["phone_e164"] = "573000000000"  # cliente intenta falsificarlo
    validated = ContactPagePayloadIn.model_validate(payload)
    assert validated.whatsapp.phone_e164 == "573155550199"

    # Rechaza campo extra por extra='forbid'
    bad = copy.deepcopy(payload)
    bad["campo_no_permitido"] = "boom"
    with pytest.raises(ValidationError):
        ContactPagePayloadIn.model_validate(bad)


def test_schema_privacy_forbids_is_protected_true_and_terms_enforces_retracto() -> None:
    priv = _seed_pages()["politica_de_privacidad"]
    priv["sections"][0]["is_protected"] = True
    with pytest.raises(ValidationError):
        LegalPagePayloadIn.model_validate(priv)

    terms = _seed_pages()["terminos_y_condiciones"]
    assert TermsPagePayloadIn.model_validate(terms)

    # Eliminar #retracto -> falla
    terms_no_retracto = copy.deepcopy(terms)
    terms_no_retracto["sections"] = [terms_no_retracto["sections"][0]]
    with pytest.raises(ValidationError):
        TermsPagePayloadIn.model_validate(terms_no_retracto)

    # Cambiar ancla #retracto -> falla
    terms_bad_anchor = copy.deepcopy(terms)
    terms_bad_anchor["sections"][1]["anchor_id"] = "devoluciones"
    with pytest.raises(ValidationError):
        TermsPagePayloadIn.model_validate(terms_bad_anchor)


def test_schema_faq_rejects_empty_category_and_duplicate_anchors() -> None:
    faq = _seed_pages()["preguntas_frecuentes"]
    faq["categories"][0]["items"] = []
    with pytest.raises(ValidationError):
        FaqPagePayloadIn.model_validate(faq)

    faq_dup = _seed_pages()["preguntas_frecuentes"]
    faq_dup["categories"].append(copy.deepcopy(faq_dup["categories"][0]))
    faq_dup["categories"][1]["id"] = "cat-dup"
    with pytest.raises(ValidationError):
        FaqPagePayloadIn.model_validate(faq_dup)


def test_schema_optimistic_lock_required_on_publish_and_discard() -> None:
    with pytest.raises(ValidationError):
        StorefrontPagePublishIn.model_validate({"page_key": "nosotros"})
    with pytest.raises(ValidationError):
        StorefrontPagePublishIn.model_validate({"page_key": None})
    with pytest.raises(ValidationError):
        StorefrontPageDiscardIn.model_validate({"page_key": "contacto"})
    with pytest.raises(ValidationError):
        StorefrontPageDiscardIn.model_validate({})

    rev = uuid.uuid4()
    ok_single = StorefrontPagePublishIn.model_validate(
        {"page_key": "nosotros", "expected_revision_id": rev}
    )
    assert ok_single.expected_revision_id == rev
    ok_bulk = StorefrontPageDiscardIn.model_validate({"expected_revisions": {"nosotros": rev}})
    assert ok_bulk.expected_revisions == {"nosotros": rev}


def test_schema_about_enforces_cardinalities_and_conditional_cta() -> None:
    about = _seed_pages()["nosotros"]
    assert AboutPagePayloadIn.model_validate(about)

    bad_cta = copy.deepcopy(about)
    bad_cta["cta"]["secondary_button"] = {"label": "Sin destino", "destination": None}
    with pytest.raises(ValidationError):
        AboutPagePayloadIn.model_validate(bad_cta)

    bad_pillars = copy.deepcopy(about)
    bad_pillars["ethics"]["pillars"] = []
    with pytest.raises(ValidationError):
        AboutPagePayloadIn.model_validate(bad_pillars)


# ============================================================================
# Pruebas ASGI de contrato HTTP (RBAC 401, no-store, 422 sin revisión, 409)
# ============================================================================


@pytest.mark.asyncio(loop_scope="session")
async def test_admin_pages_router_requires_auth_and_enforces_422_missing_revision() -> None:
    key = "zvn_unit_pages_key"
    st = Settings(  # type: ignore[call-arg]
        env="test",
        database_url_web="postgresql://u@localhost:5432/unused",
        database_url_admin="postgresql://u@localhost:5432/unused",
        consent_policy_version="v1",
        frontend_base_url="https://zaven.test",
        allow_legacy_api_key=True,
        admin_api_keys=f"unit-admin:{hash_key(key)}",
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
        def admin(self, _actor: str = ""):
            return _DummyCtx()

    app.state.db = _DummyDb()
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as c:
        # 1. Sin autenticación -> 401
        r_unauth = await c.get("/admin/v1/pages")
        assert r_unauth.status_code == 401

        r_unauth_put = await c.put("/admin/v1/pages/nosotros/draft", json={"draft_payload": {}})
        assert r_unauth_put.status_code == 401

        # 2. Con autenticación pero omitiendo expected_revision_id -> 422
        auth_headers = {"Authorization": f"Bearer {key}"}
        r_missing_rev_save = await c.put(
            "/admin/v1/pages/nosotros/draft",
            headers=auth_headers,
            json={"draft_payload": _seed_pages()["nosotros"]},
        )
        assert r_missing_rev_save.status_code == 422

        r_missing_rev_pub = await c.post(
            "/admin/v1/pages/publish",
            headers=auth_headers,
            json={"page_key": "nosotros"},
        )
        assert r_missing_rev_pub.status_code == 422

        r_missing_rev_disc = await c.post(
            "/admin/v1/pages/draft/discard",
            headers=auth_headers,
            json={"page_key": "nosotros"},
        )
        assert r_missing_rev_disc.status_code == 422


@pytest.mark.asyncio(loop_scope="session")
async def test_pages_service_enforces_409_concurrency_and_retracto_protection() -> None:
    """Verifica a nivel servicio 409 concurrency_conflict en save/discard/publish y 422 #retracto."""
    seeds = _seed_pages()
    current_rev = uuid.uuid4()
    stale_rev = uuid.uuid4()
    now = datetime.now(tz=timezone.utc)

    # 1. Rechazo de eliminación de #retracto antes siquiera de tocar DB
    bad_terms = copy.deepcopy(seeds["terminos_y_condiciones"])
    bad_terms["sections"] = [bad_terms["sections"][0]]
    with pytest.raises(ApiError) as exc_retracto:
        await pages_service.save_page_draft(
            conn=object(),
            page_key="terminos_y_condiciones",
            draft_payload=bad_terms,
            actor="admin@zaven.co",
            expected_revision_id=current_rev,
        )
    assert exc_retracto.value.status == 422
    assert exc_retracto.value.code == "protected_section_violation"

    # 2. Conflicto 409 en save, publish y discard con revision_id obsoleto
    fake_row = {
        "page_key": "nosotros",
        "revision_id": current_rev,
        "draft_payload": seeds["nosotros"],
        "published_payload": seeds["nosotros"],
        "has_pending_draft": True,
        "published_at": now,
        "published_by": "system",
        "updated_at": now,
        "updated_by": "system",
    }
    with patch("app.services.pages_service.fetch_one", return_value=fake_row):
        with pytest.raises(ApiError) as exc_save:
            await pages_service.save_page_draft(
                conn=object(),
                page_key="nosotros",
                draft_payload=seeds["nosotros"],
                actor="admin@zaven.co",
                expected_revision_id=stale_rev,
            )
        assert exc_save.value.status == 409
        assert exc_save.value.code == "concurrency_conflict"
        assert exc_save.value.details["page_key"] == "nosotros"

        with pytest.raises(ApiError) as exc_pub:
            await pages_service.publish_pages(
                conn=object(),
                page_key="nosotros",
                actor="admin@zaven.co",
                expected_revision_id=stale_rev,
            )
        assert exc_pub.value.status == 409
        assert exc_pub.value.code == "concurrency_conflict"

        with pytest.raises(ApiError) as exc_disc:
            await pages_service.discard_page_draft(
                conn=object(),
                page_key="nosotros",
                actor="admin@zaven.co",
                expected_revision_id=stale_rev,
            )
        assert exc_disc.value.status == 409
        assert exc_disc.value.code == "concurrency_conflict"


# ============================================================================
# Pruebas de integración contra PostgreSQL REAL (US1..US6 + #retracto CHECK + Auditoría)
# ============================================================================


@pytest.mark.asyncio(loop_scope="session")
async def test_pg_admin_pages_full_us1_nosotros_lifecycle(admin, client) -> None:
    """US1: Borrador -> Preflight -> Publicar -> Auto-retorno a publicado -> Descartar."""
    r_list = await admin.get("/pages")
    assert r_list.status_code == 200
    assert r_list.headers.get("cache-control") == "no-store"
    all_pages = r_list.json()
    assert set(all_pages["pages"].keys()) == {
        "nosotros",
        "contacto",
        "preguntas_frecuentes",
        "politica_de_privacidad",
        "terminos_y_condiciones",
    }

    nosotros = all_pages["pages"]["nosotros"]
    rev = nosotros["revision_id"]
    original_title = nosotros["published_payload"]["hero"]["title"]

    # 1. Guardar borrador con negrita
    draft = copy.deepcopy(nosotros["published_payload"])
    draft["hero"]["title"] = "Nuevo Manifiesto ZAVEN"
    draft["story"]["paragraphs"][0] = "Tejido de **260 gramos** de autor."
    r_save = await admin.put(
        "/pages/nosotros/draft",
        json={"expected_revision_id": rev, "draft_payload": draft},
    )
    assert r_save.status_code == 200
    saved = r_save.json()
    assert saved["has_pending_draft"] is True
    assert saved["published_payload"]["hero"]["title"] == original_title

    # Storefront público NO debe ver el borrador todavía
    r_pub_before = await client.get("/v1/pages/nosotros")
    assert r_pub_before.status_code == 200
    assert r_pub_before.json()["content"]["hero"]["title"] == original_title

    # 2. Guardar borrador igual a publicado retorna automáticamente a has_pending_draft=False
    r_same = await admin.put(
        "/pages/nosotros/draft",
        json={"expected_revision_id": saved["revision_id"], "draft_payload": nosotros["published_payload"]},
    )
    assert r_same.status_code == 200
    assert r_same.json()["has_pending_draft"] is False

    # 3. Guardar nuevamente, ejecutar preflight y publicar
    r_save2 = await admin.put(
        "/pages/nosotros/draft",
        json={"expected_revision_id": r_same.json()["revision_id"], "draft_payload": draft},
    )
    assert r_save2.status_code == 200
    rev2 = r_save2.json()["revision_id"]

    r_pre = await admin.get("/pages/publish/preflight?page_key=nosotros")
    assert r_pre.status_code == 200
    assert r_pre.json()["can_publish"] is True

    r_pub = await admin.post(
        "/pages/publish",
        json={"page_key": "nosotros", "expected_revision_id": rev2},
    )
    assert r_pub.status_code == 200
    assert r_pub.json()["pages"]["nosotros"]["has_pending_draft"] is False
    assert r_pub.json()["pages"]["nosotros"]["published_payload"]["hero"]["title"] == "Nuevo Manifiesto ZAVEN"

    # 4. Guardar un borrador temporal y descartarlo
    rev3 = r_pub.json()["pages"]["nosotros"]["revision_id"]
    draft_temp = copy.deepcopy(draft)
    draft_temp["hero"]["title"] = "Título Descartable"
    r_save3 = await admin.put(
        "/pages/nosotros/draft",
        json={"expected_revision_id": rev3, "draft_payload": draft_temp},
    )
    assert r_save3.status_code == 200
    r_disc = await admin.post(
        "/pages/draft/discard",
        json={"page_key": "nosotros", "expected_revision_id": r_save3.json()["revision_id"]},
    )
    assert r_disc.status_code == 200
    assert r_disc.json()["pages"]["nosotros"]["has_pending_draft"] is False
    assert r_disc.json()["pages"]["nosotros"]["draft_payload"]["hero"]["title"] == "Nuevo Manifiesto ZAVEN"


@pytest.mark.asyncio(loop_scope="session")
async def test_pg_admin_pages_us2_contacto_whatsapp_propagation(admin, client) -> None:
    """US2: Contacto valida móvil CO, deriva phone_e164 y propaga official_whatsapp_phone."""
    contacto = (await admin.get("/pages/contacto")).json()
    bad = copy.deepcopy(contacto["draft_payload"])
    bad["whatsapp"]["phone_display"] = "6011234567"  # fijo inválido
    r_bad = await admin.put(
        "/pages/contacto/draft",
        json={"expected_revision_id": contacto["revision_id"], "draft_payload": bad},
    )
    assert r_bad.status_code == 422

    good = copy.deepcopy(contacto["draft_payload"])
    good["whatsapp"]["phone_display"] = "+57 315 555 0199"
    r_save = await admin.put(
        "/pages/contacto/draft",
        json={"expected_revision_id": contacto["revision_id"], "draft_payload": good},
    )
    assert r_save.status_code == 200
    assert r_save.json()["draft_payload"]["whatsapp"]["phone_e164"] == "573155550199"

    r_pub = await admin.post(
        "/pages/publish",
        json={"page_key": "contacto", "expected_revision_id": r_save.json()["revision_id"]},
    )
    assert r_pub.status_code == 200

    # Propagación global a /v1/pages y /v1/pages/preguntas_frecuentes
    r_faq_pub = await client.get("/v1/pages/preguntas_frecuentes")
    assert r_faq_pub.status_code == 200
    assert r_faq_pub.json()["official_whatsapp_phone"] == "573155550199"


@pytest.mark.asyncio(loop_scope="session")
async def test_pg_admin_pages_us3_faq_and_independence_from_home(admin) -> None:
    """US3: FAQ rechaza categoría vacía y no interfiere con storefront_settings.faq."""
    home_faq_before = (await admin.get("/storefront/sections/faq")).json()["published_payload"]
    faq = (await admin.get("/pages/preguntas_frecuentes")).json()
    bad = copy.deepcopy(faq["draft_payload"])
    bad["categories"][0]["items"] = []
    r_bad = await admin.put(
        "/pages/preguntas_frecuentes/draft",
        json={"expected_revision_id": faq["revision_id"], "draft_payload": bad},
    )
    assert r_bad.status_code == 422

    home_faq_after = (await admin.get("/storefront/sections/faq")).json()["published_payload"]
    assert home_faq_after == home_faq_before


@pytest.mark.asyncio(loop_scope="session")
async def test_pg_admin_pages_us4_retracto_triple_protection_and_us5_privacy(admin, app) -> None:
    """US4/US5: Triple blindaje de #retracto (API 422 + PostgreSQL CHECK) y validación legal."""
    terms = (await admin.get("/pages/terminos_y_condiciones")).json()
    without_retracto = copy.deepcopy(terms["draft_payload"])
    without_retracto["sections"] = [
        s for s in without_retracto["sections"] if s.get("anchor_id") != "retracto"
    ]
    r_del = await admin.put(
        "/pages/terminos_y_condiciones/draft",
        json={"expected_revision_id": terms["revision_id"], "draft_payload": without_retracto},
    )
    assert r_del.status_code == 422
    assert r_del.json()["error"]["code"] == "protected_section_violation"

    # Blindaje directo en motor PostgreSQL (incluso con is_protected no booleano)
    bad_non_bool = copy.deepcopy(terms["draft_payload"])
    for sec in bad_non_bool["sections"]:
        if sec.get("anchor_id") == "retracto":
            sec["is_protected"] = "true"
    with pytest.raises(Exception):
        async with app.state.db.admin("test:direct") as conn:
            await conn.execute(
                "UPDATE zaven.storefront_pages SET draft_payload = %s::jsonb WHERE page_key = 'terminos_y_condiciones'",
                [json.dumps(bad_non_bool)],
            )

    # US5: Privacidad rechaza javascript: y ancla reservada
    priv = (await admin.get("/pages/politica_de_privacidad")).json()
    bad_xss = copy.deepcopy(priv["draft_payload"])
    bad_xss["sections"][0]["paragraphs"][0] = "Ver [mal](javascript:alert(1))"
    r_xss = await admin.put(
        "/pages/politica_de_privacidad/draft",
        json={"expected_revision_id": priv["revision_id"], "draft_payload": bad_xss},
    )
    assert r_xss.status_code == 422
    assert r_xss.json()["error"]["code"] == "invalid_link_destination"


@pytest.mark.asyncio(loop_scope="session")
async def test_pg_admin_pages_us6_concurrency_409_and_immutable_audit(admin) -> None:
    """US6: 409 concurrency_conflict en save/discard/publish y auditoría inmutable en /admin/v1/audit/events."""
    nosotros = (await admin.get("/pages/nosotros")).json()
    stale_rev = str(uuid.uuid4())

    r_409_save = await admin.put(
        "/pages/nosotros/draft",
        json={"expected_revision_id": stale_rev, "draft_payload": nosotros["draft_payload"]},
    )
    assert r_409_save.status_code == 409
    assert r_409_save.json()["error"]["code"] == "concurrency_conflict"
    assert r_409_save.json()["error"]["details"]["page_key"] == "nosotros"

    r_409_pub = await admin.post(
        "/pages/publish",
        json={"page_key": "nosotros", "expected_revision_id": stale_rev},
    )
    assert r_409_pub.status_code == 409

    r_409_disc = await admin.post(
        "/pages/draft/discard",
        json={"page_key": "nosotros", "expected_revision_id": stale_rev},
    )
    assert r_409_disc.status_code == 409

    # Verificar eventos de auditoría (PostgreSQL old_data/new_data -> API old_values/new_values)
    r_audit = await admin.get("/audit/events?table=storefront_pages&limit=20")
    assert r_audit.status_code == 200
    events = r_audit.json()
    assert len(events) >= 1
    first = events[0]
    assert first["table_name"] == "storefront_pages"
    assert "old_values" in first
    assert "new_values" in first
    assert first["actor"]
