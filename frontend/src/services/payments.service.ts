import { apiClient } from './api-client'
import type { CashfreeOrder, Payment } from '@shared/types/payment'

type CashfreeOrderResponse = {
  success: boolean
  order: CashfreeOrder
  paymentSessionId: string
  cashfreeOrderId: string
  enrollmentId: string
  studentId: string
  courseId: string
  salespersonId: string
  feeType: string
}

export const paymentsService = {
  getAll: () => apiClient.get<Payment[]>('/payments'),

  getById: (id: string) => apiClient.get<Payment>(`/payments/${id}`),

  createOrder: (data: { amount: number; studentId: string; courseId: string; salespersonId: string; feeType?: string }) =>
    apiClient.post<CashfreeOrderResponse>('/cashfree/create-order', data),

  verifyPayment: (data: {
    cashfreeOrderId: string
    cashfreePaymentId?: string
    enrollmentId: string
    amountPaid?: number
  }) => apiClient.post<{ success: boolean }>('/cashfree/verify-payment', data),

  sendReminder: (paymentId: string) =>
    apiClient.post<{ sent: boolean }>(`/payments/${paymentId}/remind`, {}),

  markAsPaid: (paymentId: string) =>
    apiClient.patch<Payment>(`/payments/${paymentId}/mark-paid`, {}),
}
