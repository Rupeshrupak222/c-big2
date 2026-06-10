import { apiClient } from './api-client'
import type { User, AuthTokens } from '@shared/types/user'

export const authService = {
  login: (email: string, password: string) =>
    apiClient.post<AuthTokens>('/auth/login', { email, password }),

  logout: () => apiClient.post<void>('/auth/logout', {}),

  refreshToken: (refreshToken: string) =>
    apiClient.post<AuthTokens>('/auth/refresh', { refreshToken }),

  getMe: () => apiClient.get<User>('/auth/me'),

  updatePassword: (currentPassword: string, newPassword: string) =>
    apiClient.patch<void>('/auth/password', { currentPassword, newPassword }),
}
