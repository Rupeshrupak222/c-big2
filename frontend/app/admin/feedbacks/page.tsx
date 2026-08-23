'use client'

import React, { useState, useEffect, useMemo } from 'react'
import { Star, RefreshCw, Search, ChevronRight, X, Phone, BookOpen, AlertTriangle, Trophy, CheckCircle } from 'lucide-react'
import { authFetch } from '@/lib/auth'
import { Badge } from '@/components/ui/badge'
import { AdyapanLoader } from '@/components/ui/adyapan-loader'

interface Feedback {
  id: string
  enrollmentId: string
  studentName: string
  studentMobile: string
  courseName: string
  pocName: string
  pocEmail: string
  rating: number
  feedbackText: string
  category: string
  givenBy: string
  givenByEmail: string
  readByPoc: boolean
  createdAt: string
}

interface PocGroup {
  pocName: string
  feedbacks: Feedback[]
  avgRating: number
  totalFeedbacks: number
  positive: number
  negative: number
}

function StarDisplay({ rating, size = 'sm' }: { rating: number; size?: 'sm' | 'lg' }) {
  const sz = size === 'lg' ? 'w-5 h-5' : 'w-3.5 h-3.5'
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map(s => (
        <Star key={s} className={`${sz} ${s <= rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-200'}`} />
      ))}
    </div>
  )
}

function RatingBar({ label, count, total, color }: { label: string; count: number; total: number; color: string }) {
  const pct = total > 0 ? (count / total) * 100 : 0
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-gray-500 w-6">{label}★</span>
      <div className="flex-1 h-2.5 bg-gray-100 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-gray-500 w-5 text-right">{count}</span>
    </div>
  )
}

export default function AdminFeedbacksPage() {
  const [feedbacks, setFeedbacks] = useState<Feedback[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [ratingFilter, setRatingFilter] = useState('all')
  const [selectedPoc, setSelectedPoc] = useState<PocGroup | null>(null)
  const [lowRatingAlert, setLowRatingAlert] = useState<Feedback | null>(null)
  const [dismissedAlerts, setDismissedAlerts] = useState<Set<string>>(new Set())

  async function loadFeedbacks() {
    setLoading(true)
    try {
      const res = await authFetch('/admin/feedbacks')
      const data = await res.json()
      if (data.success) setFeedbacks(data.feedbacks || [])
    } catch { /* ignore */ }
    finally { setLoading(false) }
  }

  useEffect(() => { loadFeedbacks() }, [])

  // Show low rating alert popup on load
  useEffect(() => {
    const lowRated = feedbacks.find(f => f.rating < 4 && !dismissedAlerts.has(f.id))
    if (lowRated) setLowRatingAlert(lowRated)
    else setLowRatingAlert(null)
  }, [feedbacks, dismissedAlerts])

  function dismissAlert(id: string) {
    setDismissedAlerts(prev => { const next = new Set(prev); next.add(id); return next })
    setLowRatingAlert(null)
  }

  // Group feedbacks by POC
  const pocGroups: PocGroup[] = useMemo(() => {
    const map: Record<string, Feedback[]> = {}
    feedbacks.forEach(f => {
      const key = f.pocName || 'Unknown'
      if (!map[key]) map[key] = []
      map[key].push(f)
    })
    return Object.entries(map).map(([pocName, fbs]) => ({
      pocName,
      feedbacks: fbs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
      avgRating: fbs.length ? Number((fbs.reduce((s, f) => s + f.rating, 0) / fbs.length).toFixed(1)) : 0,
      totalFeedbacks: fbs.length,
      positive: fbs.filter(f => f.rating >= 4).length,
      negative: fbs.filter(f => f.rating <= 2).length,
    })).sort((a, b) => b.avgRating - a.avgRating)
  }, [feedbacks])

  // Filter by rating
  const filteredGroups = pocGroups.filter(g => {
    const matchSearch = !search || g.pocName.toLowerCase().includes(search.toLowerCase())
    if (ratingFilter === 'all') return matchSearch
    const targetRating = Number(ratingFilter)
    return matchSearch && g.feedbacks.some(f => f.rating === targetRating)
  })

  const [page, setPage] = useState(1)
  const PAGE_SIZE = 10

  useEffect(() => { setPage(1) }, [search, ratingFilter])

  const paginatedGroups = filteredGroups.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  // Top Performers (avg >= 4)
  const topPerformers = pocGroups.filter(g => g.avgRating >= 4 && g.totalFeedbacks > 0).slice(0, 5)

  // Overall stats
  const avgRating = feedbacks.length ? (feedbacks.reduce((s, f) => s + f.rating, 0) / feedbacks.length).toFixed(1) : '—'
  const totalPositive = feedbacks.filter(f => f.rating >= 4).length
  const totalNegative = feedbacks.filter(f => f.rating < 3).length

  return (
    <div className="p-4 sm:p-6 space-y-6">
      {/* Low Rating Alert Popup */}
      {lowRatingAlert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 border-2 border-red-200">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <h3 className="font-bold text-red-700">Low Rating Alert</h3>
                <p className="text-xs text-red-500">Review is below 4 stars</p>
              </div>
            </div>
            <div className="bg-red-50 border border-red-100 rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-gray-900">{lowRatingAlert.studentName}</p>
                <StarDisplay rating={lowRatingAlert.rating} />
              </div>
              <p className="text-xs text-gray-600 flex items-center gap-1"><Phone className="w-3 h-3" />{lowRatingAlert.studentMobile}</p>
              <p className="text-xs text-gray-600 flex items-center gap-1"><BookOpen className="w-3 h-3" />{lowRatingAlert.courseName}</p>
              <div className="border-t border-red-100 pt-2 mt-2">
                <p className="text-xs text-gray-500">POC: <span className="font-bold text-red-700">{lowRatingAlert.pocName}</span></p>
                <p className="text-xs text-gray-500">Category: {lowRatingAlert.category}</p>
                {lowRatingAlert.feedbackText && <p className="text-xs italic text-gray-600 mt-1">"{lowRatingAlert.feedbackText}"</p>}
              </div>
            </div>
            <button
              onClick={() => dismissAlert(lowRatingAlert.id)}
              className="w-full mt-4 bg-red-600 hover:bg-red-700 text-white rounded-xl py-2.5 text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <CheckCircle className="w-4 h-4" /> Mark as Read
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Student Feedbacks</h1>
          <p className="text-sm text-gray-500 mt-0.5">POC-wise performance ratings from Operations team.</p>
        </div>
        <button onClick={loadFeedbacks} className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm font-medium text-gray-600 hover:text-orange-600 transition-all">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {/* Overall Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-gray-200 rounded-2xl p-4 text-center">
          <p className="text-3xl font-bold text-yellow-500">{avgRating}</p>
          <p className="text-xs text-gray-400 mt-1">Avg Rating</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl p-4 text-center">
          <p className="text-3xl font-bold text-gray-900">{feedbacks.length}</p>
          <p className="text-xs text-gray-400 mt-1">Total Reviews</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl p-4 text-center">
          <p className="text-3xl font-bold text-emerald-600">{totalPositive}</p>
          <p className="text-xs text-gray-400 mt-1">Positive (4-5★)</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl p-4 text-center">
          <p className="text-3xl font-bold text-red-500">{totalNegative}</p>
          <p className="text-xs text-gray-400 mt-1">Needs Work (1-2★)</p>
        </div>
      </div>

      {/* Top Performers */}
      {topPerformers.length > 0 && (
        <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <Trophy className="w-5 h-5 text-amber-600" />
            <h2 className="text-sm font-bold text-amber-900">Top Performers</h2>
          </div>
          <div className="flex flex-wrap gap-3">
            {topPerformers.map((p, i) => (
              <div key={p.pocName} className="flex items-center gap-2 bg-white border border-amber-200 rounded-xl px-3 py-2">
                <span className="text-xs font-bold text-amber-600">#{i + 1}</span>
                <span className="text-sm font-semibold text-gray-900">{p.pocName}</span>
                <StarDisplay rating={Math.round(p.avgRating)} />
                <span className="text-xs font-bold text-gray-600">{p.avgRating}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search + Rating Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search POC name..."
            className="w-full pl-9 pr-3 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-400 bg-white"
          />
        </div>
        <div className="flex gap-1.5">
          {['all', '5', '4', '3', '2', '1'].map(r => (
            <button key={r} onClick={() => setRatingFilter(r)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${ratingFilter === r ? 'bg-orange-500 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
              {r === 'all' ? 'All' : `${r}★`}
            </button>
          ))}
        </div>
      </div>

      {/* POC Cards */}
      {loading ? (
        <div className="flex items-center justify-center py-20"><AdyapanLoader message="Loading feedbacks" /></div>
      ) : filteredGroups.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <Star className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">No feedbacks found</p>
        </div>
      ) : (
        <>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {paginatedGroups.map(group => {
            const hasLowRating = group.feedbacks.some(f => f.rating < 4)
            return (
              <div
                key={group.pocName}
                onClick={() => setSelectedPoc(group)}
                className={`bg-white border rounded-2xl p-5 hover:shadow-lg transition-all cursor-pointer group ${hasLowRating ? 'border-red-200 bg-red-50/30' : 'border-gray-200 hover:border-orange-200'}`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className={`text-base font-bold group-hover:text-orange-600 transition-colors ${hasLowRating ? 'text-red-700' : 'text-gray-900'}`}>{group.pocName}</h3>
                    <p className="text-xs text-gray-400 mt-0.5">{group.totalFeedbacks} review{group.totalFeedbacks !== 1 ? 's' : ''}</p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-300 group-hover:text-orange-500 transition-colors" />
                </div>
                <div className="flex items-center gap-3 mt-3">
                  <StarDisplay rating={Math.round(group.avgRating)} />
                  <span className="text-sm font-bold text-gray-700">{group.avgRating}</span>
                </div>
                <div className="flex gap-2 mt-3">
                  {group.positive > 0 && <Badge className="text-[10px] border-0 bg-emerald-50 text-emerald-700">{group.positive} positive</Badge>}
                  {group.negative > 0 && <Badge className="text-[10px] border-0 bg-red-50 text-red-700">{group.negative} needs work</Badge>}
                  {hasLowRating && <Badge className="text-[10px] border-0 bg-red-100 text-red-700">⚠ Low Rating</Badge>}
                </div>
              </div>
            )
          })}
        </div>
        {filteredGroups.length > PAGE_SIZE && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 text-xs text-gray-500 mt-4">
            <span>Showing {(page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, filteredGroups.length)} of {filteredGroups.length}</span>
            <div className="flex gap-1">
              <button className="px-3 py-1.5 rounded-md border border-gray-200 disabled:opacity-50" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Prev</button>
              <span className="px-3 py-1.5 text-gray-700 font-medium">{page} / {Math.ceil(filteredGroups.length / PAGE_SIZE)}</span>
              <button className="px-3 py-1.5 rounded-md border border-gray-200 disabled:opacity-50" disabled={page >= Math.ceil(filteredGroups.length / PAGE_SIZE)} onClick={() => setPage(p => p + 1)}>Next</button>
            </div>
          </div>
        )}
        </>
      )}

      {/* POC Detail Modal */}
      {selectedPoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setSelectedPoc(null)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden">
            <div className="bg-gradient-to-br from-orange-500 to-orange-600 px-6 py-5 text-white flex-shrink-0">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold">{selectedPoc.pocName}</h2>
                  <p className="text-orange-100 text-sm">{selectedPoc.totalFeedbacks} review{selectedPoc.totalFeedbacks !== 1 ? 's' : ''} · Avg {selectedPoc.avgRating}★</p>
                </div>
                <button onClick={() => setSelectedPoc(null)} className="p-1.5 rounded-lg hover:bg-white/20"><X className="w-5 h-5" /></button>
              </div>
            </div>

            <div className="px-6 py-4 border-b border-gray-100 flex-shrink-0">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-3">Rating Distribution</p>
              <div className="space-y-1.5">
                {[5, 4, 3, 2, 1].map(r => (
                  <RatingBar
                    key={r}
                    label={String(r)}
                    count={selectedPoc.feedbacks.filter(f => f.rating === r).length}
                    total={selectedPoc.totalFeedbacks}
                    color={r >= 4 ? 'bg-emerald-500' : r === 3 ? 'bg-yellow-500' : 'bg-red-500'}
                  />
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-3">Student Reviews</p>
              <div className="space-y-3">
                {selectedPoc.feedbacks.map(f => (
                  <div key={f.id} className={`border rounded-xl p-4 ${f.rating < 4 ? 'border-red-200 bg-red-50/50' : 'border-gray-100'}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1">
                        <p className="text-sm font-bold text-gray-900">{f.studentName}</p>
                        <div className="flex items-center gap-3 mt-0.5 text-xs text-gray-500">
                          <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{f.studentMobile}</span>
                          <span className="flex items-center gap-1"><BookOpen className="w-3 h-3" />{f.courseName}</span>
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <StarDisplay rating={f.rating} />
                        <p className="text-[10px] text-gray-400 mt-1">
                          {f.createdAt ? new Date(f.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : ''}
                        </p>
                      </div>
                    </div>
                    {f.feedbackText && (
                      <p className="mt-2 text-xs text-gray-600 italic bg-gray-50 rounded-lg p-2">"{f.feedbackText}"</p>
                    )}
                    <div className="flex items-center gap-2 mt-2">
                      <Badge className="text-[9px] border-0 bg-gray-100 text-gray-600">{f.category}</Badge>
                      {f.rating < 4 && <Badge className="text-[9px] border-0 bg-red-100 text-red-700">Below Standard</Badge>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
