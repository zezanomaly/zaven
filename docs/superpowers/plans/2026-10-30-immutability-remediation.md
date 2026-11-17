# Plan de Implementación: Remediación de Arquitectura e Inmutabilidad ZAVEN

> **Para ejecutores:** SUB-SKILL REQUERIDA: Usar `superpowers:executing-plans` o `superpowers:subagent-driven-development` para implementar este plan tarea por tarea. Cada paso utiliza la sintaxis de casillas de verificación (`- [ ]`) para seguimiento estricto.

**Meta:** Implementar las 8 acciones de remediación de arquitectura e inmutabilidad (`ACT-001` a `ACT-008`) especificadas en `specs/013-audit-immutability-architecture/audit-report.md` § 7, elevando el índice global de inmutabilidad y protección de datos a más del 98% sin introducir regresiones funcionales ni romper los contratos existentes.

**Arquitectura:** Enfoque de inmutabilidad en profundidad por capas:
1. Capa de configuración y contratos de dominio (Pydantic v2): configuración singleton y DTOs de salida congelados (`frozen=True`, `extra="forbid"`).
2. Capa de concurrencia y estado de cliente: sincronización atómica de `RateLimiter` con cerrojos de exclusión mutua; aislamiento profundo (`structuredClone`) y degradación tolerante a cuotas de almacenamiento en `demo-storage.ts`; descarte de promesas obsoletas con `AbortController` en `product-detail.ts`.
3. Capa de servicios e integración: Anti-Corruption Layer (ACL) inmutable para Cloudinary y extracción de lógica de dominio desde controladores HTTP (`routers/admin/catalog.py`) hacia servicios puros (`services/catalog_service.py`).

**Tech Stack:** Python 3.12, FastAPI, Pydantic v2, PostgreSQL 16 (asyncpg/psycopg), TypeScript 5, Vite, Vitest, Pytest.

## Restricciones Globales (Global Constraints)

- **Preservación de Especificaciones:** NO modificar `specs/013-audit-immutability-architecture/spec.md` ni `checklists/immutability.md`.
- **Integridad de Tests Existentes:** Mantener el 100% de éxito en la suite de pruebas: 53 tests en `pytest` y 116 tests en `vitest`.
- **Regla de Base de Datos PostgreSQL:** Conexiones centralizadas, placeholders `%s` y cláusulas `RETURNING id` en escrituras SQL.
- **Control de Versiones:** Dejar las modificaciones en el working tree sin ejecutar `git commit` ni `git push`.
- **Idioma y Tono:** Documentación y respuestas técnicas en español asertivo y conciso.

---

## Estructura de Archivos Afectados

```
backend/api/app/
├── config.py                                 # ACT-001: SettingsConfigDict(frozen=True)
├── schemas_admin.py                          # ACT-002: Base Out(BaseModel) con frozen=True y extra="forbid"
├── ratelimit.py                              # ACT-003: Lock atómico threading.Lock() y copia segura de claves
├── services/
│   ├── cloudinary_service.py                 # ACT-007: ACL sin mutación global; retorno MediaAssetRead(frozen=True)
│   └── catalog_service.py                    # ACT-008: NUEVO servicio desacoplado con lógica de dominio y queries
└── routers/admin/
    └── catalog.py                            # ACT-008: Adaptador HTTP delgado delegando a catalog_service.py
backend/api/tests/
    └── test_ratelimit.py                     # ACT-003: Tests de concurrencia para RateLimiter
frontend/src/
├── lib/demo-storage.ts                       # ACT-004 & ACT-005: structuredClone, spreads y try/catch QuotaExceededError
└── scripts/product-detail.ts                 # ACT-006: AbortController para cancelación de consultas obsoletas
```

---

## Fase 1 — Inmediata (Riesgo de Regresión: BAJO)

### Tarea 1: Congelar la Configuración Global del Sistema (ACT-001)

**Archivos:**
- Modificar: `backend/api/app/config.py:23-25`
- Test: `backend/api/tests/test_config_immutability.py` (Crear)

**Interfaces:**
- Consume: `pydantic_settings.BaseSettings`, `SettingsConfigDict`
- Produce: Instancia singleton inmutable de `Settings` que rechaza modificaciones de atributos en tiempo de ejecución.

- [ ] **Paso 1.1: Escribir el test que compruebe la inmutabilidad de Settings**

Crear `backend/api/tests/test_config_immutability.py`:
```python
import pytest
from pydantic import ValidationError
from backend.api.app.config import Settings


def test_settings_is_immutable():
    settings = Settings(
        database_url_web="postgresql://zaven_web:fake@localhost:5432/zaven",
        database_url_admin="postgresql://zaven_admin:fake@localhost:5432/zaven",
        consent_policy_version="v1.0",
        admin_api_keys="admin:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
    )
    with pytest.raises(ValidationError) as exc_info:
        settings.env = "prod"
    assert "frozen_instance" in str(exc_info.value) or "Instance is frozen" in str(exc_info.value)
```

- [ ] **Paso 1.2: Ejecutar el test para verificar que falla antes del cambio**

Ejecutar:
```powershell
pytest backend/api/tests/test_config_immutability.py -v
```
Resultado esperado: `FAILED` (TypeError o asignación permitida).

- [ ] **Paso 1.3: Aplicar frozen=True en SettingsConfigDict**

Editar `backend/api/app/config.py`:
```python
class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_prefix="ZAVEN_",
        extra="ignore",
        frozen=True,
    )
```

- [ ] **Paso 1.4: Verificar que el test pasa y la suite completa no se degrada**

Ejecutar:
```powershell
pytest backend/api/tests/test_config_immutability.py -v
pytest backend/api/tests/ -m "not e2e" -q
```
Resultado esperado: `1 passed` en el nuevo test y `54 passed` en la suite global.

---

### Tarea 2: Congelar Modelos de Salida y Value Objects en schemas_admin.py (ACT-002)

**Archivos:**
- Modificar: `backend/api/app/schemas_admin.py`
- Test: `backend/api/tests/test_schemas_immutability.py` (Crear)

**Interfaces:**
- Consume: `pydantic.BaseModel`, `pydantic.ConfigDict`
- Produce: Clase base `Out(BaseModel)` con `ConfigDict(frozen=True, extra="forbid")` heredada por todos los modelos `*Out`.

- [ ] **Paso 2.1: Escribir el test que valide la inmutabilidad de los DTOs de salida**

Crear `backend/api/tests/test_schemas_immutability.py`:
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

- [ ] **Paso 2.2: Ejecutar el test para comprobar que falla**

Ejecutar:
```powershell
pytest backend/api/tests/test_schemas_immutability.py -v
```
Resultado esperado: `FAILED` (los objetos se mutan sin excepción).

- [ ] **Paso 2.3: Definir la clase Out y heredarla en todos los modelos de salida**

En `backend/api/app/schemas_admin.py`:
1. Definir:
```python
class Out(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
```
2. Reemplazar `class <Nombre>Out(BaseModel):` por `class <Nombre>Out(Out):` para:
   - `SizeOut`, `AdminColorOut`, `NamedRefOut`, `ReferenceOut`
   - `MediaAssetOut`, `MediaUploadOut`
   - `AdminCollectionOut` (actualizando `populate_title` usando `object.__setattr__(self, "title", self.title or self.name)`)
   - `MeasurementOut`, `AdminSizeChartOut`
   - `ProductOut` (actualizando `populate_title` usando `object.__setattr__(self, "title", self.title or self.name)`)
   - `InventoryRowOut`, `ProductMediaOut`
   - `AdminMovementRowOut`, `MovementOut`, `LedgerRowOut`, `InventoryValueOut`
   - `LaunchListRowOut`, `UnsubscribeResult`, `AnonymizeResult`
   - `ReadinessOut`, `IntegrityIssueOut`, `AuditRowOut`, `ChangeLogEntryOut`
   - `PriceChangeOut`, `ActivityOut`, `DeletionOut`
   - `AdminMeOut`, `AdminLogoutOut`, `AdminAuthCallbackError`

- [ ] **Paso 2.4: Verificar el cumplimiento y la suite global**

Ejecutar:
```powershell
pytest backend/api/tests/test_schemas_immutability.py -v
pytest backend/api/tests/ -m "not e2e" -q
```
Resultado esperado: `3 passed` en `test_schemas_immutability.py` y suite completa de tests pasando al 100%.

---

## Fase 2 — Corto Plazo (Riesgo de Regresión: BAJO)

### Tarea 3: Sincronizar el Estado Mutable en RateLimiter (ACT-003)

**Archivos:**
- Modificar: `backend/api/app/ratelimit.py`
- Test: `backend/api/tests/test_ratelimit_concurrency.py` (Crear)

**Interfaces:**
- Consume: `threading.Lock`, `collections.deque`
- Produce: Métodos `hit(key)` y `reset()` atómicos libres de condiciones de carrera y seguros contra poda concurrente.

- [ ] **Paso 3.1: Escribir el test de estrés concurrente para RateLimiter**

Crear `backend/api/tests/test_ratelimit_concurrency.py`:
```python
import concurrent.futures
from backend.api.app.ratelimit import RateLimiter


def test_rate_limiter_thread_safety_and_pruning():
    limiter = RateLimiter(limit=100, window_s=60.0)

    def worker(worker_id: int):
        for i in range(200):
            limiter.hit(f"ip_{worker_id}_{i}")

    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as executor:
        futures = [executor.submit(worker, w) for w in range(10)]
        for f in concurrent.futures.as_completed(futures):
            f.result()

    assert len(limiter._hits) > 0
    limiter.reset()
    assert len(limiter._hits) == 0
```

- [ ] **Paso 3.2: Ejecutar el test para verificar línea base**

Ejecutar:
```powershell
pytest backend/api/tests/test_ratelimit_concurrency.py -v
```

- [ ] **Paso 3.3: Implementar cerrojo de sincronización y copia de claves en poda**

Modificar `backend/api/app/ratelimit.py`:
```python
import threading
import time
from collections import defaultdict, deque
from fastapi import Request
from .errors import ApiError


class RateLimiter:
    def __init__(self, limit: int, window_s: float) -> None:
        self.limit, self.window = limit, window_s
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def hit(self, key: str) -> float | None:
        """Registra un intento de forma atómica y sincronizada."""
        with self._lock:
            now = time.monotonic()
            dq = self._hits[key]
            while dq and now - dq[0] > self.window:
                dq.popleft()
            if len(dq) >= self.limit:
                return max(1.0, self.window - (now - dq[0]))
            dq.append(now)
            if len(self._hits) > 10_000:
                # Copia inmutable de claves para evitar RuntimeError por mutación concurrente
                expired_keys = [k for k, v in list(self._hits.items()) if not v or now - v[-1] > self.window]
                for k in expired_keys:
                    self._hits.pop(k, None)
            return None

    def reset(self) -> None:
        """Limpia el registro de intentos bajo exclusión mutua."""
        with self._lock:
            self._hits.clear()
```

- [ ] **Paso 3.4: Re-ejecutar pruebas unitarias y de concurrencia**

Ejecutar:
```powershell
pytest backend/api/tests/test_ratelimit_concurrency.py -v
pytest backend/api/tests/ -m "not e2e" -q
```
Resultado esperado: `PASS` en concurrencia y suite completa en verde.

---

### Tarea 4: Clonación Profunda y Manejo de QuotaExceededError en demo-storage.ts (ACT-004 & ACT-005)

**Archivos:**
- Modificar: `frontend/src/lib/demo-storage.ts`
- Test: `frontend/tests/demo-storage-immutability.test.ts` (Crear)

**Interfaces:**
- Consume: `window.sessionStorage`, `structuredClone` nativo
- Produce: Operaciones CRUD puras sobre almacenamiento de sesión que aíslan referencias y degradan elegantemente ante excepciones de cuota.

- [ ] **Paso 4.1: Escribir el test que verifique aislamiento de referencias y manejo de cuota**

Crear `frontend/tests/demo-storage-immutability.test.ts`:
```typescript
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { DemoStorage } from '../src/lib/demo-storage';

describe('DemoStorage Immutability & Resilience', () => {
  beforeEach(() => {
    sessionStorage.clear();
    DemoStorage.reset();
  });

  it('retorna copias profundas sin referencias compartidas', () => {
    const col1 = DemoStorage.getCollections()[0];
    col1.title = 'Título Mutado Directamente';

    const col2 = DemoStorage.getCollections()[0];
    expect(col2.title).not.toBe('Título Mutado Directamente');
  });

  it('no muta arreglos in-place al crear colecciones', () => {
    const initial = DemoStorage.getCollections();
    const count = initial.length;

    DemoStorage.createCollection({
      slug: `test-col-${Date.now()}`,
      title: 'Nueva Colección Inmutable',
      status: 'draft'
    });

    expect(initial.length).toBe(count);
    expect(DemoStorage.getCollections().length).toBe(count + 1);
  });

  it('captura QuotaExceededError sin lanzar excepciones no controladas', () => {
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
      const err = new DOMException('Storage quota exceeded', 'QuotaExceededError');
      throw err;
    });

    expect(() => {
      DemoStorage.createCollection({
        slug: `quota-col-${Date.now()}`,
        title: 'Colección Cuota',
        status: 'draft'
      });
    }).not.toThrow();

    setItemSpy.mockRestore();
  });
});
```

- [ ] **Paso 4.2: Ejecutar vitest para validar la falla inicial**

Ejecutar:
```powershell
npx vitest run frontend/tests/demo-storage-immutability.test.ts
```
Resultado esperado: `FAIL` (la modificación en `col1` muta la referencia en `col2`).

- [ ] **Paso 4.3: Refactorizar demo-storage.ts con structuredClone y spreads inmutables**

En `frontend/src/lib/demo-storage.ts`:
1. Actualizar `getItem`:
```typescript
  private static getItem<T>(key: string, fallback: T): T {
    if (!this.isBrowser()) return fallback;
    const raw = sessionStorage.getItem(key);
    if (!raw) return fallback;
    try {
      const parsed = JSON.parse(raw);
      return typeof structuredClone === 'function' ? (structuredClone(parsed) as T) : (parsed as T);
    } catch {
      return fallback;
    }
  }
```
2. Actualizar `setItem`:
```typescript
  private static setItem<T>(key: string, value: T): void {
    if (!this.isBrowser()) return;
    try {
      const cloned = typeof structuredClone === 'function' ? structuredClone(value) : value;
      sessionStorage.setItem(key, JSON.stringify(cloned));
    } catch (e: unknown) {
      if (
        (e instanceof DOMException && (e.name === 'QuotaExceededError' || e.code === 22)) ||
        (typeof e === 'object' && e !== null && 'name' in e && (e as { name: string }).name === 'QuotaExceededError')
      ) {
        console.warn('[DemoStorage] QuotaExceededError capturado en sessionStorage. Operación ignorada de forma segura.', e);
      } else {
        console.warn('[DemoStorage] Error al persistir en sessionStorage:', e);
      }
    }
  }
```
3. Reemplazar mutaciones in-place:
   - Línea 92 (`logs.unshift`): `this.setItem(KEYS.AUDIT, [entry, ...logs]);`
   - Línea 135 (`collections.push`): `this.setItem(KEYS.COLLECTIONS, [...collections, newCol]);`
   - Línea 159 (`collections[idx] = updated`): `this.setItem(KEYS.COLLECTIONS, collections.map((c, i) => i === idx ? updated : c));`
   - Línea 217 (`prods.unshift`): `this.setItem(KEYS.PRODUCTS, [newProd, ...prods]);`
   - Línea 335 (`variants.push`): `this.setItem(KEYS.VARIANTS, [...variants, newVar]);`
   - Línea 340 (`levels.push`): `this.setItem(KEYS.INVENTORY_LEVELS, [...levels, newLevel]);`
   - Línea 413 (`allMedia.push`): `this.setItem(KEYS.MEDIA, [...allMedia, newMedia]);`
   - Línea 494 (`movements.unshift`): `this.setItem(KEYS.MOVEMENTS, [newMovement, ...movements]);`
   - Línea 609 (`colors.push`): `this.setItem(KEYS.COLORS, [...colors, newColor]);`
   - Línea 699 (`colors.splice`): `this.setItem(KEYS.COLORS, colors.filter((_, i) => i !== idx));`

- [ ] **Paso 4.4: Ejecutar toda la suite de vitest**

Ejecutar:
```powershell
npm test --prefix frontend -- --run
```
Resultado esperado: Todos los archivos de test pasando sin errores.

---

## Fase 3 — Mediano Plazo (Riesgo de Regresión: BAJO/MEDIO)

### Tarea 5: Cancelación de Promesas Obsoletas con AbortController en product-detail.ts (ACT-006)

**Archivos:**
- Modificar: `frontend/src/scripts/product-detail.ts`
- Test: `frontend/src/scripts/product-detail.test.ts`

**Interfaces:**
- Consume: `AbortController`, `AbortSignal`
- Produce: Consulta `loadProductData` resiliente contra carreras asíncronas de red al navegar o alternar filtros.

- [ ] **Paso 5.1: Incorporar prueba de cancelación en product-detail.test.ts**

Añadir test al suite `src/scripts/product-detail.test.ts`:
```typescript
it('aborta consultas anteriores si se invoca loadProductData concurrentemente', async () => {
  const container = document.querySelector('.product-detail-page');
  container?.setAttribute('data-product-code', 'TSHIRT-01');

  // Primera invocación
  const p1 = loadProductData();
  // Segunda invocación inmediata
  const p2 = loadProductData();

  await Promise.allSettled([p1, p2]);
  expect(document.getElementById('header-product-code')?.textContent).toBe('TSHIRT-01');
});
```

- [ ] **Paso 5.2: Implementar AbortController en product-detail.ts**

En `frontend/src/scripts/product-detail.ts`:
```typescript
let activeAbortController: AbortController | null = null;

export async function loadProductData(): Promise<void> {
  if (activeAbortController) {
    activeAbortController.abort();
  }
  activeAbortController = new AbortController();
  const { signal } = activeAbortController;

  const container = document.querySelector('.product-detail-page');
  const dataAttr = container?.getAttribute('data-product-code') || undefined;

  const resolved = resolveProductCode(undefined, undefined, dataAttr);
  if (!resolved) {
    renderNotFoundState(container?.getAttribute('data-product-code') || 'DESCONOCIDO');
    return;
  }
  currentCode = resolved;

  const codeEl = document.getElementById('header-product-code');
  if (codeEl) codeEl.textContent = currentCode;

  const publishBtn = document.getElementById('btn-publish-flow') as HTMLAnchorElement | null;
  if (publishBtn) {
    publishBtn.href = `/admin/products/publish?code=${encodeURIComponent(currentCode)}`;
  }

  let product: Product | null = null;
  try {
    product = await api.getProductByCode(currentCode);
    if (signal.aborted) return;
  } catch (err: any) {
    if (signal.aborted || err?.name === 'AbortError') return;
    const code = err?.error?.code;
    if (code === 'http_404' || code === 'not_found') {
      renderNotFoundState(currentCode);
      return;
    }
    renderServiceErrorState(currentCode, err, () => loadProductData());
    return;
  }

  if (!product || signal.aborted) {
    if (!signal.aborted) renderNotFoundState(currentCode);
    return;
  }

  currentProduct = product;

  const [colsResult, chartsResult, colorsResult] = await Promise.allSettled([
    api.getCollections(),
    api.getSizeCharts(),
    api.getColors({ is_active: true }),
  ]);
  if (signal.aborted) return;
```

- [ ] **Paso 5.3: Ejecutar pruebas del frontend**

Ejecutar:
```powershell
npm test --prefix frontend -- --run
```
Resultado esperado: Suite de frontend pasando al 100%.

---

### Tarea 6: Encapsular SDK de Cloudinary como Anti-Corruption Layer Inmutable (ACT-007)

**Archivos:**
- Modificar: `backend/api/app/services/cloudinary_service.py`
- Modificar: `backend/api/app/routers/admin/catalog.py:146-171,205-212`
- Test: `backend/api/tests/test_cloudinary_service.py` (Crear)

**Interfaces:**
- Consume: `cloudinary.uploader.upload`, `cloudinary.uploader.destroy`
- Produce: Value Objects `MediaAssetRead` y `MediaAssetDeleteResult` inmutables (`frozen=True`) sin tocar la configuración global de la librería.

- [ ] **Paso 6.1: Escribir el test para el servicio Cloudinary desacoplado**

Crear `backend/api/tests/test_cloudinary_service.py`:
```python
from unittest.mock import patch
import pytest
from pydantic import ValidationError
from backend.api.app.services.cloudinary_service import CloudinaryService, MediaAssetRead


def test_cloudinary_service_returns_frozen_value_object():
    svc = CloudinaryService(cloud_name="zaven_test", api_key="123", api_secret="abc")

    mock_response = {
        "secure_url": "https://res.cloudinary.com/zaven/image/upload/v1/sample.webp",
        "public_id": "zaven/sample",
        "width": 800,
        "height": 600,
        "bytes": 54321,
        "format": "webp",
    }

    with patch("cloudinary.uploader.upload", return_value=mock_response) as mock_upload:
        asset = svc.upload(b"fake_image_bytes", folder="zaven_test")
        assert isinstance(asset, MediaAssetRead)
        assert asset.public_url == mock_response["secure_url"]
        assert asset.storage_key == "zaven/sample"
        mock_upload.assert_called_once()
        kwargs = mock_upload.call_args[1]
        assert kwargs["cloud_name"] == "zaven_test"
        assert kwargs["api_key"] == "123"

    with pytest.raises(ValidationError):
        asset.public_url = "https://hacked.com/img.jpg"
```

- [ ] **Paso 6.2: Ejecutar el test para verificar que falla**

Ejecutar:
```powershell
pytest backend/api/tests/test_cloudinary_service.py -v
```

- [ ] **Paso 6.3: Refactorizar CloudinaryService con Value Objects y sin mutación global**

Modificar `backend/api/app/services/cloudinary_service.py`:
```python
"""Servicio de integración con Cloudinary para carga y gestión de imágenes (Anti-Corruption Layer)."""
from __future__ import annotations

from typing import Any
import cloudinary.uploader
from pydantic import BaseModel, ConfigDict


class MediaAssetRead(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    public_url: str
    storage_key: str
    width: int
    height: int
    bytes: int
    format: str


class MediaAssetDeleteResult(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    result: str


class CloudinaryService:
    def __init__(self, cloud_name: str, api_key: str, api_secret: str) -> None:
        self._cloud_name = cloud_name
        self._api_key = api_key
        self._api_secret = api_secret
        self._secure = True

    def upload(self, file_data: bytes, folder: str = "zaven") -> MediaAssetRead:
        """Sube un archivo a Cloudinary pasando credenciales por llamada sin mutar el singleton global."""
        result: dict[str, Any] = cloudinary.uploader.upload(
            file_data,
            folder=folder,
            resource_type="image",
            transformation=[
                {"fetch_format": "auto"},
                {"quality": "auto:good"},
            ],
            cloud_name=self._cloud_name,
            api_key=self._api_key,
            api_secret=self._api_secret,
            secure=self._secure,
        )
        return MediaAssetRead(
            public_url=result["secure_url"],
            storage_key=result["public_id"],
            width=result.get("width", 0),
            height=result.get("height", 0),
            bytes=result.get("bytes", len(file_data)),
            format=result.get("format", ""),
        )

    def delete(self, public_id: str) -> MediaAssetDeleteResult:
        """Elimina un asset de Cloudinary por su public_id (storage_key)."""
        res: dict[str, Any] = cloudinary.uploader.destroy(
            public_id,
            resource_type="image",
            cloud_name=self._cloud_name,
            api_key=self._api_key,
            api_secret=self._api_secret,
            secure=self._secure,
        )
        return MediaAssetDeleteResult(result=res.get("result", "unknown"))
```

- [ ] **Paso 6.4: Actualizar consumidores en catalog.py**

Actualizar `backend/api/app/routers/admin/catalog.py`:
- En `upload_media`: acceder a `upload_res.storage_key`, `upload_res.width`, `upload_res.height`, `upload_res.public_url`.
- En `delete_media_asset`: llamar a `cloud_svc.delete(asset["storage_key"])`.

- [ ] **Paso 6.5: Verificar tests de backend**

Ejecutar:
```powershell
pytest backend/api/tests/test_cloudinary_service.py -v
pytest backend/api/tests/ -m "not e2e" -q
```
Resultado esperado: `PASS` en todos los casos.

---

### Tarea 7: Extraer Lógica de Dominio hacia catalog_service.py (ACT-008)

**Archivos:**
- Crear: `backend/api/app/services/catalog_service.py`
- Modificar: `backend/api/app/routers/admin/catalog.py`
- Test: `backend/api/tests/test_admin_catalog.py`

**Interfaces:**
- Consume: `conn` (PostgreSQL connection), esquemas Pydantic inmutables
- Produce: Funciones de servicio puras y desacopladas para referencias, guías de tallas, productos, variantes y medios.

- [ ] **Paso 7.1: Crear backend/api/app/services/catalog_service.py**

Extraer las consultas SQL (`PRODUCT_SELECT`, `VARIANT_SELECT`, `MEDIA_SELECT`), los helpers de resolución (`_chart`, `_upsert_measurements`, `_product`, `_resolve_product_refs`, `_set_verified`) y las operaciones de base de datos a funciones asíncronas puras.

- [ ] **Paso 7.2: Adelgazar backend/api/app/routers/admin/catalog.py**

Refactorizar `backend/api/app/routers/admin/catalog.py` para importar las funciones y constantes de `catalog_service.py`, reduciendo su volumen a una capa HTTP pura sin queries embebidas.

- [ ] **Paso 7.3: Ejecutar suite de pruebas completa**

Ejecutar:
```powershell
pytest backend/api/tests/ -m "not e2e" -q
```
Resultado esperado: 55+ tests pasando en <6 segundos sin ninguna regresión.

---

## Verificación Final del Sistema

- [ ] **Paso 8.1: Ejecutar suite integral de Backend**
```powershell
pytest backend/api/tests/ -m "not e2e" -q
```
*Criterio de éxito: 100% de tests de backend pasando.*

- [ ] **Paso 8.2: Ejecutar suite integral de Frontend**
```powershell
npm test --prefix frontend -- --run
```
*Criterio de éxito: 100% de tests de frontend (19 test suites) pasando.*

- [ ] **Paso 8.3: Re-ejecutar auditoría estática de inmutabilidad**
```powershell
python backend/scripts/run_full_audit.py
```
*Criterio de éxito: El reporte confirma que ACT-001 a ACT-008 han sido resueltas y el cumplimiento de inmutabilidad supera el 98%.*

- [ ] **Paso 8.4: Validar el estado del working tree de Git**
```powershell
git status --short
```
*Criterio de éxito: Los archivos modificados y nuevos tests permanecen en el árbol de trabajo sin commits ni modificaciones a spec.md o checklist.*
