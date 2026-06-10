import { Request, Response, NextFunction } from 'express'
import { paymentService } from '../services/payment.service'
import { razorpayService } from '../services/razorpay.service'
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
      const { amount, studentId, courseId } = req.body
      const order = await razorpayService.createOrder(amount, { studentId, courseId })
      res.status(201).json(order)
    } catch (err) { next(err) }
  },

  async verifyPayment(req: Request, res: Response, next: NextFunction) {
    try {
      const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body
      const isValid = razorpayService.verifySignature(razorpayOrderId, razorpayPaymentId, razorpaySignature)
      if (!isValid) return res.status(400).json({ message: 'Invalid payment signature' })
      await paymentService.markAsPaid(razorpayOrderId)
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
