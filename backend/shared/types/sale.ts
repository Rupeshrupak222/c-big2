export type SaleStatus = 'completed' | 'pending' | 'refunded'

export interface Sale {
  id: string
  studentId: string
  courseId: string
  amount: number
  date: Date
  status: SaleStatus
  paymentMethod: string
  salesPersonId: string
}

export interface SalesSummary {
  total: number
  monthly: number
  growth: number
  chartData: Array<{ month: string; sales: number; revenue: number }>
}
