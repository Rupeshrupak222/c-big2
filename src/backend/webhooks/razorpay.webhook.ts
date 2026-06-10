import { Request, Response } from 'express'
import crypto from 'crypto'
import { paymentService } from '../services/payment.service'

/**
 * Razorpay Webhook Handler
 * Register this endpoint in your Razorpay dashboard:
 *   POST /api/webhooks/razorpay
 *
 * Events handled:
 *   - payment.captured  → marks payment as paid
 *   - payment.failed    → marks payment as failed
 */
export async function razorpayWebhook(req: Request, res: Response) {
  const signature = req.headers['x-razorpay-signature'] as string
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET ?? ''

  const body = JSON.stringify(req.body)
  const expectedSig = crypto.createHmac('sha256', secret).update(body).digest('hex')

  if (expectedSig !== signature) {
    return res.status(400).json({ message: 'Invalid webhook signature' })
  }

  const { event, payload } = req.body

  try {
    switch (event) {
      case 'payment.captured': {
        const paymentId = payload.payment.entity.order_id
        await paymentService.markAsPaid(paymentId)
        console.log(`[Webhook] Payment captured: ${paymentId}`)
        break
      }
      case 'payment.failed': {
        console.log(`[Webhook] Payment failed: ${payload.payment.entity.id}`)
        break
      }
      default:
        console.log(`[Webhook] Unhandled event: ${event}`)
    }

    res.json({ received: true })
  } catch (err) {
    console.error('[Webhook] Error:', err)
    res.status(500).json({ message: 'Webhook processing failed' })
  }
}
