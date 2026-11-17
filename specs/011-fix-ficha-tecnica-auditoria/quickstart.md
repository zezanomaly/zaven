# Quickstart & Verification Guide: 011-fix-ficha-tecnica-auditoria

**Feature**: Corrección y Resiliencia en Ficha Técnica y Auditoría de Prendas
**Branch**: `011-fix-ficha-tecnica-auditoria`
**Date**: 2026-10-30

---

## 1. Prerequisites & Environment Setup

Asegúrate de que los contenedores del entorno local se encuentren en ejecución y en estado saludable:

```powershell
# 1. Verificar estado de los servicios Docker
docker ps --filter "name=zaven"

# Debe mostrar:
# - zaven-api-1 (FastAPI en http://localhost:8000)
# - zaven-db-1  (PostgreSQL en localhost:5432)
```

Si el frontend de Astro no está corriendo:
```powershell
# 2. Iniciar servidor de desarrollo de Astro
npm --prefix frontend run dev
# Disponible en: http://localhost:4321
```

---

## 2. Automated Test Execution

### 2.1 Backend Tests (FastAPI & PostgreSQL)
Ejecutar la suite de pruebas del backend para verificar el nuevo endpoint `GET /admin/v1/size-charts` y la vigencia del contrato OpenAPI:

```powershell
# Ejecutar pruebas unitarias y de integración del catálogo
pytest backend/api/tests/test_catalog.py backend/api/app/routers/admin/catalog.test.py -v

# Verificar sincronización del contrato OpenAPI
pytest backend/api/tests/contract.test.py -v
```

**Resultado esperado**:
- `test_list_size_charts` aprueba con código HTTP 200 y array de guías.
- `test_committed_openapi_is_current` aprueba con cero discrepancias.

### 2.2 Frontend Tests (Vitest)
Ejecutar la suite de pruebas unitarias del frontend:

```powershell
# Ejecutar pruebas unitarias de Ficha Técnica, Catálogo y Auditoría
npm --prefix frontend test
```

**Resultado esperado**:
- 17/17 archivos de prueba aprobados (100% verde).
- Cobertura de tests para discriminación de errores 404 vs 5xx y ausencia de `window.alert()`.

---

## 3. End-to-End Manual Validation Scenarios

### Scenario 1: Registro de nueva prenda con código 'PRU' y redirección exitosa
1. Abrir el navegador en `http://localhost:4321/admin/products`.
2. Hacer clic en el botón superior **"+ Nueva Prenda"**.
3. Completar el modal con los siguientes datos:
   - **Código de Prenda**: `PRU`
   - **Título Comercial**: `Camiseta Oversized PRU Test`
   - **Colección**: Seleccionar cualquiera disponible (ej. `Drop 01 - Distorsión`).
   - **Precio (COP)**: `125000`
   - **Descripción**: `Prenda de validación end-to-end de ingeniería inversa.`
4. Presionar el botón **"Guardar Prenda"**.

**Verificación de éxito**:
- El modal se cierra y el navegador redirige automáticamente a `http://localhost:4321/admin/products/detail?code=PRU`.
- La cabecera muestra el título **"Camiseta Oversized PRU Test"**, el código badge **"PRU"** y estado **"BORRADOR"**.
- Las pestañas de **Datos Generales**, **Variantes & SKU**, **Galería & Portadas** y **Guía de Tallas** son plenamente navegables.
- **NO aparece el mensaje de "Prenda no encontrada"**.

---

### Scenario 2: Navegación hacia Auditoría de Publicación
1. Estando en la Ficha Técnica de la prenda `PRU` (`/admin/products/detail?code=PRU`), hacer clic en el botón superior **"Auditar Publicación"**.
2. Observar la pantalla resultante en `http://localhost:4321/admin/products/publish?code=PRU`.

**Verificación de éxito**:
- La pantalla carga sin desplegar ninguna alerta modal del navegador (`alert()`).
- La tarjeta de resumen superior exhibe:
  - Título: **Camiseta Oversized PRU Test**
  - Código: **PRU**
  - Precio: **$ 125.000**
  - Estado: **BORRADOR**
- El checklist de los 9 requisitos de publicación se evalúa reactivamente:
  - Requisito 1 (Precio): Marcado como cumplido (verde).
  - Requisitos faltantes (corte, técnica, variantes, fotos, guía): Marcados como pendientes con sus respectivos enlaces directos para corregir en la ficha técnica.
- El enlace **"← Volver a la Ficha Técnica"** redirige a `/admin/products/detail?code=PRU`.

---

### Scenario 3: Recarga de página (F5) y permanencia de datos
1. En la ficha técnica (`/admin/products/detail?code=PRU`), presionar `F5` o refrescar la página.

**Verificación de éxito**:
- Los datos se recargan reactivamente sin perder el contexto de la prenda y sin errores 404.

---

### Scenario 4: Consulta de prenda verdaderamente inexistente (404 legítimo)
1. Navegar en el navegador a: `http://localhost:4321/admin/products/detail?code=INEXISTENTE99`.

**Verificación de éxito**:
- El sistema muestra el estado controlado de **"Prenda no encontrada: La prenda con código INEXISTENTE99 no fue encontrada en el catálogo"**.
- El botón **"← Volver al Catálogo"** está visible y funcional.
- Las pestañas de configuración y el botón "Auditar Publicación" se ocultan ordenadamente.

---

### Scenario 5: Acceso a Auditoría sin código en URL
1. Navegar directamente en el navegador a: `http://localhost:4321/admin/products/publish`.

**Verificación de éxito**:
- Cero alertas `window.alert()`.
- La pantalla presenta un mensaje explicativo solicitando seleccionar una prenda del catálogo con enlace de retorno.
