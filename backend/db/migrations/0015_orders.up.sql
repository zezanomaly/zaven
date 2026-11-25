-- 0015_orders.up.sql
-- Carrito de compras integrado, checkout público por WhatsApp, máquina de estados
-- de pedidos, sincronización contable append-only con inventario y anonimización
-- de notas operativas conforme a la Ley 1581 de 2012 (035-shopping-cart-orders).

SET search_path = zaven, pg_temp;

-- ============================================================================
-- 1. Extensión del libro mayor inmutable zaven.inventory_movements
-- ============================================================================

ALTER TABLE zaven.inventory_movements
  DROP CONSTRAINT ck_inventory_movements_reason_valid,
  DROP CONSTRAINT ck_inventory_movements_reason_matches_sign;

ALTER TABLE zaven.inventory_movements
  ADD CONSTRAINT ck_inventory_movements_reason_valid CHECK (
    reason IN ('initial_stock', 'restock', 'adjustment', 'write_off', 'cart_confirm', 'cart_cancel')
  ),
  ADD CONSTRAINT ck_inventory_movements_reason_matches_sign CHECK (
    (reason IN ('initial_stock', 'restock', 'cart_cancel') AND quantity_delta > 0)
    OR (reason IN ('write_off', 'cart_confirm') AND quantity_delta < 0)
    OR reason = 'adjustment'
  );

COMMENT ON COLUMN zaven.inventory_movements.reason IS
  'initial_stock | restock | adjustment | write_off | cart_confirm | cart_cancel.';

CREATE INDEX ix_inventory_movements_reference
  ON zaven.inventory_movements (reference)
  WHERE reference IS NOT NULL;

CREATE UNIQUE INDEX ux_inventory_movements_order_reason_variant
  ON zaven.inventory_movements (variant_id, reason, reference)
  WHERE reason IN ('cart_confirm', 'cart_cancel');

-- ============================================================================
-- 2. Tabla principal de pedidos zaven.orders
-- ============================================================================

CREATE TABLE zaven.orders (
  id                        bigint      GENERATED ALWAYS AS IDENTITY,
  public_id                 uuid        NOT NULL DEFAULT gen_random_uuid(),
  order_code                text        NOT NULL,
  user_public_id            uuid        NULL,
  status                    text        NOT NULL DEFAULT 'pending',
  payment_method            text        NOT NULL DEFAULT 'whatsapp',
  payment_status            text        NOT NULL DEFAULT 'pending',
  payment_intent_id         text        NULL,
  paid_at                   timestamptz NULL,
  total_cop                 bigint      NOT NULL,
  item_count                smallint    NOT NULL,
  notes                     text        NULL,
  notes_redacted_at         timestamptz NULL,
  checkout_idempotency_key  text        NULL,
  version                   integer     NOT NULL DEFAULT 1,
  created_at                timestamptz NOT NULL DEFAULT now(),
  updated_at                timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT pk_orders PRIMARY KEY (id),
  CONSTRAINT uq_orders_public_id UNIQUE (public_id),
  CONSTRAINT uq_orders_order_code UNIQUE (order_code),
  CONSTRAINT ck_orders_order_code_format CHECK (
    order_code ~ '^ZVN-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$'
  ),
  CONSTRAINT ck_orders_status_valid CHECK (
    status IN ('pending', 'confirmed', 'paid', 'fulfilled', 'cancelled')
  ),
  CONSTRAINT ck_orders_payment_method_valid CHECK (
    payment_method IN ('whatsapp', 'stripe', 'mercadopago')
  ),
  CONSTRAINT ck_orders_payment_status_valid CHECK (
    payment_status IN ('pending', 'paid', 'failed')
  ),
  CONSTRAINT ck_orders_payment_intent_length CHECK (
    payment_intent_id IS NULL OR char_length(btrim(payment_intent_id)) BETWEEN 1 AND 255
  ),
  CONSTRAINT ck_orders_paid_status_consistency CHECK (
    status <> 'paid' OR (payment_status = 'paid' AND paid_at IS NOT NULL)
  ),
  CONSTRAINT ck_orders_payment_paid_requires_paid_at CHECK (
    payment_status <> 'paid' OR paid_at IS NOT NULL
  ),
  CONSTRAINT ck_orders_total_cop_positive CHECK (total_cop > 0),
  CONSTRAINT ck_orders_item_count_bounds CHECK (item_count BETWEEN 1 AND 20),
  CONSTRAINT ck_orders_notes_length CHECK (notes IS NULL OR char_length(notes) <= 1000),
  CONSTRAINT ck_orders_idempotency_key_format CHECK (
    checkout_idempotency_key IS NULL OR checkout_idempotency_key ~ '^[A-Za-z0-9_-]{16,128}$'
  ),
  CONSTRAINT ck_orders_version_positive CHECK (version >= 1)
);

COMMENT ON TABLE zaven.orders IS
  'Pedidos comerciales originados en el checkout público de WhatsApp y gestionados desde el backoffice.';
COMMENT ON COLUMN zaven.orders.id IS
  'Clave primaria interna (nunca expuesta en contratos públicos).';
COMMENT ON COLUMN zaven.orders.public_id IS
  'Identificador público opaco único (UUID v4) inmutable.';
COMMENT ON COLUMN zaven.orders.order_code IS
  'Referencia legible no predecible ZVN-XXXXXXXX (12 caracteres sin ambiguos), inmutable.';
COMMENT ON COLUMN zaven.orders.user_public_id IS
  'Vínculo opcional reservado para cuentas futuras de comprador sin migración destructiva.';
COMMENT ON COLUMN zaven.orders.status IS
  'Estado operativo del pedido: pending | confirmed | paid | fulfilled | cancelled.';
COMMENT ON COLUMN zaven.orders.payment_method IS
  'Método comercial de pago desacoplado: whatsapp | stripe | mercadopago.';
COMMENT ON COLUMN zaven.orders.payment_status IS
  'Estado del cobro: pending | paid | failed.';
COMMENT ON COLUMN zaven.orders.payment_intent_id IS
  'Identificador externo opcional de transacción para pasarelas futuras (1..255 caracteres).';
COMMENT ON COLUMN zaven.orders.paid_at IS
  'Marca temporal de acreditación efectiva del pago (obligatoria cuando payment_status = paid).';
COMMENT ON COLUMN zaven.orders.total_cop IS
  'Monto total entero exacto en pesos colombianos (COP), igual a la suma de subtotales.';
COMMENT ON COLUMN zaven.orders.item_count IS
  'Cantidad de líneas distintas en el pedido (1..20).';
COMMENT ON COLUMN zaven.orders.notes IS
  'Notas operativas internas en texto plano (<= 1000 caracteres), enmascaradas en auditoría y anonimizables.';
COMMENT ON COLUMN zaven.orders.notes_redacted_at IS
  'Marca temporal de supresión/anonimización irreversible de notas bajo Ley 1581 de 2012.';
COMMENT ON COLUMN zaven.orders.checkout_idempotency_key IS
  'Clave de deduplicación de intento de checkout público (16..128 caracteres).';
COMMENT ON COLUMN zaven.orders.version IS
  'Contador monótono (>= 1) para control de concurrencia optimista e idempotencia.';
COMMENT ON COLUMN zaven.orders.created_at IS
  'Marca temporal UTC de registro inicial del pedido.';
COMMENT ON COLUMN zaven.orders.updated_at IS
  'Marca temporal UTC de última actualización del pedido.';

CREATE UNIQUE INDEX ux_orders_checkout_idempotency_key
  ON zaven.orders (checkout_idempotency_key)
  WHERE checkout_idempotency_key IS NOT NULL;

CREATE INDEX ix_orders_created_at_desc
  ON zaven.orders (created_at DESC, id DESC);

CREATE INDEX ix_orders_status_created_at_desc
  ON zaven.orders (status, created_at DESC, id DESC);

-- Función disparadora para hacer cumplir la máquina de estados y monotonicidad de versión en motor
CREATE FUNCTION zaven.tg_orders_enforce_state_machine()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, zaven, pg_temp
AS $$
BEGIN
  IF NEW.version < OLD.version THEN
    RAISE EXCEPTION 'zaven:version_conflict';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF OLD.status = 'pending' AND NEW.status IN ('confirmed', 'cancelled') THEN
      RETURN NEW;
    ELSIF OLD.status = 'confirmed' AND NEW.status IN ('paid', 'fulfilled', 'cancelled') THEN
      RETURN NEW;
    ELSIF OLD.status = 'paid' AND NEW.status IN ('fulfilled', 'cancelled') THEN
      RETURN NEW;
    ELSE
      RAISE EXCEPTION 'zaven:invalid_order_transition';
    END IF;
  END IF;

  RETURN NEW;
END
$$;

COMMENT ON FUNCTION zaven.tg_orders_enforce_state_machine() IS
  'Trigger BEFORE UPDATE en orders: impone en motor el grafo permitido de estados y monotonicidad de version.';

CREATE TRIGGER trg_orders_before_update_set_updated_at
  BEFORE UPDATE ON zaven.orders
  FOR EACH ROW EXECUTE FUNCTION zaven.tg_set_updated_at();

CREATE TRIGGER trg_orders_before_update_immutable_identity
  BEFORE UPDATE ON zaven.orders
  FOR EACH ROW EXECUTE FUNCTION zaven.tg_immutable_columns(
    'public_id', 'order_code', 'total_cop', 'item_count', 'checkout_idempotency_key', 'created_at'
  );

CREATE TRIGGER trg_orders_before_update_state_machine
  BEFORE UPDATE ON zaven.orders
  FOR EACH ROW EXECUTE FUNCTION zaven.tg_orders_enforce_state_machine();

CREATE TRIGGER trg_orders_after_change_audit
  AFTER INSERT OR UPDATE OR DELETE ON zaven.orders
  FOR EACH ROW EXECUTE FUNCTION audit.tg_log_change('id', 'notes');

-- ============================================================================
-- 3. Tabla append-only de líneas congeladas zaven.order_items
-- ============================================================================

CREATE TABLE zaven.order_items (
  id              bigint      GENERATED ALWAYS AS IDENTITY,
  order_id        bigint      NOT NULL,
  variant_id      bigint      NOT NULL,
  line_number     smallint    NOT NULL,
  sku             text        NOT NULL,
  product_slug    text        NOT NULL,
  product_name    text        NOT NULL,
  color_code      text        NOT NULL,
  color_name      text        NOT NULL,
  size_code       text        NOT NULL,
  size_label      text        NOT NULL,
  quantity        smallint    NOT NULL,
  unit_price_cop  bigint      NOT NULL,
  subtotal_cop    bigint      NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT pk_order_items PRIMARY KEY (id),
  CONSTRAINT fk_order_items_order_id FOREIGN KEY (order_id)
    REFERENCES zaven.orders (id) ON DELETE RESTRICT,
  CONSTRAINT fk_order_items_variant_id FOREIGN KEY (variant_id)
    REFERENCES zaven.product_variants (id) ON DELETE RESTRICT,
  CONSTRAINT uq_order_items_order_id_variant_id UNIQUE (order_id, variant_id),
  CONSTRAINT uq_order_items_order_id_line_number UNIQUE (order_id, line_number),
  CONSTRAINT ck_order_items_line_number_bounds CHECK (line_number BETWEEN 1 AND 20),
  CONSTRAINT ck_order_items_quantity_bounds CHECK (quantity BETWEEN 1 AND 10),
  CONSTRAINT ck_order_items_subtotal_exact CHECK (
    unit_price_cop > 0 AND subtotal_cop = quantity::bigint * unit_price_cop
  )
);

COMMENT ON TABLE zaven.order_items IS
  'Instantánea histórica inmutable (append-only) de las líneas comercializadas en cada pedido.';
COMMENT ON COLUMN zaven.order_items.id IS
  'Clave primaria interna de la línea.';
COMMENT ON COLUMN zaven.order_items.order_id IS
  'Pedido padre (ON DELETE RESTRICT).';
COMMENT ON COLUMN zaven.order_items.variant_id IS
  'Variante física referenciada (ON DELETE RESTRICT impide borrar variantes con historial comercial).';
COMMENT ON COLUMN zaven.order_items.line_number IS
  'Posición correlativa dentro del pedido (1..20).';
COMMENT ON COLUMN zaven.order_items.sku IS
  'Instantánea del SKU oficial al momento del checkout.';
COMMENT ON COLUMN zaven.order_items.product_slug IS
  'Instantánea del slug público de la prenda al momento del checkout.';
COMMENT ON COLUMN zaven.order_items.product_name IS
  'Instantánea del nombre comercial de la prenda al momento del checkout.';
COMMENT ON COLUMN zaven.order_items.color_code IS
  'Instantánea del código de color al momento del checkout.';
COMMENT ON COLUMN zaven.order_items.color_name IS
  'Instantánea del nombre legible del color al momento del checkout.';
COMMENT ON COLUMN zaven.order_items.size_code IS
  'Instantánea del código de talla al momento del checkout.';
COMMENT ON COLUMN zaven.order_items.size_label IS
  'Instantánea de la etiqueta de talla al momento del checkout.';
COMMENT ON COLUMN zaven.order_items.quantity IS
  'Cantidad entera solicitada (1..10).';
COMMENT ON COLUMN zaven.order_items.unit_price_cop IS
  'Precio unitario oficial vigente en COP al momento de registrar el pedido.';
COMMENT ON COLUMN zaven.order_items.subtotal_cop IS
  'Subtotal entero exacto en COP (quantity * unit_price_cop).';
COMMENT ON COLUMN zaven.order_items.created_at IS
  'Marca temporal UTC de creación de la línea.';

CREATE INDEX ix_order_items_variant_id
  ON zaven.order_items (variant_id);

CREATE TRIGGER trg_order_items_before_update_prevent_mutation
  BEFORE UPDATE OR DELETE ON zaven.order_items
  FOR EACH ROW EXECUTE FUNCTION zaven.tg_prevent_mutation();

CREATE TRIGGER trg_order_items_before_truncate_prevent_mutation
  BEFORE TRUNCATE ON zaven.order_items
  FOR EACH STATEMENT EXECUTE FUNCTION zaven.tg_prevent_mutation();

-- ============================================================================
-- 4. Funciones de dominio y fronteras SECURITY DEFINER
-- ============================================================================

CREATE FUNCTION zaven.generate_order_code()
RETURNS text
LANGUAGE plpgsql
VOLATILE
SET search_path = pg_catalog, zaven, pg_temp
AS $$
DECLARE
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes    bytea;
  v_code     text;
  v_attempt  int;
  v_idx      int;
BEGIN
  FOR v_attempt IN 1..8 LOOP
    v_bytes := uuid_send(pg_catalog.gen_random_uuid());
    v_code := 'ZVN-';
    FOR v_idx IN 0..7 LOOP
      v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, v_idx) & 31) + 1, 1);
    END LOOP;

    IF NOT EXISTS (SELECT 1 FROM zaven.orders o WHERE o.order_code = v_code) THEN
      RETURN v_code;
    END IF;
  END LOOP;

  RAISE EXCEPTION 'zaven:order_code_generation_failed';
END
$$;

COMMENT ON FUNCTION zaven.generate_order_code() IS
  'Genera referencia pública ZVN-XXXXXXXX (40 bits de entropía CSPRNG vía gen_random_uuid sin caracteres ambiguos).';

-- Validación autoritativa pública de carrito sin filtrar on_hand ni IDs numéricos
CREATE FUNCTION zaven.validate_public_cart(p_items jsonb)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, zaven, pg_temp
AS $$
DECLARE
  v_len                 int;
  v_elem                jsonb;
  v_sku                 text;
  v_qty                 int;
  v_expected_price      bigint;
  v_seen_skus           text[] := ARRAY[]::text[];
  v_out_items           jsonb := '[]'::jsonb;
  v_total_cop           bigint := 0;
  v_has_price_changes   boolean := false;
  v_has_unavailable     boolean := false;
  v_rec                 record;
  v_line_subtotal       bigint;
  v_line_price_changed  boolean;
  v_can_fulfill         boolean;
BEGIN
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' THEN
    RAISE EXCEPTION 'zaven:invalid_cart_payload';
  END IF;

  v_len := jsonb_array_length(p_items);
  IF v_len < 1 OR v_len > 20 THEN
    RAISE EXCEPTION 'zaven:invalid_cart_bounds';
  END IF;

  FOR v_elem IN SELECT value FROM jsonb_array_elements(p_items) LOOP
    IF jsonb_typeof(v_elem) <> 'object' THEN
      RAISE EXCEPTION 'zaven:invalid_cart_payload';
    END IF;

    v_sku := btrim(COALESCE(v_elem ->> 'sku', ''));
    IF v_sku !~ '^ZVN-[A-Z0-9]{2,8}-[A-Z0-9]{2,4}-[A-Z0-9]{1,4}$' THEN
      RAISE EXCEPTION 'zaven:invalid_cart_payload';
    END IF;

    IF v_sku = ANY(v_seen_skus) THEN
      RAISE EXCEPTION 'zaven:duplicate_cart_sku';
    END IF;
    v_seen_skus := array_append(v_seen_skus, v_sku);

    IF jsonb_typeof(v_elem -> 'quantity') <> 'number'
       OR (v_elem ->> 'quantity') !~ '^[0-9]+$' THEN
      RAISE EXCEPTION 'zaven:invalid_cart_bounds';
    END IF;
    v_qty := (v_elem ->> 'quantity')::int;
    IF v_qty < 1 OR v_qty > 10 THEN
      RAISE EXCEPTION 'zaven:invalid_cart_bounds';
    END IF;

    IF jsonb_typeof(v_elem -> 'expected_unit_price_cop') <> 'number'
       OR (v_elem ->> 'expected_unit_price_cop') !~ '^[0-9]+$' THEN
      RAISE EXCEPTION 'zaven:invalid_cart_payload';
    END IF;
    v_expected_price := (v_elem ->> 'expected_unit_price_cop')::bigint;
    IF v_expected_price < 1 THEN
      RAISE EXCEPTION 'zaven:invalid_cart_payload';
    END IF;

    SELECT
      v.id AS variant_id,
      v.is_active,
      p.slug AS product_slug,
      p.name AS product_name,
      p.price_cop,
      k.code AS color_code,
      k.name AS color_name,
      sz.code AS size_code,
      sz.label AS size_label,
      l.on_hand,
      l.low_stock_threshold,
      (lp.product_id IS NOT NULL AND v.is_active) AS is_live
    INTO v_rec
    FROM zaven.product_variants v
    JOIN zaven.products p ON p.id = v.product_id
    JOIN zaven.colors k ON k.id = v.color_id
    JOIN zaven.sizes sz ON sz.id = v.size_id
    JOIN zaven.inventory_levels l ON l.variant_id = v.id
    LEFT JOIN zaven.v_live_products lp ON lp.product_id = p.id
    WHERE v.sku = v_sku;

    IF NOT FOUND OR NOT v_rec.is_live OR v_rec.price_cop IS NULL OR v_rec.price_cop <= 0 THEN
      v_has_unavailable := true;
      v_out_items := v_out_items || jsonb_build_array(
        jsonb_build_object(
          'sku', v_sku,
          'product_slug', CASE WHEN FOUND AND v_rec.is_live THEN v_rec.product_slug ELSE NULL END,
          'product_name', CASE WHEN FOUND AND v_rec.is_live THEN v_rec.product_name ELSE NULL END,
          'color_name', CASE WHEN FOUND AND v_rec.is_live THEN v_rec.color_name ELSE NULL END,
          'size_label', CASE WHEN FOUND AND v_rec.is_live THEN v_rec.size_label ELSE NULL END,
          'is_published', false,
          'availability_status', 'sold_out',
          'can_fulfill_requested_quantity', false,
          'current_unit_price_cop', NULL,
          'subtotal_cop', NULL,
          'price_changed', false
        )
      );
    ELSE
      v_can_fulfill := (v_rec.on_hand >= v_qty);
      IF NOT v_can_fulfill THEN
        v_has_unavailable := true;
      END IF;

      v_line_price_changed := (v_rec.price_cop <> v_expected_price);
      IF v_line_price_changed THEN
        v_has_price_changes := true;
      END IF;

      v_line_subtotal := (v_qty::bigint) * v_rec.price_cop;
      IF v_can_fulfill THEN
        v_total_cop := v_total_cop + v_line_subtotal;
      END IF;

      v_out_items := v_out_items || jsonb_build_array(
        jsonb_build_object(
          'sku', v_sku,
          'product_slug', v_rec.product_slug,
          'product_name', v_rec.product_name,
          'color_name', v_rec.color_name,
          'size_label', v_rec.size_label,
          'is_published', true,
          'availability_status', CASE
            WHEN v_rec.on_hand <= 0 THEN 'sold_out'
            WHEN v_rec.on_hand <= v_rec.low_stock_threshold THEN 'low_stock'
            ELSE 'available'
          END,
          'can_fulfill_requested_quantity', v_can_fulfill,
          'current_unit_price_cop', v_rec.price_cop,
          'subtotal_cop', v_line_subtotal,
          'price_changed', v_line_price_changed
        )
      );
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'valid_for_checkout', (NOT v_has_unavailable AND NOT v_has_price_changes),
    'has_price_changes', v_has_price_changes,
    'has_unavailable_items', v_has_unavailable,
    'items', v_out_items,
    'authoritative_total_cop', v_total_cop
  );
END
$$;

COMMENT ON FUNCTION zaven.validate_public_cart(jsonb) IS
  'Valida estado publicado, suficiencia booleana de existencias y precios oficiales en COP sin exponer on_hand ni IDs internos (SECURITY DEFINER).';

-- Creación protegida e idempotente de pedido pendiente por WhatsApp (sin descontar inventario)
CREATE FUNCTION zaven.create_whatsapp_order(
  p_items jsonb,
  p_idempotency_key text,
  p_confirm_price_change boolean
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, zaven, pg_temp
AS $$
DECLARE
  v_clean_key     text := btrim(COALESCE(p_idempotency_key, ''));
  v_existing      zaven.orders%ROWTYPE;
  v_cart_state    jsonb;
  v_order_code    text;
  v_order_id      bigint;
  v_public_id     uuid;
  v_created_at    timestamptz;
  v_total_cop     bigint;
  v_item_count    smallint;
  v_elem          jsonb;
  v_line_no       smallint := 0;
  v_sku           text;
  v_qty           smallint;
  v_rec           record;
  v_order_items   jsonb := '[]'::jsonb;
BEGIN
  IF v_clean_key !~ '^[A-Za-z0-9_-]{16,128}$' THEN
    RAISE EXCEPTION 'zaven:invalid_idempotency_key';
  END IF;

  IF COALESCE(NULLIF(current_setting('zaven.actor', true), ''), '') = '' THEN
    PERFORM set_config('zaven.actor', 'public:checkout', true);
  END IF;

  -- Serializa intentos concurrentes con la misma clave de idempotencia
  PERFORM pg_advisory_xact_lock(hashtextextended(v_clean_key, 35001));

  SELECT * INTO v_existing
    FROM zaven.orders o
   WHERE o.checkout_idempotency_key = v_clean_key;

  IF FOUND THEN
    IF v_existing.created_at >= (clock_timestamp() - interval '60 seconds') AND v_existing.status = 'pending' THEN
      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'sku', oi.sku,
            'product_slug', oi.product_slug,
            'product_name', oi.product_name,
            'color_name', oi.color_name,
            'size_label', oi.size_label,
            'quantity', oi.quantity,
            'unit_price_cop', oi.unit_price_cop,
            'subtotal_cop', oi.subtotal_cop
          )
          ORDER BY oi.line_number
        ),
        '[]'::jsonb
      )
      INTO v_order_items
      FROM zaven.order_items oi
      WHERE oi.order_id = v_existing.id;

      RETURN jsonb_build_object(
        'outcome', 'replayed',
        'order', jsonb_build_object(
          'public_id', v_existing.public_id,
          'order_code', v_existing.order_code,
          'status', v_existing.status,
          'total_cop', v_existing.total_cop,
          'created_at', v_existing.created_at,
          'items', v_order_items
        )
      );
    ELSE
      RAISE EXCEPTION 'zaven:idempotency_key_expired';
    END IF;
  END IF;

  v_cart_state := zaven.validate_public_cart(p_items);

  IF (v_cart_state ->> 'has_unavailable_items')::boolean THEN
    RETURN jsonb_build_object(
      'outcome', 'items_unavailable',
      'cart_state', v_cart_state
    );
  END IF;

  IF (v_cart_state ->> 'has_price_changes')::boolean AND NOT COALESCE(p_confirm_price_change, false) THEN
    RETURN jsonb_build_object(
      'outcome', 'price_changed',
      'cart_state', v_cart_state
    );
  END IF;

  v_total_cop := (v_cart_state ->> 'authoritative_total_cop')::bigint;
  v_item_count := jsonb_array_length(p_items)::smallint;
  v_order_code := zaven.generate_order_code();

  INSERT INTO zaven.orders (
    order_code,
    status,
    payment_method,
    payment_status,
    total_cop,
    item_count,
    checkout_idempotency_key
  )
  VALUES (
    v_order_code,
    'pending',
    'whatsapp',
    'pending',
    v_total_cop,
    v_item_count,
    v_clean_key
  )
  RETURNING id, public_id, created_at
  INTO v_order_id, v_public_id, v_created_at;

  FOR v_elem IN SELECT value FROM jsonb_array_elements(p_items) LOOP
    v_line_no := v_line_no + 1;
    v_sku := btrim(v_elem ->> 'sku');
    v_qty := (v_elem ->> 'quantity')::smallint;

    SELECT
      v.id AS variant_id,
      p.slug AS product_slug,
      p.name AS product_name,
      p.price_cop AS unit_price_cop,
      k.code AS color_code,
      k.name AS color_name,
      sz.code AS size_code,
      sz.label AS size_label
    INTO v_rec
    FROM zaven.product_variants v
    JOIN zaven.products p ON p.id = v.product_id
    JOIN zaven.colors k ON k.id = v.color_id
    JOIN zaven.sizes sz ON sz.id = v.size_id
    WHERE v.sku = v_sku;

    INSERT INTO zaven.order_items (
      order_id,
      variant_id,
      line_number,
      sku,
      product_slug,
      product_name,
      color_code,
      color_name,
      size_code,
      size_label,
      quantity,
      unit_price_cop,
      subtotal_cop
    )
    VALUES (
      v_order_id,
      v_rec.variant_id,
      v_line_no,
      v_sku,
      v_rec.product_slug,
      v_rec.product_name,
      v_rec.color_code,
      v_rec.color_name,
      v_rec.size_code,
      v_rec.size_label,
      v_qty,
      v_rec.unit_price_cop,
      (v_qty::bigint) * v_rec.unit_price_cop
    );

    v_order_items := v_order_items || jsonb_build_array(
      jsonb_build_object(
        'sku', v_sku,
        'product_slug', v_rec.product_slug,
        'product_name', v_rec.product_name,
        'color_name', v_rec.color_name,
        'size_label', v_rec.size_label,
        'quantity', v_qty,
        'unit_price_cop', v_rec.unit_price_cop,
        'subtotal_cop', (v_qty::bigint) * v_rec.unit_price_cop
      )
    );
  END LOOP;

  RETURN jsonb_build_object(
    'outcome', 'created',
    'order', jsonb_build_object(
      'public_id', v_public_id,
      'order_code', v_order_code,
      'status', 'pending',
      'total_cop', v_total_cop,
      'created_at', v_created_at,
      'items', v_order_items
    )
  );
END
$$;

COMMENT ON FUNCTION zaven.create_whatsapp_order(jsonb, text, boolean) IS
  'Registra de forma atómica e idempotente (ventana 60s) un pedido pendiente con precios autoritativos de servidor sin descontar inventario (SECURITY DEFINER).';

-- Anonimización irreversible de notas operativas conforme a Ley 1581 de 2012 (Habeas Data)
CREATE FUNCTION zaven.redact_order_notes(p_order_code text)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, zaven, pg_temp
AS $$
BEGIN
  UPDATE zaven.orders
     SET notes = NULL,
         notes_redacted_at = now(),
         version = version + 1
   WHERE order_code = p_order_code
     AND (notes IS NOT NULL OR notes_redacted_at IS NULL);

  RETURN FOUND;
END
$$;

COMMENT ON FUNCTION zaven.redact_order_notes(text) IS
  'Suprime irreversiblemente datos personales de notes en un pedido dejando constancia enmascarada en audit.change_log (SECURITY DEFINER).';

-- ============================================================================
-- 5. Extensión de vista de invariantes zaven.v_admin_integrity_issues
-- ============================================================================

CREATE OR REPLACE VIEW zaven.v_admin_integrity_issues AS
SELECT 'published_product_violates_rules'::text AS issue_type,
       p.id::text AS subject_id,
       array_to_string(i.issues, ', ') AS detail
  FROM zaven.products p
  CROSS JOIN LATERAL (SELECT zaven.product_publication_issues(p) AS issues) i
 WHERE p.status = 'published' AND cardinality(i.issues) > 0
UNION ALL
SELECT 'inventory_ledger_mismatch'::text,
       l.variant_id::text,
       format('on_hand=%s ledger_sum=%s', l.on_hand, COALESCE(m.total, 0))
  FROM zaven.inventory_levels l
  LEFT JOIN (
    SELECT variant_id, sum(quantity_delta) AS total
      FROM zaven.inventory_movements
     GROUP BY variant_id
  ) m ON m.variant_id = l.variant_id
 WHERE l.on_hand <> COALESCE(m.total, 0)
UNION ALL
SELECT 'variant_without_inventory_level'::text,
       v.id::text,
       v.sku
  FROM zaven.product_variants v
  LEFT JOIN zaven.inventory_levels l ON l.variant_id = v.id
 WHERE l.variant_id IS NULL
UNION ALL
SELECT 'order_total_mismatch'::text,
       o.order_code,
       format('total_cop=%s items_sum=%s item_count=%s rows=%s',
              o.total_cop, COALESCE(agg.sum_subtotals, 0), o.item_count, COALESCE(agg.row_count, 0))
  FROM zaven.orders o
  LEFT JOIN (
    SELECT order_id,
           sum(subtotal_cop)::bigint AS sum_subtotals,
           count(*) AS row_count
      FROM zaven.order_items
     GROUP BY order_id
  ) agg ON agg.order_id = o.id
 WHERE o.total_cop <> COALESCE(agg.sum_subtotals, 0)
    OR o.item_count <> COALESCE(agg.row_count, 0)
UNION ALL
SELECT 'confirmed_order_missing_movements'::text,
       o.order_code,
       format('sku=%s expected_delta=%s actual_delta=%s',
              oi.sku, -oi.quantity, COALESCE(mv.delta_sum, 0))
  FROM zaven.orders o
  JOIN zaven.order_items oi ON oi.order_id = o.id
  LEFT JOIN (
    SELECT variant_id, reference, sum(quantity_delta) AS delta_sum
      FROM zaven.inventory_movements
     WHERE reason = 'cart_confirm'
     GROUP BY variant_id, reference
  ) mv ON mv.variant_id = oi.variant_id AND mv.reference = o.order_code
 WHERE o.status IN ('confirmed', 'paid', 'fulfilled')
   AND COALESCE(mv.delta_sum, 0) <> (-oi.quantity)
UNION ALL
SELECT 'cancelled_confirmed_order_unbalanced'::text,
       o.order_code,
       format('net_order_delta=%s', mv.net_delta)
  FROM zaven.orders o
  JOIN (
    SELECT reference,
           count(*) FILTER (WHERE reason = 'cart_confirm') AS confirm_rows,
           sum(quantity_delta) AS net_delta
      FROM zaven.inventory_movements
     WHERE reason IN ('cart_confirm', 'cart_cancel')
       AND reference IS NOT NULL
     GROUP BY reference
  ) mv ON mv.reference = o.order_code
 WHERE o.status = 'cancelled'
   AND mv.confirm_rows > 0
   AND mv.net_delta <> 0;

COMMENT ON VIEW zaven.v_admin_integrity_issues IS
  'Invariantes que los CHECK no pueden garantizar de forma continua. Debe estar vacía; se consulta en la auditoría periódica.';

-- ============================================================================
-- 6. Matriz estricta de privilegios (Principio V — Mínimo Privilegio)
-- ============================================================================

REVOKE ALL ON TABLE zaven.orders FROM PUBLIC;
REVOKE ALL ON TABLE zaven.order_items FROM PUBLIC;
REVOKE ALL ON zaven.v_admin_integrity_issues FROM PUBLIC;
REVOKE ALL ON FUNCTION zaven.tg_orders_enforce_state_machine() FROM PUBLIC;
REVOKE ALL ON FUNCTION zaven.generate_order_code() FROM PUBLIC;
REVOKE ALL ON FUNCTION zaven.validate_public_cart(jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION zaven.create_whatsapp_order(jsonb, text, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION zaven.redact_order_notes(text) FROM PUBLIC;

-- API pública (zaven_web): cero acceso directo a tablas de pedidos; solo funciones controladas
GRANT EXECUTE ON FUNCTION
  zaven.validate_public_cart(jsonb),
  zaven.create_whatsapp_order(jsonb, text, boolean)
TO zaven_web;

-- Backoffice administrativo (zaven_admin): sin DELETE físico sobre orders ni mutación sobre order_items
GRANT SELECT, INSERT, UPDATE ON TABLE zaven.orders TO zaven_admin;
GRANT SELECT, INSERT ON TABLE zaven.order_items TO zaven_admin;
GRANT SELECT ON zaven.v_admin_integrity_issues TO zaven_admin;
GRANT EXECUTE ON FUNCTION
  zaven.generate_order_code(),
  zaven.validate_public_cart(jsonb),
  zaven.redact_order_notes(text)
TO zaven_admin;
