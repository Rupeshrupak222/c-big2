export type StudentStatus = 'active' | 'inactive' | 'pending'

export interface Student {
  id: string
  name: string
  email: string
  phone: string
  avatar?: string
  coursesEnrolled: string[]  // Course ids
  totalPaid: number
  pendingAmount: number
  dueDate?: Date
  status: StudentStatus
  joinedAt: Date
  lastActivity: Date
}
