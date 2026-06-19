"use client"

import React, { useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ToastContainer, useToast } from '@/components/ui/toast'
import { Bell, Check, Trash2, RefreshCw } from 'lucide-react'
import { useHrData } from '@/lib/use-hr-data'
import type { Announcement } from '@/types/hr'

type AnnouncementsPayload = { success: boolean; announcements: Announcement[] }

export default function NotificationsPage() {
  const { data, loading, error, reload } = useHrData<AnnouncementsPayload>('/announcements', { success: true, announcements: [] })
  const [readIds, setReadIds] = useState<Set<string>>(() => new Set())
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(() => new Set())
  const { toasts, addToast, removeToast } = useToast()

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

  const unreadCount = notifications.filter(notification => !notification.isRead).length

  function handleMarkAllRead() {
    setReadIds(new Set(notifications.map(notification => notification.id)))
    addToast({ title: 'All Marked Read', description: 'All notifications marked as read.', type: 'success' })
  }

  function handleClearAll() {
    setHiddenIds(new Set(notifications.map(notification => notification.id)))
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
    <div className="p-6 space-y-6 min-h-screen">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Notifications</h1>
          <p className="text-sm text-gray-500 mt-0.5">Stay updated with all your business activities.</p>
        </div>
        <div className="flex items-center space-x-3">
          {unreadCount > 0 && <Badge className="bg-orange-100 text-orange-700 border-0 font-semibold">{unreadCount} unread</Badge>}
          <Button variant="outline" onClick={reload} disabled={loading}><RefreshCw className="h-4 w-4 mr-2" />Refresh</Button>
          <Button variant="outline" onClick={handleMarkAllRead} disabled={unreadCount === 0}><Check className="h-4 w-4 mr-2" />Mark All Read</Button>
          <Button variant="outline" onClick={handleClearAll} disabled={notifications.length === 0}><Trash2 className="h-4 w-4 mr-2" />Clear All</Button>
        </div>
      </div>

      {error && (
        <Card className="border-0 shadow-lg">
          <CardContent className="flex items-center justify-between gap-4 p-6">
            <p className="text-sm font-medium text-red-600">{error}</p>
            <Button variant="outline" onClick={reload}>Retry</Button>
          </CardContent>
        </Card>
      )}

      {!error && loading && (
        <Card className="border-0 shadow-lg">
          <CardContent className="text-center py-16">
            <RefreshCw className="mx-auto h-10 w-10 animate-spin text-orange-400 mb-4" />
            <h3 className="text-lg font-bold text-gray-500">Loading live messages</h3>
          </CardContent>
        </Card>
      )}

      {!error && !loading && notifications.length === 0 && (
        <Card className="border-0 shadow-lg">
          <CardContent className="text-center py-16">
            <Bell className="mx-auto h-16 w-16 text-gray-300 mb-4" />
            <h3 className="text-xl font-bold text-gray-500">No Notifications</h3>
            <p className="text-gray-400 mt-2">You're all caught up!</p>
          </CardContent>
        </Card>
      )}

      {!error && !loading && <div className="space-y-4">
        <AnimatePresence>
          {notifications.map((notification, index) => {
            const iconClass =
              notification.priority === 'URGENT' ? 'bg-gradient-to-br from-red-500 to-pink-600' :
              notification.priority === 'HIGH' ? 'bg-gradient-to-br from-orange-500 to-amber-600' :
              'bg-gradient-to-br from-gray-500 to-gray-600'
            return (
              <motion.div key={notification.id} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20, height: 0 }} transition={{ delay: index * 0.05 }}>
                <Card className={`border-0 shadow-lg transition-all duration-300 hover:shadow-xl ${!notification.isRead ? 'border-l-4 border-l-orange-500 bg-orange-50' : 'bg-white'}`}>
                  <CardContent className="p-6">
                    <div className="flex items-start space-x-4">
                      <div className={`p-3 rounded-xl shadow-lg flex-shrink-0 ${iconClass}`}>
                        <Bell className="h-6 w-6 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <h3 className="font-bold text-gray-900 mb-1">{notification.title}</h3>
                            <p className="text-gray-600 text-sm">{notification.message}</p>
                            <div className="flex items-center space-x-3 mt-3">
                              <span className="text-xs text-gray-500">{notification.createdAt.toLocaleString()}</span>
                              <Badge variant="outline" className="text-xs capitalize">{notification.priority}</Badge>
                              <Badge variant="outline" className="text-xs capitalize">{notification.audience}</Badge>
                              {!notification.isRead && <Badge className="text-xs bg-orange-500 text-white">New</Badge>}
                            </div>
                          </div>
                          <div className="flex items-center space-x-2 flex-shrink-0">
                            {!notification.isRead && (
                              <Button variant="ghost" size="sm" onClick={() => handleMarkRead(notification.id)} title="Mark as read">
                                <Check className="h-4 w-4 text-green-600" />
                              </Button>
                            )}
                            <Button variant="ghost" size="sm" onClick={() => handleDeleteOne(notification.id)} title="Delete">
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
      </div>}

      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  )
}
