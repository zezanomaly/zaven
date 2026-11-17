.PHONY: test migrate audit drift docs api-test openapi
test:    ; scripts/run_tests.sh
migrate: ; scripts/migrate.sh up && scripts/migrate.sh verify
audit:   ; scripts/audit_schema.sh && scripts/audit_schema.sh --self-test
drift:   ; scripts/check_drift.sh
docs:    ; scripts/render_diagrams.sh
api-test: ; cd api && python -m pytest
openapi:  ; cd api && python scripts/export_openapi.py
