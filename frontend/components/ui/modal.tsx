"use client"

import React, { useEffect, useId, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Maximize2, Minimize2, X } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  children: React.ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
  className?: string
  maximizable?: boolean
  maximized?: boolean
  onToggleMaximize?: () => void
}

export function Modal({
  open,
  onClose,
  title,
  children,
  size = 'md',
  className,
  maximizable = false,
  maximized,
  onToggleMaximize
}: ModalProps) {
  const titleId = useId()
  const [internalMaximized, setInternalMaximized] = useState(false)
  const isMaximized = maximizable && (maximized ?? internalMaximized)

  useEffect(() => {
    if (!open) setInternalMaximized(false)
  }, [open])

  const handleToggleMaximize = () => {
    if (onToggleMaximize) {
      onToggleMaximize()
    } else {
      setInternalMaximized((prev) => !prev)
    }
  }

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    if (open) document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  const sizeClasses = {
    sm: 'max-w-sm',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl'
  }

  return (
    <AnimatePresence>
      {open && (
        <div
          className={cn(
            'fixed inset-0 z-50 flex items-center justify-center overscroll-contain',
            isMaximized ? 'p-2 sm:p-4' : 'p-3 sm:p-4'
          )}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', stiffness: 350, damping: 30 }}
            className={cn(
              'relative w-full flex flex-col rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 shadow-2xl z-10 overflow-hidden overscroll-contain transition-[max-width,height] duration-200',
              isMaximized
                ? 'max-w-none h-[calc(100dvh-1rem)] sm:h-[calc(100dvh-2rem)] max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)]'
                : cn('max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-2rem)]', sizeClasses[size]),
              className
            )}
          >
            {/* Header */}
            <div className="shrink-0 flex items-center justify-between gap-3 px-4 py-3.5 border-b border-gray-100 dark:border-gray-800 sm:px-6 sm:py-4">
              <h2 id={titleId} className="text-base sm:text-lg font-bold text-gray-900 dark:text-white truncate">{title}</h2>
              <div className="flex items-center gap-1.5 shrink-0">
                {maximizable && (
                  <button
                    type="button"
                    aria-label={isMaximized ? 'Restore modal size' : 'Maximize modal'}
                    aria-pressed={isMaximized}
                    title={isMaximized ? 'Restore' : 'Maximize'}
                    onClick={handleToggleMaximize}
                    className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
                  >
                    {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Close modal"
                  onClick={onClose}
                  className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            {/* Body */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6">
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
