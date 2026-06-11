import { Request, Response } from 'express'
import { paymentService } from '../services/payment.service'
import { cashfreeService } from '../services/cashfree.service'

/**
 * Cashfree Webhook Handler
 * Register this endpoint in your Cashfree dashboard:
 *   POST /api/cashfree/webhook
 *
 * Events handled:
 *   - PAYMENT_SUCCESS / PAYMENT_SUCCESS_WEBHOOK
 *   - PAYMENT_FAILED / PAYMENT_FAILED_WEBHOOK
 */
export async function cashfreeWebhook(req: Request, res: Response) {
  const signature = req.headers['x-webhook-signature'] as string
  const timestamp = req.headers['x-webhook-timestamp'] as string
  const rawBody = JSON.stringify(req.body)

  if (!cashfreeService.verifyWebhookSignature(rawBody, timestamp, signature)) {
    return res.status(400).json({ message: 'Invalid webhook signature' })
  }

  const eventType = String(req.body.type || req.body.event || '').toUpperCase()
  const orderId = req.body.data?.order?.order_id || req.body.data?.payment?.order_id

  try {
    if (eventType.includes('SUCCESS') && orderId) {
      await paymentService.markAsPaid(orderId)
      console.log(`[Webhook] Cashfree payment success: ${orderId}`)
    } else if (eventType.includes('FAILED')) {
      console.log(`[Webhook] Cashfree payment failed: ${orderId}`)
    } else {
      console.log(`[Webhook] Unhandled Cashfree event: ${eventType}`)
    }

    res.json({ received: true })
  } catch (err) {
    console.error('[Webhook] Error:', err)
    res.status(500).json({ message: 'Webhook processing failed' })
  }
}
