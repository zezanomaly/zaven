# Quickstart & Validation Guide: Panel Administrador ZAVEN

**Feature**: [spec.md](./spec.md) | **Branch**: `001-admin-panel` | **Date**: 2026-10-26

Esta guía describe los requisitos previos, pasos de instalación, comandos de ejecución y escenarios de verificación para comprobar el funcionamiento de extremo a extremo del panel administrador.

---

## 1. Requisitos Previos

- **Node.js**: Versión 20.x LTS o superior.
- **npm**: Versión 10.x o superior.
- **Navegador Web**: Chrome, Edge, Firefox o Safari actualizado.
- **Backend (Opcional)**: API FastAPI en `http://localhost:8000` (el Modo Demostración permite evaluar el 100% de los flujos sin él).

---

## 2. Puesta en Marcha

### Instalación de dependencias
```bash
# Navegar al directorio del frontend
cd frontend

# Instalar dependencias del proyecto Astro
npm install
```

### Ejecución en Modo Desarrollo
```bash
# Iniciar servidor local de desarrollo
npm run dev
```
La aplicación estará disponible de inmediato en `http://localhost:4321/admin/login`.

---

## 3. Comandos de Verificación y Calidad

| Comando | Propósito | Resultado Esperado |
|---|---|---|
| `npm run check` (`astro check`) | Verificación estática estricta de TypeScript y sintaxis Astro | Cero errores de tipado o compilación |
| `npm test` (`vitest run`) | Pruebas unitarias de lógica (SKU, CSV anti-inyección, contratos demo 422 y 409) | 100% de las pruebas en verde |
| `npm run build` (`astro build`) | Compilación de producción con salida estática | Generación exitosa de artefactos estáticos en `dist/` |

---

## 4. Escenarios de Validación de Extremo a Extremo (E2E)

### Escenario 1: Acceso en Modo Demostración
1. Abrir `http://localhost:4321/admin/login`.
2. Hacer clic en "Acceder en Modo Demostración".
3. **Resultado esperado**: Se establece la sesión con `zaven_demo_active = true` en `sessionStorage` y se redirige a `/admin/dashboard`, mostrando las métricas del catálogo semilla.

### Escenario 2: Publicación Incompleta y Rechazo 422
1. En el menú lateral, seleccionar "Piezas".
2. Abrir la pieza "Buzo Ideas en Movimiento" (`DRP02-HD01`), que se encuentra en estado borrador.
3. Ir a la pestaña o enlace de "Publicar".
4. Hacer clic en "Confirmar publicación".
5. **Resultado esperado**: La interfaz captura el error HTTP 422 (`publication_requirements_not_met`) y despliega en rojo la lista de requisitos faltantes (`cover_image` y `size_chart_measurements`), permitiendo navegar directamente a las pestañas para subsanarlos.

### Escenario 3: Control de Inventario y Prevención de Stock Negativo (409)
1. Navegar a "Inventario".
2. Seleccionar la variante crítica `ZVN-DRP01-TEE02-NEG-S` (saldo actual: 2 unidades).
3. Seleccionar motivo "Baja / Merma (`write_off`)" e intentar registrar `-5` unidades.
4. Observar la previsualización del saldo: marca saldo proyectado negativo (-3 unidades).
5. Intentar confirmar el movimiento.
6. **Resultado esperado**: El sistema bloquea o rechaza la acción con error HTTP 409 (`insufficient_stock`), impidiendo registrar un stock negativo y preservando las 2 unidades intactas.

### Escenario 4: Exportación Segura de Lista de Lanzamiento (CSV)
1. Navegar a "Interesados".
2. Seleccionar la colección "Drop 02 - Ideas en Movimiento".
3. Hacer clic en "Exportar CSV".
4. Abrir el archivo descargado en un editor de texto.
5. **Resultado esperado**:
   - Cabeceras exactas: `public_id,email,full_name,consent_given_at,consent_policy_version`.
   - El suscriptor de prueba cuyo nombre contiene `=cmd|...` aparece neutralizado como `'=cmd|...`, impidiendo la inyección de fórmulas.

### Escenario 5: Derecho al Olvido y Anonimización (Habeas Data)
1. En la misma pantalla de "Interesados", ubicar un suscriptor confirmado.
2. Hacer clic en "Anonimizar".
3. En el diálogo modal nativo `<dialog>`, leer la advertencia y pulsar "Confirmar anonimización".
4. **Resultado esperado**: Los datos personales son reemplazados por identificadores disociados (`anonimo_...`), conservando únicamente la fecha y versión de la política de consentimiento.
