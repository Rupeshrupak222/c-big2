import { Router } from 'express'
import { salesController } from '../controllers/sales.controller'
import { authMiddleware } from '../middleware/auth.middleware'
import { requireRole } from '../middleware/role.middleware'

export const salesRouter = Router()

salesRouter.use(authMiddleware)

salesRouter.get('/',         salesController.getAll)
salesRouter.get('/summary',  salesController.getSummary)
salesRouter.get('/:id',      salesController.getById)
salesRouter.post('/',        requireRole('admin', 'team_lead', 'sales_member'), salesController.create)
