'use client'

import React, { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { ToastContainer, useToast } from '@/components/ui/toast'
import { Target, Users, Search, Plus, Pencil, Trash2, Crown, UserCheck, Send, Loader2 } from 'lucide-react'
import { authFetch } from '@/lib/auth'
import { formatCurrency } from '@/lib/utils'

type TargetUser = {
  id: string
  name: string
  email: string
  role: string
  designation: string | null
  teamName: string | null
}

type RevenueTargetRecord = {
  id: string
  userId: string
  amount: number
  month: number
  year: number
  user: { id: string; name: string; email: string; role: string; designation: string | null } | null
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

export default function RevenueTargetsPage() {
  const { toasts, addToast, removeToast } = useToast()
  const [users, setUsers] = useState<TargetUser[]>([])
  const [targets, setTargets] = useState<RevenueTargetRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterRole, setFilterRole] = useState<'ALL' | 'TEAM_LEADER' | 'SALES_MEMBER'>('ALL')
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1)
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear())

  // Modal state
  const [modalOpen, setModalOpen] = useState(false)
  const [editUser, setEditUser] = useState<TargetUser | null>(null)
  const [targetAmount, setTargetAmount] = useState('')
  const [targetType, setTargetType] = useState<'monthly' | '10days' | '15days'>('monthly')

  // 10-day target email state
  const [tenDayModalOpen, setTenDayModalOpen] = useState(false)
  const [tenDaySending, setTenDaySending] = useState(false)
  const [tenDayResult, setTenDayResult] = useState<{ sent: number; skipped: number; failed: number } | null>(null)

  useEffect(() => {
    loadData()
  }, [selectedMonth, selectedYear])

  async function loadData() {
    setLoading(true)
    try {
      const [usersRes, targetsRes] = await Promise.all([
        authFetch('/admin/target-users'),
        authFetch(`/admin/revenue-targets?month=${selectedMonth}&year=${selectedYear}`),
      ])
      const usersData = await usersRes.json()
      const targetsData = await targetsRes.json()

      if (usersData.success) setUsers(usersData.users || [])
      if (targetsData.success) setTargets(targetsData.targets || [])
    } catch (err) {
      addToast({ title: 'Error', description: 'Failed to load data', type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  async function handleSaveTarget() {
    if (!editUser || !targetAmount) return

    const amount = Number(targetAmount)
    if (isNaN(amount) || amount <= 0) {
      addToast({ title: 'Invalid amount', description: 'Please enter a valid positive amount', type: 'error' })
      return
    }

    try {
      const res = await authFetch('/admin/revenue-targets', {
        method: 'POST',
        body: JSON.stringify({
          userId: editUser.id,
          amount,
          month: selectedMonth,
          year: selectedYear,
          targetType,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.message || 'Failed to save target')

      // Send the right email based on target type
      if (targetType === '10days' || targetType === '15days') {
        const days = targetType === '15days' ? 15 : 10
        authFetch('/admin/ten-day-target-email', {
          method: 'POST',
          body: JSON.stringify({ userIds: [editUser.id], days }),
        }).catch(() => {/* non-blocking */})
        addToast({ title: 'Target Saved', description: `${days}-Day target set for ${editUser.name}. Email sending…`, type: 'success' })
      } else {
        addToast({ title: 'Target Saved', description: `Monthly revenue target set for ${editUser.name}`, type: 'success' })
      }

      setModalOpen(false)
      setEditUser(null)
      setTargetAmount('')
      setTargetType('monthly')
      loadData()
    } catch (err) {
      addToast({ title: 'Error', description: err instanceof Error ? err.message : 'Failed to save', type: 'error' })
    }
  }

  async function handleDeleteTarget(targetId: string) {
    try {
      await authFetch(`/admin/revenue-targets/${targetId}`, { method: 'DELETE' })
      addToast({ title: 'Deleted', description: 'Revenue target removed', type: 'success' })
      loadData()
    } catch {
      addToast({ title: 'Error', description: 'Failed to delete target', type: 'error' })
    }
  }

  async function handleSendTenDayEmail() {
    setTenDaySending(true)
    setTenDayResult(null)
    try {
      const res = await authFetch('/admin/ten-day-target-email', { method: 'POST', body: JSON.stringify({}) })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.message || 'Failed to send emails')
      setTenDayResult({ sent: data.sent, skipped: data.skipped, failed: data.failed })
      addToast({ title: '10-Day Target Email Sent', description: `Sent to ${data.sent} sales members. ${data.skipped} lead-gen skipped.`, type: 'success' })
    } catch (err) {
      addToast({ title: 'Error', description: err instanceof Error ? err.message : 'Failed to send emails', type: 'error' })
    } finally {
      setTenDaySending(false)
    }
  }

  function openSetTarget(user: TargetUser) {
    const existing = targets.find(t => t.userId === user.id)
    setEditUser(user)
    setTargetAmount(existing ? String(existing.amount) : '')
    setTargetType('monthly')
    setModalOpen(true)
  }

  // Build a map of userId -> target for quick lookup
  const targetMap = new Map(targets.map(t => [t.userId, t]))

  // Filter users
  const filteredUsers = users.filter(u => {
    if (filterRole !== 'ALL' && u.role !== filterRole) return false
    if (search) {
      const q = search.toLowerCase()
      return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || (u.teamName || '').toLowerCase().includes(q)
    }
    return true
  })

  // Separate TLs and members
  const teamLeaders = filteredUsers.filter(u => u.role === 'TEAM_LEADER')
  const teamMembers = filteredUsers.filter(u => u.role === 'SALES_MEMBER')

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <ToastContainer toasts={toasts} onClose={removeToast} />

      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Revenue Targets</h1>
          <p className="text-sm text-gray-500 mt-0.5">Set monthly revenue targets for team leaders and team members</p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            onClick={() => { setTenDayModalOpen(true); setTenDayResult(null) }}
            className="bg-orange-500 hover:bg-orange-600 text-white flex items-center gap-2"
          >
            <Send className="w-4 h-4" />
            Send 10-Day Target Email
          </Button>
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          >
            {MONTHS.map((m, i) => (
              <option key={i} value={i + 1}>{m}</option>
            ))}
          </select>
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          >
            {[2025, 2026, 2027].map(y => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            placeholder="Search by name, email or team..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex gap-2">
          {(['ALL', 'TEAM_LEADER', 'SALES_MEMBER'] as const).map(role => (
            <Button
              key={role}
              variant={filterRole === role ? 'default' : 'outline'}
              size="sm"
              onClick={() => setFilterRole(role)}
              className={filterRole === role ? 'bg-orange-500 hover:bg-orange-600 text-white' : ''}
            >
              {role === 'ALL' ? 'All' : role === 'TEAM_LEADER' ? 'Team Leaders' : 'Team Members'}
            </Button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-400">Loading...</div>
      ) : (
        <div className="space-y-8">
          {/* Team Leaders Section */}
          {(filterRole === 'ALL' || filterRole === 'TEAM_LEADER') && teamLeaders.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-4">
                <Crown className="w-5 h-5 text-orange-500" />
                <h2 className="text-lg font-semibold text-gray-900">Team Leaders</h2>
                <Badge className="bg-orange-50 text-orange-700 border-0">{teamLeaders.length}</Badge>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {teamLeaders.map(user => {
                  const target = targetMap.get(user.id)
                  return (
                    <TargetCard
                      key={user.id}
                      user={user}
                      target={target}
                      onSetTarget={() => openSetTarget(user)}
                      onDeleteTarget={() => target && handleDeleteTarget(target.id)}
                    />
                  )
                })}
              </div>
            </div>
          )}

          {/* Team Members Section */}
          {(filterRole === 'ALL' || filterRole === 'SALES_MEMBER') && teamMembers.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-4">
                <UserCheck className="w-5 h-5 text-blue-500" />
                <h2 className="text-lg font-semibold text-gray-900">Team Members</h2>
                <Badge className="bg-blue-50 text-blue-700 border-0">{teamMembers.length}</Badge>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {teamMembers.map(user => {
                  const target = targetMap.get(user.id)
                  return (
                    <TargetCard
                      key={user.id}
                      user={user}
                      target={target}
                      onSetTarget={() => openSetTarget(user)}
                      onDeleteTarget={() => target && handleDeleteTarget(target.id)}
                    />
                  )
                })}
              </div>
            </div>
          )}

          {filteredUsers.length === 0 && (
            <div className="text-center py-12 text-gray-400">
              <Users className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No users found matching your filters</p>
            </div>
          )}
        </div>
      )}

      {/* 10-Day Target Email Confirmation Modal */}
      {tenDayModalOpen && (
        <Modal open={tenDayModalOpen} onClose={() => { if (!tenDaySending) { setTenDayModalOpen(false); setTenDayResult(null) } }} title="Send 10-Day Target Email">
          <div className="p-6 space-y-5">
            <div>
              <h2 className="text-lg font-bold text-gray-900">Send 10-Day Sales Target Email</h2>
              <p className="text-sm text-gray-500 mt-1">
                This will send the 10-day target email to all active <strong>Team Leaders</strong> and <strong>Sales Members</strong>. Lead-gen team members will be automatically skipped.
              </p>
            </div>

            <div className="p-4 bg-orange-50 border border-orange-100 rounded-xl text-sm text-orange-800 space-y-1">
              <p className="font-semibold">Email includes:</p>
              <ul className="list-disc pl-4 space-y-0.5 text-orange-700">
                <li>360 minutes (5+ hours) of calls daily</li>
                <li>Complete all scheduled follow-ups on time</li>
                <li>Achieve 2 sales daily</li>
                <li>Update every interaction in the CRM</li>
              </ul>
            </div>

            {tenDayResult && (
              <div className="p-4 bg-green-50 border border-green-100 rounded-xl text-sm text-green-800 space-y-1">
                <p className="font-semibold">✓ Emails sent successfully</p>
                <p>Sent: <strong>{tenDayResult.sent}</strong> &nbsp;|&nbsp; Skipped (lead-gen): <strong>{tenDayResult.skipped}</strong> &nbsp;|&nbsp; Failed: <strong>{tenDayResult.failed}</strong></p>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <Button variant="outline" onClick={() => { setTenDayModalOpen(false); setTenDayResult(null) }} disabled={tenDaySending}>
                Cancel
              </Button>
              <Button
                className="bg-orange-500 hover:bg-orange-600 text-white"
                onClick={handleSendTenDayEmail}
                disabled={tenDaySending || !!tenDayResult}
              >
                {tenDaySending ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Sending…</>
                ) : tenDayResult ? (
                  'Done'
                ) : (
                  <><Send className="w-4 h-4 mr-2" /> Send to All Sales Team</>
                )}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Set Target Modal */}
      {modalOpen && editUser && (
        <Modal open={modalOpen} onClose={() => { setModalOpen(false); setEditUser(null) }} title="Set Revenue Target">
          <div className="p-6 space-y-5">
            <div>
              <h2 className="text-lg font-bold text-gray-900">Set Revenue Target</h2>
              <p className="text-sm text-gray-500 mt-1">
                {editUser.name} — {MONTHS[selectedMonth - 1]} {selectedYear}
              </p>
            </div>
            <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
              <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center">
                <span className="text-sm font-bold text-orange-600">
                  {editUser.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                </span>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900">{editUser.name}</p>
                <p className="text-xs text-gray-500">{editUser.role === 'TEAM_LEADER' ? 'Team Leader' : 'Team Member'} • {editUser.teamName || editUser.email}</p>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Target Type</label>
              <div className="flex gap-2">
                {([
                  { value: 'monthly', label: 'Monthly' },
                  { value: '10days', label: '10 Days' },
                  { value: '15days', label: '15 Days' },
                ] as const).map(opt => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setTargetType(opt.value)}
                    className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium border transition-colors ${
                      targetType === opt.value
                        ? 'bg-orange-500 text-white border-orange-500'
                        : 'bg-white text-gray-600 border-gray-200 hover:border-orange-300 hover:text-orange-600'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {targetType !== 'monthly' && (
                <p className="text-xs text-orange-600 mt-1.5">
                  A {targetType === '10days' ? '10' : '15'}-day target email will be sent to this person after saving.
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Target Amount (₹)</label>
              <Input
                type="number"
                placeholder="e.g. 500000"
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                min={0}
                autoFocus
              />
              <p className="text-xs text-gray-400 mt-1.5">
                {targetAmount && Number(targetAmount) > 0
                  ? `Target: ${formatCurrency(Number(targetAmount))}`
                  : `Enter the ${targetType === 'monthly' ? 'monthly' : targetType === '10days' ? '10-day' : '15-day'} revenue target`}
              </p>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <Button variant="outline" onClick={() => { setModalOpen(false); setEditUser(null) }}>
                Cancel
              </Button>
              <Button
                className="bg-orange-500 hover:bg-orange-600 text-white"
                onClick={handleSaveTarget}
                disabled={!targetAmount || Number(targetAmount) <= 0}
              >
                Save Target
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

// ─── Target Card Component ───────────────────────────────────────────────────
function TargetCard({
  user,
  target,
  onSetTarget,
  onDeleteTarget,
}: {
  user: TargetUser
  target: RevenueTargetRecord | undefined
  onSetTarget: () => void
  onDeleteTarget: () => void
}) {
  const initials = user.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
  const isLeader = user.role === 'TEAM_LEADER'

  return (
    <Card className="border border-gray-100 hover:shadow-md transition-shadow">
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white ${isLeader ? 'bg-orange-500' : 'bg-blue-500'}`}>
              {initials}
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-900">{user.name}</p>
              <p className="text-xs text-gray-500">{isLeader ? 'Team Leader' : 'Team Member'}</p>
              {user.teamName && <p className="text-xs text-gray-400">{user.teamName}</p>}
            </div>
          </div>
          <div className="flex gap-1">
            <button
              onClick={onSetTarget}
              className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-orange-500 transition-colors"
              title="Set target"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            {target && (
              <button
                onClick={onDeleteTarget}
                className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors"
                title="Remove target"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 p-3 rounded-xl bg-gray-50">
          {target ? (
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-400">Monthly Target</p>
                <p className="text-lg font-bold text-gray-900">{formatCurrency(target.amount)}</p>
              </div>
              <div className="w-9 h-9 rounded-xl bg-green-50 flex items-center justify-center">
                <Target className="w-5 h-5 text-green-500" />
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-400">Monthly Target</p>
                <p className="text-sm text-gray-500">Not set</p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={onSetTarget}
                className="text-xs h-7"
              >
                <Plus className="w-3 h-3 mr-1" />
                Set
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
