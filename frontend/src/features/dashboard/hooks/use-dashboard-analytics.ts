import { useQuery } from '@tanstack/react-query';
import apiClient from '@/lib/api/api-client';
import { dashboardService } from '../services/dashboard.service';
import type { DashboardAnalytics, SalesAnalytics } from '../models/dashboard-analytics.model';
import { useAuth } from '@/providers/auth-provider';
import { hasMinLevel } from '@/lib/auth/roles';

async function fetchDashboardAnalytics(): Promise<DashboardAnalytics> {
  const [analyticsRes, salesRes] = await Promise.all([
    apiClient.get('/dashboard/analytics'),
    apiClient.get('/dashboard/sales-analytics'),
  ]);
  return {
    ...analyticsRes.data.data,
    salesAnalytics: salesRes.data.data as SalesAnalytics,
  };
}

export function useDashboardAnalytics() {
  const { effectiveRoleSlug } = useAuth();
  const canViewFinancials = hasMinLevel(effectiveRoleSlug, 60);
  return useQuery({
    queryKey: ['dashboard-analytics'],
    queryFn: fetchDashboardAnalytics,
    enabled: canViewFinancials,
  });
}

export function useDashboardSalesAnalytics() {
  const { effectiveRoleSlug } = useAuth();
  const canViewFinancials = hasMinLevel(effectiveRoleSlug, 60);
  return useQuery({
    queryKey: ['dashboard-sales-analytics'],
    queryFn: () => dashboardService.getSalesAnalytics(),
    enabled: canViewFinancials,
  });
}
