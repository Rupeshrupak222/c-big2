"use client"

import React, { useEffect, useState } from 'react'
import { ResponsiveContainer } from 'recharts'

interface ResponsiveChartContainerProps {
  width?: string | number
  height?: string | number
  children: React.ReactElement
  className?: string
}

export function ResponsiveChartContainer({ 
  width = "100%", 
  height = "100%", 
  children,
  className 
}: ResponsiveChartContainerProps) {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    return (
      <div 
        className={`flex items-center justify-center ${className}`}
        style={{ width, height }}
      >
        <div className="animate-pulse flex space-x-4 w-full h-full">
          <div className="rounded bg-gray-200 dark:bg-gray-700 w-full h-full"></div>
        </div>
      </div>
    )
  }

  return (
    <ResponsiveContainer width={width} height={height}>
      {children}
    </ResponsiveContainer>
  )
}
