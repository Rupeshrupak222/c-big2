import { apiClient } from './api-client'
import type { Payment, RazorpayOrder } from '@shared/types/payment'

export const paymentsService = {
  getAll: () => apiClient.get<Payment[]>('/payments'),

  getById: (id: string) => apiClient.get<Payment>(`/payments/${id}`),

  createOrder: (data: { amount: number; studentId: string; courseId: string }) =>
    apiClient.post<RazorpayOrder>('/payments/create-order', data),

  verifyPayment: (data: {
    razorpayOrderId: string
    razorpayPaymentId: string
    razorpaySignature: string
  }) => apiClient.post<{ success: boolean }>('/payments/verify', data),

  sendReminder: (paymentId: string) =>
    apiClient.post<{ sent: boolean }>(`/payments/${paymentId}/remind`, {}),

  markAsPaid: (paymentId: string) =>
    apiClient.patch<Payment>(`/payments/${paymentId}/mark-paid`, {}),
}
