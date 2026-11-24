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
  ConfirmOut,
  UnsubscribeOut,
  PublicStorefrontContent,
} from '../types/storefront';
import type {
  StorefrontPageKey,
  PublicStorefrontPageOut,
  PublicStorefrontPagesOut,
} from '../types/pages';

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
    return this.request<CollectionOut[]>('/collections');
  }

  /**
   * Obtiene las prendas de una colección activa.
   */
  public async getCollectionProducts(slug: string): Promise<ProductCardOut[]> {
    return this.request<ProductCardOut[]>(`/collections/${encodeURIComponent(slug)}/products`);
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
    return this.request<ProductCardOut[]>(`/products${qs ? `?${qs}` : ''}`);
  }

  /**
   * Obtiene la ficha técnica completa de una prenda.
   */
  public async getProductBySlug(slug: string): Promise<ProductDetailOut> {
    return this.request<ProductDetailOut>(`/products/${encodeURIComponent(slug)}`);
  }

  /**
   * Registra un interesado con consentimiento de Ley 1581 y campo honeypot.
   */
  public async registerLead(data: LeadIn): Promise<LeadAccepted> {
    return this.request<LeadAccepted>('/leads', {
      method: 'POST',
      body: JSON.stringify(data),
    });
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
}

export const publicApi = new PublicApiClient();
