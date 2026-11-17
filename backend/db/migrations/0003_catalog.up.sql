-- 0003_catalog
-- Colecciones, productos, variantes, medios y guías de tallas.

-- ============================================================ media_assets
-- Metadatos de archivos alojados en almacenamiento de objetos. El binario NO
-- vive en la base de datos (ADR-005).
CREATE TABLE zaven.media_assets (
  id               bigint      GENERATED ALWAYS AS IDENTITY,
  storage_key      text        NOT NULL,
  mime_type        text        NOT NULL,
  width_px         integer     NOT NULL,
  height_px        integer     NOT NULL,
  byte_size        bigint      NOT NULL,
  checksum_sha256  text        NOT NULL,
  alt_text         text,
  is_decorative    boolean     NOT NULL DEFAULT false,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_media_assets PRIMARY KEY (id),
  CONSTRAINT uq_media_assets_storage_key UNIQUE (storage_key),
  CONSTRAINT ck_media_assets_storage_key_length CHECK (char_length(storage_key) BETWEEN 1 AND 512),
  CONSTRAINT ck_media_assets_mime_type_allowed
    CHECK (mime_type IN ('image/webp','image/avif','image/jpeg','image/png','image/svg+xml')),
  CONSTRAINT ck_media_assets_dimensions_positive CHECK (width_px > 0 AND height_px > 0),
  CONSTRAINT ck_media_assets_byte_size_positive CHECK (byte_size > 0),
  CONSTRAINT ck_media_assets_checksum_sha256_format CHECK (checksum_sha256 ~ '^[0-9a-f]{64}$'),
  CONSTRAINT ck_media_assets_alt_text_length CHECK (alt_text IS NULL OR char_length(alt_text) <= 300),
  -- Accesibilidad (design language): toda imagen informativa lleva texto alternativo.
  CONSTRAINT ck_media_assets_alt_text_or_decorative
    CHECK (is_decorative OR (alt_text IS NOT NULL AND btrim(alt_text) <> ''))
);
COMMENT ON TABLE  zaven.media_assets IS 'Metadatos de imágenes en almacenamiento de objetos. Un cambio de contenido es un asset nuevo (inmutable).';
COMMENT ON COLUMN zaven.media_assets.storage_key IS 'Ruta/clave del objeto en el bucket, p. ej. zaven_product_distorsion_front_1200x1500_v01.webp. Inmutable.';
COMMENT ON COLUMN zaven.media_assets.checksum_sha256 IS 'SHA-256 hexadecimal en minúsculas; detecta duplicados y corrupción.';
COMMENT ON COLUMN zaven.media_assets.alt_text IS 'Texto alternativo. Obligatorio salvo que la imagen sea decorativa.';
COMMENT ON COLUMN zaven.media_assets.is_decorative IS 'true = imagen decorativa (alt vacío en HTML).';

CREATE TRIGGER trg_media_assets_before_update_immutable_file
  BEFORE UPDATE ON zaven.media_assets FOR EACH ROW
  EXECUTE FUNCTION zaven.tg_immutable_columns('storage_key','mime_type','width_px','height_px','byte_size','checksum_sha256');

-- ============================================================= collections
CREATE TABLE zaven.collections (
  id                    bigint      GENERATED ALWAYS AS IDENTITY,
  slug                  text        NOT NULL,
  name                  text        NOT NULL,
  description           text,
  status                text        NOT NULL DEFAULT 'draft',
  launch_at             timestamptz,
  cover_media_id        bigint,
  cover_mobile_media_id bigint,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_collections PRIMARY KEY (id),
  CONSTRAINT uq_collections_slug UNIQUE (slug),
  CONSTRAINT uq_collections_name UNIQUE (name),
  CONSTRAINT fk_collections_cover_media_id FOREIGN KEY (cover_media_id)
    REFERENCES zaven.media_assets (id) ON DELETE RESTRICT,
  CONSTRAINT fk_collections_cover_mobile_media_id FOREIGN KEY (cover_mobile_media_id)
    REFERENCES zaven.media_assets (id) ON DELETE RESTRICT,
  CONSTRAINT ck_collections_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) <= 80),
  CONSTRAINT ck_collections_name_length CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  CONSTRAINT ck_collections_description_length CHECK (description IS NULL OR char_length(description) <= 5000),
  CONSTRAINT ck_collections_status_valid CHECK (status IN ('draft','published','archived')),
  -- Publicar una colección exige fecha de lanzamiento (puede ser futura: teaser).
  CONSTRAINT ck_collections_published_requires_launch_at CHECK (status <> 'published' OR launch_at IS NOT NULL)
);
COMMENT ON TABLE  zaven.collections IS 'Drop/colección de lanzamiento.';
COMMENT ON COLUMN zaven.collections.status IS 'draft = interna; published = visible (anunciada); archived = retirada. La salida a "vivo" depende de launch_at, no de un cambio de estado.';
COMMENT ON COLUMN zaven.collections.launch_at IS 'Instante de lanzamiento. Con status=published y launch_at futuro la colección es pública como teaser y sus productos permanecen ocultos hasta esa fecha.';
COMMENT ON COLUMN zaven.collections.cover_media_id IS 'Imagen de campaña (escritorio) del Hero.';
COMMENT ON COLUMN zaven.collections.cover_mobile_media_id IS 'Recorte móvil de la imagen de campaña (el design language exige recorte móvil propio).';

CREATE TRIGGER trg_collections_before_update_set_updated_at
  BEFORE UPDATE ON zaven.collections FOR EACH ROW EXECUTE FUNCTION zaven.tg_set_updated_at();

-- ============================================================= size_charts
-- La medida de una prenda depende del PATRÓN (molde) y la talla, no del diseño
-- estampado: varias piezas comparten guía. Ver docs/04 (dependencias funcionales).
CREATE TABLE zaven.size_charts (
  id            bigint        GENERATED ALWAYS AS IDENTITY,
  name          text          NOT NULL,
  tolerance_cm  numeric(3,1),
  notes         text,
  created_at    timestamptz   NOT NULL DEFAULT now(),
  updated_at    timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT pk_size_charts PRIMARY KEY (id),
  CONSTRAINT uq_size_charts_name UNIQUE (name),
  CONSTRAINT ck_size_charts_name_length CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  CONSTRAINT ck_size_charts_tolerance_non_negative CHECK (tolerance_cm IS NULL OR tolerance_cm >= 0),
  CONSTRAINT ck_size_charts_notes_length CHECK (notes IS NULL OR char_length(notes) <= 1000)
);
COMMENT ON TABLE  zaven.size_charts IS 'Guía de tallas de un patrón/molde, compartida por las piezas que lo usan.';
COMMENT ON COLUMN zaven.size_charts.tolerance_cm IS 'Tolerancia de medición (± cm) si el taller la confirma.';

CREATE TRIGGER trg_size_charts_before_update_set_updated_at
  BEFORE UPDATE ON zaven.size_charts FOR EACH ROW EXECUTE FUNCTION zaven.tg_set_updated_at();

CREATE TABLE zaven.size_chart_measurements (
  size_chart_id  bigint        NOT NULL,
  size_id        smallint      NOT NULL,
  width_cm       numeric(5,1)  NOT NULL,
  length_cm      numeric(5,1)  NOT NULL,
  created_at     timestamptz   NOT NULL DEFAULT now(),
  updated_at     timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT pk_size_chart_measurements PRIMARY KEY (size_chart_id, size_id),
  CONSTRAINT fk_size_chart_measurements_size_chart_id FOREIGN KEY (size_chart_id)
    REFERENCES zaven.size_charts (id) ON DELETE CASCADE,
  CONSTRAINT fk_size_chart_measurements_size_id FOREIGN KEY (size_id)
    REFERENCES zaven.sizes (id) ON DELETE RESTRICT,
  CONSTRAINT ck_size_chart_measurements_width_range CHECK (width_cm > 0 AND width_cm <= 200),
  CONSTRAINT ck_size_chart_measurements_length_range CHECK (length_cm > 0 AND length_cm <= 200)
);
COMMENT ON TABLE  zaven.size_chart_measurements IS 'Medidas reales de la prenda por talla (ancho y largo), medidas sobre la prenda, no sobre el cuerpo.';
COMMENT ON COLUMN zaven.size_chart_measurements.width_cm IS 'Ancho de la prenda en cm.';
COMMENT ON COLUMN zaven.size_chart_measurements.length_cm IS 'Largo de la prenda en cm.';

CREATE TRIGGER trg_size_chart_measurements_before_update_set_updated_at
  BEFORE UPDATE ON zaven.size_chart_measurements FOR EACH ROW EXECUTE FUNCTION zaven.tg_set_updated_at();

-- ============================================================== products
CREATE TABLE zaven.products (
  id                   bigint      GENERATED ALWAYS AS IDENTITY,
  collection_id        bigint      NOT NULL,
  code                 text        NOT NULL,
  slug                 text        NOT NULL,
  name                 text        NOT NULL,
  concept_summary      text,
  description          text,
  price_cop            bigint,
  status               text        NOT NULL DEFAULT 'draft',
  sort_order           integer     NOT NULL DEFAULT 0,
  -- Ficha técnica (sección "Anatomía de la prenda" del copy)
  fit_type_id          smallint,
  print_technique_id   smallint,
  print_placement      text,
  fabric_composition   text,
  fabric_weight_gsm    smallint,
  care_instructions    text,
  size_chart_id        bigint,
  specs_verified_at    timestamptz,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_products PRIMARY KEY (id),
  CONSTRAINT uq_products_code UNIQUE (code),
  CONSTRAINT uq_products_slug UNIQUE (slug),
  CONSTRAINT uq_products_collection_id_name UNIQUE (collection_id, name),
  CONSTRAINT fk_products_collection_id FOREIGN KEY (collection_id)
    REFERENCES zaven.collections (id) ON DELETE RESTRICT,
  CONSTRAINT fk_products_fit_type_id FOREIGN KEY (fit_type_id)
    REFERENCES zaven.fit_types (id) ON DELETE RESTRICT,
  CONSTRAINT fk_products_print_technique_id FOREIGN KEY (print_technique_id)
    REFERENCES zaven.print_techniques (id) ON DELETE RESTRICT,
  CONSTRAINT fk_products_size_chart_id FOREIGN KEY (size_chart_id)
    REFERENCES zaven.size_charts (id) ON DELETE RESTRICT,
  CONSTRAINT ck_products_code_format CHECK (code ~ '^[A-Z0-9]{2,8}$'),
  CONSTRAINT ck_products_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) <= 80),
  CONSTRAINT ck_products_name_length CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  CONSTRAINT ck_products_concept_summary_length CHECK (concept_summary IS NULL OR char_length(concept_summary) <= 280),
  CONSTRAINT ck_products_description_length CHECK (description IS NULL OR char_length(description) <= 5000),
  CONSTRAINT ck_products_price_cop_positive CHECK (price_cop IS NULL OR price_cop > 0),
  CONSTRAINT ck_products_status_valid CHECK (status IN ('draft','published','archived')),
  CONSTRAINT ck_products_print_placement_length CHECK (print_placement IS NULL OR char_length(btrim(print_placement)) BETWEEN 1 AND 80),
  CONSTRAINT ck_products_fabric_composition_length CHECK (fabric_composition IS NULL OR char_length(btrim(fabric_composition)) BETWEEN 1 AND 200),
  CONSTRAINT ck_products_fabric_weight_gsm_range CHECK (fabric_weight_gsm IS NULL OR fabric_weight_gsm BETWEEN 1 AND 1000),
  CONSTRAINT ck_products_care_instructions_length CHECK (care_instructions IS NULL OR char_length(btrim(care_instructions)) BETWEEN 1 AND 1000),
  -- Política de "información verificable" (copy + design language): no se publica
  -- una pieza sin ficha técnica confirmada. Es relajable editando solo esta restricción.
  CONSTRAINT ck_products_published_requires_datasheet CHECK (
    status <> 'published' OR (
      price_cop IS NOT NULL AND size_chart_id IS NOT NULL AND fit_type_id IS NOT NULL
      AND print_technique_id IS NOT NULL AND fabric_composition IS NOT NULL
      AND care_instructions IS NOT NULL AND specs_verified_at IS NOT NULL)
  )
);
COMMENT ON TABLE  zaven.products IS 'Pieza (camiseta) con nombre conceptual. Pertenece a una colección. No contiene color/talla: eso son variantes.';
COMMENT ON COLUMN zaven.products.code IS 'Código corto en mayúsculas, raíz del SKU. Inmutable.';
COMMENT ON COLUMN zaven.products.name IS 'Nombre conceptual de la pieza (p. ej. DISTORSIÓN), no una denominación genérica.';
COMMENT ON COLUMN zaven.products.concept_summary IS 'Una línea sobre el concepto de la ilustración (tarjeta de producto).';
COMMENT ON COLUMN zaven.products.price_cop IS 'Precio de lista en pesos colombianos enteros (COP no circula con decimales). NULL mientras sea borrador.';
COMMENT ON COLUMN zaven.products.status IS 'draft | published | archived. Disponibilidad NO se guarda aquí: se deriva del inventario.';
COMMENT ON COLUMN zaven.products.sort_order IS 'Orden manual dentro de la colección.';
COMMENT ON COLUMN zaven.products.print_placement IS 'Ubicación del gráfico (frontal, posterior, etc.), texto libre corto.';
COMMENT ON COLUMN zaven.products.fabric_weight_gsm IS 'Gramaje del tejido en g/m². Solo si está confirmado por el proveedor.';
COMMENT ON COLUMN zaven.products.specs_verified_at IS 'Momento en que alguien confirmó que la ficha técnica es real. Requisito para publicar.';

CREATE TRIGGER trg_products_before_update_set_updated_at
  BEFORE UPDATE ON zaven.products FOR EACH ROW EXECUTE FUNCTION zaven.tg_set_updated_at();
CREATE TRIGGER trg_products_before_update_immutable_code
  BEFORE UPDATE ON zaven.products FOR EACH ROW EXECUTE FUNCTION zaven.tg_immutable_columns('code');

-- ======================================================== product_variants
CREATE TABLE zaven.product_variants (
  id          bigint      GENERATED ALWAYS AS IDENTITY,
  product_id  bigint      NOT NULL,
  color_id    smallint    NOT NULL,
  size_id     smallint    NOT NULL,
  sku         text        NOT NULL,
  is_active   boolean     NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_product_variants PRIMARY KEY (id),
  CONSTRAINT uq_product_variants_product_id_color_id_size_id UNIQUE (product_id, color_id, size_id),
  CONSTRAINT uq_product_variants_sku UNIQUE (sku),
  CONSTRAINT fk_product_variants_product_id FOREIGN KEY (product_id)
    REFERENCES zaven.products (id) ON DELETE CASCADE,
  CONSTRAINT fk_product_variants_color_id FOREIGN KEY (color_id)
    REFERENCES zaven.colors (id) ON DELETE RESTRICT,
  CONSTRAINT fk_product_variants_size_id FOREIGN KEY (size_id)
    REFERENCES zaven.sizes (id) ON DELETE RESTRICT,
  CONSTRAINT ck_product_variants_sku_format CHECK (sku ~ '^ZVN-[A-Z0-9]{2,8}-[A-Z0-9]{2,4}-[A-Z0-9]{1,4}$')
);
COMMENT ON TABLE  zaven.product_variants IS 'Unidad vendible y controlable en inventario: pieza + color + talla.';
COMMENT ON COLUMN zaven.product_variants.sku IS 'ZVN-{producto}-{color}-{talla}. Derivado y validado por trigger; inmutable.';
COMMENT ON COLUMN zaven.product_variants.is_active IS 'false = variante retirada (no se ofrece). Nunca se borra si tiene historial de inventario.';

-- El SKU es derivado: se genera si no viene y, si viene, debe coincidir.
CREATE FUNCTION zaven.build_sku(p_product_code text, p_color_code text, p_size_code text)
RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE
AS $$ SELECT 'ZVN-' || p_product_code || '-' || p_color_code || '-' || p_size_code $$;
COMMENT ON FUNCTION zaven.build_sku(text, text, text) IS 'Convención de SKU: ZVN-{producto}-{color}-{talla}.';

CREATE FUNCTION zaven.tg_product_variants_derive_sku() RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_expected text;
BEGIN
  SELECT zaven.build_sku(p.code, c.code, s.code)
    INTO v_expected
    FROM zaven.products p, zaven.colors c, zaven.sizes s
   WHERE p.id = NEW.product_id AND c.id = NEW.color_id AND s.id = NEW.size_id;

  IF v_expected IS NULL THEN
    -- Algún FK no existe: que lo reporte la propia restricción FK.
    RETURN NEW;
  END IF;

  IF NEW.sku IS NULL THEN
    NEW.sku := v_expected;
  ELSIF NEW.sku <> v_expected THEN
    RAISE EXCEPTION 'sku % does not match the convention (expected %)', NEW.sku, v_expected
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END
$$;
COMMENT ON FUNCTION zaven.tg_product_variants_derive_sku() IS 'Trigger BEFORE INSERT: deriva/valida el SKU.';

CREATE TRIGGER trg_product_variants_before_insert_derive_sku
  BEFORE INSERT ON zaven.product_variants FOR EACH ROW EXECUTE FUNCTION zaven.tg_product_variants_derive_sku();
CREATE TRIGGER trg_product_variants_before_update_set_updated_at
  BEFORE UPDATE ON zaven.product_variants FOR EACH ROW EXECUTE FUNCTION zaven.tg_set_updated_at();
CREATE TRIGGER trg_product_variants_before_update_immutable_identity
  BEFORE UPDATE ON zaven.product_variants FOR EACH ROW
  EXECUTE FUNCTION zaven.tg_immutable_columns('product_id','color_id','size_id','sku');

-- ============================================================ product_media
CREATE TABLE zaven.product_media (
  id              bigint      GENERATED ALWAYS AS IDENTITY,
  product_id      bigint      NOT NULL,
  media_asset_id  bigint      NOT NULL,
  color_id        smallint,
  role            text        NOT NULL,
  position        smallint    NOT NULL DEFAULT 0,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_product_media PRIMARY KEY (id),
  CONSTRAINT uq_product_media_product_asset_role_color
    UNIQUE NULLS NOT DISTINCT (product_id, media_asset_id, role, color_id),
  CONSTRAINT fk_product_media_product_id FOREIGN KEY (product_id)
    REFERENCES zaven.products (id) ON DELETE CASCADE,
  CONSTRAINT fk_product_media_media_asset_id FOREIGN KEY (media_asset_id)
    REFERENCES zaven.media_assets (id) ON DELETE RESTRICT,
  CONSTRAINT fk_product_media_color_id FOREIGN KEY (color_id)
    REFERENCES zaven.colors (id) ON DELETE RESTRICT,
  CONSTRAINT ck_product_media_role_valid
    CHECK (role IN ('cover','gallery','fabric_detail','print_detail','fit_reference')),
  CONSTRAINT ck_product_media_position_non_negative CHECK (position >= 0)
);
COMMENT ON TABLE  zaven.product_media IS 'Relación N:M producto↔imagen, con rol y orden. Un mismo asset puede servir a varias piezas.';
COMMENT ON COLUMN zaven.product_media.color_id IS 'NULL = aplica a todos los colores; con valor = fotografía específica de ese color.';
COMMENT ON COLUMN zaven.product_media.role IS 'cover | gallery | fabric_detail | print_detail | fit_reference (alineados con la sección Anatomía de la prenda).';

-- A lo sumo una portada por (producto, color); la genérica (color NULL) cuenta como un "color" más.
CREATE UNIQUE INDEX ux_product_media_cover_per_color
  ON zaven.product_media (product_id, COALESCE(color_id, 0))
  WHERE role = 'cover';
