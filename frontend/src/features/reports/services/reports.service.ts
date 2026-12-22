import apiClient from '@/lib/api/api-client';
import {
  GeneratedReport,
  ReportType,
  ReportListResponse,
  generatedReportSchema,
  reportTypeSchema,
} from '../models/report.model';
import type {
  DynamicReportConfig,
  DynamicReportResult,
  SavedReport,
  SavedReportListResponse,
} from '../models/dynamic-report.model';

export const reportsService = {
  async generate(type: string, parameters: Record<string, unknown>): Promise<GeneratedReport> {
    const response = await apiClient.post('/reports', { type, parameters });
    return generatedReportSchema.parse(response.data.data);
  },

  async getAll(params?: {
    page?: number;
    limit?: number;
    category?: string;
    type?: string;
  }): Promise<ReportListResponse> {
    const response = await apiClient.get('/reports', { params });
    return response.data as ReportListResponse;
  },

  async getById(id: string): Promise<GeneratedReport> {
    const response = await apiClient.get(`/reports/${id}`);
    return generatedReportSchema.parse(response.data.data);
  },

  async getTypes(): Promise<ReportType[]> {
    const response = await apiClient.get('/reports/types');
    return reportTypeSchema.array().parse(response.data.data);
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/reports/${id}`);
  },

  async queryDynamic(config: DynamicReportConfig): Promise<DynamicReportResult> {
    const response = await apiClient.post('/reports/dynamic/query', {
      source: config.source,
      groupBy: config.groupBy,
      metrics: config.metrics,
      filters: config.filters.filter((filter) => {
        if (filter.operator === 'between' || filter.operator === 'in') {
          return Array.isArray(filter.value) ? filter.value.length > 0 : String(filter.value ?? '').length > 0;
        }
        return String(filter.value ?? '').trim().length > 0;
      }),
      dateFrom: config.dateFrom,
      dateTo: config.dateTo,
      compare: config.compare,
      visualization: config.visualization,
    });
    return response.data.data as DynamicReportResult;
  },

  async listSaved(): Promise<SavedReportListResponse> {
    const response = await apiClient.get('/reports/saved', { params: { page: 1, limit: 50 } });
    const payload = response.data as SavedReportListResponse & {
      meta?: SavedReportListResponse['meta'] | { meta: SavedReportListResponse['meta'] };
    };
    const nested =
      payload.meta && 'meta' in payload.meta ? payload.meta.meta : payload.meta;
    return {
      data: payload.data ?? [],
      meta: nested ?? { page: 1, limit: 50, total: payload.data?.length ?? 0, totalPages: 1 },
    };
  },

  async createSaved(name: string, config: DynamicReportConfig): Promise<SavedReport> {
    const response = await apiClient.post('/reports/saved', { name, config });
    return (response.data.data ?? response.data) as SavedReport;
  },

  async updateSaved(
    id: string,
    payload: { name?: string; config?: DynamicReportConfig },
  ): Promise<SavedReport> {
    const response = await apiClient.patch(`/reports/saved/${id}`, payload);
    return (response.data.data ?? response.data) as SavedReport;
  },

  async deleteSaved(id: string): Promise<void> {
    await apiClient.delete(`/reports/saved/${id}`);
  },
};
