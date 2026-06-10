import { Request, Response, NextFunction } from 'express'
import { authService } from '../services/auth.service'
import type { AuthRequest } from '../middleware/auth.middleware'

export const authController = {
  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const { email, password } = req.body
      const tokens = await authService.login(email, password)
      res.json(tokens)
    } catch (err) {
      next(err)
    }
  },

  async logout(_req: Request, res: Response, next: NextFunction) {
    try {
      res.json({ message: 'Logged out' })
    } catch (err) {
      next(err)
    }
  },

  async refresh(req: Request, res: Response, next: NextFunction) {
    try {
      const { refreshToken } = req.body
      const tokens = await authService.refresh(refreshToken)
      res.json(tokens)
    } catch (err) {
      next(err)
    }
  },

  async getMe(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      res.json(req.user)
    } catch (err) {
      next(err)
    }
  },

  async updatePassword(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { currentPassword, newPassword } = req.body
      await authService.updatePassword(req.user!.id, currentPassword, newPassword)
      res.json({ message: 'Password updated' })
    } catch (err) {
      next(err)
    }
  },
}
