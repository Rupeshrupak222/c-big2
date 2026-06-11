export const TL_PROFILE = {
  id: '',
  name: 'Team Lead',
  email: '',
  avatar: '',
  teamSize: 0,
  target: 0,
}

export const TL_MEMBERS: Array<{
  id: string
  name: string
  email: string
  phone: string
  avatar: string
  role: string
  status: 'active' | 'inactive'
  joinedAt: Date
  targetSales: number
  performance: {
    revenue: number
    salesCount: number
    conversionRate: number
    leadsAssigned: number
    leadsConverted: number
    studentsAdded: number
  }
}> = []

export const TL_STUDENTS: Array<{
  id: string
  name: string
  course: string
  assignedMember: string
  paymentStatus: 'paid' | 'pending' | 'partial'
  enrolledAt: Date
  amount: number
}> = []

export const TL_SALES: Array<{
  id: string
  member: string
  course: string
  amount: number
  date: Date
  student: string
}> = []

export const TL_PAYMENTS: Array<{
  id: string
  student: string
  course: string
  amount: number
  status: 'paid' | 'pending' | 'partial'
  date: Date
  member: string
}> = []

const zeroChart = [
  { m: 'Jul', v: 0 },
  { m: 'Aug', v: 0 },
  { m: 'Sep', v: 0 },
  { m: 'Oct', v: 0 },
  { m: 'Nov', v: 0 },
  { m: 'Dec', v: 0 },
]

export const TL_ANALYTICS = {
  revenue: { total: 0, monthly: 0, growth: 0, chartData: zeroChart },
  students: { total: 0, monthly: 0, growth: 0, chartData: zeroChart },
  sales: { total: 0, monthly: 0, growth: 0, daily: 0, weekly: 0, chartData: zeroChart },
  payments: { pending: 0, pendingCount: 0, collected: 0, growth: 0, chartData: zeroChart },
}
