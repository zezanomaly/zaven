# Quickstart: Validación de Gestión de Datos de Ficha Técnica

**Feature**: `023-fix-ficha-tecnica-data`  
**Date**: 2026-11-01  
**Status**: Ready for Implementation  

Esta guía describe los escenarios de prueba y comandos ejecutables para verificar de extremo a extremo las correcciones de la ficha técnica.

---

## Prerrequisitos

1. **Base de Datos PostgreSQL 16**:
   - Servicio PostgreSQL corriendo en puerto `5432` con esquemas `zaven` y `audit`.
   - Variables de entorno cargadas (`ZAVEN_DATABASE_URL` o configuración local de desarrollo).
2. **Backend FastAPI**:
   - Entorno virtual Python 3.12 activo con dependencias instaladas (`psycopg`, `pydantic`, `pytest`).
3. **Frontend Astro 5**:
   - Node.js 20+ con dependencias (`npm install --prefix frontend`).

---

## Escenarios de Validación End-to-End

### Escenario 1: Persistencia Fiel de Colección de Pertenencia

**Objetivo**: Demostrar que cambiar la colección en Datos Generales persiste permanentemente y se conserva al recargar.

1. **Ejecución vía API**:
   ```bash
   # 1. Consultar estado actual de la pieza 'DIST'
   curl -s -X GET http://localhost:8000/admin/v1/products/DIST \
     -H "Cookie: zaven_admin_session=..." | jq '{code, collection_id, collection_slug}'

   # 2. Modificar colección asignándole collection_id: 2
   curl -s -X PATCH http://localhost:8000/admin/v1/products/DIST \
     -H "Content-Type: application/json" \
     -H "Cookie: zaven_admin_session=..." \
     -d '{"collection_id": 2}' | jq '{code, collection_id, collection_slug}'

   # 3. Volver a consultar para verificar persistencia
   curl -s -X GET http://localhost:8000/admin/v1/products/DIST \
     -H "Cookie: zaven_admin_session=..." | jq '{code, collection_id, collection_slug}'
   ```
2. **Resultado Esperado**:
   - `collection_id` retorna `2` de manera consistente en la respuesta del `PATCH` y en la consulta `GET`.
   - En la interfaz web (`/admin/products/detail?code=DIST`), el selector de colección muestra seleccionada la nueva colección y la insignia del encabezado se actualiza.

---

### Escenario 2: Administración Dinámica de Catálogos Técnicos

**Objetivo**: Probar la creación, consulta y desactivación de una opción en catálogos dinámicos sin modificar código fuente.

1. **Ejecución vía API**:
   ```bash
   # 1. Crear nuevo corte técnico
   curl -s -X POST http://localhost:8000/admin/v1/reference/fit-types \
     -H "Content-Type: application/json" \
     -H "Cookie: zaven_admin_session=..." \
     -d '{"code": "boxy_oversized", "name": "Boxy Oversized"}' | jq .

   # 2. Listar cortes activos
   curl -s -X GET "http://localhost:8000/admin/v1/reference/fit-types?is_active=true" \
     -H "Cookie: zaven_admin_session=..." | jq '.[] | {id, code, name}'

   # 3. Desactivar opción (baja lógica)
   curl -s -X PATCH http://localhost:8000/admin/v1/reference/fit-types/<ID> \
     -H "Content-Type: application/json" \
     -H "Cookie: zaven_admin_session=..." \
     -d '{"is_active": false}' | jq .
   ```
2. **Resultado Esperado**:
   - Creación exitosa con HTTP `201 Created`.
   - Consulta retorna la opción creada.
   - Desactivación conmuta `is_active: false` (HTTP `200 OK`). En la ficha técnica, prendas existentes que la usen la muestran con `[Inactivo]` (`disabled`).

---

### Escenario 3: Plantilla Asistida de Instrucciones de Cuidado

**Objetivo**: Comprobar que prendas sin instrucciones se inicializan con la plantilla estándar de 5 puntos y que textos guardados no se sobreescriben.

1. **Pasos de Verificación**:
   - Abrir `/admin/products/detail?code=NUEVA_PRENDA` (o con campo vacío): el campo `detail-care` debe desplegar las 5 viñetas estándar.
   - Modificar el texto agregando una instrucción personalizada: `"Lavar a mano exclusivamente."` y presionar "Guardar Datos Generales".
   - Recargar la página: el campo debe contener exactamente el texto personalizado sin reinyectar la plantilla.
   - Borrar intencionalmente el contenido y guardar: el campo debe guardarse vacío sin forzar la plantilla al recargar.

---

### Escenario 4: Auditoría de Publicación (Criterio 8 - Portada por Color)

**Objetivo**: Demostrar que el Criterio 8 cambia exactamente a aprobado (check) cuando todos los colores activos tienen portada y a pendiente (cruz) cuando falta alguna.

1. **Pasos de Verificación**:
   - Abrir una pieza con variantes en colores `NEG` y `BLA`.
   - Ir a la pestaña "Galería & Portadas".
   - Establecer una imagen como portada para `NEG` y otra para `BLA` mediante la acción "Hacer Portada".
   - Navegar a `/admin/products/publish?code=DIST`.
   - **Resultado Esperado**: El Criterio 8 ("Imagen de Portada por Cada Color") exhibe un indicador de éxito (check verde).
   - Retirar o degradar a galería la portada de `BLA`: El Criterio 8 pasa inmediatamente a pendiente ("X" roja) indicando que falta la portada para el color `BLA`.
   - La función `zaven.product_publication_issues` en PostgreSQL arroja exactamente el mismo resultado al `COMMIT`.

---

## Comandos de Verificación Automatizada

```bash
# 1. Pruebas Unitarias y de Integración Backend (pytest)
pytest backend/api/tests/ -k "catalog or product or media" -v

# 2. Pruebas de Calidad de Base de Datos (drift de esquema)
bash scripts/check_drift.sh

# 3. Pruebas Automatizadas Frontend (Vitest)
npm test --prefix frontend

# 4. Chequeo de Tipos y Build
astro check --root frontend
npm run build --prefix frontend
```

Consulte el modelo de datos en [data-model.md](./data-model.md) y los contratos de API en [contracts/](./contracts/).