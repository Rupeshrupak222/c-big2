"use client"

import React, { useState } from 'react'
import Image from 'next/image'

type LogoVariant = 'mark' | 'full'

interface LogoProps {
  size?: number
  width?: number
  height?: number
  variant?: LogoVariant
  className?: string
  priority?: boolean
}

export function Logo({
  size = 32,
  width,
  height,
  variant = 'mark',
  className = '',
  priority = false,
}: LogoProps) {
  const [imageError, setImageError] = useState(false)
  const isFull = variant === 'full'
  const imageWidth = width || (isFull ? size * 2 : size)
  const imageHeight = height || size

  if (imageError) {
    return (
      <div
        className={`flex items-center justify-center rounded-lg bg-white text-sm font-black text-blue-950 ${className}`}
        style={{ width: imageWidth, height: imageHeight }}
      >
        A
      </div>
    )
  }

  return (
    <Image
      src={isFull ? '/adyapan-crm-logo.svg' : '/adyapan-crm-mark.svg'}
      alt="Adyapan CRM"
      width={imageWidth}
      height={imageHeight}
      className={`object-contain ${className}`}
      onError={() => setImageError(true)}
      priority={priority}
    />
  )
}
