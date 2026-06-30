export type PaymentStatus = 'paid' | 'pending' | 'overdue' | 'failed'

export interface Payment {
  id: string
  transactionId: string
  studentId: string
  courseId: string
  amount: number
  status: PaymentStatus
  dueDate: Date
  paidDate?: Date
  paymentMethod?: string
}

export interface RazorpayOrder {
  order_id: string
  order_amount: number
  order_currency: string
  status: string
}
