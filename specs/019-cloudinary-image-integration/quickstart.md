# Phase 1: Quickstart Validation Guide

**Feature**: `019-cloudinary-image-integration`  
**Date**: 2026-10-31  
**Status**: Ready for Implementation  

Esta guía detalla los escenarios ejecutables de validación técnica de extremo a extremo que prueban la correcta integración y visualización de imágenes.

---

## 1. Prerrequisitos del Entorno

1. Contenedor PostgreSQL activo en el puerto 5432 con roles y vistas `zaven.v_public_*` compiladas.
2. Servidor backend FastAPI activo en `http://localhost:8000`.
3. Servidor frontend Astro activo en `http://localhost:4321`.
4. Variables de entorno en `.env`:
   - `CLOUDINARY_CLOUD_NAME=zaven_cloudinary` (o nombre de cloud aprovisionado).
   - `ZAVEN_CORS_ORIGINS=["http://localhost:4321", "http://localhost:3000"]`.

---

## 2. Escenarios de Validación Ejecutables

### Escenario 1: Verificación del Contrato de API (FastAPI -> JSON)

**Comando:**
```powershell
curl -s http://localhost:8000/v1/products/distorsion | ConvertFrom-Json | Select-Object name, cover_storage_key, cover_public_url
```

**Resultado Esperado:**
- `cover_storage_key`: No debe ser nulo (ej. `zaven/products/distorsion_front` o clave de seed).
- `cover_public_url`: Debe iniciar estrictamente con:
  `https://res.cloudinary.com/zaven_cloudinary/image/upload/f_auto,q_auto/...`
- No debe contener la subcadena `demo`.

---

### Escenario 2: Verificación de Entrega en el Frontend (Astro Storefront)

**Comando:**
```powershell
$res = Invoke-WebRequest -Uri "http://localhost:4321" -UseBasicParsing
$res.Images | Where-Object { $_.src -like "*cloudinary*" } | Select-Object src, alt
```

**Resultado Esperado:**
- Todas las URLs de Cloudinary deben apuntar al cloud name configurado (nunca `demo`).
- Ninguna solicitud debe responder con código HTTP 404.

---

### Escenario 3: Verificación de Resiliencia y Fallback

**Comando:**
Acceder a una prenda con imagen inválida o simular desconexión de red:
```powershell
$res = Invoke-WebRequest -Uri "http://localhost:4321/assets/prototipo_zaven.jpeg" -Method Head
$res.StatusCode
```

**Resultado Esperado:**
- Código HTTP `200 OK`.
- El atributo `onerror` en el componente sustituye la fuente por `/assets/prototipo_zaven.jpeg` sin saltos acumulados de diseño (`CLS < 0.05`).

---

### Escenario 4: Verificación de Directivas CSP y Patrones Remotos

**Comando:**
```powershell
npm run build --prefix frontend
```

**Resultado Esperado:**
- Compilación estática exitosa sin advertencias del tipo:
  `Remote image ... does not match any configured remote patterns`.
