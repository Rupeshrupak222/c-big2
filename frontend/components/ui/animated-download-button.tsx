'use client'

import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Download, Check, Loader2 } from 'lucide-react'

interface AnimatedDownloadButtonProps {
  onClick: () => void | Promise<void>
  label?: string
  className?: string
  size?: 'sm' | 'md' | 'lg'
  variant?: 'filled' | 'outline'
}

export function AnimatedDownloadButton({
  onClick,
  label = 'Download',
  className = '',
  size = 'md',
  variant = 'filled',
}: AnimatedDownloadButtonProps) {
  const [state, setState] = useState<'idle' | 'loading' | 'done'>('idle')

  const sizeClasses = {
    sm: 'px-3 py-1.5 text-xs gap-1.5',
    md: 'px-4 py-2.5 text-sm gap-2',
    lg: 'px-5 py-3 text-base gap-2.5',
  }

  const iconSizes = { sm: 'h-3.5 w-3.5', md: 'h-4 w-4', lg: 'h-5 w-5' }

  const baseClasses = variant === 'filled'
    ? 'bg-orange-500 text-white hover:bg-orange-600 shadow-lg shadow-orange-500/25'
    : 'bg-white text-orange-600 border-2 border-orange-300 hover:border-orange-500 hover:bg-orange-50'

  async function handleClick() {
    if (state !== 'idle') return
    setState('loading')
    try {
      await onClick()
    } catch { /* ignore */ }
    setState('done')
    setTimeout(() => setState('idle'), 2000)
  }

  return (
    <motion.button
      type="button"
      onClick={handleClick}
      disabled={state !== 'idle'}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      className={`relative inline-flex items-center justify-center font-semibold rounded-xl transition-colors overflow-hidden ${sizeClasses[size]} ${baseClasses} disabled:opacity-80 disabled:cursor-not-allowed ${className}`}
    >
      {/* Background pulse animation on loading */}
      <AnimatePresence>
        {state === 'loading' && (
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.5, ease: 'easeInOut' }}
            className="absolute inset-0 bg-orange-600/20 origin-left"
          />
        )}
      </AnimatePresence>

      {/* Icon */}
      <AnimatePresence mode="wait">
        {state === 'idle' && (
          <motion.span
            key="download"
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 20, opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <Download className={iconSizes[size]} />
          </motion.span>
        )}
        {state === 'loading' && (
          <motion.span
            key="loading"
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1, rotate: 360 }}
            exit={{ y: 20, opacity: 0 }}
            transition={{ duration: 0.2, rotate: { repeat: Infinity, duration: 1, ease: 'linear' } }}
          >
            <Loader2 className={`${iconSizes[size]} animate-spin`} />
          </motion.span>
        )}
        {state === 'done' && (
          <motion.span
            key="done"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
          >
            <Check className={iconSizes[size]} />
          </motion.span>
        )}
      </AnimatePresence>

      {/* Label */}
      <AnimatePresence mode="wait">
        <motion.span
          key={state}
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 10 }}
          transition={{ duration: 0.15 }}
          className="relative"
        >
          {state === 'idle' && label}
          {state === 'loading' && 'Preparing...'}
          {state === 'done' && 'Done!'}
        </motion.span>
      </AnimatePresence>

      {/* Success ring animation */}
      <AnimatePresence>
        {state === 'done' && (
          <motion.div
            initial={{ scale: 0.8, opacity: 1 }}
            animate={{ scale: 2.5, opacity: 0 }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
            className="absolute inset-0 rounded-xl border-2 border-orange-400"
          />
        )}
      </AnimatePresence>
    </motion.button>
  )
}
