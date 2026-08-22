'use client'

import React, { useState, useEffect, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Pencil, Trash2, Loader2, GripVertical, Check, X, ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { authFetch } from '@/lib/auth'
import { AdyapanLoader } from '@/components/ui/adyapan-loader'

type Domain = {
  id: string
  name: string
  sessionType: string
  isActive: boolean
  sortOrder: number
  createdAt: string
}

const ITEMS_PER_PAGE = 10

export default function DomainsManagementPage() {
  const [domains, setDomains] = useState<Domain[]>([])
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [newName, setNewName] = useState('')
  const [newSessionType, setNewSessionType] = useState('BOTH')
  const [editName, setEditName] = useState('')
  const [editSessionType, setEditSessionType] = useState('')
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  // Filter & Pagination state
  const [sessionFilter, setSessionFilter] = useState<string>('ALL')
  const [currentPage, setCurrentPage] = useState(1)

  async function fetchDomains() {
    setLoading(true)
    try {
      const res = await authFetch('/operations/get-started-domains')
      const json = await res.json()
      if (json.success) setDomains(json.domains)
    } catch (err) {
      console.error('Failed to fetch domains:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchDomains() }, [])

  // Filtered domains
  const filteredDomains = useMemo(() => {
    if (sessionFilter === 'ALL') return domains
    return domains.filter(d => d.sessionType === sessionFilter)
  }, [domains, sessionFilter])

  // Pagination calculations
  const totalPages = Math.ceil(filteredDomains.length / ITEMS_PER_PAGE)
  const paginatedDomains = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE
    return filteredDomains.slice(start, start + ITEMS_PER_PAGE)
  }, [filteredDomains, currentPage])

  // Reset to page 1 when filter changes
  useEffect(() => {
    setCurrentPage(1)
  }, [sessionFilter])

  async function handleAdd() {
    if (!newName.trim()) return
    setSaving(true)
    try {
      const res = await authFetch('/operations/get-started-domains', {
        method: 'POST',
        body: JSON.stringify({ name: newName.trim(), sessionType: newSessionType }),
      })
      const json = await res.json()
      if (json.success) {
        setDomains(prev => [...prev, json.domain])
        setNewName('')
        setNewSessionType('BOTH')
        setShowAdd(false)
      }
    } catch (err) {
      console.error('Failed to add domain:', err)
    } finally {
      setSaving(false)
    }
  }

  async function handleEdit(id: string) {
    if (!editName.trim()) return
    setSaving(true)
    try {
      const res = await authFetch(`/operations/get-started-domains/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ name: editName.trim(), sessionType: editSessionType }),
      })
      const json = await res.json()
      if (json.success) {
        setDomains(prev => prev.map(d => d.id === id ? json.domain : d))
        setEditingId(null)
      }
    } catch (err) {
      console.error('Failed to update domain:', err)
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this domain? Students will no longer see it in the form.')) return
    setDeletingId(id)
    try {
      const res = await authFetch(`/operations/get-started-domains/${id}`, { method: 'DELETE' })
      const json = await res.json()
      if (json.success) {
        setDomains(prev => prev.filter(d => d.id !== id))
      }
    } catch (err) {
      console.error('Failed to delete domain:', err)
    } finally {
      setDeletingId(null)
    }
  }

  async function toggleActive(id: string, current: boolean) {
    try {
      const res = await authFetch(`/operations/get-started-domains/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !current }),
      })
      const json = await res.json()
      if (json.success) {
        setDomains(prev => prev.map(d => d.id === id ? json.domain : d))
      }
    } catch (err) {
      console.error('Failed to toggle:', err)
    }
  }

  function startEdit(domain: Domain) {
    setEditingId(domain.id)
    setEditName(domain.name)
    setEditSessionType(domain.sessionType)
  }

  function sessionBadge(type: string) {
    const colors: Record<string, string> = {
      LIVE: 'bg-blue-100 text-blue-700',
      RECORDED: 'bg-purple-100 text-purple-700',
      BOTH: 'bg-emerald-100 text-emerald-700',
    }
    return (
      <span className={`px-2 py-0.5 rounded-md text-xs font-medium ${colors[type] || 'bg-gray-100 text-gray-600'}`}>
        {type}
      </span>
    )
  }

  const filterOptions = [
    { value: 'ALL', label: 'All' },
    { value: 'LIVE', label: 'Live' },
    { value: 'RECORDED', label: 'Recorded' },
    { value: 'BOTH', label: 'Both' },
  ]

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <Link href="/operations/get-started" className="p-2 rounded-xl hover:bg-gray-100 transition-colors">
          <ArrowLeft className="w-5 h-5 text-gray-600" />
        </Link>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-gray-900">Manage Domains</h1>
          <p className="text-sm text-gray-500">Add or edit domains shown in the Get Started form</p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="h-9 px-4 flex items-center gap-1.5 bg-orange-500 text-white text-sm font-medium rounded-xl hover:bg-orange-600 shadow-sm transition-all"
        >
          <Plus className="w-4 h-4" /> Add Domain
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 mb-4">
        <span className="text-sm text-gray-500 mr-1">Filter:</span>
        {filterOptions.map(opt => (
          <button
            key={opt.value}
            onClick={() => setSessionFilter(opt.value)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              sessionFilter === opt.value
                ? 'bg-orange-500 text-white shadow-sm'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            {opt.label}
          </button>
        ))}
        <span className="ml-auto text-xs text-gray-400">
          {filteredDomains.length} domain{filteredDomains.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Add New Form */}
      <AnimatePresence>
        {showAdd && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden mb-4"
          >
            <div className="bg-orange-50 border border-orange-200 rounded-xl p-4 space-y-3">
              <h3 className="text-sm font-semibold text-gray-800">New Domain</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  placeholder="Domain name (e.g. Web Development)"
                  className="h-10 px-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200 focus:border-orange-400"
                  onKeyDown={e => e.key === 'Enter' && handleAdd()}
                />
                <select
                  value={newSessionType}
                  onChange={e => setNewSessionType(e.target.value)}
                  className="h-10 px-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200"
                >
                  <option value="BOTH">Both (Live & Recorded)</option>
                  <option value="LIVE">Live Only</option>
                  <option value="RECORDED">Recorded Only</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleAdd}
                  disabled={saving || !newName.trim()}
                  className="h-9 px-4 bg-orange-500 text-white text-sm font-medium rounded-lg hover:bg-orange-600 disabled:opacity-50 transition-all flex items-center gap-1.5"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  Save
                </button>
                <button onClick={() => { setShowAdd(false); setNewName('') }} className="h-9 px-3 text-sm text-gray-600 hover:bg-gray-100 rounded-lg transition-colors">
                  Cancel
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Domains List */}
      <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <AdyapanLoader message="Loading domains" />
          </div>
        ) : filteredDomains.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <p className="text-sm">
              {domains.length === 0
                ? 'No domains yet. Add one to get started.'
                : 'No domains match the selected filter.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {paginatedDomains.map((domain, index) => {
              const globalIndex = (currentPage - 1) * ITEMS_PER_PAGE + index + 1
              return (
                <div key={domain.id} className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50/60 transition-colors">
                  {/* Numbering */}
                  <span className="w-6 text-xs font-medium text-gray-400 text-right flex-shrink-0">
                    {globalIndex}.
                  </span>
                  <GripVertical className="w-4 h-4 text-gray-300 flex-shrink-0" />

                  {editingId === domain.id ? (
                    /* Editing Mode */
                    <div className="flex-1 flex items-center gap-2 flex-wrap">
                      <input
                        type="text"
                        value={editName}
                        onChange={e => setEditName(e.target.value)}
                        className="h-9 px-3 rounded-lg border border-orange-300 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200 flex-1 min-w-[150px]"
                        onKeyDown={e => e.key === 'Enter' && handleEdit(domain.id)}
                        autoFocus
                      />
                      <select
                        value={editSessionType}
                        onChange={e => setEditSessionType(e.target.value)}
                        className="h-9 px-2 rounded-lg border border-gray-200 text-xs focus:outline-none"
                      >
                        <option value="BOTH">Both</option>
                        <option value="LIVE">Live</option>
                        <option value="RECORDED">Recorded</option>
                      </select>
                      <button onClick={() => handleEdit(domain.id)} disabled={saving} className="p-1.5 rounded-lg bg-green-500 text-white hover:bg-green-600 disabled:opacity-50">
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => setEditingId(null)} className="p-1.5 rounded-lg hover:bg-gray-200">
                        <X className="w-3.5 h-3.5 text-gray-500" />
                      </button>
                    </div>
                  ) : (
                    /* Display Mode */
                    <>
                      <div className="flex-1 min-w-0">
                        <span className={`text-sm font-medium ${domain.isActive ? 'text-gray-900' : 'text-gray-400 line-through'}`}>
                          {domain.name}
                        </span>
                      </div>
                      {sessionBadge(domain.sessionType)}
                      <button
                        onClick={() => toggleActive(domain.id, domain.isActive)}
                        className={`px-2 py-0.5 rounded-md text-xs font-medium transition-colors ${
                          domain.isActive ? 'bg-green-100 text-green-700 hover:bg-green-200' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                        }`}
                      >
                        {domain.isActive ? 'Active' : 'Inactive'}
                      </button>
                      <button onClick={() => startEdit(domain)} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors">
                        <Pencil className="w-3.5 h-3.5 text-gray-500" />
                      </button>
                      <button
                        onClick={() => handleDelete(domain.id)}
                        disabled={deletingId === domain.id}
                        className="p-1.5 rounded-lg hover:bg-red-50 transition-colors disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-red-500" />
                      </button>
                    </>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {/* Pagination */}
        {!loading && totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 bg-gray-50/50">
            <span className="text-xs text-gray-500">
              Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1}–{Math.min(currentPage * ITEMS_PER_PAGE, filteredDomains.length)} of {filteredDomains.length}
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-lg hover:bg-gray-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-4 h-4 text-gray-600" />
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                <button
                  key={page}
                  onClick={() => setCurrentPage(page)}
                  className={`w-7 h-7 rounded-lg text-xs font-medium transition-colors ${
                    currentPage === page
                      ? 'bg-orange-500 text-white'
                      : 'text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {page}
                </button>
              ))}
              <button
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-lg hover:bg-gray-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight className="w-4 h-4 text-gray-600" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="mt-4 p-3 bg-blue-50 border border-blue-100 rounded-xl">
        <p className="text-xs text-blue-700">
          <strong>Session Type:</strong> &quot;Both&quot; shows in both Live and Recorded dropdowns. &quot;Live&quot; shows only in Live dropdown. &quot;Recorded&quot; shows only in Recorded dropdown. Inactive domains won&apos;t appear in the student form.
        </p>
      </div>
    </div>
  )
}
