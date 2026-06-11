"use client"

import React, { useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  children: React.ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
  className?: string
}

export function Modal({ open, onClose, title, children, size = 'md', className }: ModalProps) {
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 20 }}
            transition={{ type: 'spring', stiffness: 300, damping: 25 }}
            className={cn(
              'relative w-full rounded-2xl bg-white border-[3px] border-orange-900 shadow-[8px_8px_0px_0px_rgba(154,52,18,0.6)] z-10 overflow-hidden',
              'max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-2rem)]',
              sizeClasses[size],
              className
            )}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-4 py-3 bg-gradient-to-r from-orange-500 to-amber-500 border-b-[3px] border-orange-800 sm:px-6 sm:py-4">
              <h2 className="min-w-0 text-base font-black uppercase tracking-wide text-white sm:text-lg">{title}</h2>
              <button
                onClick={onClose}
                className="w-8 h-8 rounded-xl bg-orange-700/50 border-2 border-orange-800 flex items-center justify-center text-white hover:bg-orange-800 transition-colors shadow-[2px_2px_0px_0px_rgba(0,0,0,0.3)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {/* Body */}
            <div className="max-h-[calc(100dvh-6rem)] overflow-y-auto p-4 sm:p-6">
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
