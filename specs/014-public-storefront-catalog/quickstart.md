# Quickstart & End-to-End Validation Guide: Storefront Público (Fase 1)

**Feature**: `014-public-storefront-catalog`  
**Date**: 2026-10-30  
**Status**: Ready for Validation  

---

## 1. Prerrequisitos del Entorno

Asegúrate de contar con los servicios de base de datos y dependencias en ejecución:

```powershell
# 1. Verificar contenedor PostgreSQL activo y saludable
docker compose ps

# 2. Verificar dependencias de backend (Python 3.12 + FastAPI)
cd "D:\PROYECTOS PYTHON\ZAVEN\backend"
python -m pytest --version

# 3. Verificar dependencias de frontend (Node 20+ + Astro 5)
cd "D:\PROYECTOS PYTHON\ZAVEN\frontend"
npm --version
```

---

## 2. Puesta en Marcha de Servicios

```powershell
# Terminal 1: Iniciar API de Backend
cd "D:\PROYECTOS PYTHON\ZAVEN\backend"
python -m uvicorn api.app.main:app --host 127.0.0.1 --port 8000 --reload

# Terminal 2: Iniciar Servidor de Desarrollo del Storefront (Astro)
cd "D:\PROYECTOS PYTHON\ZAVEN\frontend"
npm run dev
# El storefront estará accesible en http://localhost:4321
```

---

## 3. Escenarios de Validación de Extremo a Extremo (E2E)

### Escenario 1: Navegación de Portada y Exploración del Drop Activo (User Story 1)
1. **Acción**: Abrir navegador en `http://localhost:4321/` en vista móvil (emulación iPhone 14 o Pixel 7 en DevTools).
2. **Verificaciones visuales**:
   - Se despliega el titular Hero *"No viniste a vestir igual"* y el botón *"Explorar colección"*.
   - El extracto del manifiesto de marca *"Tu identidad no viene en serie"* es legible con contraste > 15:1.
   - La galería de drop presenta entre 3 y 5 camisetas con sus precios formateados en pesos colombianos (COP).
   - El módulo conceptual de anatomía en 3 pilares (Tejido, Ilustración, Ajuste) está visible.
3. **Comando de prueba automatizada**:
   ```powershell
   cd "D:\PROYECTOS PYTHON\ZAVEN\frontend"
   npm test -- src/tests/storefront-home.test.ts
   ```
4. **Resultado esperado**: 100% de aserciones aprobadas sin errores visuales de CLS (CLS < 0.1).

---

### Escenario 2: Ficha Técnica, Variantes, Deep-Link de WhatsApp y Visor de Zoom (User Story 2)
1. **Acción**: Navegar a la ficha técnica de producto en `http://localhost:4321/productos/camiseta-totem`.
2. **Verificaciones funcionales**:
   - **Anatomía técnica**: Se visualiza composición (100% Algodón Peinado), gramaje (240 g/m²), técnica de estampación y cuidados de lavado.
   - **Guía de tallas**: El botón "Guía de tallas" despliega la tabla con medidas en centímetros (ancho de pecho y largo de torso para tallas XS a XXL).
   - **Selector de variantes y sincronización URL**:
     - Al seleccionar color "Negro Asfalto" y talla "M", la URL se actualiza reactivamente a:  
       `http://localhost:4321/productos/camiseta-totem?color=negro-asfalto&talla=M` sin recargar la página.
     - Al copiar y abrir dicha URL en una pestaña incógnita, la combinación "Negro Asfalto" / "M" se preselecciona automáticamente.
   - **Generación de Deep-Link WhatsApp**:
     - El botón principal "Comprar por WhatsApp" genera y apunta a:  
       `https://wa.me/57XXXXXXXXXX?text=Hola%20ZAVEN%2C%20quiero%20comprar%20la%20prenda%20Camiseta%20T%C3%B3tem%20(SKU%3A%20ZAV-TOT-BLK-M)%20en%20color%20Negro%20Asfalto%20y%20talla%20M.%20%C2%BFTienen%20disponibilidad%3F`
     - Posee atributos `target="_blank"` y `rel="noopener noreferrer"`.
   - **Visor interactivo de zoom de arte**:
     - Al hacer clic o tap en la imagen con rol `print_detail`, se abre el modal con ampliación $\ge 2.0\times$ cargando el activo en alta resolución ($\ge 1600\text{px}$).
     - Se puede arrastrar (*pan*) y se cierra limpiamente con la tecla `Escape`, clic en el backdrop o botón de cerrar $\ge 44\times 44\text{px}$.
3. **Comando de prueba automatizada**:
   ```powershell
   cd "D:\PROYECTOS PYTHON\ZAVEN\frontend"
   npm test -- src/tests/product-detail.test.ts
   ```

---

### Escenario 3: Catálogo de Colecciones y Filtrado Reactivo (User Story 3)
1. **Acción**: Navegar a `http://localhost:4321/colecciones`.
2. **Verificaciones funcionales**:
   - Se distinguen claramente las colecciones "En vivo" de las colecciones "Próximas" (`upcoming`).
   - Para las colecciones próximas, se exhibe la tarjeta teaser con formulario "Avísame al lanzar" sin botones de compra asistida.
   - Al seleccionar filtros por corte (e.g. `oversize`) o talla (e.g. `L`), las tarjetas se actualizan al instante.
   - Ante una combinación sin coincidencias, se despliega el estado vacío informativo con botón para restablecer filtros.

---

### Escenario 4: Captación de Leads con Doble Opt-in, Honeypot y Latencia < 200ms (User Story 4)
1. **Acción**: Probar el envío de formulario de captación mediante cURL o la interfaz:
   ```powershell
   # Petición legítima
   Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:8000/v1/leads" `
     -ContentType "application/json" `
     -Body '{"email":"comprador@zaven.co","purpose":"launch_notification","collection_slug":"drop-inaugural","consent_privacy_policy":true}'
   ```
2. **Verificaciones**:
   - Responde inmediatamente con `HTTP 202 Accepted` en un tiempo inferior a 200 ms.
   - La tarea en segundo plano encola el despacho del correo de confirmación de 48 horas.
3. **Prueba de protección Anti-Spam (Honeypot)**:
   ```powershell
   # Petición simulada de bot completando el campo señuelo 'website'
   Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:8000/v1/leads" `
     -ContentType "application/json" `
     -Body '{"email":"bot@spam.com","purpose":"newsletter","consent_privacy_policy":true,"website":"http://spam-link.ru"}'
   ```
4. **Resultado**: Retorna igualmente `HTTP 202 Accepted` de forma silenciosa, pero **no** persiste ningún registro ni despacha ningún correo.
5. **Comando de prueba de backend**:
   ```powershell
   cd "D:\PROYECTOS PYTHON\ZAVEN\backend"
   python -m pytest api/app/routers/public/leads.test.py -v
   ```

---

### Escenario 5: Auditoría SEO, Metadatos OpenGraph y Datos Estructurados Schema.org
1. **Acción**: Inspeccionar el HTML estático generado en la compilación:
   ```powershell
   cd "D:\PROYECTOS PYTHON\ZAVEN\frontend"
   npm run build
   ```
2. **Verificaciones en el código fuente de las páginas**:
   - Cada una de las 8 rutas públicas cuenta con `<title>` único y descriptivo y `<meta name="description">` contextual.
   - Las fichas de producto incluyen bloque `<script type="application/ld+json">` con tipos `Product`, `Brand` y `Offer` con moneda `COP` y disponibilidad mapeada (`InStock`, `OutOfStock`, `PreOrder`).
   - Se encuentran presentes las etiquetas `og:title`, `og:image`, `twitter:card="summary_large_image"` y `twitter:image`.
   - Las páginas institucionales cuentan con `twitter:card="summary"`.
   - No existe en ninguna vista pública la presencia del símbolo de marca registrada `®`.
