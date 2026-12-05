'use client'

import React, { useState } from 'react'
import { Loader2, Pencil, Trash2 } from 'lucide-react'
import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { getAuthRole } from '@/lib/auth'
import {
  SALE_CANCEL_REASONS,
  isSaleLockedFromDelete,
  deleteEmployeeSaleRecord,
  type SaleDeletionRecord,
} from '@/lib/sales-api'

interface SaleDeleteActionProps {
  sale: SaleDeletionRecord
  onDeleted: () => Promise<void> | void
  onEdit?: (sale: SaleDeletionRecord) => void
  onError?: (message: string) => void
  compact?: boolean
}

export function SaleDiscountBadge({ status, pct }: { status?: string; pct?: number }) {
  if (!status || status === 'NONE' || !pct || pct <= 0) return null
  if (status === 'PENDING') {
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 text-[10px] font-semibold">
        Discount {pct}% (Approval Pending)
      </span>
    )
  }
  if (status === 'REJECTED') {
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300 text-[10px] font-semibold">
        Discount {pct}% Rejected
      </span>
    )
  }
  return (
    <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 text-[10px] font-semibold">
      Discount {pct}% Approved
    </span>
  )
}

/**
 * Edit & Reason-tracked Cancel/Delete action bar for pending employee sales.
 * Soft-cancels pending deals with an audit log by default; disables once verified/paid.
 */
export function SaleDeleteAction({ sale, onDeleted, onEdit, onError }: SaleDeleteActionProps) {
  const [modalOpen, setModalOpen] = useState(false)
  const [reason, setReason] = useState<string>(SALE_CANCEL_REASONS[0])
  const [notes, setNotes] = useState('')
  const [permanent, setPermanent] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const role = getAuthRole()
  const isAdmin = role === 'admin' || role === 'superadmin'
  const isLeadership = isAdmin || role === 'teamlead' || role === 'manager'
  const isLocked = isSaleLockedFromDelete(sale)

  if (!sale?.id) return null
  if (isLocked && (!isLeadership || !onEdit)) {
    return (
      <span
        title="Verified or paid sales cannot be modified or cancelled"
        className="inline-flex items-center justify-center p-1.5 rounded-lg text-gray-300 dark:text-gray-600 cursor-not-allowed"
      >
        <Trash2 className="w-4 h-4" />
      </span>
    )
  }

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting || !sale.id) return
    setSubmitting(true)
    onError?.('')
    try {
      await deleteEmployeeSaleRecord(sale.id, {
        reason,
        notes: notes.trim(),
        permanent: isAdmin && permanent,
      })
      setModalOpen(false)
      setNotes('')
      setPermanent(false)
      await onDeleted()
    } catch (err: any) {
      onError?.(err?.message || 'Failed to cancel sale record')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <div className="inline-flex items-center gap-1">
        {onEdit && (
          <button
            type="button"
            onClick={() => onEdit(sale)}
            title={isLocked ? 'Edit sale / payment details' : 'Edit pending sale'}
            aria-label={`Edit sale for ${sale.studentName || 'student'}`}
            className="inline-flex items-center justify-center p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors"
          >
            <Pencil className="w-4 h-4" />
          </button>
        )}
        {!isLocked ? (
          <button
            type="button"
            onClick={() => { setModalOpen(true); onError?.('') }}
            title="Cancel / Delete pending sale"
            aria-label={`Delete sale for ${sale.studentName || 'student'}`}
            className="inline-flex items-center justify-center p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        ) : (
          <span
            title="Verified or paid sales cannot be cancelled"
            className="inline-flex items-center justify-center p-1.5 rounded-lg text-gray-300 dark:text-gray-600 cursor-not-allowed"
          >
            <Trash2 className="w-4 h-4" />
          </span>
        )}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Cancel Pending Sale" size="md">
        <form onSubmit={handleConfirm} className="p-5 space-y-4">
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300">
            Cancelling removes <strong>{sale.studentName || 'this sale'}</strong> from active queues and records a traceable entry in the CRM Audit Log. You can restore it later if needed.
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">Cancellation Reason *</span>
            <select
              value={reason}
              onChange={e => setReason(e.target.value)}
              className="h-10 w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 text-sm text-gray-900 dark:text-gray-100"
            >
              {SALE_CANCEL_REASONS.map(r => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">Additional Notes (optional)</span>
            <textarea
              rows={2}
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Any context for your Team Leader or Admin..."
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-gray-100"
            />
          </label>

          {isAdmin && (
            <label className="flex items-center gap-2 text-xs text-red-600 dark:text-red-400 cursor-pointer">
              <input
                type="checkbox"
                checked={permanent}
                onChange={e => setPermanent(e.target.checked)}
                className="rounded border-gray-300"
              />
              Permanently erase rows instead of soft-cancelling (Admin only)
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)} disabled={submitting}>
              Keep Sale
            </Button>
            <Button type="submit" disabled={submitting} className="bg-red-600 hover:bg-red-700 text-white">
              {submitting ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : null}
              {permanent && isAdmin ? 'Permanently Delete' : 'Confirm Cancel'}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  )
}
