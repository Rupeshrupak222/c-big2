import { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'
import type { User } from '@shared/types/user'

export interface AuthRequest extends Request {
  user?: User
}

export function authMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  const token = req.headers.authorization?.split(' ')[1]
  if (!token) return res.status(401).json({ message: 'Unauthorized' })

  const jwtSecret = process.env.JWT_SECRET
  if (!jwtSecret) {
    console.error('[auth.middleware] JWT_SECRET environment variable is not set')
    return res.status(500).json({ message: 'Server authentication is not configured' })
  }

  try {
    const decoded = jwt.verify(token, jwtSecret) as User
    req.user = decoded
    next()
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token' })
  }
}
