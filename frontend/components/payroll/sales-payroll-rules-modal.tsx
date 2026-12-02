'use client'

import React, { useEffect, useRef, useState } from 'react'
import { AlertCircle, CheckCircle2, Loader2, Plus, Settings2, Trash2 } from 'lucide-react'
import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { HRField, hrInputClass, hrInputErrorClass } from '@/components/hr/hr-ui'
import { toast } from '@/components/ui/toast'
import { hrApi, jsonBody } from '@/lib/hr-api'
import { extractFieldErrors, sanitizeErrorMessage } from '@/lib/api-error'
import { focusFirstInvalidField, hasFieldErrors, validateRequired } from '@/lib/validation'
import { formatCurrency } from '@/lib/utils'

export type CommissionSlabInput = {
  id?: string
  tierLabel: string
  minValue: string
  maxValue: string
  commissionPct: string
  flatBonus: string
}

export type SalesPayrollRule = {
  id: string
  name: string
  appliesToRole: string
  revenueBasis: string
  slabBasis: string
  slabEvaluationMode: string
  baseSalaryMode: string
  minTargetPctForFullBase: number
  belowTargetBaseFactorPct: number
  excludeRefunded: boolean
  excludeMiddleDrop: boolean
  internTdsAmount: number | null
  isActive: boolean
  slabs: Array<{
    id: string
    tierLabel: string
    minValue: number
    maxValue: number | null
    commissionPct: number
    flatBonus: number
  }>
}

type RuleFormState = {
  id: string
  name: string
  appliesToRole: string
  revenueBasis: string
  slabBasis: string
  slabEvaluationMode: string
  baseSalaryMode: string
  minTargetPctForFullBase: string
  belowTargetBaseFactorPct: string
  internTdsAmount: string
  excludeRefunded: boolean
  excludeMiddleDrop: boolean
  isActive: boolean
  slabs: CommissionSlabInput[]
}

const createEmptySlab = (): CommissionSlabInput => ({
  tierLabel: '',
  minValue: '',
  maxValue: '',
  commissionPct: '',
  flatBonus: '',
})

const createEmptyForm = (): RuleFormState => ({
  id: '',
  name: '',
  appliesToRole: 'SALES_MEMBER',
  revenueBasis: 'PAID_COLLECTION',
  slabBasis: 'TARGET_PERCENT',
  slabEvaluationMode: 'HIGHEST_TIER',
  baseSalaryMode: 'FIXED_WITH_ATTENDANCE',
  minTargetPctForFullBase: '',
  belowTargetBaseFactorPct: '',
  internTdsAmount: '',
  excludeRefunded: true,
  excludeMiddleDrop: true,
  isActive: true,
  slabs: [createEmptySlab()],
})

export function SalesPayrollRulesModal({
  open,
  onClose,
  onUpdated,
}: {
  open: boolean
  onClose: () => void
  onUpdated?: () => void
}) {
  const [rules, setRules] = useState<SalesPayrollRule[]>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const formRef = useRef<HTMLFormElement | null>(null)
  const [form, setForm] = useState<RuleFormState>(createEmptyForm)

  async function loadRules() {
    setLoading(true)
    setError('')
    try {
      const res = await hrApi<{ success: boolean; rules: SalesPayrollRule[] }>('/payroll-rules')
      setRules(res.rules || [])
    } catch (err) {
      const msg = sanitizeErrorMessage(err, 'Unable to load payroll rules.')
      setError(msg)
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!open) return
    setNotice('')
    setFieldErrors({})
    void loadRules()
  }, [open])

  function startEdit(rule: SalesPayrollRule) {
    setError('')
    setNotice('')
    setFieldErrors({})
    setForm({
      id: rule.id,
      name: rule.name,
      appliesToRole: rule.appliesToRole,
      revenueBasis: rule.revenueBasis,
      slabBasis: rule.slabBasis,
      slabEvaluationMode: rule.slabEvaluationMode,
      baseSalaryMode: rule.baseSalaryMode,
      minTargetPctForFullBase: String(rule.minTargetPctForFullBase ?? 0),
      belowTargetBaseFactorPct: String(rule.belowTargetBaseFactorPct ?? 100),
      internTdsAmount: rule.internTdsAmount !== null && rule.internTdsAmount !== undefined ? String(rule.internTdsAmount) : '',
      excludeRefunded: rule.excludeRefunded,
      excludeMiddleDrop: rule.excludeMiddleDrop,
      isActive: rule.isActive,
      slabs: rule.slabs.length > 0
        ? rule.slabs.map(s => ({
            id: s.id,
            tierLabel: s.tierLabel,
            minValue: String(s.minValue),
            maxValue: s.maxValue !== null && s.maxValue !== undefined ? String(s.maxValue) : '',
            commissionPct: String(s.commissionPct),
            flatBonus: String(s.flatBonus),
          }))
        : [createEmptySlab()],
    })
  }

  function updateSlab(index: number, patch: Partial<CommissionSlabInput>) {
    setForm(prev => ({
      ...prev,
      slabs: prev.slabs.map((row, idx) => (idx === index ? { ...row, ...patch } : row)),
    }))
  }

  function addSlabRow() {
    setForm(prev => ({ ...prev, slabs: [...prev.slabs, createEmptySlab()] }))
  }

  function removeSlabRow(index: number) {
    setForm(prev => ({
      ...prev,
      slabs: prev.slabs.length <= 1 ? prev.slabs : prev.slabs.filter((_, idx) => idx !== index),
    }))
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setNotice('')

    const errors: Record<string, string> = {}
    const nameErr = validateRequired(form.name, 'Rule name')
    if (nameErr) errors.name = nameErr

    const parsedSlabs = form.slabs.map((s, idx) => ({
      id: s.id,
      tierLabel: s.tierLabel.trim() || `Tier ${idx + 1}`,
      minValue: s.minValue === '' ? 0 : Number(s.minValue),
      maxValue: s.maxValue === '' ? null : Number(s.maxValue),
      commissionPct: s.commissionPct === '' ? 0 : Number(s.commissionPct),
      flatBonus: s.flatBonus === '' ? 0 : Number(s.flatBonus),
    }))

    if (parsedSlabs.some(s => !Number.isFinite(s.minValue) || !Number.isFinite(s.commissionPct) || !Number.isFinite(s.flatBonus))) {
      errors.slabs = 'Please enter valid numeric values in every commission slab.'
    }

    setFieldErrors(errors)
    if (hasFieldErrors(errors)) {
      const firstMsg = Object.values(errors)[0] || 'Please fix the highlighted fields.'
      setError(firstMsg)
      toast.warning(firstMsg)
      focusFirstInvalidField(errors, formRef.current)
      return
    }

    setSaving(true)
    try {
      await hrApi('/payroll-rules', {
        method: 'POST',
        body: jsonBody({
          id: form.id || undefined,
          name: form.name.trim(),
          appliesToRole: form.appliesToRole,
          revenueBasis: form.revenueBasis,
          slabBasis: form.slabBasis,
          slabEvaluationMode: form.slabEvaluationMode,
          baseSalaryMode: form.baseSalaryMode,
          minTargetPctForFullBase: form.minTargetPctForFullBase === '' ? 0 : Number(form.minTargetPctForFullBase),
          belowTargetBaseFactorPct: form.belowTargetBaseFactorPct === '' ? 100 : Number(form.belowTargetBaseFactorPct),
          internTdsAmount: form.internTdsAmount === '' ? null : Number(form.internTdsAmount),
          excludeRefunded: form.excludeRefunded,
          excludeMiddleDrop: form.excludeMiddleDrop,
          isActive: form.isActive,
          slabs: parsedSlabs,
        }),
      })
      const okMsg = 'Sales payroll rule saved to database.'
      setNotice(okMsg)
      toast.success(okMsg)
      setForm(createEmptyForm())
      setFieldErrors({})
      await loadRules()
      onUpdated?.()
    } catch (err) {
      const apiFields = extractFieldErrors(err)
      if (Object.keys(apiFields).length > 0) {
        setFieldErrors(apiFields)
        focusFirstInvalidField(apiFields, formRef.current)
      }
      const msg = sanitizeErrorMessage(err, 'Unable to save payroll rule.')
      setError(msg)
      toast.error(msg)
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id)
    setError('')
    setNotice('')
    try {
      await hrApi(`/payroll-rules/${id}`, { method: 'DELETE' })
      if (form.id === id) setForm(createEmptyForm())
      setNotice('Rule deleted.')
      toast.success('Payroll rule deleted.')
      await loadRules()
      onUpdated?.()
    } catch (err) {
      const msg = sanitizeErrorMessage(err, 'Unable to delete rule.')
      setError(msg)
      toast.error(msg)
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Sales Payroll Rules & Commission Slabs" size="xl">
      <div className="max-h-[78vh] overflow-y-auto px-5 py-4 sm:px-6 space-y-6">
        {/* Existing Rules List */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Settings2 className="h-4 w-4 text-orange-500" />
              Configured Rules ({rules.length})
            </h3>
            <Button type="button" variant="outline" size="sm" onClick={() => setForm(createEmptyForm())}>
              <Plus className="mr-1.5 h-3.5 w-3.5" /> New Rule
            </Button>
          </div>

          {loading ? (
            <div className="flex items-center gap-2 py-4 text-sm text-gray-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading rules...
            </div>
          ) : rules.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-300 dark:border-gray-700 p-4 text-xs text-gray-500">
              No database commission rules configured yet. Until a rule is saved below, sales commission and milestone bonus evaluate to ₹0 (no hardcoded defaults).
            </div>
          ) : (
            <div className="space-y-2">
              {rules.map(rule => (
                <div key={rule.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 dark:border-gray-800 p-3 bg-gray-50/70 dark:bg-gray-800/40">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm text-gray-900 dark:text-white">{rule.name}</span>
                      <Badge className={`text-[10px] border-0 ${rule.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-200 text-gray-600'}`}>
                        {rule.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                      <Badge variant="outline" className="text-[10px]">{rule.appliesToRole}</Badge>
                    </div>
                    <p className="text-xs text-gray-500">
                      Basis: {rule.revenueBasis} • Slabs: {rule.slabBasis} ({rule.slabEvaluationMode}) • Base: {rule.baseSalaryMode} • {rule.slabs.length} tier(s)
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {rule.slabs.map(s => (
                        <span key={s.id} className="inline-flex items-center rounded-md bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 px-2 py-0.5 text-[11px] text-gray-700 dark:text-gray-300">
                          {s.tierLabel}: {rule.slabBasis === 'TARGET_PERCENT' ? `${s.minValue}%–${s.maxValue ?? '∞'}%` : `${formatCurrency(s.minValue)}–${s.maxValue ? formatCurrency(s.maxValue) : '∞'}`} → {s.commissionPct}%{s.flatBonus > 0 ? ` + ${formatCurrency(s.flatBonus)}` : ''}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => startEdit(rule)}>Edit</Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={deletingId === rule.id}
                      className="text-red-600 hover:bg-red-50"
                      onClick={() => handleDelete(rule.id)}
                    >
                      {deletingId === rule.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Rule Form */}
        <form ref={formRef} onSubmit={handleSave} noValidate className="space-y-4 rounded-xl border border-gray-200 dark:border-gray-800 p-4 bg-white dark:bg-gray-900">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white">
            {form.id ? 'Edit Payroll Rule' : 'Create Payroll Rule'}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <HRField label="Rule Name" required field="name" error={fieldErrors.name}>
              <input
                data-field="name"
                aria-invalid={Boolean(fieldErrors.name)}
                value={form.name}
                onChange={e => {
                  setForm(c => ({ ...c, name: e.target.value }))
                  if (fieldErrors.name) setFieldErrors(prev => { const next = { ...prev }; delete next.name; return next })
                }}
                placeholder="e.g. Monthly Sales Commission"
                className={`${hrInputClass} ${fieldErrors.name ? hrInputErrorClass : ''}`}
              />
            </HRField>
            <HRField label="Applies To Role">
              <select value={form.appliesToRole} onChange={e => setForm(c => ({ ...c, appliesToRole: e.target.value }))} className={hrInputClass}>
                <option value="SALES_MEMBER">Sales Employee</option>
                <option value="TEAM_LEADER">Team Leader</option>
                <option value="LEAD_GEN_TEAM_LEADER">Lead Gen TL</option>
                <option value="ALL">All Sales Roles</option>
              </select>
            </HRField>
            <HRField label="Revenue Basis">
              <select value={form.revenueBasis} onChange={e => setForm(c => ({ ...c, revenueBasis: e.target.value }))} className={hrInputClass}>
                <option value="PAID_COLLECTION">Verified Paid Collections</option>
                <option value="BOOKED_SALE_VALUE">Verified Booked Sale Value</option>
              </select>
            </HRField>
            <HRField label="Slab Threshold Basis">
              <select value={form.slabBasis} onChange={e => setForm(c => ({ ...c, slabBasis: e.target.value }))} className={hrInputClass}>
                <option value="TARGET_PERCENT">Target Achievement %</option>
                <option value="REVENUE_AMOUNT">Revenue Amount (₹)</option>
              </select>
            </HRField>
            <HRField label="Slab Evaluation Mode">
              <select value={form.slabEvaluationMode} onChange={e => setForm(c => ({ ...c, slabEvaluationMode: e.target.value }))} className={hrInputClass}>
                <option value="HIGHEST_TIER">Highest Reached Tier</option>
                <option value="PROGRESSIVE">Progressive Bracket Sum</option>
              </select>
            </HRField>
            <HRField label="Base Salary Mode">
              <select value={form.baseSalaryMode} onChange={e => setForm(c => ({ ...c, baseSalaryMode: e.target.value }))} className={hrInputClass}>
                <option value="FIXED_WITH_ATTENDANCE">Fixed Base + Attendance LOP</option>
                <option value="TARGET_GATED">Target-Gated Base Salary</option>
                <option value="COMMISSION_ONLY">Commission Only (Zero Fixed Base)</option>
              </select>
            </HRField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <HRField label="Min Target % For Full Base">
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.minTargetPctForFullBase}
                onChange={e => setForm(c => ({ ...c, minTargetPctForFullBase: e.target.value }))}
                placeholder="0"
                className={hrInputClass}
              />
            </HRField>
            <HRField label="Below-Target Base Factor (%)">
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={form.belowTargetBaseFactorPct}
                onChange={e => setForm(c => ({ ...c, belowTargetBaseFactorPct: e.target.value }))}
                placeholder="100"
                className={hrInputClass}
              />
            </HRField>
            <HRField label="Intern TDS Override (₹, optional)">
              <input
                type="number"
                min="0"
                step="1"
                value={form.internTdsAmount}
                onChange={e => setForm(c => ({ ...c, internTdsAmount: e.target.value }))}
                placeholder="Leave empty for profile default"
                className={hrInputClass}
              />
            </HRField>
          </div>

          <div className="flex flex-wrap gap-6 text-xs text-gray-700 dark:text-gray-300">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.excludeRefunded} onChange={e => setForm(c => ({ ...c, excludeRefunded: e.target.checked }))} />
              Exclude refunded enrollments
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.excludeMiddleDrop} onChange={e => setForm(c => ({ ...c, excludeMiddleDrop: e.target.checked }))} />
              Exclude middle-drop enrollments
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.isActive} onChange={e => setForm(c => ({ ...c, isActive: e.target.checked }))} />
              Set as active rule for this role
            </label>
          </div>

          {/* Dynamic Commission Slabs */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">Commission Slabs ({form.slabBasis === 'TARGET_PERCENT' ? 'Target %' : '₹ Revenue'})</span>
              <Button type="button" variant="outline" size="sm" onClick={addSlabRow}>
                <Plus className="mr-1 h-3.5 w-3.5" /> Add Tier
              </Button>
            </div>
            <div className="space-y-2">
              {form.slabs.map((slab, idx) => (
                <div key={idx} className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end rounded-xl border border-gray-100 dark:border-gray-800 p-2.5 bg-gray-50/50 dark:bg-gray-800/30">
                  <HRField label="Label">
                    <input
                      required
                      value={slab.tierLabel}
                      onChange={e => updateSlab(idx, { tierLabel: e.target.value })}
                      placeholder={`Tier ${idx + 1}`}
                      className={hrInputClass}
                    />
                  </HRField>
                  <HRField label="Min">
                    <input
                      required
                      type="number"
                      min="0"
                      step="0.01"
                      value={slab.minValue}
                      onChange={e => updateSlab(idx, { minValue: e.target.value })}
                      placeholder="0"
                      className={hrInputClass}
                    />
                  </HRField>
                  <HRField label="Max (blank=∞)">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={slab.maxValue}
                      onChange={e => updateSlab(idx, { maxValue: e.target.value })}
                      placeholder="Unlimited"
                      className={hrInputClass}
                    />
                  </HRField>
                  <HRField label="Commission %">
                    <input
                      required
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={slab.commissionPct}
                      onChange={e => updateSlab(idx, { commissionPct: e.target.value })}
                      placeholder="0"
                      className={hrInputClass}
                    />
                  </HRField>
                  <HRField label="Flat Bonus (₹)">
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={slab.flatBonus}
                      onChange={e => updateSlab(idx, { flatBonus: e.target.value })}
                      placeholder="0"
                      className={hrInputClass}
                    />
                  </HRField>
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={form.slabs.length <= 1}
                      className="text-red-500 h-10"
                      onClick={() => removeSlabRow(idx)}
                      title="Remove slab"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 p-3 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-3 text-xs text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>Close</Button>
            <Button type="submit" disabled={saving} className="bg-orange-500 hover:bg-orange-600 text-white">
              {saving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</> : form.id ? 'Update Rule' : 'Save Rule'}
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  )
}
