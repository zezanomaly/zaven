"""Pruebas unitarias y de contrato HTTP (MockTransport) para BrevoClient (T006 · FR-002, FR-012, FR-020, FR-021)."""
from __future__ import annotations

import asyncio
import json
import sys

import httpx
import pytest

if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

from app.services.brevo_client import (
    BrevoClient,
    BrevoDegradedError,
    BrevoProviderError,
    map_brevo_status_to_canonical,
)


def _make_client(
    handler,
    *,
    api_key: str = "xkeysib-super-secret-token-12345",
    sleep_delays: list[float] | None = None,
) -> BrevoClient:
    recorded = sleep_delays if sleep_delays is not None else []

    async def _fake_sleep(seconds: float) -> None:
        recorded.append(seconds)

    transport = httpx.MockTransport(handler)
    return BrevoClient(
        api_key=api_key,
        transport=transport,
        sleep_fn=_fake_sleep,
    )


async def test_get_catalogs_filters_active_templates_senders_and_lists():
    calls: list[tuple[str, str]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append((request.method, str(request.url)))
        assert request.headers.get("api-key") == "xkeysib-super-secret-token-12345"
        if request.url.path == "/v3/smtp/templates":
            return httpx.Response(
                200,
                json={
                    "count": 2,
                    "templates": [
                        {"id": 10, "name": "Drop Active", "subject": "Nuevo drop", "isActive": True},
                        {"id": 11, "name": "Draft Inactive", "subject": "Old", "isActive": False},
                    ],
                },
            )
        if request.url.path == "/v3/contacts/lists":
            return httpx.Response(
                200,
                json={
                    "count": 2,
                    "lists": [
                        {"id": 5, "name": "Comunidad ZAVEN", "uniqueSubscribers": 1240},
                        {"id": 6, "name": "Vacía", "totalSubscribers": 0},
                    ],
                },
            )
        if request.url.path == "/v3/senders":
            return httpx.Response(
                200,
                json={
                    "senders": [
                        {"id": 1, "name": "ZAVEN Oficial", "email": "Marketing@Zaven.co", "active": True},
                        {"id": 2, "name": "Sin verificar", "email": "unverified@zaven.co", "active": False},
                    ]
                },
            )
        return httpx.Response(404)

    client = _make_client(handler)
    templates = await client.list_active_templates()
    lists = await client.list_contact_lists()
    senders = await client.list_verified_senders()

    assert len(templates) == 1
    assert templates[0].id == 10
    assert templates[0].is_active is True
    assert len(lists) == 2
    assert lists[0].confirmed_subscribers == 1240
    assert lists[1].confirmed_subscribers == 0
    assert len(senders) == 1
    assert senders[0].email == "marketing@zaven.co"
    assert any("templateStatus=true" in url for _, url in calls)


async def test_idempotent_reads_retry_twice_with_exponential_backoff_and_retry_after():
    attempts = 0
    sleeps: list[float] = []

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal attempts
        attempts += 1
        if attempts == 1:
            return httpx.Response(429, headers={"Retry-After": "2"}, json={"message": "rate limited"})
        if attempts == 2:
            return httpx.Response(503, json={"message": "unavailable"})
        return httpx.Response(200, json={"senders": [{"id": 7, "name": "ZAVEN", "email": "hola@zaven.co", "active": True}]})

    client = _make_client(handler, sleep_delays=sleeps)
    senders = await client.list_verified_senders()
    assert len(senders) == 1
    assert attempts == 3
    assert sleeps == [2.0, 3.0]


async def test_create_and_send_campaign_never_retry_automatically_fr020():
    create_attempts = 0
    send_attempts = 0
    sleeps: list[float] = []

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal create_attempts, send_attempts
        if request.url.path == "/v3/emailCampaigns":
            create_attempts += 1
            return httpx.Response(503, json={"message": "transient outage"})
        if request.url.path.endswith("/sendNow"):
            send_attempts += 1
            return httpx.Response(504, json={"message": "gateway timeout"})
        return httpx.Response(404)

    client = _make_client(handler, sleep_delays=sleeps)

    with pytest.raises(BrevoProviderError):
        await client.create_campaign(
            name="Boletín Diciembre",
            subject="Lanzamiento cápsula",
            template_id=10,
            list_id=5,
            sender_id=1,
            sender_name="ZAVEN",
            sender_email="hola@zaven.co",
        )

    with pytest.raises(BrevoProviderError):
        await client.send_campaign_now(999)

    assert create_attempts == 1
    assert send_attempts == 1
    assert sleeps == []


async def test_revoked_or_missing_api_key_raises_degraded_without_leaking_secret():
    secret = "xkeysib-never-expose-987654321"
    client_missing = _make_client(lambda r: httpx.Response(200), api_key="")
    with pytest.raises(BrevoDegradedError) as exc_missing:
        await client_missing.list_verified_senders()
    assert secret not in str(exc_missing.value)

    client_revoked = _make_client(
        lambda r: httpx.Response(401, json={"code": "unauthorized", "message": f"bad key {secret}"}),
        api_key=secret,
    )
    with pytest.raises(BrevoDegradedError) as exc_revoked:
        await client_revoked.list_verified_senders()
    assert secret not in str(exc_revoked.value)


async def test_import_contacts_and_propagation_delete_blacklist_are_idempotent_and_pii_safe():
    seen_payloads: list[dict] = []

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/v3/contacts/import":
            seen_payloads.append(json.loads(request.content.decode("utf-8")))
            return httpx.Response(202, json={"processId": 444})
        if request.method == "PUT" and request.url.path.startswith("/v3/contacts/"):
            return httpx.Response(404, json={"code": "document_not_found"})
        if request.method == "DELETE" and request.url.path.startswith("/v3/contacts/"):
            return httpx.Response(404, json={"code": "document_not_found"})
        return httpx.Response(500, text="unexpected")

    client = _make_client(handler)
    process_id = await client.import_contacts_batch(
        list_id=5,
        contacts=[{"email": "titular@zaven.co", "attributes": {"NOMBRE": ""}}],
    )
    assert process_id == 444
    assert seen_payloads[0]["listIds"] == [5]
    assert seen_payloads[0]["updateExistingContacts"] is True
    assert seen_payloads[0]["emailBlacklist"] is False

    # 404 en baja/eliminación debe tratarse como éxito idempotente
    await client.blacklist_contact("titular@zaven.co", unlink_list_ids=[5])
    await client.delete_contact("titular@zaven.co")


async def test_error_messages_scrub_emails_fr012():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(400, json={"code": "invalid_parameter", "message": "Invalid email secreto.cliente@dominio.co"})

    client = _make_client(handler)
    with pytest.raises(BrevoProviderError) as exc_info:
        await client.blacklist_contact("secreto.cliente@dominio.co")
    assert "secreto.cliente@dominio.co" not in str(exc_info.value)


def test_canonical_six_state_mapping():
    assert map_brevo_status_to_canonical("draft") == "draft"
    assert map_brevo_status_to_canonical("queued", has_future_schedule=True) == "scheduled"
    assert map_brevo_status_to_canonical("queued", has_future_schedule=False) == "sending"
    assert map_brevo_status_to_canonical("inProcess") == "sending"
    assert map_brevo_status_to_canonical("inReview") == "sending"
    assert map_brevo_status_to_canonical("sent") == "sent"
    assert map_brevo_status_to_canonical("suspended") == "failed"
    assert map_brevo_status_to_canonical("cancelled") == "cancelled"
    assert map_brevo_status_to_canonical("cancelling") == "cancelled"
    assert map_brevo_status_to_canonical("archive") == "cancelled"


def test_t045_no_silent_except_exception_in_brevo_and_leads():
    import ast
    from pathlib import Path

    app_dir = Path(__file__).resolve().parents[1]
    targets = [
        app_dir / "services" / "brevo_client.py",
        app_dir / "routers" / "public" / "leads.py",
    ]
    violations: list[str] = []
    for file_path in targets:
        tree = ast.parse(file_path.read_text(encoding="utf-8"), filename=str(file_path))
        for node in ast.walk(tree):
            if not isinstance(node, ast.ExceptHandler):
                continue
            is_broad = node.type is None or (isinstance(node.type, ast.Name) and node.type.id == "Exception")
            if not is_broad:
                continue
            only_pass = len(node.body) == 1 and isinstance(node.body[0], ast.Pass)
            only_empty_dict_return = (
                len(node.body) == 1
                and isinstance(node.body[0], ast.Return)
                and isinstance(node.body[0].value, ast.Dict)
                and len(node.body[0].value.keys) == 0
            )
            if only_pass or only_empty_dict_return:
                violations.append(f"{file_path.name}:{node.lineno}")
    assert violations == [], f"Bloques except Exception silenciosos detectados (T045): {violations}"

