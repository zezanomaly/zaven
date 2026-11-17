/**
 * audit_frontend_immutability.mjs - Auditoría de Estado e Inmutabilidad en Frontend
 * Alineado con User Story 3 (P3).
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..', '..');

export function auditFrontend(rootDir = repoRoot) {
  const findings = [];
  const demoStoragePath = path.join(rootDir, 'frontend', 'src', 'lib', 'demo-storage.ts');

  // 1. Auditar demo-storage.ts
  if (fs.existsSync(demoStoragePath)) {
    const code = fs.readFileSync(demoStoragePath, 'utf-8');

    // Comprobar structuredClone
    if (!code.includes('structuredClone')) {
      findings.push({
        finding_id: 'FND-007',
        module_id: 'MOD-FC-02',
        title: 'Ausencia de structuredClone en capa de almacenamiento demo-storage',
        layer: 'FRONTEND',
        dimension: 'REACTIVE_STATE',
        severity: 'MEDIUM',
        file_path: 'frontend/src/lib/demo-storage.ts',
        line_start: 64,
        line_end: 78,
        code_snippet: 'private static getItem<T>(key: string, fallback: T): T {\n  ... return JSON.parse(raw) as T;\n}',
        root_cause: 'El almacenamiento en modo demostración depende únicamente de JSON.parse/stringify sin aplicar structuredClone explícito en lecturas y muta colecciones in-place.',
        impact: 'Riesgo de mutación accidental de objetos en memoria de sessionStorage por referencias cruzadas entre vistas.',
        solid_violation: 'SRP'
      });
    }

    // Comprobar manejo de QuotaExceededError
    if (!code.includes('QuotaExceededError')) {
      findings.push({
        finding_id: 'FND-008',
        module_id: 'MOD-FC-02',
        title: 'Falta de captura de QuotaExceededError en escrituras de sessionStorage',
        layer: 'FRONTEND',
        dimension: 'REACTIVE_STATE',
        severity: 'LOW',
        file_path: 'frontend/src/lib/demo-storage.ts',
        line_start: 75,
        line_end: 78,
        code_snippet: 'private static setItem<T>(key: string, value: T): void {\n  sessionStorage.setItem(key, JSON.stringify(value));\n}',
        root_cause: 'Las llamadas a sessionStorage.setItem no están envueltas en bloques try/catch que manejen excepciones de cuota de memoria excedida.',
        impact: 'Potencial fallo no controlado de la interfaz si el operador genera grandes volúmenes de movimientos o imágenes en modo demo.',
      });
    }
  }

  // 2. Auditar product-detail.ts para cancelación de promesas obsoletas
  const productDetailPath = path.join(rootDir, 'frontend', 'src', 'scripts', 'product-detail.ts');
  if (fs.existsSync(productDetailPath)) {
    const code = fs.readFileSync(productDetailPath, 'utf-8');
    if (!code.includes('AbortController') && !code.includes('requestId') && !code.includes('sequenceId')) {
      findings.push({
        finding_id: 'FND-009',
        module_id: 'MOD-FS-03',
        title: 'Controlador de ficha técnica sin cancelación de peticiones asíncronas concurrentes',
        layer: 'FRONTEND',
        dimension: 'REACTIVE_STATE',
        severity: 'LOW',
        file_path: 'frontend/src/scripts/product-detail.ts',
        line_start: 1,
        line_end: 40,
        code_snippet: 'async function loadProductData(...) { ... api.get(...) }',
        root_cause: 'El controlador no utiliza AbortController ni identificador de secuencia para descartar respuestas de red que lleguen desordenadas durante navegación rápida.',
        impact: 'Condición de carrera visual en UI si una llamada lenta sobreescribe datos de una consulta posterior.',
      });
    }
  }

  return findings;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const findings = auditFrontend();
  console.log(`Hallazgos en frontend: ${findings.length}`);
  for (const f of findings) {
    console.log(`[${f.severity}] ${f.finding_id}: ${f.title} (${f.file_path}:L${f.line_start})`);
  }
}
