import { Router } from 'express'
import { authController } from '../controllers/auth.controller'
import { authMiddleware } from '../middleware/auth.middleware'

export const authRouter = Router()

authRouter.post('/login',    authController.login)
authRouter.post('/logout',   authMiddleware, authController.logout)
authRouter.post('/refresh',  authController.refresh)
authRouter.get('/me',        authMiddleware, authController.getMe)
authRouter.patch('/password', authMiddleware, authController.updatePassword)
