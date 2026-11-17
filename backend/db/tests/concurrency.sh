#!/usr/bin/env bash
# Prueba de concurrencia: dos sesiones intentan vender la ÚLTIMA unidad a la vez.
# Esperado: exactamente una tiene éxito; el stock queda en 0 y nunca negativo.
# Usa COMMITs reales, por eso crea y luego elimina sus propios datos.
set -euo pipefail
SU="${SUPERUSER:-pgrun}"; DB="${TEST_DB:-zaven_test}"
P=(psql -U "$SU" -d "$DB" -X -q -v ON_ERROR_STOP=1 -At)

"${P[@]}" -c "DO \$\$ DECLARE c bigint := test.collection('c-conc'); BEGIN
                PERFORM test.product('CC1', c); PERFORM test.stock('ZVN-CC1-BLK-S', 1); END \$\$"
VID=$("${P[@]}" -c "SELECT id FROM zaven.product_variants WHERE sku='ZVN-CC1-BLK-S'")

sell() {  # $1 = retraso antes de empezar, $2 = segundos que retiene la transacción
  sleep "$1"
  if "${P[@]}" -c "BEGIN; INSERT INTO zaven.inventory_movements(variant_id,quantity_delta,reason)
                   VALUES ($VID,-1,'write_off'); SELECT pg_sleep($2); COMMIT;" >/dev/null 2>&1
  then echo OK; else echo RECHAZADA; fi
}
OUT_A=$(mktemp); OUT_B=$(mktemp)
sell 0 1.5 >"$OUT_A" & sell 0.3 0 >"$OUT_B" & wait
RES="$(cat "$OUT_A" "$OUT_B" | sort | tr '\n' ' ')"; rm -f "$OUT_A" "$OUT_B"
ON_HAND=$("${P[@]}" -c "SELECT on_hand FROM zaven.inventory_levels WHERE variant_id=$VID")
echo "resultados: ${RES}| on_hand final: $ON_HAND"

# Limpieza: el libro es inmutable; se desactivan los triggers de usuario SOLO para borrar datos de prueba.
"${P[@]}" -c "ALTER TABLE zaven.inventory_movements DISABLE TRIGGER USER;
              DELETE FROM zaven.inventory_movements WHERE variant_id=$VID;
              ALTER TABLE zaven.inventory_movements ENABLE TRIGGER USER;
              DELETE FROM zaven.products WHERE code='CC1';
              DELETE FROM zaven.size_charts WHERE name='guia-cc1';
              DELETE FROM zaven.collections WHERE slug='c-conc';"

[ "$RES" = "OK RECHAZADA " ] || { echo "FAIL: se esperaba una OK y una RECHAZADA"; exit 1; }
[ "$ON_HAND" = "0" ]          || { echo "FAIL: on_hand=$ON_HAND (esperado 0)"; exit 1; }
echo "NOTICE:  ok - concurrencia: una venta aceptada, la excedente rechazada, stock final 0"
