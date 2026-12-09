import asyncio

import pytest

from conftest import token_from_link

pytestmark = pytest.mark.asyncio(loop_scope="session")

NEUTRAL_SUCCESS_MESSAGE = (
    "¡Gracias! Si tu correo aún no está confirmado, revisa tu bandeja de entrada "
    "o carpeta de spam para completar tu acceso prioritario."
)


async def test_lead_double_opt_in_flow(client, seed, outbox):
    body = {
        "email": "  Ana.Prueba@Example.COM  ",
        "full_name": "  Ana  ",
        "collection_slug": "muestra-api",
        "source": "hero_form",
        "consent": True,
    }
    r = await client.post("/v1/leads", json=body)
    assert r.status_code == 202
    assert r.json() == {"status": "received", "message": NEUTRAL_SUCCESS_MESSAGE}
    assert len(outbox) == 1 and outbox[0]["to"] == "ana.prueba@example.com"
    assert outbox[0]["link"].startswith("https://zaven.test/confirmar?token=")
    token = token_from_link(outbox[0]["link"])

    assert (await client.post("/v1/subscriptions/confirm", json={"token": "x" * 43})).status_code == 400
    ok = await client.post("/v1/subscriptions/confirm", json={"token": token})
    assert ok.status_code == 200 and ok.json() == {"status": "confirmed"}
    again = await client.post("/v1/subscriptions/confirm", json={"token": token})
    assert again.status_code == 400 and again.json()["error"]["code"] == "invalid_or_expired_token"


async def test_register_response_is_uniform_across_lifecycle_and_cooldown(client, app, seed, outbox):
    """Anti-enumeración estricta (FR-004) + enfriamiento 15 min / tope 3 despachos (FR-008)."""
    email = "uniforme@example.com"
    body = {"email": email, "collection_slug": "muestra-api", "source": "hero_form", "consent": True}

    # 1. Correo nuevo -> pendiente, despacha 1er correo
    first = await client.post("/v1/leads", json=body)
    assert first.status_code == 202
    assert first.json() == {"status": "received", "message": NEUTRAL_SUCCESS_MESSAGE}
    assert len(outbox) == 1

    # 2. Reenvío inmediato (< 15 min) -> pending_throttled, NO despacha correo pero respuesta idéntica
    throttled = await client.post("/v1/leads", json=body)
    assert throttled.status_code == 202
    assert throttled.json() == first.json()
    assert len(outbox) == 1

    # Guardar confirmation_expires_at original y envejecer last_confirmation_sent_at 16 minutos
    async with app.state.db.admin("test:cooldown") as conn:
        cur = await conn.execute(
            """
            SELECT s.id, s.confirmation_expires_at, s.confirmation_send_count
              FROM zaven.subscriptions s
              JOIN zaven.leads l ON l.id = s.lead_id
             WHERE l.email = %s
            """,
            [email],
        )
        row1 = await cur.fetchone()
        assert row1 is not None
        sub_id, orig_expires_at, count1 = row1[0], row1[1], row1[2]
        assert count1 == 1
        await conn.execute(
            "UPDATE zaven.subscriptions SET last_confirmation_sent_at = now() - interval '16 minutes' WHERE id = %s",
            [sub_id],
        )

    # 2b. Reenvío tras >= 15 min -> despacha 2do correo sin extender confirmation_expires_at original
    second_sent = await client.post("/v1/leads", json=body)
    assert second_sent.status_code == 202 and second_sent.json() == first.json()
    assert len(outbox) == 2

    async with app.state.db.admin("test:cooldown") as conn:
        cur = await conn.execute(
            "SELECT confirmation_expires_at, confirmation_send_count FROM zaven.subscriptions WHERE id = %s",
            [sub_id],
        )
        row2 = await cur.fetchone()
        assert row2 is not None
        assert row2[0] == orig_expires_at
        assert row2[1] == 2
        await conn.execute(
            "UPDATE zaven.subscriptions SET last_confirmation_sent_at = now() - interval '16 minutes' WHERE id = %s",
            [sub_id],
        )

    # 3er despacho permitido (tope = 3)
    third_sent = await client.post("/v1/leads", json=body)
    assert third_sent.status_code == 202 and third_sent.json() == first.json()
    assert len(outbox) == 3

    # Aunque pasen otros 16 min, el tope de 3 despachos suprime el 4to envío
    async with app.state.db.admin("test:cooldown") as conn:
        await conn.execute(
            "UPDATE zaven.subscriptions SET last_confirmation_sent_at = now() - interval '16 minutes' WHERE id = %s",
            [sub_id],
        )
    capped = await client.post("/v1/leads", json=body)
    assert capped.status_code == 202 and capped.json() == first.json()
    assert len(outbox) == 3

    # Confirmar suscripción reinicia confirmation_send_count = 0 y last_confirmation_sent_at = NULL
    token = token_from_link(outbox[-1]["link"])
    assert (await client.post("/v1/subscriptions/confirm", json={"token": token})).status_code == 200
    async with app.state.db.admin("test:cooldown") as conn:
        cur = await conn.execute(
            "SELECT status, confirmation_send_count, last_confirmation_sent_at FROM zaven.subscriptions WHERE id = %s",
            [sub_id],
        )
        confirmed_row = await cur.fetchone()
        assert confirmed_row == ("active", 0, None)

    # 4. Ya confirmado/activo -> respuesta idéntica y NO despacha correo
    already_active = await client.post("/v1/leads", json=body)
    assert already_active.status_code == 202 and already_active.json() == first.json()
    assert len(outbox) == 3


async def test_register_expired_unsubscribed_and_anonymized_states(client, app, seed, outbox):
    """Estados 3 (pendiente expirado > 48h), 5 (dado de baja) y 6 (anonimizado Ley 1581)."""
    # Estado 3: pendiente expirado (> 48 h) renueva ventana y reinicia contador a 1
    expired_email = "expirado@example.com"
    expired_body = {"email": expired_email, "purpose": "brand_news", "source": "home_final_cta", "consent": True}
    r1 = await client.post("/v1/leads", json=expired_body)
    assert r1.status_code == 202 and r1.json()["message"] == NEUTRAL_SUCCESS_MESSAGE
    assert len(outbox) == 1

    async with app.state.db.admin("test:expired") as conn:
        await conn.execute(
            """
            UPDATE zaven.subscriptions s
               SET confirmation_expires_at = now() - interval '1 hour',
                   confirmation_send_count = 3
              FROM zaven.leads l
             WHERE l.id = s.lead_id AND l.email = %s
            """,
            [expired_email],
        )

    r2 = await client.post("/v1/leads", json=expired_body)
    assert r2.status_code == 202 and r2.json() == r1.json()
    assert len(outbox) == 2

    # Estado 5: dado de baja reinicia doble opt-in en pending con nuevo token
    token = token_from_link(outbox[-1]["link"])
    assert (await client.post("/v1/subscriptions/confirm", json={"token": token})).status_code == 200
    async with app.state.db.admin("test:unsub") as conn:
        cur = await conn.execute("SELECT id, public_id FROM zaven.leads WHERE email = %s", [expired_email])
        lead_row = await cur.fetchone()
        assert lead_row is not None
        lead_id, public_id = lead_row[0], lead_row[1]

    assert (await client.post("/v1/subscriptions/unsubscribe", json={"lead_id": str(public_id)})).status_code == 200
    r3 = await client.post("/v1/leads", json=expired_body)
    assert r3.status_code == 202 and r3.json() == r1.json()
    assert len(outbox) == 3

    # Estado 6: anonimizado por Ley 1581 permite registro nuevo independiente
    async with app.state.db.admin("test:anon") as conn:
        cur = await conn.execute("SELECT zaven.anonymize_lead(%s)", [lead_id])
        anon_row = await cur.fetchone()
        assert anon_row and anon_row[0] is True

    r4 = await client.post("/v1/leads", json=expired_body)
    assert r4.status_code == 202 and r4.json() == r1.json()
    assert len(outbox) == 4


async def test_lead_validation_and_honeypot(client, seed, outbox):
    base = {"email": "valid@example.com", "collection_slug": "muestra-api", "source": "hero_form", "consent": True}
    assert (await client.post("/v1/leads", json={**base, "consent": False})).status_code == 422
    assert (await client.post("/v1/leads", json={**base, "email": "no-es-correo"})).status_code == 422
    assert (await client.post("/v1/leads", json={**base, "collection_slug": None})).status_code == 422
    assert (await client.post("/v1/leads", json={**base, "source": "Con Espacios"})).status_code == 422
    assert (await client.post("/v1/leads", json={**base, "extra": 1})).status_code == 422
    assert (await client.post("/v1/leads", json={**base, "consent_privacy_policy": True})).status_code == 422
    unknown = await client.post("/v1/leads", json={**base, "collection_slug": "no-existe"})
    assert unknown.status_code in (404, 422)
    unknown_body = unknown.json()
    assert unknown_body["error"]["code"] == "VALIDATION_ERROR"
    assert "details" not in unknown_body["error"]
    bot = await client.post("/v1/leads", json={**base, "website": "http://spam"})
    assert bot.status_code == 202
    assert bot.json() == {"status": "received", "message": NEUTRAL_SUCCESS_MESSAGE}
    assert outbox == []  # señuelo: responde igual y no guarda ni envía
    brand = await client.post(
        "/v1/leads",
        json={"email": "marca@example.com", "purpose": "brand_news", "source": "footer", "consent": True},
    )
    assert brand.status_code == 202 and len(outbox) == 1


async def test_validation_errors_do_not_echo_input(client, seed):
    r = await client.post(
        "/v1/leads",
        json={"email": "secreto-no-correo", "source": "x", "consent": True, "collection_slug": "muestra-api"},
    )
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
        assert r.headers["retry-after"]
        payload = r.json()
        assert payload.get("error") == "rate_limited"
        assert payload.get("code") == "RATE_LIMITED"
    finally:
        app.state.lead_limiter.limit = 1000


async def test_concurrent_registers_same_email(client, seed, outbox):
    body = {"email": "carrera@example.com", "collection_slug": "muestra-api", "source": "hero_form", "consent": True}
    results = await asyncio.gather(*[client.post("/v1/leads", json=body) for _ in range(8)])
    assert {r.status_code for r in results} == {202}
    assert {r.json()["message"] for r in results} == {NEUTRAL_SUCCESS_MESSAGE}
    # Con enfriamiento atómico FOR UPDATE, a lo sumo 1 correo se programa en ráfaga concurrente
    assert len(outbox) == 1
