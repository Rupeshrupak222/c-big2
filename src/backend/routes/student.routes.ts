import { Router } from 'express'
import { authMiddleware } from '../middleware/auth.middleware'
import { requireRole } from '../middleware/role.middleware'

export const studentRouter = Router()

studentRouter.use(authMiddleware)

// Controllers will be added when Student controller is created
studentRouter.get('/',       (_req, res) => res.json([]))
studentRouter.get('/:id',    (_req, res) => res.json({}))
studentRouter.post('/',      requireRole('admin', 'team_lead'), (_req, res) => res.status(201).json({}))
studentRouter.patch('/:id',  requireRole('admin', 'team_lead'), (_req, res) => res.json({}))
studentRouter.delete('/:id', requireRole('admin'), (_req, res) => res.status(204).send())
