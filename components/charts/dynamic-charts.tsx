"use client"

import dynamic from 'next/dynamic'
import { ComponentType } from 'react'

// Dynamic imports for all Recharts components
export const AreaChart = dynamic(() => import('recharts').then((mod) => mod.AreaChart), {
  ssr: false,
  loading: () => <div className="h-[400px] animate-pulse bg-gray-200 dark:bg-gray-700 rounded" />
})

export const Area = dynamic(() => import('recharts').then((mod) => mod.Area), {
  ssr: false
})

export const LineChart = dynamic(() => import('recharts').then((mod) => mod.LineChart), {
  ssr: false,
  loading: () => <div className="h-[400px] animate-pulse bg-gray-200 dark:bg-gray-700 rounded" />
})

export const Line = dynamic(() => import('recharts').then((mod) => mod.Line), {
  ssr: false
})

export const ComposedChart = dynamic(() => import('recharts').then((mod) => mod.ComposedChart), {
  ssr: false,
  loading: () => <div className="h-[400px] animate-pulse bg-gray-200 dark:bg-gray-700 rounded" />
})

export const XAxis = dynamic(() => import('recharts').then((mod) => mod.XAxis), {
  ssr: false
})

export const YAxis = dynamic(() => import('recharts').then((mod) => mod.YAxis), {
  ssr: false
})

export const CartesianGrid = dynamic(() => import('recharts').then((mod) => mod.CartesianGrid), {
  ssr: false
})

export const Tooltip = dynamic(() => import('recharts').then((mod) => mod.Tooltip), {
  ssr: false
})

export const ResponsiveContainer = dynamic(() => import('recharts').then((mod) => mod.ResponsiveContainer), {
  ssr: false
})

export const Bar = dynamic(() => import('recharts').then((mod) => mod.Bar), {
  ssr: false
})