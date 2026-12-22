-- Keep the earliest settlement if a session was closed more than once.
DELETE FROM "corte_cajas" a
USING "corte_cajas" b
WHERE a."caja_apertura_id" = b."caja_apertura_id"
  AND (
    a."created_at" > b."created_at"
    OR (a."created_at" = b."created_at" AND a."id" > b."id")
  );

CREATE UNIQUE INDEX "corte_cajas_caja_apertura_id_key" ON "corte_cajas"("caja_apertura_id");
