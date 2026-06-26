// Team lead static data — placeholder defaults.
// Real data is loaded dynamically from the API at runtime.

export const TL_PROFILE = {
  name: 'Team Leader',
  email: '',
  avatar: '',
  target: 500000,
}

export const TL_ANALYTICS = {
  revenue: {
    total: 0,
    monthly: 0,
    growth: 0,
    chartData: [] as { m: string; v: number }[],
  },
  students: {
    total: 0,
    active: 0,
    growth: 0,
    chartData: [] as { m: string; v: number }[],
  },
  sales: {
    total: 0,
    monthly: 0,
    daily: 0,
    weekly: 0,
    growth: 0,
    chartData: [] as { m: string; v: number }[],
  },
  payments: {
    collected: 0,
    pending: 0,
    growth: 0,
    chartData: [] as { m: string; v: number }[],
  },
}

export const TL_SALES: {
  id: string
  member: string
  student: string
  course: string
  amount: number
  date: Date
  status: string
}[] = []

export const TL_PAYMENTS: {
  id: string
  student: string
  course: string
  amount: number
  status: string
  date: Date | string
  member?: string
}[] = []

export const TL_MEMBERS: {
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
}[] = []
