# Quickstart & Validation Guide: Gestión Independiente de Imágenes de Fondo del HERO por Tema (Light/Dark)

**Feature Branch**: `032-hero-theme-backgrounds`  
**Date**: 2026-11-16  
**Status**: Ready for Implementation  
**Spec Reference**: [spec.md](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/032-hero-theme-backgrounds/spec.md)  
**Data Model**: [data-model.md](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/032-hero-theme-backgrounds/data-model.md)  
**Contracts**: [contracts/](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/032-hero-theme-backgrounds/contracts/)

---

## 1. Prerrequisitos y Configuración del Entorno

1. Contenedores de base de datos activos:
   ```bash
   docker compose up -d db
   ```
2. Dependencias de backend y variables de entorno:
   ```bash
   cd backend/api
   poetry install
   ```
3. Dependencias del frontend:
   ```bash
   cd frontend
   npm install
   ```

---

## 2. Escenarios de Validación End-to-End

### Escenario 1: Validación de Límites de Archivo y Sanitización de Seguridad (Backend)
**Objetivo**: Confirmar el rechazo atómico de archivos que superan límites o contienen scripts maliciosos.

1. **Prueba de límites de tamaño y dimensiones**:
   - Intentar subir un archivo `> 10 MB` o `> 8192×8192 px` / `> 32 MP` vía `POST /admin/v1/media/upload`.
   - **Resultado esperado**: HTTP `400 Bad Request` o `422 Unprocessable Entity` con detalle de rechazo ADR-0007.
2. **Prueba de inyección en SVG / archivo políglota**:
   - Intentar subir un archivo `.svg` que contenga `<script>alert('xss')</script>` o eventos en línea.
   - **Resultado esperado**: Sanitización determinista de etiquetas peligrosas o rechazo atómico inmediato sin almacenar el activo.

Comando de verificación automatizada:
```bash
pytest backend/api/tests/unit/test_hero_background_validation.py -v
```

---

### Escenario 2: Configuración Administrativa y Persistencia Atómica (Admin Backoffice)
**Objetivo**: Configurar dos imágenes de fondo diferenciadas y persistir en el borrador de la sección `'hero'`.

1. Autenticarse en el panel administrativo (`/admin/storefront`).
2. Navegar a la sección **HERO**.
3. En el campo "Imagen de Fondo (Modo Light)", seleccionar o subir `hero-bg-light.webp`.
4. En el campo "Imagen de Fondo (Modo Dark)", seleccionar o subir `hero-bg-dark.webp`.
5. Comprobar que ambas previsualizaciones se renderizan correctamente sobre sus respectivos contrastes.
6. Pulsar "Guardar Borrador" y posteriormente "Publicar Cambios".

Comando de verificación automatizada:
```bash
pytest backend/api/tests/integration/test_admin_hero_backgrounds.py -v
```

---

### Escenario 3: Verificación del Contrato de la API Pública del Storefront
**Objetivo**: Validar que la API pública expone concurrentemente ambas URLs resueltas en una sola petición.

1. Ejecutar petición pública:
   ```bash
   curl -s http://localhost:8000/v1/storefront | jq '.hero'
   ```
2. **Resultado esperado**:
   - HTTP `200 OK`
   - El objeto `.hero` contiene:
     - `"background_image_light"`: URL absoluta no nula.
     - `"background_image_dark"`: URL absoluta no nula.
   - Si no se configuró alguna de las variantes, el valor corresponde al fallback por defecto (`/images/hero/hero-bg-default-light.webp` o `dark.webp`).

Comando de prueba de contrato:
```bash
pytest backend/api/tests/contract/test_public_storefront_hero_contract.py -v
```

---

### Escenario 4: Renderizado Adaptativo y Conmutación Fluida en Storefront (Frontend)
**Objetivo**: Verificar que el Hero renderiza el fondo según `data-theme`, conmuta en 300 ms sin recarga y preserva `CLS = 0.00`.

1. Iniciar servidor de desarrollo frontend:
   ```bash
   cd frontend && npm run dev
   ```
2. Abrir navegador en `http://localhost:4321`.
3. Inspeccionar el contenedor `#inicio` en modo oscuro:
   - Capa `.hero__bg-layer--dark` visible (`opacity: 1`).
   - Capa `.hero__bg-layer--light` oculta (`opacity: 0`).
4. Conmutar el selector global a modo claro:
   - La capa `.hero__bg-layer--light` transiciona suavemente a `opacity: 1` en 300 ms.
   - La capa `.hero__bg-layer--dark` transiciona a `opacity: 0`.
   - No se observa parpadeo blanco ni recarga de página.
5. Activar emulación de accesibilidad `prefers-reduced-motion: reduce` en DevTools:
   - Conmutar de nuevo: la alternancia ocurre de inmediato (0 ms) sin animación.
6. Evaluar rendimiento en DevTools Performance:
   - Métrica de **Cumulative Layout Shift (CLS)** es estrictamente `0.00`.

Comando de pruebas automatizadas frontend:
```bash
npm run test -- src/tests/hero-background.test.ts
```

---

### Escenario 5: Resiliencia Visual ante Fallo de Red / Imagen Inaccesible
**Objetivo**: Certificar que el Hero mantiene legibilidad y estética si la imagen de fondo remota falla.

1. Bloquear intencionalmente la URL de fondo en DevTools Network (Request Blocking).
2. Recargar la página:
   - El Hero activa el color de fondo semántico (`var(--surface-base)`).
   - La capa scrim mantiene contraste suficiente.
   - El titular, lead y botón CTA continúan legibles con ratio de contraste `>= 4.5:1`.
