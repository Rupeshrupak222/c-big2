'use client'

import React, { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { HRDataState, HRField, HRPageHeader, hrInputClass } from '@/components/hr/hr-ui'
import { hrApi, jsonBody } from '@/lib/hr-api'
import { useHrData } from '@/lib/use-hr-data'

type Settings = {
  companyName: string
  workdayStart: string
  workdayEnd: string
  workingDays: string
  casualLeaveDays: number
  sickLeaveDays: number
  paidLeaveDays: number
  payrollDay: number
  lateGraceMinutes: number
  attendanceTimezone: string
}

type Payload = { success: boolean; settings: Settings }

const defaults: Settings = {
  companyName: 'Adyapan',
  workdayStart: '09:00',
  workdayEnd: '18:00',
  workingDays: 'MON,TUE,WED,THU,FRI,SAT',
  casualLeaveDays: 12,
  sickLeaveDays: 12,
  paidLeaveDays: 18,
  payrollDay: 7,
  lateGraceMinutes: 15,
  attendanceTimezone: 'Asia/Kolkata',
}

const dayOptions = [
  ['MON', 'Monday'],
  ['TUE', 'Tuesday'],
  ['WED', 'Wednesday'],
  ['THU', 'Thursday'],
  ['FRI', 'Friday'],
  ['SAT', 'Saturday'],
  ['SUN', 'Sunday'],
]

export default function HRSettingsPage() {
  const { data, loading, error, reload } = useHrData<Payload>('/settings', { success: true, settings: defaults })
  const [form, setForm] = useState<Settings>(defaults)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [formError, setFormError] = useState('')

  useEffect(() => {
    setForm(data.settings)
  }, [data.settings])

  function update<K extends keyof Settings>(key: K, value: Settings[K]) {
    setForm(current => ({ ...current, [key]: value }))
  }

  function toggleDay(day: string) {
    const selected = new Set(form.workingDays.split(',').filter(Boolean))
    if (selected.has(day)) selected.delete(day)
    else selected.add(day)
    update('workingDays', dayOptions.map(([code]) => code).filter(code => selected.has(code)).join(','))
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setMessage('')
    setFormError('')
    try {
      await hrApi('/settings', { method: 'PUT', body: jsonBody(form) })
      setMessage('HR settings saved to the live database.')
      await reload()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save settings')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <HRPageHeader title="HR Settings" description="Configure attendance, leave and payroll rules used by the live HR portal." onRefresh={reload} />

      <HRDataState loading={loading} error={error} empty={false} onRetry={reload}>
        <form onSubmit={save} className="space-y-6">
          <Card className="border-gray-200 bg-white hover:translate-y-0 dark:border-gray-800 dark:bg-gray-900">
            <CardHeader><CardTitle className="text-base">Company & Attendance</CardTitle></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <HRField label="Company name"><input required value={form.companyName} onChange={event => update('companyName', event.target.value)} className={hrInputClass} /></HRField>
              <HRField label="Workday starts"><input required type="time" value={form.workdayStart} onChange={event => update('workdayStart', event.target.value)} className={hrInputClass} /></HRField>
              <HRField label="Workday ends"><input required type="time" value={form.workdayEnd} onChange={event => update('workdayEnd', event.target.value)} className={hrInputClass} /></HRField>
              <HRField label="Late grace (minutes)"><input required type="number" min="0" value={form.lateGraceMinutes} onChange={event => update('lateGraceMinutes', Number(event.target.value))} className={hrInputClass} /></HRField>
              <HRField label="Attendance timezone"><input required value={form.attendanceTimezone} onChange={event => update('attendanceTimezone', event.target.value)} className={hrInputClass} /></HRField>
              <div className="sm:col-span-2 lg:col-span-3">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">Working days</p>
                <div className="flex flex-wrap gap-2">
                  {dayOptions.map(([code, label]) => {
                    const checked = form.workingDays.split(',').includes(code)
                    return <button type="button" key={code} onClick={() => toggleDay(code)} className={`rounded-xl border px-3 py-2 text-xs font-semibold ${checked ? 'border-orange-500 bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300' : 'border-gray-200 text-gray-500 dark:border-gray-700'}`}>{label}</button>
                  })}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-gray-200 bg-white hover:translate-y-0 dark:border-gray-800 dark:bg-gray-900">
            <CardHeader><CardTitle className="text-base">Leave & Payroll Rules</CardTitle></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <HRField label="Casual leave / year"><input required type="number" min="0" value={form.casualLeaveDays} onChange={event => update('casualLeaveDays', Number(event.target.value))} className={hrInputClass} /></HRField>
              <HRField label="Sick leave / year"><input required type="number" min="0" value={form.sickLeaveDays} onChange={event => update('sickLeaveDays', Number(event.target.value))} className={hrInputClass} /></HRField>
              <HRField label="Paid leave / year"><input required type="number" min="0" value={form.paidLeaveDays} onChange={event => update('paidLeaveDays', Number(event.target.value))} className={hrInputClass} /></HRField>
              <HRField label="Monthly payroll day"><input required type="number" min="1" max="28" value={form.payrollDay} onChange={event => update('payrollDay', Number(event.target.value))} className={hrInputClass} /></HRField>
            </CardContent>
          </Card>

          {message && <p className="rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">{message}</p>}
          {formError && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{formError}</p>}
          <div className="flex justify-end"><Button disabled={saving} className="w-full bg-orange-500 text-white hover:bg-orange-600 sm:w-auto">{saving ? 'Saving...' : 'Save HR Settings'}</Button></div>
        </form>
      </HRDataState>
    </div>
  )
}
