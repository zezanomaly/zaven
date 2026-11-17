# Backend Startup Gate Checklist

> Focus: Validación de arranque limpio de FastAPI / Uvicorn en `backend/api`

- [ ] **CHK-STARTUP-01**: `consent_policy_version` resuelto (definido como variable de entorno `ZAVEN_CONSENT_POLICY_VERSION` en `backend/api/.env` o default en `Settings`).
- [ ] **CHK-STARTUP-02**: `Settings()` se instancia sin ningún `ValidationError` (inputs requeridos satisfechos en entorno dev).
- [ ] **CHK-STARTUP-03**: `get_settings()` en `backend/api/app/config.py` retorna instancia válida en caché `lru_cache`.
- [ ] **CHK-STARTUP-04**: `uvicorn app.main:app_factory --host 127.0.0.1 --port 8000 --reload` ejecuta sin ningún Traceback en consola.
- [ ] **CHK-STARTUP-05**: Aparece `INFO:     Uvicorn running on http://127.0.0.1:8000 (Press CTRL+C to quit)` en los logs de la terminal.
- [ ] **CHK-STARTUP-06**: Sin `ERROR: Application startup failed` ni excepciones de ciclo de vida (`lifespan`).
- [ ] **CHK-STARTUP-07**: Endpoint `GET /healthz` responde con código 200 OK en modo local / degradado.
- [ ] **CHK-STARTUP-08**: Variables de Google OAuth y sesión cargadas para disponibilidad de autenticación.
