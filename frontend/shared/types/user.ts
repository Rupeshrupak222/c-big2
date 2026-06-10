export type UserRole = 'admin' | 'team_lead' | 'sales_member' | 'student'

export interface User {
  id: string
  name: string
  email: string
  avatar?: string
  role: UserRole
  joinedAt: Date
}

export interface AuthTokens {
  accessToken: string
  refreshToken: string
  expiresIn: number
}
