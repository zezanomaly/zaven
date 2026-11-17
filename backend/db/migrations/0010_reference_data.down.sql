-- Reversión de 0010_reference_data: elimina SOLO los valores sembrados y no referenciados.
DELETE FROM zaven.print_techniques WHERE code IN ('screen_print','dtf');
DELETE FROM zaven.fit_types        WHERE code IN ('regular','oversize');
DELETE FROM zaven.sizes            WHERE code IN ('XS','S','M','L','XL','XXL');
