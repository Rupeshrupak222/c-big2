import { apiClient } from './api-client'
import type { Student } from '@shared/types/student'

export const studentsService = {
  getAll: () => apiClient.get<Student[]>('/students'),

  getById: (id: string) => apiClient.get<Student>(`/students/${id}`),

  create: (data: Omit<Student, 'id' | 'joinedAt' | 'lastActivity'>) =>
    apiClient.post<Student>('/students', data),

  update: (id: string, data: Partial<Student>) =>
    apiClient.patch<Student>(`/students/${id}`, data),

  delete: (id: string) => apiClient.delete<void>(`/students/${id}`),

  enroll: (studentId: string, courseId: string) =>
    apiClient.post<void>(`/students/${studentId}/enroll`, { courseId }),
}
