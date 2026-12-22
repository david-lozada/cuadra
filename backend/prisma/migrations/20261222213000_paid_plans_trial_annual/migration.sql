-- Additive billing fields for annual pricing and the selected interval.
ALTER TABLE "plans" ADD COLUMN "annual_amount" DECIMAL(18,4);
ALTER TABLE "organizations" ADD COLUMN "billing_interval" TEXT NOT NULL DEFAULT 'monthly';
ALTER TABLE "subscription_payments" ADD COLUMN "billing_interval" TEXT NOT NULL DEFAULT 'monthly';

-- Rename legacy plan slugs in place so existing org.plan_id FKs stay valid.
UPDATE "plans"
SET
  "name" = 'basico',
  "label" = 'Básico',
  "amount" = 1200,
  "annual_amount" = 12000,
  "interval" = 'monthly',
  "max_users" = 2,
  "features" = '["basic_auth","multi_currency","basic_reports","sales","inventory","customers"]',
  "is_active" = true
WHERE "name" IN ('free', 'Free');

UPDATE "plans"
SET
  "name" = 'negocio',
  "label" = 'Negocio',
  "amount" = 2900,
  "annual_amount" = 29000,
  "interval" = 'monthly',
  "max_users" = 10,
  "features" = '["basic_auth","multi_currency","basic_reports","sales","inventory","customers","suppliers","products","purchase_orders","export"]',
  "is_active" = true
WHERE "name" = 'starter';

UPDATE "plans"
SET
  "name" = 'profesional',
  "label" = 'Profesional',
  "amount" = 5900,
  "annual_amount" = 59000,
  "interval" = 'monthly',
  "max_users" = 50,
  "features" = '["basic_auth","multi_currency","basic_reports","advanced_reports","sales","inventory","customers","suppliers","products","purchase_orders","export","api_access","audit_log"]',
  "is_active" = true
WHERE "name" = 'professional';

UPDATE "plans"
SET
  "name" = 'empresarial',
  "label" = 'Empresarial',
  "amount" = 14900,
  "annual_amount" = 149000,
  "interval" = 'monthly',
  "max_users" = 999,
  "features" = '["basic_auth","multi_currency","basic_reports","advanced_reports","sales","inventory","customers","suppliers","products","purchase_orders","export","api_access","audit_log","multiple_orgs","white_label","priority_support"]',
  "is_active" = true
WHERE "name" = 'enterprise';
