/**
 * Salary / Payroll API client
 * All requests go through the Next.js proxy → backend /api/salary/*
 */
import { authFetch } from '@/lib/auth'

// ── helpers ───────────────────────────────────────────────────────────────────

async function req<T = any>(
  path: string,
  init: RequestInit = {}
): Promise<{ data: T }> {
  const res = await authFetch(`/salary${path.startsWith('/') ? path : `/${path}`}`, init)
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err: any = new Error(data?.message ?? `Request failed ${res.status}`)
    err.response = { data }
    throw err
  }
  return { data }
}

function json(body: unknown): RequestInit {
  return {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }
}

// ── Employee CRUD ─────────────────────────────────────────────────────────────

export function getEmployees() {
  return req('/employees')
}

export function createEmployee(payload: Record<string, unknown>) {
  return req('/employees', json(payload))
}

export function updateEmployee(id: string, payload: Record<string, unknown>) {
  return req(`/employees/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
}

export function deleteEmployee(id: string) {
  return req(`/employees/${id}`, { method: 'DELETE' })
}

// ── Attendance ────────────────────────────────────────────────────────────────

export interface AttendanceParams {
  month?: string
  year?: string
  date?: string
}

export function getAttendance(params: AttendanceParams = {}) {
  const qs = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== '') as [string, string][]
  ).toString()
  return req(`/attendance${qs ? `?${qs}` : ''}`)
}

export interface MarkAttendancePayload {
  employeeId: string
  date: string
  status: string
  checkIn?: string
  checkOut?: string
  notes?: string
}

export function markAttendance(payload: MarkAttendancePayload) {
  return req('/attendance/mark', json(payload))
}

export interface BulkMarkRecord {
  employeeId: string
  date: string
  status: string
}

export function bulkMarkAttendance(records: BulkMarkRecord[]) {
  return req('/attendance/bulk-mark', json({ records }))
}

export function deleteAttendance(id: string) {
  return req(`/attendance/${id}`, { method: 'DELETE' })
}

// ── Salary calculation ────────────────────────────────────────────────────────

export interface SalaryParams {
  month?: string
  year?: string
}

export function calculateSalary(params: SalaryParams = {}) {
  const qs = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== undefined) as [string, string][]
  ).toString()
  return req(`/calculate${qs ? `?${qs}` : ''}`)
}

// ── Import / Export ───────────────────────────────────────────────────────────

export async function downloadTemplate() {
  const res = await authFetch('/salary/attendance/template')
  if (!res.ok) {
    const err: any = new Error('Failed to download template')
    err.response = { data: {} }
    throw err
  }
  const data = await res.arrayBuffer()
  return { data }
}

export async function importAttendance(file: File, month: string, year: string) {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('month', month)
  formData.append('year', year)

  const res = await authFetch('/salary/attendance/import', {
    method: 'POST',
    body: formData,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err: any = new Error(data?.message ?? 'Import failed')
    err.response = { data }
    throw err
  }
  return { data }
}

// ── Payslip ───────────────────────────────────────────────────────────────────

export interface SendPayslipPayload {
  employeeId: string
  month: number
  year: number
  email: string
  salaryData: unknown
  pdfBase64?: string
  filename?: string
}

export function sendPayslip(payload: SendPayslipPayload) {
  return req('/send-payslip', json(payload))
}
