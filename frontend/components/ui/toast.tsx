"use client"

import * as React from "react"
import { motion, AnimatePresence } from "framer-motion"
import { X, CheckCircle2, AlertCircle, AlertTriangle, Info } from "lucide-react"
import { cn } from "@/lib/utils"

export type ToastType = 'success' | 'error' | 'warning' | 'info'

export interface ToastInput {
  title?: string
  description?: string
  type?: ToastType
  duration?: number
}

export interface ToastItem extends ToastInput {
  id: string
}

// ── Global imperative toast bus ──────────────────────────────────────────────
type ToastListener = (item: ToastItem) => void
const listeners = new Set<ToastListener>()

export function emitToast(input: ToastInput) {
  const id = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}`
  const item: ToastItem = { id, type: 'info', duration: 5000, ...input }
  listeners.forEach((listener) => listener(item))
}

export const toast = {
  success: (description: string, title = 'Success', duration = 4500) =>
    emitToast({ type: 'success', title, description, duration }),
  error: (description: string, title = 'Error', duration = 6000) =>
    emitToast({ type: 'error', title, description, duration }),
  warning: (description: string, title = 'Warning', duration = 5500) =>
    emitToast({ type: 'warning', title, description, duration }),
  info: (description: string, title = 'Notice', duration = 4500) =>
    emitToast({ type: 'info', title, description, duration }),
}

interface ToastProps {
  id: string
  title?: string
  description?: string
  type?: ToastType
  duration?: number
  onClose: (id: string) => void
}

export function Toast({ id, title, description, type = 'info', duration = 5000, onClose }: ToastProps) {
  React.useEffect(() => {
    const timer = setTimeout(() => {
      onClose(id)
    }, duration)

    return () => clearTimeout(timer)
  }, [id, duration, onClose])

  const icons = {
    success: CheckCircle2,
    error: AlertCircle,
    warning: AlertTriangle,
    info: Info,
  }

  const Icon = icons[type]

  const typeStyles = {
    success: 'bg-white/95 border-emerald-200 text-emerald-900 shadow-emerald-500/10 dark:bg-gray-900/95 dark:border-emerald-800 dark:text-emerald-300',
    error: 'bg-white/95 border-red-200 text-red-900 shadow-red-500/10 dark:bg-gray-900/95 dark:border-red-800 dark:text-red-300',
    warning: 'bg-white/95 border-amber-200 text-amber-900 shadow-amber-500/10 dark:bg-gray-900/95 dark:border-amber-800 dark:text-amber-300',
    info: 'bg-white/95 border-blue-200 text-blue-900 shadow-blue-500/10 dark:bg-gray-900/95 dark:border-blue-800 dark:text-blue-300',
  }

  const iconStyles = {
    success: 'text-emerald-600 dark:text-emerald-400',
    error: 'text-red-600 dark:text-red-400',
    warning: 'text-amber-600 dark:text-amber-400',
    info: 'text-blue-600 dark:text-blue-400',
  }

  return (
    <motion.div
      role={type === 'error' || type === 'warning' ? 'alert' : 'status'}
      initial={{ opacity: 0, y: -16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -12, scale: 0.96 }}
      className={cn(
        "pointer-events-auto relative w-full max-w-sm rounded-2xl border p-4 shadow-xl backdrop-blur-md",
        typeStyles[type]
      )}
    >
      <div className="flex items-start gap-3">
        <Icon className={cn("h-5 w-5 flex-shrink-0 mt-0.5", iconStyles[type])} />
        <div className="flex-1 space-y-1 min-w-0">
          {title && (
            <p className="text-sm font-semibold leading-tight">{title}</p>
          )}
          {description && (
            <p className="text-xs sm:text-sm opacity-90 break-words leading-relaxed">{description}</p>
          )}
        </div>
        <button
          type="button"
          onClick={() => onClose(id)}
          aria-label="Dismiss notification"
          className="flex-shrink-0 rounded-lg p-1 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </motion.div>
  )
}

interface ToastContainerProps {
  toasts: ToastItem[]
  onClose: (id: string) => void
}

export function ToastContainer({ toasts, onClose }: ToastContainerProps) {
  return (
    <div className="pointer-events-none fixed top-4 right-4 z-[9999] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)]">
      <AnimatePresence>
        {toasts.map((t) => (
          <Toast key={t.id} {...t} onClose={onClose} />
        ))}
      </AnimatePresence>
    </div>
  )
}

export function GlobalToastHost() {
  const [toasts, setToasts] = React.useState<ToastItem[]>([])

  React.useEffect(() => {
    const handler: ToastListener = (item) => {
      setToasts((prev) => [...prev.slice(-4), item])
    }
    listeners.add(handler)
    return () => {
      listeners.delete(handler)
    }
  }, [])

  const remove = React.useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  return <ToastContainer toasts={toasts} onClose={remove} />
}

export function useToast() {
  const [toasts, setToasts] = React.useState<ToastItem[]>([])

  const addToast = React.useCallback((input: ToastInput) => {
    const id = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}`
    setToasts((prev) => [...prev.slice(-4), { id, ...input }])
  }, [])

  const removeToast = React.useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  return {
    toasts,
    addToast,
    removeToast,
  }
}
