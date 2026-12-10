/**
 * Cliente HTTP tipado para la API pública de ZAVEN (/v1).
 * Consume vistas seguras v_public_* bajo rol zaven_web y endpoints de captación de leads.
 */

import type {
  CollectionOut,
  ProductCardOut,
  ProductDetailOut,
  ProductFilters,
  LeadIn,
  LeadAccepted,
  LeadErrorCategory,
  ConfirmOut,
  UnsubscribeOut,
  PublicStorefrontContent,
} from '../types/storefront';
import type {
  StorefrontPageKey,
  PublicStorefrontPageOut,
  PublicStorefrontPagesOut,
} from '../types/pages';
import type {
  CartLineIn,
  CartValidateOut,
  WhatsAppCheckoutIn,
  WhatsAppCheckoutOut,
} from '../types/orders';

export const LEAD_REQUEST_TIMEOUT_MS = 10_000;

function defaultLeadErrorMessage(category: LeadErrorCategory): string {
  if (category === 'RATE_LIMITED') {
    return 'Demasiados intentos seguidos. Intenta nuevamente en unos segundos.';
  }
  return 'No podemos procesar tu solicitud en este momento. Intenta nuevamente en 5 minutos.';
}

export class PublicLeadApiError extends Error {
  public readonly status: number;
  public readonly category: LeadErrorCategory;
  public readonly retryAfterSeconds?: number;

  constructor(params: {
    status: number;
    category: LeadErrorCategory;
    message?: string;
    retryAfterSeconds?: number;
  }) {
    super(params.message ?? defaultLeadErrorMessage(params.category));
    this.name = 'PublicLeadApiError';
    this.status = params.status;
    this.category = params.category;
    this.retryAfterSeconds = params.retryAfterSeconds;
  }
}

/**
 * Mapea un código HTTP y cuerpo de respuesta a la taxonomía cerrada de captación de leads.
 * Cualquier categoría desconocida, ausente o fallo inesperado cae en `TEMPORARY_UNAVAILABLE` (FR-006).
 */
export function mapLeadErrorCategory(status: number, body: unknown): LeadErrorCategory {
  const rec =
    typeof body === 'object' && body !== null && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  const nestedErr =
    rec && typeof rec.error === 'object' && rec.error !== null && !Array.isArray(rec.error)
      ? (rec.error as Record<string, unknown>)
      : null;

  const topError = rec && typeof rec.error === 'string' ? rec.error : '';
  const topCode = rec && typeof rec.code === 'string' ? rec.code : '';
  const nestedCode = nestedErr && typeof nestedErr.code === 'string' ? nestedErr.code : '';

  if (
    status === 429 ||
    topError === 'rate_limited' ||
    topCode === 'RATE_LIMITED' ||
    nestedCode === 'RATE_LIMITED'
  ) {
    return 'RATE_LIMITED';
  }

  if (status === 422 || status === 404 || nestedCode === 'VALIDATION_ERROR') {
    return 'VALIDATION_ERROR';
  }

  return 'TEMPORARY_UNAVAILABLE';
}

export class PublicCheckoutApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly cartState?: CartValidateOut;
  public readonly retryAfterSeconds?: number;

  constructor(params: {
    status: number;
    code: string;
    message: string;
    cartState?: CartValidateOut;
    retryAfterSeconds?: number;
  }) {
    super(params.message);
    this.name = 'PublicCheckoutApiError';
    this.status = params.status;
    this.code = params.code;
    this.cartState = params.cartState;
    this.retryAfterSeconds = params.retryAfterSeconds;
  }
}

function getApiBaseUrl(): string {
  // En compilación de Astro (Node/SSG/Vite) o variables de entorno
  const envUrl = (typeof import.meta !== 'undefined' && (import.meta as any).env?.PUBLIC_API_URL) ||
                 (typeof globalThis !== 'undefined' && (globalThis as any).process?.env?.PUBLIC_API_URL);
  if (envUrl) {
    return `${envUrl.replace(/\/$/, '')}/v1`;
  }
  // En cliente navegador
  if (typeof window !== 'undefined') {
    const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    return isLocal ? 'http://localhost:8000/v1' : '/v1';
  }
  return 'http://localhost:8000/v1';
}

class PublicApiClient {
  private baseUrl: string;

  constructor(baseUrl?: string) {
    this.baseUrl = baseUrl || getApiBaseUrl();
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    const headers: Record<string, string> = {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };

    const response = await fetch(url, {
      ...options,
      headers,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      const errorMsg = errorData?.message || errorData?.detail || `Error HTTP ${response.status}`;
      throw new Error(errorMsg);
    }

    return response.json();
  }

  /**
   * Obtiene la lista de colecciones publicadas (en vivo y próximas).
   */
  public async getCollections(): Promise<CollectionOut[]> {
    const requestInit: RequestInit = typeof window !== 'undefined' ? { cache: 'no-store' } : {};
    return this.request<CollectionOut[]>('/collections', requestInit);
  }

  /**
   * Obtiene las prendas de una colección activa.
   */
  public async getCollectionProducts(slug: string): Promise<ProductCardOut[]> {
    const requestInit: RequestInit = typeof window !== 'undefined' ? { cache: 'no-store' } : {};
    return this.request<ProductCardOut[]>(`/collections/${encodeURIComponent(slug)}/products`, requestInit);
  }

  /**
   * Explora prendas de catálogo con filtros opcionales.
   */
  public async getProducts(filters: ProductFilters = {}): Promise<ProductCardOut[]> {
    const params = new URLSearchParams();
    if (filters.q) params.set('q', filters.q);
    if (filters.collection) params.set('collection', filters.collection);
    if (filters.size) params.set('size', filters.size);
    if (filters.fit) params.set('fit', filters.fit);
    if (filters.min_price != null) params.set('min_price', String(filters.min_price));
    if (filters.max_price != null) params.set('max_price', String(filters.max_price));
    if (filters.only_available) params.set('only_available', 'true');

    const qs = params.toString();
    const requestInit: RequestInit = typeof window !== 'undefined' ? { cache: 'no-store' } : {};
    return this.request<ProductCardOut[]>(`/products${qs ? `?${qs}` : ''}`, requestInit);
  }

  /**
   * Obtiene la ficha técnica completa de una prenda.
   */
  public async getProductBySlug(slug: string): Promise<ProductDetailOut> {
    const requestInit: RequestInit = typeof window !== 'undefined' ? { cache: 'no-store' } : {};
    return this.request<ProductDetailOut>(`/products/${encodeURIComponent(slug)}`, requestInit);
  }

  /**
   * Registra un interesado con consentimiento de Ley 1581, campo honeypot,
   * timeout determinista de 10 s y taxonomía cerrada de errores (FR-005, FR-006, FR-015).
   */
  public async registerLead(
    data: LeadIn,
    options?: { timeoutMs?: number }
  ): Promise<LeadAccepted> {
    const url = `${this.baseUrl}/leads`;
    const timeoutMs = options?.timeoutMs ?? LEAD_REQUEST_TIMEOUT_MS;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        method: 'POST',
        cache: 'no-store',
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      const parsed = await response.json().catch(() => null);

      if (!response.ok) {
        const category = mapLeadErrorCategory(response.status, parsed);
        let retryAfterSeconds: number | undefined;
        if (category === 'RATE_LIMITED') {
          const parsedRec =
            typeof parsed === 'object' && parsed !== null
              ? (parsed as Record<string, unknown>)
              : null;
          const retryHeader = response.headers.get('Retry-After');
          if (parsedRec && typeof parsedRec.retry_after === 'number') {
            retryAfterSeconds = parsedRec.retry_after;
          } else if (retryHeader) {
            const num = Number.parseInt(retryHeader, 10);
            if (Number.isFinite(num) && num > 0) {
              retryAfterSeconds = num;
            }
          }
        }
        throw new PublicLeadApiError({
          status: response.status,
          category,
          retryAfterSeconds,
        });
      }

      if (
        typeof parsed !== 'object' ||
        parsed === null ||
        Array.isArray(parsed) ||
        (parsed as Record<string, unknown>).status !== 'received'
      ) {
        throw new PublicLeadApiError({
          status: response.status,
          category: 'TEMPORARY_UNAVAILABLE',
        });
      }

      const okBody = parsed as Record<string, unknown>;
      return {
        status: 'received',
        message: typeof okBody.message === 'string' ? okBody.message : '',
      };
    } catch (err: unknown) {
      if (err instanceof PublicLeadApiError) {
        throw err;
      }
      throw new PublicLeadApiError({
        status: 0,
        category: 'TEMPORARY_UNAVAILABLE',
      });
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * Confirma una suscripción mediante el token de 48 horas transmitido por correo.
   */
  public async confirmLead(token: string): Promise<ConfirmOut> {
    return this.request<ConfirmOut>('/leads/confirm', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
  }

  /**
   * Da de baja una suscripción.
   */
  public async unsubscribeLead(token: string): Promise<UnsubscribeOut> {
    return this.request<UnsubscribeOut>('/leads/unsubscribe', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
  }

  /**
   * Obtiene el contenido dinámico publicado del Storefront (/v1/storefront).
   */
  public async getStorefrontContent(): Promise<PublicStorefrontContent> {
    return this.request<PublicStorefrontContent>('/storefront');
  }

  /**
   * Obtiene el contenido publicado de las 5 páginas administrables y el WhatsApp oficial (/v1/pages).
   */
  public async getPublicPages(): Promise<PublicStorefrontPagesOut> {
    return this.request<PublicStorefrontPagesOut>('/pages');
  }

  /**
   * Obtiene el contenido publicado de una página específica y el WhatsApp oficial (/v1/pages/{page_key}).
   */
  public async getPublicPage<K extends StorefrontPageKey>(
    pageKey: K
  ): Promise<PublicStorefrontPageOut<K>> {
    return this.request<PublicStorefrontPageOut<K>>(`/pages/${encodeURIComponent(pageKey)}`);
  }

  /**
   * Valida disponibilidad booleana y precios oficiales vigentes del carrito sin crear orden (/v1/cart/validate).
   */
  public async validateCart(items: readonly CartLineIn[]): Promise<CartValidateOut> {
    return this.request<CartValidateOut>('/cart/validate', {
      method: 'POST',
      cache: 'no-store',
      body: JSON.stringify({ items }),
    });
  }

  /**
   * Registra un pedido pendiente con precios autoritativos de servidor y retorna el enlace oficial de WhatsApp (/v1/checkout/whatsapp).
   */
  public async createWhatsAppCheckout(payload: WhatsAppCheckoutIn): Promise<WhatsAppCheckoutOut> {
    const url = `${this.baseUrl}/checkout/whatsapp`;
    const response = await fetch(url, {
      method: 'POST',
      cache: 'no-store',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      if (response.status === 429 || data?.error === 'rate_limited') {
        const retryHeader = response.headers.get('Retry-After');
        const retryAfter =
          typeof data?.retry_after === 'number'
            ? data.retry_after
            : retryHeader
              ? Number.parseInt(retryHeader, 10) || 60
              : 60;
        throw new PublicCheckoutApiError({
          status: 429,
          code: 'rate_limited',
          message: 'Demasiados intentos seguidos. Intenta nuevamente en unos segundos.',
          retryAfterSeconds: retryAfter,
        });
      }

      const errObj = typeof data?.error === 'object' && data.error !== null ? data.error : null;
      throw new PublicCheckoutApiError({
        status: response.status,
        code: errObj?.code || 'checkout_error',
        message: errObj?.message || data?.message || `Error HTTP ${response.status}`,
        cartState: errObj?.cart_state,
      });
    }

    return response.json();
  }
}

export const publicApi = new PublicApiClient();
