import { Response, NextFunction } from 'express'
import { leadService } from '../services/lead.service'
import type { AuthRequest } from '../middleware/auth.middleware'

export const leadController = {
  async getAll(_req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const leads = await leadService.findAll()
      res.json(leads)
    } catch (err) { next(err) }
  },

  async getById(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const lead = await leadService.findById(req.params.id)
      if (!lead) return res.status(404).json({ message: 'Lead not found' })
      res.json(lead)
    } catch (err) { next(err) }
  },

  async create(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const lead = await leadService.create(req.body)
      res.status(201).json(lead)
    } catch (err) { next(err) }
  },

  async update(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const lead = await leadService.update(req.params.id, req.body)
      res.json(lead)
    } catch (err) { next(err) }
  },

  async updateStatus(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const lead = await leadService.updateStatus(req.params.id, req.body.status)
      res.json(lead)
    } catch (err) { next(err) }
  },

  async assign(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const lead = await leadService.assign(req.params.id, req.body.teamMemberId)
      res.json(lead)
    } catch (err) { next(err) }
  },

  async delete(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      await leadService.delete(req.params.id)
      res.status(204).send()
    } catch (err) { next(err) }
  },
}
