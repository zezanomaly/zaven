# Reporte de Implementación - Tarea 6: Encapsular SDK de Cloudinary como Anti-Corruption Layer Inmutable (ACT-007)

**Fecha**: 2026-10-30  
**Estado**: DONE  
**Hallazgo asociado**: FND-007 (MOD-BS-03 / Capa Backend Servicios)  
**Acción correctiva**: ACT-007  

---

## 1. Resumen Ejecutivo

Se implementó el encapsulamiento del SDK externo de Cloudinary como un **Anti-Corruption Layer (ACL)** inmutable:
1. **Value Objects Inmutables**: Se definieron `MediaAssetRead` y `MediaAssetDeleteResult` basados en Pydantic `BaseModel` con `model_config = ConfigDict(frozen=True, extra="forbid")`.
2. **Eliminación de Mutación Global de Configuración**: Se eliminó la invocación a `cloudinary.config(...)` en `CloudinaryService.__init__`. Las credenciales (`cloud_name`, `api_key`, `api_secret`, `secure=True`) ahora se almacenan como atributos privados de la instancia (`self._cloud_name`, etc.) y se inyectan explícitamente en cada llamada a `cloudinary.uploader.upload` y `cloudinary.uploader.destroy`.
3. **Refactorización de Consumidores**: Se actualizaron las referencias de diccionarios mutables a atributos de Value Objects tipados en `backend/api/app/routers/admin/catalog.py` (`upload_res.storage_key`, `upload_res.width`, `upload_res.height`, `upload_res.public_url`).
4. **Actualización de Mocks de Pruebas**: Se actualizaron los fixtures de prueba en `backend/api/tests/admin/test_media_upload.py` para devolver instancias de los nuevos Value Objects inmutables, manteniendo la suite completa de pruebas unitarias y de integración verde.

---

## 2. Archivos Modificados y Creados

| Archivo | Tipo de Cambio | Descripción |
|---|---|---|
| `backend/api/app/services/cloudinary_service.py` | Modificado | Definición de VOs inmutables `MediaAssetRead` y `MediaAssetDeleteResult`; eliminación de mutación global de SDK en `__init__`; retorno de VOs en `upload()` y `delete()`. |
| `backend/api/app/routers/admin/catalog.py` | Modificado | Actualización del handler `upload_media` para acceder a propiedades del VO `MediaAssetRead` en lugar de indexación por clave de diccionario. |
| `backend/api/tests/test_cloudinary_service.py` | Creado | Pruebas unitarias de aislamiento TDD verificando inmutabilidad (con `pytest.raises(ValidationError)`), estructura del VO y paso explícito de credenciales por llamada al SDK. |
| `backend/api/tests/admin/test_media_upload.py` | Modificado | Actualización del mock fixture `mock_cloudinary` para devolver instancias de `MediaAssetRead` y `MediaAssetDeleteResult`. |

---

## 3. Verificación y Resultados de Pruebas (TDD)

### Fase RED:
Ejecución previa a la implementación de `MediaAssetRead` en `cloudinary_service.py`:
- `pytest backend/api/tests/test_cloudinary_service.py -v` -> Falló como se esperaba con `ImportError: cannot import name 'MediaAssetRead'`.

### Fase GREEN:
1. **Pruebas unitarias del servicio ACL**:
   ```
   pytest backend/api/tests/test_cloudinary_service.py -v
   backend/api/tests/test_cloudinary_service.py::test_cloudinary_service_returns_frozen_value_object PASSED
   backend/api/tests/test_cloudinary_service.py::test_cloudinary_service_delete_returns_frozen_value_object PASSED
   2 passed in 0.04s
   ```

2. **Pruebas unitarias y de integración de subida de medios en admin**:
   ```
   pytest backend/api/tests/admin/test_media_upload.py -v
   9 passed in 0.88s
   ```

3. **Suite completa de pruebas backend (not e2e)**:
   ```
   pytest backend/api/tests/ -m "not e2e" -q
   67 passed in 4.74s (100%)
   ```

---

## 4. Conformidad con Restricciones

- [x] No se modificó `spec.md` ni `checklists/immutability.md`.
- [x] Se respetaron las convenciones PostgreSQL (`%s`, `RETURNING id`) en consultas SQL.
- [x] No se ejecutó `git commit` ni `git push`. Los cambios permanecen en el working tree.
- [x] Se mantuvieron comentarios y docstrings originales.
- [x] Todas las pruebas existentes pasaron exitosamente.
