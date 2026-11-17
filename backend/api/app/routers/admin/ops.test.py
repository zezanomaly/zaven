import pytest

pytestmark = pytest.mark.asyncio(loop_scope="session")


async def test_audit_records_api_actor_and_prices(admin, seed):
    await admin.patch("/products/DIST", json={"price_cop": 125000})
    await admin.patch("/products/DIST", json={"price_cop": 119000})
    prod = await admin.get("/products/DIST")
    assert prod.json()["price_cop"] == 119000
    timeline = (await admin.get("/audit/products/DIST/price-timeline")).json()
    assert [t["price_cop"] for t in timeline][-2:] == [125000, 119000]
    assert timeline[-1]["previous_price_cop"] == 125000
    assert all(t["actor"] == "api:test-admin" for t in timeline)
    activity = (await admin.get("/audit/activity", params={"hours": 24})).json()
    assert any(a["actor"] == "api:test-admin" and a["table_name"] == "products" for a in activity)
    assert (await admin.get("/audit/records/products/not-a-number")).json() == []
    assert (await admin.get("/audit/records/Bad;Table/1")).status_code == 422
    assert (await admin.get("/audit/activity", params={"hours": 0})).status_code == 422
    assert (await admin.get("/audit/products/NOPE/price-timeline")).status_code == 404


async def test_no_pii_in_audit_and_integrity_clean(admin, client, seed, outbox):
    await client.post("/v1/leads", json={"email": "pii@example.com", "full_name": "Nombre Privado", "collection_slug": "muestra-api", "source": "hero_form", "consent": True})
    deleted = (await admin.get("/audit/deletions", params={"hours": 24})).json()
    assert "pii@example.com" not in str(deleted) and "Nombre Privado" not in str(deleted)
    assert (await admin.get("/ops/integrity")).json() == []


async def test_audit_events_endpoint(admin, seed):
    await admin.patch("/products/DIST", json={"price_cop": 130000})
    resp = await admin.get("/audit/events", params={"table": "products", "action": "UPDATE"})
    assert resp.status_code == 200
    events = resp.json()
    assert isinstance(events, list)
    if events:
        first = events[0]
        assert "id" in first
        assert "changed_at" in first
        assert "actor" in first
        assert first["table_name"] == "products"
        assert first["action"] == "UPDATE"
        assert "old_values" in first
        assert "new_values" in first
