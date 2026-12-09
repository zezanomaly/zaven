import type {
  Collection,
  Product,
  ProductVariant,
  SizeChart,
  ProductMediaDetail,
  CollectionCreateInput,
  MediaUploadOut,
  Color,
  ColorCreateInput,
  ColorPatchInput,
  SizeChartCreateInput,
  MeasurementInput,
  ReferenceData,
  ReferenceCatalogSlug,
  ReferenceItem,
  ReferenceItemCreateInput,
  ReferenceItemPatchInput,
} from '../types/catalog';
import type { InventoryLevel, InventoryMovement, MovementCreateInput } from '../types/inventory';
import type { LaunchListRow, LeadStatusFilter, AnonymizeResponse } from '../types/leads';
import type { ChangeLogEntry, ApiResponseError } from '../types/api';
import type {
  StorefrontSectionKey,
  StorefrontSettingsResponse,
  StorefrontSectionSettings,
  StorefrontPreflightAuditResponse,
} from '../types/storefront';
import type {
  StorefrontPageKey,
  StorefrontPageOut,
  StorefrontPagesResponse,
  StorefrontPagesPreflightAuditOut,
  StorefrontPagePayloadMap,
} from '../types/pages';
import type {
  AdminOrderDetailOut,
  AdminOrderPageOut,
  OrderConfirmIn,
  OrderNotesPatchIn,
  OrderRedactNotesOut,
  OrderStatus,
  OrderTransitionIn,
} from '../types/orders';
import { SessionManager } from './session';
import { DemoStorage } from './demo-storage';

const API_BASE_URL = typeof window !== 'undefined' && window.location.hostname === 'localhost'
  ? 'http://localhost:8000/admin/v1'
  : '/admin/v1';

const DEFAULT_REQUEST_TIMEOUT_MS = 10_000;

class ApiClient {
  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const isDemo = SessionManager.isDemoActive();
    if (isDemo) {
      throw new Error(`Endpoint ${endpoint} no debe ser llamado vía red en modo demo`);
    }

    const token = SessionManager.getToken();
    const headers: Record<string, string> = {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    };

    const controller = new AbortController();
    let timedOut = false;
    const timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, DEFAULT_REQUEST_TIMEOUT_MS);

    const externalSignal = options.signal;
    const onExternalAbort = () => controller.abort();
    if (externalSignal) {
      if (externalSignal.aborted) {
        controller.abort();
      } else {
        externalSignal.addEventListener('abort', onExternalAbort, { once: true });
      }
    }

    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        signal: controller.signal,
        credentials: 'include',
        headers: {
          ...headers,
          ...(options.headers as Record<string, string>)
        }
      });

      if (response.status === 401) {
        // Disparar evento para modal in-situ de reautenticación antes de purgar si hay formulario activo
        window.dispatchEvent(new CustomEvent('zaven:auth-expired'));
        SessionManager.clearSession();
        if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/admin/login')) {
          const currentPath = encodeURIComponent(window.location.pathname + window.location.search);
          window.location.href = `/admin/login?expired=1&next=${currentPath}`;
        }
        throw {
          error: {
            code: 'SESSION_INVALID',
            message: 'Tu sesión administrativa ha expirado o no es válida. Vuelve a iniciar sesión para guardar los cambios.'
          },
          request_id: 'local_401'
        } as ApiResponseError;
      }

      const data = await response.json().catch(() => null);

      if (response.status === 403) {
        throw {
          error: {
            code: data?.error?.code || 'forbidden_role',
            message: data?.error?.message || 'No tienes permisos vigentes para guardar cambios en esta pieza. Vuelve a autenticarte o contacta a un administrador.'
          },
          request_id: data?.request_id || 'http_403'
        } as ApiResponseError;
      }

      if (!response.ok) {
        const errorPayload: ApiResponseError = data?.error ? data : {
          error: {
            code: `http_${response.status}`,
            message: data?.detail || 'Error en la comunicación con el servidor.'
          },
          request_id: 'http_err'
        };
        throw errorPayload;
      }

      return data as T;
    } catch (err: unknown) {
      const apiErr = err as ApiResponseError;
      if (apiErr?.error?.code) {
        throw apiErr;
      }
      if (timedOut || ((err as { name?: string })?.name === 'AbortError' && !externalSignal?.aborted)) {
        throw {
          error: {
            code: 'timeout_error',
            message: 'El servidor tardó demasiado en responder. Tus selecciones se conservan en pantalla; intenta guardar nuevamente.'
          },
          request_id: 'timeout_err'
        } as ApiResponseError;
      }
      throw {
        error: {
          code: 'network_error',
          message: 'Error de red o conexión con el backend.'
        },
        request_id: 'net_err'
      } as ApiResponseError;
    } finally {
      clearTimeout(timeoutId);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    }
  }

  // --- Referencias ---
  public async getReference(): Promise<ReferenceData> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.getReference();
    }
    return this.request<ReferenceData>('/reference');
  }

  // --- Colecciones ---
  public async getCollections(): Promise<Collection[]> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.getCollections();
    }
    const cols = await this.request<any[]>('/collections');
    return cols.map(c => ({
      ...c,
      title: c.title || c.name,
      name: c.name || c.title,
    }));
  }

  public async getCollection(slug: string): Promise<Collection> {
    if (SessionManager.isDemoActive()) {
      const col = DemoStorage.getCollection(slug);
      if (!col) throw { error: { code: 'not_found', message: 'Colección no encontrada' }, request_id: 'demo' };
      return col;
    }
    const c = await this.request<any>(`/collections/${slug}`);
    return {
      ...c,
      title: c.title || c.name,
      name: c.name || c.title,
    };
  }

  public async createCollection(input: CollectionCreateInput): Promise<Collection> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.createCollection(input);
    }
    const payload: Record<string, unknown> = {
      slug: input.slug,
      name: (input as { name?: string }).name || input.title,
      status: input.status,
    };
    if (input.description !== undefined) payload.description = input.description;
    if (input.launch_at !== undefined) payload.launch_at = input.launch_at;
    if (input.cover_media_id !== undefined) payload.cover_media_id = input.cover_media_id;
    if (input.cover_mobile_media_id !== undefined) payload.cover_mobile_media_id = input.cover_mobile_media_id;

    const c = await this.request<any>('/collections', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return {
      ...c,
      title: c.title || c.name,
      name: c.name || c.title,
    };
  }

  public async updateCollection(idOrSlug: string | number, updates: Partial<Collection>): Promise<Collection> {
    const slug = typeof idOrSlug === 'number'
      ? (await this.getCollections()).find(c => c.id === idOrSlug)?.slug || String(idOrSlug)
      : idOrSlug;

    if (SessionManager.isDemoActive()) {
      return DemoStorage.updateCollection(slug, updates);
    }
    const payload: Record<string, unknown> = {};
    if (updates.slug !== undefined) payload.slug = updates.slug;
    const resolvedName = (updates as { name?: string }).name ?? updates.title;
    if (resolvedName !== undefined) payload.name = resolvedName;
    if (updates.description !== undefined) payload.description = updates.description;
    if (updates.status !== undefined) payload.status = updates.status;
    if (updates.launch_at !== undefined) payload.launch_at = updates.launch_at;
    if (updates.cover_media_id !== undefined) payload.cover_media_id = updates.cover_media_id;
    if (updates.cover_mobile_media_id !== undefined) payload.cover_mobile_media_id = updates.cover_mobile_media_id;

    const c = await this.request<any>(`/collections/${slug}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
    return {
      ...c,
      title: c.title || c.name,
      name: c.name || c.title,
    };
  }

  // --- Productos ---
  public async getProducts(filters?: { collectionSlug?: string; status?: string; query?: string }): Promise<Product[]> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.getProducts(filters);
    }
    const params = new URLSearchParams();
    if (filters?.collectionSlug) params.set('collection', filters.collectionSlug);
    if (filters?.status) params.set('status', filters.status);
    if (filters?.query) params.set('q', filters.query);
    const prods = await this.request<any[]>(`/products?${params.toString()}`);
    return prods.map(p => ({
      ...p,
      title: p.title || p.name,
      name: p.name || p.title,
    }));
  }

  public async getProduct(code: string): Promise<Product> {
    if (SessionManager.isDemoActive()) {
      const p = DemoStorage.getProduct(code);
      if (!p) throw { error: { code: 'not_found', message: 'Pieza no encontrada' }, request_id: 'demo' };
      return p;
    }
    const p = await this.request<any>(`/products/${code}`);
    return {
      ...p,
      title: p.title || p.name,
      name: p.name || p.title,
    };
  }

  public async getProductByCode(code: string): Promise<Product> {
    return this.getProduct(code);
  }

  public async createProduct(input: Partial<Product> & { name?: string; collection_slug?: string }): Promise<Product> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.createProduct(input);
    }
    const slug = input.slug || (input.title || input.name || input.code || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80);

    const payload: Record<string, unknown> = {
      code: input.code,
      name: input.name || input.title,
      slug,
      collection_slug: input.collection_slug,
    };
    if (input.collection_id !== undefined && input.collection_id !== null && Number(input.collection_id) > 0) {
      payload.collection_id = Number(input.collection_id);
    }
    if (input.category_id !== undefined && input.category_id !== null && Number(input.category_id) > 0) {
      payload.category_id = Number(input.category_id);
    }
    if (input.price_cop !== undefined && input.price_cop !== null) payload.price_cop = input.price_cop;
    if (input.description) payload.description = input.description;
    if ((input as any).concept_summary) payload.concept_summary = (input as any).concept_summary;

    return this.request<Product>('/products', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  public async updateProduct(idOrCode: string | number, updates: Partial<Product> | Record<string, unknown>): Promise<Product> {
    const code = typeof idOrCode === 'number'
      ? (await this.getProducts()).find(p => p.id === idOrCode)?.code || String(idOrCode)
      : idOrCode.trim().toUpperCase();

    if (SessionManager.isDemoActive()) {
      return DemoStorage.updateProduct(code, updates as Partial<Product>);
    }
    return this.request<Product>(`/products/${code}`, {
      method: 'PATCH',
      body: JSON.stringify(updates)
    });
  }

  public async publishProduct(code: string): Promise<Product> {
    const normalizedCode = code.trim().toUpperCase();
    if (SessionManager.isDemoActive()) {
      return DemoStorage.publishProduct(normalizedCode);
    }
    return this.request<Product>(`/products/${normalizedCode}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'published' })
    });
  }

  // --- Variantes ---
  public async getVariants(productCodeOrId?: string | number): Promise<ProductVariant[]> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.getVariants(productCodeOrId);
    }
    if (!productCodeOrId) return [];
    const code = String(productCodeOrId).trim().toUpperCase();
    return this.request<ProductVariant[]>(`/products/${code}/variants`);
  }

  public async addVariant(productCodeOrId: string | number, colorCode: string, sizeCode: string, isActive = true): Promise<ProductVariant> {
    const code = String(productCodeOrId).trim().toUpperCase();
    const cleanColor = colorCode.trim().toUpperCase();
    const cleanSize = sizeCode.trim().toUpperCase();
    if (SessionManager.isDemoActive()) {
      return DemoStorage.addVariant(code, cleanColor, cleanSize, isActive);
    }
    // Nota: VariantCreate(In) tiene extra="forbid" y sólo acepta color_code y size_code.
    return this.request<ProductVariant>(`/products/${code}/variants`, {
      method: 'POST',
      body: JSON.stringify({ color_code: cleanColor, size_code: cleanSize })
    });
  }

  public async createVariant(productCodeOrId: string | number, data: { color_code: string; color_name?: string; size_code: string; low_stock_threshold?: number }): Promise<ProductVariant> {
    return this.addVariant(productCodeOrId, data.color_code, data.size_code, true);
  }

  public async patchVariant(sku: string, updates: { is_active?: boolean; low_stock_threshold?: number }): Promise<ProductVariant> {
    const normalizedSku = sku.trim().toUpperCase();
    if (SessionManager.isDemoActive()) {
      return DemoStorage.patchVariant(normalizedSku, updates);
    }
    if (updates.low_stock_threshold !== undefined) {
      await this.request(`/inventory/${normalizedSku}/threshold`, {
        method: 'PATCH',
        body: JSON.stringify({ low_stock_threshold: updates.low_stock_threshold })
      });
    }
    if (updates.is_active !== undefined) {
      return this.request<ProductVariant>(`/variants/${normalizedSku}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: updates.is_active })
      });
    }
    return this.request<ProductVariant>(`/variants/${normalizedSku}`);
  }

  // --- Multimedia ---
  public async getProductMedia(productCodeOrId: string | number): Promise<ProductMediaDetail[]> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.getProductMedia(productCodeOrId);
    }
    return this.request<ProductMediaDetail[]>(`/products/${productCodeOrId}/media`);
  }

  public async uploadMedia(file: File, altText?: string, isDecorative?: boolean): Promise<MediaUploadOut> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.uploadMedia(file, altText, isDecorative);
    }

    const token = SessionManager.getToken();
    const headers: Record<string, string> = {
      'Accept': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    };

    const formData = new FormData();
    formData.append('file', file);
    if (altText !== undefined && altText !== null) {
      formData.append('alt_text', altText);
    }
    formData.append('is_decorative', String(Boolean(isDecorative)));

    try {
      const response = await fetch(`${API_BASE_URL}/media/upload`, {
        method: 'POST',
        credentials: 'include',
        headers,
        body: formData,
      });

      if (response.status === 401) {
        window.dispatchEvent(new CustomEvent('zaven:auth-expired'));
        SessionManager.clearSession();
        if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/admin/login')) {
          const currentPath = encodeURIComponent(window.location.pathname + window.location.search);
          window.location.href = `/admin/login?expired=1&next=${currentPath}`;
        }
        throw {
          error: {
            code: 'SESSION_INVALID',
            message: 'Tu sesión ha caducado por inactividad o revocación en servidor.'
          },
          request_id: 'local_401'
        } as ApiResponseError;
      }

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        const errorPayload: ApiResponseError = data?.error ? data : {
          error: {
            code: `http_${response.status}`,
            message: data?.detail || 'Error en la subida de imagen.'
          },
          request_id: 'http_err'
        };
        throw errorPayload;
      }

      return data as MediaUploadOut;
    } catch (err: any) {
      if (err?.error?.code) throw err;
      throw {
        error: {
          code: 'network_error',
          message: 'Error de red al intentar subir la imagen.'
        },
        request_id: 'net_err'
      } as ApiResponseError;
    }
  }

  public async addMedia(
    productCodeOrId: string | number,
    input: { color_code?: string | null; media_asset_id?: number; role?: string; position?: number; public_url?: string; alt_text?: string }
  ): Promise<ProductMediaDetail> {
    const code = String(productCodeOrId).trim().toUpperCase();
    if (SessionManager.isDemoActive()) {
      return DemoStorage.addMedia(productCodeOrId, {
        color_code: input.color_code || '',
        public_url: input.public_url || '',
        alt_text: input.alt_text || '',
        media_asset_id: input.media_asset_id,
        role: input.role,
      });
    }
    const cleanPayload: Record<string, unknown> = {
      media_asset_id: input.media_asset_id
    };
    if (input.color_code) cleanPayload.color_code = input.color_code.trim().toUpperCase();
    if (input.role) cleanPayload.role = input.role;
    if (input.position !== undefined) cleanPayload.position = input.position;

    return this.request<ProductMediaDetail>(`/products/${code}/media`, {
      method: 'POST',
      body: JSON.stringify(cleanPayload)
    });
  }

  public async deleteMediaAsset(mediaAssetId: number): Promise<void> {
    if (SessionManager.isDemoActive()) {
      return;
    }
    await this.request<void>(`/media-assets/${mediaAssetId}`, {
      method: 'DELETE'
    });
  }

  public async setCoverImage(productCodeOrId: string | number, mediaId: number, colorCode: string): Promise<void> {
    const code = String(productCodeOrId).trim().toUpperCase();
    if (SessionManager.isDemoActive()) {
      DemoStorage.setCoverImage(productCodeOrId, mediaId, colorCode);
      return;
    }
    await this.request<void>(`/products/${code}/media/${mediaId}/cover`, {
      method: 'PUT',
      body: JSON.stringify({ color_code: colorCode.trim().toUpperCase() })
    });
  }

  public async deleteMedia(productCodeOrId: string | number, mediaId: number): Promise<void> {
    const code = String(productCodeOrId).trim().toUpperCase();
    if (SessionManager.isDemoActive()) {
      DemoStorage.deleteMedia(productCodeOrId, mediaId);
      return;
    }
    await this.request<void>(`/products/${code}/media/${mediaId}`, {
      method: 'DELETE'
    });
  }

  public async deleteProductMedia(productCodeOrId: string | number, mediaId: number): Promise<void> {
    return this.deleteMedia(productCodeOrId, mediaId);
  }

  // --- Guías de Tallas ---
  public async getSizeCharts(): Promise<SizeChart[]> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.getSizeCharts();
    }
    const charts = await this.request<SizeChart[]>('/size-charts');
    return charts.map(ch => ({
      ...ch,
      code: ch.code || String(ch.id),
      measurements: (ch.measurements || []).map(m => ({
        ...m,
        chest_cm: m.chest_cm ?? m.width_cm,
      }))
    }));
  }

  public async getSizeChart(chartId: number): Promise<SizeChart> {
    if (SessionManager.isDemoActive()) {
      const sc = DemoStorage.getSizeChart(chartId);
      if (!sc) throw { error: { code: 'not_found', message: 'Guía no encontrada' }, request_id: 'demo' };
      return sc;
    }
    const chart = await this.request<SizeChart>(`/size-charts/${chartId}`);
    return {
      ...chart,
      code: chart.code || String(chart.id),
      measurements: (chart.measurements || []).map(m => ({
        ...m,
        chest_cm: m.chest_cm ?? m.width_cm,
      }))
    };
  }

  public async createSizeChart(input: SizeChartCreateInput): Promise<SizeChart> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.createSizeChart(input);
    }
    const chart = await this.request<SizeChart>('/size-charts', {
      method: 'POST',
      body: JSON.stringify(input)
    });
    return {
      ...chart,
      code: chart.code || String(chart.id),
      measurements: (chart.measurements || []).map(m => ({
        ...m,
        chest_cm: m.chest_cm ?? m.width_cm,
      }))
    };
  }

  public async updateSizeChartMeasurements(chartId: number, measurements: MeasurementInput[]): Promise<SizeChart> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.updateSizeChartMeasurements(chartId, measurements);
    }
    const chart = await this.request<SizeChart>(`/size-charts/${chartId}/measurements`, {
      method: 'PUT',
      body: JSON.stringify({ measurements })
    });
    return {
      ...chart,
      code: chart.code || String(chart.id),
      measurements: (chart.measurements || []).map(m => ({
        ...m,
        chest_cm: m.chest_cm ?? m.width_cm,
      }))
    };
  }

  // --- Inventario ---
  private normalizeInventoryLevel(raw: any): InventoryLevel {
    const onHand = Number(raw?.on_hand ?? 0);
    const threshold = Number(raw?.low_stock_threshold ?? 0);
    return {
      ...raw,
      variant_id: raw?.variant_id !== undefined && raw?.variant_id !== null
        ? Number(raw.variant_id)
        : (raw?.id !== undefined ? Number(raw.id) : 0),
      sku: String(raw?.sku || ''),
      on_hand: onHand,
      low_stock_threshold: threshold,
      is_low_stock: typeof raw?.is_low_stock === 'boolean'
        ? raw.is_low_stock
        : (raw?.availability_status ? raw.availability_status !== 'available' : onHand <= threshold),
      product_title: raw?.product_title || raw?.product_name || 'Prenda',
      product_name: raw?.product_name || raw?.product_title || 'Prenda',
      product_code: raw?.product_code || undefined,
      color_code: raw?.color_code || '',
      size_code: raw?.size_code || '',
    };
  }

  public async getInventoryLevels(): Promise<InventoryLevel[]> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.getInventoryLevels().map(l => this.normalizeInventoryLevel(l));
    }
    const rows = await this.request<any[]>('/inventory');
    return rows.map(r => this.normalizeInventoryLevel(r));
  }

  public async getLowStockVariants(): Promise<InventoryLevel[]> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.getInventoryLevels()
        .map(l => this.normalizeInventoryLevel(l))
        .filter(l => l.is_low_stock);
    }
    const rows = await this.request<any[]>('/inventory/low-stock');
    return rows.map(r => this.normalizeInventoryLevel(r));
  }

  public async getLowStock(): Promise<InventoryLevel[]> {
    return this.getLowStockVariants();
  }

  public async getMovements(sku?: string): Promise<InventoryMovement[]> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.getMovements(sku);
    }
    return this.request<InventoryMovement[]>(`/inventory/movements?sku=${sku || ''}`);
  }

  public async addMovement(input: MovementCreateInput): Promise<{ movement: InventoryMovement; new_on_hand: number }> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.addMovement(input);
    }
    const res = await this.request<any>('/inventory/movements', {
      method: 'POST',
      body: JSON.stringify(input)
    });
    if (res && typeof res.on_hand_after === 'number' && !res.movement) {
      return {
        movement: {
          id: res.id,
          variant_id: res.variant_id ?? input.variant_id,
          sku: res.sku,
          quantity_delta: res.quantity_delta,
          reason: res.reason,
          notes: res.note ?? res.notes ?? null,
          reference: res.reference ?? null,
          created_by: res.created_by,
          created_at: res.created_at,
        },
        new_on_hand: res.on_hand_after,
      };
    }
    return res as { movement: InventoryMovement; new_on_hand: number };
  }

  public async createMovement(input: MovementCreateInput): Promise<{ movement: InventoryMovement; new_on_hand: number }> {
    return this.addMovement(input);
  }

  // --- Interesados ---
  public async getLaunchList(
    collectionSlug: string,
    status: LeadStatusFilter = 'active'
  ): Promise<LaunchListRow[]> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.getLaunchList(collectionSlug, status);
    }
    if (collectionSlug === '__brand_news__') {
      return this.request<LaunchListRow[]>(`/leads/brand-news?status=${encodeURIComponent(status)}`);
    }
    const qs = status !== 'active' ? `?status=${encodeURIComponent(status)}` : '';
    return this.request<LaunchListRow[]>(
      `/collections/${encodeURIComponent(collectionSlug)}/launch-list${qs}`
    );
  }

  public async anonymizeLead(publicId: string): Promise<AnonymizeResponse> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.anonymizeLead(publicId);
    }
    return this.request<AnonymizeResponse>(`/leads/${publicId}/anonymize`, {
      method: 'POST'
    });
  }

  // --- Auditoría ---
  public async getAuditLog(filters?: { table?: string; action?: string; actor?: string; limit?: number; offset?: number }): Promise<ChangeLogEntry[]> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.getAuditLog(filters);
    }
    const params = new URLSearchParams();
    if (filters?.table) params.set('table', filters.table);
    if (filters?.action) params.set('action', filters.action);
    if (filters?.actor) params.set('actor', filters.actor);
    if (filters?.limit) params.set('limit', String(filters.limit));
    if (filters?.offset) params.set('offset', String(filters.offset));
    return this.request<ChangeLogEntry[]>(`/audit/events?${params.toString()}`);
  }

  // --- Colores ---
  public async getColors(options?: { is_active?: boolean }): Promise<Color[]> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.getColors(options);
    }
    const params = new URLSearchParams();
    if (options?.is_active !== undefined) {
      params.set('is_active', String(options.is_active));
    }
    const query = params.toString() ? `?${params.toString()}` : '';
    return this.request<Color[]>(`/colors${query}`);
  }

  public async createColor(input: ColorCreateInput): Promise<Color> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.createColor(input);
    }
    return this.request<Color>('/colors', {
      method: 'POST',
      body: JSON.stringify(input)
    });
  }

  public async updateColor(code: string, updates: ColorPatchInput): Promise<Color> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.updateColor(code, updates);
    }
    return this.request<Color>(`/colors/${encodeURIComponent(code)}`, {
      method: 'PATCH',
      body: JSON.stringify(updates)
    });
  }

  public async deleteColor(code: string): Promise<void> {
    if (SessionManager.isDemoActive()) {
      DemoStorage.deleteColor(code);
      return;
    }
    await this.request<void>(`/colors/${encodeURIComponent(code)}`, {
      method: 'DELETE'
    });
  }

  // --- Catálogos Dinámicos de Referencia ---
  public async getReferenceCatalog(catalog: ReferenceCatalogSlug, isActive?: boolean): Promise<ReferenceItem[]> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.getReferenceCatalog(catalog, isActive);
    }
    const params = new URLSearchParams();
    if (isActive !== undefined) {
      params.set('is_active', String(isActive));
    }
    const query = params.toString() ? `?${params.toString()}` : '';
    return this.request<ReferenceItem[]>(`/reference/${catalog}${query}`);
  }

  public async createReferenceItem(catalog: ReferenceCatalogSlug, input: ReferenceItemCreateInput): Promise<ReferenceItem> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.createReferenceItem(catalog, input);
    }
    return this.request<ReferenceItem>(`/reference/${catalog}`, {
      method: 'POST',
      body: JSON.stringify(input)
    });
  }

  public async patchReferenceItem(catalog: ReferenceCatalogSlug, id: number, input: ReferenceItemPatchInput): Promise<ReferenceItem> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.patchReferenceItem(catalog, id, input);
    }
    return this.request<ReferenceItem>(`/reference/${catalog}/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input)
    });
  }

  // --- Storefront CMS (031) ---
  public async getStorefrontSettings(): Promise<StorefrontSettingsResponse> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.getStorefrontSettings();
    }
    return this.request<StorefrontSettingsResponse>('/storefront');
  }

  public async getStorefrontSection(sectionKey: StorefrontSectionKey): Promise<StorefrontSectionSettings> {
    if (SessionManager.isDemoActive()) {
      const all = DemoStorage.getStorefrontSettings();
      const sec = all.sections[sectionKey];
      if (!sec) {
        throw { error: { code: 'not_found', message: `Sección ${sectionKey} no encontrada.` } };
      }
      return sec;
    }
    return this.request<StorefrontSectionSettings>(`/storefront/sections/${sectionKey}`);
  }

  public async saveStorefrontDraft(
    sectionKey: StorefrontSectionKey,
    draftPayload: Record<string, unknown>,
    expectedRevisionId?: string
  ): Promise<StorefrontSectionSettings> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.saveStorefrontDraft(sectionKey, draftPayload, expectedRevisionId);
    }
    return this.request<StorefrontSectionSettings>(`/storefront/sections/${sectionKey}/draft`, {
      method: 'PUT',
      body: JSON.stringify({
        expected_revision_id: expectedRevisionId,
        draft_payload: draftPayload,
      }),
    });
  }

  public async getStorefrontPreflight(sectionKey?: StorefrontSectionKey | null): Promise<StorefrontPreflightAuditResponse> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.getStorefrontPreflight(sectionKey);
    }
    const query = sectionKey ? `?section_key=${encodeURIComponent(sectionKey)}` : '';
    return this.request<StorefrontPreflightAuditResponse>(`/storefront/publish/preflight${query}`);
  }

  public async publishStorefront(sectionKey?: StorefrontSectionKey | null): Promise<StorefrontSettingsResponse> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.publishStorefront(sectionKey);
    }
    return this.request<StorefrontSettingsResponse>('/storefront/publish', {
      method: 'POST',
      body: JSON.stringify({ section_key: sectionKey || null }),
    });
  }

  public async discardStorefrontDraft(sectionKey?: StorefrontSectionKey | null): Promise<StorefrontSettingsResponse> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.discardStorefrontDraft(sectionKey);
    }
    return this.request<StorefrontSettingsResponse>('/storefront/draft/discard', {
      method: 'POST',
      body: JSON.stringify({ section_key: sectionKey || null }),
    });
  }

  // --- Storefront Pages CMS (034) ---
  public async getStorefrontPages(): Promise<StorefrontPagesResponse> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.getStorefrontPages();
    }
    return this.request<StorefrontPagesResponse>('/pages');
  }

  public async getStorefrontPage<K extends StorefrontPageKey>(
    pageKey: K
  ): Promise<StorefrontPageOut<K>> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.getStorefrontPage(pageKey);
    }
    return this.request<StorefrontPageOut<K>>(`/pages/${encodeURIComponent(pageKey)}`);
  }

  public async saveStorefrontPageDraft<K extends StorefrontPageKey>(
    pageKey: K,
    draftPayload: StorefrontPagePayloadMap[K],
    expectedRevisionId: string
  ): Promise<StorefrontPageOut<K>> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.saveStorefrontPageDraft(pageKey, draftPayload, expectedRevisionId);
    }
    return this.request<StorefrontPageOut<K>>(`/pages/${encodeURIComponent(pageKey)}/draft`, {
      method: 'PUT',
      body: JSON.stringify({
        expected_revision_id: expectedRevisionId,
        draft_payload: draftPayload,
      }),
    });
  }

  public async getStorefrontPagesPreflight(
    pageKey?: StorefrontPageKey | null
  ): Promise<StorefrontPagesPreflightAuditOut> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.getStorefrontPagesPreflight(pageKey);
    }
    const query = pageKey ? `?page_key=${encodeURIComponent(pageKey)}` : '';
    return this.request<StorefrontPagesPreflightAuditOut>(`/pages/publish/preflight${query}`);
  }

  public async publishStorefrontPages(input: {
    page_key?: StorefrontPageKey | null;
    expected_revision_id?: string | null;
    expected_revisions?: Partial<Record<StorefrontPageKey, string>> | null;
  }): Promise<StorefrontPagesResponse> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.publishStorefrontPages(input);
    }
    const body = input.page_key
      ? { page_key: input.page_key, expected_revision_id: input.expected_revision_id }
      : { page_key: null, expected_revisions: input.expected_revisions };
    return this.request<StorefrontPagesResponse>('/pages/publish', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  public async discardStorefrontPageDraft(input: {
    page_key?: StorefrontPageKey | null;
    expected_revision_id?: string | null;
    expected_revisions?: Partial<Record<StorefrontPageKey, string>> | null;
  }): Promise<StorefrontPagesResponse> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.discardStorefrontPageDraft(input);
    }
    const body = input.page_key
      ? { page_key: input.page_key, expected_revision_id: input.expected_revision_id }
      : { page_key: null, expected_revisions: input.expected_revisions };
    return this.request<StorefrontPagesResponse>('/pages/draft/discard', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  // --- Gestión Administrativa de Pedidos (035) ---
  public async getOrders(params?: {
    status?: OrderStatus;
    q?: string;
    limit?: number;
    offset?: number;
  }): Promise<AdminOrderPageOut> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.getOrders(params);
    }
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.q && params.q.trim()) qs.set('q', params.q.trim());
    if (params?.limit !== undefined) qs.set('limit', String(params.limit));
    if (params?.offset !== undefined) qs.set('offset', String(params.offset));
    const query = qs.toString();
    return this.request<AdminOrderPageOut>(`/orders${query ? `?${query}` : ''}`);
  }

  public async getOrderDetail(orderCode: string): Promise<AdminOrderDetailOut> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.getOrderDetail(orderCode);
    }
    return this.request<AdminOrderDetailOut>(`/orders/${encodeURIComponent(orderCode)}`);
  }

  public async confirmOrder(orderCode: string, input: OrderConfirmIn): Promise<AdminOrderDetailOut> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.confirmOrder(orderCode, input);
    }
    return this.request<AdminOrderDetailOut>(`/orders/${encodeURIComponent(orderCode)}/confirm`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  }

  public async transitionOrderStatus(
    orderCode: string,
    input: OrderTransitionIn
  ): Promise<AdminOrderDetailOut> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.transitionOrderStatus(orderCode, input);
    }
    return this.request<AdminOrderDetailOut>(`/orders/${encodeURIComponent(orderCode)}/status`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  }

  public async updateOrderNotes(
    orderCode: string,
    input: OrderNotesPatchIn
  ): Promise<AdminOrderDetailOut> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.updateOrderNotes(orderCode, input);
    }
    return this.request<AdminOrderDetailOut>(`/orders/${encodeURIComponent(orderCode)}/notes`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  }

  public async redactOrderNotes(orderCode: string): Promise<OrderRedactNotesOut> {
    if (SessionManager.isDemoActive()) {
      return DemoStorage.redactOrderNotes(orderCode);
    }
    return this.request<OrderRedactNotesOut>(
      `/orders/${encodeURIComponent(orderCode)}/redact-notes`,
      { method: 'POST' }
    );
  }
}

export const api = new ApiClient();
export { publicApi } from './public-api';
