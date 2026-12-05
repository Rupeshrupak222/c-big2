import { authFetch } from '@/lib/auth'
import { toApiError } from '@/lib/api-error'

export type SaleWorkflowStatus = 'PENDING' | 'PARTIAL' | 'COMPLETED' | 'VERIFIED'

export interface SaleDeletionRecord {
  id?: string
  enrollmentId?: string
  courseId?: string
  studentCode?: string | null
  studentName?: string
  studentMobile?: string
  studentEmail?: string
  courseName?: string
  program?: string
  duration?: number | null
  courseStartDate?: string | null
  courseMode?: string | null
  salespersonId?: string
  salespersonName?: string
  totalCourseFee?: number
  discount?: number
  discountPct?: number
  discountApprovalStatus?: string
  paymentMode?: string
  dueDate?: string | null
  amount?: number
  saleStatus?: string
  paymentStatus?: string
  paidAmount?: number | string | null
  enrollmentDate?: string | null
  createdAt?: string | null
}

export interface SalesRecordItem extends SaleDeletionRecord {
  id: string
  enrollmentId: string
  salespersonId?: string
  salespersonName?: string
  teamId?: string | null
  teamName?: string | null
  pendingAmount?: number
  createdAt?: string
}

export interface CancelledSaleItem {
  id: string
  enrollmentId: string
  studentName: string
  studentMobile?: string
  courseName: string
  totalCourseFee: number
  discount: number
  amount: number
  salespersonName?: string
  cancelledAt: string
  cancelledByName?: string
  cancellationReason: string
  cancellationNotes?: string
}

export interface DiscountApprovalItem {
  enrollmentId: string
  saleId: string
  studentName: string
  studentMobile?: string
  courseName: string
  salespersonId?: string
  salespersonName: string
  teamName?: string | null
  totalCourseFee: number
  discount: number
  netAmount: number
  discountPct: number
  discountApprovalStatus: 'PENDING' | 'APPROVED' | 'REJECTED'
  discountReviewNote?: string | null
  discountReviewedByName?: string | null
  discountReviewedAt?: string | null
  updatedAt: string
}

export interface CrmAuditLogEntry {
  id: string
  action: string
  entityType: string
  entityId: string
  actorId?: string | null
  actorName?: string | null
  actorRole?: string | null
  reason?: string | null
  metadata?: Record<string, any> | null
  createdAt: string
}

export const SALE_CANCEL_REASONS = [
  'Duplicate Entry',
  'Wrong Course Selected',
  'Student Dropped Out',
  'Fee / Discount Correction',
  'Other',
] as const

async function requestJson(path: string, init: RequestInit = {}) {
  const res = await authFetch(path, init)
  const json = await res.json().catch(() => ({}))
  if (!res.ok || !json.success) {
    throw toApiError(json, res.status, 'Request could not be completed.')
  }
  return json
}

export function getSaleWorkflowStatus(sale: {
  saleStatus?: string | null
  paymentStatus?: string | null
  paidAmount?: number | string | null
}): SaleWorkflowStatus {
  const saleSt = String(sale.saleStatus || '').toUpperCase()
  const paySt = String(sale.paymentStatus || '').toUpperCase()
  const paid = Number(sale.paidAmount ?? 0)
  if (saleSt === 'SUCCESS' && paySt !== 'PENDING' && paySt !== 'PARTIAL') return 'VERIFIED'
  if (paySt === 'PAID') return 'COMPLETED'
  if (paySt === 'PARTIAL' || paid > 0) return 'PARTIAL'
  return 'PENDING'
}

export function getSaleWorkflowLabel(status: SaleWorkflowStatus): string {
  switch (status) {
    case 'VERIFIED':
      return 'Verified'
    case 'COMPLETED':
      return 'Completed'
    case 'PARTIAL':
      return 'Partially Completed'
    default:
      return 'Pending Payment'
  }
}

/**
 * Returns true once payment has been verified/collected so non-admin employees cannot edit or cancel it.
 */
export function isSaleLockedFromDelete(sale: SaleDeletionRecord): boolean {
  return (
    sale.saleStatus === 'SUCCESS' ||
    sale.paymentStatus === 'PAID' ||
    Number(sale.paidAmount ?? 0) > 0
  )
}

/**
 * Soft-cancels a pending sale with reason & audit trail (default) or permanently deletes (Admin only).
 */
export async function deleteEmployeeSaleRecord(
  recordId: string,
  options: { reason?: string; notes?: string; permanent?: boolean } = {}
): Promise<any> {
  const query = options.permanent ? '?mode=hard' : ''
  return requestJson(`/sales/records/${encodeURIComponent(recordId)}${query}`, {
    method: 'DELETE',
    body: JSON.stringify({
      reason: options.reason || 'Cancelled by user',
      notes: options.notes || '',
      permanent: Boolean(options.permanent),
    }),
  })
}

export async function editEmployeeSaleRecord(
  recordId: string,
  payload: {
    name: string
    phone: string
    email?: string
    courseId: string
    courseName?: string
    program?: string
    duration?: number
    batch?: string
    courseMode?: string
    salespersonId?: string
    amount: number
    discount: number
    paymentMode: string
    dueDate?: string
    enrollmentDate?: string
    paymentStatus?: SaleWorkflowStatus
    paidAmount?: number
    editReason?: string
  }
): Promise<any> {
  return requestJson(`/sales/records/${encodeURIComponent(recordId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export async function restoreCancelledSaleRecord(recordId: string): Promise<any> {
  return requestJson(`/sales/records/${encodeURIComponent(recordId)}/restore`, {
    method: 'POST',
  })
}

export async function fetchSalesRecords(params: { month?: string; limit?: number } = {}): Promise<SalesRecordItem[]> {
  const qs = new URLSearchParams()
  if (params.month) qs.set('month', params.month)
  if (params.limit) qs.set('limit', String(params.limit))
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  const json = await requestJson(`/sales/records${suffix}`)
  return Array.isArray(json.salesRecords) ? json.salesRecords : []
}

export async function fetchCancelledSales(): Promise<CancelledSaleItem[]> {
  const json = await requestJson('/sales/cancelled')
  return Array.isArray(json.cancelledSales) ? json.cancelledSales : []
}

export async function fetchDiscountApprovals(): Promise<{ thresholdPct: number; approvals: DiscountApprovalItem[] }> {
  const json = await requestJson('/sales/discount-approvals')
  return {
    thresholdPct: Number(json.thresholdPct ?? 15),
    approvals: Array.isArray(json.approvals) ? json.approvals : [],
  }
}

export async function decideSaleDiscount(
  recordId: string,
  decision: 'APPROVED' | 'REJECTED',
  note?: string
): Promise<any> {
  return requestJson(`/sales/records/${encodeURIComponent(recordId)}/discount-decision`, {
    method: 'POST',
    body: JSON.stringify({ decision, note: note || '' }),
  })
}

export async function fetchCrmAuditLogs(params: { action?: string; search?: string; limit?: number } = {}): Promise<CrmAuditLogEntry[]> {
  const qs = new URLSearchParams()
  if (params.action && params.action !== 'ALL') qs.set('action', params.action)
  if (params.search) qs.set('search', params.search)
  if (params.limit) qs.set('limit', String(params.limit))
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  const json = await requestJson(`/crm/audit-logs${suffix}`)
  return Array.isArray(json.logs) ? json.logs : []
}
