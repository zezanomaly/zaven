const SESSION_KEYS = {
  TOKEN: 'zaven_session_token',
  OPERATOR: 'zaven_session_operator',
  ROLE: 'zaven_session_role',
  DEMO_ACTIVE: 'zaven_demo_active'
} as const;

export type OperatorRole = 'admin' | 'marketing';

export interface SessionHydration {
  email: string;
  actor: string;
  role: OperatorRole;
}

export class SessionManager {
  private static isBrowser(): boolean {
    return typeof window !== 'undefined' && typeof window.sessionStorage !== 'undefined';
  }

  public static getToken(): string | null {
    if (!this.isBrowser()) return null;
    return sessionStorage.getItem(SESSION_KEYS.TOKEN);
  }

  public static getOperator(): string | null {
    if (!this.isBrowser()) return null;
    return sessionStorage.getItem(SESSION_KEYS.OPERATOR);
  }

  public static getRole(): OperatorRole {
    if (!this.isBrowser()) return 'admin';
    const raw = sessionStorage.getItem(SESSION_KEYS.ROLE);
    return raw === 'marketing' ? 'marketing' : 'admin';
  }

  public static setSession(token: string, operatorEmail: string, role: OperatorRole = 'admin'): void {
    if (!this.isBrowser()) return;
    sessionStorage.setItem(SESSION_KEYS.TOKEN, token);
    sessionStorage.setItem(SESSION_KEYS.OPERATOR, operatorEmail);
    sessionStorage.setItem(SESSION_KEYS.ROLE, role);
    // Desactivar modo demo si se inicia sesión real
    sessionStorage.removeItem(SESSION_KEYS.DEMO_ACTIVE);
  }

  public static setDemoSession(operatorEmail = 'demo@zaven.co'): void {
    if (!this.isBrowser()) return;
    sessionStorage.setItem(SESSION_KEYS.DEMO_ACTIVE, 'true');
    sessionStorage.setItem(SESSION_KEYS.OPERATOR, operatorEmail);
    sessionStorage.setItem(SESSION_KEYS.ROLE, 'admin');
    sessionStorage.setItem(SESSION_KEYS.TOKEN, 'demo_bearer_token');
  }

  public static clearSession(): void {
    if (!this.isBrowser()) return;
    sessionStorage.removeItem(SESSION_KEYS.TOKEN);
    sessionStorage.removeItem(SESSION_KEYS.OPERATOR);
    sessionStorage.removeItem(SESSION_KEYS.ROLE);
    sessionStorage.removeItem(SESSION_KEYS.DEMO_ACTIVE);
  }

  public static isAuthenticated(): boolean {
    if (!this.isBrowser()) return false;
    return !!this.getToken() || this.isDemoActive();
  }

  public static isDemoActive(): boolean {
    if (!this.isBrowser()) return false;
    return sessionStorage.getItem(SESSION_KEYS.DEMO_ACTIVE) === 'true';
  }

  /**
   * Hidrata la sesión consultando GET /auth/me con credentials: 'include'.
   * Si el modo demo está activo, inhibe completamente las llamadas de red (§FR-004, US2).
   */
  public static async hydrateSession(apiBaseUrl = ''): Promise<SessionHydration | null> {
    if (!this.isBrowser()) return null;

    // Aislamiento pleno del Modo Demostración: cero tráfico de red
    if (this.isDemoActive()) {
      return {
        email: this.getOperator() || 'demo@zaven.co',
        actor: 'demo:operator',
        role: 'admin',
      };
    }

    try {
      const base = apiBaseUrl || (typeof window !== 'undefined' && window.location.hostname === 'localhost' ? 'http://localhost:8000' : '');
      const token = this.getToken();
      const headers: Record<string, string> = {
        'Accept': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
      };
      const response = await fetch(`${base}/auth/me`, {
        method: 'GET',
        headers,
        credentials: 'include',
      });

      if (!response.ok) {
        if (response.status === 401) {
          this.clearSession();
        }
        return null;
      }

      const data = await response.json();
      if (data && data.authenticated && data.email) {
        const resolvedRole: OperatorRole = data.role === 'marketing' ? 'marketing' : 'admin';
        if (!token) {
          this.setSession('active_oauth_session', data.email, resolvedRole);
        } else {
          sessionStorage.setItem(SESSION_KEYS.ROLE, resolvedRole);
        }
        return {
          email: data.email,
          actor: data.actor || `google:${data.email}`,
          role: resolvedRole,
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  /**
   * Sanitiza el parámetro "next" asegurando que solo redirija a rutas internas relativas (§FR-002).
   */
  public static sanitizeNextUrl(rawNext: string | null): string {
    if (!rawNext) return '/admin/dashboard';
    const trimmed = rawNext.trim();
    // Solo permitir rutas que inicien con /admin y no contengan doble barra (protocol-relative) ni dos puntos
    if (trimmed.startsWith('/admin') && !trimmed.startsWith('//') && !trimmed.includes(':')) {
      return trimmed;
    }
    return '/admin/dashboard';
  }
}
