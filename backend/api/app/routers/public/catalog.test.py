import pytest

pytestmark = pytest.mark.asyncio(loop_scope="session")


async def test_collections_listed_with_phase_and_cache(client, seed):
    r = await client.get("/v1/collections")
    assert r.status_code == 200
    by_slug = {c["slug"]: c for c in r.json()}
    assert by_slug["muestra-api"]["launch_phase"] == "live"
    assert by_slug["proxima-api"]["launch_phase"] == "upcoming"
    assert "max-age" in r.headers["cache-control"]
    assert r.headers["x-request-id"]
    assert r.headers["x-content-type-options"] == "nosniff"


async def test_products_of_collection_and_upcoming_hides_pieces(client, seed):
    r = await client.get("/v1/collections/muestra-api/products")
    assert [p["slug"] for p in r.json()] == ["distorsion"]
    assert (await client.get("/v1/collections/proxima-api/products")).json() == []
    assert (await client.get("/v1/collections/no-existe/products")).status_code == 404
    assert (await client.get("/v1/collections/NO_VALIDO/products")).status_code == 422


async def test_product_detail_contract(client, seed):
    r = await client.get("/v1/products/distorsion")
    assert r.status_code == 200
    p = r.json()
    assert p["price_cop"] == 119000 and p["fit_type_code"] == "oversize"
    assert set(p["available_sizes"]) == {"M", "L"}
    assert {v["sku"] for v in p["variants"]} == {"ZVN-DIST-NG-M", "ZVN-DIST-NG-L", "ZVN-DIST-MR-M", "ZVN-DIST-MR-L"}
    assert p["media"][0]["role"] == "cover" and p["media"][0]["alt_text"]
    assert [row["size_code"] for row in p["size_chart"]["rows"]] == ["M", "L"]
    assert p["size_chart"]["tolerance_cm"] == 1.5
    # nada interno: ni ids ni cantidades de stock
    assert not {"id", "product_id", "variant_id", "collection_id", "on_hand"} & set(p)
    assert all("on_hand" not in v for v in p["variants"])
    assert (await client.get("/v1/products/no-existe")).status_code == 404


async def test_availability_reflects_stock(client, seed, admin):
    stock = (await admin.get("/inventory/ZVN-DIST-MR-M")).json()["on_hand"]
    if stock:
        await admin.post("/inventory/movements", json={"sku": "ZVN-DIST-MR-M", "quantity_delta": -stock, "reason": "write_off"})
    variants = {v["sku"]: v["availability_status"] for v in (await client.get("/v1/products/distorsion")).json()["variants"]}
    assert variants["ZVN-DIST-NG-M"] == "available"
    assert variants["ZVN-DIST-MR-M"] == "sold_out"          # agotada
    assert variants["ZVN-DIST-NG-L"] == "low_stock"          # 3 unidades con umbral 5


async def test_search_filters_and_accents(client, seed):
    assert [p["slug"] for p in (await client.get("/v1/products", params={"q": "distorsion"})).json()] == ["distorsion"]
    assert [p["slug"] for p in (await client.get("/v1/products", params={"q": "DISTORSIÓN"})).json()] == ["distorsion"]
    assert (await client.get("/v1/products", params={"q": "zzz"})).json() == []
    assert len((await client.get("/v1/products", params={"size": "M", "fit": "oversize", "only_available": "true"})).json()) == 1
    assert (await client.get("/v1/products", params={"min_price": 200000})).json() == []
    assert (await client.get("/v1/products", params={"size": "m"})).status_code == 422
    # un intento de inyección es un texto más: no rompe nada y no devuelve filas
    assert (await client.get("/v1/products", params={"q": "'; DROP TABLE zaven.products; --"})).json() == []
    assert (await client.get("/v1/products/distorsion")).status_code == 200
