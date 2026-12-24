'use client';

import { ReactNode, useEffect, useMemo, useState, Suspense } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/providers/auth-provider';
import { useUiStore } from '@/stores/ui-store';
import { useTabsStore } from '@/stores/tabs-store';
import { findNavItemForPath } from '@/config/navigation.config';
import { parsePlanFeatures } from '@/lib/parse-features';
import { filterVisibleGroups, type AppShellKind } from '@/lib/nav/visible-navigation';
import { isAdminPath, isPlatformUser, platformHomePath } from '@/lib/auth/post-login-path';
import { useIsImpersonating } from '@/lib/auth/use-is-impersonating';
import { useI18n } from '@/i18n';
import { Sidebar, SidebarBody } from '@/components/ui/sidebar';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ErrorBoundary } from '@/components/ui/error-boundary';
import { VisitedTabs } from '@/features/visited-tabs/visited-tabs';
import { AppHeader } from '@/components/app-shell/app-header';
import { AppSidebar } from '@/components/app-shell/app-sidebar';
import { CommandPalette } from '@/components/app-shell/command-palette';
import { useNavBadges } from '@/components/app-shell/use-nav-badges';
import { useSlashSearch } from '@/hooks/use-slash-search';
import { PlanRouteGate } from '@/components/plan/plan-route-gate';
import { RoleRouteGate } from '@/components/auth/role-route-gate';
import { ImpersonationBanner } from '@/features/support-access/components/impersonation-banner';
import { SupportAccessRequestBanner } from '@/features/support-access/components/support-access-request-banner';
import {
  LayoutDashboard,
  Users,
  UserCog,
  Truck,
  Building2,
  Package,
  Receipt,
  Tags,
  Store,
  ShoppingCart,
  DollarSign,
  ShieldCheck,
  Settings,
  CreditCard,
  Mail,
  ArrowLeftRight,
  Wallet,
  BarChart3,
  Banknote,
  HandCoins,
  AlertCircle,
  Sparkles,
  Layers,
  Headset,
  TicketPercent,
} from 'lucide-react';

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  users: Users,
  customers: UserCog,
  suppliers: Truck,
  companies: Building2,
  products: Package,
  taxes: Receipt,
  batches: Layers,
  stocks: Store,
  purchaseOrders: ShoppingCart,
  accountsPayable: Wallet,
  exchangeRates: DollarSign,
  roles: ShieldCheck,
  adminOrganizations: Building2,
  adminStaff: ShieldCheck,
  adminUsers: Users,
  adminPlans: CreditCard,
  adminDiscountCodes: TicketPercent,
  adminInvites: Mail,
  adminApprovals: AlertCircle,
  adminSubscriptionPayments: CreditCard,
  adminSupport: Headset,
  settings: Settings,
  payments: Wallet,
  transactions: ArrowLeftRight,
  billing: CreditCard,
  syncConflicts: AlertCircle,
  reports: BarChart3,
  assistant: Sparkles,
  cashRegisters: Banknote,
  accountsReceivable: HandCoins,
  pos: ShoppingCart,
  categories: Tags,
};

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const {
    isAuthenticated,
    isLoading,
    currentOrg,
    effectiveRoleSlug,
    systemRoleSlug,
    user,
  } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const isPosPage = pathname.startsWith('/pos');
  useSlashSearch(!isPosPage);
  const isAssistantPage = pathname.startsWith('/assistant');
  const fillPage = isPosPage || isAssistantPage;
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  const impersonating = useIsImpersonating();
  const platformSession = isPlatformUser(user) && !impersonating;
  const shell: AppShellKind = platformSession || isAdminPath(pathname) ? 'platform' : 'tenant';

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      router.replace('/login');
      return;
    }
    if (platformSession && !isAdminPath(pathname)) {
      router.replace(platformHomePath(user));
      return;
    }
    if (!platformSession && isAdminPath(pathname)) {
      router.replace('/dashboard');
    }
  }, [isLoading, isAuthenticated, platformSession, pathname, router, user]);

  const storeTabs = useTabsStore((s) => s.tabs);
  const setLastVisitedPath = useUiStore((s) => s.setLastVisitedPath);
  useEffect(() => {
    if (isAuthenticated && pathname) {
      setLastVisitedPath(pathname);
    }
  }, [isAuthenticated, pathname, setLastVisitedPath]);

  const addTab = useTabsStore((s) => s.addTab);
  useEffect(() => {
    if (!isAuthenticated || !pathname) return;
    if (pathname === '/dashboard') return;
    const navItem = findNavItemForPath(pathname);
    if (navItem) {
      addTab({ path: navItem.path, key: navItem.key });
    }
  }, [pathname, isAuthenticated, addTab]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCommandOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const userFeatures = parsePlanFeatures(currentOrg?.plan?.features);
  const visibleGroups = useMemo(
    () =>
      filterVisibleGroups({
        effectiveRoleSlug,
        systemRoleSlug,
        userFeatures,
        shell,
        planName: currentOrg?.plan?.name,
      }),
    [effectiveRoleSlug, systemRoleSlug, userFeatures, shell, currentOrg?.plan?.name],
  );

  const canOpenPos = visibleGroups.some((group) =>
    group.items.some((item) => item.key === 'pos'),
  );
  const canSeeInventory = visibleGroups.some((group) =>
    group.items.some((item) => item.key === 'stocks'),
  );
  const canSeeReceivables = visibleGroups.some((group) =>
    group.items.some((item) => item.key === 'accountsReceivable'),
  );
  const badges = useNavBadges({
    inventory: canSeeInventory,
    receivables: canSeeReceivables && userFeatures.includes('sales'),
  });

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-muted-foreground">{t('common.loading')}</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) return null;
  if (platformSession && !isAdminPath(pathname)) return null;
  if (!platformSession && isAdminPath(pathname)) return null;

  const currentPage = findNavItemForPath(pathname);
  const pageTitle = currentPage ? t(currentPage.label) : '';

  const accessiblePaths = new Set<string>();
  if (shell === 'tenant') accessiblePaths.add('/dashboard');
  if (shell === 'platform') accessiblePaths.add('/admin');
  visibleGroups.forEach((g) => g.items.forEach((item) => accessiblePaths.add(item.path)));
  const tabs = storeTabs.filter((tab) => accessiblePaths.has(tab.path));

  return (
    <TooltipProvider>
      <div className="soft-tech flex h-screen flex-col overflow-hidden bg-background text-foreground print:block print:h-auto print:overflow-visible">
        <ImpersonationBanner />
        {shell === 'tenant' && <SupportAccessRequestBanner />}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row print:block print:h-auto print:overflow-visible">
        <div className="print:hidden">
          <Sidebar open={sidebarOpen} setOpen={setSidebarOpen}>
            <SidebarBody>
              <AppSidebar
                groups={visibleGroups}
                shell={shell}
                badges={{
                  stocks: badges.stocks,
                  accountsReceivable: badges.accountsReceivable,
                }}
              />
            </SidebarBody>
          </Sidebar>
        </div>

        <main
          className="flex min-w-0 flex-1 flex-col overflow-hidden print:block print:h-auto print:overflow-visible"
          style={{ paddingRight: 'var(--panel-offset, 0px)' }}
        >
          <AppHeader
            pageTitle={pageTitle}
            canOpenPos={shell === 'tenant' && canOpenPos}
            onOpenSearch={() => setCommandOpen(true)}
            stockAlertCount={shell === 'tenant' && canSeeInventory ? badges.stocks : 0}
            shell={shell}
          />
          <CommandPalette
            open={commandOpen}
            onOpenChange={setCommandOpen}
            groups={visibleGroups}
            canOpenPos={shell === 'tenant' && canOpenPos}
            enableTenantSearch={shell === 'tenant'}
          />
          <div className="shrink-0 px-4 pt-2 pb-1 print:hidden md:px-[22px]">
            <VisitedTabs iconMap={iconMap} tabs={tabs} />
          </div>
          <div
            className={`flex-1 overflow-x-hidden px-4 pb-5 pt-2 print:block print:h-auto print:overflow-visible print:px-4 print:pb-4 md:px-[22px] ${
              fillPage ? 'min-h-0 overflow-hidden' : 'overflow-y-auto'
            }`}
          >
            <div className={`h-full w-full ${fillPage ? 'min-h-0' : ''} print:h-auto`}>
              <Suspense
                fallback={
                  <div className="flex h-64 items-center justify-center">
                    <p className="text-muted-foreground">{t('common.loading')}</p>
                  </div>
                }
              >
                <ErrorBoundary>
                  {shell === 'tenant' ? (
                    <RoleRouteGate pathname={pathname}>
                      <PlanRouteGate pathname={pathname}>{children}</PlanRouteGate>
                    </RoleRouteGate>
                  ) : (
                    children
                  )}
                </ErrorBoundary>
              </Suspense>
            </div>
          </div>
        </main>
        </div>
      </div>
    </TooltipProvider>
  );
}
