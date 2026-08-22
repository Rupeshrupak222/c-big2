'use client'

import React from 'react'
import { motion } from 'framer-motion'

interface AdyapanLoaderProps {
  message?: string
  size?: 'sm' | 'md' | 'lg'
}

export function AdyapanLoader({ message = 'Loading...', size = 'md' }: AdyapanLoaderProps) {
  const sizes = {
    sm: { logo: 'w-10 h-10', ring: 'w-14 h-14', text: 'text-xs' },
    md: { logo: 'w-14 h-14', ring: 'w-20 h-20', text: 'text-sm' },
    lg: { logo: 'w-20 h-20', ring: 'w-28 h-28', text: 'text-base' },
  }

  const s = sizes[size]

  return (
    <div className="flex flex-col items-center justify-center gap-4 py-12">
      {/* Logo with animated ring */}
      <div className="relative flex items-center justify-center">
        {/* Outer spinning ring */}
        <motion.div
          className={`absolute ${s.ring} rounded-full border-[3px] border-transparent border-t-orange-500 border-r-orange-300`}
          animate={{ rotate: 360 }}
          transition={{ duration: 1.2, repeat: Infinity, ease: 'linear' }}
        />
        {/* Inner pulse ring */}
        <motion.div
          className={`absolute ${s.ring} rounded-full border-2 border-orange-200`}
          animate={{ scale: [1, 1.1, 1], opacity: [0.5, 0.2, 0.5] }}
          transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
        />
        {/* Logo */}
        <motion.img
          src="/newlogo.png"
          alt="Adyapan"
          className={`${s.logo} object-contain rounded-full`}
          animate={{ scale: [1, 0.92, 1] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
        />
      </div>

      {/* Message with dot animation */}
      {message && (
        <div className="flex items-center gap-1">
          <span className={`${s.text} font-medium text-gray-500`}>{message}</span>
          <motion.span
            className={`${s.text} text-orange-500 font-bold`}
            animate={{ opacity: [0, 1, 0] }}
            transition={{ duration: 1.5, repeat: Infinity }}
          >
            ...
          </motion.span>
        </div>
      )}
    </div>
  )
}
