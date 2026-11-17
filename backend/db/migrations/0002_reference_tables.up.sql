-- 0002_reference_tables
-- Diccionarios de valores controlados. Son tablas (no ENUM) porque su contenido
-- lo gestiona el negocio sin necesidad de una migración (ADR-006).

-- ---------------------------------------------------------------- sizes
CREATE TABLE zaven.sizes (
  id          smallint    GENERATED ALWAYS AS IDENTITY,
  code        text        NOT NULL,
  label       text        NOT NULL,
  sort_order  smallint    NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_sizes PRIMARY KEY (id),
  CONSTRAINT uq_sizes_code UNIQUE (code),
  CONSTRAINT ck_sizes_code_format CHECK (code ~ '^[A-Z0-9]{1,4}$'),
  CONSTRAINT ck_sizes_label_not_blank CHECK (btrim(label) <> ''),
  CONSTRAINT ck_sizes_sort_order_non_negative CHECK (sort_order >= 0)
);
COMMENT ON TABLE  zaven.sizes IS 'Tallas posibles. Que una talla exista aquí no implica que ZAVEN la ofrezca: eso lo define product_variants.';
COMMENT ON COLUMN zaven.sizes.code IS 'Código corto en mayúsculas; segmento del SKU. Inmutable.';
COMMENT ON COLUMN zaven.sizes.label IS 'Texto mostrado al cliente.';
COMMENT ON COLUMN zaven.sizes.sort_order IS 'Orden de presentación (XS antes que XXL). Se admiten empates.';

CREATE TRIGGER trg_sizes_before_update_set_updated_at
  BEFORE UPDATE ON zaven.sizes FOR EACH ROW EXECUTE FUNCTION zaven.tg_set_updated_at();
CREATE TRIGGER trg_sizes_before_update_immutable_code
  BEFORE UPDATE ON zaven.sizes FOR EACH ROW EXECUTE FUNCTION zaven.tg_immutable_columns('code');

-- --------------------------------------------------------------- colors
CREATE TABLE zaven.colors (
  id          smallint    GENERATED ALWAYS AS IDENTITY,
  code        text        NOT NULL,
  name        text        NOT NULL,
  hex_code    text        NOT NULL,
  is_active   boolean     NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_colors PRIMARY KEY (id),
  CONSTRAINT uq_colors_code UNIQUE (code),
  CONSTRAINT uq_colors_name UNIQUE (name),
  CONSTRAINT ck_colors_code_format CHECK (code ~ '^[A-Z0-9]{2,4}$'),
  CONSTRAINT ck_colors_name_not_blank CHECK (btrim(name) <> ''),
  CONSTRAINT ck_colors_hex_code_format CHECK (hex_code ~ '^#[0-9A-F]{6}$')
);
COMMENT ON TABLE  zaven.colors IS 'Colores de PRENDA. No son los colores de la paleta de marca (Asfalto, Marfil, Naranja Señal).';
COMMENT ON COLUMN zaven.colors.code IS 'Código corto en mayúsculas; segmento del SKU. Inmutable.';
COMMENT ON COLUMN zaven.colors.hex_code IS 'Muestra de color para la interfaz, en mayúsculas (#RRGGBB). Referencial: la fotografía real es la fuente de verdad.';
COMMENT ON COLUMN zaven.colors.is_active IS 'false = no usar en variantes nuevas; las existentes se conservan.';

CREATE TRIGGER trg_colors_before_update_set_updated_at
  BEFORE UPDATE ON zaven.colors FOR EACH ROW EXECUTE FUNCTION zaven.tg_set_updated_at();
CREATE TRIGGER trg_colors_before_update_immutable_code
  BEFORE UPDATE ON zaven.colors FOR EACH ROW EXECUTE FUNCTION zaven.tg_immutable_columns('code');

-- ------------------------------------------------------------ fit_types
CREATE TABLE zaven.fit_types (
  id          smallint    GENERATED ALWAYS AS IDENTITY,
  code        text        NOT NULL,
  name        text        NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_fit_types PRIMARY KEY (id),
  CONSTRAINT uq_fit_types_code UNIQUE (code),
  CONSTRAINT uq_fit_types_name UNIQUE (name),
  CONSTRAINT ck_fit_types_code_format CHECK (code ~ '^[a-z][a-z0-9_]*$'),
  CONSTRAINT ck_fit_types_name_not_blank CHECK (btrim(name) <> '')
);
COMMENT ON TABLE zaven.fit_types IS 'Tipos de corte/silueta (regular, oversize, u otros que defina el negocio). Sirve de filtro de catálogo.';

CREATE TRIGGER trg_fit_types_before_update_set_updated_at
  BEFORE UPDATE ON zaven.fit_types FOR EACH ROW EXECUTE FUNCTION zaven.tg_set_updated_at();

-- ----------------------------------------------------- print_techniques
CREATE TABLE zaven.print_techniques (
  id          smallint    GENERATED ALWAYS AS IDENTITY,
  code        text        NOT NULL,
  name        text        NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_print_techniques PRIMARY KEY (id),
  CONSTRAINT uq_print_techniques_code UNIQUE (code),
  CONSTRAINT uq_print_techniques_name UNIQUE (name),
  CONSTRAINT ck_print_techniques_code_format CHECK (code ~ '^[a-z][a-z0-9_]*$'),
  CONSTRAINT ck_print_techniques_name_not_blank CHECK (btrim(name) <> '')
);
COMMENT ON TABLE zaven.print_techniques IS 'Técnicas de impresión reales utilizadas (serigrafía, DTF, u otras). Solo se registran técnicas realmente empleadas.';

CREATE TRIGGER trg_print_techniques_before_update_set_updated_at
  BEFORE UPDATE ON zaven.print_techniques FOR EACH ROW EXECUTE FUNCTION zaven.tg_set_updated_at();
