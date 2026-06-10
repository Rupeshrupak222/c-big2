import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import type { AuthTokens } from '@shared/types/user'
// import { userRepository } from '../repositories/user.repository'  ← wire up when DB is ready

const JWT_SECRET = process.env.JWT_SECRET ?? 'change-me-in-production'
const JWT_EXPIRES = process.env.JWT_EXPIRES ?? '15m'
const REFRESH_EXPIRES = process.env.REFRESH_EXPIRES ?? '7d'

export const authService = {
  async login(email: string, password: string): Promise<AuthTokens> {
    // TODO: replace with real DB lookup via userRepository
    // const user = await userRepository.findByEmail(email)
    // if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    //   throw Object.assign(new Error('Invalid credentials'), { statusCode: 401 })
    // }

    // Placeholder — remove when wired to DB
    if (email !== 'admin@adyapan.com') {
      throw Object.assign(new Error('Invalid credentials'), { statusCode: 401 })
    }

    const payload = { id: '1', email, role: 'admin', name: 'Admin User' }
    const accessToken = jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES } as jwt.SignOptions)
    const refreshToken = jwt.sign({ id: payload.id }, JWT_SECRET, { expiresIn: REFRESH_EXPIRES } as jwt.SignOptions)

    return { accessToken, refreshToken, expiresIn: 900 }
  },

  async refresh(refreshToken: string): Promise<AuthTokens> {
    const decoded = jwt.verify(refreshToken, JWT_SECRET) as { id: string }
    // TODO: lookup user from DB
    const payload = { id: decoded.id, email: 'admin@adyapan.com', role: 'admin', name: 'Admin User' }
    const accessToken = jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES } as jwt.SignOptions)
    const newRefresh = jwt.sign({ id: decoded.id }, JWT_SECRET, { expiresIn: REFRESH_EXPIRES } as jwt.SignOptions)
    return { accessToken, refreshToken: newRefresh, expiresIn: 900 }
  },

  async updatePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    // TODO: verify currentPassword against DB hash, then update
    console.log(`Password update requested for user ${userId}`)
  },
}
