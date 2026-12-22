import { fetchAllPages } from '@/lib/api/fetch-all-pages';
import apiClient from '@/lib/api/api-client';
import { ExchangeRateDay, CreateExchangeRateRequest, UpdateExchangeRateRequest } from '../models/exchange-rate.model';

export const exchangeRateService = {
  async getAll(): Promise<ExchangeRateDay[]> {
    return fetchAllPages<ExchangeRateDay>('/exchange-rates');
  },

  async getLatest(): Promise<ExchangeRateDay | null> {
    const response = await apiClient.get('/exchange-rates/latest');
    const day = response.data.data as ExchangeRateDay | null | undefined;
    return day?.id ? day : null;
  },

  async create(data: CreateExchangeRateRequest): Promise<ExchangeRateDay> {
    const response = await apiClient.post('/exchange-rates', data);
    return response.data.data;
  },

  async update(id: string, data: UpdateExchangeRateRequest): Promise<ExchangeRateDay> {
    const response = await apiClient.patch(`/exchange-rates/${id}`, data);
    return response.data.data;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/exchange-rates/${id}`);
  },
};
