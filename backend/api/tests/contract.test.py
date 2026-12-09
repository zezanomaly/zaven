import json
import subprocess
import sys
from pathlib import Path

API = Path(__file__).resolve().parents[1]


def test_committed_openapi_is_current():
    r = subprocess.run([sys.executable, str(API / "scripts/export_openapi.py"), "--check"], capture_output=True, text=True)
    assert r.returncode == 0, r.stdout + r.stderr


def test_every_admin_operation_requires_auth_and_public_ones_do_not():
    spec = json.loads((API / "openapi.json").read_text(encoding="utf-8"))
    for path, ops in spec["paths"].items():
        for method, op in ops.items():
            secured = bool(op.get("security"))
            if path.startswith("/admin/") or path == "/auth/me":
                assert secured, f"{method.upper()} {path} sin esquema de seguridad"
            else:
                assert not secured, f"{method.upper()} {path} no debería requerir credenciales"


def test_size_charts_listing_is_exposed_in_contract():
    """FR-005 / FR-012: GET /admin/v1/size-charts existe, está protegido y devuelve un arreglo de AdminSizeChartOut."""
    spec = json.loads((API / "openapi.json").read_text(encoding="utf-8"))
    op = spec["paths"].get("/admin/v1/size-charts", {}).get("get")
    assert op is not None, "GET /admin/v1/size-charts ausente del contrato (el frontend recibe 405)"
    assert op.get("security"), "GET /admin/v1/size-charts debe exigir credenciales administrativas"
    schema = op["responses"]["200"]["content"]["application/json"]["schema"]
    assert schema["type"] == "array"
    assert schema["items"]["$ref"].endswith("/AdminSizeChartOut")
    chart = spec["components"]["schemas"]["AdminSizeChartOut"]
    assert set(chart["required"]) >= {"id", "name", "measurements"}


def test_public_models_do_not_expose_internal_identifiers():
    spec = json.loads((API / "openapi.json").read_text(encoding="utf-8"))
    forbidden = {"id", "product_id", "variant_id", "collection_id", "on_hand", "email", "lead_id"}
    for name in ("CollectionOut", "ProductCardOut", "ProductDetailOut", "VariantOut", "MediaOut", "SizeChartOut", "SizeRowOut"):
        props = set(spec["components"]["schemas"][name].get("properties", {}))
        assert not forbidden & props, f"{name} expone {forbidden & props}"


def test_public_leads_post_documents_closed_error_responses():
    """T040: POST /v1/leads declara respuestas cerradas 202, 422, 429 y 503 sin HTTPValidationError."""
    spec = json.loads((API / "openapi.json").read_text(encoding="utf-8"))
    responses = spec["paths"]["/v1/leads"]["post"]["responses"]
    assert {"202", "422", "429", "503"} <= set(responses.keys())
    assert responses["202"]["content"]["application/json"]["schema"]["$ref"].endswith("/LeadAccepted")
    assert responses["422"]["content"]["application/json"]["schema"]["$ref"].endswith("/LeadStructuredErrorOut")
    assert responses["429"]["content"]["application/json"]["schema"]["$ref"].endswith("/LeadRateLimitedErrorOut")
    assert responses["503"]["content"]["application/json"]["schema"]["$ref"].endswith("/LeadStructuredErrorOut")
