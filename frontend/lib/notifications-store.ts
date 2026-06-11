"use client"

import { useCallback, useEffect, useState } from 'react'
import { mockNotifications } from '@/data/mock-data'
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
  if (!value) return mockNotifications

  try {
    const parsed = JSON.parse(value) as Array<Omit<Notification, 'createdAt'> & { createdAt: string }>
    return parsed.map(notification => ({
      ...notification,
      createdAt: new Date(notification.createdAt),
    }))
  } catch {
    return mockNotifications
  }
}

function readNotifications() {
  if (typeof window === 'undefined') return mockNotifications
  return parseNotifications(window.localStorage.getItem(STORAGE_KEY))
}

function writeNotifications(notifications: Notification[]) {
  window.localStorage.setItem(STORAGE_KEY, serializeNotifications(notifications))
  window.dispatchEvent(new CustomEvent(NOTIFICATIONS_CHANGED))
}

export function useNotifications() {
  const [notifications, setNotificationsState] = useState<Notification[]>(mockNotifications)

  useEffect(() => {
    setNotificationsState(readNotifications())

    function syncNotifications() {
      setNotificationsState(readNotifications())
    }

    window.addEventListener(NOTIFICATIONS_CHANGED, syncNotifications)
    window.addEventListener('storage', syncNotifications)

    return () => {
      window.removeEventListener(NOTIFICATIONS_CHANGED, syncNotifications)
      window.removeEventListener('storage', syncNotifications)
    }
  }, [])

  const setNotifications = useCallback((updater: Notification[] | ((prev: Notification[]) => Notification[])) => {
    setNotificationsState(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater
      writeNotifications(next)
      return next
    })
  }, [])

  const markAllRead = useCallback(() => {
    setNotifications(prev => prev.map(notification => ({ ...notification, isRead: true })))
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
  }
}
