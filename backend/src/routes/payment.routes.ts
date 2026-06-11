import { Router } from 'express'
import { paymentController } from '../controllers/payment.controller'
import { authMiddleware } from '../middleware/auth.middleware'
import { requireRole } from '../middleware/role.middleware'

export const paymentRouter = Router()

// Public verification callback from Cashfree - no auth middleware.
paymentRouter.post('/verify', paymentController.verifyPayment)

paymentRouter.use(authMiddleware)

paymentRouter.get('/',                          paymentController.getAll)
paymentRouter.get('/:id',                       paymentController.getById)
paymentRouter.post('/create-order',             requireRole('admin', 'team_lead'), paymentController.createOrder)
paymentRouter.post('/:id/remind',               requireRole('admin', 'team_lead'), paymentController.sendReminder)
paymentRouter.patch('/:id/mark-paid',           requireRole('admin'), paymentController.markAsPaid)
