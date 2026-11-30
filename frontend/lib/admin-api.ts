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

// ── Intern Credential Pool ────────────────────────────────────────────────────

export interface InternPoolSummary {
  totalCredentials: number
  available: number
  active: number
  expiringSoon: number
  expired: number
  revoked: number
  maxInternCode?: string
}

export interface InternAssignmentRecord {
  id: string
  assignmentCode: string
  internName: string
  internEmail: string
  internPhone?: string | null
  college: string
  department?: string | null
  assignedAt: string
  expiresAt: string
  status: 'ACTIVE' | 'EXPIRED' | 'REVOKED' | 'COMPLETED'
  reclaimedAt?: string | null
  revokedAt?: string | null
  revocationReason?: string | null
  extensionDays: number
  teamId?: string | null
  teamLeaderId?: string | null
  teamLeader?: { id: string; name: string; email: string } | null
  team?: { id: string; name: string } | null
  createdAt: string
  updatedAt: string
  _count?: {
    leads: number
    enrollments: number
    sales: number
  }
}

export interface InternCredentialSlot {
  id: string
  name: string
  email: string
  internCode: string
  isActive: boolean
  mustChangePassword: boolean
  createdAt: string
  currentAssignment: InternAssignmentRecord | null
  assignmentCount: number
  computedStatus: 'AVAILABLE' | 'ACTIVE' | 'EXPIRING_SOON' | 'EXPIRED' | 'REVOKED'
  daysRemaining?: number | null
  hoursRemaining?: number | null
}

export interface AllocateInternPayload {
  internCode: string
  internName: string
  internEmail: string
  internPhone?: string
  college: string
  department?: string
  teamLeaderId?: string
  notes?: string
}

export interface AllocateInternResult {
  success: boolean
  message: string
  credential: {
    id: string
    internCode: string
    loginEmail: string
    systemEmail?: string
    internEmail?: string
    temporaryPassword: string
    assignmentCode?: string
    internName: string
    college: string
    expiresAt: string
    validityDays: number
    emailDelivery?: { sent: boolean; message?: string; mock?: boolean }
  }
}

export interface BulkInternInputRow {
  internName: string
  internEmail: string
  internPhone?: string
  collegeName?: string
  department?: string
  teamLeaderId?: string
}

export interface BulkInternValidatedRow {
  rowNumber: number
  internName: string
  internEmail: string
  internPhone: string
  collegeName: string
  department: string
  projectedSlot: string | null
  valid: boolean
  errors: string[]
  error: string | null
}

export interface BulkValidateResult {
  success: boolean
  totalAvailable: number
  totalRequested: number
  validCount: number
  errorCount: number
  rows: BulkInternValidatedRow[]
  hasCapacity: boolean
}

export interface BulkAllocatePayload {
  interns: BulkInternInputRow[]
  defaultTeamLeaderId?: string
}

export interface BulkAllocateResult {
  success: boolean
  allocatedCount: number
  credentials: Array<{
    id: string
    assignmentId: string
    internCode: string
    loginEmail: string
    systemEmail: string
    temporaryPassword: string
    internName: string
    internEmail: string
    internMobile: string
    college: string
    allocatedAt: string
    expiresAt: string
    validityDays: number
    emailDelivery?: { sent: boolean; message?: string; mock?: boolean }
  }>
  message: string
}

export function fetchInternPoolSummary(): Promise<{ success: boolean; summary: InternPoolSummary }> {
  return adminApi('/intern-pool/summary')
}

export function fetchInternPoolCredentials(params?: { status?: string; search?: string }): Promise<{ success: boolean; credentials: InternCredentialSlot[] }> {
  const queryParams = new URLSearchParams()
  if (params?.status && params.status !== 'ALL') queryParams.append('status', params.status)
  if (params?.search) queryParams.append('search', params.search)
  const qs = queryParams.toString()
  return adminApi(`/intern-pool${qs ? `?${qs}` : ''}`)
}

export function initializeInternPool(): Promise<{ success: boolean; message: string; created: number; existing: number; total: number }> {
  return adminApi('/intern-pool/initialize', { method: 'POST' })
}

export function createAdditionalInternSlots(count: number): Promise<{
  success: boolean
  createdCount: number
  startCode: string
  endCode: string
  newTotalCapacity: number
  message: string
}> {
  return adminApi('/intern-pool/create-slots', {
    method: 'POST',
    body: JSON.stringify({ count }),
  })
}

export function allocateInternCredential(payload: AllocateInternPayload): Promise<AllocateInternResult> {
  return adminApi('/intern-pool/allocate', { method: 'POST', body: JSON.stringify(payload) })
}

export function bulkValidateInternCredentials(interns: BulkInternInputRow[]): Promise<BulkValidateResult> {
  return adminApi('/intern-pool/bulk-validate', { method: 'POST', body: JSON.stringify({ interns }) })
}

export function bulkAllocateInternCredentials(payload: BulkAllocatePayload): Promise<BulkAllocateResult> {
  return adminApi('/intern-pool/bulk-allocate', { method: 'POST', body: JSON.stringify(payload) })
}

export function reclaimInternCredential(credentialId: string, reason?: string): Promise<{ success: boolean; message: string; internCode: string }> {
  return adminApi(`/intern-pool/${credentialId}/reclaim`, { method: 'POST', body: JSON.stringify({ reason }) })
}

export function revokeInternAssignment(assignmentId: string, reason?: string): Promise<{ success: boolean; message: string; assignmentCode: string }> {
  return adminApi(`/intern-pool/assignments/${assignmentId}/revoke`, { method: 'POST', body: JSON.stringify({ reason }) })
}

export function extendInternAssignment(assignmentId: string, extensionDays: number, reason?: string): Promise<{ success: boolean; message: string; assignmentCode: string; newExpiresAt: string; totalExtensionDays: number }> {
  return adminApi(`/intern-pool/assignments/${assignmentId}/extend`, { method: 'POST', body: JSON.stringify({ extensionDays, reason }) })
}

export function resetInternPassword(credentialId: string): Promise<{ success: boolean; message: string; internCode: string; temporaryPassword: string }> {
  return adminApi(`/intern-pool/${credentialId}/reset-password`, { method: 'POST' })
}

export function bulkRevokeInternAssignments(payload: { assignmentIds?: string[]; internCodes?: string[]; credentialIds?: string[]; reason?: string }): Promise<{ success: boolean; count: number; revokedCodes: string[]; message: string }> {
  return adminApi('/intern-pool/bulk-revoke', { method: 'POST', body: JSON.stringify(payload) })
}

export function bulkReclaimInternCredentials(payload: { credentialIds?: string[]; internCodes?: string[]; reason?: string }): Promise<{ success: boolean; count: number; reclaimedCodes: string[]; message: string }> {
  return adminApi('/intern-pool/bulk-reclaim', { method: 'POST', body: JSON.stringify(payload) })
}

export function fetchInternAssignmentHistory(credentialId: string): Promise<{ success: boolean; internCode: string; assignments: InternAssignmentRecord[] }> {
  return adminApi(`/intern-pool/${credentialId}/history`)
}

export interface ConvertInternToEmployeePayload {
  assignmentId?: string
  credentialId?: string
  employeeData: {
    name: string
    email: string
    mobile?: string
    role?: string
    designation?: string
    department?: string
    specialization?: string
    teamId?: string
    employeeId?: string
    baseSalary?: number
    employmentType?: string
    joiningDate?: string
    password?: string
  }
  transferLeads?: boolean
}

export interface ConvertedEmployeeResponse {
  success: boolean
  employee: {
    id: string
    name: string
    email: string
    mobile: string
    role: string
    employeeId: string
    designation: string
    department: string
    teamId?: string
    joiningDate: string
    temporaryPassword?: string
  }
  releasedSlot: {
    internCode: string
    status: string
  }
  emailDelivery?: {
    sent: boolean
    mock?: boolean
    error?: string
  }
  message: string
}

export function convertInternToEmployee(
  assignmentId: string,
  payload: ConvertInternToEmployeePayload
): Promise<ConvertedEmployeeResponse> {
  return adminApi(`/intern-pool/assignments/${assignmentId}/convert-to-employee`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

