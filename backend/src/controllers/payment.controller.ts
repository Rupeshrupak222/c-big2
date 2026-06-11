import { Request, Response, NextFunction } from 'express'
import { paymentService } from '../services/payment.service'
import { cashfreeService } from '../services/cashfree.service'
import type { AuthRequest } from '../middleware/auth.middleware'

export const paymentController = {
  async getAll(_req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const payments = await paymentService.findAll()
      res.json(payments)
    } catch (err) { next(err) }
  },

  async getById(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const payment = await paymentService.findById(req.params.id)
      if (!payment) return res.status(404).json({ message: 'Payment not found' })
      res.json(payment)
    } catch (err) { next(err) }
  },

  async createOrder(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { amount, studentId, courseId, salespersonId, enrollmentId, feeType } = req.body
      const order = await cashfreeService.createOrder(amount, {
        project: 'ADYAPAN_CRM',
        studentId,
        courseId,
        salespersonId,
        enrollmentId,
        feeType: feeType || 'COURSE_FEE',
        amount: String(amount),
      })
      res.status(201).json(order)
    } catch (err) { next(err) }
  },

  async verifyPayment(req: Request, res: Response, next: NextFunction) {
    try {
      const { cashfreeOrderId } = req.body
      await paymentService.markAsPaid(cashfreeOrderId)
      res.json({ success: true })
    } catch (err) { next(err) }
  },

  async sendReminder(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      await paymentService.sendReminder(req.params.id)
      res.json({ sent: true })
    } catch (err) { next(err) }
  },

  async markAsPaid(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const payment = await paymentService.markAsPaid(req.params.id)
      res.json(payment)
    } catch (err) { next(err) }
  },
}
