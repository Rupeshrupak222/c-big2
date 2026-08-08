'use client'

import { useState, useCallback } from 'react'

export interface Toast {
  id: string
  title?: string
  description?: string
  variant?: 'default' | 'destructive'
}

let globalToastFn: ((toast: Omit<Toast, 'id'>) => void) | null = null

export function useToast() {
  const [toasts, setToasts] = useState<Toast[]>([])

  const toast = useCallback((t: Omit<Toast, 'id'>) => {
    const id = Math.random().toString(36).slice(2)
    const newToast: Toast = { id, ...t }

    setToasts(prev => [...prev, newToast])

    // Log to console for debugging
    if (t.variant === 'destructive') {
      console.error(`[Toast] ${t.title}${t.description ? ': ' + t.description : ''}`)
    } else {
      console.log(`[Toast] ${t.title}${t.description ? ': ' + t.description : ''}`)
    }

    // Auto-dismiss after 4 seconds
    setTimeout(() => {
      setToasts(prev => prev.filter(x => x.id !== id))
    }, 4000)
  }, [])

  const dismiss = useCallback((id: string) => {
    setToasts(prev => prev.filter(x => x.id !== id))
  }, [])

  return { toast, toasts, dismiss }
}
