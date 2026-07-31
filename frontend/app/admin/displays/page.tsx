'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Monitor, Plus, Trash2, Edit2, RefreshCw, Copy, Check,
  Power, PowerOff, Eye, Link2, RotateCw,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { authFetch } from '@/lib/auth'
import { cn } from '@/lib/utils'

type DisplayScreen = {
  id: string
  name: string
  token: string
  location: string | null
  status: 'ONLINE' | 'OFFLINE'
  theme: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

// ── Display Management Page ──────────────────────────────────────────────────

export default function DisplayManagementPage() {
  const [displays, setDisplays] = useState<DisplayScreen[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Modal states
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [editDisplay, setEditDisplay] = useState<DisplayScreen | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null)

  const fetchDisplays = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await authFetch('/admin/displays')
      const data = await res.json()
      if (data.success) setDisplays(data.displays || [])
      else setError(data.message || 'Failed to load displays')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load displays')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchDisplays() }, [fetchDisplays])

  async function handleDelete(id: string) {
    try {
      const res = await authFetch(`/admin/displays/${id}`, { method: 'DELETE' })
      const data = await res.json()
      if (data.success) {
        setDisplays(prev => prev.filter(d => d.id !== id))
        setDeleteConfirm(null)
      }
    } catch (e) {
      console.error('Delete failed:', e)
    }
  }

  async function handleDeclareWinner() {
    if (!confirm('Declare today\'s winning team? This will show on all display TVs.')) return
    try {
      const res = await authFetch('/admin/displays/day-end-winner', { method: 'POST' })
      const data = await res.json()
      if (data.success) {
        alert(`Winner declared!\n🏆 ${data.winner.team} (${data.winner.sales} sales)\n😢 ${data.loser.team} (${data.loser.sales} sales)`)
      } else {
        alert(data.message || 'Failed to declare winner')
      }
    } catch (e) {
      alert('Failed to declare winner')
    }
  }

  async function handleToggleActive(display: DisplayScreen) {
    try {
      const res = await authFetch(`/admin/displays/${display.id}`, {
        method: 'PUT',
        body: JSON.stringify({ isActive: !display.isActive }),
      })
      const data = await res.json()
      if (data.success) {
        setDisplays(prev => prev.map(d => d.id === display.id ? data.display : d))
      }
    } catch (e) {
      console.error('Toggle failed:', e)
    }
  }

  async function handleRegenerateToken(id: string) {
    try {
      const res = await authFetch(`/admin/displays/${id}/regenerate-token`, { method: 'POST' })
      const data = await res.json()
      if (data.success) {
        setDisplays(prev => prev.map(d => d.id === id ? data.display : d))
      }
    } catch (e) {
      console.error('Regenerate failed:', e)
    }
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Display Management</h1>
          <p className="text-sm text-gray-500 mt-0.5">Manage Smart TV sales displays</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={fetchDisplays} disabled={loading}>
            <RefreshCw className={cn('w-4 h-4 mr-1.5', loading && 'animate-spin')} />
            Refresh
          </Button>
          <Button variant="outline" size="sm" onClick={handleDeclareWinner} className="border-amber-300 text-amber-700 hover:bg-amber-50">
            🏆 Declare Day Winner
          </Button>
          <Button size="sm" onClick={() => setShowCreateModal(true)} className="bg-orange-500 hover:bg-orange-600 text-white">
            <Plus className="w-4 h-4 mr-1.5" />
            Add Display
          </Button>
        </div>
      </motion.div>

      {/* Error */}
      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-4">
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {/* Loading */}
      {loading && displays.length === 0 && (
        <div className="flex items-center justify-center py-16">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-orange-500 border-t-transparent" />
        </div>
      )}

      {/* Empty State */}
      {!loading && displays.length === 0 && !error && (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <Monitor className="w-16 h-16 text-gray-300 mb-4" />
          <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-300">No displays configured</h3>
          <p className="text-sm text-gray-500 mt-1">Add a display to show live sales on your Smart TV.</p>
          <Button size="sm" onClick={() => setShowCreateModal(true)} className="mt-4 bg-orange-500 hover:bg-orange-600 text-white">
            <Plus className="w-4 h-4 mr-1.5" /> Add First Display
          </Button>
        </div>
      )}

      {/* Display List */}
      {displays.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {displays.map((display) => (
            <DisplayCard
              key={display.id}
              display={display}
              onEdit={() => setEditDisplay(display)}
              onDelete={() => setDeleteConfirm(display.id)}
              onToggleActive={() => handleToggleActive(display)}
              onRegenerateToken={() => handleRegenerateToken(display.id)}
            />
          ))}
        </div>
      )}

      {/* Create Modal */}
      <AnimatePresence>
        {showCreateModal && (
          <DisplayFormModal
            onClose={() => setShowCreateModal(false)}
            onSuccess={(d) => { setDisplays(prev => [d, ...prev]); setShowCreateModal(false) }}
          />
        )}
      </AnimatePresence>

      {/* Edit Modal */}
      <AnimatePresence>
        {editDisplay && (
          <DisplayFormModal
            display={editDisplay}
            onClose={() => setEditDisplay(null)}
            onSuccess={(d) => { setDisplays(prev => prev.map(x => x.id === d.id ? d : x)); setEditDisplay(null) }}
          />
        )}
      </AnimatePresence>

      {/* Delete Confirm */}
      <AnimatePresence>
        {deleteConfirm && (
          <DeleteConfirmModal
            onClose={() => setDeleteConfirm(null)}
            onConfirm={() => handleDelete(deleteConfirm)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

// ── Display Card ─────────────────────────────────────────────────────────────

function DisplayCard({
  display, onEdit, onDelete, onToggleActive, onRegenerateToken,
}: {
  display: DisplayScreen
  onEdit: () => void
  onDelete: () => void
  onToggleActive: () => void
  onRegenerateToken: () => void
}) {
  const [copied, setCopied] = useState(false)

  function copyDisplayUrl() {
    const url = `${window.location.origin}/display/${display.token}`
    navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function openDisplayUrl() {
    const url = `${window.location.origin}/display/${display.token}`
    window.open(url, '_blank')
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-5 hover:shadow-md transition-all overflow-hidden"
    >
      {/* Status bar */}
      <div className={cn(
        'absolute top-0 left-0 right-0 h-1',
        display.isActive
          ? display.status === 'ONLINE' ? 'bg-emerald-500' : 'bg-amber-400'
          : 'bg-gray-300'
      )} />

      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white truncate">{display.name}</h3>
          {display.location && (
            <p className="text-xs text-gray-500 mt-0.5 truncate">{display.location}</p>
          )}
        </div>
        <div className="flex items-center gap-1 ml-2">
          <span className={cn(
            'inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full',
            display.status === 'ONLINE'
              ? 'bg-emerald-50 text-emerald-600'
              : 'bg-gray-100 text-gray-500'
          )}>
            <span className={cn('w-1.5 h-1.5 rounded-full', display.status === 'ONLINE' ? 'bg-emerald-500' : 'bg-gray-400')} />
            {display.status}
          </span>
        </div>
      </div>

      {/* Theme / Active */}
      <div className="flex items-center gap-2 mb-4">
        <span className="text-[10px] font-semibold uppercase text-gray-400 bg-gray-50 dark:bg-gray-800 px-2 py-0.5 rounded">
          {display.theme} theme
        </span>
        {!display.isActive && (
          <span className="text-[10px] font-semibold uppercase text-red-500 bg-red-50 px-2 py-0.5 rounded">
            Disabled
          </span>
        )}
      </div>

      {/* Token (truncated) */}
      <div className="flex items-center gap-2 mb-4 bg-gray-50 dark:bg-gray-800 rounded-lg px-3 py-2">
        <code className="text-[11px] text-gray-600 dark:text-gray-400 truncate flex-1 font-mono">
          {display.token.slice(0, 16)}...
        </code>
        <button onClick={copyDisplayUrl} className="flex-shrink-0 text-gray-400 hover:text-orange-500 transition-colors" title="Copy display URL">
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <button onClick={openDisplayUrl} className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg px-2.5 py-1.5 transition-colors" title="Preview display">
          <Eye className="w-3.5 h-3.5" /> View
        </button>
        <button onClick={copyDisplayUrl} className="inline-flex items-center gap-1 text-xs font-medium text-gray-600 hover:text-gray-700 bg-gray-50 hover:bg-gray-100 rounded-lg px-2.5 py-1.5 transition-colors" title="Copy URL">
          <Link2 className="w-3.5 h-3.5" /> URL
        </button>
        <button onClick={onEdit} className="inline-flex items-center gap-1 text-xs font-medium text-gray-600 hover:text-gray-700 bg-gray-50 hover:bg-gray-100 rounded-lg px-2.5 py-1.5 transition-colors" title="Edit display">
          <Edit2 className="w-3.5 h-3.5" /> Edit
        </button>
        <button onClick={onToggleActive} className={cn(
          'inline-flex items-center gap-1 text-xs font-medium rounded-lg px-2.5 py-1.5 transition-colors',
          display.isActive
            ? 'text-amber-600 hover:text-amber-700 bg-amber-50 hover:bg-amber-100'
            : 'text-emerald-600 hover:text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
        )} title={display.isActive ? 'Disable' : 'Enable'}>
          {display.isActive ? <PowerOff className="w-3.5 h-3.5" /> : <Power className="w-3.5 h-3.5" />}
          {display.isActive ? 'Disable' : 'Enable'}
        </button>
        <button onClick={onRegenerateToken} className="inline-flex items-center gap-1 text-xs font-medium text-violet-600 hover:text-violet-700 bg-violet-50 hover:bg-violet-100 rounded-lg px-2.5 py-1.5 transition-colors" title="Regenerate token">
          <RotateCw className="w-3.5 h-3.5" />
        </button>
        <button onClick={onDelete} className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 rounded-lg px-2.5 py-1.5 transition-colors" title="Delete display">
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </motion.div>
  )
}

// ── Create/Edit Form Modal ───────────────────────────────────────────────────

function DisplayFormModal({
  display,
  onClose,
  onSuccess,
}: {
  display?: DisplayScreen
  onClose: () => void
  onSuccess: (d: DisplayScreen) => void
}) {
  const [name, setName] = useState(display?.name || '')
  const [location, setLocation] = useState(display?.location || '')
  const [theme, setTheme] = useState(display?.theme || 'dark')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) { setError('Display name is required'); return }
    setSaving(true)
    setError('')
    try {
      const url = display ? `/admin/displays/${display.id}` : '/admin/displays'
      const method = display ? 'PUT' : 'POST'
      const res = await authFetch(url, {
        method,
        body: JSON.stringify({ name, location, theme }),
      })
      const data = await res.json()
      if (data.success) onSuccess(data.display)
      else setError(data.message || 'Failed to save')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save')
    } finally {
      setSaving(false)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
        className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 shadow-2xl w-full max-w-md p-6"
        onClick={e => e.stopPropagation()}
      >
        <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-4">
          {display ? 'Edit Display' : 'Add New Display'}
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase mb-1.5">Display Name *</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Office Main TV"
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-4 py-2.5 text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-orange-500 focus:border-transparent outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase mb-1.5">Location</label>
            <input
              type="text"
              value={location}
              onChange={e => setLocation(e.target.value)}
              placeholder="e.g. Sales Floor, Reception"
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-4 py-2.5 text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-orange-500 focus:border-transparent outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase mb-1.5">Theme</label>
            <div className="flex gap-3">
              {['dark', 'light'].map(t => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTheme(t)}
                  className={cn(
                    'flex-1 rounded-xl border px-4 py-2.5 text-sm font-medium capitalize transition-all',
                    theme === t
                      ? 'border-orange-500 bg-orange-50 dark:bg-orange-500/10 text-orange-600'
                      : 'border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:border-gray-300'
                  )}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {error && <p className="text-xs text-red-500 font-medium">{error}</p>}

          <div className="flex items-center gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1">Cancel</Button>
            <Button type="submit" disabled={saving} className="flex-1 bg-orange-500 hover:bg-orange-600 text-white">
              {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : display ? 'Save Changes' : 'Create Display'}
            </Button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  )
}

// ── Delete Confirmation Modal ────────────────────────────────────────────────

function DeleteConfirmModal({ onClose, onConfirm }: { onClose: () => void; onConfirm: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
        className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 shadow-2xl w-full max-w-sm p-6"
        onClick={e => e.stopPropagation()}
      >
        <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-2">Delete Display</h2>
        <p className="text-sm text-gray-500 mb-5">Are you sure? This will permanently remove this display and its token. TVs using this display will stop working.</p>
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={onClose} className="flex-1">Cancel</Button>
          <Button onClick={onConfirm} className="flex-1 bg-red-500 hover:bg-red-600 text-white">Delete</Button>
        </div>
      </motion.div>
    </motion.div>
  )
}
