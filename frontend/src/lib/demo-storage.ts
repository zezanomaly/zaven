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
import type { LaunchListRow, AnonymizeResponse } from '../types/leads';
import type { ChangeLogEntry, ApiResponseError, PublicationMissingRequirement, AuditedTable, AuditAction } from '../types/api';
import { deriveSku } from './sku';
import {
  INITIAL_COLLECTIONS,
  INITIAL_PRODUCTS,
  INITIAL_VARIANTS,
  INITIAL_INVENTORY_LEVELS,
  INITIAL_MOVEMENTS,
  INITIAL_SIZE_CHARTS,
  INITIAL_PRODUCT_MEDIA,
  INITIAL_LEADS,
  INITIAL_AUDIT_LOG,
  INITIAL_COLORS,
  INITIAL_CATEGORIES,
  INITIAL_FIT_TYPES,
  INITIAL_PRINT_TECHNIQUES,
  INITIAL_FABRIC_COMPOSITIONS,
  INITIAL_ORDERS,
  buildInitialStorefrontSettings,
} from './demo-seeds';
import type {
  AdminOrderAuditEntryOut,
  AdminOrderDetailOut,
  AdminOrderMovementOut,
  AdminOrderPageOut,
  AdminOrderSummaryOut,
  OrderConfirmIn,
  OrderNotesPatchIn,
  OrderRedactNotesOut,
  OrderStatus,
  OrderTransitionIn,
  StockDeficitItem,
} from '../types/orders';
import type {
  StorefrontSectionKey,
  StorefrontSettingsResponse,
  StorefrontSectionSettings,
  PublicStorefrontContent,
  StorefrontPreflightAuditResponse,
  PreflightCheckItem,
  SectionDiffItem,
} from '../types/storefront';
import type {
  StorefrontPageKey,
  StorefrontPageOut,
  StorefrontPagesResponse,
  StorefrontPagesPreflightAuditOut,
  PagePreflightCheckItem,
  PageDiffItem,
  PublicStorefrontPageOut,
  PublicStorefrontPagesOut,
  StorefrontPagePayloadMap,
  AboutPagePayload,
  ContactPagePayload,
  LegalPagePayload,
  FaqPagePayload,
} from '../types/pages';
import {
  buildInitialStorefrontPagesSettings,
  DEFAULT_OFFICIAL_WHATSAPP_PHONE,
} from './pages-seeds';
import { validateAnchorId, validateEmail254, validateSafeLinkDestination } from './safe-rich-text';
import { resetMarketingDemoStorage } from './marketing-demo';

const KEYS = {
  ACTIVE: 'zaven_demo_active',
  COLLECTIONS: 'zaven_demo_collections',
  PRODUCTS: 'zaven_demo_products',
  VARIANTS: 'zaven_demo_variants',
  INVENTORY_LEVELS: 'zaven_demo_inventory_levels',
  MOVEMENTS: 'zaven_demo_movements',
  SIZE_CHARTS: 'zaven_demo_size_charts',
  MEDIA: 'zaven_demo_media',
  LEADS: 'zaven_demo_leads',
  AUDIT: 'zaven_demo_audit',
  COLORS: 'zaven:demo:colors',
  CATEGORIES: 'zaven_demo_categories',
  FIT_TYPES: 'zaven_demo_fit_types',
  PRINT_TECHNIQUES: 'zaven_demo_print_techniques',
  FABRIC_COMPOSITIONS: 'zaven_demo_fabric_compositions',
  STOREFRONT_SETTINGS: 'zaven:demo:storefront_settings',
  STOREFRONT_PAGES: 'zaven:demo:storefront_pages',
  ORDERS: 'zaven_demo_orders',
  INITIALIZED: 'zaven_demo_initialized'
} as const;

export class DemoStorage {
  private static isBrowser(): boolean {
    return typeof window !== 'undefined' && typeof window.sessionStorage !== 'undefined';
  }

  public static initialize(force = false): void {
    if (!this.isBrowser()) return;

    if (force && typeof localStorage !== 'undefined') {
      try {
        localStorage.removeItem(KEYS.STOREFRONT_SETTINGS);
        localStorage.removeItem(KEYS.STOREFRONT_PAGES);
        localStorage.removeItem(KEYS.INITIALIZED);
      } catch {}
    }

    const hasLocalStorefront = typeof localStorage !== 'undefined' && localStorage.getItem(KEYS.STOREFRONT_SETTINGS);
    const hasLocalPages = typeof localStorage !== 'undefined' && localStorage.getItem(KEYS.STOREFRONT_PAGES);

    if (!sessionStorage.getItem(KEYS.INITIALIZED) || force) {
      sessionStorage.setItem(KEYS.COLLECTIONS, JSON.stringify(INITIAL_COLLECTIONS));
      sessionStorage.setItem(KEYS.PRODUCTS, JSON.stringify(INITIAL_PRODUCTS));
      sessionStorage.setItem(KEYS.VARIANTS, JSON.stringify(INITIAL_VARIANTS));
      sessionStorage.setItem(KEYS.INVENTORY_LEVELS, JSON.stringify(INITIAL_INVENTORY_LEVELS));
      sessionStorage.setItem(KEYS.MOVEMENTS, JSON.stringify(INITIAL_MOVEMENTS));
      sessionStorage.setItem(KEYS.SIZE_CHARTS, JSON.stringify(INITIAL_SIZE_CHARTS));
      sessionStorage.setItem(KEYS.MEDIA, JSON.stringify(INITIAL_PRODUCT_MEDIA));
      sessionStorage.setItem(KEYS.LEADS, JSON.stringify(INITIAL_LEADS));
      sessionStorage.setItem(KEYS.AUDIT, JSON.stringify(INITIAL_AUDIT_LOG));
      sessionStorage.setItem(KEYS.COLORS, JSON.stringify(INITIAL_COLORS));
      sessionStorage.setItem(KEYS.CATEGORIES, JSON.stringify(INITIAL_CATEGORIES));
      sessionStorage.setItem(KEYS.FIT_TYPES, JSON.stringify(INITIAL_FIT_TYPES));
      sessionStorage.setItem(KEYS.PRINT_TECHNIQUES, JSON.stringify(INITIAL_PRINT_TECHNIQUES));
      sessionStorage.setItem(KEYS.FABRIC_COMPOSITIONS, JSON.stringify(INITIAL_FABRIC_COMPOSITIONS));
      sessionStorage.setItem(KEYS.ORDERS, JSON.stringify(INITIAL_ORDERS));

      // Si no es un reset forzado y hay datos persistentes en localStorage, recuperarlos
      const initialStorefront = (!force && hasLocalStorefront)
        ? localStorage.getItem(KEYS.STOREFRONT_SETTINGS)!
        : JSON.stringify(buildInitialStorefrontSettings());
      const initialPages = (!force && hasLocalPages)
        ? localStorage.getItem(KEYS.STOREFRONT_PAGES)!
        : JSON.stringify(buildInitialStorefrontPagesSettings());

      sessionStorage.setItem(KEYS.STOREFRONT_SETTINGS, initialStorefront);
      sessionStorage.setItem(KEYS.STOREFRONT_PAGES, initialPages);
      sessionStorage.setItem(KEYS.INITIALIZED, new Date().toISOString());
      sessionStorage.setItem(KEYS.ACTIVE, 'true');
    } else {
      if (!sessionStorage.getItem(KEYS.COLORS)) sessionStorage.setItem(KEYS.COLORS, JSON.stringify(INITIAL_COLORS));
      if (!sessionStorage.getItem(KEYS.CATEGORIES)) sessionStorage.setItem(KEYS.CATEGORIES, JSON.stringify(INITIAL_CATEGORIES));
      if (!sessionStorage.getItem(KEYS.FIT_TYPES)) sessionStorage.setItem(KEYS.FIT_TYPES, JSON.stringify(INITIAL_FIT_TYPES));
      if (!sessionStorage.getItem(KEYS.PRINT_TECHNIQUES)) sessionStorage.setItem(KEYS.PRINT_TECHNIQUES, JSON.stringify(INITIAL_PRINT_TECHNIQUES));
      if (!sessionStorage.getItem(KEYS.FABRIC_COMPOSITIONS)) sessionStorage.setItem(KEYS.FABRIC_COMPOSITIONS, JSON.stringify(INITIAL_FABRIC_COMPOSITIONS));
      if (!sessionStorage.getItem(KEYS.ORDERS)) sessionStorage.setItem(KEYS.ORDERS, JSON.stringify(INITIAL_ORDERS));
      if (!sessionStorage.getItem(KEYS.STOREFRONT_SETTINGS)) {
        const stored = hasLocalStorefront ? localStorage.getItem(KEYS.STOREFRONT_SETTINGS)! : JSON.stringify(buildInitialStorefrontSettings());
        sessionStorage.setItem(KEYS.STOREFRONT_SETTINGS, stored);
      }
      if (!sessionStorage.getItem(KEYS.STOREFRONT_PAGES)) {
        const storedPages = hasLocalPages ? localStorage.getItem(KEYS.STOREFRONT_PAGES)! : JSON.stringify(buildInitialStorefrontPagesSettings());
        sessionStorage.setItem(KEYS.STOREFRONT_PAGES, storedPages);
      }

      // Sincronizar campos nuevos en productos de sesión previa existente
      const existingProds = this.getItem<Product[]>(KEYS.PRODUCTS, []);
      if (existingProds.length > 0) {
        let changed = false;
        const synced = existingProds.map(p => {
          const initMatch = INITIAL_PRODUCTS.find(ip => ip.code === p.code);
          if (initMatch && (p.category_id === undefined || p.fabric_composition_id === undefined)) {
            changed = true;
            return {
              ...p,
              category_id: p.category_id ?? initMatch.category_id,
              category: p.category ?? initMatch.category,
              fabric_composition_id: p.fabric_composition_id ?? initMatch.fabric_composition_id,
              fabric_weight_gsm: p.fabric_weight_gsm ?? initMatch.fabric_weight_gsm,
            };
          }
          return p;
        });
        if (changed) {
          this.setItem(KEYS.PRODUCTS, synced);
        }
      }
    }
  }

  public static reset(): void {
    this.initialize(true);
    resetMarketingDemoStorage();
  }

  private static getItem<T>(key: string, fallback: T): T {
    if (!this.isBrowser()) return fallback;
    const raw = sessionStorage.getItem(key);
    if (!raw) return fallback;
    try {
      const parsed = JSON.parse(raw);
      return typeof structuredClone === 'function' ? (structuredClone(parsed) as T) : (parsed as T);
    } catch {
      return fallback;
    }
  }

  private static setItem<T>(key: string, value: T): void {
    if (!this.isBrowser()) return;
    try {
      const cloned = typeof structuredClone === 'function' ? (structuredClone(value) as T) : value;
      const serialized = JSON.stringify(cloned);
      sessionStorage.setItem(key, serialized);

      // Respaldo persistente para configuraciones de Storefront y Páginas para sobrevivir recargas y sincronizar pestañas en Demo
      if ((key === KEYS.STOREFRONT_SETTINGS || key === KEYS.STOREFRONT_PAGES) && typeof localStorage !== 'undefined') {
        try {
          localStorage.setItem(key, serialized);
        } catch {}
      }
    } catch (e: unknown) {
      const isQuotaError =
        (typeof DOMException !== 'undefined' && e instanceof DOMException && (e.name === 'QuotaExceededError' || e.code === 22)) ||
        (typeof e === 'object' && e !== null && 'name' in e && (e as { name: string }).name === 'QuotaExceededError');
      if (isQuotaError) {
        console.warn(`[DemoStorage] QuotaExceededError al guardar '${key}'. Degradando graciosamente sin persistir.`);
      } else {
        throw e;
      }
    }
  }

  private static recordAudit(tableName: AuditedTable, recordId: string, action: AuditAction, oldValues: Record<string, unknown> | null, newValues: Record<string, unknown> | null): void {
    const logs = this.getItem<ChangeLogEntry[]>(KEYS.AUDIT, []);
    const entry: ChangeLogEntry = {
      id: Date.now(),
      table_name: tableName,
      record_id: recordId,
      action: action,
      old_values: oldValues,
      new_values: newValues,
      actor: 'demo@zaven.co',
      created_at: new Date().toISOString()
    };
    this.setItem(KEYS.AUDIT, [entry, ...logs]);
  }

  // --- Referencias ---
  public static getReference(): ReferenceData {
    return {
      sizes: [
        { code: 'S', label: 'S', sort_order: 1 },
        { code: 'M', label: 'M', sort_order: 2 },
        { code: 'L', label: 'L', sort_order: 3 },
        { code: 'XL', label: 'XL', sort_order: 4 },
      ],
      colors: this.getColors(),
      fit_types: [
        { code: 'oversize', name: 'Oversize' },
        { code: 'regular', name: 'Regular' },
      ],
      print_techniques: [
        { code: 'screen_print', name: 'Serigrafía' },
        { code: 'dtf', name: 'DTF' },
      ],
    };
  }

  // --- Colecciones ---
  public static getCollections(): Collection[] {
    this.initialize();
    return this.getItem<Collection[]>(KEYS.COLLECTIONS, []);
  }

  public static getCollection(slug: string): Collection | null {
    return this.getCollections().find(c => c.slug === slug) || null;
  }

  public static createCollection(input: CollectionCreateInput): Collection {
    const collections = this.getCollections();
    if (collections.some(c => c.slug === input.slug)) {
      const err: ApiResponseError = {
        error: { code: 'slug_taken', message: `El slug '${input.slug}' ya está en uso por otra colección.` },
        request_id: `req_demo_${Date.now()}`
      };
      throw err;
    }

    if (input.status === 'published' && !input.launch_at) {
      const err: ApiResponseError = {
        error: { code: 'launch_at_required', message: 'Una colección en estado publicada exige una fecha de lanzamiento.' },
        request_id: `req_demo_${Date.now()}`
      };
      throw err;
    }

    const coverUrl =
      input.cover_media_id != null ? this.resolveDemoUploadedUrl(input.cover_media_id) : null;

    const newCol: Collection = {
      id: Date.now(),
      slug: input.slug,
      title: input.title,
      description: input.description || null,
      status: input.status,
      launch_at: input.launch_at || null,
      cover_media_id: input.cover_media_id ?? null,
      cover_mobile_media_id: input.cover_mobile_media_id ?? null,
      cover_image_url: coverUrl,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    this.setItem(KEYS.COLLECTIONS, [...collections, newCol]);
    this.recordAudit('collections', String(newCol.id), 'INSERT', null, newCol as unknown as Record<string, unknown>);
    return newCol;
  }

  public static updateCollection(slug: string, updates: Partial<Collection>): Collection {
    const collections = this.getCollections();
    const idx = collections.findIndex(c => c.slug === slug);
    if (idx === -1) {
      throw { error: { code: 'not_found', message: 'Colección no encontrada' }, request_id: 'demo' };
    }

    const current = collections[idx];
    const nextCoverMediaId =
      updates.cover_media_id !== undefined ? updates.cover_media_id : (current.cover_media_id ?? null);
    const nextCoverImageUrl =
      updates.cover_image_url !== undefined
        ? updates.cover_image_url
        : updates.cover_media_id !== undefined
          ? (nextCoverMediaId != null ? this.resolveDemoUploadedUrl(nextCoverMediaId) : null)
          : (current.cover_image_url ?? null);

    const updated: Collection = {
      ...current,
      ...updates,
      cover_media_id: nextCoverMediaId,
      cover_image_url: nextCoverImageUrl,
      updated_at: new Date().toISOString()
    };

    if (updated.status === 'published' && !updated.launch_at) {
      throw { error: { code: 'launch_at_required', message: 'Una colección en estado publicada exige fecha de lanzamiento.' }, request_id: 'demo' };
    }

    this.setItem(KEYS.COLLECTIONS, collections.map((c, i) => i === idx ? updated : c));
    this.recordAudit('collections', String(updated.id), 'UPDATE', current as unknown as Record<string, unknown>, updated as unknown as Record<string, unknown>);
    return updated;
  }

  private static resolveDemoUploadedUrl(mediaAssetId: number): string | null {
    const uploads = this.getItem<Record<string, string>>('zaven_demo_uploaded_assets', {});
    return uploads[String(mediaAssetId)] || '/assets/prototipo_zaven.jpeg';
  }

  // --- Productos ---
  public static getProducts(filters?: { collectionSlug?: string; status?: string; query?: string }): Product[] {
    this.initialize();
    const allMedia = this.getItem<ProductMediaDetail[]>(KEYS.MEDIA, []);
    let prods = this.getItem<Product[]>(KEYS.PRODUCTS, []).map((p) => {
      const explicitCover = p.cover_image_url?.trim();
      if (explicitCover) {
        return { ...p, cover_image_url: explicitCover };
      }
      const mediaForProduct = allMedia
        .filter((m) => m.product_id === p.id)
        .sort((a, b) => {
          const aCover = a.is_cover || a.role === 'cover' ? 0 : 1;
          const bCover = b.is_cover || b.role === 'cover' ? 0 : 1;
          if (aCover !== bCover) return aCover - bCover;
          const aColorless = a.color_code ? 1 : 0;
          const bColorless = b.color_code ? 1 : 0;
          if (aColorless !== bColorless) return aColorless - bColorless;
          const aOrder = a.sort_order ?? a.position ?? 0;
          const bOrder = b.sort_order ?? b.position ?? 0;
          if (aOrder !== bOrder) return aOrder - bOrder;
          return a.id - b.id;
        });
      const resolvedUrl = (mediaForProduct[0]?.public_url || mediaForProduct[0]?.asset?.public_url || '').trim() || null;
      return { ...p, cover_image_url: resolvedUrl };
    });
    if (filters?.collectionSlug) {
      const col = this.getCollection(filters.collectionSlug);
      if (col) {
        prods = prods.filter(p => p.collection_id === col.id);
      }
    }
    if (filters?.status) {
      prods = prods.filter(p => p.status === filters.status);
    }
    if (filters?.query) {
      const q = filters.query.toLowerCase();
      prods = prods.filter(p => p.title.toLowerCase().includes(q) || p.code.toLowerCase().includes(q));
    }
    return prods;
  }

  public static getProduct(code: string): Product | null {
    const p = this.getProducts().find(item => item.code.toUpperCase() === code.toUpperCase()) || null;
    if (!p) return null;
    return {
      ...p,
      variants: this.getVariants(p.id),
      media: this.getProductMedia(p.id)
    };
  }

  public static createProduct(input: Partial<Product>): Product {
    const prods = this.getProducts();
    const id = Date.now();
    const newProd: Product = {
      id,
      code: (input.code || `PRD-${id}`).toUpperCase(),
      slug: (input.code || `prd-${id}`).toLowerCase(),
      title: input.title || 'Nueva Prenda',
      description: input.description || null,
      collection_id: input.collection_id || 1,
      price_cop: input.price_cop || 0,
      status: 'draft',
      fit_type_id: null,
      print_technique_id: null,
      fabric_composition: null,
      care_instructions: null,
      specs_verified_at: null,
      size_chart_id: null,
      category: input.category || 'Camisetas',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    this.setItem(KEYS.PRODUCTS, [newProd, ...prods]);
    this.recordAudit('products', String(newProd.id), 'INSERT', null, newProd as unknown as Record<string, unknown>);
    return newProd;
  }

  private static resolveDemoRefField(
    updates: Record<string, any>,
    catalog: ReferenceItem[],
    idKey: string,
    codeKey: string,
    label: string,
    errorPrefix: string,
    currentId: number | null | undefined,
    currentCode: string | null | undefined
  ): { id: number | null | undefined; code: string | null | undefined; changed: boolean } {
    const hasId = Object.prototype.hasOwnProperty.call(updates, idKey);
    const hasCode = Object.prototype.hasOwnProperty.call(updates, codeKey);
    if (!hasId && !hasCode) {
      return { id: currentId, code: currentCode, changed: false };
    }

    const rawId = updates[idKey];
    const rawCode = typeof updates[codeKey] === 'string' ? updates[codeKey].trim() : updates[codeKey];
    const cleanCode = rawCode === '' || rawCode === undefined ? null : rawCode;

    if ((rawId === null || rawId === undefined) && cleanCode === null) {
      return { id: null, code: null, changed: true };
    }

    if (cleanCode !== null && !/^[a-z][a-z0-9_]{1,29}$/.test(cleanCode)) {
      throw {
        error: {
          code: 'validation_error',
          message: `El código indicado para ${label} no tiene un formato válido.`,
        },
        request_id: 'demo',
      };
    }

    let resolved: ReferenceItem | undefined;
    if (rawId !== null && rawId !== undefined) {
      const numId = Number(rawId);
      if (!Number.isInteger(numId) || numId < 1) {
        throw {
          error: { code: 'validation_error', message: `El identificador indicado para ${label} no tiene un formato válido.` },
          request_id: 'demo',
        };
      }
      const byId = catalog.find(item => Number(item.id) === numId);
      if (!byId) {
        throw {
          error: { code: `${errorPrefix}_not_found`, message: `La referencia seleccionada para ${label} no existe en el catálogo.` },
          request_id: 'demo',
        };
      }
      if (cleanCode !== null) {
        const byCode = catalog.find(item => item.code === cleanCode);
        if (!byCode) {
          throw {
            error: { code: `${errorPrefix}_not_found`, message: `La referencia seleccionada para ${label} no existe en el catálogo.` },
            request_id: 'demo',
          };
        }
        if (Number(byCode.id) !== Number(byId.id)) {
          throw {
            error: {
              code: 'reference_conflict',
              message: `El identificador y el código enviados para ${label} no coinciden con la misma opción del catálogo.`,
            },
            request_id: 'demo',
          };
        }
      }
      resolved = byId;
    } else if (cleanCode !== null) {
      const byCode = catalog.find(item => item.code === cleanCode);
      if (!byCode) {
        throw {
          error: { code: `${errorPrefix}_not_found`, message: `La referencia seleccionada para ${label} no existe en el catálogo.` },
          request_id: 'demo',
        };
      }
      resolved = byCode;
    }

    if (!resolved) {
      return { id: null, code: null, changed: true };
    }

    if (resolved.is_active === false && Number(currentId) !== Number(resolved.id)) {
      throw {
        error: {
          code: `${errorPrefix}_inactive`,
          message: `La opción seleccionada para ${label} se encuentra inactiva o fuera de vigencia.`,
        },
        request_id: 'demo',
      };
    }

    return { id: resolved.id, code: resolved.code, changed: true };
  }

  public static updateProduct(code: string, updates: Partial<Product> | Record<string, unknown>): Product {
    const prods = this.getProducts();
    const idx = prods.findIndex(p => p.code.toUpperCase() === code.toUpperCase());
    if (idx === -1) {
      throw { error: { code: 'not_found', message: 'Pieza no encontrada' }, request_id: 'demo' };
    }
    const current = prods[idx];
    const anyUpdates = updates as Record<string, any>;
    const title = anyUpdates.title || anyUpdates.name || current.title;
    const name = anyUpdates.name || anyUpdates.title || current.title;

    const fitTypes = this.getReferenceCatalog('fit-types');
    const printTechniques = this.getReferenceCatalog('print-techniques');
    const fitRes = this.resolveDemoRefField(
      anyUpdates,
      fitTypes,
      'fit_type_id',
      'fit_type_code',
      'Corte / Fit',
      'fit_type',
      current.fit_type_id,
      current.fit_type_code
    );
    const printRes = this.resolveDemoRefField(
      anyUpdates,
      printTechniques,
      'print_technique_id',
      'print_technique_code',
      'Técnica de Impresión Gráfica',
      'print_technique',
      current.print_technique_id,
      current.print_technique_code
    );

    const targetStatus = (anyUpdates.status ?? current.status) as string;
    if (targetStatus === 'published') {
      if (fitRes.changed && fitRes.id === null) {
        throw {
          error: {
            code: 'published_mandatory_field',
            message: 'La pieza se encuentra publicada: Corte / Fit es obligatorio y no puede quedar vacío.',
          },
          request_id: 'demo',
        };
      }
      if (printRes.changed && printRes.id === null) {
        throw {
          error: {
            code: 'published_mandatory_field',
            message: 'La pieza se encuentra publicada: Técnica de Impresión Gráfica es obligatorio y no puede quedar vacío.',
          },
          request_id: 'demo',
        };
      }
    }

    let resolvedColId = anyUpdates.collection_id !== undefined && anyUpdates.collection_id !== null && Number(anyUpdates.collection_id) > 0
      ? Number(anyUpdates.collection_id)
      : current.collection_id;
    let resolvedColSlug = anyUpdates.collection_slug || (current as any).collection_slug;
    const collections = this.getCollections();
    const matchedCol = collections.find(c =>
      (anyUpdates.collection_id !== undefined && Number(c.id) === Number(anyUpdates.collection_id)) ||
      (anyUpdates.collection_slug && c.slug === anyUpdates.collection_slug) ||
      Number(c.id) === Number(resolvedColId)
    );
    if (matchedCol) {
      resolvedColId = matchedCol.id;
      resolvedColSlug = matchedCol.slug;
    }

    const updated: Product = {
      ...current,
      ...updates,
      collection_id: resolvedColId,
      fit_type_id: fitRes.id ?? null,
      fit_type_code: fitRes.code ?? null,
      print_technique_id: printRes.id ?? null,
      print_technique_code: printRes.code ?? null,
      title,
      updated_at: new Date().toISOString()
    };
    (updated as any).name = name;
    if (resolvedColSlug) {
      (updated as any).collection_slug = resolvedColSlug;
    }

    const demoIssues: string[] = [];
    if (!updated.price_cop || updated.price_cop <= 0) demoIssues.push('Falta precio válido');
    if (!updated.fit_type_id) demoIssues.push('Falta Corte / Fit');
    if (!updated.print_technique_id) demoIssues.push('Falta Técnica de Impresión Gráfica');
    if ((!updated.fabric_composition || !updated.fabric_composition.trim()) && !updated.fabric_composition_id) {
      demoIssues.push('Falta Composición Textil');
    }
    if (!updated.care_instructions || !updated.care_instructions.trim()) {
      demoIssues.push('Faltan Instrucciones de Cuidado');
    }
    if (!updated.specs_verified_at && !(anyUpdates.specs_verified === true)) {
      demoIssues.push('Falta Verificación Técnica Humana');
    }
    const demoVariants = this.getVariants(updated.id).filter(v => v.is_active);
    if (demoVariants.length === 0) {
      demoIssues.push('Falta al menos una variante activa');
    }
    const demoMedia = this.getProductMedia(updated.id);
    const activeColors = Array.from(new Set(demoVariants.map(v => (v.color_code || '').trim().toUpperCase()))).filter(Boolean);
    const hasCoverPerColor = activeColors.length > 0 && activeColors.every(col =>
      demoMedia.some(m => (m.is_cover || (m as any).role === 'cover') && (m.color_code || '').trim().toUpperCase() === col)
    );
    if (!hasCoverPerColor) {
      demoIssues.push('Falta imagen de portada por cada color activo');
    }
    if (!updated.size_chart_id) {
      demoIssues.push('Falta Guía de Tallas asociada');
    } else {
      const chart = this.getSizeChart(updated.size_chart_id);
      const chartSizes = new Set(chart?.measurements?.map(m => m.size_code) || []);
      const unmeasuredSizes = demoVariants.map(v => v.size_code).filter(s => !chartSizes.has(s));
      if (unmeasuredSizes.length > 0) {
        demoIssues.push(`Faltan medidas en guía de tallas para: ${unmeasuredSizes.join(', ')}`);
      }
    }
    (updated as any).issues = demoIssues;
    (updated as any).is_publishable = demoIssues.length === 0;

    this.setItem(KEYS.PRODUCTS, prods.map((p, i) => i === idx ? updated : p));
    this.recordAudit('products', String(updated.id), 'UPDATE', current as unknown as Record<string, unknown>, updated as unknown as Record<string, unknown>);
    return updated;
  }

  // --- Publicación Asistida y Rechazo 422 ---
  public static publishProduct(code: string): Product {
    const prod = this.getProduct(code);
    if (!prod) {
      throw { error: { code: 'not_found', message: 'Pieza no encontrada' }, request_id: 'demo' };
    }

    const missing: PublicationMissingRequirement[] = [];

    if (!prod.price_cop || prod.price_cop <= 0) {
      missing.push({ requirement: 'price_cop', field: 'price_cop', message: 'El precio debe ser un número entero mayor a 0 COP.' });
    }
    if (!prod.fit_type_id) {
      missing.push({ requirement: 'fit_type', field: 'fit_type_id', message: 'Se debe asignar un corte (Oversized o Regular).' });
    }
    if (!prod.print_technique_id) {
      missing.push({ requirement: 'print_technique', field: 'print_technique_id', message: 'Se debe asignar una técnica de impresión.' });
    }
    if ((!prod.fabric_composition || !prod.fabric_composition.trim()) && !prod.fabric_composition_id) {
      missing.push({ requirement: 'fabric_composition', field: 'fabric_composition', message: 'La composición textil es obligatoria.' });
    }
    if (!prod.care_instructions || !prod.care_instructions.trim()) {
      missing.push({ requirement: 'care_instructions', field: 'care_instructions', message: 'Las instrucciones de cuidado son obligatorias.' });
    }
    if (!prod.specs_verified_at) {
      missing.push({ requirement: 'specs_verified', field: 'specs_verified_at', message: 'La ficha técnica debe estar verificada por un operador humano.' });
    }

    const variants = this.getVariants(prod.id).filter(v => v.is_active);
    if (variants.length === 0) {
      missing.push({ requirement: 'active_variant', field: 'variants', message: 'La pieza debe tener al menos una variante activa.' });
    }

    const media = this.getProductMedia(prod.id);
    const activeColors = Array.from(new Set(variants.map(v => (v.color_code || '').trim().toUpperCase()))).filter(Boolean);
    const hasCoverPerColor = activeColors.length > 0 && activeColors.every(col =>
      media.some(m => (m.is_cover || (m as any).role === 'cover') && (m.color_code || '').trim().toUpperCase() === col)
    );
    if (!hasCoverPerColor) {
      missing.push({ requirement: 'cover_image', field: 'images', message: 'Cada color con variante activa debe contar con una imagen de portada asignada.' });
    }

    if (!prod.size_chart_id) {
      missing.push({ requirement: 'size_chart', field: 'size_chart_id', message: 'La pieza debe tener una guía de tallas asociada.' });
    } else {
      const chart = this.getSizeChart(prod.size_chart_id);
      const chartSizes = new Set(chart?.measurements?.map(m => m.size_code) || []);
      const unmeasuredSizes = variants.map(v => v.size_code).filter(s => !chartSizes.has(s));
      if (unmeasuredSizes.length > 0) {
        missing.push({
          requirement: 'size_chart_measurements',
          field: 'size_chart',
          message: `Faltan medidas en la guía de tallas para las tallas activas: ${unmeasuredSizes.join(', ')}.`
        });
      }
    }

    if (missing.length > 0) {
      const err: ApiResponseError = {
        error: {
          code: 'publication_requirements_not_met',
          message: 'La pieza no cumple los requisitos mínimos para su publicación.',
          details: { missing }
        },
        request_id: `req_demo_pub_${Date.now()}`
      };
      throw err;
    }

    return this.updateProduct(code, { status: 'published' });
  }

  // --- Variantes y SKU ---
  public static getVariants(productCodeOrId?: number | string): ProductVariant[] {
    this.initialize();
    const all = this.getItem<ProductVariant[]>(KEYS.VARIANTS, []);
    if (productCodeOrId === undefined || productCodeOrId === null || productCodeOrId === '') {
      return all;
    }
    const productId = this.resolveProductId(productCodeOrId);
    return productId ? all.filter(v => v.product_id === productId) : [];
  }

  public static addVariant(productIdOrCode: number | string, colorCode: string, sizeCode: string, isActive = true): ProductVariant {
    const prod = typeof productIdOrCode === 'number'
      ? this.getProducts().find(p => p.id === productIdOrCode)
      : this.getProducts().find(p => p.code === productIdOrCode || String(p.id) === productIdOrCode);
    if (!prod) throw { error: { code: 'not_found', message: 'Producto no encontrado' }, request_id: 'demo' };

    const sku = deriveSku(prod.code, colorCode, sizeCode);
    const variants = this.getVariants();
    if (variants.some(v => v.sku === sku)) {
      throw { error: { code: 'variant_exists', message: `La variante con SKU ${sku} ya existe.` }, request_id: 'demo' };
    }

    const newVar: ProductVariant = {
      id: Date.now(),
      product_id: prod.id,
      sku,
      color_code: colorCode.toUpperCase(),
      color_name: colorCode.toUpperCase(),
      size_code: sizeCode.toUpperCase(),
      is_active: isActive,
      on_hand: 0,
      low_stock_threshold: 5
    };

    this.setItem(KEYS.VARIANTS, [...variants, newVar]);

    // Crear fila automática de existencia (R-11)
    const levels = this.getInventoryLevels();
    const newLevel: InventoryLevel = {
      variant_id: newVar.id,
      sku: newVar.sku,
      on_hand: 0,
      low_stock_threshold: 5,
      is_low_stock: true,
      product_title: prod.title,
      color_code: newVar.color_code,
      size_code: newVar.size_code
    };
    this.setItem(KEYS.INVENTORY_LEVELS, [...levels, newLevel]);
    this.recordAudit('product_variants', String(newVar.id), 'INSERT', null, newVar as unknown as Record<string, unknown>);
    return newVar;
  }

  public static patchVariant(sku: string, updates: { is_active?: boolean; low_stock_threshold?: number }): ProductVariant {
    const normalizedSku = sku.trim().toUpperCase();
    const variants = this.getVariants();
    const idx = variants.findIndex(v => v.sku === normalizedSku);
    if (idx === -1) {
      throw { error: { code: 'not_found', message: `Variante con SKU ${normalizedSku} no encontrada.` }, request_id: 'demo' };
    }

    const oldVar = variants[idx];
    const updatedVar = {
      ...oldVar,
      ...(updates.is_active !== undefined ? { is_active: updates.is_active } : {}),
      ...(updates.low_stock_threshold !== undefined ? { low_stock_threshold: updates.low_stock_threshold } : {})
    };
    variants[idx] = updatedVar;
    this.setItem(KEYS.VARIANTS, variants);

    if (updates.low_stock_threshold !== undefined) {
      const levels = this.getInventoryLevels();
      const levelIdx = levels.findIndex(l => l.sku === normalizedSku);
      if (levelIdx !== -1) {
        levels[levelIdx].low_stock_threshold = updates.low_stock_threshold;
        levels[levelIdx].is_low_stock = levels[levelIdx].on_hand <= updates.low_stock_threshold;
        this.setItem(KEYS.INVENTORY_LEVELS, levels);
      }
    }

    this.recordAudit('product_variants', String(updatedVar.id), 'UPDATE', oldVar as unknown as Record<string, unknown>, updatedVar as unknown as Record<string, unknown>);
    return updatedVar;
  }

  // Helper para resolver product_id desde número o código alfanumérico
  public static resolveProductId(productCodeOrId: string | number): number {
    if (typeof productCodeOrId === 'number' && !isNaN(productCodeOrId)) {
      return productCodeOrId;
    }
    const str = String(productCodeOrId || '').trim();
    const asNum = Number(str);
    if (!isNaN(asNum) && asNum > 0) {
      return asNum;
    }
    const prod = this.getProducts().find(p => p.code.toUpperCase() === str.toUpperCase());
    return prod ? prod.id : 0;
  }

  // --- Multimedia ---
  public static getProductMedia(productCodeOrId: string | number): ProductMediaDetail[] {
    this.initialize();
    const productId = this.resolveProductId(productCodeOrId);
    if (!productId) return [];
    const media = this.getItem<ProductMediaDetail[]>(KEYS.MEDIA, []);
    return media.filter(m => m.product_id === productId);
  }

  public static uploadMedia(file: File, altText?: string, isDecorative?: boolean): MediaUploadOut {
    const timestamp = Date.now();
    const assetId = timestamp;
    const cleanAlt = altText ? altText.trim() : null;
    const isDec = Boolean(isDecorative);
    const mockHash = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

    let previewUrl = `/assets/demo-uploads/${timestamp}-${file.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      try {
        previewUrl = URL.createObjectURL(file);
      } catch {
        // Fallback para entornos sin soporte de Blob nativo
      }
    }

    const uploads = this.getItem<Record<string, string>>('zaven_demo_uploaded_assets', {});
    uploads[String(assetId)] = previewUrl;
    this.setItem('zaven_demo_uploaded_assets', uploads);

    return {
      id: assetId,
      storage_key: `products/demo-${timestamp}-${file.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`,
      public_url: previewUrl,
      url: previewUrl,
      mime_type: file.type || 'image/webp',
      width_px: 1200,
      height_px: 1500,
      byte_size: file.size || 245760,
      checksum_sha256: mockHash,
      alt_text: isDec ? null : cleanAlt,
      is_decorative: isDec,
      created_at: new Date().toISOString()
    } as MediaUploadOut;
  }

  public static addMedia(
    productCodeOrId: string | number,
    input: { color_code: string; public_url?: string; alt_text?: string; media_asset_id?: number; role?: string }
  ): ProductMediaDetail {
    const productId = this.resolveProductId(productCodeOrId);
    const allMedia = this.getItem<ProductMediaDetail[]>(KEYS.MEDIA, []);
    const existingForColor = allMedia.filter(m => m.product_id === productId && m.color_code === input.color_code);
    const hasCover = existingForColor.some(m => m.is_cover);
    const isCover = input.role ? input.role === 'cover' : !hasCover;

    const newMedia: ProductMediaDetail = {
      id: Date.now(),
      product_id: productId,
      media_asset_id: input.media_asset_id || Date.now(),
      color_code: (input.color_code || '').toUpperCase(),
      role: isCover ? 'cover' : (input.role || 'gallery'),
      is_cover: isCover,
      sort_order: allMedia.length + 1,
      asset: {
        id: input.media_asset_id || Date.now(),
        storage_key: `products/${productId}-${Date.now()}.webp`,
        mime_type: 'image/webp',
        width: 1200,
        height: 1500,
        checksum_sha256: 'mock-hash',
        alt_text: input.alt_text || null,
        is_decorative: !input.alt_text,
        public_url: input.public_url || '/assets/prototipo_zaven.jpeg'
      }
    };

    this.setItem(KEYS.MEDIA, [...allMedia, newMedia]);
    return newMedia;
  }

  public static setCoverImage(productCodeOrId: string | number, mediaId: number, colorCode: string): void {
    const productId = this.resolveProductId(productCodeOrId);
    const allMedia = this.getItem<ProductMediaDetail[]>(KEYS.MEDIA, []);
    const updatedMedia = allMedia.map(m => {
      if (m.product_id === productId && m.color_code === colorCode) {
        const isCover = m.id === mediaId;
        return { ...m, is_cover: isCover, role: isCover ? 'cover' : 'gallery' };
      }
      return m;
    });
    this.setItem(KEYS.MEDIA, updatedMedia);
  }

  public static deleteMedia(productCodeOrId: string | number, mediaId: number): void {
    const productId = this.resolveProductId(productCodeOrId);
    let allMedia = this.getItem<ProductMediaDetail[]>(KEYS.MEDIA, []);
    allMedia = allMedia.filter(m => !(m.product_id === productId && m.id === mediaId));
    this.setItem(KEYS.MEDIA, allMedia);
  }

  // --- Guías de Tallas ---
  public static getSizeCharts(): SizeChart[] {
    this.initialize();
    return this.getItem<SizeChart[]>(KEYS.SIZE_CHARTS, []);
  }

  public static getSizeChart(chartId: number): SizeChart | null {
    return this.getSizeCharts().find(c => c.id === chartId) || null;
  }

  public static createSizeChart(input: SizeChartCreateInput): SizeChart {
    this.initialize();
    const charts = this.getSizeCharts();
    const newId = charts.length > 0 ? Math.max(...charts.map(c => c.id)) + 1 : 1;
    const newChart: SizeChart = {
      id: newId,
      code: `SC-${newId}`,
      name: input.name.trim(),
      tolerance_cm: input.tolerance_cm ?? null,
      notes: input.notes?.trim() ?? null,
      measurements: input.measurements.map((m, idx) => ({
        id: idx + 1,
        chart_id: newId,
        size_code: m.size_code.toUpperCase(),
        width_cm: m.width_cm,
        chest_cm: m.width_cm,
        length_cm: m.length_cm
      }))
    };
    this.setItem(KEYS.SIZE_CHARTS, [...charts, newChart]);
    this.recordAudit('size_charts', String(newId), 'INSERT', null, newChart as unknown as Record<string, unknown>);
    return newChart;
  }

  public static updateSizeChartMeasurements(chartId: number, measurements: MeasurementInput[]): SizeChart {
    this.initialize();
    const charts = this.getSizeCharts();
    const idx = charts.findIndex(c => c.id === chartId);
    if (idx === -1) {
      throw { error: { code: 'not_found', message: `Guía de tallas ${chartId} no encontrada.` }, request_id: 'demo' };
    }
    const chart = charts[idx];
    const updatedMeasurements = measurements.map((m, mIdx) => ({
      id: mIdx + 1,
      chart_id: chartId,
      size_code: m.size_code.toUpperCase(),
      width_cm: m.width_cm,
      chest_cm: m.width_cm,
      length_cm: m.length_cm
    }));
    const updatedChart: SizeChart = {
      ...chart,
      measurements: updatedMeasurements
    };
    charts[idx] = updatedChart;
    this.setItem(KEYS.SIZE_CHARTS, charts);
    this.recordAudit('size_charts', String(chartId), 'UPDATE', chart as unknown as Record<string, unknown>, updatedChart as unknown as Record<string, unknown>);
    return updatedChart;
  }

  // --- Inventario y Movimientos ---
  public static getInventoryLevels(): InventoryLevel[] {
    this.initialize();
    return this.getItem<InventoryLevel[]>(KEYS.INVENTORY_LEVELS, []);
  }

  public static getMovements(sku?: string): InventoryMovement[] {
    this.initialize();
    const all = this.getItem<InventoryMovement[]>(KEYS.MOVEMENTS, []);
    return sku ? all.filter(m => m.sku === sku) : all;
  }

  public static addMovement(input: MovementCreateInput): { movement: InventoryMovement; new_on_hand: number } {
    if (!input.quantity_delta || input.quantity_delta === 0) {
      throw { error: { code: 'invalid_movement', message: 'La cantidad delta no puede ser cero.' }, request_id: 'demo' };
    }

    const validReasons = ['initial_stock', 'restock', 'adjustment', 'write_off', 'cart_confirm', 'cart_cancel'];
    if (!input.reason || !validReasons.includes(input.reason)) {
      throw { error: { code: 'invalid_movement', message: 'Motivo contable no válido.' }, request_id: 'demo' };
    }

    if (((input.reason === 'initial_stock' || input.reason === 'restock' || input.reason === 'cart_cancel') && input.quantity_delta < 0) ||
        ((input.reason === 'write_off' || input.reason === 'cart_confirm') && input.quantity_delta > 0)) {
      throw { error: { code: 'invalid_movement', message: 'El signo de la cantidad no corresponde al motivo.' }, request_id: 'demo' };
    }

    const levels = this.getInventoryLevels();
    const levelIdx = levels.findIndex(l =>
      (input.variant_id && l.variant_id === input.variant_id) ||
      (input.sku && l.sku === input.sku)
    );
    if (levelIdx === -1) {
      throw { error: { code: 'unknown_reference', message: 'Variante de inventario no encontrada' }, request_id: 'demo' };
    }

    const currentLevel = levels[levelIdx];
    const projectedStock = currentLevel.on_hand + input.quantity_delta;

    // Control estricto de saldo no negativo (R-12 / FR-012)
    if (projectedStock < 0) {
      const err: ApiResponseError = {
        error: {
          code: 'insufficient_stock',
          message: `El movimiento de ${input.quantity_delta} unidades resultaría en un saldo negativo (${projectedStock}). Existencia actual: ${currentLevel.on_hand}.`
        },
        request_id: `req_demo_inv_${Date.now()}`
      };
      throw err;
    }

    const movements = this.getMovements();
    const newMovement: InventoryMovement = {
      id: Date.now(),
      variant_id: input.variant_id,
      sku: currentLevel.sku,
      quantity_delta: input.quantity_delta,
      reason: input.reason,
      notes: input.notes || null,
      created_by: 'demo@zaven.co',
      created_at: new Date().toISOString()
    };

    this.setItem(KEYS.MOVEMENTS, [newMovement, ...movements]);

    // Actualizar saldo derivado
    const updatedLevel: InventoryLevel = {
      ...currentLevel,
      on_hand: projectedStock,
      is_low_stock: projectedStock <= currentLevel.low_stock_threshold
    };
    this.setItem(KEYS.INVENTORY_LEVELS, levels.map((l, i) => i === levelIdx ? updatedLevel : l));

    this.recordAudit('inventory_movements', String(newMovement.id), 'INSERT', null, newMovement as unknown as Record<string, unknown>);
    return { movement: newMovement, new_on_hand: projectedStock };
  }

  // --- Interesados y Habeas Data ---
  public static getLaunchList(
    collectionSlug: string,
    status: 'active' | 'pending' | 'all' = 'active'
  ): LaunchListRow[] {
    this.initialize();
    void collectionSlug;
    const rows = this.getItem<LaunchListRow[]>(KEYS.LEADS, []);
    if (status === 'all') return rows;
    return rows.filter((row) => (row.status ?? 'active') === status);
  }

  public static anonymizeLead(publicId: string): AnonymizeResponse {
    const leads = this.getItem<LaunchListRow[]>(KEYS.LEADS, []);
    const idx = leads.findIndex(l => l.public_id === publicId);
    if (idx === -1) {
      throw { error: { code: 'not_found', message: 'Interesado no encontrado' }, request_id: 'demo' };
    }

    const current = leads[idx];
    const updatedLead: LaunchListRow = {
      ...current,
      email: `anonimo_${publicId.substring(0, 8)}@anon.zaven.co`,
      full_name: '[TITULAR SUPRIMIDO]'
    };
    this.setItem(KEYS.LEADS, leads.map((l, i) => i === idx ? updatedLead : l));

    this.recordAudit('leads', publicId, 'UPDATE', { email: '[REDACTADO]', full_name: '[REDACTADO]' }, { anonymized: true });

    return {
      success: true,
      public_id: publicId,
      anonymized_at: new Date().toISOString()
    };
  }

  // --- Auditoría ---
  public static getAuditLog(filters?: { table?: string; action?: string; actor?: string; limit?: number; offset?: number }): ChangeLogEntry[] {
    this.initialize();
    let logs = this.getItem<ChangeLogEntry[]>(KEYS.AUDIT, []);
    if (filters?.table) {
      logs = logs.filter(l => l.table_name === filters.table);
    }
    if (filters?.action) {
      logs = logs.filter(l => l.action === filters.action);
    }
    if (filters?.actor) {
      const q = filters.actor.toLowerCase().trim();
      logs = logs.filter(l => l.actor.toLowerCase().includes(q));
    }
    const offset = filters?.offset || 0;
    const limit = filters?.limit || 50;
    return logs.slice(offset, offset + limit);
  }

  // --- Colores ---
  public static getColors(options?: { is_active?: boolean }): Color[] {
    this.initialize();
    let colors = this.getItem<Color[]>(KEYS.COLORS, []);
    if (!colors.length && !sessionStorage.getItem(KEYS.COLORS)) {
      colors = [...INITIAL_COLORS];
      this.setItem(KEYS.COLORS, colors);
    }
    if (options?.is_active !== undefined) {
      colors = colors.filter(c => c.is_active === options.is_active);
    }
    return colors.toSorted((a, b) => a.name.localeCompare(b.name, 'es'));
  }

  public static createColor(input: ColorCreateInput): Color {
    this.initialize();
    const code = (input.code || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{2,4}$/.test(code)) {
      throw { error: { code: 'validation_error', message: 'El código debe tener entre 2 y 4 caracteres alfanuméricos en mayúsculas.' }, request_id: 'demo' };
    }

    const name = (input.name || '').trim();
    if (!name || name.length > 60) {
      throw { error: { code: 'validation_error', message: 'El nombre comercial debe tener entre 1 y 60 caracteres.' }, request_id: 'demo' };
    }

    let hex = (input.hex_code || '').trim().toUpperCase();
    if (!hex.startsWith('#')) hex = '#' + hex;
    if (!/^#[0-9A-F]{6}$/.test(hex)) {
      throw { error: { code: 'validation_error', message: 'El código HEX debe tener formato #RRGGBB en mayúsculas.' }, request_id: 'demo' };
    }

    const colors = this.getItem<Color[]>(KEYS.COLORS, [...INITIAL_COLORS]);
    const duplicate = colors.find(c => c.code === code || c.name.toLowerCase() === name.toLowerCase());
    if (duplicate) {
      const err: ApiResponseError = {
        error: {
          code: 'color_already_exists',
          message: 'Ya existe un color registrado con el código o nombre especificado.'
        },
        request_id: `req_demo_col_${Date.now()}`
      };
      throw err;
    }

    const newColor: Color = {
      code,
      name,
      hex_code: hex,
      is_active: true
    };

    this.setItem(KEYS.COLORS, [...colors, newColor]);
    this.recordAudit('colors', newColor.code, 'INSERT', null, newColor as unknown as Record<string, unknown>);
    return newColor;
  }

  public static updateColor(code: string, updates: ColorPatchInput): Color {
    this.initialize();
    const colors = this.getItem<Color[]>(KEYS.COLORS, [...INITIAL_COLORS]);
    const targetCode = (code || '').trim().toUpperCase();
    const idx = colors.findIndex(c => c.code === targetCode);
    if (idx === -1) {
      throw { error: { code: 'not_found', message: 'Color no encontrado' }, request_id: 'demo' };
    }

    const current = { ...colors[idx] };
    const oldValues = { ...current };

    if (updates.name !== undefined) {
      const name = updates.name.trim();
      if (!name || name.length > 60) {
        throw { error: { code: 'validation_error', message: 'El nombre debe tener entre 1 y 60 caracteres.' }, request_id: 'demo' };
      }
      const duplicate = colors.find(c => c.code !== targetCode && c.name.toLowerCase() === name.toLowerCase());
      if (duplicate) {
        throw {
          error: {
            code: 'color_already_exists',
            message: 'Ya existe otro color registrado con el nombre especificado.'
          },
          request_id: `req_demo_col_${Date.now()}`
        };
      }
      current.name = name;
    }

    if (updates.hex_code !== undefined) {
      let hex = updates.hex_code.trim().toUpperCase();
      if (!hex.startsWith('#')) hex = '#' + hex;
      if (!/^#[0-9A-F]{6}$/.test(hex)) {
        throw { error: { code: 'validation_error', message: 'El código HEX debe tener formato #RRGGBB en mayúsculas.' }, request_id: 'demo' };
      }
      current.hex_code = hex;
    }

    if (updates.is_active !== undefined) {
      current.is_active = Boolean(updates.is_active);
    }

    this.setItem(KEYS.COLORS, colors.map((c, i) => i === idx ? current : c));
    this.recordAudit('colors', targetCode, 'UPDATE', oldValues as unknown as Record<string, unknown>, current as unknown as Record<string, unknown>);
    return current;
  }

  public static deleteColor(code: string): void {
    this.initialize();
    const colors = this.getItem<Color[]>(KEYS.COLORS, [...INITIAL_COLORS]);
    const targetCode = (code || '').trim().toUpperCase();
    const idx = colors.findIndex(c => c.code === targetCode);
    if (idx === -1) {
      throw { error: { code: 'not_found', message: 'Color no encontrado' }, request_id: 'demo' };
    }

    // Comprobar dependencias en variantes y medios
    const variants = this.getItem<ProductVariant[]>(KEYS.VARIANTS, []);
    const media = this.getItem<ProductMediaDetail[]>(KEYS.MEDIA, []);

    const hasVariants = variants.some(v => v.color_code === targetCode);
    const hasMedia = media.some(m => m.color_code === targetCode);

    if (hasVariants || hasMedia) {
      const dependentTables: string[] = [];
      if (hasVariants) dependentTables.push('product_variants');
      if (hasMedia) dependentTables.push('product_media');

      const err: ApiResponseError = {
        error: {
          code: 'color_has_dependencies',
          message: 'No se puede eliminar el color porque está vinculado a variantes o imágenes existentes. Inactívelo en su lugar.',
          details: {
            color_code: targetCode,
            dependent_tables: dependentTables
          }
        },
        request_id: `req_demo_col_${Date.now()}`
      };
      throw err;
    }

    const removed = colors[idx];
    this.setItem(KEYS.COLORS, colors.filter((_, i) => i !== idx));
    this.recordAudit('colors', targetCode, 'DELETE', removed as unknown as Record<string, unknown>, null);
  }

  // --- Catálogos Dinámicos ---
  private static getCatalogKey(catalog: ReferenceCatalogSlug): string {
    switch (catalog) {
      case 'categories': return KEYS.CATEGORIES;
      case 'fit-types': return KEYS.FIT_TYPES;
      case 'print-techniques': return KEYS.PRINT_TECHNIQUES;
      case 'fabric-compositions': return KEYS.FABRIC_COMPOSITIONS;
      default:
        throw { error: { code: 'catalog_not_found', message: `Catálogo '${catalog}' no reconocido.` }, request_id: 'demo' };
    }
  }

  public static getReferenceCatalog(catalog: ReferenceCatalogSlug, isActive?: boolean): ReferenceItem[] {
    this.initialize();
    const key = this.getCatalogKey(catalog);
    let items = this.getItem<ReferenceItem[]>(key, []);
    if (isActive !== undefined) {
      items = items.filter(it => it.is_active === isActive);
    }
    return [...items];
  }

  public static createReferenceItem(catalog: ReferenceCatalogSlug, input: ReferenceItemCreateInput): ReferenceItem {
    this.initialize();
    const key = this.getCatalogKey(catalog);
    const items = this.getItem<ReferenceItem[]>(key, []);

    if (items.some(i => i.code.toLowerCase() === input.code.toLowerCase())) {
      throw { error: { code: 'reference_code_exists', message: `El código '${input.code}' ya existe en el catálogo.` }, request_id: 'demo' };
    }
    if (items.some(i => i.name.toLowerCase() === input.name.toLowerCase())) {
      throw { error: { code: 'reference_name_exists', message: `El nombre '${input.name}' ya existe en el catálogo.` }, request_id: 'demo' };
    }

    const maxId = items.reduce((max, it) => Math.max(max, it.id || 0), 0);
    const newItem: ReferenceItem = {
      id: maxId + 1,
      code: input.code,
      name: input.name,
      is_active: input.is_active !== undefined ? input.is_active : true,
      sort_order: input.sort_order ?? (catalog === 'categories' ? items.length + 1 : null),
      updated_at: new Date().toISOString()
    };

    this.setItem(key, [...items, newItem]);
    return newItem;
  }

  public static patchReferenceItem(catalog: ReferenceCatalogSlug, id: number, input: ReferenceItemPatchInput): ReferenceItem {
    this.initialize();
    const key = this.getCatalogKey(catalog);
    const items = this.getItem<ReferenceItem[]>(key, []);
    const idx = items.findIndex(it => it.id === id);
    if (idx === -1) {
      throw { error: { code: 'reference_item_not_found', message: `Elemento de referencia #${id} no encontrado en '${catalog}'.` }, request_id: 'demo' };
    }

    if (input.name && items.some(i => i.id !== id && i.name.toLowerCase() === input.name!.toLowerCase())) {
      throw { error: { code: 'reference_name_exists', message: `El nombre '${input.name}' ya existe en el catálogo.` }, request_id: 'demo' };
    }

    const current = items[idx];
    const updated: ReferenceItem = {
      ...current,
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.is_active !== undefined ? { is_active: input.is_active } : {}),
      ...(input.sort_order !== undefined ? { sort_order: input.sort_order } : {}),
      updated_at: new Date().toISOString()
    };

    items[idx] = updated;
    this.setItem(key, items);
    return updated;
  }

  public static resetColors(): void {
    if (!this.isBrowser()) return;
    this.setItem(KEYS.COLORS, [...INITIAL_COLORS]);
  }

  public static getStorefrontSettings(): StorefrontSettingsResponse {
    this.initialize();
    const defaults = buildInitialStorefrontSettings();
    const stored = this.getItem<StorefrontSettingsResponse>(KEYS.STOREFRONT_SETTINGS, defaults);
    let patched = false;
    for (const [k, defSec] of Object.entries(defaults.sections)) {
      const key = k as StorefrontSectionKey;
      if (!stored.sections[key]) {
        stored.sections[key] = structuredClone(defSec);
        patched = true;
      }
    }
    if (patched) {
      stored.has_any_pending_draft = Object.values(stored.sections).some(s => s.has_pending_draft);
      this.setItem(KEYS.STOREFRONT_SETTINGS, stored);
    }
    return stored;
  }

  public static getStorefrontSection(sectionKey: StorefrontSectionKey): StorefrontSectionSettings {
    const settings = this.getStorefrontSettings();
    return settings.sections[sectionKey];
  }

  public static getStorefrontContent(): PublicStorefrontContent {
    this.initialize();
    const settings = this.getStorefrontSettings();
    const content = {} as PublicStorefrontContent;
    for (const [key, section] of Object.entries(settings.sections)) {
      (content as any)[key] = section.published_payload;
    }
    if (content.hero) {
      if (!content.hero.cover_image_light) {
        content.hero.cover_image_light = content.hero.cover_image;
      }
      if (!content.hero.cover_image_dark) {
        content.hero.cover_image_dark = content.hero.cover_image;
      }
    }
    return content;
  }

  public static saveStorefrontDraft(
    sectionKey: StorefrontSectionKey,
    draftPayload: Record<string, unknown>,
    expectedRevisionId?: string
  ): StorefrontSectionSettings {
    this.initialize();
    const settings = this.getStorefrontSettings();
    const sec = settings.sections[sectionKey];
    if (!sec) {
      throw { error: { code: 'section_not_found', message: `Sección '${sectionKey}' no encontrada.` }, request_id: 'demo' };
    }

    if (expectedRevisionId && sec.revision_id !== expectedRevisionId) {
      throw { error: { code: 'concurrency_conflict', message: `Conflicto de concurrencia en '${sectionKey}'.` }, request_id: 'demo' };
    }

    const hasPending = JSON.stringify(draftPayload) !== JSON.stringify(sec.published_payload);
    const newRevisionId = '00000000-0000-0000-0000-' + Math.floor(Math.random() * 1000000000000).toString().padStart(12, '0');
    const now = new Date().toISOString();

    const updatedSec: StorefrontSectionSettings = {
      ...sec,
      draft_payload: draftPayload,
      has_pending_draft: hasPending,
      revision_id: newRevisionId,
      updated_at: now,
      updated_by: 'demo:admin',
    };

    settings.sections[sectionKey] = updatedSec;
    settings.has_any_pending_draft = Object.values(settings.sections).some(s => s.has_pending_draft);

    this.setItem(KEYS.STOREFRONT_SETTINGS, settings);
    return updatedSec;
  }

  public static getStorefrontPreflight(sectionKey?: StorefrontSectionKey | null): StorefrontPreflightAuditResponse {
    this.initialize();
    const settings = this.getStorefrontSettings();
    const sections = settings.sections as Record<string, any>;
    const diffs: SectionDiffItem[] = [];
    const sectionsWithChanges: string[] = [];

    const sectionKeys = Object.keys(sections) as StorefrontSectionKey[];
    for (const key of sectionKeys) {
      const sec = sections[key];
      const draft = sec?.draft_payload || {};
      const pub = sec?.published_payload || {};
      const allKeys = Array.from(new Set([...Object.keys(draft), ...Object.keys(pub)]));
      const changedFields = allKeys.filter(k => JSON.stringify(draft[k]) !== JSON.stringify(pub[k]));
      const hasChanges = changedFields.length > 0;
      if (hasChanges) {
        sectionsWithChanges.push(key);
      }
      diffs.push({
        section_key: key,
        changed_fields: changedFields,
        has_changes: hasChanges,
      });
    }

    const checklist: PreflightCheckItem[] = [
      {
        section_key: 'branding',
        rule_id: 'CHK-BRAND-01',
        title: 'Logotipos Dark y Light Configurados',
        description: 'Las 6 variantes de logotipo cuentan con URL válida y texto alternativo.',
        passed: Boolean(
          sections.branding?.draft_payload?.header_logo_dark?.public_url &&
          sections.branding?.draft_payload?.header_logo_light?.public_url
        ),
        error_message: null,
      },
      {
        section_key: 'hero',
        rule_id: 'CHK-HERO-02',
        title: 'Integridad Editorial del Hero',
        description: 'Título comercial de autor, bajada explicativa y botón de llamado a la acción completos.',
        passed: Boolean(
          (sections.hero?.draft_payload?.title?.length || 0) >= 5 &&
          (sections.hero?.draft_payload?.lead?.length || 0) >= 10
        ),
        error_message: null,
      },
      {
        section_key: 'tagline',
        rule_id: 'CHK-TAG-03',
        title: 'Manifiesto de Marca (Tagline Reveal)',
        description: 'Frase editorial declarativa de marca y palabras clave.',
        passed: Boolean(
          (sections.tagline?.draft_payload?.quote?.length || 0) >= 10 &&
          (sections.tagline?.draft_payload?.label?.length || 0) >= 3
        ),
        error_message: null,
      },
      {
        section_key: 'benefits',
        rule_id: 'CHK-BEN-04',
        title: 'Pilares de Valor y Beneficios',
        description: 'Entre 1 y 4 tarjetas de valor explicativas.',
        passed: Boolean(
          Array.isArray(sections.benefits?.draft_payload?.items || sections.benefits?.draft_payload?.cards) &&
          (sections.benefits?.draft_payload?.items || sections.benefits?.draft_payload?.cards).length >= 1
        ),
        error_message: null,
      },
      {
        section_key: 'how_it_works',
        rule_id: 'CHK-HOW-05',
        title: 'Pasos Secuenciales del Proceso',
        description: 'Secuencia exacta de 3 pasos numerados.',
        passed: Boolean(
          Array.isArray(sections.how_it_works?.draft_payload?.steps) &&
          sections.how_it_works.draft_payload.steps.length === 3
        ),
        error_message: null,
      },
      {
        section_key: 'drop_gallery',
        rule_id: 'CHK-DROP-06',
        title: 'Pasillo Editorial Drop Gallery 3D',
        description: 'Encabezados de sección y textos guía de interacción.',
        passed: Boolean((sections.drop_gallery?.draft_payload?.title?.length || 0) >= 3),
        error_message: null,
      },
      {
        section_key: 'social_proof',
        rule_id: 'CHK-SOC-07',
        title: 'Prueba Social y Estadísticas',
        description: 'Métricas cuantificables de impacto y testimonios.',
        passed: Boolean(
          Array.isArray(sections.social_proof?.draft_payload?.stats) &&
          sections.social_proof.draft_payload.stats.length >= 1
        ),
        error_message: null,
      },
      {
        section_key: 'faq',
        rule_id: 'CHK-FAQ-08',
        title: 'Preguntas Frecuentes y SEO FAQPage',
        description: 'Al menos una pregunta publicada para sincronizar datos Schema.org.',
        passed: Boolean(
          Array.isArray(sections.faq?.draft_payload?.items) &&
          sections.faq.draft_payload.items.length >= 1 &&
          sections.faq.draft_payload.items.every((i: any) => i.question && i.answer)
        ),
        error_message: null,
      },
      {
        section_key: 'final_cta',
        rule_id: 'CHK-CTA-09',
        title: 'Llamado a la Acción de Cierre y Garantías',
        description: 'Encabezado de conversión, destino comercial y formulario.',
        passed: Boolean((sections.final_cta?.draft_payload?.title?.length || 0) >= 5),
        error_message: null,
      },
      {
        section_key: 'seo',
        rule_id: 'CHK-SEO-10',
        title: 'Metadatos para Buscadores (SEO)',
        description: 'Título SEO (máx. 100 car.) y descripción SEO (máx. 220 car.) completos y sin saltos de línea para buscadores y redes sociales.',
        passed: (() => {
          const seoTitle = sections.seo?.draft_payload?.title;
          const seoDesc = sections.seo?.draft_payload?.description;
          const validTitle =
            typeof seoTitle === 'string' &&
            seoTitle.trim().length >= 1 &&
            seoTitle.trim().length <= 100 &&
            !/[\r\n]/.test(seoTitle);
          const validDesc =
            typeof seoDesc === 'string' &&
            seoDesc.trim().length >= 1 &&
            seoDesc.trim().length <= 220 &&
            !/[\r\n]/.test(seoDesc);
          return validTitle && validDesc;
        })(),
        error_message: (() => {
          const seoTitle = sections.seo?.draft_payload?.title;
          const seoDesc = sections.seo?.draft_payload?.description;
          const validTitle =
            typeof seoTitle === 'string' &&
            seoTitle.trim().length >= 1 &&
            seoTitle.trim().length <= 100 &&
            !/[\r\n]/.test(seoTitle);
          const validDesc =
            typeof seoDesc === 'string' &&
            seoDesc.trim().length >= 1 &&
            seoDesc.trim().length <= 220 &&
            !/[\r\n]/.test(seoDesc);
          return validTitle && validDesc
            ? null
            : 'Título SEO (1–100 car.) y Descripción SEO (1–220 car.) deben estar completos y sin saltos de línea.';
        })(),
      },
    ];

    if (sectionKey) {
      const filteredChecklist = checklist.filter(c => c.section_key === sectionKey);
      const hasTargetChanges = sectionsWithChanges.includes(sectionKey);
      const canPublish = hasTargetChanges && filteredChecklist.every(c => c.passed);
      return {
        can_publish: canPublish,
        total_requirements: filteredChecklist.length,
        passed_requirements: filteredChecklist.filter(c => c.passed).length,
        sections_with_changes: hasTargetChanges ? [sectionKey] : [],
        checklist: filteredChecklist,
        diffs: diffs.filter(d => d.section_key === sectionKey),
      };
    }

    const canPublish = sectionsWithChanges.length > 0 && checklist.every(c => c.passed);
    return {
      can_publish: canPublish,
      total_requirements: checklist.length,
      passed_requirements: checklist.filter(c => c.passed).length,
      sections_with_changes: sectionsWithChanges,
      checklist,
      diffs,
    };
  }

  public static publishStorefront(sectionKey?: StorefrontSectionKey | null): StorefrontSettingsResponse {
    this.initialize();
    const settings = this.getStorefrontSettings();
    const now = new Date().toISOString();
    const newRevisionId = '00000000-0000-0000-0000-' + Math.floor(Math.random() * 1000000000000).toString().padStart(12, '0');

    if (sectionKey) {
      const sec = settings.sections[sectionKey];
      if (sec) {
        settings.sections[sectionKey] = {
          ...sec,
          published_payload: structuredClone(sec.draft_payload),
          has_pending_draft: false,
          revision_id: newRevisionId,
          published_at: now,
          published_by: 'demo:admin',
          updated_at: now,
          updated_by: 'demo:admin',
        };
      }
    } else {
      for (const [k, sec] of Object.entries(settings.sections)) {
        if (sec.has_pending_draft) {
          settings.sections[k as StorefrontSectionKey] = {
            ...sec,
            published_payload: structuredClone(sec.draft_payload),
            has_pending_draft: false,
            revision_id: newRevisionId,
            published_at: now,
            published_by: 'demo:admin',
            updated_at: now,
            updated_by: 'demo:admin',
          };
        }
      }
    }

    settings.has_any_pending_draft = Object.values(settings.sections).some(s => s.has_pending_draft);
    this.setItem(KEYS.STOREFRONT_SETTINGS, settings);
    return settings;
  }

  public static discardStorefrontDraft(sectionKey?: StorefrontSectionKey | null): StorefrontSettingsResponse {
    this.initialize();
    const settings = this.getStorefrontSettings();
    const now = new Date().toISOString();
    const newRevisionId = '00000000-0000-0000-0000-' + Math.floor(Math.random() * 1000000000000).toString().padStart(12, '0');

    if (sectionKey) {
      const sec = settings.sections[sectionKey];
      if (sec) {
        settings.sections[sectionKey] = {
          ...sec,
          draft_payload: structuredClone(sec.published_payload),
          has_pending_draft: false,
          revision_id: newRevisionId,
          updated_at: now,
          updated_by: 'demo:admin',
        };
      }
    } else {
      for (const [k, sec] of Object.entries(settings.sections)) {
        if (sec.has_pending_draft) {
          settings.sections[k as StorefrontSectionKey] = {
            ...sec,
            draft_payload: structuredClone(sec.published_payload),
            has_pending_draft: false,
            revision_id: newRevisionId,
            updated_at: now,
            updated_by: 'demo:admin',
          };
        }
      }
    }

    settings.has_any_pending_draft = Object.values(settings.sections).some(s => s.has_pending_draft);
    this.setItem(KEYS.STOREFRONT_SETTINGS, settings);
    return settings;
  }

  // --- Storefront Pages CMS (034) ---
  private static generateDemoUuid(): string {
    return '00000000-0000-4000-8000-' + Math.floor(Math.random() * 1000000000000).toString().padStart(12, '0');
  }

  private static normalizeDemoColombianMobile(raw: string): string {
    const trimmed = (raw || '').trim();
    if (!trimmed || trimmed.length > 20 || !/^\+?[0-9 \-]+$/.test(trimmed)) {
      throw {
        error: {
          code: 'invalid_colombian_mobile_phone',
          message: 'Ingrese un teléfono móvil colombiano válido de 10 dígitos iniciando en 3 o con prefijo +57.',
        },
        request_id: 'demo',
      };
    }
    const digits = trimmed.replace(/\D/g, '');
    if (trimmed.startsWith('+')) {
      if (digits.length === 12 && digits.startsWith('573')) return digits;
      throw {
        error: {
          code: 'invalid_colombian_mobile_phone',
          message: 'Con prefijo internacional debe usar +57 seguido de 10 dígitos móviles colombianos iniciando en 3.',
        },
        request_id: 'demo',
      };
    }
    if (digits.length === 10 && digits.startsWith('3')) return `57${digits}`;
    if (digits.length === 12 && digits.startsWith('573')) return digits;
    throw {
      error: {
        code: 'invalid_colombian_mobile_phone',
        message: 'El número telefónico debe ser un móvil colombiano de 10 dígitos iniciando en 3 o con prefijo +57.',
      },
      request_id: 'demo',
    };
  }

  private static validateDemoIsoDate(raw: string): void {
    const trimmed = (raw || '').trim();
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
    if (!match) {
      throw {
        error: { code: 'invalid_legal_date', message: 'La fecha legal debe usar formato AAAA-MM-DD.' },
        request_id: 'demo',
      };
    }
    const y = Number.parseInt(match[1], 10);
    const m = Number.parseInt(match[2], 10);
    const d = Number.parseInt(match[3], 10);
    const probe = new Date(Date.UTC(y, m - 1, d));
    if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== m - 1 || probe.getUTCDate() !== d) {
      throw {
        error: { code: 'invalid_legal_date', message: `La fecha '${trimmed}' no es una fecha calendario válida.` },
        request_id: 'demo',
      };
    }
  }

  private static validateDemoLegalLinks(raw: string): void {
    let i = 0;
    const n = raw.length;
    while (i < n) {
      if (raw[i] === '`') {
        const end = raw.indexOf('`', i + 1);
        i = end !== -1 ? end + 1 : i + 1;
        continue;
      }
      if (raw[i] === '[') {
        const closeBracket = raw.indexOf(']', i + 1);
        if (closeBracket !== -1 && closeBracket + 1 < n && raw[closeBracket + 1] === '(') {
          const closeParen = raw.indexOf(')', closeBracket + 2);
          if (closeParen !== -1) {
            const label = raw.slice(i + 1, closeBracket).trim();
            const dest = raw.slice(closeBracket + 2, closeParen).trim();
            if (label && !validateSafeLinkDestination(dest)) {
              throw {
                error: { code: 'invalid_link_destination', message: `Destino de enlace no permitido: ${dest}` },
                request_id: 'demo',
              };
            }
            i = closeParen + 1;
            continue;
          }
        }
      }
      i += 1;
    }
  }

  private static validateDemoPagePayload<K extends StorefrontPageKey>(
    pageKey: K,
    payload: StorefrontPagePayloadMap[K]
  ): StorefrontPagePayloadMap[K] {
    const clone = JSON.parse(JSON.stringify(payload)) as StorefrontPagePayloadMap[K];

    if (pageKey === 'nosotros') {
      const about = clone as AboutPagePayload;
      if (!about.seo?.title?.trim() || !about.seo?.description?.trim() || !about.hero?.title?.trim()) {
        throw {
          error: { code: 'validation_error', message: 'Los campos obligatorios de SEO y encabezado en Nosotros no pueden estar vacíos.' },
          request_id: 'demo',
        };
      }
      if (!Array.isArray(about.story?.paragraphs) || about.story.paragraphs.length < 1 || about.story.paragraphs.length > 6) {
        throw {
          error: { code: 'validation_error', message: 'Nosotros requiere entre 1 y 6 párrafos narrativos.' },
          request_id: 'demo',
        };
      }
      if (!Array.isArray(about.ethics?.pillars) || about.ethics.pillars.length < 1 || about.ethics.pillars.length > 6) {
        throw {
          error: { code: 'validation_error', message: 'Nosotros requiere entre 1 y 6 pilares éticos.' },
          request_id: 'demo',
        };
      }
      if (!validateSafeLinkDestination(about.cta?.primary_button?.destination || '')) {
        throw {
          error: { code: 'invalid_link_destination', message: 'El botón primario de Nosotros tiene un destino no permitido.' },
          request_id: 'demo',
        };
      }
      if (about.cta?.secondary_button?.label?.trim()) {
        if (!validateSafeLinkDestination(about.cta.secondary_button.destination || '')) {
          throw {
            error: { code: 'invalid_link_destination', message: 'El botón secundario de Nosotros requiere un destino seguro válido.' },
            request_id: 'demo',
          };
        }
      }
    } else if (pageKey === 'contacto') {
      const contact = clone as ContactPagePayload;
      contact.whatsapp.phone_e164 = this.normalizeDemoColombianMobile(contact.whatsapp.phone_display);
      if (!Array.isArray(contact.secondary_channels) || contact.secondary_channels.length < 1 || contact.secondary_channels.length > 6) {
        throw {
          error: { code: 'validation_error', message: 'Debe existir entre 1 y 6 canales secundarios en Contacto.' },
          request_id: 'demo',
        };
      }
      for (const ch of contact.secondary_channels) {
        if (!validateEmail254(ch.email)) {
          throw {
            error: { code: 'invalid_email', message: `Correo electrónico inválido: ${ch.email}` },
            request_id: 'demo',
          };
        }
        if (ch.shortcut_label?.trim() && !validateSafeLinkDestination(ch.shortcut_destination || '')) {
          throw {
            error: { code: 'invalid_link_destination', message: `Destino de acceso rápido no permitido en '${ch.title}'.` },
            request_id: 'demo',
          };
        }
        if (ch.shortcut_destination?.trim() && !validateSafeLinkDestination(ch.shortcut_destination)) {
          throw {
            error: { code: 'invalid_link_destination', message: `Destino de acceso rápido no permitido en '${ch.title}'.` },
            request_id: 'demo',
          };
        }
      }
      if (contact.info_card?.visible && (!contact.info_card.title?.trim() || !contact.info_card.text?.trim())) {
        throw {
          error: { code: 'missing_conditional_field', message: 'La tarjeta informativa requiere título y texto cuando está visible.' },
          request_id: 'demo',
        };
      }
    } else if (pageKey === 'preguntas_frecuentes') {
      const faq = clone as FaqPagePayload;
      const seenAnchors = new Set<string>();
      if (!Array.isArray(faq.categories) || faq.categories.length < 1) {
        throw {
          error: { code: 'validation_error', message: 'Debe existir al menos una categoría de Preguntas Frecuentes.' },
          request_id: 'demo',
        };
      }
      for (const cat of faq.categories) {
        if (!Array.isArray(cat.items) || cat.items.length < 1) {
          throw {
            error: { code: 'validation_error', message: `La categoría '${cat.name}' debe contener al menos una pregunta.` },
            request_id: 'demo',
          };
        }
        if (cat.anchor_id) {
          if (!validateAnchorId(cat.anchor_id)) {
            throw {
              error: { code: 'invalid_anchor_id', message: `Ancla inválida o reservada: ${cat.anchor_id}` },
              request_id: 'demo',
            };
          }
          const lower = cat.anchor_id.toLowerCase();
          if (seenAnchors.has(lower)) {
            throw {
              error: { code: 'duplicate_anchor_id', message: `Ancla duplicada: ${cat.anchor_id}` },
              request_id: 'demo',
            };
          }
          seenAnchors.add(lower);
        }
      }
    } else if (pageKey === 'terminos_y_condiciones' || pageKey === 'politica_de_privacidad') {
      const legal = clone as LegalPagePayload;
      this.validateDemoIsoDate(legal.header?.last_updated_date || '');
      if (!Array.isArray(legal.sections) || legal.sections.length < 1 || legal.sections.length > 25) {
        throw {
          error: { code: 'validation_error', message: 'El documento legal debe contener entre 1 y 25 cláusulas.' },
          request_id: 'demo',
        };
      }
      const seenAnchors = new Set<string>();
      let retractoCount = 0;
      for (const sec of legal.sections) {
        const hasBody = (sec.paragraphs?.length || 0) > 0 || (sec.items?.length || 0) > 0;
        if (!hasBody) {
          throw {
            error: { code: 'empty_legal_section', message: `La cláusula '${sec.title}' debe contener al menos un párrafo o un ítem.` },
            request_id: 'demo',
          };
        }
        for (const p of sec.paragraphs || []) {
          this.validateDemoLegalLinks(p);
        }
        for (const item of sec.items || []) {
          this.validateDemoLegalLinks(item.content || '');
        }
        if (sec.anchor_id) {
          if (!validateAnchorId(sec.anchor_id)) {
            throw {
              error: { code: 'invalid_anchor_id', message: `Ancla inválida o reservada: ${sec.anchor_id}` },
              request_id: 'demo',
            };
          }
          const lower = sec.anchor_id.toLowerCase();
          if (seenAnchors.has(lower)) {
            throw {
              error: { code: 'duplicate_anchor_id', message: `Ancla duplicada: ${sec.anchor_id}` },
              request_id: 'demo',
            };
          }
          seenAnchors.add(lower);
        }
        if (pageKey === 'politica_de_privacidad' && sec.is_protected) {
          throw {
            error: { code: 'protected_section_violation', message: 'Política de Privacidad no admite secciones protegidas.' },
            request_id: 'demo',
          };
        }
        if (pageKey === 'terminos_y_condiciones') {
          if (sec.is_protected && sec.anchor_id !== 'retracto') {
            throw {
              error: { code: 'protected_section_violation', message: 'Solo la cláusula #retracto puede estar protegida.' },
              request_id: 'demo',
            };
          }
          if (sec.anchor_id === 'retracto') {
            retractoCount += 1;
            if (!sec.is_protected || !sec.title?.trim() || !hasBody) {
              throw {
                error: {
                  code: 'protected_section_violation',
                  message: 'La sección protegida Derecho de Retracto (#retracto) debe conservar su ancla, título y contenido.',
                },
                request_id: 'demo',
              };
            }
          }
        }
      }
      if (pageKey === 'terminos_y_condiciones' && retractoCount !== 1) {
        throw {
          error: {
            code: 'protected_section_violation',
            message: 'Términos y Condiciones debe incluir exactamente una sección protegida #retracto.',
          },
          request_id: 'demo',
        };
      }
    }

    return clone;
  }

  public static getStorefrontPages(): StorefrontPagesResponse {
    this.initialize();
    return this.getItem<StorefrontPagesResponse>(
      KEYS.STOREFRONT_PAGES,
      buildInitialStorefrontPagesSettings()
    );
  }

  public static getStorefrontPage<K extends StorefrontPageKey>(pageKey: K): StorefrontPageOut<K> {
    const all = this.getStorefrontPages();
    const page = all.pages[pageKey];
    if (!page) {
      throw { error: { code: 'not_found', message: `Página '${pageKey}' no encontrada.` }, request_id: 'demo' };
    }
    return page as StorefrontPageOut<K>;
  }

  public static getPublicStorefrontPages(): PublicStorefrontPagesOut {
    this.initialize();
    const all = this.getStorefrontPages();
    const pages = {
      nosotros: all.pages.nosotros.published_payload,
      contacto: all.pages.contacto.published_payload,
      preguntas_frecuentes: all.pages.preguntas_frecuentes.published_payload,
      politica_de_privacidad: all.pages.politica_de_privacidad.published_payload,
      terminos_y_condiciones: all.pages.terminos_y_condiciones.published_payload,
    };
    const officialPhone =
      pages.contacto?.whatsapp?.phone_e164 || DEFAULT_OFFICIAL_WHATSAPP_PHONE;
    const latestUpdate = Object.values(all.pages)
      .map((p) => p.updated_at)
      .sort()
      .pop() || new Date().toISOString();
    return {
      pages,
      official_whatsapp_phone: officialPhone,
      updated_at: latestUpdate,
    };
  }

  public static getPublicStorefrontPage<K extends StorefrontPageKey>(
    pageKey: K
  ): PublicStorefrontPageOut<K> {
    const all = this.getPublicStorefrontPages();
    const meta = this.getStorefrontPage(pageKey);
    return {
      page_key: pageKey,
      content: all.pages[pageKey],
      official_whatsapp_phone: all.official_whatsapp_phone,
      updated_at: meta.updated_at,
    };
  }

  public static saveStorefrontPageDraft<K extends StorefrontPageKey>(
    pageKey: K,
    draftPayload: StorefrontPagePayloadMap[K],
    expectedRevisionId: string
  ): StorefrontPageOut<K> {
    this.initialize();
    if (!expectedRevisionId) {
      throw {
        error: { code: 'missing_revision', message: 'expected_revision_id es obligatorio.' },
        request_id: 'demo',
      };
    }

    const cleaned = this.validateDemoPagePayload(pageKey, draftPayload);
    const all = this.getStorefrontPages();
    const existing = all.pages[pageKey];
    if (!existing) {
      throw { error: { code: 'not_found', message: `Página '${pageKey}' no encontrada.` }, request_id: 'demo' };
    }

    if (existing.revision_id !== expectedRevisionId) {
      throw {
        error: {
          code: 'concurrency_conflict',
          message: `Conflicto de concurrencia en '${pageKey}'. Otro operador guardó cambios más recientes.`,
          details: { page_key: pageKey, current_revision_id: existing.revision_id },
        },
        request_id: 'demo',
      };
    }

    const oldSnapshot = JSON.parse(JSON.stringify(existing)) as Record<string, unknown>;
    const hasPending = JSON.stringify(cleaned) !== JSON.stringify(existing.published_payload);
    const now = new Date().toISOString();
    const updated: StorefrontPageOut<K> = {
      ...existing,
      page_key: pageKey,
      draft_payload: cleaned,
      has_pending_draft: hasPending,
      revision_id: this.generateDemoUuid(),
      updated_at: now,
      updated_by: 'demo:admin',
    };

    (all.pages as Record<string, StorefrontPageOut>)[pageKey] = updated;
    all.has_any_pending_draft = Object.values(all.pages).some((p) => p.has_pending_draft);
    this.setItem(KEYS.STOREFRONT_PAGES, all);
    this.recordAudit(
      'storefront_pages',
      pageKey,
      'UPDATE',
      oldSnapshot,
      JSON.parse(JSON.stringify(updated)) as Record<string, unknown>
    );
    return updated;
  }

  public static getStorefrontPagesPreflight(
    pageKey?: StorefrontPageKey | null
  ): StorefrontPagesPreflightAuditOut {
    this.initialize();
    const all = this.getStorefrontPages();
    const keys: StorefrontPageKey[] = pageKey
      ? [pageKey]
      : [
          'nosotros',
          'contacto',
          'preguntas_frecuentes',
          'politica_de_privacidad',
          'terminos_y_condiciones',
        ];

    const labels: Record<StorefrontPageKey, [string, string, string]> = {
      nosotros: ['CHK-PAGE-ABOUT-01', 'Integridad Editorial de Nosotros', 'Metadatos SEO, historia, pilares y CTA válidos.'],
      contacto: ['CHK-PAGE-CONTACT-02', 'Canales Oficiales y WhatsApp de Contacto', 'Teléfono móvil colombiano oficial y canales válidos.'],
      preguntas_frecuentes: ['CHK-PAGE-FAQ-03', 'Centro de Ayuda y Categorías FAQ', 'Categorías no vacías con anclas únicas válidas.'],
      politica_de_privacidad: ['CHK-PAGE-PRIVACY-04', 'Política de Privacidad (Ley 1581)', 'Fecha válida, cláusulas y formato enriquecido seguro.'],
      terminos_y_condiciones: ['CHK-PAGE-TERMS-05', 'Términos y Condiciones y Cláusula #retracto', 'Cláusula protegida #retracto íntegra y formato seguro.'],
    };

    const checklist: PagePreflightCheckItem[] = [];
    const diffs: PageDiffItem[] = [];
    const pagesWithChanges: StorefrontPageKey[] = [];

    for (const k of keys) {
      const entry = all.pages[k];
      const draft = entry.draft_payload as unknown as Record<string, unknown>;
      const pub = entry.published_payload as unknown as Record<string, unknown>;
      const fieldKeys = Array.from(new Set([...Object.keys(draft), ...Object.keys(pub)])).sort();
      const changedFields = fieldKeys.filter((f) => JSON.stringify(draft[f]) !== JSON.stringify(pub[f]));
      const hasChanges = changedFields.length > 0;
      if (hasChanges) pagesWithChanges.push(k);
      diffs.push({ page_key: k, changed_fields: changedFields, has_changes: hasChanges });

      let passed = true;
      let errMsg: string | null = null;
      try {
        this.validateDemoPagePayload(k, entry.draft_payload);
      } catch (err: any) {
        passed = false;
        errMsg = err?.error?.message || 'Error de validación en borrador.';
      }
      const [ruleId, title, description] = labels[k];
      checklist.push({
        page_key: k,
        rule_id: ruleId,
        title,
        description,
        passed,
        error_message: errMsg,
      });
    }

    return {
      can_publish: pagesWithChanges.length > 0 && checklist.every((c) => c.passed),
      total_requirements: checklist.length,
      passed_requirements: checklist.filter((c) => c.passed).length,
      pages_with_changes: pagesWithChanges,
      checklist,
      diffs,
    };
  }

  public static publishStorefrontPages(input: {
    page_key?: StorefrontPageKey | null;
    expected_revision_id?: string | null;
    expected_revisions?: Partial<Record<StorefrontPageKey, string>> | null;
  }): StorefrontPagesResponse {
    this.initialize();
    const all = this.getStorefrontPages();
    const now = new Date().toISOString();

    if (input.page_key) {
      if (!input.expected_revision_id) {
        throw { error: { code: 'missing_revision', message: 'expected_revision_id es obligatorio.' }, request_id: 'demo' };
      }
      const entry = all.pages[input.page_key];
      if (entry.revision_id !== input.expected_revision_id) {
        throw {
          error: {
            code: 'concurrency_conflict',
            message: `Conflicto de concurrencia al publicar '${input.page_key}'.`,
            details: { page_key: input.page_key, current_revision_id: entry.revision_id },
          },
          request_id: 'demo',
        };
      }
      const cleaned = this.validateDemoPagePayload(input.page_key, entry.draft_payload);
      const oldSnapshot = JSON.parse(JSON.stringify(entry)) as Record<string, unknown>;
      const updated = {
        ...entry,
        draft_payload: cleaned,
        published_payload: JSON.parse(JSON.stringify(cleaned)),
        has_pending_draft: false,
        revision_id: this.generateDemoUuid(),
        published_at: now,
        published_by: 'demo:admin',
        updated_at: now,
        updated_by: 'demo:admin',
      };
      (all.pages as Record<string, StorefrontPageOut>)[input.page_key] = updated;
      this.recordAudit('storefront_pages', input.page_key, 'UPDATE', oldSnapshot, JSON.parse(JSON.stringify(updated)));
    } else {
      const revs = input.expected_revisions;
      if (!revs || Object.keys(revs).length === 0) {
        throw { error: { code: 'missing_revision', message: 'expected_revisions es obligatorio.' }, request_id: 'demo' };
      }
      const pendingKeys = (Object.keys(all.pages) as StorefrontPageKey[]).filter(
        (k) => all.pages[k].has_pending_draft
      );
      for (const k of pendingKeys) {
        if (revs[k] !== all.pages[k].revision_id) {
          throw {
            error: {
              code: 'concurrency_conflict',
              message: `Conflicto de concurrencia al publicar '${k}'.`,
              details: { page_key: k, current_revision_id: all.pages[k].revision_id },
            },
            request_id: 'demo',
          };
        }
        this.validateDemoPagePayload(k, all.pages[k].draft_payload);
      }
      for (const k of pendingKeys) {
        const entry = all.pages[k];
        const cleaned = this.validateDemoPagePayload(k, entry.draft_payload);
        const oldSnapshot = JSON.parse(JSON.stringify(entry)) as Record<string, unknown>;
        const updated = {
          ...entry,
          draft_payload: cleaned,
          published_payload: JSON.parse(JSON.stringify(cleaned)),
          has_pending_draft: false,
          revision_id: this.generateDemoUuid(),
          published_at: now,
          published_by: 'demo:admin',
          updated_at: now,
          updated_by: 'demo:admin',
        };
        (all.pages as Record<string, StorefrontPageOut>)[k] = updated;
        this.recordAudit('storefront_pages', k, 'UPDATE', oldSnapshot, JSON.parse(JSON.stringify(updated)));
      }
    }

    all.has_any_pending_draft = Object.values(all.pages).some((p) => p.has_pending_draft);
    this.setItem(KEYS.STOREFRONT_PAGES, all);
    return all;
  }

  public static discardStorefrontPageDraft(input: {
    page_key?: StorefrontPageKey | null;
    expected_revision_id?: string | null;
    expected_revisions?: Partial<Record<StorefrontPageKey, string>> | null;
  }): StorefrontPagesResponse {
    this.initialize();
    const all = this.getStorefrontPages();
    const now = new Date().toISOString();

    if (input.page_key) {
      if (!input.expected_revision_id) {
        throw { error: { code: 'missing_revision', message: 'expected_revision_id es obligatorio.' }, request_id: 'demo' };
      }
      const entry = all.pages[input.page_key];
      if (entry.revision_id !== input.expected_revision_id) {
        throw {
          error: {
            code: 'concurrency_conflict',
            message: `Conflicto de concurrencia al descartar '${input.page_key}'.`,
            details: { page_key: input.page_key, current_revision_id: entry.revision_id },
          },
          request_id: 'demo',
        };
      }
      const oldSnapshot = JSON.parse(JSON.stringify(entry)) as Record<string, unknown>;
      const updated = {
        ...entry,
        draft_payload: JSON.parse(JSON.stringify(entry.published_payload)),
        has_pending_draft: false,
        revision_id: this.generateDemoUuid(),
        updated_at: now,
        updated_by: 'demo:admin',
      };
      (all.pages as Record<string, StorefrontPageOut>)[input.page_key] = updated;
      this.recordAudit('storefront_pages', input.page_key, 'UPDATE', oldSnapshot, JSON.parse(JSON.stringify(updated)));
    } else {
      const revs = input.expected_revisions;
      if (!revs || Object.keys(revs).length === 0) {
        throw { error: { code: 'missing_revision', message: 'expected_revisions es obligatorio.' }, request_id: 'demo' };
      }
      const pendingKeys = (Object.keys(all.pages) as StorefrontPageKey[]).filter(
        (k) => all.pages[k].has_pending_draft
      );
      for (const k of pendingKeys) {
        if (revs[k] !== all.pages[k].revision_id) {
          throw {
            error: {
              code: 'concurrency_conflict',
              message: `Conflicto de concurrencia al descartar '${k}'.`,
              details: { page_key: k, current_revision_id: all.pages[k].revision_id },
            },
            request_id: 'demo',
          };
        }
      }
      for (const k of pendingKeys) {
        const entry = all.pages[k];
        const oldSnapshot = JSON.parse(JSON.stringify(entry)) as Record<string, unknown>;
        const updated = {
          ...entry,
          draft_payload: JSON.parse(JSON.stringify(entry.published_payload)),
          has_pending_draft: false,
          revision_id: this.generateDemoUuid(),
          updated_at: now,
          updated_by: 'demo:admin',
        };
        (all.pages as Record<string, StorefrontPageOut>)[k] = updated;
        this.recordAudit('storefront_pages', k, 'UPDATE', oldSnapshot, JSON.parse(JSON.stringify(updated)));
      }
    }

    all.has_any_pending_draft = Object.values(all.pages).some((p) => p.has_pending_draft);
    this.setItem(KEYS.STOREFRONT_PAGES, all);
    return all;
  }

  // --- Gestión Administrativa de Pedidos (035) ---
  private static toOrderSummary(detail: AdminOrderDetailOut): AdminOrderSummaryOut {
    return {
      public_id: detail.public_id,
      order_code: detail.order_code,
      status: detail.status,
      payment_method: detail.payment_method,
      payment_status: detail.payment_status,
      paid_at: detail.paid_at,
      total_cop: detail.total_cop,
      item_count: detail.item_count,
      has_notes: Boolean(detail.notes && detail.notes.trim().length > 0),
      notes_redacted_at: detail.notes_redacted_at,
      version: detail.version,
      created_at: detail.created_at,
      updated_at: detail.updated_at,
    };
  }

  public static getOrders(params?: {
    status?: OrderStatus;
    q?: string;
    limit?: number;
    offset?: number;
  }): AdminOrderPageOut {
    this.initialize();
    let orders = this.getItem<AdminOrderDetailOut[]>(KEYS.ORDERS, [...INITIAL_ORDERS]);

    if (params?.status) {
      orders = orders.filter((o) => o.status === params.status);
    }
    if (params?.q && params.q.trim()) {
      const needle = params.q.trim().toUpperCase();
      orders = orders.filter((o) => o.order_code.toUpperCase().includes(needle));
    }

    orders = orders.toSorted((a, b) => b.created_at.localeCompare(a.created_at));
    const total = orders.length;
    const limit = Math.min(Math.max(params?.limit ?? 20, 1), 100);
    const offset = Math.max(params?.offset ?? 0, 0);
    const slice = orders.slice(offset, offset + limit).map((o) => this.toOrderSummary(o));

    return {
      items: slice,
      total,
      limit,
      offset,
    };
  }

  public static getOrderDetail(orderCode: string): AdminOrderDetailOut {
    this.initialize();
    const target = (orderCode || '').trim().toUpperCase();
    const orders = this.getItem<AdminOrderDetailOut[]>(KEYS.ORDERS, [...INITIAL_ORDERS]);
    const found = orders.find((o) => o.order_code === target);
    if (!found) {
      throw {
        error: { code: 'not_found', message: `Pedido '${target}' no encontrado.` },
        request_id: 'demo',
      };
    }
    return found;
  }

  public static confirmOrder(orderCode: string, input: OrderConfirmIn): AdminOrderDetailOut {
    this.initialize();
    const target = (orderCode || '').trim().toUpperCase();
    const orders = this.getItem<AdminOrderDetailOut[]>(KEYS.ORDERS, [...INITIAL_ORDERS]);
    const idx = orders.findIndex((o) => o.order_code === target);
    if (idx === -1) {
      throw {
        error: { code: 'not_found', message: `Pedido '${target}' no encontrado.` },
        request_id: 'demo',
      };
    }

    const current = orders[idx];
    // Reintento idempotente: ya está confirmado y la versión previa coincide
    if (
      current.status === 'confirmed' &&
      (input.expected_version === current.version || input.expected_version === current.version - 1)
    ) {
      return current;
    }

    if (input.expected_version !== current.version) {
      throw {
        error: {
          code: 'version_conflict',
          message: 'El pedido fue actualizado por otro operador. Recargue antes de continuar.',
          details: { current_status: current.status, current_version: current.version },
        },
        request_id: 'demo',
      };
    }

    if (current.status !== 'pending') {
      throw {
        error: {
          code: 'invalid_order_transition',
          message: `No se puede confirmar un pedido en estado '${current.status}'.`,
          details: { current_status: current.status, current_version: current.version },
        },
        request_id: 'demo',
      };
    }

    if (input.notes !== undefined && input.notes !== null && input.notes.length > 1000) {
      throw {
        error: { code: 'validation_error', message: 'Las notas no pueden superar 1.000 caracteres.' },
        request_id: 'demo',
      };
    }

    const levels = this.getInventoryLevels();
    const deficits: StockDeficitItem[] = [];

    for (const item of current.items) {
      const lvl = levels.find((l) => l.sku === item.sku || l.variant_id === item.variant_id);
      const available = lvl ? lvl.on_hand : 0;
      if (available < item.quantity) {
        deficits.push({
          sku: item.sku,
          product_name: item.product_name,
          color_name: item.color_name,
          size_label: item.size_label,
          requested_qty: item.quantity,
          available_qty: available,
        });
      }
    }

    if (deficits.length > 0) {
      throw {
        error: {
          code: 'insufficient_stock',
          message: 'Existencias insuficientes para confirmar todas las líneas del pedido.',
          details: {
            current_status: current.status,
            current_version: current.version,
            deficits,
          },
        },
        request_id: 'demo',
      };
    }

    const now = new Date().toISOString();
    const allMovements = this.getMovements();
    const orderMovements: AdminOrderMovementOut[] = [...current.movements];
    const nextLevels = levels.map((l) => ({ ...l }));

    let movIdSeed = Date.now();
    const addedGlobalMovements: InventoryMovement[] = [];

    for (const item of current.items) {
      const lvlIdx = nextLevels.findIndex((l) => l.sku === item.sku || l.variant_id === item.variant_id);
      const targetLvl = nextLevels[lvlIdx];
      const nextStock = targetLvl.on_hand - item.quantity;
      nextLevels[lvlIdx] = {
        ...targetLvl,
        on_hand: nextStock,
        is_low_stock: nextStock <= targetLvl.low_stock_threshold,
      };
      movIdSeed += 1;
      const noteText = `Confirmación administrativa de pedido ${current.order_code}`;
      addedGlobalMovements.push({
        id: movIdSeed,
        variant_id: item.variant_id,
        sku: item.sku,
        quantity_delta: -item.quantity,
        reason: 'cart_confirm',
        reference: current.order_code,
        notes: noteText,
        created_by: 'demo@zaven.co',
        created_at: now,
      });
      orderMovements.push({
        id: movIdSeed,
        sku: item.sku,
        quantity_delta: -item.quantity,
        reason: 'cart_confirm',
        reference: current.order_code,
        note: noteText,
        created_at: now,
        created_by: 'demo@zaven.co',
      });
    }

    this.setItem(KEYS.INVENTORY_LEVELS, nextLevels);
    this.setItem(KEYS.MOVEMENTS, [...addedGlobalMovements, ...allMovements]);

    const nextNotes =
      input.notes !== undefined ? (input.notes?.trim() ? input.notes.trim() : null) : (current.notes ?? null);
    const auditEntry: AdminOrderAuditEntryOut = {
      id: movIdSeed + 10,
      changed_at: now,
      actor: 'demo@zaven.co',
      action: 'UPDATE',
      changed_columns: nextNotes !== current.notes ? ['notes', 'status', 'version'] : ['status', 'version'],
      old_values: {
        status: current.status,
        version: current.version,
        ...(current.notes ? { notes: '[redacted]' } : {}),
      },
      new_values: {
        status: 'confirmed',
        version: current.version + 1,
        ...(nextNotes ? { notes: '[redacted]' } : {}),
      },
    };

    const updated: AdminOrderDetailOut = {
      ...current,
      status: 'confirmed',
      notes: nextNotes,
      has_notes: Boolean(nextNotes),
      version: current.version + 1,
      updated_at: now,
      movements: orderMovements,
      audit_trail: [auditEntry, ...current.audit_trail],
    };

    orders[idx] = updated;
    this.setItem(KEYS.ORDERS, orders);
    this.recordAudit('orders', current.order_code, 'UPDATE', auditEntry.old_values ?? null, auditEntry.new_values ?? null);
    return updated;
  }

  public static transitionOrderStatus(orderCode: string, input: OrderTransitionIn): AdminOrderDetailOut {
    this.initialize();
    const target = (orderCode || '').trim().toUpperCase();
    const orders = this.getItem<AdminOrderDetailOut[]>(KEYS.ORDERS, [...INITIAL_ORDERS]);
    const idx = orders.findIndex((o) => o.order_code === target);
    if (idx === -1) {
      throw {
        error: { code: 'not_found', message: `Pedido '${target}' no encontrado.` },
        request_id: 'demo',
      };
    }

    const current = orders[idx];
    if (
      current.status === input.target_status &&
      (input.expected_version === current.version || input.expected_version === current.version - 1)
    ) {
      return current;
    }

    if (input.expected_version !== current.version) {
      throw {
        error: {
          code: 'version_conflict',
          message: 'El pedido fue actualizado por otro operador. Recargue antes de continuar.',
          details: { current_status: current.status, current_version: current.version },
        },
        request_id: 'demo',
      };
    }

    const allowed: Record<OrderStatus, readonly OrderStatus[]> = {
      pending: ['cancelled'],
      confirmed: ['paid', 'fulfilled', 'cancelled'],
      paid: ['fulfilled', 'cancelled'],
      fulfilled: [],
      cancelled: [],
    };

    if (!allowed[current.status].includes(input.target_status)) {
      throw {
        error: {
          code: 'invalid_order_transition',
          message: `Transición no permitida de '${current.status}' a '${input.target_status}'.`,
          details: { current_status: current.status, current_version: current.version },
        },
        request_id: 'demo',
      };
    }

    if (input.target_status === 'paid' && input.payment_status && input.payment_status !== 'paid') {
      throw {
        error: {
          code: 'payment_status_mismatch',
          message: 'El estado operativo Pagado exige payment_status = paid.',
          details: { current_status: current.status, current_version: current.version },
        },
        request_id: 'demo',
      };
    }

    const now = new Date().toISOString();
    const orderMovements: AdminOrderMovementOut[] = [...current.movements];

    // Reintegro condicional de stock únicamente al cancelar desde confirmed o paid
    if (input.target_status === 'cancelled' && (current.status === 'confirmed' || current.status === 'paid')) {
      const levels = this.getInventoryLevels().map((l) => ({ ...l }));
      const allMovements = this.getMovements();
      const addedMovements: InventoryMovement[] = [];
      let movSeed = Date.now();

      for (const item of current.items) {
        const lvlIdx = levels.findIndex((l) => l.sku === item.sku || l.variant_id === item.variant_id);
        if (lvlIdx !== -1) {
          const nextStock = levels[lvlIdx].on_hand + item.quantity;
          levels[lvlIdx] = {
            ...levels[lvlIdx],
            on_hand: nextStock,
            is_low_stock: nextStock <= levels[lvlIdx].low_stock_threshold,
          };
        }
        movSeed += 1;
        const noteText = `Reintegro por cancelación de pedido ${current.order_code}`;
        addedMovements.push({
          id: movSeed,
          variant_id: item.variant_id,
          sku: item.sku,
          quantity_delta: item.quantity,
          reason: 'cart_cancel',
          reference: current.order_code,
          notes: noteText,
          created_by: 'demo@zaven.co',
          created_at: now,
        });
        orderMovements.push({
          id: movSeed,
          sku: item.sku,
          quantity_delta: item.quantity,
          reason: 'cart_cancel',
          reference: current.order_code,
          note: noteText,
          created_at: now,
          created_by: 'demo@zaven.co',
        });
      }

      this.setItem(KEYS.INVENTORY_LEVELS, levels);
      this.setItem(KEYS.MOVEMENTS, [...addedMovements, ...allMovements]);
    }

    const nextPaymentStatus =
      input.target_status === 'paid' ? 'paid' : (input.payment_status ?? current.payment_status);
    const nextPaidAt =
      nextPaymentStatus === 'paid' ? (current.paid_at ?? now) : current.paid_at;
    const nextIntent =
      input.payment_intent_id !== undefined
        ? (input.payment_intent_id?.trim() || null)
        : (current.payment_intent_id ?? null);
    const nextNotes =
      input.notes !== undefined ? (input.notes?.trim() ? input.notes.trim() : null) : (current.notes ?? null);

    const auditEntry: AdminOrderAuditEntryOut = {
      id: Date.now() + 50,
      changed_at: now,
      actor: 'demo@zaven.co',
      action: 'UPDATE',
      changed_columns: ['status', 'version'],
      old_values: {
        status: current.status,
        payment_status: current.payment_status,
        version: current.version,
        ...(current.notes ? { notes: '[redacted]' } : {}),
      },
      new_values: {
        status: input.target_status,
        payment_status: nextPaymentStatus,
        version: current.version + 1,
        ...(nextNotes ? { notes: '[redacted]' } : {}),
      },
    };

    const updated: AdminOrderDetailOut = {
      ...current,
      status: input.target_status,
      payment_status: nextPaymentStatus,
      payment_intent_id: nextIntent,
      paid_at: nextPaidAt,
      notes: nextNotes,
      has_notes: Boolean(nextNotes),
      version: current.version + 1,
      updated_at: now,
      movements: orderMovements,
      audit_trail: [auditEntry, ...current.audit_trail],
    };

    orders[idx] = updated;
    this.setItem(KEYS.ORDERS, orders);
    this.recordAudit('orders', current.order_code, 'UPDATE', auditEntry.old_values ?? null, auditEntry.new_values ?? null);
    return updated;
  }

  public static updateOrderNotes(orderCode: string, input: OrderNotesPatchIn): AdminOrderDetailOut {
    this.initialize();
    const target = (orderCode || '').trim().toUpperCase();
    const orders = this.getItem<AdminOrderDetailOut[]>(KEYS.ORDERS, [...INITIAL_ORDERS]);
    const idx = orders.findIndex((o) => o.order_code === target);
    if (idx === -1) {
      throw {
        error: { code: 'not_found', message: `Pedido '${target}' no encontrado.` },
        request_id: 'demo',
      };
    }

    const current = orders[idx];
    if (input.expected_version !== current.version) {
      throw {
        error: {
          code: 'version_conflict',
          message: 'El pedido fue actualizado por otro operador. Recargue antes de continuar.',
          details: { current_status: current.status, current_version: current.version },
        },
        request_id: 'demo',
      };
    }

    if (input.notes !== null && input.notes.length > 1000) {
      throw {
        error: { code: 'validation_error', message: 'Las notas operativas no pueden superar 1.000 caracteres.' },
        request_id: 'demo',
      };
    }

    const cleanNotes = input.notes && input.notes.trim() ? input.notes.trim() : null;
    const now = new Date().toISOString();
    const auditEntry: AdminOrderAuditEntryOut = {
      id: Date.now() + 70,
      changed_at: now,
      actor: 'demo@zaven.co',
      action: 'UPDATE',
      changed_columns: ['notes', 'version'],
      old_values: {
        version: current.version,
        notes: current.notes ? '[redacted]' : null,
      },
      new_values: {
        version: current.version + 1,
        notes: cleanNotes ? '[redacted]' : null,
      },
    };

    const updated: AdminOrderDetailOut = {
      ...current,
      notes: cleanNotes,
      has_notes: Boolean(cleanNotes),
      version: current.version + 1,
      updated_at: now,
      audit_trail: [auditEntry, ...current.audit_trail],
    };

    orders[idx] = updated;
    this.setItem(KEYS.ORDERS, orders);
    this.recordAudit('orders', current.order_code, 'UPDATE', auditEntry.old_values ?? null, auditEntry.new_values ?? null);
    return updated;
  }

  public static redactOrderNotes(orderCode: string): OrderRedactNotesOut {
    this.initialize();
    const target = (orderCode || '').trim().toUpperCase();
    const orders = this.getItem<AdminOrderDetailOut[]>(KEYS.ORDERS, [...INITIAL_ORDERS]);
    const idx = orders.findIndex((o) => o.order_code === target);
    if (idx === -1) {
      throw {
        error: { code: 'not_found', message: `Pedido '${target}' no encontrado.` },
        request_id: 'demo',
      };
    }

    const current = orders[idx];
    if (current.notes === null && current.notes_redacted_at !== null) {
      return {
        order_code: current.order_code,
        redacted: false,
        notes_redacted_at: current.notes_redacted_at,
      };
    }

    const now = new Date().toISOString();
    const auditEntry: AdminOrderAuditEntryOut = {
      id: Date.now() + 90,
      changed_at: now,
      actor: 'demo@zaven.co',
      action: 'UPDATE',
      changed_columns: ['notes', 'notes_redacted_at', 'version'],
      old_values: {
        version: current.version,
        notes: current.notes ? '[redacted]' : null,
      },
      new_values: {
        version: current.version + 1,
        notes: null,
        notes_redacted_at: now,
      },
    };

    const updated: AdminOrderDetailOut = {
      ...current,
      notes: null,
      has_notes: false,
      notes_redacted_at: now,
      version: current.version + 1,
      updated_at: now,
      audit_trail: [auditEntry, ...current.audit_trail],
    };

    orders[idx] = updated;
    this.setItem(KEYS.ORDERS, orders);
    this.recordAudit('orders', current.order_code, 'UPDATE', auditEntry.old_values ?? null, auditEntry.new_values ?? null);
    return {
      order_code: current.order_code,
      redacted: true,
      notes_redacted_at: now,
    };
  }
}
