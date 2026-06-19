export interface User {
  id: string
  name: string
  email: string
  avatar?: string
  role: 'admin' | 'team_lead' | 'sales_member' | 'student'
  joinedAt: Date
}

export interface Student {
  id: string
  name: string
  email: string
  phone: string
  avatar?: string
  place?: string
  collegeName?: string
  program?: string
  coursesEnrolled: Course[] | string[]
  totalPaid: number
  pendingAmount: number
  dueDate?: Date
  status: 'active' | 'inactive' | 'pending'
  joinedAt: Date
  lastActivity: Date
  teamLeaderName?: string
  salespersonName?: string
  teamName?: string
}

export interface Course {
  id: string
  title: string
  description: string
  price: number
  thumbnail?: string
  studentsEnrolled: number
  revenueGenerated: number
  category: string
  duration: string
  instructor: string
  status: 'active' | 'draft' | 'archived'
  createdAt: Date
}

export interface Sale {
  id: string
  student: Student
  course: Course
  amount: number
  date: Date
  status: 'completed' | 'pending' | 'refunded'
  paymentMethod: string
  salesPerson: User
}

export interface Payment {
  id: string
  transactionId: string
  student: Student
  course: Course
  amount: number
  status: 'paid' | 'pending' | 'overdue' | 'failed'
  dueDate: Date
  paidDate?: Date
  paymentMethod?: string
}

export interface TeamLead {
  id: string
  name: string
  email: string
  avatar?: string
  teamSize: number
  revenue: number
  conversionRate: number
  performance: {
    salesThisMonth: number
    targetsAchieved: number
    leadsConverted: number
  }
}

export interface TeamMember {
  id: string
  name: string
  email: string
  avatar?: string
  role: string
  teamLead: string
  performance: {
    revenue: number
    salesCount: number
    conversionRate: number
    leadsAssigned: number
    leadsConverted: number
  }
  joinedAt: Date
}

export interface Lead {
  id: string
  name: string
  email: string
  phone: string
  source: string
  status: 'new' | 'contacted' | 'interested' | 'demo_scheduled' | 'negotiation' | 'converted' | 'lost'
  assignedTo?: TeamMember
  value: number
  course: string
  notes?: string
  createdAt: Date
  lastContact?: Date
}

export interface Notification {
  id: string
  type: 'sales' | 'payment' | 'lead' | 'student' | 'system'
  title: string
  message: string
  isRead: boolean
  createdAt: Date
  link?: string
}

export interface AnalyticsData {
  revenue: {
    total: number
    monthly: number
    growth: number
    chartData: Array<{ month: string; revenue: number; sales: number }>
  }
  students: {
    total: number
    active: number
    growth: number
    chartData: Array<{ month: string; students: number; active: number }>
  }
  sales: {
    total: number
    monthly: number
    growth: number
    chartData: Array<{ month: string; sales: number; revenue: number }>
  }
  payments: {
    pending: number
    overdue: number
    collected: number
    chartData: Array<{ month: string; collected: number; pending: number }>
  }
}