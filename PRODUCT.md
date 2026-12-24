# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary users are owners and managers of Venezuelan and broader LATAM small businesses (about 1–20 people) who run a physical counter. They sell across the day, often on a laptop or tablet, frequently lose internet, and collect in bolívares and dollars. They decide the purchase themselves; they are operators, not a CTO.

On the floor, cashiers and employees use POS, stock lookup, and customer search with keyboard-first flows. Managers add catalog, purchasing, and reports. Executives manage companies, users, billing, and plan limits.

Secondary readers are the shop’s accountant, who needs sales, inventory, IVA, withholding, CxC, and CxP figures for management — not a SENIAT filing machine.

Platform staff (SuperAdmin) operate a separate `/admin` shell for organizations, plans, subscription payments, invites, and support access. Tenant users never see that shell except during impersonation.

## Product Purpose

Cuadra is the POS and administrative system that keeps a shop’s counter, inventory, and accounts in order. The public promise is: **Control total. Cero estrés. Todo cuadra.**

It lets a business sell offline, charge in VES and USD at the day’s BCV rate, track stock, collect receivables, pay suppliers, and close the cash drawer without a second notebook. Success is a completed sale when the network is down, a stock figure the owner trusts, and a day-close that matches the drawer.

## Positioning

Cuadra is localized for Venezuelan counter retail: dual-currency pricing, Pago Móvil in the collection flow, BCV rate on the shell, offline-first POS with later sync, WhatsApp receipts, and multi-company tenants. A generic cloud POS or accounting suite does not honestly claim that combination.

The sales domain is `sales`, not `invoices`. Cuadra is POS + management. Formal SENIAT fiscal books and certified invoicing are out of current scope.

## Operating Context

- Public marketing lives at `/` (Pure Matte landing). Authenticated visitors redirect to the dashboard or org picker. Access is by SuperAdmin authorization; there is no public self-serve signup.
- Tenant work happens in the dashboard shell: POS (`/pos`), catalog, inventory, customers, suppliers, purchase orders, cash registers, CxC, CxP, reports, billing, settings.
- POS persists sales through offline Dexie + `/sync/push`, not a direct `POST /sales` on the happy path. If the API is down on `/pos`, navigation locks except the counter.
- Money is dual: USD and VES. The header shows the live BCV pill. Collection methods include cash, Pago Móvil, Zelle, and transfers.
- Receipts can be shared on WhatsApp and opened as a public digital receipt at `/r/?token=`.
- UI copy is Spanish-first (`es.json`) with English kept in sync. Dates for fiscal templates use `America/Caracas`.
- Subscription payment is Pago Móvil or cash USD, reviewed by SuperAdmin. Discount codes exist on `/billing`.

## Capabilities and Constraints

Shipped product scope:

- Multi-tenant organizations with optional multiple companies (Profesional). Active company travels as `x-company-id` and scopes POS, stock, sales, and cash.
- Offline-first POS, parked orders, hotkeys, barcode-friendly search, cash sessions, sale history, annulment rules.
- Catalog: products, categories, brands, taxes, CSV/XLSX import, barcode labels.
- Inventory: stock table, adjustments, kardex, batches on Negocio+.
- Directory: customers, suppliers, companies; WhatsApp contact from the record.
- Purchasing: purchase orders and batches; Básico sees suppliers and orders read-only.
- CxC (customer credit / fiado) and Cashea settlement; CxP from received purchase orders.
- Reports: fixed templates from Negocio; dynamic/saved reports on Profesional. Includes sales, inventory, fiscal management (`fiscal_iva`, withholdings), and financial AR/AP. These support the accountant; they are not official SENIAT ledgers.
- WhatsApp receipt text and public receipt page.
- Assistant (“Preguntar”) on Profesional for managers and above.
- Plan ladder offered in product: **Básico / Negocio / Profesional**. Code slugs: `basico`, `negocio`, `profesional`. Legacy `empresarial` ranks in `PLAN_ORDER` but is not sold.
- Plan limits (from go-to-market and plan-gating): Básico $12/mo, 2 users, 1 register; Negocio $29/mo, 10 users, up to 3 registers; Profesional $59/mo, 50 users, unlimited registers.

Constraints:

- PWA / Next.js static export; no app-store native client.
- Auth tokens live in the JSON body and `localStorage`, not httpOnly cookies.
- Every tenant row is isolated by `organizationId`.
- Do not invent testimonials, customer counts, SENIAT certification, or live BCV figures in marketing UI. Landing POS/BCV previews are labeled demo.
- `.spec/` is the source of truth for domain rules. Feature specs outrank system, UI, and business docs.

## Brand Commitments

Name: **Cuadra**. Slogan: **Control total. Cero estrés. Todo cuadra.**

Voice is direct, operational, and Spanish-first. Copy talks about caja, inventario, tasa BCV, Pago Móvil, and cierre — not generic “productivity.”

Visual identity is documented in `DESIGN.md`: Obsidian Night Shift in the app, Pure Matte on the landing, Brand Teal for action. Marketing must not invent social proof.

## Evidence on Hand

- Product and domain specs under `.spec/` (`README.md`, `business/product-strategy.md`, `business/go-to-market.md`, `system/plan-gating.md`, feature specs for POS, sales, sync, reports, CxC, CxP).
- Live UI in `frontend/src/` and tokens in `frontend/src/app/globals.css`.
- Landing copy in `frontend/src/i18n/locales/es.json` (`landing.*`).
- No customer testimonials, NPS studies, or public case studies are in the repo. Future surfaces must not fabricate them.

## Product Principles

1. **The counter comes first.** If POS is slow, offline-broken, or mouse-dependent, nothing else matters.
2. **Offline is the product, not a mode.** The sale completes locally; sync catches up.
3. **Local money is first-class.** VES, USD, BCV, and Pago Móvil belong in the main flow.
4. **The owner can run it today.** Defaults, Spanish copy, and plan gates stay understandable without a consultant.
5. **Do not fake fiscal authority.** Management reports help the accountant; Cuadra does not pose as SENIAT.

## Accessibility & Inclusion

Baseline is WCAG 2.1 AA as stated in the design system: 4.5:1 body contrast, labeled inputs, `aria-label` on icon buttons, visible focus, keyboard reachability, and `prefers-reduced-motion`. POS and login autofocus the first field. Status never relies on color alone.
