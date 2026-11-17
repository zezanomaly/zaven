# Task 2: Congelar Modelos de Salida y Value Objects en schemas_admin.py (ACT-002)

## Files:
- Modify: `backend/api/app/schemas_admin.py`
- Test: `backend/api/tests/test_schemas_immutability.py`

## Requirements:
1. Define base output model class in `backend/api/app/schemas_admin.py`:
```python
class Out(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
```
2. Have all output models inherit from `Out`:
   - `SizeOut(Out)`
   - `AdminColorOut(Out)`
   - `NamedRefOut(Out)`
   - `ReferenceOut(Out)`
   - `MediaAssetOut(Out)`
   - `MediaUploadOut(Out)`
   - `AdminCollectionOut(Out)`:
     In `populate_title`, use `object.__setattr__(self, "title", self.title or self.name)` so it doesn't fail on frozen instances!
   - `MeasurementOut(Out)`
   - `AdminSizeChartOut(Out)`
   - `ProductOut(Out)`:
     In `populate_title`, use `object.__setattr__(self, "title", self.title or self.name)` so it doesn't fail on frozen instances!
   - `InventoryRowOut(Out)`
   - `ProductMediaOut(Out)`
   - `AdminMovementRowOut(Out)`
   - `MovementOut(Out)`
   - `LedgerRowOut(Out)`
   - `InventoryValueOut(Out)`
   - `LaunchListRowOut(Out)`
   - `UnsubscribeResult(Out)`
   - `AnonymizeResult(Out)`
   - `ReadinessOut(Out)`
   - `IntegrityIssueOut(Out)`
   - `AuditRowOut(Out)`
   - `ChangeLogEntryOut(Out)`
   - `PriceChangeOut(Out)`
   - `ActivityOut(Out)`
   - `DeletionOut(Out)`
   - `AdminMeOut(Out)`
   - `AdminLogoutOut(Out)`
   - `AdminAuthCallbackError(Out)`
3. Conserve `extra="forbid"` and `str_strip_whitespace=True` on input models (`In` / `*In` / `*Create` / `*Patch`).

## TDD Steps:
1. Create `backend/api/tests/test_schemas_immutability.py`:
```python
from datetime import datetime
import pytest
from pydantic import ValidationError
from backend.api.app.schemas_admin import (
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
```
2. Verify RED test:
`pytest backend/api/tests/test_schemas_immutability.py -v` (Fails before changes)
3. Apply changes in `backend/api/app/schemas_admin.py`.
4. Verify GREEN test:
`pytest backend/api/tests/test_schemas_immutability.py -v`
`pytest backend/api/tests/ -m "not e2e" -q` (All 54+ tests pass)
5. Do NOT execute git commit or git push. Leave changes in working tree.
