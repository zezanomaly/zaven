/**
 * Módulo de cliente para la gestión del sistema de temas ZAVEN.
 * Especificación: specs/004-admin-theme-system/contracts/theme-api.md
 * 
 * Reglas de Arquitectura:
 * - Persistencia del lado cliente en localStorage ('zaven_theme').
 * - Tolerancia total a SecurityError (modo incógnito estricto).
 * - Sincronización reactiva multi-pestaña mediante evento 'storage'.
 * - Conmutación instantánea (0 ms) sin alterar estado de sesión ni emitir peticiones de red.
 */

export type ThemeMode = 'dark' | 'light';

export const THEME_STORAGE_KEY = 'zaven_theme';
export const THEME_ATTRIBUTE = 'data-theme';
export const THEME_CHANGE_EVENT = 'zaven:theme-change';

export interface ThemeChangeEventDetail {
  theme: ThemeMode;
  previousTheme: ThemeMode;
  source: 'toggle' | 'storage-sync';
}

/**
 * Lee de forma segura la preferencia de tema guardada en localStorage.
 * Captura cualquier excepción de seguridad (modo incógnito / storage bloqueado).
 */
export function getStoredTheme(): ThemeMode | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    const val = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (val === 'dark' || val === 'light') {
      return val;
    }
    return null;
  } catch (_e) {
    // Modo incógnito restringido o cookies/storage deshabilitados
    return null;
  }
}

/**
 * Consulta la preferencia de iluminación del sistema operativo.
 */
export function getSystemTheme(): ThemeMode {
  try {
    const mm = (typeof window !== 'undefined' && typeof window.matchMedia === 'function')
      ? window.matchMedia
      : (typeof matchMedia === 'function' ? matchMedia : null);
    if (mm) {
      const isLight = mm('(prefers-color-scheme: light)').matches;
      return isLight ? 'light' : 'dark';
    }
  } catch (_e) {
    // Entorno sin matchMedia
  }
  return 'dark';
}

/**
 * Resuelve la jerarquía del tema inicial:
 * 1. Preferencia explícita guardada en localStorage ('dark' | 'light').
 * 2. Tema inicial institucional por defecto ('dark').
 */
export function resolveInitialTheme(): ThemeMode {
  const stored = getStoredTheme();
  if (stored) {
    return stored;
  }
  return 'dark';
}

/**
 * Obtiene el tema actualmente aplicado en el documento.
 */
export function getCurrentTheme(): ThemeMode {
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.getAttribute(THEME_ATTRIBUTE);
    if (attr === 'light') {
      return 'light';
    }
  }
  return 'dark';
}

/**
 * Aplica de forma atómica e instantánea (0 ms) el tema al DOM.
 * @param theme Tema a aplicar ('dark' | 'light')
 * @param persist Si debe guardarse en localStorage (por defecto true)
 */
export function applyTheme(theme: ThemeMode, persist: boolean = true): void {
  if (typeof document === 'undefined') {
    return;
  }

  const previousTheme = getCurrentTheme();

  // 1. Aplicar data-theme, color-scheme en elemento raíz y meta color-scheme sincronizado
  document.documentElement.setAttribute(THEME_ATTRIBUTE, theme);
  try {
    document.documentElement.style.colorScheme = theme;
    const metaColor = typeof document.querySelector === 'function'
      ? document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')
      : null;
    if (metaColor) {
      metaColor.content = theme;
    }
  } catch (_e) {
    // Ignorar si el navegador no permite asignación directa
  }

  // 2. Persistir en localStorage si se solicita
  if (persist) {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(THEME_STORAGE_KEY, theme);
      }
    } catch (_e) {
      // Degradación silenciosa en entornos con almacenamiento bloqueado
    }
  }

  // 3. Actualizar accesibilidad en todos los botones conmutadores presentes en el DOM
  const toggleButtons = document.querySelectorAll<HTMLButtonElement>('.theme-toggle-btn');
  const actionLabel = theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';

  toggleButtons.forEach((btn) => {
    btn.setAttribute('aria-label', actionLabel);
    btn.setAttribute('title', actionLabel);
  });

  // 4. Notificar cambio de tema
  if (typeof window !== 'undefined') {
    try {
      const detail: ThemeChangeEventDetail = {
        theme,
        previousTheme,
        source: persist ? 'toggle' : 'storage-sync'
      };
      window.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT, { detail }));
    } catch (_e) {
      // Ignorar si CustomEvent no es soportado
    }
  }
}

/**
 * Conmuta entre 'dark' y 'light' de forma inmediata y persistente.
 * Retorna el nuevo tema activo.
 */
export function toggleTheme(): ThemeMode {
  const current = getCurrentTheme();
  const next: ThemeMode = current === 'dark' ? 'light' : 'dark';
  applyTheme(next, true);
  return next;
}

/**
 * Inicializa la sincronización reactiva multi-pestaña mediante el evento 'storage'.
 * Retorna una función de limpieza para desuscribirse.
 */
export function initThemeSync(): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const handleStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY && event.newValue) {
      if (event.newValue === 'dark' || event.newValue === 'light') {
        applyTheme(event.newValue as ThemeMode, false);
      }
    }
  };

  window.addEventListener('storage', handleStorage);

  return () => {
    window.removeEventListener('storage', handleStorage);
  };
}
