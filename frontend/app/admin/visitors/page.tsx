'use client'

import React, { useMemo, useState } from 'react'
import { Eye, Search, Monitor, Chrome, Globe, Calendar, Filter } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import {
  HRPageHeader,
  HRDataState,
  HRTable,
  HRTh,
  HRTd,
  HRStatus,
  formatDate,
  formatTime,
  hrInputClass,
} from '@/components/hr/hr-ui'
import { useVisitorStats, useVisitorList, useVisitorDetail, useVisitorFilterOptions } from '@/lib/use-visitor-data'
import { VisitorQueryParams } from '@/lib/visitor-api'
import { motion } from 'framer-motion'

// ── Stat Card ─────────────────────────────────────────────────────────────────

function StatCard({ title, value, icon: Icon, color }: { title: string; value: string | number; icon: React.ElementType; color: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-5 hover:shadow-md transition-all overflow-hidden"
    >
      <div className={`absolute top-0 left-0 right-0 h-1 ${color}`} />
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">{title}</p>
        <div className="w-9 h-9 rounded-xl bg-gray-50 dark:bg-gray-800 flex items-center justify-center">
          <Icon className="w-5 h-5 text-gray-500" />
        </div>
      </div>
      <p className="text-2xl font-bold text-gray-900 dark:text-white">{value}</p>
    </motion.div>
  )
}

// ── Detail Modal ──────────────────────────────────────────────────────────────

function VisitorDetailModal({ sessionId, onClose }: { sessionId: string | null; onClose: () => void }) {
  const { visitor, loading } = useVisitorDetail(sessionId)

  if (!sessionId) return null

  return (
    <Modal open={Boolean(sessionId)} onClose={onClose} title="Visitor Details" size="xl">
      {loading && <div className="flex items-center justify-center py-12"><div className="h-8 w-8 animate-spin rounded-full border-4 border-orange-500 border-t-transparent" /></div>}
      {!loading && visitor && (
        <div className="space-y-6">
          {/* Basic Info */}
          <div>
            <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wide mb-3">Basic Information</h3>
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
              {[
                ['Visitor ID', visitor.sessionId],
                ['Name', visitor.name || '—'],
                ['Email', visitor.email || '—'],
                ['Phone', visitor.phone || '—'],
                ['Source Website', visitor.sourceWebsite || '—'],
                ['Device', visitor.deviceType || '—'],
                ['Browser', visitor.browser || '—'],
                ['OS', visitor.os || '—'],
                ['Country', visitor.country || '—'],
                ['City', visitor.city || '—'],
                ['IP Address', visitor.ipAddress || '—'],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl bg-gray-50 dark:bg-gray-800 p-3">
                  <p className="text-xs font-semibold uppercase text-gray-400">{label}</p>
                  <p className="mt-1 text-sm font-semibold text-gray-800 dark:text-gray-200 break-all">{value}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Activity Summary */}
          <div>
            <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wide mb-3">Website Activity</h3>
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
              {([
                ['Status', visitor.isOnline ? 'ONLINE' : 'OFFLINE', 'status'],
                ['First Visit', formatDate(visitor.firstVisit), 'text'],
                ['Last Visit', formatDate(visitor.lastVisit), 'text'],
                ['Entry Page', visitor.entryPage, 'text'],
                ['Exit Page', visitor.exitPage, 'text'],
                ['Total Visits', String(visitor.totalVisits), 'text'],
                ['Pages Viewed', String(visitor.pagesViewed), 'text'],
                ['Total Duration', `${Math.floor(visitor.totalDuration / 60)}m ${visitor.totalDuration % 60}s`, 'text'],
              ] as [string, string, string][]).map(([label, value, type]) => (
                <div key={label} className="rounded-xl bg-gray-50 dark:bg-gray-800 p-3">
                  <p className="text-xs font-semibold uppercase text-gray-400">{label}</p>
                  <p className="mt-1 text-sm font-semibold text-gray-800 dark:text-gray-200">
                    {type === 'status' ? <HRStatus value={value} /> : value}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Page History */}
          <div>
            <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wide mb-3">Page Visit History</h3>
            <div className="max-h-64 overflow-y-auto rounded-xl border border-gray-200 dark:border-gray-700">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 dark:bg-gray-800 sticky top-0">
                  <tr>
                    <th className="px-3 py-2 text-left text-xs font-semibold text-gray-500 uppercase">Page</th>
                    <th className="px-3 py-2 text-left text-xs font-semibold text-gray-500 uppercase">Time</th>
                    <th className="px-3 py-2 text-left text-xs font-semibold text-gray-500 uppercase">Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {visitor.pageHistory.map((ph, idx) => (
                    <tr key={ph.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                      <td className="px-3 py-2 text-gray-800 dark:text-gray-200 break-all">{ph.page}</td>
                      <td className="px-3 py-2 text-gray-600 dark:text-gray-400 whitespace-nowrap">{formatTime(ph.visitedAt)}</td>
                      <td className="px-3 py-2 text-gray-600 dark:text-gray-400">{ph.duration ? `${ph.duration}s` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function AdminVisitorsPage() {
  const { stats, loading: statsLoading, reload: reloadStats } = useVisitorStats()
  const { options } = useVisitorFilterOptions()

  // Query state
  const [search, setSearch] = useState('')
  const [searchName, setSearchName] = useState('')
  const [searchEmail, setSearchEmail] = useState('')
  const [searchPhone, setSearchPhone] = useState('')
  const [filter, setFilter] = useState<VisitorQueryParams['filter']>('')
  const [country, setCountry] = useState('')
  const [device, setDevice] = useState('')
  const [browser, setBrowser] = useState('')
  const [sourceWebsite, setSourceWebsite] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize] = useState(25)
  const [sortBy, setSortBy] = useState<'lastVisit' | 'firstVisit' | 'totalVisits' | 'pagesViewed'>('lastVisit')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false)

  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null)

  const params = useMemo<VisitorQueryParams>(
    () => ({
      search,
      searchName,
      searchEmail,
      searchPhone,
      filter,
      country,
      device,
      browser,
      sourceWebsite,
      page,
      pageSize,
      sortBy,
      sortDir,
    }),
    [search, searchName, searchEmail, searchPhone, filter, country, device, browser, sourceWebsite, page, pageSize, sortBy, sortDir]
  )

  const { visitors, pagination, loading, error, reload } = useVisitorList(params)

  const statCards = [
    { title: 'Total Visitors', value: statsLoading ? '...' : (stats?.totalVisitors || 0).toLocaleString(), icon: Globe, color: 'bg-gradient-to-r from-blue-400 to-blue-500' },
    { title: 'Active Visitors', value: statsLoading ? '...' : (stats?.activeVisitors || 0).toLocaleString(), icon: Monitor, color: 'bg-gradient-to-r from-green-400 to-green-500' },
    { title: "Today's Visitors", value: statsLoading ? '...' : (stats?.todayVisitors || 0).toLocaleString(), icon: Calendar, color: 'bg-gradient-to-r from-purple-400 to-purple-500' },
    { title: 'Returning Visitors', value: statsLoading ? '...' : (stats?.returningVisitors || 0).toLocaleString(), icon: Chrome, color: 'bg-gradient-to-r from-orange-400 to-orange-500' },
  ]

  function resetFilters() {
    setSearch('')
    setSearchName('')
    setSearchEmail('')
    setSearchPhone('')
    setFilter('')
    setCountry('')
    setDevice('')
    setBrowser('')
    setSourceWebsite('')
    setPage(1)
  }

  return (
    <div className="p-6 space-y-6">
      <HRPageHeader title="Website Visitors" description="Track and analyze website visitor behavior" onRefresh={() => { reloadStats(); reload() }} />

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {statCards.map((s, i) => <StatCard key={s.title} {...s} />)}
      </div>

      {/* Filters */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1) }}
              placeholder="Search by name, email, phone, or visitor ID..."
              className={`${hrInputClass} pl-9`}
            />
          </div>
          <select value={filter} onChange={e => { setFilter(e.target.value as any); setPage(1) }} className={`${hrInputClass} w-full sm:w-48`}>
            <option value="">All Time</option>
            <option value="today">Today</option>
            <option value="7days">Last 7 Days</option>
            <option value="30days">Last 30 Days</option>
            <option value="new">New Visitors</option>
            <option value="returning">Returning Visitors</option>
          </select>
          <Button variant="outline" size="sm" onClick={() => setShowAdvancedFilters(v => !v)}>
            <Filter className="mr-2 h-4 w-4" />
            {showAdvancedFilters ? 'Hide Filters' : 'More Filters'}
          </Button>
          {(search || filter || searchName || searchEmail || searchPhone || country || device || browser || sourceWebsite) && (
            <Button variant="outline" size="sm" onClick={resetFilters}>Clear All</Button>
          )}
        </div>

        {showAdvancedFilters && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="grid gap-3 sm:grid-cols-3 lg:grid-cols-7 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4">
            <input value={searchName} onChange={e => { setSearchName(e.target.value); setPage(1) }} placeholder="Name" className={hrInputClass} />
            <input value={searchEmail} onChange={e => { setSearchEmail(e.target.value); setPage(1) }} placeholder="Email" className={hrInputClass} />
            <input value={searchPhone} onChange={e => { setSearchPhone(e.target.value); setPage(1) }} placeholder="Phone" className={hrInputClass} />
            <select value={sourceWebsite} onChange={e => { setSourceWebsite(e.target.value); setPage(1) }} className={hrInputClass}>
              <option value="">All Websites</option>
              {options.sources.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <select value={country} onChange={e => { setCountry(e.target.value); setPage(1) }} className={hrInputClass}>
              <option value="">All Countries</option>
              {options.countries.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={device} onChange={e => { setDevice(e.target.value); setPage(1) }} className={hrInputClass}>
              <option value="">All Devices</option>
              {options.devices.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
            <select value={browser} onChange={e => { setBrowser(e.target.value); setPage(1) }} className={hrInputClass}>
              <option value="">All Browsers</option>
              {options.browsers.map(b => <option key={b} value={b}>{b}</option>)}
            </select>
          </motion.div>
        )}
      </div>

      {/* Table */}
      <HRDataState loading={loading} error={error} empty={visitors.length === 0} emptyLabel="No visitors found." onRetry={reload}>
        <HRTable>
          <thead>
            <tr>
              <HRTh>Visitor</HRTh>
              <HRTh>Source Website</HRTh>
              <HRTh>Status</HRTh>
              <HRTh>First Visit</HRTh>
              <HRTh>Last Visit</HRTh>
              <HRTh>Total Visits</HRTh>
              <HRTh>Pages Viewed</HRTh>
              <HRTh>Device</HRTh>
              <HRTh>Location</HRTh>
              <HRTh>Actions</HRTh>
            </tr>
          </thead>
          <tbody>
            {visitors.map(v => (
              <tr key={v.sessionId} className="border-t border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50">
                <HRTd>
                  <div>
                    <p className="font-semibold text-gray-900 dark:text-white">{v.name || 'Anonymous'}</p>
                    <p className="text-xs text-gray-400">{v.email || v.phone || v.sessionId.slice(0, 8)}</p>
                  </div>
                </HRTd>
                <HRTd>
                  {v.sourceWebsite ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-50 dark:bg-cyan-900/20 px-2.5 py-1 text-xs font-semibold text-cyan-700 dark:text-cyan-300">
                      <Globe className="w-3 h-3" />
                      {v.sourceWebsite}
                    </span>
                  ) : (
                    <span className="text-gray-400 text-xs">—</span>
                  )}
                </HRTd>
                <HRTd><HRStatus value={v.isOnline ? 'ONLINE' : 'OFFLINE'} /></HRTd>
                <HRTd><p className="whitespace-nowrap">{formatDate(v.firstVisit)}</p><p className="text-xs text-gray-400">{formatTime(v.firstVisit)}</p></HRTd>
                <HRTd><p className="whitespace-nowrap">{formatDate(v.lastVisit)}</p><p className="text-xs text-gray-400">{formatTime(v.lastVisit)}</p></HRTd>
                <HRTd><p className="font-semibold">{v.totalVisits}</p></HRTd>
                <HRTd><p className="font-semibold">{v.pagesViewed}</p></HRTd>
                <HRTd><p>{v.deviceType || '—'}</p><p className="text-xs text-gray-400">{v.browser || '—'}</p></HRTd>
                <HRTd><p>{v.country || '—'}</p><p className="text-xs text-gray-400">{v.city || '—'}</p></HRTd>
                <HRTd>
                  <Button size="sm" variant="outline" onClick={() => setSelectedSessionId(v.sessionId)}>
                    <Eye className="mr-1 h-3.5 w-3.5" />View
                  </Button>
                </HRTd>
              </tr>
            ))}
          </tbody>
        </HRTable>

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 px-4 py-3 rounded-b-2xl">
            <p className="text-sm text-gray-500">
              Showing {((pagination.page - 1) * pagination.pageSize) + 1} to {Math.min(pagination.page * pagination.pageSize, pagination.total)} of {pagination.total} visitors
            </p>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={pagination.page === 1} onClick={() => setPage(p => Math.max(1, p - 1))}>Previous</Button>
              <Button size="sm" variant="outline" disabled={pagination.page === pagination.totalPages} onClick={() => setPage(p => p + 1)}>Next</Button>
            </div>
          </div>
        )}
      </HRDataState>

      {/* Visitor Detail Modal */}
      <VisitorDetailModal sessionId={selectedSessionId} onClose={() => setSelectedSessionId(null)} />
    </div>
  )
}
