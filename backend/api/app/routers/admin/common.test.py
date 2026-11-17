import pytest

from conftest import ADMIN_AUTH

pytestmark = pytest.mark.asyncio(loop_scope="session")


async def test_auth_required_and_rate_limited(client, app, seed):
    assert (await client.get("/admin/v1/products")).status_code == 401
    r = await client.get("/admin/v1/products", headers={"Authorization": "Bearer otra-clave"})
    assert r.status_code == 401 and r.headers["www-authenticate"] == "Bearer"
    assert (await client.get("/admin/v1/products", headers=ADMIN_AUTH)).status_code == 200
    app.state.admin_fail_limiter.limit = 3
    app.state.admin_fail_limiter.reset()
    try:
        codes = [(await client.get("/admin/v1/products", headers={"Authorization": "Bearer x"})).status_code for _ in range(5)]
        assert codes == [401, 401, 401, 429, 429]
        # una clave válida no se bloquea por los fallos ajenos al conteo de éxitos
        assert (await client.get("/admin/v1/products", headers=ADMIN_AUTH)).status_code == 200
    finally:
        app.state.admin_fail_limiter.limit = 1000


async def test_admin_responses_are_not_cached(admin, seed):
    r = await admin.get("/products")
    assert r.headers["cache-control"] == "no-store"
