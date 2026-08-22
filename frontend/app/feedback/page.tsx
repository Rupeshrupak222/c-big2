'use client'
import React, { useState, useEffect, useCallback } from 'react'
import { Star, RefreshCw, CheckCircle2, MessageSquare, Phone, User, TrendingUp, Award, X, Users } from 'lucide-react'
import { AdyapanLoader } from '@/components/ui/adyapan-loader'
import { cn } from '@/lib/utils'
import { authFetch, getAuthRole } from '@/lib/auth'
import { getProfile } from '@/lib/profile-store'
import { Button } from '@/components/ui/button'

interface Feedback {
  id: string
  enrollment_id: string
  student_name: string
  student_mobile: string
  course_name: string
  poc_name: string
  poc_email: string
  rating: number
  feedback_text: string
  category: string
  given_by: string
  given_by_email: string
  read_by_poc: boolean
  created_at: string
}

function StarDisplay({ rating, size = 'sm' }: { rating: number; size?: 'sm' | 'lg' }) {
  const sz = size === 'lg' ? 'w-6 h-6' : 'w-4 h-4'
  return (
    <div className="flex items-center gap-0.5">
      {[1,2,3,4,5].map(s => (
        <Star key={s} className={cn(sz, s <= rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-200 fill-gray-100')} />
      ))}
    </div>
  )
}

function fmtDate(d: string) {
  return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

const RATING_LABELS: Record<number, { label: string; cls: string }> = {
  5: { label: 'Excellent', cls: 'text-green-700 bg-green-50 border-green-200' },
  4: { label: 'Good',      cls: 'text-blue-700 bg-blue-50 border-blue-200' },
  3: { label: 'Average',   cls: 'text-yellow-700 bg-yellow-50 border-yellow-200' },
  2: { label: 'Poor',      cls: 'text-orange-700 bg-orange-50 border-orange-200' },
  1: { label: 'Very Poor', cls: 'text-red-700 bg-red-50 border-red-200' },
}

export default function FeedbackPage() {
  const [feedbacks, setFeedbacks] = useState<Feedback[]>([])
  const [teamFeedbacks, setTeamFeedbacks] = useState<Feedback[]>([])
  const [loading, setLoading]     = useState(true)
  const [profile, setProfile]     = useState<{ name: string; email: string } | null>(null)
  const [selected, setSelected]   = useState<Feedback | null>(null)
  const [tab, setTab]             = useState<'my' | 'team'>('my')
  const [isTeamLead, setIsTeamLead] = useState(false)

  useEffect(() => {
    const p = getProfile()
    if (p.name || p.email) setProfile({ name: p.name || '', email: p.email || '' })
    const role = getAuthRole()
    if (role === 'teamlead') setIsTeamLead(true)
  }, [])

  const fetchFeedbacks = useCallback(async () => {
    if (!profile?.name) return
    setLoading(true)
    try {
      const res = await authFetch(`/feedback/my?pocName=${encodeURIComponent(profile.name)}`)
      const data = await res.json()
      if (data.success) {
        setFeedbacks(data.feedbacks || [])
        // Mark unread as read
        const unread = (data.feedbacks || []).filter((f: any) => !f.read_by_poc)
        for (const f of unread) {
          authFetch(`/feedback/${f.id}/read`, { method: 'PATCH' }).catch(() => {})
        }
      }
      // Also fetch team feedback if TL
      if (isTeamLead) {
        const teamRes = await authFetch('/feedback/team')
        const teamData = await teamRes.json()
        if (teamData.success) setTeamFeedbacks(teamData.feedbacks || [])
      }
    } catch { /* silently ignore */ }
    finally { setLoading(false) }
  }, [profile?.name, isTeamLead])

  useEffect(() => { if (profile) fetchFeedbacks() }, [profile, fetchFeedbacks])

  // Stats — based on active tab
  const activeFeedbacks = tab === 'team' ? teamFeedbacks : feedbacks
  const avg   = activeFeedbacks.length ? (activeFeedbacks.reduce((s,f) => s + f.rating, 0) / activeFeedbacks.length).toFixed(1) : '—'
  const total = activeFeedbacks.length
  const unread = activeFeedbacks.filter(f => !f.read_by_poc).length
  const dist: Record<number, number> = { 5:0, 4:0, 3:0, 2:0, 1:0 }
  activeFeedbacks.forEach(f => { dist[f.rating] = (dist[f.rating] || 0) + 1 })

  return (
    <div className="p-4 sm:p-6 max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Star className="w-6 h-6 text-yellow-500 fill-yellow-400" /> {tab === 'team' ? 'Team Feedback' : 'My Feedback'}
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {tab === 'team' ? 'Ratings for your team members from Operations.' : 'Ratings from Operations team on your student conversions.'}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchFeedbacks} disabled={loading} className="gap-2">
          <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} /> Refresh
        </Button>
      </div>

      {/* Tabs for Team Leader */}
      {isTeamLead && (
        <div className="flex gap-1 bg-gray-100 rounded-xl p-1">
          <button
            onClick={() => setTab('my')}
            className={cn('flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all',
              tab === 'my' ? 'bg-white text-orange-600 shadow-sm' : 'text-gray-500 hover:text-gray-700')}
          >
            <User className="w-4 h-4" /> My Feedback
          </button>
          <button
            onClick={() => setTab('team')}
            className={cn('flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all',
              tab === 'team' ? 'bg-white text-orange-600 shadow-sm' : 'text-gray-500 hover:text-gray-700')}
          >
            <Users className="w-4 h-4" /> Team Feedback ({teamFeedbacks.length})
          </button>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-yellow-50 border border-yellow-200 rounded-2xl p-4 text-center">
          <p className="text-3xl font-black text-yellow-600">{avg}</p>
          <div className="flex justify-center mt-1">
            <StarDisplay rating={Math.round(Number(avg))} />
          </div>
          <p className="text-[11px] text-yellow-700 font-medium mt-1">Avg Rating</p>
        </div>
        <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 text-center">
          <p className="text-3xl font-black text-gray-900">{total}</p>
          <p className="text-[11px] text-gray-500 font-medium mt-1">Total Feedbacks</p>
        </div>
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 text-center">
          <p className="text-3xl font-black text-blue-600">{dist[5] + dist[4]}</p>
          <p className="text-[11px] text-blue-700 font-medium mt-1">Positive (4-5★)</p>
        </div>
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-center">
          <p className="text-3xl font-black text-red-600">{dist[1] + dist[2]}</p>
          <p className="text-[11px] text-red-700 font-medium mt-1">Needs Work (1-2★)</p>
        </div>
      </div>

      {/* Rating Distribution */}
      {total > 0 && (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4">
          <h3 className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-3 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-orange-500" /> Rating Distribution
          </h3>
          <div className="space-y-2">
            {[5,4,3,2,1].map(star => (
              <div key={star} className="flex items-center gap-3">
                <div className="flex items-center gap-1 w-10 flex-shrink-0">
                  <span className="text-xs font-bold text-gray-600">{star}</span>
                  <Star className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400" />
                </div>
                <div className="flex-1 bg-gray-100 dark:bg-gray-800 rounded-full h-2.5 overflow-hidden">
                  <div className={cn('h-full rounded-full transition-all',
                    star >= 4 ? 'bg-green-500' : star === 3 ? 'bg-yellow-400' : 'bg-red-400')}
                    style={{ width: total > 0 ? `${((dist[star] || 0) / total) * 100}%` : '0%' }} />
                </div>
                <span className="text-xs font-bold text-gray-600 w-6 text-right">{dist[star] || 0}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Feedback List */}
      {loading ? (
        <div className="flex justify-center py-12"><AdyapanLoader message="Loading feedbacks" size="sm" /></div>
      ) : activeFeedbacks.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-gray-900 border border-dashed border-gray-200 rounded-2xl">
          <Award className="w-12 h-12 mx-auto mb-3 text-gray-200" />
          <p className="text-sm text-gray-500">No feedback received yet.</p>
          <p className="text-xs text-gray-400 mt-1">Operations team will rate your student conversions.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {activeFeedbacks.map(f => {
            const rl = RATING_LABELS[f.rating] || RATING_LABELS[3]
            return (
              <div key={f.id} onClick={() => setSelected(f)}
                className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 cursor-pointer hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <StarDisplay rating={f.rating} />
                      <span className={cn('text-[10px] font-bold border px-2 py-0.5 rounded-full', rl.cls)}>{rl.label}</span>
                      <span className="text-[10px] bg-gray-100 dark:bg-gray-800 text-gray-600 px-2 py-0.5 rounded-full font-medium">{f.category}</span>
                    </div>
                    <p className="font-bold text-sm text-gray-900 dark:text-white">{f.student_name}</p>
                    <p className="text-xs text-gray-500 flex items-center gap-3 mt-0.5 flex-wrap">
                      <span className="flex items-center gap-1"><Phone className="w-3 h-3"/>{f.student_mobile}</span>
                      <span className="text-gray-300">·</span>
                      <span>{f.course_name}</span>
                      {tab === 'team' && f.poc_name && (
                        <>
                          <span className="text-gray-300">·</span>
                          <span className="font-semibold text-orange-600">POC: {f.poc_name}</span>
                        </>
                      )}
                    </p>
                    {f.feedback_text && (
                      <p className="mt-2 text-xs text-gray-600 dark:text-gray-400 italic line-clamp-2">"{f.feedback_text}"</p>
                    )}
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-[10px] text-gray-400">{fmtDate(f.created_at)}</p>
                    <p className="text-[10px] text-gray-500 mt-0.5">By: {f.given_by}</p>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Detail Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setSelected(null)} />
          <div className="relative bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-gray-900 dark:text-white">Feedback Detail</h3>
              <button onClick={() => setSelected(null)} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-4">
              <div className="flex justify-center"><StarDisplay rating={selected.rating} size="lg" /></div>
              <div className={cn('text-center py-2 rounded-xl border text-sm font-bold', RATING_LABELS[selected.rating]?.cls)}>{RATING_LABELS[selected.rating]?.label}</div>
              <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-3 space-y-2">
                {[
                  { label: 'Student', val: selected.student_name },
                  { label: 'Mobile', val: selected.student_mobile },
                  { label: 'Course', val: selected.course_name },
                  { label: 'Category', val: selected.category },
                  { label: 'Reviewed by', val: selected.given_by },
                  { label: 'Date', val: fmtDate(selected.created_at) },
                ].map(({ label, val }) => (
                  <div key={label} className="flex items-center justify-between text-xs">
                    <span className="text-gray-500 font-medium">{label}</span>
                    <span className="font-semibold text-gray-800 dark:text-gray-200">{val}</span>
                  </div>
                ))}
              </div>
              {selected.feedback_text && (
                <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 rounded-xl p-3">
                  <p className="text-xs font-semibold text-blue-700 mb-1 flex items-center gap-1"><MessageSquare className="w-3.5 h-3.5" /> Comments</p>
                  <p className="text-sm text-gray-700 dark:text-gray-300 italic">"{selected.feedback_text}"</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
