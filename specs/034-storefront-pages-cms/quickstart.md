# Quickstart & Validation Guide: CMS de Páginas del Storefront (`034-storefront-pages-cms`)

Guía ejecutable para levantar el entorno, aplicar la migración y validar de extremo a extremo el flujo **Sitio Administrador → Backend API → PostgreSQL → Storefront Público**.

---

## 1. Prerrequisitos y Preparación del Entorno

1. **Base de datos PostgreSQL 16 y servicios locales**:
   ```powershell
   docker compose up -d db
   ```
2. **Aplicar migración versionada (`0014_storefront_pages.up.sql`), actualizar snapshot esperado y validar cero drift (`QG-4`)**:
   ```bash
   bash backend/scripts/migrate.sh
   bash backend/scripts/check_drift.sh --update   # Primera aplicación de 0014 para actualizar backend/db/audit/expected_schema.json
   bash backend/scripts/check_drift.sh            # Verificación obligatoria de 0 diferencias
   ```
   - **Resultado esperado**: Tabla `zaven.storefront_pages` creada con las 5 semillas publicadas iniciales (`nosotros`, `contacto`, `preguntas_frecuentes`, `politica_de_privacidad`, `terminos_y_condiciones` con cláusula protegida `#retracto` y categoría `#cuidados`), vista `zaven.v_public_storefront_pages` activa y cero diferencias de esquema.
3. **Iniciar Backend API y Frontend**:
   ```powershell
   # Terminal 1 — Backend FastAPI
   cd backend/api
   uvicorn app.main:app_factory --factory --reload --port 8000

   # Terminal 2 — Frontend Astro
   npm run dev --prefix frontend
   ```

---

## 2. Escenarios de Validación End-to-End

### Escenario A — Nosotros y Máquina de 3 Estados + Vista Previa (`US1`, `FR-004`, `FR-010`)
1. Inicia sesión en `/admin/login` (o activa Modo Demostración) y abre **Páginas** (`/admin/pages`) desde el menú lateral.
2. En la pestaña **Nosotros**, edita el título principal, añade un párrafo con negrita usando el botón **Negrita** de la barra de herramientas, agrega y reordena un pilar ético.
3. Verifica que el indicador cambia a **Cambios locales sin guardar**.
4. Pulsa **Vista Previa** y alterna tema Claro/Oscuro verificando negrita y numeración `01`, `02`, `03`, `04`.
5. Pulsa **Guardar Borrador** → indicador cambia a **Borrador pendiente de publicar**; abre `/nosotros` en otra pestaña y confirma que el contenido público aún no cambió.
6. Pulsa **Publicar Cambios**, confirma en el modal de Auditoría Previa y verifica que `/nosotros` se actualiza automáticamente en la pestaña abierta sin recargar manualmente ni perder estilos en claro/oscuro.

### Escenario B — Contacto y Propagación Global de WhatsApp (`US2`, `FR-005`, `SC-004`)
1. En `/admin/pages` → pestaña **Contacto**, cambia el número oficial de WhatsApp a `+57 315 555 0199` y el mensaje precargado.
2. Verifica el aviso discreto recordando que menciones telefónicas en prosa legal son independientes.
3. Publica los cambios y comprueba:
   - `/contacto`: muestra `+57 315 555 0199` y su botón enlaza a `https://wa.me/573155550199?text=...`.
   - `/preguntas-frecuentes`: el botón "Hablar con un Asesor" enlaza a `https://wa.me/573155550199?text=...`.
   - `/productos/camiseta-totem` (ficha de producto): el botón "Comprar por WhatsApp" enlaza a `https://wa.me/573155550199?text=...` conservando el SKU, color y talla seleccionados.

### Escenario C — Preguntas Frecuentes, Reasignación, `#cuidados` y `FAQPage` JSON-LD (`US3`, `FR-006`, `SC-003`, `SC-009`)
1. En **Preguntas Frecuentes**, crea una categoría nueva, añade una pregunta, reasigna una pregunta existente hacia otra categoría y reordena elementos.
2. Intenta modificar el ancla `cuidados` en *Cuidados de la Prenda* → confirma que aparece advertencia modal por enlace desde el pie de página; cancela para conservar `#cuidados`.
3. Publica y abre `/preguntas-frecuentes#cuidados`: verifica desplazamiento limpio bajo el encabezado fijo, acordeones accesibles por teclado, JSON-LD `FAQPage` sincronizado (sin borradores) y portada `/` sin alteraciones.

### Escenario D — Términos y Condiciones y Protección Integral de `#retracto` (`US4`, `FR-008`, `FR-009`)
1. Pulsa el acceso directo **Derecho de Retracto (#retracto)** en `/admin/pages`: confirma foco directo en la cláusula protegida dentro de **Términos y Condiciones** sin botón de eliminar y con ancla `retracto` bloqueada.
2. Edita un párrafo y añade una condición en la lista de retracto; reordena otra cláusula y verifica el aviso informativo de revisión de referencias numéricas internas.
3. Cambia la fecha de última actualización en el selector calendario (`AAAA-MM-DD`) y publica.
4. Abre `/terminos-y-condiciones#retracto`: verifica fecha formateada en español, numeración secuencial `1.`, `2.`, ..., y desplazamiento directo al título de Derecho de Retracto.
5. Verifica mediante petición directa a `PUT /admin/v1/pages/terminos_y_condiciones/draft` sin cláusula `retracto` que el backend rechaza con HTTP `422` (`protected_section_violation`).

### Escenario E — Política de Privacidad, Seguridad Anti-XSS, Concurrencia y Respaldo (`US5`, `US6`, `FR-012`..`FR-014`)
1. En **Política de Privacidad**, usa los controles guiados de **Negrita**, **Notación técnica** y **Insertar enlace**; intenta introducir `[clic](javascript:alert(1))` o ancla reservada `main-content` y verifica rechazo inmediato (`422`).
2. Abre `/admin/pages` en dos pestañas simultáneas, guarda en pestaña 1 e intenta guardar/publicar en pestaña 2 → verifica bloqueo `409 concurrency_conflict` manteniendo los cambios locales intactos en pantalla hasta confirmar recarga.
3. Consulta `/admin/audit`: verifica registros inmutables con `table_name = 'storefront_pages'`, operador, fecha/hora y `old_values`/`new_values`.
4. Detén temporalmente el backend y abre cualquiera de las 5 páginas públicas → confirma despliegue del respaldo institucional completo sin pantallas vacías ni errores visibles.

### Escenario F — Estabilidad Visual (`CLS < 0.05`), Multitema y Accesibilidad (`SC-007`, `SC-010`)
1. Abre cada una de las 5 páginas públicas (`/nosotros`, `/contacto`, `/preguntas-frecuentes`, `/politica-de-privacidad`, `/terminos-y-condiciones`) con DevTools Performance o un `PerformanceObserver({ type: 'layout-shift', buffered: true })` y confirma que el desplazamiento acumulado de diseño tras la hidratación cliente permanece en `CLS < 0.05` sin parpadeo de contenedores vacíos.
2. Verifica en móvil (`360 px`), tablet (`768 px`) y escritorio (`1280 px+`) tanto en tema oscuro como claro: 0 desbordamiento horizontal, contraste WCAG 2.1 AA (`4.5:1` / `3:1`), áreas táctiles mínimas de `44×44 px` y navegación íntegra por teclado con `:focus-visible`.

---

## 3. Comandos de Verificación y Quality Gates (`QG-1` a `QG-7`)

```powershell
# Base de datos: cero drift de esquema (QG-4)
bash backend/scripts/check_drift.sh

# Backend: pruebas unitarias/propiedades, integración PostgreSQL, contrato OpenAPI y tipado (QG-2, QG-3, QG-6)
pytest backend/api/app/services/page_validators.test.py backend/api/app/routers/admin/pages.test.py backend/api/app/routers/public/pages.test.py
python backend/api/scripts/export_openapi.py --check
pyright backend/api

# QG-7: 3 corridas consecutivas limpias de la suite de seguridad/propiedades backend (Hypothesis)
1..3 | ForEach-Object { pytest backend/api/app/services/page_validators.test.py; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE } }

# Frontend: pruebas unitarias Vitest, chequeo Astro/TS y build estático (QG-2, QG-3, QG-5)
npm test --prefix frontend
npx --prefix frontend astro check
npm run build --prefix frontend

# QG-7: 3 corridas consecutivas limpias de la suite anti-XSS/mXSS/ReDoS frontend (fast-check >= 2,000 local / >= 10,000 CI)
1..3 | ForEach-Object { npx --prefix frontend vitest run src/lib/safe-rich-text.test.ts; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE } }
```

Referencias de contrato y modelo:
- [data-model.md](data-model.md)
- [contracts/admin-pages-api.yaml](contracts/admin-pages-api.yaml)
- [contracts/public-pages-api.yaml](contracts/public-pages-api.yaml)
- [contracts/inline-rich-text-grammar.md](contracts/inline-rich-text-grammar.md)
