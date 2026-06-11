import crypto from 'crypto'
import type { CashfreeOrder } from '@shared/types/payment'

const API_VERSION = '2023-08-01'

function baseUrl() {
  return process.env.CASHFREE_ENV === 'production'
    ? 'https://api.cashfree.com/pg'
    : 'https://sandbox.cashfree.com/pg'
}

export const cashfreeService = {
  async createOrder(
    amount: number,
    metadata: Record<string, string>
  ): Promise<CashfreeOrder> {
    if (!process.env.CASHFREE_APP_ID || !process.env.CASHFREE_SECRET_KEY) {
      return {
        order_id: `order_local_${Date.now()}`,
        order_amount: amount,
        order_currency: 'INR',
        payment_session_id: `session_local_${Date.now()}`,
        order_status: 'ACTIVE',
      }
    }

    const response = await fetch(`${baseUrl()}/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-client-id': process.env.CASHFREE_APP_ID,
        'x-client-secret': process.env.CASHFREE_SECRET_KEY,
        'x-api-version': process.env.CASHFREE_API_VERSION || API_VERSION,
      },
      body: JSON.stringify({
        order_id: `adyapan_${Date.now()}`,
        order_amount: amount,
        order_currency: 'INR',
        customer_details: {
          customer_id: metadata.studentId,
          customer_name: metadata.studentName || 'Adyapan Student',
          customer_email: metadata.studentEmail || 'student@adyapan.local',
          customer_phone: metadata.studentPhone || '9999999999',
        },
        order_meta: {
          return_url: process.env.CASHFREE_RETURN_URL || '',
          notify_url: process.env.CASHFREE_NOTIFY_URL || '',
        },
        order_tags: metadata,
      }),
    })

    if (!response.ok) {
      throw new Error('Cashfree order creation failed')
    }

    return response.json() as Promise<CashfreeOrder>
  },

  verifyWebhookSignature(rawBody: string, timestamp: string, signature: string): boolean {
    const secret = process.env.CASHFREE_WEBHOOK_SECRET ?? ''
    if (!secret || !rawBody || !timestamp || !signature) return false
    const expected = crypto.createHmac('sha256', secret).update(`${timestamp}${rawBody}`).digest('base64')
    if (expected.length !== signature.length) return false
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))
  },
}
