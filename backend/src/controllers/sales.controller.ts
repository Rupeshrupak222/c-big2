import { Response, NextFunction } from 'express'
import { salesService } from '../services/sales.service'
import type { AuthRequest } from '../middleware/auth.middleware'

export const salesController = {
  async getAll(_req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const sales = await salesService.findAll()
      res.json(sales)
    } catch (err) { next(err) }
  },

  async getById(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const sale = await salesService.findById(req.params.id)
      if (!sale) return res.status(404).json({ message: 'Sale not found' })
      res.json(sale)
    } catch (err) { next(err) }
  },

  async getSummary(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const summary = await salesService.getSummary(req.query.period as string)
      res.json(summary)
    } catch (err) { next(err) }
  },

  async create(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const sale = await salesService.create({ ...req.body, salesPersonId: req.user!.id })
      res.status(201).json(sale)
    } catch (err) { next(err) }
  },
}
