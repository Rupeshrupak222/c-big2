'use client'

import React, { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  UserCog, Plus, Search, RefreshCw, Mail, Phone, Calendar,
  Trash2, Users, X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { authFetch } from '@/lib/auth'
import { cn } from '@/lib/utils'
import { toast } from '@/components/ui/toast'
import { FieldError } from '@/components/ui/form-field'
import { extractFieldErrors, sanitizeErrorMessage, toApiError } from '@/lib/api-error'
import {
  focusFirstInvalidField,
  hasFieldErrors,
  inputErrorClass,
  normalizeMobile10,
  validateEmail,
  validateMobile,
  validatePassword,
  validateRequired,
} from '@/lib/validation'

type Manager = {
  id: string
  name: string
  email: string
  mobile: string | null
  employeeId: string | null
  designation: string | null
  joiningDate: string | null
  isActive: boolean
  createdAt: string
}

const emptyForm = {
  name: '',
  email: '',
  phone: '',
  employeeId: '',
  designation: 'Manager',
  joiningDate: '',
  password: '',
}

function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  if (!open) return null
  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-black/50 backdrop-blur-sm"
          onClick={onClose}
        />
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative z-10 w-full max-w-md bg-white dark:bg-gray-900 rounded-2xl shadow-2xl p-6 mx-4"
        >
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">{title}</h2>
            <button onClick={onClose} className="p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800">
              <X className="w-5 h-5 text-gray-500" />
            </button>
          </div>
          {children}
        </motion.div>
      </div>
    </AnimatePresence>
  )
}

function FormField({ label, value, onChange, type = 'text', placeholder, error, field, autoComplete, required }: {
  label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string; error?: string; field?: string; autoComplete?: string; required?: boolean
}) {
  return (
    <div data-field={field}>
      <label className="mb-1 block text-sm font-semibold text-gray-700 dark:text-gray-300">
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </label>
      <input
        name={field}
        type={type}
        autoComplete={autoComplete}
        aria-invalid={Boolean(error)}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn('w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-400', inputErrorClass(Boolean(error)))}
      />
      <FieldError message={error} />
    </div>
  )
}

export default function AdminManagersPage() {
  const [managers, setManagers] = useState<Manager[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [addOpen, setAddOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [selectedManager, setSelectedManager] = useState<Manager | null>(null)
  const [viewManager, setViewManager] = useState<Manager | null>(null)
  const [managerTeams, setManagerTeams] = useState<any[]>([])
  const [teamsLoading, setTeamsLoading] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    loadManagers()
  }, [])

  useEffect(() => {
    if (viewManager) {
      loadManagerTeams(viewManager.id)
    }
  }, [viewManager])

  async function loadManagerTeams(managerId: string) {
    setTeamsLoading(true)
    try {
      const res = await authFetch(`/admin/managers/${managerId}/teams`)
      const json = await res.json()
      if (json.success && json.teams) {
        setManagerTeams(json.teams)
      }
    } catch (err) {
      console.error('Failed to load teams', err)
    } finally {
      setTeamsLoading(false)
    }
  }

  async function loadManagers() {
    setLoading(true)
    try {
      const res = await authFetch('/admin/managers')
      const json = await res.json()
      if (json.success && json.managers) {
        setManagers(json.managers.map((m: any) => ({
          id: m.id,
          name: m.name,
          email: m.email,
          mobile: m.mobile,
          employeeId: m.employeeId,
          designation: m.designation,
          joiningDate: m.joiningDate,
          isActive: m.isActive !== false,
          createdAt: m.createdAt,
        })))
      }
    } catch (err) {
      console.error('Failed to load managers', err)
    } finally {
      setLoading(false)
    }
  }

  async function handleAddManager(e?: React.FormEvent) {
    if (e) e.preventDefault()
    setError('')
    const errs: Record<string, string> = {}
    const nameErr = validateRequired(form.name, 'Full name')
    if (nameErr) errs.name = nameErr
    const emailErr = validateEmail(form.email)
    if (emailErr) errs.email = emailErr
    if (form.phone.trim()) {
      const phoneErr = validateMobile(form.phone, { required: false, label: 'Phone number' })
      if (phoneErr) errs.phone = phoneErr
    }
    if (form.password.trim()) {
      const passErr = validatePassword(form.password, { required: false, minLength: 8 })
      if (passErr) errs.password = passErr
    }

    if (hasFieldErrors(errs)) {
      setFieldErrors(errs)
      focusFirstInvalidField(errs, formRef.current)
      toast.warning('Please correct the highlighted fields.', 'Validation Required')
      return
    }

    setFieldErrors({})
    setSubmitting(true)
    try {
      const res = await authFetch('/admin/managers', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          mobile: form.phone.trim() ? normalizeMobile10(form.phone) : '',
          employeeId: form.employeeId.trim() || null,
          designation: form.designation.trim() || 'Manager',
          joiningDate: form.joiningDate || null,
          password: form.password.trim() || undefined,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json.success) throw toApiError(json, res.status, 'Failed to add manager.')
      await loadManagers()
      toast.success(`Manager account created for ${form.name.trim()}.`, 'Manager Added')
      setForm(emptyForm)
      setAddOpen(false)
    } catch (err) {
      const clean = sanitizeErrorMessage(err, 'Failed to add manager.')
      const mapped = extractFieldErrors(err)
      if (mapped.mobile && !mapped.phone) mapped.phone = mapped.mobile
      if (hasFieldErrors(mapped)) {
        setFieldErrors(mapped)
        focusFirstInvalidField(mapped, formRef.current)
      } else {
        setError(clean)
      }
      toast.error(clean, 'Creation Failed')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDeleteManager() {
    if (!selectedManager) return
    try {
      const res = await authFetch(`/admin/managers/${selectedManager.id}`, { method: 'DELETE' })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json.success) throw toApiError(json, res.status, 'Failed to remove manager.')
      await loadManagers()
      toast.info(`${selectedManager.name} has been deactivated.`, 'Manager Removed')
      setDeleteOpen(false)
      setSelectedManager(null)
    } catch (err) {
      const clean = sanitizeErrorMessage(err, 'Failed to remove manager.')
      setError(clean)
      toast.error(clean, 'Action Failed')
    }
  }

  const filtered = managers.filter(
    m =>
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      m.email.toLowerCase().includes(search.toLowerCase()) ||
      (m.designation || '').toLowerCase().includes(search.toLowerCase())
  )

  const activeManagers = managers.filter(m => m.isActive).length

  return (
    <div className="min-h-screen p-6 text-gray-900">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Managers</h1>
            <p className="mt-1 text-sm text-gray-500">
              {managers.length} managers · {activeManagers} active
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search managers..."
                className="pl-10"
              />
            </div>
            <Button variant="outline" onClick={loadManagers}>
              <RefreshCw className="mr-2 h-4 w-4" />
              Refresh
            </Button>
            <Button
              className="bg-orange-500 text-white hover:bg-orange-600"
              onClick={() => { setForm(emptyForm); setError(''); setFieldErrors({}); setAddOpen(true) }}
            >
              <Plus className="mr-2 h-4 w-4" />
              Add Manager
            </Button>
          </div>
        </div>

        {/* Error */}
        {error && !addOpen && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-3 text-sm font-medium text-red-600">
            {error}
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="flex items-center justify-center py-20">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-orange-500 border-t-transparent" />
          </div>
        )}

        {/* Empty */}
        {!loading && filtered.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <UserCog className="w-12 h-12 text-gray-300 mb-4" />
            <p className="text-lg font-medium text-gray-500">No managers found</p>
            <p className="text-sm text-gray-400 mt-1">Click "Add Manager" to create one</p>
          </div>
        )}

        {/* Manager Cards */}
        {!loading && filtered.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filtered.map(manager => {
              const initials = manager.name
                .split(' ')
                .map(n => n[0])
                .join('')
                .toUpperCase()
                .slice(0, 2)
              return (
                <div
                  key={manager.id}
                  className="group relative bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 transition-all duration-200 hover:shadow-lg hover:shadow-orange-500/10 hover:border-orange-300"
                >
                  {/* Status dot */}
                  <span className={cn(
                    "absolute top-4 right-4 w-2.5 h-2.5 rounded-full",
                    manager.isActive ? 'bg-emerald-400' : 'bg-gray-300'
                  )} />

                  {/* Avatar */}
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-purple-400 to-purple-600 flex items-center justify-center text-white text-lg font-bold mb-4 shadow-md shadow-purple-500/20">
                    {initials}
                  </div>

                  {/* Info */}
                  <h3 className="text-base font-bold text-gray-900 dark:text-white">
                    {manager.name}
                  </h3>
                  <p className="text-sm text-gray-500 mt-0.5">{manager.designation || 'Manager'}</p>

                  {/* Meta */}
                  <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-800 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                      <Mail className="w-3.5 h-3.5 text-gray-400" />
                      <span className="truncate">{manager.email}</span>
                    </div>
                    {manager.mobile && (
                      <div className="flex items-center gap-2 text-xs text-gray-500">
                        <Phone className="w-3.5 h-3.5 text-gray-400" />
                        <span>{manager.mobile}</span>
                      </div>
                    )}
                    {manager.joiningDate && (
                      <div className="flex items-center gap-2 text-xs text-gray-500">
                        <Calendar className="w-3.5 h-3.5 text-gray-400" />
                        <span>Joined {new Date(manager.joiningDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                      </div>
                    )}
                  </div>

                  {/* Status badge + View Teams */}
                  <div className="mt-4 flex items-center justify-between">
                    <Badge variant={manager.isActive ? 'success' : 'secondary'} className="text-[10px]">
                      {manager.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                    <button
                      onClick={() => setViewManager(manager)}
                      className="text-xs font-medium text-orange-500 hover:text-orange-600 flex items-center gap-1"
                    >
                      View Teams <Users className="w-3 h-3" />
                    </button>
                  </div>

                  {/* Delete button */}
                  <button
                    onClick={() => { setSelectedManager(manager); setDeleteOpen(true) }}
                    className="absolute top-4 left-4 p-1.5 rounded-lg text-gray-300 hover:text-red-500 hover:bg-red-50 opacity-0 group-hover:opacity-100 transition-all"
                    title="Remove manager"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Add Manager Modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Manager">
        <form ref={formRef} onSubmit={handleAddManager} noValidate className="space-y-4">
          {error && addOpen && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-600">
              {error}
            </div>
          )}
          <FormField field="name" required label="Full Name" value={form.name} onChange={v => { setForm(prev => ({ ...prev, name: v })); setFieldErrors(p => ({ ...p, name: '' })) }} error={fieldErrors.name} placeholder="Enter full name" />
          <FormField field="email" required label="Email" type="email" autoComplete="off" value={form.email} onChange={v => { setForm(prev => ({ ...prev, email: v })); setFieldErrors(p => ({ ...p, email: '' })) }} error={fieldErrors.email} placeholder="manager@adyapan.com" />
          <FormField field="phone" label="Phone" type="tel" value={form.phone} onChange={v => { setForm(prev => ({ ...prev, phone: v })); setFieldErrors(p => ({ ...p, phone: '' })) }} error={fieldErrors.phone} placeholder="10-digit mobile number" />
          <FormField field="employeeId" label="Employee ID" autoComplete="off" value={form.employeeId} onChange={v => { setForm(prev => ({ ...prev, employeeId: v })); setFieldErrors(p => ({ ...p, employeeId: '' })) }} error={fieldErrors.employeeId} placeholder="Optional" />
          <FormField field="designation" label="Designation" value={form.designation} onChange={v => setForm(prev => ({ ...prev, designation: v }))} placeholder="Manager" />
          <FormField field="joiningDate" label="Joining Date" type="date" value={form.joiningDate} onChange={v => setForm(prev => ({ ...prev, joiningDate: v }))} />
          <FormField field="password" label="Password" type="password" autoComplete="new-password" value={form.password} onChange={v => { setForm(prev => ({ ...prev, password: v })); setFieldErrors(p => ({ ...p, password: '' })) }} error={fieldErrors.password} placeholder="Min 8 chars (or leave empty for auto-generated)" />
          <div className="flex gap-3 pt-2">
            <Button
              type="submit"
              className="flex-1 bg-orange-500 text-white hover:bg-orange-600"
              disabled={submitting}
            >
              {submitting ? 'Adding...' : 'Add Manager'}
            </Button>
            <Button type="button" variant="outline" className="flex-1" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Remove Manager">
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Are you sure you want to deactivate <strong>{selectedManager?.name}</strong>? They will be removed as manager from all assigned teams.
          </p>
          <div className="flex gap-3 pt-2">
            <Button
              className="flex-1 bg-red-500 text-white hover:bg-red-600"
              onClick={handleDeleteManager}
            >
              Deactivate
            </Button>
            <Button variant="outline" className="flex-1" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
          </div>
        </div>
      </Modal>

      {/* View Teams Modal */}
      <Modal open={!!viewManager} onClose={() => { setViewManager(null); setManagerTeams([]) }} title={`${viewManager?.name}'s Teams`}>
        <div className="space-y-4 max-h-[60vh] overflow-y-auto">
          {teamsLoading && (
            <div className="flex items-center justify-center py-8">
              <div className="h-6 w-6 animate-spin rounded-full border-3 border-orange-500 border-t-transparent" />
            </div>
          )}
          {!teamsLoading && managerTeams.length === 0 && (
            <div className="text-center py-8 text-gray-400">
              <Users className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p className="text-sm">No teams assigned to this manager</p>
              <p className="text-xs text-gray-400 mt-2">Go to Team Leaders → click a team leader card → use "Assign Manager" button to assign teams</p>
            </div>
          )}
          {!teamsLoading && managerTeams.map((team: any) => (
            <div key={team.id} className="border border-gray-200 dark:border-gray-700 rounded-xl p-4">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-bold text-gray-900 dark:text-white">{team.name}</h4>
                <span className="text-xs text-gray-400">{team.memberCount} members</span>
              </div>
              {team.teamLeader && (
                <div className="bg-orange-50 dark:bg-orange-900/20 rounded-lg p-3 mb-3">
                  <p className="text-[10px] font-semibold text-orange-600 uppercase tracking-wide mb-1">Team Leader</p>
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center text-white text-xs font-bold">
                      {team.teamLeader.name?.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2)}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-gray-900 dark:text-white">{team.teamLeader.name}</p>
                      <p className="text-xs text-gray-500">{team.teamLeader.email}</p>
                    </div>
                  </div>
                </div>
              )}
              {team.members && team.members.length > 0 && (
                <div>
                  <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide mb-2">Members</p>
                  <div className="space-y-2">
                    {team.members.map((m: any) => (
                      <div key={m.id} className="flex items-center gap-2 text-xs text-gray-600">
                        <div className={cn("w-6 h-6 rounded-md flex items-center justify-center text-white text-[10px] font-bold", m.isActive ? "bg-emerald-500" : "bg-gray-400")}>
                          {m.name?.charAt(0).toUpperCase()}
                        </div>
                        <span className="font-medium text-gray-900 dark:text-white">{m.name}</span>
                        <span className="text-gray-400">·</span>
                        <span className="text-gray-400">{m.designation || m.role}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </Modal>
    </div>
  )
}
