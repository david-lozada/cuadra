-- Keep the earliest open session per cash register if duplicates already exist.
UPDATE "caja_aperturas" a
SET
  "status" = 'cerrada',
  "closed_at" = COALESCE(a."closed_at", NOW())
FROM "caja_aperturas" b
WHERE a."caja_id" = b."caja_id"
  AND a."status" = 'abierta'
  AND b."status" = 'abierta'
  AND (
    a."opened_at" > b."opened_at"
    OR (a."opened_at" = b."opened_at" AND a."id" > b."id")
  );

CREATE UNIQUE INDEX "caja_aperturas_caja_id_abierta_key"
ON "caja_aperturas" ("caja_id")
WHERE "status" = 'abierta';
