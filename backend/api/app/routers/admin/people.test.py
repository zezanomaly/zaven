import pytest

from conftest import token_from_link

pytestmark = pytest.mark.asyncio(loop_scope="session")


async def test_launch_list_and_erasure(client, admin, seed, outbox):
    body = {"email": "supresion@example.com", "full_name": "Persona Real", "collection_slug": "muestra-api", "source": "hero_form", "consent": True}
    await client.post("/v1/leads", json=body)
    await client.post("/v1/subscriptions/confirm", json={"token": token_from_link(outbox[-1]["link"])})
    lst = (await admin.get("/collections/muestra-api/launch-list")).json()
    lead = next(x for x in lst if x["email"] == "supresion@example.com")
    assert lead["consent_policy_version"] == "politica-test-v1"
    done = await admin.post(f"/leads/{lead['public_id']}/anonymize")
    assert done.status_code == 200 and done.json() == {"anonymized": True}
    assert (await admin.post(f"/leads/{lead['public_id']}/anonymize")).json() == {"anonymized": False}
    after = (await admin.get("/collections/muestra-api/launch-list")).json()
    assert all(x["public_id"] != lead["public_id"] for x in after)
    assert (await admin.post("/leads/00000000-0000-4000-8000-000000000000/anonymize")).status_code == 404
    assert (await admin.get("/collections/no-existe/launch-list")).status_code == 404
