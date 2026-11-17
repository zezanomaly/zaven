import asyncio

import pytest

pytestmark = pytest.mark.asyncio(loop_scope="session")


async def test_inventory_movements_ledger_and_negative_stock(admin, seed):
    sku = "ZVN-DIST-MR-M"
    inv_rows = (await admin.get("/inventory")).json()
    target_row = next(x for x in inv_rows if x["sku"] == sku)
    assert isinstance(target_row.get("variant_id"), int) and target_row["variant_id"] > 0
    assert target_row.get("product_title") == target_row["product_name"]
    variant_id = target_row["variant_id"]

    r = await admin.post("/inventory/movements", json={"variant_id": variant_id, "quantity_delta": 10, "reason": "restock", "reference": "OC-1"})
    assert r.status_code == 201 and r.json()["on_hand_after"] == 10 and r.json()["variant_id"] == variant_id and r.json()["created_by"] == "api:test-admin"
    w = await admin.post("/inventory/movements", json={"sku": sku, "quantity_delta": -4, "reason": "write_off", "note": "defecto"})
    assert w.json()["on_hand_after"] == 6
    over = await admin.post("/inventory/movements", json={"variant_id": variant_id, "quantity_delta": -7, "reason": "write_off"})
    assert over.status_code == 409 and over.json()["error"]["code"] == "insufficient_stock"
    wrong = await admin.post("/inventory/movements", json={"variant_id": variant_id, "quantity_delta": 5, "reason": "write_off"})
    assert wrong.status_code == 422 and wrong.json()["error"]["code"] == "invalid_movement"
    assert (await admin.post("/inventory/movements", json={"variant_id": variant_id, "quantity_delta": 0, "reason": "adjustment"})).status_code == 422
    ledger = (await admin.get(f"/inventory/{sku}/ledger")).json()
    assert [row["running_balance"] for row in ledger] == [10, 6]
    assert (await admin.get(f"/inventory/{sku}")).json()["on_hand"] == ledger[-1]["running_balance"] == 6
    assert (await admin.post("/inventory/movements", json={"sku": "ZVN-NOPE-XX-M", "quantity_delta": 1, "reason": "restock"})).status_code == 422
    assert (await admin.post("/inventory/movements", json={"variant_id": 999999, "quantity_delta": 1, "reason": "restock"})).status_code == 422


async def test_last_unit_race_only_one_wins(admin, seed):
    sku = "ZVN-DIST-MR-L"
    assert (await admin.post("/inventory/movements", json={"sku": sku, "quantity_delta": 1, "reason": "initial_stock"})).status_code == 201
    results = await asyncio.gather(*[admin.post("/inventory/movements", json={"sku": sku, "quantity_delta": -1, "reason": "write_off"}) for _ in range(6)])
    assert sorted(r.status_code for r in results) == [201, 409, 409, 409, 409, 409]
    assert (await admin.get(f"/inventory/{sku}")).json()["on_hand"] == 0


async def test_threshold_low_stock_and_value(admin, seed):
    r = await admin.patch("/inventory/ZVN-DIST-NG-M/threshold", json={"low_stock_threshold": 20})
    assert r.status_code == 200 and r.json()["availability_status"] == "low_stock"
    low = {x["sku"] for x in (await admin.get("/inventory/low-stock")).json()}
    assert "ZVN-DIST-NG-M" in low
    assert (await admin.patch("/inventory/ZVN-DIST-NG-M/threshold", json={"low_stock_threshold": -1})).status_code == 422
    value = {v["collection"]: v for v in (await admin.get("/inventory/value")).json()}
    assert value["TOTAL"]["units"] >= value["muestra-api"]["units"] > 0
    await admin.patch("/inventory/ZVN-DIST-NG-M/threshold", json={"low_stock_threshold": 0})
    found = (await admin.get("/inventory", params={"q": "dist", "status": "available"})).json()
    assert all(x["availability_status"] == "available" for x in found)
    assert (await admin.get("/inventory", params={"status": "otro"})).status_code == 422
