# UI Patterns — Catálogo Adoptado de Cuadra

> **status:** `current` · Última actualización: 2026-12-23  
> **Propósito:** Qué patrones de UI **usamos**, cuáles **adoptamos después**, y cuáles **rechazamos**.  
> Tokens, tipografía y grids detallados viven en [design-system.md](design-system.md). Este archivo es la lista operativa para agentes y PRs.

**Regla:** Si inventas un layout/flujo UI nuevo y no está aquí → **añádelo en el mismo PR** (Adopted) o no lo merges.

---

## Cómo aplicar (DoD UI)

Antes de mergear un cambio de pantalla:

1. Elegir plantilla de layout (§ Adopted → Layout).
2. Cubrir **loading / empty / error** antes de polish visual.
3. Reutilizar `frontend/src/components/ui/*` — no crear one-offs equivalentes.
4. i18n (`t`/`tp`) + sin `<h1>` de página (layout dashboard).
5. Si el patrón es nuevo → actualizar este archivo.

---

## Adopted — Debe usarse

### Layout & CRUD

| Patrón | Cuándo | Canónico | Anti-patrón |
|---|---|---|---|
| **Toolbar + DataTable** | Listados admin (productos, clientes, etc.) | `DataTable` (search integrado) + botón crear con `RoleGuard` | Tabla HTML cruda; search one-off por página |
| **Tabla a altura natural** | Tablas de módulo (catálogo, directorio, finanzas, admin, reportes) | Altura del contenido; scroll vertical de la página; `overflow-x-auto` si la tabla es más ancha que el viewport; paginación debajo de la tabla | Scroll vertical interno (`overflow-auto` / `overflow-y-auto`), `max-h-*`, `h-[calc(...)]` o `flex-1 min-h-0` en el contenedor de la tabla |
| **SlideForm (Sheet)** | Create / edit de catálogos largos (productos, clientes) | `SlideForm` | Modal centrado para formularios largos de CRUD |
| **Modal centrado de referencia** | Create / edit de Categorías, Marcas, Impuestos, Lotes y Tasas | `ReferenceModal` + Danger Zone | SlideForm para estos catálogos cortos |
| **ConfirmDialog** | Delete / acciones destructivas | `ConfirmDialog` | `window.confirm`; delete sin confirmación |
| **Sin H1 de feature** | Toda página dashboard | Título desde `navigationConfig` / layout | Segundo `<h1>` en la feature page |
| **Contenedor con `max-w-*`** | Formularios y contenido estrecho | `max-w-6xl mx-auto` (listas) / `max-w-4xl` forms densos | `mx-auto` sin `max-w-*` |

### Mobile (< `md` ~768px)

| Patrón | Cuándo | Canónico | Anti-patrón |
|---|---|---|---|
| **SlideForm full-bleed** | Create/edit en teléfono | `SlideForm` full viewport; `--panel-offset: 0` bajo `md` | Panel fijo 420–720px + `paddingRight` que aplasta el main |
| **DataTable search** | Listados CRUD | Toolbar de búsqueda en `DataTable` (`searchable` default true); filtra filas cargadas; empty `common.noResults` | Input de búsqueda solo en una feature; filtrar sin empty state |
| **List → detail** | Splits (pedidos) | Un pane a la vez + botón atrás | `w-[440px]` + form lado a lado sin breakpoint |
| **POS cart sticky** | Caja en teléfono | Productos scrolleables + carrito en el pane (sin scroll de página) | Carrito bajo el fold; scrollbar de página en `/pos` |
| **KPI 2-col** | Report viewer / dashboards | `grid-cols-2 md:grid-cols-3\|4` | `grid-cols-3/4` fijos en móvil |

### Feedback & estados

| Patrón | Cuándo | Canónico | Anti-patrón |
|---|---|---|---|
| **Skeleton loading** | Fetch inicial de listas/páginas | `Skeleton` / skeleton del DataTable | Spinner a pantalla completa; blanco vacío |
| **Empty state** | Lista con 0 ítems | `EmptyState` (`components/ui/empty-state.tsx`) + i18n | Texto suelto "No data"; icono solo |
| **Report empty state** | Plantilla fija o tabla dinámica con 0 filas | `ReportEmptyState` + i18n; header/filtros visibles; pill del período activo | Caja “Sin resultados” sin icono ni hint de fechas |
| **Error inline en form** | Validación local (campo vacío, formato) | `<Alert variant="destructive">` | Toast para validación local |
| **API error via Sileo** | Cualquier error/código del servidor (`AUTH.*`, `USER.*`, `SALE_001`, …) | Copy i18n `apiError.*` + `sileo.error`; nunca el key crudo | `<Alert variant="destructive">` con `AUTH.INVALID_CREDENTIALS` u otro código |
| **Success via Sileo** | Tras create/update/delete OK | `sileo.success({ description: t('…') })` | Toast de error; éxito solo con Alert |
| **Plan restriction warning** | API `PLAN.*` (`UPGRADE_REQUIRED`, `NO_PLAN`, `LIMIT_REACHED`, …) | Copy i18n `plan.*` + `sileo.warning`; no banner rojo ni toast de error | Mostrar el key crudo (`PLAN.UPGRADE_REQUIRED`) o tratarlo como fallo de app |
| **Plan upgrade screen** | URL directa a un módulo fuera del plan (`/batches`, `/reports`, `/assistant`, …) | Card `PlanUpgradeScreen` con plan requerido y botón a `/billing` | Pantalla vacía, 403 crudo o botones ocultos sin explicación |
| **Role route gate** | URL directa a un módulo por encima del rol org (`/accounts-payable`, `/categories`, `/batches`, `/cash-registers`, `/settings/payments/transactions`, …) | `RoleRouteGate` junto a `PlanRouteGate` en el layout tenant; compara `effectiveRoleSlug` con `minLevel` de `navigation.config.ts` y redirige a `/dashboard` | Cargar la pantalla admin y dejar que el API responda 403 |
| **Plan read-only banner** | Básico en `/purchase-orders` y `/suppliers` | Banner i18n + enlace a `/billing`; export/lectura siguen activos; empty state honesto | Empty “Crea un pedido…” cuando el plan no puede crear |
| **Optimistic CRUD** | Catálogos estándar | `useOptimisticCrud` | Refetch manual sin feedback |
| **Inventario: tabla + drawer** | `/stocks` | KPI strip + chips de estado + tabla de productos + drawer derecho de edición rápida. Kardex en pestaña Historial. Create/ajuste siguen en `SlideForm` | Tabla de filas de stock como vista principal; drawer que tape el contexto de la tabla |
| **Productos: catálogo + drawer** | `/products` | KPI strip (total, activos, margen, stock bajo) + búsqueda/filtros + tabla (costo, PVP $ / Bs., margen, existencia vs mínimo) + barra de acciones masivas + drawer 420px de alta/edición | DataTable genérico; SlideForm para el alta/edición del catálogo |
| **Etiquetas de código de barras** | `/products` | Diálogo centrado: formato de papel, toggles de nombre/precio/código, copias, vista previa blanca y impresión `@media print` en mm. Acciones de fila, masivas y drawer | Imprimir la UI de la app; inventar un campo de barras distinto de `Product.code` |
| **Importar productos CSV/XLSX** | `/products` | Botón Importar (manager 60+, plan Básico+) junto a Exportar. Diálogo centrado de 3 pasos: subir archivo + plantilla, mapeo de columnas con preview, progreso y resumen (`creados` / `actualizados` / `omitidos`) | Importar sin preview; un único POST sin tope de lote; crear categorías en plan Básico |
| **CRUD de referencia compacto** | `/categories`, `/taxes`, `/batches`, `/exchange-rates` | Header compacto, chips/métricas, tabla densa Obsidian, modal centrado de crear/editar con Danger Zone. `/categories` agrupa Categorías, Marcas e Impuestos; `/taxes` sigue siendo ruta directa | SlideForm lateral para estos catálogos; Danger Zone que tape el footer del modal |
| **Directorio: tabla + ficha** | `/customers`, `/suppliers`, `/companies` | KPI strip + chips + tabla densa + drawer derecho de ficha con edición en línea, WhatsApp y retención. Create sigue en `SlideForm`. Saldos CxC/CxP solo si el API responde | DataTable genérico; saldos inventados; drawer que reemplace el alta |
| **Selector de empresa activa** | Shell tenant cuando la org tiene empresas | Pill compacta debajo del org switcher: solo el nombre activo + icono; popover con empresas asignadas. Una sola empresa = pill estática. Colapsado = botón icono + tooltip. Persiste `currentCompanyId`, envía `x-company-id` e invalida queries de ventas/caja/inventario/dashboard/POS | Select alto con subtítulo; recargar la página al cambiar; elegir una empresa no asignada |
| **Empresas asignadas en usuarios** | Alta/edición/invitación de miembros tenant | Multi-select de chips “Empresas asignadas”; badges en la tabla | Diálogo aparte solo para ejecutivos; asignar empresas fuera del alcance del actor |
| **Tooltip en acciones de tabla** | Botón icon-only o compacto en filas de tabla/lista (editar, eliminar, archivar, copiar, más…) | `TableActionTooltip` + `Tooltip` del design system; `aria-label` i18n; el `TooltipProvider` único vive en el layout del dashboard. Botón disabled envuelto en `<span>` para conservar hover | `title` nativo; tooltip solo en hover sin foco de teclado; provider extra por tabla |
| **Suscripciones SuperAdmin: Pendientes / Historial** | `/admin/subscription-payments` | Pestañas `SegmentedTabs`: cola Pendientes con badge de conteo y acciones Aprobar/Rechazar; Historial con filtros Estado, Plan, Fecha desde/hasta y Limpiar filtros. Doble revisión → toast + recarga. Muestra código de descuento y monto original → final | Una sola tabla mezclando cola e historial; filtros nativos `<select>` |
| **Códigos de descuento SuperAdmin** | `/admin/discount-codes` | DataTable + SlideForm: código con copiar, descuento, planes/intervalos, duración, uso `redeemed / max` + reservados, toggle activo (master), drawer de canjes | Activar un 100% sin pasar por la cola de pagos |
| **Descuento en `/billing`** | Drawers Pago Móvil y Efectivo | Input colapsable “¿Tienes un código de descuento?” + Aplicar; desglose Subtotal / Descuento / Total en USD y Bs; 100% oculta referencia/comprobante y envía `courtesy` | Confiar montos del cliente; autoactivar cortesía sin aprobación |
| **CXC + Cashea** | `/accounts-receivable` | Workspace CXC de clientes; manager 60+ ve pestaña **Por liquidar Cashea** con filtros de estado/fecha y diálogo de liquidación (neto + comisión) | Mezclar órdenes Cashea en la tabla de fiado de clientes |
| **Comprobante digital público** | `/r/?token=` (sin auth) | Card móvil: tienda, ítems, totales USD+Bs, imprimir/guardar y pie `Comprobante digital generado con Cuadra` → `https://cuadra.app`. Query `token` por static export | Meter el comprobante detrás del login; exponer costos o IDs internos |

### Forms

| Patrón | Cuándo | Canónico | Anti-patrón |
|---|---|---|---|
| **Stack vertical** | ~90% de formularios | `space-y-4` + campo `space-y-2` (Label + Input) | Multi-columna por defecto |
| **Pares relacionados inline** | Moneda+monto, costo+margen | `flex items-end gap-3` | Separar campos que se leen juntos |
| **shadcn controls only** | Todo input | `Input`, `Select`, `Switch`, `Label`, `Button` | `<select>` / `<input>` nativos |
| **Menús flotantes sobre el chrome** | Select, dropdown, combobox, popover y listas de búsqueda | Portal a `document.body` o al `<dialog open>` más alto; capa `z-[120]`. Tooltips `z-[130]`. Toasts `z-index: 140`. Drawers / SlideForm / Dialog siguen en `z-50`; sidebar móvil en `z-[100]` | Menú `absolute z-10/20/50` dentro de un contenedor `overflow-hidden` o detrás del sidebar / drawer |
| **Card muted para cálculo** | Bloques de pricing / totales | `rounded-lg border bg-muted/30 p-4` | Cards anidadas > 2 niveles |

### Navigation & input

| Patrón | Cuándo | Canónico | Anti-patrón |
|---|---|---|---|
| **Keyboard-first** | Login, PIN, POS search | `autoFocus` + refocus post-async | Obligar mouse para empezar a escribir |
| **Hotkeys documentados** | Atajos globales/POS | `useHotkey` + badge/tooltip | Atajos ocultos; interferir con typing en inputs (excepto Escape) |
| **Navegación de tablas** | Listados (`DataTable` y tablas densas de catálogo/directorio/inventario/pedidos) | `useTableKeyboardNavigation`: `↑↓` fila, `Home`/`End`, `Enter`/`Space` acción primaria, `Alt+←/→` paginar, `/` enfoca búsqueda. Roving tabindex + `focus-visible` teal. No interceptar si hay input, modal o menú abierto | Cada fila en el tab order; flechas que cambien un `<input type="number">` de la tabla |
| **Navegación de formularios** | Drawers, dialogs, SlideForm, login | `useFormKeyboardNavigation`: `↑↓` campo, `Enter` avanza (submit en el último), `Ctrl/⌘+Enter` guarda, `Escape` cierra. En `type="number"` las flechas mueven de campo, no el valor. No interceptar textarea, combobox/select abierto | Flechas que alteren precio/cantidad; Enter que envíe a mitad del formulario |
| **Escape cierra** | Modales / sheets / dialogs | Cierra el overlay más cercano | Escape sin efecto |
| **Assistant page** | Preguntar ventas, stock, compras o generar un reporte ya existente | Ítem de menú debajo de Dashboard → `/assistant`. Conversación en el contenido de la página. Errores en `Alert`. El enlace de reporte abre `/reports?report=` | Sheet lateral en el header; chat dentro del POS; generar el reporte solo en el texto sin enlace |
| **POS nav lock** | API down mientras la ruta es `/pos` | Sidebar, tabs, org y logout deshabilitados (excepto POS) + tooltip `sync.posNavLocked`; cobro local sigue | Congelar la caja; dejar salir a pantallas que pegan al API |
| **App shell Obsidian** | Dashboard autenticado | Sidebar 232px agrupado (Operaciones / Catálogo / Finanzas / Sistema) + header 54px con ⌘K, pill BCV real, sync y CTA Abrir POS | Hover-collapse; grupos Compras/Ventas; tasa BCV inventada |
| **Shells plataforma / tenant** | Login `kind = platform` vs cliente | Plataforma: `/admin/*` (orgs, staff, directorio tenant, planes, invites, pagos, approvals, bandeja de soporte). Tenant: `/dashboard`, POS, catálogo, settings. Staff de plataforma solo ve el shell tenant durante impersonación | Sidebar mixto con ítems de ambos mundos; OrgSwitcher para staff de plataforma |
| **Banner de solicitud de soporte** | Tenant autenticado con solicitud `pending` | Banner no intrusivo bajo el de impersonación, copy i18n y enlace a `/settings/#support-access`. Oculto durante impersonación | Modal bloqueante al entrar; banner durante modo soporte |
| **Selector de cliente en bandeja de soporte** | Diálogo **Solicitar acceso** en `/admin/support` | Input con icono `Search`, filtrado en vivo por nombre o correo, listbox con nombre/email/badges, chip del seleccionado, limpiar, teclado, Esc y clic fuera | Select nativo + input de búsqueda separados; lista paginada sin `search` |

### Marketing (público)

| Patrón | Cuándo | Canónico | Anti-patrón |
|---|---|---|---|
| **Landing Pure Matte** | `/` marketing (no autenticado) | Route group `(marketing)` + `features/landing/*`; canvas `#111315` scoped en `.landing`; teal de marca en CTAs, slogan y preview POS; login y app autenticada intactos | Filtrar tokens de landing al dashboard; neon/aurora/grids; testimonios inventados; redirect silencioso sin landing |
| **App Soft Tech light (A)** | Dashboard + auth en light | Tokens `:root` Soft Tech; primitives neo en `html:not(.dark)`; sidebar/header soft; login Soft Tech | Forzar neo denso en POS; dark neumórfico sin diseño; theme system por defecto |
| **Hero split + POS interactivo** | Above the fold | Slogan oficial + CTAs izq. + ventana POS/cierre BCV interactiva der. (ticket, dual Bs./USD, badge “Cuadrado”); stack en mobile | Hero sin ancla de producto; presentar la tasa demo como tasa BCV en vivo |
| **Motion cinemática (solo marketing)** | Landing | `whileInView` + preview POS interactivo; `useReducedMotion`; sin pulse infinito | Timelines largas dentro del dashboard/app (ahí rige ≤200ms del design-system) |
| **Auth gate en `/`** | Visitante autenticado | Redirect a dashboard / org-picker (misma lógica que login) | Mostrar marketing a sesión activa |

---

### Visual system (puntero)

Seguir [design-system.md](design-system.md): tokens, tipografía financiera (`tabular-nums`), jerarquía de cards, motion corta, `prefers-reduced-motion`, a11y básica.

---

## Adopt next — Planeado (no inventar one-offs mientras tanto)

Implementar como **componentes compartidos** + actualizar esta sección a Adopted.

| Prioridad | Patrón | Objetivo | Nota de implementación |
|---|---|---|---|
| 1 | **EmptyState variants** | `first-run` \| `no-results` \| `error` | Extender `EmptyState` con `variant` + copy/CTA distintos (filtros → “limpiar filtros”); search ya usa `common.noResults` |
| 2 | **FormField wrapper** | Label + control + hint + error | Un componente para no repetir `space-y-2` / a11y `aria-describedby` |
| 3 | **URL-synced filters** | Vistas compartibles | Query params (`nuqs` o equivalente) en 1–2 módulos piloto |
| 4 | **POS combobox a11y** | ProductSearch / CustomerSearch | listbox/option, flechas, Enter, Escape; contrato en feature POS |
| 5 | **Progressive disclosure** | Forms densos (pricing avanzado) | Max 2 niveles; “Más opciones” / override ya existe parcialmente en products |

**Orden de trabajo sugerido:** 1 → 2 en admin CRUD; 4 en POS; 3 y 5 cuando duela de verdad.

---

## Rejected — No usar en Cuadra

| Patrón | Por qué |
|---|---|
| **Wizard / stepper para POS diario** | Fricción en caja; POS es flujo continuo |
| **Floating labels como default** | Labels fijos arriba son más claros (Baymard) |
| **Drawers anidados / sheets sobre sheets** | Pierde orientación; max 1 sheet de edición |
| **Cards > 2 niveles de nesting** | design-system §8.4 |
| **Dashboard widget soup** | Una sección = un propósito |
| **Error toasts para validación local de form** | Validación de campos va inline; errores de API van a Sileo |
| **Hard-coded copy** | Todo user-facing vía i18n |
| **Módulos UI inventados** (`invoices` page, etc.) | Dominio real: `sales`, `products`, … |

---

## Plantillas de pantalla (elige una)

### A — CRUD admin
```
[ Toolbar: Create (RoleGuard) ]
[ Alert error? ]
[ DataTable | Skeleton | EmptyState ]
[ SlideForm panel ]
[ ConfirmDialog ]
```

### A2 — Directorio Clientes / Proveedores / Empresas
```
[ Subtítulo + Exportar + Nuevo ]
[ KPI strip ]
[ Búsqueda + chips + orden ]
[ Tabla densa | cards en móvil ]
[ Drawer ficha: WhatsApp · edición en línea · Sin guardar · retención ]
[ SlideForm de alta ]
[ ConfirmDialog ]
```

### B — POS / caja (fast-checkout split)
```
[ Search + barcode cue autofocus · ↑↓ Enter · Esc clear ]
[ Category chips with counts: Todo | … ]
[ Product card grid · pinned cart / right rail 392px ]
[ Payment pills · cash change · Cobrar — keyboard complete ]
```

### C2 — Finanzas CxC / CxP

```
[ Tabs CxC | CxP · barra Reportes PDF/Excel/CSV ]
[ Vencidas | Vence en 7 días | Al día | Total ]
[ Flujo mensual CxC vs CxP | Antigüedad 1-15 / 16-30 / +30 ]
[ Tabla: Registrar abono + recordatorio WhatsApp ]
```
Montos con `tabular-nums`. Buckets y aging salen de saldos abiertos reales. Recordatorio copia el mensaje y abre WhatsApp. Export cliente: CSV, Excel XML, `window.print()`. En Plan Básico, `/accounts-receivable` omite la comparación CxC vs CxP (chip de contraparte y serie CxP) y no consulta `/accounts-payable`.

### C — Dashboard / KPIs
```
[ Bento 4 tiles: hero ventas | CXC/CXP ]
[ Feed en vivo + Abrir POS   | stock   ]
```
Stack en móvil. Employee omite CXC/CXP. Sin KPI strip de 4 cards ni indicador “en vivo” permanente.

### E — Marketing landing (Pure Matte)
```
[ Nav sticky mate · Producto / Cómo funciona / Precios / FAQ · Entrar → /login ]
[ Hero split: slogan “Control total. Cero estrés. Todo cuadra.” + Entrar + Ver cómo funciona + ¿Cómo obtengo acceso? | LivePosPreview POS + cierre BCV ]
[ Acceso solo por autorización de SuperAdmin: diálogo “¿Cómo obtengo acceso?”; sin auto-registro público ]
[ CTA Entrar: hover scale 1.02 + barrido teal único en el borde; press scale-down; estático si prefers-reduced-motion ]
[ Cómo funciona 4 pasos · Bento · Un día con Cuadra (línea de progreso) · Confianza · Precios · FAQ · CTA · Footer ]
[ Parallax mate + reveals blur-to-sharp + prefers-reduced-motion ]
```

---

## Referencias externas (inspiración, no fuente de verdad)

- NN/g progressive disclosure  
- Baymard form/checkout field minimalism  
- uxpatterns.dev (checkout, forms)  
- shadcn Data Table (filter/sort/visibility)

La fuente de verdad de Cuadra es **este archivo + design-system + componentes en `components/ui`**.

---

*Índice: [../README.md](../README.md) · Tokens: [design-system.md](design-system.md) · Código UI: AGENTS.md Component Patterns*
