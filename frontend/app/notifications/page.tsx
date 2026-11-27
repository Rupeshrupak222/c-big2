"use client"

import React, { useMemo, useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ToastContainer, useToast } from '@/components/ui/toast'
import { Bell, Check, Trash2, RefreshCw, Zap } from 'lucide-react'
import { AdyapanLoader } from '@/components/ui/adyapan-loader'
import { hrApi } from '@/lib/hr-api'
import { useNotifications } from '@/lib/notifications-store'
import { createClient } from '@/lib/supabase/client'
import type { Announcement } from '@/types/hr'
import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js'

type AnnouncementsPayload = { success: boolean; announcements: Announcement[] }

export default function NotificationsPage() {
  const [data, setData] = useState<AnnouncementsPayload>({ success: true, announcements: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [isLive, setIsLive] = useState(false)
  const [readIds, setReadIds] = useState<Set<string>>(() => new Set())
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(() => new Set())
  const { toasts, addToast, removeToast } = useToast()
  const { notifications: crmAlerts, markRead: markCrmRead, markAllRead: markAllCrmRead, refreshNotifications } = useNotifications()

  const reload = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [result] = await Promise.all([
        hrApi<AnnouncementsPayload>('/announcements'),
        refreshNotifications(),
      ])
      setData(result)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load notifications')
    } finally {
      setLoading(false)
    }
  }, [refreshNotifications])

  // Initial load
  useEffect(() => { void reload() }, [reload])

  // Supabase Realtime — auto-refresh when Firebase syncs a new announcement
  useEffect(() => {
    let channel: ReturnType<ReturnType<typeof createClient>['channel']> | null = null
    try {
      const supabase = createClient()
      channel = supabase
        .channel('notifications-announcements')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'Announcement' },
          (payload: RealtimePostgresChangesPayload<Announcement>) => {
            // New announcement came in (from Firebase sync or CRM admin)
            if (payload.eventType === 'INSERT') {
              const row = payload.new as any
              if (row?.isPublished) {
                addToast({ title: '📢 New Announcement', description: row.title || 'A new announcement was published', type: 'info' })
              }
            }
            void reload()
          },
        )
        .subscribe((status: string) => {
          setIsLive(status === 'SUBSCRIBED')
        })
    } catch {
      setIsLive(false)
    }
    return () => {
      if (channel) createClient().removeChannel(channel).catch(() => {})
    }
  }, [reload, addToast])

  const notifications = useMemo(() => {
    return data.announcements
      .filter(item => item.isPublished && !hiddenIds.has(item.id))
      .map(item => ({
        id: item.id,
        title: item.title,
        message: item.content,
        priority: item.priority,
        audience: item.audience,
        isRead: readIds.has(item.id),
        createdAt: new Date(item.publishedAt || item.createdAt),
      }))
  }, [data.announcements, hiddenIds, readIds])

  const unreadCount = notifications.filter(n => !n.isRead).length

  function handleMarkAllRead() {
    setReadIds(new Set(notifications.map(n => n.id)))
    markAllCrmRead()
    addToast({ title: 'All Marked Read', description: 'All notifications marked as read.', type: 'success' })
  }

  function handleClearAll() {
    setHiddenIds(new Set(notifications.map(n => n.id)))
    addToast({ title: 'Cleared', description: 'Notifications hidden from this view.', type: 'info' })
  }

  function handleMarkRead(id: string) {
    setReadIds(current => new Set(current).add(id))
  }

  function handleDeleteOne(id: string) {
    setHiddenIds(current => new Set(current).add(id))
    addToast({ title: 'Notification Removed', type: 'info' })
  }

  return (
    <div className="p-4 sm:p-6 space-y-6 min-h-screen">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white tracking-tight">Notifications</h1>
          <div className="flex items-center gap-2 mt-1">
            {isLive ? (
              <>
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
                <span className="text-xs text-emerald-600 font-medium flex items-center gap-1">
                  <Zap className="h-3 w-3" /> Live — Firebase + Supabase connected
                </span>
              </>
            ) : (
              <span className="text-xs text-gray-400">Connecting to live feed…</span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {unreadCount > 0 && (
            <Badge className="bg-orange-100 text-orange-700 border-0 font-semibold">{unreadCount} unread</Badge>
          )}
          <Button variant="outline" size="sm" onClick={reload} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />Refresh
          </Button>
          <Button variant="outline" size="sm" onClick={handleMarkAllRead} disabled={unreadCount === 0}>
            <Check className="h-4 w-4 mr-2" />Mark All Read
          </Button>
          <Button variant="outline" size="sm" onClick={handleClearAll} disabled={notifications.length === 0}>
            <Trash2 className="h-4 w-4 mr-2" />Clear All
          </Button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <Card className="border-red-200 shadow-sm">
          <CardContent className="flex items-center justify-between gap-4 p-4">
            <p className="text-sm font-medium text-red-600">{error}</p>
            <Button variant="outline" size="sm" onClick={reload}>Retry</Button>
          </CardContent>
        </Card>
      )}

      {/* Loading */}
      {!error && loading && (
        <Card className="border-0 shadow-lg">
          <CardContent className="text-center py-16">
            <AdyapanLoader message="Loading live messages" />
          </CardContent>
        </Card>
      )}

      {/* CRM Workflow Alerts */}
      {crmAlerts.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wide text-gray-500">CRM Workflow Alerts</h2>
            <Badge variant="outline" className="text-xs">{crmAlerts.filter(a => !a.isRead).length} unread</Badge>
          </div>
          {crmAlerts.map(alert => (
            <Card key={alert.id} className={`border shadow-sm ${!alert.isRead ? 'border-l-4 border-l-orange-500 bg-orange-50/70 dark:bg-orange-950/10' : 'border-gray-100 dark:border-gray-800'}`}>
              <CardContent className="p-4 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-sm text-gray-900 dark:text-white">{alert.title}</h3>
                    {!alert.isRead && <Badge className="text-[10px] bg-orange-500 text-white border-0">New</Badge>}
                  </div>
                  <p className="text-xs text-gray-600 dark:text-gray-300 mt-1">{alert.message}</p>
                  <p className="text-[10px] text-gray-400 mt-1">{alert.createdAt.toLocaleString('en-IN')}</p>
                </div>
                {!alert.isRead && (
                  <Button variant="ghost" size="sm" onClick={() => markCrmRead(alert.id)} title="Mark alert as read">
                    <Check className="h-4 w-4 text-green-600" />
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Empty */}
      {!error && !loading && notifications.length === 0 && crmAlerts.length === 0 && (
        <Card className="border-0 shadow-lg">
          <CardContent className="text-center py-16">
            <Bell className="mx-auto h-16 w-16 text-gray-300 mb-4" />
            <h3 className="text-xl font-bold text-gray-500">No Notifications</h3>
            <p className="text-gray-400 mt-2">You're all caught up! New announcements from Firebase will appear here automatically.</p>
          </CardContent>
        </Card>
      )}

      {/* Notification list */}
      {!error && !loading && notifications.length > 0 && (
        <div className="space-y-3">
          <AnimatePresence>
            {notifications.map((notification, index) => {
              const iconClass =
                notification.priority === 'URGENT' ? 'bg-gradient-to-br from-red-500 to-pink-600' :
                notification.priority === 'HIGH'   ? 'bg-gradient-to-br from-orange-500 to-amber-600' :
                                                     'bg-gradient-to-br from-gray-500 to-gray-600'
              return (
                <motion.div
                  key={notification.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20, height: 0 }}
                  transition={{ delay: index * 0.04 }}
                >
                  <Card className={`border shadow-sm transition-all duration-300 hover:shadow-md ${
                    !notification.isRead
                      ? 'border-l-4 border-l-orange-500 bg-orange-50 dark:bg-orange-950/10 border-orange-200'
                      : 'border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900'
                  }`}>
                    <CardContent className="p-5">
                      <div className="flex items-start gap-4">
                        <div className={`p-2.5 rounded-xl shadow flex-shrink-0 ${iconClass}`}>
                          <Bell className="h-5 w-5 text-white" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-4">
                            <div className="min-w-0">
                              <h3 className="font-bold text-gray-900 dark:text-white mb-1">{notification.title}</h3>
                              <p className="text-gray-600 dark:text-gray-400 text-sm leading-relaxed">{notification.message}</p>
                              <div className="flex flex-wrap items-center gap-2 mt-3">
                                <span className="text-xs text-gray-400">{notification.createdAt.toLocaleString('en-IN')}</span>
                                <Badge variant="outline" className="text-xs capitalize">{notification.priority.toLowerCase()}</Badge>
                                <Badge variant="outline" className="text-xs">{notification.audience}</Badge>
                                {!notification.isRead && (
                                  <Badge className="text-xs bg-orange-500 text-white">New</Badge>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 flex-shrink-0">
                              {!notification.isRead && (
                                <Button variant="ghost" size="sm" onClick={() => handleMarkRead(notification.id)} title="Mark as read">
                                  <Check className="h-4 w-4 text-green-600" />
                                </Button>
                              )}
                              <Button variant="ghost" size="sm" onClick={() => handleDeleteOne(notification.id)} title="Dismiss">
                                <Trash2 className="h-4 w-4 text-red-500" />
                              </Button>
                            </div>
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

      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  )
}
