import { apiClient } from './api-client'
import type { Sale, SalesSummary } from '@shared/types/sale'

export const salesService = {
  getAll: () => apiClient.get<Sale[]>('/sales'),

  getById: (id: string) => apiClient.get<Sale>(`/sales/${id}`),

  getSummary: (period?: string) =>
    apiClient.get<SalesSummary>(`/sales/summary${period ? `?period=${period}` : ''}`),

  create: (data: Omit<Sale, 'id' | 'date'>) =>
    apiClient.post<Sale>('/sales', data),

  update: (id: string, data: Partial<Sale>) =>
    apiClient.patch<Sale>(`/sales/${id}`, data),
}
