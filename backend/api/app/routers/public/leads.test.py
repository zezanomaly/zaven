import asyncio

import pytest

from conftest import token_from_link

pytestmark = pytest.mark.asyncio(loop_scope="session")


async def test_lead_double_opt_in_flow(client, seed, outbox):
    body = {"email": "Ana.Prueba@Example.com", "full_name": "Ana", "collection_slug": "muestra-api",
            "source": "hero_form", "consent": True}
    r = await client.post("/v1/leads", json=body)
    assert r.status_code == 202 and r.json()["status"] == "received"
    assert len(outbox) == 1 and outbox[0]["to"] == "ana.prueba@example.com"
    assert outbox[0]["link"].startswith("https://zaven.test/confirmar?token=")
    token = token_from_link(outbox[0]["link"])

    assert (await client.post("/v1/subscriptions/confirm", json={"token": "x" * 43})).status_code == 400
    ok = await client.post("/v1/subscriptions/confirm", json={"token": token})
    assert ok.status_code == 200 and ok.json() == {"status": "confirmed"}
    again = await client.post("/v1/subscriptions/confirm", json={"token": token})
    assert again.status_code == 400 and again.json()["error"]["code"] == "invalid_or_expired_token"


async def test_register_response_is_uniform(client, seed, outbox):
    """Nuevo, pendiente y ya activo devuelven exactamente lo mismo (no se puede enumerar correos)."""
    body = {"email": "uniforme@example.com", "collection_slug": "muestra-api", "source": "hero_form", "consent": True}
    first = await client.post("/v1/leads", json=body)             # nuevo -> pendiente, envía correo
    second = await client.post("/v1/leads", json=body)            # pendiente -> renueva token, envía correo
    assert len(outbox) == 2
    token = token_from_link(outbox[-1]["link"])
    assert (await client.post("/v1/subscriptions/confirm", json={"token": token})).status_code == 200
    third = await client.post("/v1/leads", json=body)             # ya activo -> no envía nada
    assert len(outbox) == 2
    assert first.status_code == second.status_code == third.status_code == 202
    assert first.json() == second.json() == third.json()


async def test_lead_validation_and_honeypot(client, seed, outbox):
    base = {"email": "valid@example.com", "collection_slug": "muestra-api", "source": "hero_form", "consent": True}
    assert (await client.post("/v1/leads", json={**base, "consent": False})).status_code == 422
    assert (await client.post("/v1/leads", json={**base, "email": "no-es-correo"})).status_code == 422
    assert (await client.post("/v1/leads", json={**base, "collection_slug": None})).status_code == 422
    assert (await client.post("/v1/leads", json={**base, "source": "Con Espacios"})).status_code == 422
    assert (await client.post("/v1/leads", json={**base, "extra": 1})).status_code == 422
    unknown = await client.post("/v1/leads", json={**base, "collection_slug": "no-existe"})
    assert unknown.status_code == 404 and unknown.json()["error"]["code"] == "collection_not_available"
    bot = await client.post("/v1/leads", json={**base, "website": "http://spam"})
    assert bot.status_code == 202 and outbox == []               # señuelo: responde igual y no guarda ni envía
    brand = await client.post("/v1/leads", json={"email": "marca@example.com", "purpose": "brand_news",
                                                 "source": "footer", "consent": True})
    assert brand.status_code == 202 and len(outbox) == 1


async def test_validation_errors_do_not_echo_input(client, seed):
    r = await client.post("/v1/leads", json={"email": "secreto-no-correo", "source": "x", "consent": True, "collection_slug": "muestra-api"})
    assert r.status_code == 422 and "secreto-no-correo" not in r.text


async def test_unsubscribe_is_idempotent_and_does_not_reveal(client, seed, admin, outbox):
    body = {"email": "baja@example.com", "collection_slug": "muestra-api", "source": "hero_form", "consent": True}
    await client.post("/v1/leads", json=body)
    token = token_from_link(outbox[-1]["link"])
    await client.post("/v1/subscriptions/confirm", json={"token": token})
    lst = (await admin.get("/collections/muestra-api/launch-list")).json()
    lead = next(x for x in lst if x["email"] == "baja@example.com")
    r = await client.post("/v1/subscriptions/unsubscribe", json={"lead_id": lead["public_id"]})
    assert r.status_code == 200 and r.json() == {"status": "unsubscribed"}
    assert (await client.post("/v1/subscriptions/unsubscribe", json={"lead_id": lead["public_id"]})).status_code == 200
    unknown = await client.post("/v1/subscriptions/unsubscribe", json={"lead_id": "00000000-0000-4000-8000-000000000000"})
    assert unknown.status_code == 200 and unknown.json() == r.json()
    assert all(x["email"] != "baja@example.com" for x in (await admin.get("/collections/muestra-api/launch-list")).json())


async def test_rate_limit_on_leads(client, app, seed):
    app.state.lead_limiter.limit = 3
    try:
        body = {"email": "rl@example.com", "collection_slug": "muestra-api", "source": "hero_form", "consent": True}
        codes = [(await client.post("/v1/leads", json=body)).status_code for _ in range(5)]
        assert codes[:3] == [202, 202, 202] and codes[3:] == [429, 429]
        r = await client.post("/v1/leads", json=body)
        assert r.headers["retry-after"] and r.json()["error"]["code"] == "rate_limited"
    finally:
        app.state.lead_limiter.limit = 1000


async def test_concurrent_registers_same_email(client, seed, outbox):
    body = {"email": "carrera@example.com", "collection_slug": "muestra-api", "source": "hero_form", "consent": True}
    results = await asyncio.gather(*[client.post("/v1/leads", json=body) for _ in range(8)])
    assert {r.status_code for r in results} == {202}
