'use client'

import React, { useState, useEffect } from 'react'
import { Star, RefreshCw, Search } from 'lucide-react'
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

const RATING_COLORS: Record<number, string> = {
  5: 'bg-emerald-50 text-emerald-700',
  4: 'bg-green-50 text-green-700',
  3: 'bg-yellow-50 text-yellow-700',
  2: 'bg-orange-50 text-orange-700',
  1: 'bg-red-50 text-red-700',
}

export default function AdminFeedbacksPage() {
  const [feedbacks, setFeedbacks] = useState<Feedback[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [ratingFilter, setRatingFilter] = useState('all')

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

  const filtered = feedbacks.filter(f => {
    const matchSearch = !search ||
      f.studentName.toLowerCase().includes(search.toLowerCase()) ||
      f.pocName.toLowerCase().includes(search.toLowerCase()) ||
      f.courseName.toLowerCase().includes(search.toLowerCase()) ||
      f.studentMobile.includes(search)
    const matchRating = ratingFilter === 'all' || f.rating === Number(ratingFilter)
    return matchSearch && matchRating
  })

  const avgRating = feedbacks.length ? (feedbacks.reduce((s, f) => s + f.rating, 0) / feedbacks.length).toFixed(1) : '—'
  const positive = feedbacks.filter(f => f.rating >= 4).length
  const negative = feedbacks.filter(f => f.rating <= 2).length

  return (
    <div className="p-4 sm:p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Student Feedbacks</h1>
          <p className="text-sm text-gray-500 mt-0.5">All feedback given by Operations team on POC performance.</p>
        </div>
        <button onClick={loadFeedbacks} className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm font-medium text-gray-600 hover:text-orange-600 transition-all">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-gray-200 rounded-2xl p-4 text-center">
          <p className="text-3xl font-bold text-yellow-500">{avgRating}</p>
          <p className="text-xs text-gray-400 mt-1">Avg Rating</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl p-4 text-center">
          <p className="text-3xl font-bold text-gray-900">{feedbacks.length}</p>
          <p className="text-xs text-gray-400 mt-1">Total Feedbacks</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl p-4 text-center">
          <p className="text-3xl font-bold text-emerald-600">{positive}</p>
          <p className="text-xs text-gray-400 mt-1">Positive (4-5★)</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl p-4 text-center">
          <p className="text-3xl font-bold text-red-500">{negative}</p>
          <p className="text-xs text-gray-400 mt-1">Needs Work (1-2★)</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search student, POC, course..."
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

      {/* Table */}
      {loading ? (
        <div className="flex items-center justify-center py-20"><RefreshCw className="w-6 h-6 animate-spin text-orange-500" /></div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <Star className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">No feedbacks found</p>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  {['Student', 'Phone', 'Course', 'POC', 'Rating', 'Category', 'Comments', 'Given By', 'Date', 'Read'].map(h => (
                    <th key={h} className="py-3 px-4 text-[10px] font-semibold text-gray-500 uppercase text-left whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.map(f => (
                  <tr key={f.id} className="hover:bg-gray-50/50">
                    <td className="py-3 px-4 text-sm font-medium text-gray-900">{f.studentName}</td>
                    <td className="py-3 px-4 text-xs text-gray-600">{f.studentMobile}</td>
                    <td className="py-3 px-4 text-xs text-gray-600">{f.courseName}</td>
                    <td className="py-3 px-4 text-sm font-medium text-gray-700">{f.pocName}</td>
                    <td className="py-3 px-4">
                      <Badge className={`text-xs border-0 ${RATING_COLORS[f.rating] || ''}`}>
                        {'★'.repeat(f.rating)} {f.rating}/5
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-xs text-gray-600">{f.category}</td>
                    <td className="py-3 px-4 text-xs text-gray-500 max-w-[200px] truncate">{f.feedbackText || '—'}</td>
                    <td className="py-3 px-4 text-xs text-gray-500">{f.givenBy}</td>
                    <td className="py-3 px-4 text-xs text-gray-400">{f.createdAt ? new Date(f.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '—'}</td>
                    <td className="py-3 px-4">
                      <span className={`text-[10px] font-bold ${f.readByPoc ? 'text-emerald-600' : 'text-yellow-600'}`}>
                        {f.readByPoc ? '✓ Read' : 'Unread'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
