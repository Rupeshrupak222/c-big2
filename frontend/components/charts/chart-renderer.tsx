"use client"

import React, { useEffect, useState } from 'react'
import { formatCurrency } from '@/lib/utils'

interface ChartProps {
  data: any[]
  type: 'revenue' | 'sales' | 'students' | 'payments'
  filters?: {
    showTrends?: boolean
    showComparison?: boolean
    showProjection?: boolean
    smoothData?: boolean
  }
  timeRange?: string
}

export function ChartRenderer({ data, type, filters = {}, timeRange = 'monthly' }: ChartProps) {
  const [Chart, setChart] = useState<any>(null)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    
    // Import Recharts dynamically
    const loadCharts = async () => {
      try {
        const recharts = await import('recharts')
        setChart({
          AreaChart: recharts.AreaChart,
          Area: recharts.Area,
          XAxis: recharts.XAxis,
          YAxis: recharts.YAxis,
          CartesianGrid: recharts.CartesianGrid,
          Tooltip: recharts.Tooltip,
          ResponsiveContainer: recharts.ResponsiveContainer,
          LineChart: recharts.LineChart,
          Line: recharts.Line,
          ComposedChart: recharts.ComposedChart
        })
      } catch (error) {
        console.error('Failed to load charts:', error)
      }
    }

    loadCharts()
  }, [])

  if (!mounted || !Chart) {
    return (
      <div className="h-[400px] flex items-center justify-center card-3d bg-gradient-to-br from-gray-50 via-white to-gray-50 dark:from-gray-800 dark:via-gray-900 dark:to-gray-800 rounded-xl">
        <div className="animate-pulse space-y-4 w-full p-8">
          <div className="h-4 bg-gradient-to-r from-gray-300 to-gray-200 dark:from-gray-600 dark:to-gray-700 rounded w-1/4 mx-auto shadow-premium"></div>
          <div className="h-64 bg-gradient-to-br from-gray-200 via-gray-100 to-gray-200 dark:from-gray-700 dark:via-gray-800 dark:to-gray-700 rounded-xl shadow-3d"></div>
          <div className="flex justify-center space-x-4">
            <div className="h-3 bg-gradient-to-r from-gray-300 to-gray-200 dark:from-gray-600 dark:to-gray-700 rounded w-16 shadow-premium"></div>
            <div className="h-3 bg-gradient-to-r from-gray-300 to-gray-200 dark:from-gray-600 dark:to-gray-700 rounded w-16 shadow-premium"></div>
            <div className="h-3 bg-gradient-to-r from-gray-300 to-gray-200 dark:from-gray-600 dark:to-gray-700 rounded w-16 shadow-premium"></div>
          </div>
        </div>
      </div>
    )
  }

  const { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, ComposedChart } = Chart

  // Custom tooltip
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="shadow-3d-xl bg-gradient-to-b from-white via-gray-50 to-white dark:from-gray-800 dark:via-gray-900 dark:to-gray-800 border border-gray-200/50 dark:border-gray-700/50 rounded-xl p-4 min-w-[200px]">
          <p className="font-medium text-gray-900 dark:text-white mb-2 pb-2 border-b border-gray-200/50 dark:border-gray-700/50">{label}</p>
          {payload.map((entry: any, index: number) => (
            <div key={index} className="flex items-center justify-between gap-4 py-1">
              <div className="flex items-center gap-2">
                <div 
                  className="w-3 h-3 rounded-full shadow-premium" 
                  style={{ backgroundColor: entry.color }}
                />
                <span className="text-sm text-gray-600 dark:text-gray-300">
                  {entry.name}
                </span>
              </div>
              <span className="font-semibold text-gray-900 dark:text-white bg-gradient-to-r from-gray-100 to-gray-50 dark:from-gray-800 dark:to-gray-900 px-2 py-1 rounded shadow-premium">
                {type === 'revenue' || type === 'payments' 
                  ? formatCurrency(entry.value)
                  : entry.value.toLocaleString()
                }
              </span>
            </div>
          ))}
        </div>
      )
    }
    return null
  }

  if (type === 'revenue') {
    return (
      <ResponsiveContainer width="100%" height={400}>
        <ComposedChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
          <defs>
            <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ff6b35" stopOpacity={0.4}/>
              <stop offset="100%" stopColor="#ff6b35" stopOpacity={0.05}/>
            </linearGradient>
          </defs>
          <CartesianGrid 
            strokeDasharray="3 3" 
            stroke="#E5E7EB" 
            vertical={false}
            opacity={0.6}
          />
          <XAxis 
            dataKey="month" 
            axisLine={false}
            tickLine={false}
            tick={{ fill: '#6B7280', fontSize: 12, fontWeight: 500 }}
            dy={10}
            interval={0}
          />
          <YAxis 
            axisLine={false}
            tickLine={false}
            tick={{ fill: '#6B7280', fontSize: 12 }}
            tickFormatter={(value: number) => `₹${(value / 1000000).toFixed(1)}M`}
          />
          <Tooltip content={<CustomTooltip />} />
          <Area
            type="monotone"
            dataKey="revenue"
            stroke="#ff6b35"
            strokeWidth={3}
            fill="url(#revenueGradient)"
            name="Revenue"
            dot={{ fill: '#ff6b35', strokeWidth: 2, r: 4 }}
            activeDot={{ r: 6, stroke: '#ff6b35', strokeWidth: 2, fill: '#fff' }}
          />
          <Line
            type="monotone"
            dataKey="sales"
            stroke="#3B82F6"
            strokeWidth={2.5}
            name="Sales Count"
            dot={{ fill: '#3B82F6', strokeWidth: 2, r: 3 }}
            activeDot={{ r: 5, stroke: '#3B82F6', strokeWidth: 2, fill: '#fff' }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    )
  }

  if (type === 'sales') {
    return (
      <ResponsiveContainer width="100%" height={400}>
        <AreaChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
          <defs>
            <linearGradient id="salesGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3B82F6" stopOpacity={0.4}/>
              <stop offset="100%" stopColor="#3B82F6" stopOpacity={0.05}/>
            </linearGradient>
          </defs>
          <CartesianGrid 
            strokeDasharray="3 3" 
            stroke="#E5E7EB" 
            vertical={false}
            opacity={0.6}
          />
          <XAxis 
            dataKey="month" 
            axisLine={false}
            tickLine={false}
            tick={{ fill: '#6B7280', fontSize: 12, fontWeight: 500 }}
            dy={10}
            interval={0}
          />
          <YAxis 
            axisLine={false}
            tickLine={false}
            tick={{ fill: '#6B7280', fontSize: 12 }}
          />
          <Tooltip content={<CustomTooltip />} />
          <Area
            type="monotone"
            dataKey="sales"
            stroke="#3B82F6"
            strokeWidth={3}
            fill="url(#salesGradient)"
            name="Sales"
            dot={{ fill: '#3B82F6', strokeWidth: 2, r: 4 }}
            activeDot={{ r: 6, stroke: '#3B82F6', strokeWidth: 2, fill: '#fff' }}
          />
        </AreaChart>
      </ResponsiveContainer>
    )
  }

  if (type === 'students') {
    return (
      <ResponsiveContainer width="100%" height={400}>
        <AreaChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
          <defs>
            <linearGradient id="studentsGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10B981" stopOpacity={0.4}/>
              <stop offset="100%" stopColor="#10B981" stopOpacity={0.05}/>
            </linearGradient>
            <linearGradient id="activeGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#059669" stopOpacity={0.3}/>
              <stop offset="100%" stopColor="#059669" stopOpacity={0.05}/>
            </linearGradient>
          </defs>
          <CartesianGrid 
            strokeDasharray="3 3" 
            stroke="#E5E7EB" 
            vertical={false}
            opacity={0.6}
          />
          <XAxis 
            dataKey="month" 
            axisLine={false}
            tickLine={false}
            tick={{ fill: '#6B7280', fontSize: 12, fontWeight: 500 }}
            dy={10}
            interval={0}
          />
          <YAxis 
            axisLine={false}
            tickLine={false}
            tick={{ fill: '#6B7280', fontSize: 12 }}
          />
          <Tooltip content={<CustomTooltip />} />
          <Area
            type="monotone"
            dataKey="students"
            stroke="#10B981"
            strokeWidth={3}
            fill="url(#studentsGradient)"
            name="Total Students"
            dot={{ fill: '#10B981', strokeWidth: 2, r: 4 }}
            activeDot={{ r: 6, stroke: '#10B981', strokeWidth: 2, fill: '#fff' }}
          />
          <Area
            type="monotone"
            dataKey="active"
            stroke="#059669"
            strokeWidth={2.5}
            fill="url(#activeGradient)"
            name="Active Students"
            dot={{ fill: '#059669', strokeWidth: 2, r: 3 }}
            activeDot={{ r: 5, stroke: '#059669', strokeWidth: 2, fill: '#fff' }}
          />
        </AreaChart>
      </ResponsiveContainer>
    )
  }

  // Payments chart
  return (
    <ResponsiveContainer width="100%" height={400}>
      <AreaChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
        <defs>
          <linearGradient id="collectedGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#A855F7" stopOpacity={0.4}/>
            <stop offset="100%" stopColor="#A855F7" stopOpacity={0.05}/>
          </linearGradient>
          <linearGradient id="pendingGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#EF4444" stopOpacity={0.3}/>
            <stop offset="100%" stopColor="#EF4444" stopOpacity={0.05}/>
          </linearGradient>
        </defs>
        <CartesianGrid 
          strokeDasharray="3 3" 
          stroke="#E5E7EB" 
          vertical={false}
          opacity={0.6}
        />
        <XAxis 
          dataKey="month" 
          axisLine={false}
          tickLine={false}
          tick={{ fill: '#6B7280', fontSize: 12, fontWeight: 500 }}
          dy={10}
          interval={0}
        />
        <YAxis 
          axisLine={false}
          tickLine={false}
          tick={{ fill: '#6B7280', fontSize: 12 }}
          tickFormatter={(value: number) => `₹${(value / 1000000).toFixed(1)}M`}
        />
        <Tooltip content={<CustomTooltip />} />
        <Area
          type="monotone"
          dataKey="collected"
          stroke="#A855F7"
          strokeWidth={3}
          fill="url(#collectedGradient)"
          name="Collected"
          dot={{ fill: '#A855F7', strokeWidth: 2, r: 4 }}
          activeDot={{ r: 6, stroke: '#A855F7', strokeWidth: 2, fill: '#fff' }}
        />
        <Area
          type="monotone"
          dataKey="pending"
          stroke="#EF4444"
          strokeWidth={2.5}
          fill="url(#pendingGradient)"
          name="Pending"
          dot={{ fill: '#EF4444', strokeWidth: 2, r: 3 }}
          activeDot={{ r: 5, stroke: '#EF4444', strokeWidth: 2, fill: '#fff' }}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}
