/**
 * Utilidades de enmascaramiento semántico para la bitácora de auditoría (§FR-015 y §FR-016).
 */

export function maskEmail(email: string): string {
  if (!email || !email.includes('@')) return email;
  const [local, domain] = email.split('@');
  if (local.length <= 1) {
    return `${local}***@${domain}`;
  }
  return `${local.charAt(0)}***@${domain}`;
}

export function maskName(name: string): string {
  if (!name) return '';
  const trimmed = name.trim();
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) {
    return `${parts[0].charAt(0)}***`;
  }
  const firstName = parts[0];
  const secondInitial = parts[1].charAt(0);
  return `${firstName} ${secondInitial}.***`;
}

export function maskToken(token: string): string {
  if (!token) return '';
  if (token.length <= 6) return '***';
  return `${token.substring(0, 6)}...`;
}

export function maskSensitiveRecord(record: Record<string, unknown> | null | undefined): Record<string, unknown> | null {
  if (!record || typeof record !== 'object') return null;

  const result: Record<string, unknown> = { ...record };

  for (const key of Object.keys(result)) {
    const val = result[key];
    const lowerKey = key.toLowerCase();

    if (typeof val === 'string') {
      if (lowerKey.includes('email')) {
        result[key] = maskEmail(val);
      } else if (lowerKey.includes('name') || lowerKey.includes('full_name') || lowerKey.includes('actor_name')) {
        result[key] = maskName(val);
      } else if (lowerKey.includes('token') || lowerKey.includes('secret') || lowerKey.includes('password') || lowerKey.includes('auth')) {
        result[key] = maskToken(val);
      }
    } else if (val && typeof val === 'object' && !Array.isArray(val)) {
      result[key] = maskSensitiveRecord(val as Record<string, unknown>);
    }
  }

  return result;
}
