/**
 * Contratos de interfaz para utilidades transversales compartidas en frontend/src/lib/
 */

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastOptions {
  durationMs?: number;
  dismissible?: boolean;
}

export interface IToastService {
  /**
   * Muestra una notificación emergente accesible en el contenedor central.
   */
  showToast(message: string, type: ToastType, options?: ToastOptions): void;

  /**
   * Limpia todas las alertas activas en el DOM y cancela temporizadores pendientes.
   */
  clearAllToasts(): void;
}

export interface IHtmlSanitizer {
  /**
   * Sanitiza de manera determinista caracteres HTML sensibles (&, <, >, ", ').
   * Maneja valores nulos, indefinidos, números y cadenas arbitrarias.
   */
  escapeHtml(input: unknown): string;
}

export interface IFormatters {
  formatDate(dateStr: string | null | undefined): string;
  formatCurrency(amount: number | string | null | undefined): string;
  formatVal(value: unknown): string;
}

export interface ViewLifecycleConfig {
  pageId: string;
  tableSelector?: string;
  searchInputSelector?: string;
  onReady: () => Promise<void> | void;
  cleanup?: () => void;
}

export interface IViewLifecycleManager {
  /**
   * Registra y orquesta el ciclo de vida de una vista administrativa.
   */
  initViewLifecycle(config: ViewLifecycleConfig): void;
}
