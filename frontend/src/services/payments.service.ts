import { apiClient } from './api-client'
import type { RazorpayOrder, Payment } from '@shared/types/payment'

type RazorpayOrderResponse = {
  success: boolean
  order: RazorpayOrder
  razorpayOrderId: string
  razorpayKeyId: string
  amount: number
  currency: string
  enrollmentId: string
  studentId: string
  courseId: string
  salespersonId: string
  feeType: string
  prefill: {
    name: string
    email: string
    contact: string
  }
}

export const paymentsService = {
  getAll: () => apiClient.get<Payment[]>('/payments'),

  getById: (id: string) => apiClient.get<Payment>(`/payments/${id}`),

  createOrder: (data: { amount: number; studentId: string; courseId: string; salespersonId: string; feeType?: string }) =>
    apiClient.post<RazorpayOrderResponse>('/razorpay/create-order', data),

  verifyPayment: (data: {
    razorpay_order_id: string
    razorpay_payment_id: string
    razorpay_signature: string
    enrollmentId: string
    amountPaid?: number
  }) => apiClient.post<{ success: boolean }>('/razorpay/verify-payment', data),

  sendReminder: (paymentId: string) =>
    apiClient.post<{ sent: boolean }>(`/payments/${paymentId}/remind`, {}),

  markAsPaid: (paymentId: string) =>
    apiClient.patch<Payment>(`/payments/${paymentId}/mark-paid`, {}),
}
