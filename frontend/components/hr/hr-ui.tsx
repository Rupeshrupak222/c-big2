'use client'

import React from 'react'
import { AlertCircle, Inbox, Loader2, Plus, RefreshCw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { AdyapanLoader } from '@/components/ui/adyapan-loader'

export function HRPageHeader({
  title,
  description,
  actionLabel,
  onAction,
  onRefresh,
}: {
  title: string
  description: string
  actionLabel?: string
  onAction?: () => void
  onRefresh?: () => void | Promise<void>
}) {
  const [refreshing, setRefreshing] = React.useState(false)

  async function handleRefresh() {
    if (!onRefresh || refreshing) return
    setRefreshing(true)
    try {
      await onRefresh()
    } finally {
      setRefreshing(false)
    }
  }

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">{title}</h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{description}</p>
      </div>
      <div className="flex gap-2">
        {onRefresh && (
          <Button variant="outline" size="sm" onClick={handleRefresh} disabled={refreshing} className="flex-1 sm:flex-none">
            <RefreshCw className={cn('mr-2 h-4 w-4', refreshing && 'animate-spin')} />
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </Button>
        )}
        {actionLabel && onAction && (
          <Button size="sm" onClick={onAction} className="flex-1 bg-orange-500 text-white hover:bg-orange-600 sm:flex-none">
            <Plus className="mr-2 h-4 w-4" />
            {actionLabel}
          </Button>
        )}
      </div>
    </div>
  )
}

export function HRDataState({
  loading,
  error,
  empty,
  emptyLabel = 'No live records found.',
  onRetry,
  children,
}: {
  loading: boolean
  error: string
  empty: boolean
  emptyLabel?: string
  onRetry?: () => void
  children: React.ReactNode
}) {
  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
        <AdyapanLoader message="Loading data" size="md" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-900 dark:bg-red-950/30">
        <AlertCircle className="mb-3 h-7 w-7 text-red-500" />
        <p className="max-w-lg text-sm font-medium text-red-700 dark:text-red-300">{error}</p>
        {onRetry && <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>Try again</Button>}
      </div>
    )
  }

  if (empty) {
    return (
      <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-gray-300 bg-white p-6 text-center dark:border-gray-700 dark:bg-gray-900">
        <Inbox className="mb-3 h-8 w-8 text-gray-300 dark:text-gray-600" />
        <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{emptyLabel}</p>
      </div>
    )
  }

  return <>{children}</>
}

export function HRTable({ children }: { children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px]">{children}</table>
      </div>
    </div>
  )
}

export function HRTh({ children }: { children: React.ReactNode }) {
  return <th className="bg-gray-50 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500 dark:bg-gray-800/70 dark:text-gray-400">{children}</th>
}

export function HRTd({ children, className }: { children: React.ReactNode; className?: string }) {
  return <td className={cn('px-4 py-3 text-sm text-gray-600 dark:text-gray-300', className)}>{children}</td>
}

export function HRField({
  label,
  error,
  required,
  hint,
  field,
  children,
  className,
}: {
  label: string
  error?: string
  required?: boolean
  hint?: string
  field?: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <label data-field={field} className={cn('block space-y-1.5', className)}>
      <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </span>
      {children}
      {error ? (
        <span role="alert" className="mt-1 flex items-start gap-1 text-xs font-medium text-red-600 dark:text-red-400">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
          <span>{error}</span>
        </span>
      ) : hint ? (
        <span className="block text-[11px] text-gray-400 dark:text-gray-500">{hint}</span>
      ) : null}
    </label>
  )
}

export const hrInputClass =
  'h-10 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-900 outline-none transition focus:border-orange-400 focus:ring-2 focus:ring-orange-100 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 dark:focus:ring-orange-950'

export const hrInputErrorClass =
  'border-red-400 bg-red-50/30 focus:border-red-500 focus:ring-2 focus:ring-red-100 dark:border-red-500/70 dark:bg-red-950/20 dark:focus:ring-red-950'

export const hrTextareaClass =
  'min-h-24 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 outline-none transition focus:border-orange-400 focus:ring-2 focus:ring-orange-100 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 dark:focus:ring-orange-950'

export function HRStatus({ value }: { value: string }) {
  const normalized = value.toUpperCase().replace(/ /g, '_')
  const tone =
    ['ACTIVE', 'PRESENT', 'APPROVED', 'PAID', 'OPEN', 'HIRED', 'PUBLISHED', 'ISSUED', 'ADMIN', 'SUPER_ADMIN'].includes(normalized)
      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
      : ['REJECTED', 'FAILED', 'ABSENT', 'EXPIRED', 'CLOSED', 'REVOKED', 'INACTIVE'].includes(normalized)
        ? 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300'
        : ['PENDING', 'PROCESSING', 'LATE', 'PAUSED', 'SCREENING', 'INTERVIEW', 'PENDING_REVIEW', 'NOT_ISSUED'].includes(normalized)
          ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
          : ['HR', 'TEAM_LEADER', 'TEAM_LEAD', 'TECH_LEAD'].includes(normalized)
            ? 'bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300'
            : ['TECH', 'TECH_MEMBER'].includes(normalized)
              ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
              : ['SALES_MEMBER'].includes(normalized)
                ? 'bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300'
                : 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'

  return <span className={cn('inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold', tone)}>{value}</span>
}

export function formatDate(value?: string | null) {
  if (!value) return '-'
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(value))
}

export function formatTime(value?: string | null) {
  if (!value) return '-'
  return new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit' }).format(new Date(value))
}

export function formatCurrency(value: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value)
}

export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).map(part => part[0]).join('').slice(0, 2).toUpperCase()
}
