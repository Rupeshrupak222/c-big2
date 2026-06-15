"use client"

import React, { useState, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import {
  TrendingUp, TrendingDown, Users, BookOpen,
  CreditCard, DollarSign, UserCheck,
  Filter, CalendarDays, ChevronDown, RotateCcw
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { formatCurrency, formatPercent } from '@/lib/utils'
import { mockAnalyticsData, mockTeamLeads, mockCourses } from '@/data/mock-data'
import { ClientOnly } from '@/components/providers/client-only'

// ── Types ────────────────────────────────────────────────────────────────────
interface FilterState {
  dateRange: string
  teamLead: string
  course: string
  batch: string
}

interface StatConfig {
  key: string
  title: string
  value: number
  change: number
  icon: React.ElementType
  light: string
  iconColor: string
  trendColor: string
  gradientFrom: string
  gradientTo: string
  chartData: { x: string; y: number }[]
  format: 'currency' | 'number'
}

// ── Chart data generators ─────────────────────────────────────────────────────
function genDailyData(base: number[], scale: number) {
  const labels = ['01 May','03 May','05 May','08 May','10 May','13 May','15 May','18 May','20 May','22 May','25 May','28 May','31 May']
  return labels.map((x, i) => ({ x, y: Math.round(base[Math.floor(i * base.length / labels.length)] * scale) }))
}

const revenueData  = mockAnalyticsData.revenue.chartData.map(d => ({ x: d.month, y: d.revenue }))
const pendingData  = mockAnalyticsData.payments.chartData.map(d => ({ x: d.month, y: d.pending }))
const studentsData = mockAnalyticsData.students.chartData.map(d => ({ x: d.month, y: d.students }))
const salesData    = mockAnalyticsData.sales.chartData.map(d => ({ x: d.month, y: d.sales }))
const teamData     = mockAnalyticsData.revenue.chartData.map(d => ({ x: d.month, y: mockTeamLeads.length }))

// ── Area sparkline (pure SVG — no Recharts needed) ────────────────────────────
function SparklineChart({
  data, color, gradientFrom, gradientTo, id
}: {
  data: { x: string; y: number }[]
  color: string
  gradientFrom: string
  gradientTo: string
  id: string
}) {
  const W = 300; const H = 100
  const values = data.map(d => d.y)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = max - min || 1

  const pts = values.map((v, i) => ({
    x: (i / (values.length - 1)) * W,
    y: H - ((v - min) / range) * (H * 0.75) - H * 0.1
  }))

  // Smooth cubic bezier path
  const path = pts.reduce((acc, p, i) => {
    if (i === 0) return `M${p.x},${p.y}`
    const prev = pts[i - 1]
    const cpx = (prev.x + p.x) / 2
    return `${acc} C${cpx},${prev.y} ${cpx},${p.y} ${p.x},${p.y}`
  }, '')

  const areaPath = `${path} L${W},${H} L0,${H} Z`

  // Y-axis labels
  const step = (max - min) / 3
  const yLabels = [0, 1, 2, 3].map(i => ({
    val: min + step * i,
    y: H - ((step * i) / range) * (H * 0.75) - H * 0.1
  })).reverse()

  function fmt(v: number) {
    if (v >= 10000000) return `₹${(v / 10000000).toFixed(0)}Cr`
    if (v >= 100000)   return `₹${(v / 100000).toFixed(0)}L`
    if (v >= 1000)     return `${(v / 1000).toFixed(0)}K`
    return v.toFixed(0)
  }

  return (
    <div className="relative w-full" style={{ height: 110 }}>
      <svg width="100%" height="100%" viewBox={`-30 -8 ${W + 35} ${H + 20}`} preserveAspectRatio="none">
        <defs>
          <linearGradient id={`grad-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={gradientFrom} stopOpacity="0.4" />
            <stop offset="100%" stopColor={gradientTo} stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {/* Y labels */}
        {yLabels.map((l, i) => (
          <text key={i} x={-4} y={l.y + 4} textAnchor="end" fontSize={9} className="fill-gray-400">{fmt(l.val)}</text>
        ))}
        {/* Horizontal grid lines */}
        {yLabels.map((l, i) => (
          <line key={i} x1={0} y1={l.y} x2={W} y2={l.y} className="stroke-gray-200 dark:stroke-gray-600" strokeWidth={1} />
        ))}
        {/* Area fill */}
        <path d={areaPath} fill={`url(#grad-${id})`} />
        {/* Line */}
        <path d={path} fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
        {/* Dots */}
        {pts.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={3} fill={color} className="stroke-white dark:stroke-gray-800" strokeWidth={1.5} />
        ))}
        {/* X labels — show 3 evenly spaced */}
        {[0, Math.floor(pts.length / 2), pts.length - 1].map(i => (
          <text key={i} x={pts[i].x} y={H + 14} textAnchor="middle" fontSize={9} className="fill-gray-400">
            {data[i].x}
          </text>
        ))}
      </svg>
    </div>
  )
}

// ── Filter bar ────────────────────────────────────────────────────────────────
const DATE_RANGES = [
  '01 May 2024 - 31 May 2024',
  '01 Apr 2024 - 30 Apr 2024',
  '01 Jun 2024 - 30 Jun 2024',
  'Last 3 Months',
  'Last 6 Months',
  'Last 12 Months',
]

function FilterSelect({
  icon, label, options, value, onChange
}: {
  icon?: React.ReactNode
  label: string
  options: string[]
  value: string
  onChange: (v: string) => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-1.5 h-8 px-2.5 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg text-xs text-gray-700 dark:text-gray-200 hover:border-orange-300 hover:bg-orange-50 dark:hover:bg-gray-600 transition-all whitespace-nowrap"
      >
        {icon && <span className="text-gray-400 dark:text-gray-500 flex-shrink-0">{icon}</span>}
        <span className="truncate max-w-[100px]">{value}</span>
        <ChevronDown className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
      </button>
      {open && (
        <div className="absolute top-full left-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl z-50 min-w-[180px] py-1 overflow-hidden">
          {options.map(opt => (
            <button
              key={opt}
              onClick={() => { onChange(opt); setOpen(false) }}
              className={`w-full text-left px-4 py-2 text-sm hover:bg-orange-50 dark:hover:bg-gray-700 hover:text-orange-700 dark:hover:text-orange-400 transition-colors ${value === opt ? 'bg-orange-50 dark:bg-gray-700 text-orange-700 dark:text-orange-400 font-semibold' : 'text-gray-700 dark:text-gray-300'}`}
            >
              {opt}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────
export function DashboardStats() {
  const teamLeadOptions  = ['All Team Leads', ...mockTeamLeads.map(t => t.name)]
  const courseOptions    = ['All Courses', ...mockCourses.map(c => c.title)]
  const batchOptions     = ['All Batches', 'Batch 2024-A', 'Batch 2024-B', 'Batch 2024-C', 'Batch 2025-A']

  const DEFAULT_FILTERS: FilterState = {
    dateRange: DATE_RANGES[0],
    teamLead: 'All Team Leads',
    course: 'All Courses',
    batch: 'All Batches',
  }

  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS)
  const [applied, setApplied] = useState<FilterState>(DEFAULT_FILTERS)
  const [showFilters, setShowFilters] = useState(true)

  // Derive multiplier based on applied filters (simulates filtered data)
  const multiplier = useCallback(() => {
    let m = 1
    if (applied.teamLead !== 'All Team Leads') m *= 0.25
    if (applied.course   !== 'All Courses')    m *= 0.35
    if (applied.batch    !== 'All Batches')     m *= 0.6
    return m
  }, [applied])

  const m = multiplier()

  const stats: StatConfig[] = [
    {
      key: 'revenue', title: 'REVENUE',
      value: Math.round(mockAnalyticsData.revenue.total * m),
      change: mockAnalyticsData.revenue.growth,
      icon: DollarSign, format: 'currency',
      light: 'bg-orange-50 text-orange-500',
      iconColor: '#f97316', trendColor: '#f97316',
      gradientFrom: '#fb923c', gradientTo: '#fed7aa',
      chartData: revenueData.map(d => ({ ...d, y: Math.round(d.y * m) })),
    },
    {
      key: 'pending', title: 'PENDING PAYMENTS',
      value: Math.round(mockAnalyticsData.payments.pending * m),
      change: -2.1,
      icon: CreditCard, format: 'currency',
      light: 'bg-violet-50 text-violet-500',
      iconColor: '#8b5cf6', trendColor: '#8b5cf6',
      gradientFrom: '#a78bfa', gradientTo: '#ede9fe',
      chartData: pendingData.map(d => ({ ...d, y: Math.round(d.y * m) })),
    },
    {
      key: 'students', title: 'TOTAL STUDENTS',
      value: Math.round(mockAnalyticsData.students.total * m),
      change: mockAnalyticsData.students.growth,
      icon: Users, format: 'number',
      light: 'bg-blue-50 text-blue-500',
      iconColor: '#3b82f6', trendColor: '#3b82f6',
      gradientFrom: '#60a5fa', gradientTo: '#dbeafe',
      chartData: studentsData.map(d => ({ ...d, y: Math.round(d.y * m) })),
    },
    {
      key: 'teamleads', title: 'ACTIVE TEAM LEADS',
      value: Math.round(mockTeamLeads.length * m),
      change: 0,
      icon: UserCheck, format: 'number',
      light: 'bg-sky-50 text-sky-500',
      iconColor: '#0ea5e9', trendColor: '#0ea5e9',
      gradientFrom: '#38bdf8', gradientTo: '#e0f2fe',
      chartData: teamData.map(d => ({ ...d, y: Math.round(d.y * m) })),
    },
  ]

  function handleReset() {
    setFilters(DEFAULT_FILTERS)
    setApplied(DEFAULT_FILTERS)
  }

  function handleApply() {
    setApplied({ ...filters })
  }

  return (
    <div className="space-y-5">
      {/* ── Filter bar ── */}
      <div className="bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-2xl px-5 py-3.5 shadow-sm">
        <div className="flex items-center gap-2 flex-wrap">
          {/* Filter icon + label */}
          <button
            onClick={() => setShowFilters(v => !v)}
            className="w-8 h-8 flex-shrink-0 flex items-center justify-center bg-orange-50 border border-orange-200 rounded-lg hover:bg-orange-100 transition-colors"
          >
            <Filter className="w-4 h-4 text-orange-500" />
          </button>
          <span className="text-xs font-bold text-gray-400 uppercase tracking-wide flex-shrink-0">Filters</span>

          <div className="w-px h-5 bg-gray-200 flex-shrink-0" />

          {/* Date Range */}
          <span className="text-xs text-gray-400 font-medium flex-shrink-0">Date Range</span>
          <FilterSelect
            icon={<CalendarDays className="w-3.5 h-3.5" />}
            label="Date Range"
            options={DATE_RANGES}
            value={filters.dateRange}
            onChange={v => setFilters(p => ({ ...p, dateRange: v }))}
          />

          <div className="w-px h-5 bg-gray-200 flex-shrink-0" />

          {/* Team Lead */}
          <span className="text-xs text-gray-400 font-medium flex-shrink-0">Team Lead</span>
          <FilterSelect
            icon={<Users className="w-3.5 h-3.5" />}
            label="Team Lead"
            options={teamLeadOptions}
            value={filters.teamLead}
            onChange={v => setFilters(p => ({ ...p, teamLead: v }))}
          />

          <div className="w-px h-5 bg-gray-200 flex-shrink-0" />

          {/* Course */}
          <span className="text-xs text-gray-400 font-medium flex-shrink-0">Course</span>
          <FilterSelect
            icon={<BookOpen className="w-3.5 h-3.5" />}
            label="Course"
            options={courseOptions}
            value={filters.course}
            onChange={v => setFilters(p => ({ ...p, course: v }))}
          />

          <div className="w-px h-5 bg-gray-200 flex-shrink-0" />

          {/* Batch */}
          <span className="text-xs text-gray-400 font-medium flex-shrink-0">Batch</span>
          <FilterSelect
            icon={<UserCheck className="w-3.5 h-3.5" />}
            label="Batch"
            options={batchOptions}
            value={filters.batch}
            onChange={v => setFilters(p => ({ ...p, batch: v }))}
          />

          {/* Reset + Apply pushed to the right */}
          <div className="flex items-center gap-2 ml-auto flex-shrink-0">
            <button
              onClick={handleReset}
              className="flex items-center gap-1.5 h-8 px-3 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg text-sm font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-600 transition-all whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
            <button
              onClick={handleApply}
              className="flex items-center gap-1.5 h-8 px-4 bg-orange-500 hover:bg-orange-600 text-white rounded-lg text-sm font-semibold transition-all shadow-sm whitespace-nowrap"
            >
              <Filter className="w-3.5 h-3.5" />
              Apply
            </button>
          </div>
        </div>
      </div>

      {/* ── Stat cards ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {stats.map((stat, index) => (
          <motion.div
            key={stat.key}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.06, duration: 0.35, ease: 'easeOut' }}
          >
            <Card className="border-0 border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 hover:shadow-md transition-shadow overflow-hidden group relative">
              {/* Subtle top accent border */}
              <div className="absolute top-0 left-0 right-0 h-1 rounded-t-xl" style={{ background: `linear-gradient(to right, ${stat.gradientFrom}, ${stat.gradientTo})` }} />
              <CardContent className="p-5 pb-3">
                {/* Title + icon */}
                <div className="flex items-center justify-between mb-1">
                  <p className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">
                    {stat.title}
                  </p>
                  <div className={`${stat.light} p-2.5 rounded-xl shadow-sm group-hover:scale-110 transition-transform duration-300`}>
                    <stat.icon className="h-4 w-4" strokeWidth={2} />
                  </div>
                </div>

                {/* Value */}
                <ClientOnly fallback={<div className="h-9 w-36 bg-gray-100 dark:bg-gray-700 rounded animate-pulse my-1" />}>
                  <div className="text-[28px] font-bold text-gray-900 dark:text-white tracking-tight leading-none my-1"
                    style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
                    {stat.format === 'currency'
                      ? formatCurrency(stat.value)
                      : stat.value.toLocaleString('en-IN')}
                  </div>
                </ClientOnly>

                {/* Change */}
                <div className="flex items-center gap-2 mb-3">
                  <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
                    stat.change > 0
                      ? 'bg-emerald-50 text-emerald-600'
                      : stat.change < 0
                      ? 'bg-red-50 text-red-500'
                      : 'bg-gray-50 text-gray-400'
                  }`}>
                    {stat.change > 0
                      ? <TrendingUp className="h-3 w-3" />
                      : stat.change < 0
                      ? <TrendingDown className="h-3 w-3" />
                      : null}
                    {formatPercent(stat.change)}
                  </span>
                  <span className="text-xs text-gray-400">vs last month</span>
                </div>

                {/* Area chart */}
                <SparklineChart
                  data={stat.chartData}
                  color={stat.trendColor}
                  gradientFrom={stat.gradientFrom}
                  gradientTo={stat.gradientTo}
                  id={stat.key}
                />
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>
    </div>
  )
}
