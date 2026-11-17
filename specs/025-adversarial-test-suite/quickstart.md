# Quickstart & Execution Guide: Suite de Pruebas Adversariales

**Feature**: `025-adversarial-test-suite`  
**Target Environment**: Local dev (Windows / Linux) y GitHub Actions CI  

---

## 1. Prerrequisitos e Instalación

### 1.1 Dependencias Backend (Python 3.12+)
Instalar librerías de generación estocástica y pruebas de estrés:
```bash
pip install hypothesis pytest-hypothesis jwt-tool locust
```

### 1.2 Dependencias Frontend (Node.js 20+)
Instalar librería basada en propiedades y emulador DOM:
```bash
cd frontend && npm install --save-dev fast-check jsdom @types/jsdom
```

---

## 2. Ejecución Local de Suites por Flujo Crítico

Cada flujo debe ejecutarse de forma aislada y secuencial, garantizando la aprobación del 100% antes de avanzar al siguiente.

### Flujo 01: Autenticación y Autorización
```bash
pytest tests/adversarial/auth/ -v --hypothesis-verbosity=verbose
```
*Validación principal*: Rechazo de tokens con `alg != RS256` (CHK001), validación de `kid` contra Google JWKS (CHK002), invariante anti-escalación de roles (CHK003), revocación en cascada de refresh tokens (CHK004) y varianza de tiempo < 5 ms bajo 100 req/s (CHK005).

### Flujo 02: Procesamiento Multimedia y Confinamiento
```bash
pytest tests/adversarial/media/ -v --hypothesis-verbosity=verbose
```
*Validación principal*: Rechazo previo de archivos > 25 MB o > 8192×8192 px / > 32 MP (FR-006, CHK007), aborto en streaming ante ratio > 100:1 o > 300 frames (FR-007, CHK007), confinamiento estricto de claves de almacenamiento (CHK008) y bloqueo de SSRF hacia redes internas (CHK009).

### Flujo 03: Gestión y Escritura de Catálogo
```bash
pytest tests/adversarial/catalog_write/ -v --hypothesis-verbosity=verbose
```
*Validación principal*: Detección de ciclos jerárquicos de categorías (CHK011), resolución determinista de colisiones concurrentes de SKU (CHK014) e inyección SQL en metadatos.

### Flujo 04: Inventario y Movimientos de Stock
```bash
pytest tests/adversarial/inventory/ -v --hypothesis-verbosity=verbose
```
*Validación principal*: Invariante de saldo no negativo bajo 100 transacciones concurrentes de sobreventa (CHK012), inmutabilidad histórica del libro mayor y consistencia matemática de costo promedio ponderado (CHK013).

### Flujo 05: Catálogo Público y Captación
```bash
pytest tests/adversarial/public_catalog/ -v --hypothesis-verbosity=verbose
```
*Validación principal*: Paginación masiva acotada de forma segura (CHK015), neutralización de ReDoS (CHK016) e indistinguibilidad en respuestas de captación con honeypot (CHK018).

### Flujo 06: Rate Limiting y Abuso Distribuido
```bash
pytest tests/adversarial/ratelimit/ -v --hypothesis-verbosity=verbose
```
*Validación principal*: Resolución estricta de IP frente a cabeceras `X-Forwarded-For` falsificadas (CHK017) y contabilidad atómica de límites por ventana.

### Flujo 07: Sanitización HTML y Contenido Enriquecido
```bash
npm test --prefix frontend src/tests/adversarial/
```
*Validación principal*: Neutralización de Mutation XSS (CHK019), protección contra prototype pollution (CHK020) y despojo de suplantaciones DOM Clobbering (CHK021).

---

## 3. Protocolo de Verificación de Estabilidad (3 Runs Consecutivos)

Para certificar el Definition of Done en un flujo antes de fusionar:
```bash
# Script de validación de estabilidad local (ejemplo Flujo 01)
for i in {1..3}; do
  echo ">>> Ejecutando Pasada $i de 3 para Flujo 01..."
  pytest tests/adversarial/auth/ -q --hypothesis-profile=adversarial-ci || exit 1
done
echo ">>> COMPUERTA DE ESTABILIDAD SUPERADA: 3/3 corridas exitosas (0 falsos positivos)"
```

---

## 4. Gestión de Hallazgos Reales (`ADVERSARIAL_FINDINGS.md`)

Si un test hostil falla porque descubre un defecto legítimo en el código del sistema:
1. **NO alterar la aserción del test** para forzar que pase.
2. Identificar el caso mínimo generado por Hypothesis en `.hypothesis/examples/`.
3. Crear o actualizar la entrada en `ADVERSARIAL_FINDINGS.md` siguiendo el esquema formal (`contracts/adversarial-findings-schema.json`):
   ```markdown
   ## SEC-001: JWT Algorithm Confusion
   - **Flujo**: 01-auth
   - **Vector**: Token con cabecera alg=HS256 firmado con clave pública
   - **Descubierto**: 2026-11-10 via tests/adversarial/auth/test_jwt_algo_confusion.py:42
   - **Impacto**: Bypass de autenticación administrativa
   - **Mitigación**: Rechazar categóricamente alg != RS256 en middleware antes de verificar firma
   - **Fix PR**: Pendiente
   - **Verificado**: Pendiente
   - **Estado**: OPEN
   ```
4. Asignar la remediación técnica y volver a ejecutar la suite hasta alcanzar 3 corridas limpias consecutivas.
