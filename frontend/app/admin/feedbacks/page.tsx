'use client'

import React, { useState, useEffect } from 'react'
import { Star, RefreshCw, Search, ChevronRight, X, Phone, BookOpen } from 'lucide-react'
import { authFetch } from '@/lib/auth'
import { Badge } from '@/components/ui/badge'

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
  const [selectedPoc, setSelectedPoc] = useState<PocGroup | null>(null)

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

  // Group feedbacks by POC
  const pocGroups: PocGroup[] = React.useMemo(() => {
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

  const filteredGroups = pocGroups.filter(g =>
    !search || g.pocName.toLowerCase().includes(search.toLowerCase())
  )

  // Overall stats
  const avgRating = feedbacks.length ? (feedbacks.reduce((s, f) => s + f.rating, 0) / feedbacks.length).toFixed(1) : '—'
  const totalPositive = feedbacks.filter(f => f.rating >= 4).length
  const totalNegative = feedbacks.filter(f => f.rating <= 2).length

  return (
    <div className="p-4 sm:p-6 space-y-6">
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

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search POC name..."
          className="w-full pl-9 pr-3 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-400 bg-white"
        />
      </div>

      {/* POC Cards */}
      {loading ? (
        <div className="flex items-center justify-center py-20"><RefreshCw className="w-6 h-6 animate-spin text-orange-500" /></div>
      ) : filteredGroups.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <Star className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">No feedbacks found</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredGroups.map(group => (
            <div
              key={group.pocName}
              onClick={() => setSelectedPoc(group)}
              className="bg-white border border-gray-200 rounded-2xl p-5 hover:shadow-lg hover:border-orange-200 transition-all cursor-pointer group"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-base font-bold text-gray-900 group-hover:text-orange-600 transition-colors">{group.pocName}</h3>
                  <p className="text-xs text-gray-400 mt-0.5">{group.totalFeedbacks} review{group.totalFeedbacks !== 1 ? 's' : ''}</p>
                </div>
                <ChevronRight className="w-5 h-5 text-gray-300 group-hover:text-orange-500 transition-colors" />
              </div>
              <div className="flex items-center gap-3 mt-3">
                <div className="flex items-center gap-1">
                  <StarDisplay rating={Math.round(group.avgRating)} />
                  <span className="text-sm font-bold text-gray-700 ml-1">{group.avgRating}</span>
                </div>
              </div>
              <div className="flex gap-2 mt-3">
                {group.positive > 0 && <Badge className="text-[10px] border-0 bg-emerald-50 text-emerald-700">{group.positive} positive</Badge>}
                {group.negative > 0 && <Badge className="text-[10px] border-0 bg-red-50 text-red-700">{group.negative} needs work</Badge>}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* POC Detail Modal */}
      {selectedPoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setSelectedPoc(null)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden">
            {/* Header */}
            <div className="bg-gradient-to-br from-orange-500 to-orange-600 px-6 py-5 text-white flex-shrink-0">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold">{selectedPoc.pocName}</h2>
                  <p className="text-orange-100 text-sm">{selectedPoc.totalFeedbacks} review{selectedPoc.totalFeedbacks !== 1 ? 's' : ''} · Avg {selectedPoc.avgRating}★</p>
                </div>
                <button onClick={() => setSelectedPoc(null)} className="p-1.5 rounded-lg hover:bg-white/20"><X className="w-5 h-5" /></button>
              </div>
            </div>

            {/* Rating Distribution */}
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

            {/* Feedback List */}
            <div className="flex-1 overflow-y-auto px-6 py-4">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-3">Student Reviews</p>
              <div className="space-y-3">
                {selectedPoc.feedbacks.map(f => (
                  <div key={f.id} className="border border-gray-100 rounded-xl p-4">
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
                      <span className={`text-[9px] font-bold ${f.readByPoc ? 'text-emerald-500' : 'text-yellow-500'}`}>{f.readByPoc ? '✓ Read by POC' : 'Unread'}</span>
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
