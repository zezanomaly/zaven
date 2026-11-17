# Quickstart & Validation Guide: Storefront Content Management System (CMS)

**Feature**: `031-storefront-content-management`  
**Date**: 2026-11-16  
**Status**: Ready for Implementation (Phase 1)  

---

## 1. Prerrequisitos del Entorno

1. Contenedores de desarrollo activos (PostgreSQL 16 en puerto 5432):
   ```bash
   docker compose up -d db
   ```
2. Servidor backend FastAPI en ejecución:
   ```bash
   cd backend/api
   source .venv/bin/activate  # o .venv\Scripts\Activate en Windows
   uvicorn app.main:app --reload --port 8000
   ```
3. Servidor frontend Astro en ejecución:
   ```bash
   cd frontend
   npm run dev -- --port 4321
   ```

---

## 2. Aplicación de Migraciones y Datos Semilla

Aplica la migración de persistencia de contenidos `0013_storefront_content.up.sql`:
```bash
./scripts/migrate.sh
```
Verifica que la tabla `zaven.storefront_settings` y la vista `zaven.v_public_storefront_settings` estén creadas y pobladas con los valores semilla institucionales:
```sql
SELECT section_key, has_pending_draft, published_at FROM zaven.storefront_settings;
```

---

## 3. Escenarios de Validación End-to-End

### Escenario 1: Consumo Público Inicial y Fallback Resiliente

- **Objetivo**: Certificar que la página de inicio carga todos sus contenidos sin depender rígidamente del backend.
- **Pasos**:
  1. Con el backend apagado, navega a `http://localhost:4321/`.
  2. Verifica que Header, Hero, Tagline, Beneficios, Cómo Funciona, Drop Gallery, Prueba Social, FAQ y CTA Final rendericen sus textos e imágenes institucionales por defecto sin errores visibles en consola.
  3. Inicia el backend y realiza la petición pública:
     ```bash
     curl -s http://localhost:8000/v1/storefront | jq .
     ```
  4. Confirma respuesta HTTP `200` con la estructura documentada en [public-storefront-api.yaml](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/031-storefront-content-management/contracts/public-storefront-api.yaml).

---

### Escenario 2: Gestión y Previsualización de Logotipos Dark y Light

- **Objetivo**: Probar la carga, previsualización sobre fondos de contraste y conmutación de logotipos.
- **Pasos**:
  1. Inicia sesión como administrador en `http://localhost:4321/admin/login`.
  2. Dirígete a la sección **Storefront** en la navegación lateral (`/admin/storefront`).
  3. En la pestaña **Identidad y Logotipos**, carga un nuevo archivo SVG para la variante Dark y un archivo SVG para la variante Light del Header.
  4. Observa la previsualización interactiva in-situ: el logotipo Dark debe previsualizarse sobre la superficie Asfalto (`#171717`) y el logotipo Light sobre la superficie Marfil (`#F1ECE4`).
  5. Pulsa **Guardar Borrador**. Confirma que la cabecera del panel muestre la insignia "Cambios sin publicar".
  6. Visita `http://localhost:4321/` en una pestaña de incógnito: el logotipo público debe permanecer inalterado (aislamiento estricto del borrador).
  7. En el panel, pulsa **Publicar Cambios**.
  8. Recarga `http://localhost:4321/`: alterna el tema entre Dark y Light con el botón sol/luna y confirma que el nuevo logotipo conmuta de forma instantánea y nítida.

---

### Escenario 3: Edición de Secciones Editoriales (Hero y Manifiesto)

- **Objetivo**: Validar la edición de textos principales, imagen de portada 4:5 y animación de revelado de scroll.
- **Pasos**:
  1. En `/admin/storefront`, abre la pestaña **Hero**.
  2. Modifica el título H1 a: `"Moda urbana de autor con postura propia"` y cambia el CTA a `"VER DROPS"`.
  3. En la pestaña **Tagline Reveal**, edita el manifiesto con una nueva frase de prueba.
  4. Guarda como borrador y pulsa **Publicar Cambios**.
  5. En el Storefront público (`/`), verifica el nuevo título H1 y realiza scroll vertical para comprobar que el nuevo manifiesto descompone sus palabras una a una en la animación cinematográfica sin desbordamientos de texto.

---

### Escenario 4: Colecciones Dinámicas (Testimonios y FAQ) y Marcado SEO

- **Objetivo**: Validar la adición, ordenación ascendente/descendente y sincronización automática de metadatos Schema.org.
- **Pasos**:
  1. En la pestaña **Preguntas Frecuentes (FAQ)**, pulsa **+ Nueva Pregunta**.
  2. Ingresa:
     - Pregunta: `¿Hacen envíos internacionales desde Colombia?`
     - Respuesta: `Actualmente despachamos a nivel nacional, pero coordinamos pedidos internacionales especiales mediante asesoría personalizada por WhatsApp.`
  3. Utiliza los controles de ordenación para mover la nueva pregunta a la primera posición (`position: 1`).
  4. Pulsa **Publicar Cambios**.
  5. En `http://localhost:4321/`, inspecciona el acordeón de FAQ para confirmar que la nueva pregunta aparece de primera y se expande/contrae con teclado (`Enter` / `Espacio`).
  6. Abre el código fuente de la página (`view-source:http://localhost:4321/`) e inspecciona el bloque `<script type="application/ld+json">`.
  7. Confirma que la entidad `@type: "FAQPage"` contiene la nueva pregunta de primera en su arreglo `mainEntity`.
  8. Copia el bloque JSON-LD y valida en el [Validador de Resultados Enriquecidos de Google](https://search.google.com/test/rich-results) certificando 0 errores.

---

### Escenario 5: Descarte de Borrador y Prevención de Pérdida de Datos

- **Objetivo**: Probar la acción "Descartar Borrador" y los diálogos de advertencia ante salida con cambios no guardados.
- **Pasos**:
  1. En `/admin/storefront`, modifica cualquier campo en la sección **Beneficios**.
  2. Intenta hacer clic en "Panel" en la barra lateral sin guardar.
  3. Verifica que el sistema intercepte la navegación y despliegue un modal de confirmación advirtiendo sobre cambios no guardados.
  4. Cancela la salida, pulsa **Guardar Borrador**.
  5. Pulsa el botón **Descartar Borrador** y confirma la advertencia modal.
  6. Verifica que todos los campos del formulario se restablezcan a los valores publicados activos y la insignia "Cambios sin publicar" desaparezca.

---

### Escenario 6: Blindaje de Seguridad y Sanitización

- **Objetivo**: Comprobar el rechazo de cargas maliciosas y la sanitización de scripts.
- **Pasos**:
  1. Intenta cargar un archivo `.exe` o un `.svg` que contenga `<script>alert('xss')</script>` en el selector de logotipos.
  2. Confirma que la interfaz y la API rechacen la subida con mensaje descriptivo y código HTTP 415 / 422.
  3. Ingresa `<script>alert(1)</script>` en el campo de texto de un testimonio y guarda el borrador.
  4. Verifica en la API y en el Storefront que el texto se escape deterministamente y se despliegue de forma inofensiva como texto plano sin ejecutar JavaScript.

---

### Escenario 7: Validación de Modo Demostración

- **Objetivo**: Probar toda la experiencia operativa de administración de contenidos en un navegador sin servidor backend activo.
- **Pasos**:
  1. En `/admin/login`, activa el interruptor **Modo Demostración** e ingresa al panel.
  2. Navega a `/admin/storefront`.
  3. Realiza cambios en títulos, logotipos y preguntas frecuentes.
  4. Guarda borradores, publica y descarta cambios.
  5. Confirma en la consola de red del navegador que ninguna petición HTTP se envió al backend (`sessionStorage` gestiona el ciclo completo mediante `DemoStorage`).

---

## 4. Ejecución de Suites de Pruebas Automatizadas

```bash
# Backend: Pruebas unitarias y de integración de API Storefront
pytest backend/api/app/routers/admin/storefront.test.py backend/api/app/routers/public/storefront.test.py -v

# Frontend: Pruebas unitarias de componentes y validación de tipos
npm test --prefix frontend -- src/tests/storefront-cms.test.ts
npm run check --prefix frontend
```
