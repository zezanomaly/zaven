import pytest

pytestmark = pytest.mark.asyncio(loop_scope="session")


async def test_health_and_readiness(client):
    assert (await client.get("/healthz")).json() == {"status": "ok"}
    assert (await client.get("/readyz")).status_code == 200


async def test_public_surface_cannot_reach_admin(client, seed):
    assert (await client.get("/admin/v1/products")).status_code == 401
    assert (await client.get("/admin/v1/products", headers={"Authorization": "Bearer nope"})).status_code == 401
