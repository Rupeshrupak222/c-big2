"use client"

import { useCallback, useEffect, useState } from 'react'
import { authFetch } from '@/lib/auth'
import { createLeadSocket } from '@/lib/socket-client'
import type { Notification } from '@/types'

const STORAGE_KEY = 'adyapan_notifications_v2'
const NOTIFICATIONS_CHANGED = 'adyapan-notifications-changed'

function serializeNotifications(notifications: Notification[]) {
  return JSON.stringify(
    notifications.map(notification => ({
      ...notification,
      createdAt: notification.createdAt.toISOString(),
    }))
  )
}

function parseNotifications(value: string | null): Notification[] {
  if (!value) return []
  try {
    const parsed = JSON.parse(value) as Array<Omit<Notification, 'createdAt'> & { createdAt: string }>
    return parsed.map(notification => ({
      ...notification,
      createdAt: new Date(notification.createdAt),
    }))
  } catch {
    return []
  }
}

function readLocalNotifications(): Notification[] {
  if (typeof window === 'undefined') return []
  return parseNotifications(window.localStorage.getItem(STORAGE_KEY))
}

function writeLocalNotifications(notifications: Notification[]) {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(STORAGE_KEY, serializeNotifications(notifications))
  window.dispatchEvent(new CustomEvent(NOTIFICATIONS_CHANGED))
}

export function useNotifications() {
  const [notifications, setNotificationsState] = useState<Notification[]>([])

  const syncFromServer = useCallback(async () => {
    if (typeof window === 'undefined') return
    const token = window.localStorage.getItem('crm_access_token')
    if (!token) {
      setNotificationsState([])
      return
    }
    try {
      const res = await authFetch('/crm/notifications')
      const json = await res.json().catch(() => ({}))
      if (res.ok && json.success && Array.isArray(json.notifications)) {
        const mapped: Notification[] = json.notifications.map((n: any) => ({
          id: String(n.id),
          type: (String(n.type || 'info').toLowerCase() as any),
          title: String(n.title || 'CRM Alert'),
          message: String(n.message || ''),
          isRead: Boolean(n.isRead),
          createdAt: new Date(n.createdAt || Date.now()),
        }))
        setNotificationsState(mapped)
        writeLocalNotifications(mapped)
      }
    } catch {
      setNotificationsState(readLocalNotifications())
    }
  }, [])

  useEffect(() => {
    setNotificationsState(readLocalNotifications())
    void syncFromServer()

    function syncEvent() {
      setNotificationsState(readLocalNotifications())
    }

    let socket: ReturnType<typeof createLeadSocket> | null = null
    try {
      if (typeof window !== 'undefined' && window.localStorage.getItem('crm_access_token')) {
        socket = createLeadSocket()
        socket.on('CRM_NOTIFICATION', (incoming: any) => {
          if (!incoming?.id) return
          const item: Notification = {
            id: String(incoming.id),
            type: String(incoming.type || 'info').toLowerCase() as any,
            title: String(incoming.title || 'CRM Notification'),
            message: String(incoming.message || ''),
            isRead: false,
            createdAt: new Date(incoming.createdAt || Date.now()),
          }
          setNotificationsState(prev => {
            const next = [item, ...prev.filter(n => n.id !== item.id)].slice(0, 40)
            writeLocalNotifications(next)
            return next
          })
        })
      }
    } catch {
      socket = null
    }

    window.addEventListener(NOTIFICATIONS_CHANGED, syncEvent)
    window.addEventListener('storage', syncEvent)

    return () => {
      window.removeEventListener(NOTIFICATIONS_CHANGED, syncEvent)
      window.removeEventListener(NOTIFICATIONS_CHANGED, syncEvent)
      window.removeEventListener('storage', syncEvent)
      socket?.disconnect()
    }
  }, [syncFromServer])

  const setNotifications = useCallback((updater: Notification[] | ((prev: Notification[]) => Notification[])) => {
    setNotificationsState(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater
      writeLocalNotifications(next)
      return next
    })
  }, [])

  const markAllRead = useCallback(() => {
    setNotifications(prev => prev.map(notification => ({ ...notification, isRead: true })))
    void authFetch('/crm/notifications/read', { method: 'POST', body: JSON.stringify({}) }).catch(() => {})
  }, [setNotifications])

  const clearAll = useCallback(() => {
    setNotifications([])
  }, [setNotifications])

  const markRead = useCallback((id: string) => {
    setNotifications(prev =>
      prev.map(notification =>
        notification.id === id ? { ...notification, isRead: true } : notification
      )
    )
    void authFetch('/crm/notifications/read', { method: 'POST', body: JSON.stringify({ notificationId: id }) }).catch(() => {})
  }, [setNotifications])

  const deleteOne = useCallback((id: string) => {
    setNotifications(prev => prev.filter(notification => notification.id !== id))
  }, [setNotifications])

  const unreadCount = notifications.filter(notification => !notification.isRead).length

  return {
    notifications,
    unreadCount,
    markAllRead,
    clearAll,
    markRead,
    deleteOne,
    refreshNotifications: syncFromServer,
  }
}
