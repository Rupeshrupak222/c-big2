/**
 * Admin API client
 * All requests are authenticated via Supabase JWT (same pattern as hrFoundationApi).
 * This connects the admin dashboard to the real Supabase database.
 */
import { authFetch } from '@/lib/auth'

export async function adminApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const response = await authFetch(`/admin${normalizedPath}`, init)
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(payload.message || `Request failed with HTTP ${response.status}`)
  return payload as T
}

export function adminJson(value: unknown): string {
  return JSON.stringify(value)
}

// ── Typed helpers ─────────────────────────────────────────────────────────────

export interface AdminDashboardData {
  success: boolean
  summary: {
    totalRevenue: number
    paidAmount: number
    pendingAmount: number
    overdueAmount: number
    overdueCount: number
    totalStudents: number
    totalEnrollments: number
    totalSales: number
    totalTeamLeaders: number
    totalEmployees: number
    totalLeads: number
    connectedLeads: number
    convertedLeads?: number
    unassignedLeads?: number
    googleFormsLeads?: number
  }
  recentIncomingLeads?: Array<{
    id: string
    name: string
    mobile: string
    email: string | null
    source: string
    status: string
    collegeName?: string | null
    referralCode?: string | null
    createdAt: string
    courseInterested?: { id: string; name: string } | null
    assignedTo?: { id: string; name: string } | null
    team?: { id: string; name: string } | null
    leadGen?: { name: string; code: string; teamLeader?: string } | null
  }>
  teamWiseRevenue: Array<{
    teamId: string
    teamName: string
    teamLeader: string | null
    revenue: number
    pendingAmount: number
    totalSales: number
    totalEnrollments: number
  }>
  courseWiseSales: Array<{
    courseId: string
    courseName: string
    category: string
    revenue: number
    totalSales: number
  }>
  recentTransactions: RecentTransaction[]
  topPerformingSalesMembers: TopSalesMember[]
  topPerformingTeam: {
    teamId: string
    teamName: string
    teamLeader: string | null
    revenue: number
  } | null
}

export interface RecentTransaction {
  id: string
  enrollmentId: string
  studentId: string
  studentName: string | null
  courseId: string
  courseName: string | null
  salespersonId: string
  salespersonName: string | null
  teamId: string | null
  teamName: string | null
  amountPaid: number
  paymentMode: string
  paymentStatus: string
  razorpayOrderId: string | null
  razorpayPaymentId: string | null
  dueAmount: number
  dueDate: string | null
  paidAt: string | null
  createdAt: string
}

export interface TopSalesMember {
  salespersonId: string
  name: string
  teamId: string | null
  teamName: string | null
  revenue: number
  salesCount: number
}

export interface AdminLead {
  id: string
  name: string
  email: string | null
  mobile: string
  source: string
  status: string
  assignedTo: { id: string; name: string } | null
  team: { id: string; teamLeader?: { id: string; name: string } | null } | null
  courseInterested: { name: string } | null
  createdAt: string
}

export function fetchAdminDashboard(month?: string): Promise<AdminDashboardData> {
  const query = month ? `?month=${month}` : ''
  return adminApi<AdminDashboardData>(`/dashboard${query}`)
}

export function fetchAdminLeads(): Promise<{ success: boolean; leads: AdminLead[] }> {
  return adminApi('/leads')
}

export function fetchAdminPayments(): Promise<{ success: boolean; payments: RecentTransaction[] }> {
  return adminApi('/payments')
}
