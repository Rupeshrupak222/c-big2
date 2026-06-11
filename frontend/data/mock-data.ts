import {
  AnalyticsData,
  Course,
  Lead,
  Notification,
  Payment,
  Student,
  TeamLead,
  TeamMember,
  User,
} from '@/types'

export const mockUsers: User[] = []

export const mockStudents: Student[] = []

export const mockCourses: Course[] = []

export const mockTeamLeads: TeamLead[] = []

export const mockTeamMembers: TeamMember[] = []

export const mockLeads: Lead[] = []

export const mockPayments: Payment[] = []

export const mockNotifications: Notification[] = []

const zeroMonthlyChart = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
]

export const mockAnalyticsData: AnalyticsData = {
  revenue: {
    total: 0,
    monthly: 0,
    growth: 0,
    chartData: zeroMonthlyChart.map(month => ({ month, revenue: 0, sales: 0 })),
  },
  students: {
    total: 0,
    active: 0,
    growth: 0,
    chartData: zeroMonthlyChart.map(month => ({ month, students: 0, active: 0 })),
  },
  sales: {
    total: 0,
    monthly: 0,
    growth: 0,
    chartData: zeroMonthlyChart.map(month => ({ month, sales: 0, revenue: 0 })),
  },
  payments: {
    pending: 0,
    overdue: 0,
    collected: 0,
    chartData: zeroMonthlyChart.map(month => ({ month, collected: 0, pending: 0 })),
  },
}
