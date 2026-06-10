import { Router } from 'express'
import { leadController } from '../controllers/lead.controller'
import { authMiddleware } from '../middleware/auth.middleware'
import { requireRole } from '../middleware/role.middleware'

export const leadRouter = Router()

leadRouter.use(authMiddleware)

leadRouter.get('/',                     leadController.getAll)
leadRouter.get('/:id',                  leadController.getById)
leadRouter.post('/',                    requireRole('admin', 'team_lead'), leadController.create)
leadRouter.patch('/:id',                requireRole('admin', 'team_lead', 'sales_member'), leadController.update)
leadRouter.patch('/:id/status',         requireRole('admin', 'team_lead', 'sales_member'), leadController.updateStatus)
leadRouter.patch('/:id/assign',         requireRole('admin', 'team_lead'), leadController.assign)
leadRouter.delete('/:id',               requireRole('admin'), leadController.delete)
