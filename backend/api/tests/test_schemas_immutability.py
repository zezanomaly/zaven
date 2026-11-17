from datetime import datetime
import pytest
from pydantic import ValidationError

try:
    from app.schemas_admin import (
        Out,
        In,
        ColorCreate,
        AdminColorOut,
        AdminCollectionOut,
        ProductOut,
        MediaUploadOut,
        InventoryRowOut,
    )
except ImportError:
    from backend.api.app.schemas_admin import (
        Out,
        In,
        ColorCreate,
        AdminColorOut,
        AdminCollectionOut,
        ProductOut,
        MediaUploadOut,
        InventoryRowOut,
    )


def test_admin_color_out_is_frozen():
    color = AdminColorOut(code="BLK", name="Black", hex_code="#000000", is_active=True)
    with pytest.raises(ValidationError):
        color.name = "White"


def test_admin_color_out_forbids_extra():
    with pytest.raises(ValidationError):
        AdminColorOut(
            code="BLK",
            name="Black",
            hex_code="#000000",
            is_active=True,
            extra_field="invalid",
        )


def test_admin_collection_out_populates_title_and_is_frozen():
    col = AdminCollectionOut(
        id=1,
        slug="drop-01",
        name="Drop 01",
        description="Colección inaugural",
        status="draft",
        launch_at=None,
        cover_media_id=None,
        cover_mobile_media_id=None,
        created_at=datetime.now(),
        updated_at=datetime.now(),
    )
    assert col.title == "Drop 01"
    with pytest.raises(ValidationError):
        col.name = "Drop 02"


def test_product_out_populates_title_and_is_frozen():
    prod = ProductOut(
        code="PRD-01",
        slug="prd-01",
        name="Camiseta Minimal",
        collection_slug="drop-01",
        status="draft",
        concept_summary=None,
        description=None,
        price_cop=90000,
        sort_order=1,
        fit_type_code="oversized",
        print_technique_code="serigrafia",
        print_placement=None,
        fabric_composition="100% Algodón",
        fabric_weight_gsm=240,
        care_instructions="Lavar con agua fría",
        size_chart_id=None,
        specs_verified_at=None,
        is_publishable=True,
        issues=[],
        created_at=datetime.now(),
        updated_at=datetime.now(),
    )
    assert prod.title == "Camiseta Minimal"
    with pytest.raises(ValidationError):
        prod.price_cop = 120000


def test_media_upload_out_is_frozen():
    media = MediaUploadOut(
        id=1,
        storage_key="test.jpg",
        public_url="https://example.com/test.jpg",
        mime_type="image/jpeg",
        width_px=100,
        height_px=100,
        byte_size=1024,
        checksum_sha256="a" * 64,
    )
    with pytest.raises(ValidationError):
        media.public_url = "https://example.com/changed.jpg"


def test_inventory_row_out_is_frozen():
    row = InventoryRowOut(
        variant_id=26,
        sku="ZVN-TEST-BLK-M",
        product_code="TEST",
        product_name="Test Product",
        collection_slug="drop-01",
        size_code="M",
        color_code="BLK",
        is_active=True,
        on_hand=10,
        low_stock_threshold=2,
        availability_status="available",
        last_movement_at=None,
    )
    assert row.variant_id == 26
    assert row.product_title == "Test Product"
    assert row.is_low_stock is False
    with pytest.raises(ValidationError):
        row.on_hand = 20


def test_inventory_router_cols_include_variant_id():
    try:
        from app.routers.admin.inventory import COLS
    except ImportError:
        from backend.api.app.routers.admin.inventory import COLS
    cols_list = [c.strip() for c in COLS.replace("\n", " ").split(",")]
    assert "variant_id" in cols_list, "COLS en inventory.py debe incluir variant_id para que el frontend identifique cada variante"


def test_input_models_conserve_forbid_extra_and_strip_whitespace():
    color_in = ColorCreate(code="BLK", name="  Negro Profundo  ", hex_code="#000000")
    assert color_in.name == "Negro Profundo"

    with pytest.raises(ValidationError):
        ColorCreate(code="BLK", name="Negro", hex_code="#000000", extra_field="forbid")
