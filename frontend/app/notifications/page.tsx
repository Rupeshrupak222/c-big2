"use client"

import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ToastContainer, useToast } from '@/components/ui/toast'
import { Bell, Check, Trash2, DollarSign, Users, Target, AlertTriangle } from 'lucide-react'
import { mockNotifications } from '@/data/mock-data'
import type { Notification } from '@/types'

const notificationIcons = { sales: DollarSign, payment: AlertTriangle, lead: Target, student: Users, system: Bell }

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>(mockNotifications)
  const { toasts, addToast, removeToast } = useToast()

  function markAllRead() {
    setNotifications(prev => prev.map(n => ({ ...n, isRead: true })))
    addToast({ title: 'All Marked Read', description: 'All notifications marked as read.', type: 'success' })
  }

  function clearAll() {
    setNotifications([])
    addToast({ title: 'Cleared', description: 'All notifications cleared.', type: 'info' })
  }

  function markRead(id: string) {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n))
  }

  function deleteOne(id: string) {
    setNotifications(prev => prev.filter(n => n.id !== id))
    addToast({ title: 'Notification Removed', type: 'info' })
  }

  const unreadCount = notifications.filter(n => !n.isRead).length

  return (
    <div className="p-6 space-y-6 min-h-screen bg-gray-50">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Notifications</h1>
          <p className="text-sm text-gray-500 mt-0.5">Stay updated with all your business activities.</p>
        </div>
        <div className="flex items-center space-x-3">
          {unreadCount > 0 && <Badge className="bg-orange-100 text-orange-700 border-0 font-semibold">{unreadCount} unread</Badge>}
          <Button variant="outline" onClick={markAllRead} disabled={unreadCount === 0}><Check className="h-4 w-4 mr-2" />Mark All Read</Button>
          <Button variant="outline" onClick={clearAll} disabled={notifications.length === 0}><Trash2 className="h-4 w-4 mr-2" />Clear All</Button>
        </div>
      </div>

      {notifications.length === 0 && (
        <Card className="border-0 shadow-lg">
          <CardContent className="text-center py-16">
            <Bell className="mx-auto h-16 w-16 text-gray-300 mb-4" />
            <h3 className="text-xl font-bold text-gray-500">No Notifications</h3>
            <p className="text-gray-400 mt-2">You're all caught up!</p>
          </CardContent>
        </Card>
      )}

      <div className="space-y-4">
        <AnimatePresence>
          {notifications.map((notification, index) => {
            const IconComponent = notificationIcons[notification.type] || Bell
            return (
              <motion.div key={notification.id} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20, height: 0 }} transition={{ delay: index * 0.05 }}>
                <Card className={`border-0 shadow-lg transition-all duration-300 hover:shadow-xl ${!notification.isRead ? 'border-l-4 border-l-orange-500 bg-orange-50' : 'bg-white'}`}>
                  <CardContent className="p-6">
                    <div className="flex items-start space-x-4">
                      <div className={`p-3 rounded-xl shadow-lg flex-shrink-0 ${
                        notification.type === 'sales' ? 'bg-gradient-to-br from-green-500 to-teal-600' :
                        notification.type === 'payment' ? 'bg-gradient-to-br from-red-500 to-pink-600' :
                        notification.type === 'lead' ? 'bg-gradient-to-br from-blue-500 to-indigo-600' :
                        notification.type === 'student' ? 'bg-gradient-to-br from-purple-500 to-pink-600' :
                        'bg-gradient-to-br from-gray-500 to-gray-600'
                      }`}>
                        <IconComponent className="h-6 w-6 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <h3 className="font-bold text-gray-900 mb-1">{notification.title}</h3>
                            <p className="text-gray-600 text-sm">{notification.message}</p>
                            <div className="flex items-center space-x-3 mt-3">
                              <span className="text-xs text-gray-500">{notification.createdAt.toLocaleString()}</span>
                              <Badge variant="outline" className="text-xs capitalize">{notification.type}</Badge>
                              {!notification.isRead && <Badge className="text-xs bg-orange-500 text-white">New</Badge>}
                            </div>
                          </div>
                          <div className="flex items-center space-x-2 flex-shrink-0">
                            {!notification.isRead && (
                              <Button variant="ghost" size="sm" onClick={() => markRead(notification.id)} title="Mark as read">
                                <Check className="h-4 w-4 text-green-600" />
                              </Button>
                            )}
                            <Button variant="ghost" size="sm" onClick={() => deleteOne(notification.id)} title="Delete">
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

      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  )
}
