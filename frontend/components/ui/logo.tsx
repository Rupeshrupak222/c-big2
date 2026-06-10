"use client"

import React, { useState } from 'react'
import Image from 'next/image'
import { Sparkles } from 'lucide-react'

interface LogoProps {
  size?: number
  className?: string
}

export function Logo({ size = 32, className = "" }: LogoProps) {
  const [imageError, setImageError] = useState(false)

  if (imageError) {
    return (
      <div className={`w-8 h-8 bg-gradient-to-br from-primary to-purple-600 rounded-xl flex items-center justify-center ${className}`}>
        <Sparkles className="w-4 h-4 text-white" />
      </div>
    )
  }

  return (
    <Image
      src="/logo.png"
      alt="Adyapan CRM Logo"
      width={size}
      height={size}
      className={`rounded-xl object-contain ${className}`}
      onError={() => setImageError(true)}
      priority
    />
  )
}