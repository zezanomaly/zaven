import type { LaunchListRow } from '../types/leads';

/**
 * Sanitiza el valor de una celda para evitar inyección de fórmulas (CWE-1236).
 * Si el primer carácter es =, +, -, @, \t o \r, se antepone un apóstrofe (').
 */
export function sanitizeCsvCell(value: string | null | undefined): string {
  if (value === null || value === undefined) {
    return '';
  }

  let str = String(value);

  // Caracteres que disparan ejecución de fórmulas en hojas de cálculo
  const formulaTriggers = ['=', '+', '-', '@', '\t', '\r'];
  if (str.length > 0 && formulaTriggers.includes(str.charAt(0))) {
    str = `'${str}`;
  }

  // Si contiene comillas, comas o saltos de línea, envolver entre comillas y duplicar las internas
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }

  return str;
}

/**
 * Genera el contenido CSV formal para la lista de lanzamiento de interesados
 * con las 5 columnas ordenadas exigidas en la especificación (§FR-013).
 */
export function generateLaunchListCsv(rows: LaunchListRow[]): string {
  const headers = [
    'public_id',
    'email',
    'full_name',
    'consent_given_at',
    'consent_policy_version'
  ];

  const lines: string[] = [headers.join(',')];

  for (const row of rows) {
    const values = [
      sanitizeCsvCell(row.public_id),
      sanitizeCsvCell(row.email),
      sanitizeCsvCell(row.full_name ?? ''),
      sanitizeCsvCell(row.consent_given_at),
      sanitizeCsvCell(row.consent_policy_version)
    ];
    lines.push(values.join(','));
  }

  return lines.join('\r\n');
}

/**
 * Dispara la descarga del archivo CSV en el navegador como Blob UTF-8.
 */
export function downloadCsv(filename: string, csvContent: string): void {
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
