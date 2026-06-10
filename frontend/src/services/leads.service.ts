import { apiClient } from './api-client'
import type { Lead } from '@shared/types/lead'

export const leadsService = {
  getAll: () => apiClient.get<Lead[]>('/leads'),

  getById: (id: string) => apiClient.get<Lead>(`/leads/${id}`),

  create: (data: Omit<Lead, 'id' | 'createdAt'>) =>
    apiClient.post<Lead>('/leads', data),

  update: (id: string, data: Partial<Lead>) =>
    apiClient.patch<Lead>(`/leads/${id}`, data),

  updateStatus: (id: string, status: Lead['status']) =>
    apiClient.patch<Lead>(`/leads/${id}/status`, { status }),

  delete: (id: string) => apiClient.delete<void>(`/leads/${id}`),

  assign: (id: string, teamMemberId: string) =>
    apiClient.patch<Lead>(`/leads/${id}/assign`, { teamMemberId }),
}
