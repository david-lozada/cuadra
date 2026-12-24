import {
  LayoutDashboard,
  Users,
  UserCog,
  Store,
  Building2,
  Receipt,
  Package,
  Tags,
  Truck,
  ShoppingCart,
  DollarSign,
  Settings,
  ShieldCheck,
  CreditCard,
  Mail,
  ArrowLeftRight,
  Wallet,
  AlertCircle,
  Keyboard,
  BarChart3,
  Banknote,
  HandCoins,
  Sparkles,
  Layers,
  Headset,
  TicketPercent,
} from 'lucide-react';
import type { FeatureFlag } from '@/lib/feature-flags';
import type { PlanTier } from '@/lib/plan/plan-level';

export interface NavItem {
  key: string;
  /** i18n key under `nav.*` (e.g. `nav.dashboard`) */
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  path: string;
  minLevel: number;
  requiredFeature?: FeatureFlag;
  requiredPlan?: PlanTier;
}

export interface NavGroup {
  key?: string;
  /** i18n key under `nav.group.*` */
  label?: string;
  items: NavItem[];
}

export const tenantNavigationGroups: NavGroup[] = [
  {
    key: 'main',
    items: [
      { key: 'dashboard', label: 'nav.dashboard', icon: LayoutDashboard, path: '/dashboard', minLevel: 40 },
      { key: 'assistant', label: 'nav.assistant', icon: Sparkles, path: '/assistant', minLevel: 60, requiredPlan: 'profesional' },
    ],
  },
  {
    key: 'operaciones',
    label: 'nav.group.operaciones',
    items: [
      { key: 'pos', label: 'nav.pos', icon: ShoppingCart, path: '/pos', minLevel: 40 },
      { key: 'cashRegisters', label: 'nav.cashRegisters', icon: Banknote, path: '/cash-registers', minLevel: 60 },
      { key: 'customers', label: 'nav.customers', icon: UserCog, path: '/customers', minLevel: 40 },
    ],
  },
  {
    key: 'catalogo',
    label: 'nav.group.catalogo',
    items: [
      { key: 'products', label: 'nav.products', icon: Package, path: '/products', minLevel: 40, requiredPlan: 'basico' },
      { key: 'stocks', label: 'nav.stocks', icon: Store, path: '/stocks', minLevel: 40, requiredFeature: 'inventory' },
      { key: 'categories', label: 'nav.categories', icon: Tags, path: '/categories', minLevel: 60, requiredPlan: 'basico' },
      { key: 'batches', label: 'nav.batches', icon: Layers, path: '/batches', minLevel: 60, requiredFeature: 'inventory', requiredPlan: 'negocio' },
      { key: 'taxes', label: 'nav.taxes', icon: Receipt, path: '/taxes', minLevel: 60, requiredFeature: 'products' },
    ],
  },
  {
    key: 'finanzas',
    label: 'nav.group.finanzas',
    items: [
      { key: 'accountsReceivable', label: 'nav.accountsReceivable', icon: HandCoins, path: '/accounts-receivable', minLevel: 40, requiredFeature: 'sales' },
      { key: 'accountsPayable', label: 'nav.accountsPayable', icon: Wallet, path: '/accounts-payable', minLevel: 60, requiredFeature: 'purchase_orders', requiredPlan: 'negocio' },
      { key: 'suppliers', label: 'nav.suppliers', icon: Truck, path: '/suppliers', minLevel: 60, requiredPlan: 'basico' },
      { key: 'purchaseOrders', label: 'nav.purchaseOrders', icon: ShoppingCart, path: '/purchase-orders', minLevel: 60, requiredPlan: 'basico' },
      { key: 'exchangeRates', label: 'nav.exchangeRates', icon: DollarSign, path: '/exchange-rates', minLevel: 60, requiredPlan: 'negocio' },
      { key: 'reports', label: 'nav.reports', icon: BarChart3, path: '/reports', minLevel: 60, requiredPlan: 'negocio' },
    ],
  },
  {
    key: 'sistema',
    label: 'nav.group.sistema',
    items: [
      { key: 'users', label: 'nav.users', icon: Users, path: '/users', minLevel: 60 },
      { key: 'companies', label: 'nav.companies', icon: Building2, path: '/companies', minLevel: 60, requiredPlan: 'profesional' },
      { key: 'roles', label: 'nav.roles', icon: ShieldCheck, path: '/roles', minLevel: 80 },
      { key: 'settings', label: 'nav.settings', icon: Settings, path: '/settings', minLevel: 60 },
      { key: 'shortcuts', label: 'nav.shortcuts', icon: Keyboard, path: '/settings/shortcuts', minLevel: 40 },
      { key: 'payments', label: 'nav.payments', icon: Wallet, path: '/settings/payments', minLevel: 60 },
      { key: 'transactions', label: 'nav.transactions', icon: ArrowLeftRight, path: '/settings/payments/transactions', minLevel: 60, requiredPlan: 'profesional' },
      { key: 'billing', label: 'nav.billing', icon: CreditCard, path: '/billing', minLevel: 80 },
      { key: 'syncConflicts', label: 'nav.syncConflicts', icon: AlertCircle, path: '/settings/sync/conflicts', minLevel: 60 },
    ],
  },
];

export const platformNavigationGroups: NavGroup[] = [
  {
    key: 'platform',
    label: 'nav.group.admin',
    items: [
      { key: 'adminOrganizations', label: 'nav.adminOrganizations', icon: Building2, path: '/admin/organizations', minLevel: 90 },
      { key: 'adminStaff', label: 'nav.adminStaff', icon: ShieldCheck, path: '/admin/staff', minLevel: 90 },
      { key: 'adminUsers', label: 'nav.adminUsers', icon: Users, path: '/admin/users', minLevel: 90 },
      { key: 'adminPlans', label: 'nav.adminPlans', icon: CreditCard, path: '/admin/plans', minLevel: 90 },
      { key: 'adminDiscountCodes', label: 'nav.adminDiscountCodes', icon: TicketPercent, path: '/admin/discount-codes', minLevel: 90 },
      { key: 'adminInvites', label: 'nav.adminInvites', icon: Mail, path: '/admin/invites', minLevel: 90 },
      { key: 'adminApprovals', label: 'nav.adminApprovals', icon: AlertCircle, path: '/admin/approvals', minLevel: 100 },
      { key: 'adminSubscriptionPayments', label: 'nav.adminSubscriptionPayments', icon: CreditCard, path: '/admin/subscription-payments', minLevel: 90 },
      { key: 'adminSupport', label: 'nav.adminSupport', icon: Headset, path: '/admin/support', minLevel: 70 },
    ],
  },
];

/** Tenant nav remains the default export used by existing tenant tests. */
export const navigationGroups: NavGroup[] = tenantNavigationGroups;

export const tenantNavigationConfig: NavItem[] = tenantNavigationGroups.flatMap((g) => g.items);
export const platformNavigationConfig: NavItem[] = platformNavigationGroups.flatMap((g) => g.items);
export const navigationConfig: NavItem[] = [
  ...tenantNavigationConfig,
  ...platformNavigationConfig,
];

/** Longest matching nav path so `/settings/payments` is not treated as `/settings`. */
export function findNavItemForPath(
  pathname: string,
  items: NavItem[] = navigationConfig,
): NavItem | undefined {
  return items
    .filter(
      (item) => pathname === item.path || pathname.startsWith(`${item.path}/`),
    )
    .sort((a, b) => b.path.length - a.path.length)[0];
}
