import type { Collection, Product, ProductVariant, SizeChart, ProductMediaDetail, Color, ReferenceItem } from '../types/catalog';
import type { InventoryLevel, InventoryMovement } from '../types/inventory';
import type { LaunchListRow } from '../types/leads';
import type { ChangeLogEntry } from '../types/api';
import type { AdminOrderDetailOut } from '../types/orders';

export const INITIAL_COLLECTIONS: Collection[] = [
  {
    id: 1,
    slug: 'distorsion',
    title: 'Drop 01 · Distorsión',
    description: 'Ilustraciones ópticas y experimentación gráfica sobre lienzo urbano.',
    status: 'published',
    launch_at: new Date(Date.now() - 14 * 86400000).toISOString(),
    created_at: new Date(Date.now() - 30 * 86400000).toISOString(),
    updated_at: new Date(Date.now() - 14 * 86400000).toISOString()
  },
  {
    id: 2,
    slug: 'ideas-en-movimiento',
    title: 'Drop 02 · Ideas en Movimiento',
    description: 'El pensamiento convertido en creación tangible. Edición limitada.',
    status: 'published',
    launch_at: new Date(Date.now() + 7 * 86400000).toISOString(),
    created_at: new Date(Date.now() - 10 * 86400000).toISOString(),
    updated_at: new Date(Date.now() - 2 * 86400000).toISOString()
  },
  {
    id: 3,
    slug: 'trazos-urbanos',
    title: 'Drop 03 · Trazos Urbanos',
    description: 'Exploración tipográfica y trazos gestuales.',
    status: 'draft',
    launch_at: null,
    created_at: new Date(Date.now() - 5 * 86400000).toISOString(),
    updated_at: new Date(Date.now() - 5 * 86400000).toISOString()
  },
  {
    id: 4,
    slug: 'capsula-cero',
    title: 'Cápsula Cero · Archivo',
    description: 'Primeras pruebas de serigrafía y concepto de marca.',
    status: 'archived',
    launch_at: new Date(Date.now() - 180 * 86400000).toISOString(),
    created_at: new Date(Date.now() - 200 * 86400000).toISOString(),
    updated_at: new Date(Date.now() - 60 * 86400000).toISOString()
  }
];

export const INITIAL_PRODUCTS: Product[] = [
  {
    id: 1,
    code: 'DRP01-TEE01',
    slug: 'camiseta-distorsion-optica',
    title: 'Camiseta Distorsión Óptica',
    description: 'Camiseta de corte oversized con serigrafía multicapa en tinta al agua.',
    collection_id: 1,
    category_id: 1,
    category: 'Camisetas',
    price_cop: 125000,
    status: 'published',
    fit_type_id: 1, // Oversized
    print_technique_id: 1, // Serigrafía
    fabric_composition_id: 1,
    fabric_composition: '100% Algodón Peinado 240g/m²',
    fabric_weight_gsm: 240,
    care_instructions: 'Lavar con agua fría, no planchar sobre la estampa, secar a la sombra.',
    specs_verified_at: new Date(Date.now() - 15 * 86400000).toISOString(),
    size_chart_id: 1,
    created_at: new Date(Date.now() - 25 * 86400000).toISOString(),
    updated_at: new Date(Date.now() - 14 * 86400000).toISOString()
  },
  {
    id: 2,
    code: 'DRP01-TEE02',
    slug: 'camiseta-tipografia-expresiva',
    title: 'Camiseta Tipografía Expresiva',
    description: 'Lettering gestual con descarga textil sobre algodón negro pesado.',
    collection_id: 1,
    category_id: 1,
    category: 'Camisetas',
    price_cop: 119000,
    status: 'published',
    fit_type_id: 2, // Regular
    print_technique_id: 2, // DTG
    fabric_composition_id: 1,
    fabric_composition: '100% Algodón Premium 210g/m²',
    fabric_weight_gsm: 210,
    care_instructions: 'Lavar del revés, ciclo suave, secado natural.',
    specs_verified_at: new Date(Date.now() - 16 * 86400000).toISOString(),
    size_chart_id: 1,
    created_at: new Date(Date.now() - 22 * 86400000).toISOString(),
    updated_at: new Date(Date.now() - 14 * 86400000).toISOString()
  },
  {
    id: 3,
    code: 'DRP02-HD01',
    slug: 'buzo-ideas-en-movimiento',
    title: 'Buzo Ideas en Movimiento',
    description: 'Hoodie con capucha forrada y estampa en espalda de alta definición.',
    collection_id: 2,
    category_id: 2,
    category: 'Buzos y Hoodies',
    price_cop: 240000,
    status: 'draft', // Borrador incompleto para detonar 422
    fit_type_id: 1,
    print_technique_id: 1,
    fabric_composition_id: 2,
    fabric_composition: 'Frisa 80% Algodón 20% Poliéster 320g/m²',
    fabric_weight_gsm: 320,
    care_instructions: 'Lavar en seco o a mano con agua templada.',
    specs_verified_at: null, // Faltante: ficha sin verificar
    size_chart_id: 1, // Faltante: carece de portada y medidas para tallas activas
    created_at: new Date(Date.now() - 4 * 86400000).toISOString(),
    updated_at: new Date(Date.now() - 1 * 86400000).toISOString()
  }
];

export const INITIAL_VARIANTS: ProductVariant[] = [
  { id: 1, product_id: 1, sku: 'ZVN-DRP01-TEE01-NEG-S', color_code: 'NEG', color_name: 'Asfalto Negro', size_code: 'S', is_active: true, on_hand: 12, low_stock_threshold: 5 },
  { id: 2, product_id: 1, sku: 'ZVN-DRP01-TEE01-NEG-M', color_code: 'NEG', color_name: 'Asfalto Negro', size_code: 'M', is_active: true, on_hand: 18, low_stock_threshold: 5 },
  { id: 3, product_id: 1, sku: 'ZVN-DRP01-TEE01-NEG-L', color_code: 'NEG', color_name: 'Asfalto Negro', size_code: 'L', is_active: true, on_hand: 8, low_stock_threshold: 5 },
  { id: 4, product_id: 1, sku: 'ZVN-DRP01-TEE01-MAR-M', color_code: 'MAR', color_name: 'Marfil Natural', size_code: 'M', is_active: true, on_hand: 14, low_stock_threshold: 5 },
  { id: 5, product_id: 2, sku: 'ZVN-DRP01-TEE02-NEG-S', color_code: 'NEG', color_name: 'Asfalto Negro', size_code: 'S', is_active: true, on_hand: 2, low_stock_threshold: 5 }, // Stock crítico
  { id: 6, product_id: 2, sku: 'ZVN-DRP01-TEE02-NEG-M', color_code: 'NEG', color_name: 'Asfalto Negro', size_code: 'M', is_active: true, on_hand: 15, low_stock_threshold: 5 },
  { id: 7, product_id: 3, sku: 'ZVN-DRP02-HD01-NEG-M', color_code: 'NEG', color_name: 'Asfalto Negro', size_code: 'M', is_active: true, on_hand: 0, low_stock_threshold: 5 },
  { id: 8, product_id: 3, sku: 'ZVN-DRP02-HD01-NEG-XL', color_code: 'NEG', color_name: 'Asfalto Negro', size_code: 'XL', is_active: true, on_hand: 0, low_stock_threshold: 5 }
];

export const INITIAL_INVENTORY_LEVELS: InventoryLevel[] = [
  { variant_id: 1, sku: 'ZVN-DRP01-TEE01-NEG-S', on_hand: 12, low_stock_threshold: 5, is_low_stock: false, product_title: 'Camiseta Distorsión Óptica', color_code: 'NEG', size_code: 'S' },
  { variant_id: 2, sku: 'ZVN-DRP01-TEE01-NEG-M', on_hand: 18, low_stock_threshold: 5, is_low_stock: false, product_title: 'Camiseta Distorsión Óptica', color_code: 'NEG', size_code: 'M' },
  { variant_id: 3, sku: 'ZVN-DRP01-TEE01-NEG-L', on_hand: 8, low_stock_threshold: 5, is_low_stock: false, product_title: 'Camiseta Distorsión Óptica', color_code: 'NEG', size_code: 'L' },
  { variant_id: 4, sku: 'ZVN-DRP01-TEE01-MAR-M', on_hand: 14, low_stock_threshold: 5, is_low_stock: false, product_title: 'Camiseta Distorsión Óptica', color_code: 'MAR', size_code: 'M' },
  { variant_id: 5, sku: 'ZVN-DRP01-TEE02-NEG-S', on_hand: 2, low_stock_threshold: 5, is_low_stock: true, product_title: 'Camiseta Tipografía Expresiva', color_code: 'NEG', size_code: 'S' },
  { variant_id: 6, sku: 'ZVN-DRP01-TEE02-NEG-M', on_hand: 15, low_stock_threshold: 5, is_low_stock: false, product_title: 'Camiseta Tipografía Expresiva', color_code: 'NEG', size_code: 'M' },
  { variant_id: 7, sku: 'ZVN-DRP02-HD01-NEG-M', on_hand: 0, low_stock_threshold: 5, is_low_stock: true, product_title: 'Buzo Ideas en Movimiento', color_code: 'NEG', size_code: 'M' },
  { variant_id: 8, sku: 'ZVN-DRP02-HD01-NEG-XL', on_hand: 0, low_stock_threshold: 5, is_low_stock: true, product_title: 'Buzo Ideas en Movimiento', color_code: 'NEG', size_code: 'XL' }
];

export const INITIAL_MOVEMENTS: InventoryMovement[] = [
  { id: 1, variant_id: 1, sku: 'ZVN-DRP01-TEE01-NEG-S', quantity_delta: 20, reason: 'initial_stock', notes: 'Producción inicial taller', created_by: 'operador@zaven.co', created_at: new Date(Date.now() - 14 * 86400000).toISOString() },
  { id: 2, variant_id: 1, sku: 'ZVN-DRP01-TEE01-NEG-S', quantity_delta: -8, reason: 'write_off', notes: 'Unidades apartadas para showroom y prensa', created_by: 'operador@zaven.co', created_at: new Date(Date.now() - 10 * 86400000).toISOString() },
  { id: 3, variant_id: 5, sku: 'ZVN-DRP01-TEE02-NEG-S', quantity_delta: 10, reason: 'initial_stock', notes: 'Lote de lanzamiento', created_by: 'operador@zaven.co', created_at: new Date(Date.now() - 14 * 86400000).toISOString() },
  { id: 4, variant_id: 5, sku: 'ZVN-DRP01-TEE02-NEG-S', quantity_delta: -8, reason: 'adjustment', notes: 'Ajuste de inventario físico tras despacho', created_by: 'operador@zaven.co', created_at: new Date(Date.now() - 2 * 86400000).toISOString() }
];

export const INITIAL_SIZE_CHARTS: SizeChart[] = [
  {
    id: 1,
    code: 'CHART-OVERSIZED-TEE',
    name: 'Guía Camisetas Oversized',
    description: 'Medidas en centímetros tomadas sobre prenda plana.',
    measurements: [
      { id: 1, chart_id: 1, size_code: 'S', measurement_name: 'Ancho pecho', value_cm: 54, tolerance_cm: 1 },
      { id: 2, chart_id: 1, size_code: 'S', measurement_name: 'Largo total', value_cm: 72, tolerance_cm: 1 },
      { id: 3, chart_id: 1, size_code: 'M', measurement_name: 'Ancho pecho', value_cm: 57, tolerance_cm: 1 },
      { id: 4, chart_id: 1, size_code: 'M', measurement_name: 'Largo total', value_cm: 75, tolerance_cm: 1 },
      { id: 5, chart_id: 1, size_code: 'L', measurement_name: 'Ancho pecho', value_cm: 60, tolerance_cm: 1 },
      { id: 6, chart_id: 1, size_code: 'L', measurement_name: 'Largo total', value_cm: 78, tolerance_cm: 1 }
      // Nota: Carece de medidas para XL deliberadamente para probar validación 422
    ]
  }
];

export const INITIAL_PRODUCT_MEDIA: ProductMediaDetail[] = [
  {
    id: 1,
    product_id: 1,
    media_asset_id: 101,
    color_code: 'NEG',
    is_cover: true,
    sort_order: 1,
    asset: {
      id: 101,
      storage_key: 'products/drp01-tee01-neg-front.webp',
      mime_type: 'image/webp',
      width: 1200,
      height: 1500,
      checksum_sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      alt_text: 'Frente de la camiseta Distorsión Óptica color negro asfalto sobre modelo en estudio',
      is_decorative: false,
      public_url: '/assets/prototipo_zaven.jpeg'
    }
  },
  {
    id: 2,
    product_id: 2,
    media_asset_id: 102,
    color_code: 'NEG',
    is_cover: true,
    sort_order: 1,
    asset: {
      id: 102,
      storage_key: 'products/drp01-tee02-neg-front.webp',
      mime_type: 'image/webp',
      width: 1200,
      height: 1500,
      checksum_sha256: 'a1b2c3d4e5f678901234567890abcdef1234567890abcdef1234567890abcdef',
      alt_text: 'Camiseta tipográfica negra con letras marfil en pecho',
      is_decorative: false,
      public_url: '/assets/prototipo_zaven.jpeg'
    }
  },
  {
    id: 3,
    product_id: 1,
    media_asset_id: 103,
    color_code: 'MAR',
    is_cover: true,
    sort_order: 2,
    asset: {
      id: 103,
      storage_key: 'products/drp01-tee01-mar-front.webp',
      mime_type: 'image/webp',
      width: 1200,
      height: 1500,
      checksum_sha256: 'b2c3d4e5f678901234567890abcdef1234567890abcdef1234567890abcdef12',
      alt_text: 'Frente de la camiseta Distorsión Óptica color marfil natural',
      is_decorative: false,
      public_url: '/assets/prototipo_zaven.jpeg'
    }
  }
];

export const INITIAL_LEADS: LaunchListRow[] = [
  { public_id: '550e8400-e29b-41d4-a716-446655440001', email: 'camila.restrepo@example.com', full_name: 'Camila Restrepo', consent_given_at: '2026-10-20T14:32:00Z', consent_policy_version: 'v1.0' },
  { public_id: '550e8400-e29b-41d4-a716-446655440002', email: 'mateo.londono@example.com', full_name: 'Mateo Londoño', consent_given_at: '2026-10-21T09:15:00Z', consent_policy_version: 'v1.0' },
  { public_id: '550e8400-e29b-41d4-a716-446655440003', email: 'valeria.gomez@example.com', full_name: 'Valeria Gómez', consent_given_at: '2026-10-22T18:40:00Z', consent_policy_version: 'v1.0' },
  // Lead de prueba de seguridad con intento de inyección de fórmulas
  { public_id: '550e8400-e29b-41d4-a716-446655440004', email: 'security.test@example.com', full_name: "=cmd|'/C calc'!A0", consent_given_at: '2026-10-23T11:20:00Z', consent_policy_version: 'v1.0' }
];

export const INITIAL_AUDIT_LOG: ChangeLogEntry[] = [
  { id: 1, table_name: 'collections', record_id: '1', action: 'INSERT', old_values: null, new_values: { slug: 'distorsion', title: 'Drop 01 · Distorsión', status: 'published' }, actor: 'operador@zaven.co', created_at: new Date(Date.now() - 14 * 86400000).toISOString() },
  { id: 2, table_name: 'products', record_id: '1', action: 'INSERT', old_values: null, new_values: { code: 'DRP01-TEE01', title: 'Camiseta Distorsión Óptica', price_cop: 125000 }, actor: 'operador@zaven.co', created_at: new Date(Date.now() - 14 * 86400000).toISOString() },
  { id: 3, table_name: 'inventory_movements', record_id: '1', action: 'INSERT', old_values: null, new_values: { sku: 'ZVN-DRP01-TEE01-NEG-S', delta: 20, reason: 'initial_stock' }, actor: 'operador@zaven.co', created_at: new Date(Date.now() - 14 * 86400000).toISOString() },
  { id: 4, table_name: 'leads', record_id: '550e8400-e29b-41d4-a716-446655440001', action: 'INSERT', old_values: null, new_values: { email: 'camila.restrepo@example.com', full_name: 'Camila Restrepo' }, actor: 'web:public', created_at: new Date(Date.now() - 6 * 86400000).toISOString() },
  { id: 5, table_name: 'products', record_id: '1', action: 'UPDATE', changed_columns: ['price_cop'], old_values: { price_cop: 110000 }, new_values: { price_cop: 125000 }, actor: 'operador@zaven.co', created_at: new Date(Date.now() - 2 * 86400000).toISOString() },
  { id: 6, table_name: 'leads', record_id: '550e8400-e29b-41d4-a716-446655440002', action: 'DELETE', old_values: { email: 'mateo.londono@example.com', full_name: 'Mateo Londoño Gómez' }, new_values: null, actor: 'operador@zaven.co', created_at: new Date(Date.now() - 1 * 86400000).toISOString() }
];

export const INITIAL_COLORS: Color[] = [
  { code: 'NEG', name: 'Asfalto Negro', hex_code: '#111110', is_active: true },
  { code: 'MAR', name: 'Marfil Natural', hex_code: '#F3EEE5', is_active: true },
  { code: 'NAR', name: 'Naranja Óxido', hex_code: '#F4511E', is_active: true },
  { code: 'GRI', name: 'Gris Concreto', hex_code: '#777770', is_active: true }
];

export const INITIAL_CATEGORIES: ReferenceItem[] = [
  { id: 1, code: 'camisetas', name: 'Camisetas', sort_order: 1, is_active: true },
  { id: 2, code: 'buzos_hoodies', name: 'Buzos y Hoodies', sort_order: 2, is_active: true },
  { id: 3, code: 'chaquetas', name: 'Chaquetas', sort_order: 3, is_active: true },
];

export const INITIAL_FIT_TYPES: ReferenceItem[] = [
  { id: 1, code: 'regular', name: 'Regular', is_active: true },
  { id: 2, code: 'oversize', name: 'Oversize', is_active: true },
  { id: 3, code: 'boxy_fit', name: 'Boxy Fit', is_active: true },
];

export const INITIAL_PRINT_TECHNIQUES: ReferenceItem[] = [
  { id: 1, code: 'screen_print', name: 'Serigrafía', is_active: true },
  { id: 2, code: 'dtf', name: 'DTF', is_active: true },
  { id: 3, code: 'embroidery', name: 'Bordado', is_active: true },
];

export const INITIAL_FABRIC_COMPOSITIONS: ReferenceItem[] = [
  { id: 1, code: 'cotton_100', name: '100% Algodón', is_active: true },
  { id: 2, code: 'cotton_80_poly_20', name: '80% Algodón 20% Poliéster', is_active: true },
  { id: 3, code: 'french_terry', name: 'French Terry 100% Algodón', is_active: true },
];

import type {
  PublicStorefrontContent,
  StorefrontSettingsResponse,
  StorefrontSectionKey,
  StorefrontSectionSettings
} from '../types/storefront';

export const INITIAL_STOREFRONT_CONTENT: PublicStorefrontContent = {
  branding: {
    header_logo_dark: {
      public_url: '/assets/isologo-negativo.svg',
      alt_text: 'ZAVEN - Ideas en movimiento'
    },
    header_logo_light: {
      public_url: '/assets/isologo-positivo.svg',
      alt_text: 'ZAVEN - Ideas en movimiento'
    },
    floating_logo_dark: {
      public_url: '/assets/isologo-negativo.svg',
      alt_text: 'ZAVEN'
    },
    floating_logo_light: {
      public_url: '/assets/isologo-positivo.svg',
      alt_text: 'ZAVEN'
    },
    footer_logo_dark: {
      public_url: '/assets/isologo-negativo.svg',
      alt_text: 'ZAVEN'
    },
    footer_logo_light: {
      public_url: '/assets/isologo-positivo.svg',
      alt_text: 'ZAVEN'
    }
  },
  seo: {
    title: 'ZAVEN · Moda Urbana Ilustrada y Camisetas de Autor en Colombia',
    description: 'Descubre el drop inaugural de ZAVEN: camisetas de autor con ilustraciones exclusivas en serigrafía, algodón de 240g y confección ética en Colombia. Tiraje limitado.'
  },
  hero: {
    badge: 'Drop Inaugural · Edición Limitada',
    title: 'Viste arte gráfico de autor sin uniformarte',
    lead: 'Prendas de corte exclusivo en algodón de alto gramaje con ilustraciones originales en serigrafía. Confeccionadas éticamente en Colombia en tirajes estrictamente limitados.',
    cta_text: 'EXPLORAR PIEZAS',
    cta_destination: '#drop-activo',
    proof_strip_text: '100 unidades numeradas por referencia',
    cover_image: {
      url: '/assets/prototipo_zaven.jpeg',
      public_url: '/assets/prototipo_zaven.jpeg',
      alt_text: 'Camiseta de autor ZAVEN con ilustración exclusiva en serigrafía',
      aspect_ratio: '4/5'
    },
    cover_image_light: null,
    cover_image_dark: null,
    background_image_light: null,
    background_image_dark: null
  },
  tagline: {
    label: 'Manifiesto de postura',
    quote: 'Cada prenda es un lienzo de postura y libertad gráfica. Rechazamos la producción en serie para crear piezas que desafían la uniformidad.'
  },
  benefits: {
    badge: 'Propuesta de autor',
    title: 'Diseñado con intención, confeccionado con rigor',
    subtitle: 'Cada detalle responde a un estándar textil estricto concebido para perdurar más allá de las temporadas efímeras.',
    items: [
      {
        id: 'benefit-1',
        title: 'Identidad irrepetible',
        description: 'Lleva una obra gráfica contemporánea estampada a mano en lugar de prendas genéricas de producción masiva.',
        icon_svg: null
      },
      {
        id: 'benefit-2',
        title: 'Estructura que perdura',
        description: 'Tejido en algodón peinado de 240 g/m² que preserva su silueta estructurada y firmeza lavado tras lavado.',
        icon_svg: null
      },
      {
        id: 'benefit-3',
        title: 'Trazabilidad y confección justa',
        description: 'Producción ética local en Colombia que remunera con justicia a talleres artesanales sin intermediarios opacos.',
        icon_svg: null
      },
      {
        id: 'benefit-4',
        title: 'Compra humana y asistida',
        description: 'Atención directa vía WhatsApp con asesores reales para coordinar entalle, reservas y despachos sin fricción.',
        icon_svg: null
      }
    ]
  },
  how_it_works: {
    badge: 'Proceso transparente',
    title: 'Cómo funciona la compra de autor',
    subtitle: 'Sin intermediarios opacos ni carritos impersonales. Tres pasos directos desde nuestro taller hasta tus manos.',
    steps: [
      {
        number: '01',
        title: 'Elige tu lienzo textil',
        description: 'Explora las obras del drop activo, consulta la tabla de medidas y selecciona tu talla antes de que se agote el tiraje numerado.',
        icon_svg: null
      },
      {
        number: '02',
        title: 'Confirma vía WhatsApp',
        description: 'Un asesor valida tu selección, resuelve inquietudes de entalle y asegura tu número de serie exclusivo sin pasarelas confusas.',
        icon_svg: null
      },
      {
        number: '03',
        title: 'Recibe tu pieza numerada',
        description: 'Tu camiseta llega empacada en caja coleccionable con certificado de autenticidad firmado y sello de confección ética en Colombia.',
        icon_svg: null
      }
    ]
  },
  drop_gallery: {
    eyebrow: 'Drop Activo · Colecciones',
    title: 'Pasillo de Autor',
    mouse_hint: 'Desplázate para avanzar',
    touch_hint: 'Desliza para avanzar',
    tag_action_text: 'Ver',
    end_wall_mode: 'text',
    end_wall_title: 'ZAVEN',
    end_wall_subtitle: 'FIN DEL PASILLO · EXPLORA LAS COLECCIONES',
    end_wall_image: null
  },
  social_proof: {
    badge: 'Comunidad y respaldo',
    title: 'La voz de quienes visten autor',
    subtitle: 'Diseñadores, creativos y coleccionistas que apuestan por prendas con postura y confección ética en Colombia.',
    stats: [
      { value: '100', label: 'Piezas numeradas por drop' },
      { value: '240g', label: 'Gramaje textil en algodón peinado' },
      { value: '4.9/5', label: 'Satisfacción en atención asistida' }
    ],
    testimonials: [
      {
        id: 't-1',
        position: 1,
        quote: 'El gramaje de 240 gramos se siente pesado y prémium desde el primer tacto. La ilustración en serigrafía no tiene esa textura plástica incómoda; se funde con el tejido.',
        author: 'Mateo Cifuentes',
        role: 'Director Creativo',
        city: 'Bogotá',
        item: 'Camiseta Tótem · Talla L'
      },
      {
        id: 't-2',
        position: 2,
        quote: 'Compré en preventa asistida por WhatsApp. El equipo resolvió mis dudas de entalle oversize y el certificado con número de serie es un detalle de colección brutal.',
        author: 'Juliana Vargas',
        role: 'Diseñadora Gráfica',
        city: 'Medellín',
        item: 'Camiseta Metamorfosis · Talla M'
      },
      {
        id: 't-3',
        position: 3,
        quote: 'Es difícil encontrar marcas independientes en Colombia con este rigor en patronaje y postura gráfica. No encoge al lavar y el cuello mantiene su forma intacta.',
        author: 'Daniel Restrepo',
        role: 'Arquitecto y Coleccionista',
        city: 'Cali',
        item: 'Camiseta Vórtice · Talla XL'
      }
    ]
  },
  faq: {
    badge: 'Respuestas claras',
    title: 'Preguntas frecuentes',
    subtitle: 'Todo lo que necesitas saber sobre nuestros tirajes limitados, materiales y proceso de compra asistida.',
    items: [
      {
        id: 'faq-1',
        position: 1,
        question: '¿Cuántas unidades se producen por cada diseño?',
        answer: 'Cada drop se compone de un tiraje cerrado de 100 camisetas numeradas. Una vez agotada la edición, la gráfica no vuelve a estamparse en la misma combinación cromática, garantizando la exclusividad de tu pieza.'
      },
      {
        id: 'faq-2',
        position: 2,
        question: '¿Qué tipo de tela y gramaje textil utilizan?',
        answer: 'Confeccionamos en algodón 100% peinado nacional con un gramaje de 240 gramos por metro cuadrado. Esto otorga una caída pesada y estructurada que no se deforma ni se transparenta con el uso continuo.'
      }
    ]
  },
  final_cta: {
    badge: 'Asegura tu pieza',
    title: 'El arte gráfico no espera a nadie',
    description: 'Nuestras prendas son de tiraje estrictamente limitado y numerado a 100 unidades por referencia. Explora el drop activo antes de que se agote la producción.',
    cta_text: 'Explorar colección',
    cta_destination: '#drop-activo',
    divider_text: 'O únete a la comunidad de acceso prioritario',
    lead_form: {
      title: 'Sé el primero en acceder al próximo drop',
      description: 'Recibe una invitación privada antes del lanzamiento público para asegurar tu talla y número de serie exclusivo.',
      button_text: 'Unirme al Drop'
    }
  }
};

export function buildInitialStorefrontSettings(): StorefrontSettingsResponse {
  const keys = Object.keys(INITIAL_STOREFRONT_CONTENT) as StorefrontSectionKey[];
  const now = new Date().toISOString();
  const sections = {} as Record<StorefrontSectionKey, StorefrontSectionSettings>;

  for (const k of keys) {
    const payload = structuredClone(INITIAL_STOREFRONT_CONTENT[k]);
    sections[k] = {
      section_key: k,
      draft_payload: payload,
      published_payload: payload,
      has_pending_draft: false,
      revision_id: '00000000-0000-0000-0000-000000000001',
      published_at: now,
      published_by: 'system',
      updated_at: now,
      updated_by: 'system'
    };
  }

  return {
    sections,
    has_any_pending_draft: false
  };
}

export const INITIAL_ORDERS: AdminOrderDetailOut[] = [
  {
    public_id: '770e8400-e29b-41d4-a716-446655440101',
    order_code: 'ZVN-7K4M9P2X',
    status: 'pending',
    payment_method: 'whatsapp',
    payment_status: 'pending',
    payment_intent_id: null,
    paid_at: null,
    total_cop: 369000,
    item_count: 2,
    has_notes: true,
    notes: 'Cliente solicita coordinar entrega en portería en Medellín.',
    notes_redacted_at: null,
    version: 1,
    created_at: new Date(Date.now() - 2 * 3600000).toISOString(),
    updated_at: new Date(Date.now() - 2 * 3600000).toISOString(),
    items: [
      {
        line_number: 1,
        variant_id: 2,
        sku: 'ZVN-DRP01-TEE01-NEG-M',
        product_slug: 'camiseta-distorsion-optica',
        product_name: 'Camiseta Distorsión Óptica',
        color_code: 'NEG',
        color_name: 'Asfalto Negro',
        size_code: 'M',
        size_label: 'M',
        quantity: 2,
        unit_price_cop: 125000,
        subtotal_cop: 250000,
      },
      {
        line_number: 2,
        variant_id: 5,
        sku: 'ZVN-DRP01-TEE02-NEG-S',
        product_slug: 'camiseta-tipografia-expresiva',
        product_name: 'Camiseta Tipografía Expresiva',
        color_code: 'NEG',
        color_name: 'Asfalto Negro',
        size_code: 'S',
        size_label: 'S',
        quantity: 1,
        unit_price_cop: 119000,
        subtotal_cop: 119000,
      },
    ],
    movements: [],
    audit_trail: [
      {
        id: 901,
        changed_at: new Date(Date.now() - 2 * 3600000).toISOString(),
        actor: 'public:checkout',
        action: 'INSERT',
        changed_columns: null,
        old_values: null,
        new_values: { order_code: 'ZVN-7K4M9P2X', status: 'pending', notes: '[redacted]' },
      },
    ],
  },
  {
    public_id: '770e8400-e29b-41d4-a716-446655440102',
    order_code: 'ZVN-3R8T5W6Y',
    status: 'confirmed',
    payment_method: 'whatsapp',
    payment_status: 'pending',
    payment_intent_id: null,
    paid_at: null,
    total_cop: 125000,
    item_count: 1,
    has_notes: true,
    notes: 'Talla M confirmada por WhatsApp; pendiente soporte de transferencia.',
    notes_redacted_at: null,
    version: 2,
    created_at: new Date(Date.now() - 18 * 3600000).toISOString(),
    updated_at: new Date(Date.now() - 16 * 3600000).toISOString(),
    items: [
      {
        line_number: 1,
        variant_id: 4,
        sku: 'ZVN-DRP01-TEE01-MAR-M',
        product_slug: 'camiseta-distorsion-optica',
        product_name: 'Camiseta Distorsión Óptica',
        color_code: 'MAR',
        color_name: 'Marfil Natural',
        size_code: 'M',
        size_label: 'M',
        quantity: 1,
        unit_price_cop: 125000,
        subtotal_cop: 125000,
      },
    ],
    movements: [
      {
        id: 801,
        sku: 'ZVN-DRP01-TEE01-MAR-M',
        quantity_delta: -1,
        reason: 'cart_confirm',
        reference: 'ZVN-3R8T5W6Y',
        note: 'Confirmación administrativa de pedido ZVN-3R8T5W6Y',
        created_at: new Date(Date.now() - 16 * 3600000).toISOString(),
        created_by: 'operador@zaven.co',
      },
    ],
    audit_trail: [
      {
        id: 903,
        changed_at: new Date(Date.now() - 16 * 3600000).toISOString(),
        actor: 'operador@zaven.co',
        action: 'UPDATE',
        changed_columns: ['notes', 'status', 'version'],
        old_values: { status: 'pending', notes: null, version: 1 },
        new_values: { status: 'confirmed', notes: '[redacted]', version: 2 },
      },
      {
        id: 902,
        changed_at: new Date(Date.now() - 18 * 3600000).toISOString(),
        actor: 'public:checkout',
        action: 'INSERT',
        changed_columns: null,
        old_values: null,
        new_values: { order_code: 'ZVN-3R8T5W6Y', status: 'pending' },
      },
    ],
  },
  {
    public_id: '770e8400-e29b-41d4-a716-446655440103',
    order_code: 'ZVN-9B2C4D6F',
    status: 'paid',
    payment_method: 'whatsapp',
    payment_status: 'paid',
    payment_intent_id: 'NEQ-88442299',
    paid_at: new Date(Date.now() - 28 * 3600000).toISOString(),
    total_cop: 119000,
    item_count: 1,
    has_notes: true,
    notes: 'Pago Nequi acreditado; alistando empaque de despacho.',
    notes_redacted_at: null,
    version: 3,
    created_at: new Date(Date.now() - 32 * 3600000).toISOString(),
    updated_at: new Date(Date.now() - 28 * 3600000).toISOString(),
    items: [
      {
        line_number: 1,
        variant_id: 6,
        sku: 'ZVN-DRP01-TEE02-NEG-M',
        product_slug: 'camiseta-tipografia-expresiva',
        product_name: 'Camiseta Tipografía Expresiva',
        color_code: 'NEG',
        color_name: 'Asfalto Negro',
        size_code: 'M',
        size_label: 'M',
        quantity: 1,
        unit_price_cop: 119000,
        subtotal_cop: 119000,
      },
    ],
    movements: [
      {
        id: 802,
        sku: 'ZVN-DRP01-TEE02-NEG-M',
        quantity_delta: -1,
        reason: 'cart_confirm',
        reference: 'ZVN-9B2C4D6F',
        note: 'Confirmación administrativa de pedido ZVN-9B2C4D6F',
        created_at: new Date(Date.now() - 30 * 3600000).toISOString(),
        created_by: 'operador@zaven.co',
      },
    ],
    audit_trail: [
      {
        id: 905,
        changed_at: new Date(Date.now() - 28 * 3600000).toISOString(),
        actor: 'operador@zaven.co',
        action: 'UPDATE',
        changed_columns: ['paid_at', 'payment_intent_id', 'payment_status', 'status', 'version'],
        old_values: { status: 'confirmed', payment_status: 'pending', version: 2 },
        new_values: { status: 'paid', payment_status: 'paid', notes: '[redacted]', version: 3 },
      },
    ],
  },
  {
    public_id: '770e8400-e29b-41d4-a716-446655440104',
    order_code: 'ZVN-5G7H8J3K',
    status: 'fulfilled',
    payment_method: 'whatsapp',
    payment_status: 'paid',
    payment_intent_id: 'BAN-77332211',
    paid_at: new Date(Date.now() - 5 * 86400000).toISOString(),
    total_cop: 250000,
    item_count: 1,
    has_notes: false,
    notes: null,
    notes_redacted_at: new Date(Date.now() - 2 * 86400000).toISOString(),
    version: 5,
    created_at: new Date(Date.now() - 6 * 86400000).toISOString(),
    updated_at: new Date(Date.now() - 2 * 86400000).toISOString(),
    items: [
      {
        line_number: 1,
        variant_id: 1,
        sku: 'ZVN-DRP01-TEE01-NEG-S',
        product_slug: 'camiseta-distorsion-optica',
        product_name: 'Camiseta Distorsión Óptica',
        color_code: 'NEG',
        color_name: 'Asfalto Negro',
        size_code: 'S',
        size_label: 'S',
        quantity: 2,
        unit_price_cop: 125000,
        subtotal_cop: 250000,
      },
    ],
    movements: [
      {
        id: 803,
        sku: 'ZVN-DRP01-TEE01-NEG-S',
        quantity_delta: -2,
        reason: 'cart_confirm',
        reference: 'ZVN-5G7H8J3K',
        note: 'Confirmación administrativa de pedido ZVN-5G7H8J3K',
        created_at: new Date(Date.now() - 5 * 86400000).toISOString(),
        created_by: 'operador@zaven.co',
      },
    ],
    audit_trail: [
      {
        id: 907,
        changed_at: new Date(Date.now() - 2 * 86400000).toISOString(),
        actor: 'operador@zaven.co',
        action: 'UPDATE',
        changed_columns: ['notes', 'notes_redacted_at', 'version'],
        old_values: { notes: '[redacted]', version: 4 },
        new_values: { notes: null, version: 5 },
      },
    ],
  },
  {
    public_id: '770e8400-e29b-41d4-a716-446655440105',
    order_code: 'ZVN-4L6M8N2P',
    status: 'cancelled',
    payment_method: 'whatsapp',
    payment_status: 'pending',
    payment_intent_id: null,
    paid_at: null,
    total_cop: 125000,
    item_count: 1,
    has_notes: true,
    notes: 'Cliente desistió antes de confirmar disponibilidad.',
    notes_redacted_at: null,
    version: 2,
    created_at: new Date(Date.now() - 3 * 86400000).toISOString(),
    updated_at: new Date(Date.now() - 3 * 86400000 + 3600000).toISOString(),
    items: [
      {
        line_number: 1,
        variant_id: 3,
        sku: 'ZVN-DRP01-TEE01-NEG-L',
        product_slug: 'camiseta-distorsion-optica',
        product_name: 'Camiseta Distorsión Óptica',
        color_code: 'NEG',
        color_name: 'Asfalto Negro',
        size_code: 'L',
        size_label: 'L',
        quantity: 1,
        unit_price_cop: 125000,
        subtotal_cop: 125000,
      },
    ],
    movements: [],
    audit_trail: [
      {
        id: 909,
        changed_at: new Date(Date.now() - 3 * 86400000 + 3600000).toISOString(),
        actor: 'operador@zaven.co',
        action: 'UPDATE',
        changed_columns: ['notes', 'status', 'version'],
        old_values: { status: 'pending', version: 1 },
        new_values: { status: 'cancelled', notes: '[redacted]', version: 2 },
      },
    ],
  },
];


