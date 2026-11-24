'use client'

/**
 * CallbackBell — header bell widget showing overdue callback count.
 * Drops down a quick list of today's pending/overdue callbacks.
 * Clicking "View All" navigates to /callbacks.
 */

import React, { useState, useEffect, useCallback } from 'react'
import { CalendarClock, AlertCircle, CheckCircle2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { apiUrl } from '@/lib/api-base'
import { motion } from 'framer-motion'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

interface Callback {
  id: string
  leadId: string
  scheduledAt: string
  note?: string
  status: string
  isOverdue?: boolean
  lead?: { id: string; name: string; mobile: string }
}

function authHeaders(): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' }
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('crm_access_token')
    const sid = localStorage.getItem('crm_session_id')
    if (token) h['Authorization'] = `Bearer ${token}`
    if (sid) h['X-Session-Id'] = sid
  }
  return h
}
function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
}

export function CallbackBell() {
  const router = useRouter()
  const [callbacks, setCallbacks] = useState<Callback[]>([])
  const [overdueCount, setOverdueCount] = useState(0)
  const [loading, setLoading] = useState(false)

  const fetchToday = useCallback(async () => {
    try {
      const res = await fetch(apiUrl('/callbacks/today'), { headers: authHeaders() })
      if (!res.ok) return
      const data = await res.json()
      const now = new Date()
      const list: Callback[] = (data.callbacks || []).map((c: Callback) => ({
        ...c,
        isOverdue: c.status === 'PENDING' && new Date(c.scheduledAt) < now,
      }))
      setCallbacks(list)
      setOverdueCount(list.filter(c => c.isOverdue).length)
    } catch { /* silent */ }
  }, [])

  useEffect(() => {
    fetchToday()
    const timer = setInterval(fetchToday, 60000) // refresh every minute
    return () => clearInterval(timer)
  }, [fetchToday])

  async function markDone(id: string, e: React.MouseEvent) {
    e.stopPropagation()
    try {
      await fetch(apiUrl(`/callbacks/${id}`), {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({ status: 'DONE' }),
      })
      setCallbacks(prev => prev.filter(c => c.id !== id))
      setOverdueCount(prev => Math.max(0, prev - 1))
    } catch { /* silent */ }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative w-9 h-9 rounded-lg text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800"
          title="Callback Reminders"
        >
          <CalendarClock className="h-4 w-4" />
          {overdueCount > 0 && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center"
            >
              {overdueCount > 9 ? '9+' : overdueCount}
            </motion.span>
          )}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        className="w-[min(22rem,calc(100vw-1rem))] rounded-xl shadow-xl border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-0 overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
          <span className="font-semibold text-gray-900 dark:text-gray-100 text-sm">Today's Callbacks</span>
          <div className="flex items-center gap-2">
            {overdueCount > 0 && (
              <Badge className="bg-red-100 text-red-700 text-xs font-semibold border-0">
                {overdueCount} overdue
              </Badge>
            )}
            {callbacks.length > 0 && overdueCount === 0 && (
              <Badge className="bg-amber-100 text-amber-700 text-xs font-semibold border-0">
                {callbacks.length} pending
              </Badge>
            )}
          </div>
        </div>

        {/* Body */}
        {callbacks.length === 0 ? (
          <div className="px-4 py-6 text-center text-sm text-gray-400">
            <CalendarClock className="w-6 h-6 mx-auto mb-2 opacity-40" />
            No callbacks due today
          </div>
        ) : (
          <div className="max-h-72 overflow-y-auto">
            {callbacks.slice(0, 6).map(cb => (
              <div
                key={cb.id}
                className={`flex items-start gap-3 px-4 py-3 border-b border-gray-50 dark:border-gray-800 last:border-b-0 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors ${cb.isOverdue ? 'bg-red-50/60 dark:bg-red-900/10' : ''}`}
              >
                <div className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center mt-0.5 ${cb.isOverdue ? 'bg-red-100' : 'bg-orange-100'}`}>
                  {cb.isOverdue
                    ? <AlertCircle className="w-3.5 h-3.5 text-red-500" />
                    : <CalendarClock className="w-3.5 h-3.5 text-orange-500" />
                  }
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-800 dark:text-gray-200 truncate">
                    {cb.lead?.name || `Lead: ${cb.leadId.slice(0, 8)}…`}
                  </p>
                  {cb.lead?.mobile && (
                    <p className="text-xs text-blue-600">{cb.lead.mobile}</p>
                  )}
                  {cb.note && <p className="text-xs text-gray-400 truncate">{cb.note}</p>}
                  <p className={`text-[10px] font-semibold mt-0.5 ${cb.isOverdue ? 'text-red-500' : 'text-gray-500'}`}>
                    {cb.isOverdue ? '⚠ Overdue · ' : ''}{formatTime(cb.scheduledAt)}
                  </p>
                </div>
                <button
                  onClick={e => markDone(cb.id, e)}
                  className="flex-shrink-0 mt-0.5 p-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-900/30 hover:bg-emerald-200 dark:hover:bg-emerald-800 transition"
                  title="Mark Done"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Footer */}
        <DropdownMenuItem
          className="px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer border-t border-gray-100 dark:border-gray-800"
          onClick={() => router.push('/callbacks')}
        >
          <span className="w-full text-center text-sm font-semibold text-orange-600">
            View all callbacks →
          </span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
