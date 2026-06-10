import crypto from 'crypto'
import type { RazorpayOrder } from '@shared/types/payment'

// Lazily import Razorpay so the server starts without it installed
// npm install razorpay  →  then swap the stub below for:
// import Razorpay from 'razorpay'
// const razorpay = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID!, key_secret: process.env.RAZORPAY_SECRET! })

export const razorpayService = {
  async createOrder(
    amountInPaise: number,
    notes: Record<string, string>
  ): Promise<RazorpayOrder> {
    // Uncomment when Razorpay package is installed:
    // const order = await razorpay.orders.create({
    //   amount: amountInPaise,
    //   currency: 'INR',
    //   receipt: `rcpt_${Date.now()}`,
    //   notes,
    // })
    // return order as unknown as RazorpayOrder

    // Stub:
    return {
      id: `order_${Date.now()}`,
      amount: amountInPaise,
      currency: 'INR',
      receipt: `rcpt_${Date.now()}`,
      status: 'created',
    }
  },

  verifySignature(orderId: string, paymentId: string, signature: string): boolean {
    const body = `${orderId}|${paymentId}`
    const expected = crypto
      .createHmac('sha256', process.env.RAZORPAY_SECRET ?? '')
      .update(body)
      .digest('hex')
    return expected === signature
  },
}
