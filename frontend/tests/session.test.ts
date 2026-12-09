import { describe, it, expect, beforeEach, vi } from 'vitest';
import { SessionManager } from '../src/lib/session';

describe('SessionManager (Google OAuth 2.0 & Modo Demo)', () => {
  const storageMock: Storage = (() => {
    let store: Record<string, string> = {};
    return {
      get length() {
        return Object.keys(store).length;
      },
      key: (index: number) => Object.keys(store)[index] ?? null,
      getItem: (key: string) => store[key] ?? null,
      setItem: (key: string, value: string) => {
        store[key] = value.toString();
      },
      removeItem: (key: string) => {
        delete store[key];
      },
      clear: () => {
        store = {};
      }
    };
  })();

  beforeEach(() => {
    storageMock.clear();
    Object.defineProperty(globalThis, 'window', {
      value: {
        sessionStorage: storageMock,
        location: { hostname: 'localhost' }
      },
      writable: true,
      configurable: true
    });
    Object.defineProperty(globalThis, 'sessionStorage', {
      value: storageMock,
      writable: true,
      configurable: true
    });
    vi.restoreAllMocks();
  });

  it('inicia sesión real y purga estado demo', () => {
    SessionManager.setDemoSession('demo@zaven.co');
    expect(SessionManager.isDemoActive()).toBe(true);

    SessionManager.setSession('real-jwt-token-xyz', 'admin@zaven.co');
    expect(SessionManager.getToken()).toBe('real-jwt-token-xyz');
    expect(SessionManager.getOperator()).toBe('admin@zaven.co');
    expect(SessionManager.isDemoActive()).toBe(false);
    expect(SessionManager.isAuthenticated()).toBe(true);
  });

  it('activa Modo Demostración correctamente', () => {
    SessionManager.setDemoSession('invitado@zaven.co');
    expect(SessionManager.isDemoActive()).toBe(true);
    expect(SessionManager.getOperator()).toBe('invitado@zaven.co');
    expect(SessionManager.getToken()).toBe('demo_bearer_token');
    expect(SessionManager.isAuthenticated()).toBe(true);
  });

  it('cierra la sesión eliminando todas las credenciales', () => {
    SessionManager.setSession('token-123', 'admin@zaven.co');
    expect(SessionManager.isAuthenticated()).toBe(true);

    SessionManager.clearSession();
    expect(SessionManager.getToken()).toBeNull();
    expect(SessionManager.getOperator()).toBeNull();
    expect(SessionManager.isDemoActive()).toBe(false);
    expect(SessionManager.isAuthenticated()).toBe(false);
  });

  it('sanitiza URLs para redirección segura next (§FR-002)', () => {
    expect(SessionManager.sanitizeNextUrl('/admin/products')).toBe('/admin/products');
    expect(SessionManager.sanitizeNextUrl('/admin/products/publish')).toBe('/admin/products/publish');
    expect(SessionManager.sanitizeNextUrl('https://malicious.site')).toBe('/admin/dashboard');
    expect(SessionManager.sanitizeNextUrl('//malicious.site')).toBe('/admin/dashboard');
    expect(SessionManager.sanitizeNextUrl('javascript:alert(1)')).toBe('/admin/dashboard');
    expect(SessionManager.sanitizeNextUrl(null)).toBe('/admin/dashboard');
    expect(SessionManager.sanitizeNextUrl('')).toBe('/admin/dashboard');
  });

  it('hydrateSession inhibe totalmente el tráfico de red en modo demo (US2 - T019/T020)', async () => {
    SessionManager.setDemoSession('demo@zaven.co');
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy as any;

    const result = await SessionManager.hydrateSession();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(result).toEqual({ email: 'demo@zaven.co', actor: 'demo:operator', role: 'admin' });
  });

  it('hydrateSession consulta /auth/me con credentials include y actualiza sesión', async () => {
    const mockResponse = {
      ok: true,
      status: 200,
      json: async () => ({
        email: 'operador@zaven.co',
        actor: 'google:operador@zaven.co',
        authenticated: true,
        role: 'admin',
        expires_at: 1730073600
      })
    };
    const fetchSpy = vi.fn().mockResolvedValue(mockResponse);
    globalThis.fetch = fetchSpy as any;

    const result = await SessionManager.hydrateSession('http://localhost:8000');
    expect(fetchSpy).toHaveBeenCalledWith('http://localhost:8000/auth/me', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      credentials: 'include'
    });
    expect(result).toEqual({
      email: 'operador@zaven.co',
      actor: 'google:operador@zaven.co',
      role: 'admin'
    });
    expect(SessionManager.getRole()).toBe('admin');
    expect(SessionManager.getOperator()).toBe('operador@zaven.co');
    expect(SessionManager.isAuthenticated()).toBe(true);
  });

  it('hydrateSession purga sesión local ante HTTP 401', async () => {
    SessionManager.setSession('stale-token', 'old@zaven.co');
    const mockResponse = {
      ok: false,
      status: 401,
      json: async () => ({ error: { code: 'unauthorized' } })
    };
    globalThis.fetch = vi.fn().mockResolvedValue(mockResponse) as any;

    const result = await SessionManager.hydrateSession();
    expect(result).toBeNull();
    expect(SessionManager.isAuthenticated()).toBe(false);
    expect(SessionManager.getOperator()).toBeNull();
  });
});
