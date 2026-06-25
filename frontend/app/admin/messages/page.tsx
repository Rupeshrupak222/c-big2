"use client"

import React, { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { MessageSquare, RefreshCw, Zap, Bell, Megaphone } from 'lucide-react'
import { hrApi } from '@/lib/hr-api'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'
import type { Announcement } from '@/types/hr'
import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js'

type Payload = { success: boolean; announcements: Announcement[] }

const PRIORITY_COLOR: Record<string, string> = {
  URGENT: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  HIGH:   'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
  MEDIUM: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  LOW:    'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400',
}

export default function MessagesPage() {
  const [data, setData] = useState<Payload>({ success: true, announcements: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [isLive, setIsLive] = useState(false)
  const [newIds, setNewIds] = useState<Set<string>>(new Set())

  const reload = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const result = await hrApi<Payload>('/announcements')
      setData(result)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load messages')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void reload() }, [reload])

  // Supabase Realtime — highlights new messages as they come in from Firebase
  useEffect(() => {
    let channel: ReturnType<ReturnType<typeof createClient>['channel']> | null = null
    try {
      const supabase = createClient()
      channel = supabase
        .channel('messages-announcements')
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'Announcement' },
          (payload: RealtimePostgresChangesPayload<Announcement>) => {
            const row = payload.new as any
            if (row?.id) setNewIds(prev => new Set(prev).add(row.id))
            void reload()
          },
        )
        .on(
          'postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'Announcement' },
          () => void reload(),
        )
        .subscribe((status: string) => setIsLive(status === 'SUBSCRIBED'))
    } catch {
      setIsLive(false)
    }
    return () => {
      if (channel) createClient().removeChannel(channel).catch(() => {})
    }
  }, [reload])

  const published = data.announcements
    .filter(a => a.isPublished)
    .sort((a, b) => new Date(b.publishedAt || b.createdAt).getTime() - new Date(a.publishedAt || a.createdAt).getTime())

  return (
    <div className="p-4 sm:p-6 space-y-6 min-h-screen">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white tracking-tight flex items-center gap-2">
            <MessageSquare className="h-5 w-5 sm:h-6 sm:w-6 text-orange-500" />
            Messages
          </h1>
          <div className="flex items-center gap-2 mt-1">
            {isLive ? (
              <>
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
                <span className="text-xs text-emerald-600 font-medium flex items-center gap-1">
                  <Zap className="h-3 w-3" /> Live — Firebase + Supabase realtime
                </span>
              </>
            ) : (
              <span className="text-xs text-gray-400">Connecting…</span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/admin/announcements">
            <Button variant="outline" size="sm" className="gap-1.5">
              <Megaphone className="h-4 w-4" /> Manage Announcements
            </Button>
          </Link>
          <Button variant="outline" size="sm" onClick={reload} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-1 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
        </div>
      </div>

      {/* Info banner */}
      <div className="bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-800 rounded-xl px-4 py-3 flex items-center gap-3">
        <Bell className="h-5 w-5 text-orange-500 flex-shrink-0" />
        <p className="text-sm text-orange-700 dark:text-orange-400">
          Messages are pulled from <strong>Firebase Firestore</strong> announcements and synced in real-time. New messages published in the mobile app appear here automatically.
        </p>
      </div>

      {error && (
        <Card className="border-red-200">
          <CardContent className="flex items-center justify-between gap-4 p-4">
            <p className="text-sm text-red-600">{error}</p>
            <Button variant="outline" size="sm" onClick={reload}>Retry</Button>
          </CardContent>
        </Card>
      )}

      {!error && loading && (
        <Card className="border-0 shadow-lg">
          <CardContent className="text-center py-16">
            <RefreshCw className="mx-auto h-10 w-10 animate-spin text-orange-400 mb-4" />
            <p className="text-gray-500 font-medium">Fetching messages from Firebase…</p>
          </CardContent>
        </Card>
      )}

      {!error && !loading && published.length === 0 && (
        <Card className="border-0 shadow-lg">
          <CardContent className="text-center py-16">
            <MessageSquare className="mx-auto h-16 w-16 text-gray-300 mb-4" />
            <h3 className="text-xl font-bold text-gray-500">No Messages</h3>
            <p className="text-gray-400 mt-2 text-sm">
              Announcements published from the mobile app or CRM will appear here live.
            </p>
            <Link href="/admin/announcements">
              <Button className="mt-4 bg-orange-500 hover:bg-orange-600 text-white">
                <Megaphone className="h-4 w-4 mr-2" /> Create Announcement
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {!error && !loading && published.length > 0 && (
        <div className="space-y-3">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">{published.length} message{published.length !== 1 ? 's' : ''}</p>
          <AnimatePresence>
            {published.map((msg, index) => {
              const isNew = newIds.has(msg.id)
              const time = new Date(msg.publishedAt || msg.createdAt)
              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ delay: index * 0.03 }}
                >
                  <Card className={`border shadow-sm transition-all hover:shadow-md ${
                    isNew
                      ? 'border-l-4 border-l-emerald-500 border-emerald-200 bg-emerald-50 dark:bg-emerald-950/10'
                      : 'border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900'
                  }`}>
                    <CardContent className="p-5">
                      <div className="flex items-start gap-4">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                          msg.priority === 'URGENT' || msg.priority === 'HIGH'
                            ? 'bg-red-100 dark:bg-red-900/30'
                            : 'bg-orange-50 dark:bg-orange-900/20'
                        }`}>
                          <Bell className={`h-5 w-5 ${
                            msg.priority === 'URGENT' ? 'text-red-600' :
                            msg.priority === 'HIGH'   ? 'text-orange-600' :
                                                        'text-orange-500'
                          }`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-bold text-gray-900 dark:text-white text-sm leading-snug">{msg.title}</h3>
                            {isNew && <Badge className="bg-emerald-500 text-white text-[10px] px-1.5 flex-shrink-0">New</Badge>}
                          </div>
                          <p className="text-gray-600 dark:text-gray-400 text-sm mt-1 leading-relaxed">{msg.content}</p>
                          <div className="flex flex-wrap items-center gap-2 mt-3">
                            <span className="text-xs text-gray-400">{time.toLocaleString('en-IN')}</span>
                            <Badge className={`text-[10px] border-0 ${PRIORITY_COLOR[msg.priority] || PRIORITY_COLOR.MEDIUM}`}>
                              {msg.priority}
                            </Badge>
                            <Badge variant="outline" className="text-[10px]">{msg.audience}</Badge>
                            {msg.createdByName && (
                              <span className="text-xs text-gray-400">by {msg.createdByName}</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              )
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  )
}
