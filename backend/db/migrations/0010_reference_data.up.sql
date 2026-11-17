-- 0010_reference_data
-- Datos iniciales INDISPENSABLES. Idempotente (ON CONFLICT DO NOTHING).
--
-- Criterio: solo se siembran diccionarios cuyos valores provienen de estándares
-- o de los documentos del proyecto. No se siembran colores, colecciones, piezas,
-- precios ni medidas: son datos de negocio aún sin confirmar (ver
-- docs/01-requerimientos-datos.md, decisiones abiertas).

-- Tallas: etiquetas estándar de camiseta. Que existan no implica que ZAVEN las ofrezca.
INSERT INTO zaven.sizes (code, label, sort_order) VALUES
  ('XS',  'XS',  10),
  ('S',   'S',   20),
  ('M',   'M',   30),
  ('L',   'L',   40),
  ('XL',  'XL',  50),
  ('XXL', 'XXL', 60)
ON CONFLICT (code) DO NOTHING;

-- Corte y técnica: los ejemplos nombrados en la matriz de copywriting
-- ("regular, oversize u otro"; "serigrafía, DTF u otra"). Editable por el negocio.
INSERT INTO zaven.fit_types (code, name) VALUES
  ('regular',  'Regular'),
  ('oversize', 'Oversize')
ON CONFLICT (code) DO NOTHING;

INSERT INTO zaven.print_techniques (code, name) VALUES
  ('screen_print', 'Serigrafía'),
  ('dtf',          'DTF')
ON CONFLICT (code) DO NOTHING;
