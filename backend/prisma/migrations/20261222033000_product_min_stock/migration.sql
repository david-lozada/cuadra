-- Per-product minimum stock for inventory health (low vs available).
ALTER TABLE "products" ADD COLUMN "min_stock" INTEGER NOT NULL DEFAULT 5;
