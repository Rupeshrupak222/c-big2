"use client"

import React, { useState, useMemo, useCallback, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Search, BookOpen, Users, Clock, MoreHorizontal, Eye, IndianRupee,
  GraduationCap, Code, Briefcase, Cpu, LineChart, Wrench, FlaskConical,
  Building2, Grid3X3, List, SlidersHorizontal, X, RefreshCw, Loader2, AlertCircle,
} from 'lucide-react'
import { formatCurrency, cn } from '@/lib/utils'
import { getAuthRole } from '@/lib/auth'
import { TLCourses } from '@/components/tl'
import { authFetch } from '@/lib/auth'

interface Course {
  id: string
  name: string
  category: string
  price: number
  durationDays: number
  instructorName: string
  description?: string | null
  isActive: boolean
}

const categoryStyles: Record<string, { icon: React.ElementType; gradient: string }> = {
  'CSE / IT DOMAINS':       { icon: Code,         gradient: 'from-blue-500 to-indigo-600' },
  'MANAGEMENT & COMMERCE':  { icon: Briefcase,     gradient: 'from-emerald-500 to-teal-600' },
  'ECE DOMAINS':            { icon: Cpu,           gradient: 'from-purple-500 to-violet-600' },
  'ECONOMICS':              { icon: LineChart,     gradient: 'from-amber-500 to-orange-600' },
  'MECHANICAL ENGINEERING': { icon: Wrench,        gradient: 'from-slate-500 to-zinc-700' },
  'BIO & LIFE SCIENCES':    { icon: FlaskConical,  gradient: 'from-green-500 to-lime-600' },
  'CIVIL ENGINEERING':      { icon: Building2,     gradient: 'from-rose-500 to-pink-600' },
}
function getCategoryStyle(cat: string) {
  return categoryStyles[cat] ?? { icon: BookOpen, gradient: 'from-gray-500 to-gray-700' }
}

type ViewMode = 'grid' | 'list'
type PriceRange = 'all' | 'under-3500' | '3500-5000' | 'above-5000'

async function fetchCourses(): Promise<Course[]> {
  const res = await authFetch('/courses')
  const data = await res.json().catch(() => ({}))
  return data.courses ?? []
}

export default function CoursesPage() {
  const role = getAuthRole()
  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [priceRange, setPriceRange] = useState<PriceRange>('all')
  const [viewMode, setViewMode] = useState<ViewMode>('grid')
  const [showFilters, setShowFilters] = useState(false)

  const load = useCallback(async () => {
    if (role === 'teamlead') return // skip fetch — TLCourses handles its own data
    setLoading(true)
    setError('')
    try {
      setCourses(await fetchCourses())
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load courses')
    } finally {
      setLoading(false)
    }
  }, [role])

  useEffect(() => { void load() }, [load])

  const categories = useMemo(() => Array.from(new Set(courses.map(c => c.category))), [courses])

  const filtered = useMemo(() => courses.filter(c => {
    const q = searchQuery.trim().toLowerCase()
    const matchSearch = !q || c.name.toLowerCase().includes(q) || c.category.toLowerCase().includes(q)
    const matchCat = categoryFilter === 'all' || c.category === categoryFilter
    let matchPrice = true
    if (priceRange === 'under-3500') matchPrice = c.price < 3500
    else if (priceRange === '3500-5000') matchPrice = c.price >= 3500 && c.price <= 5000
    else if (priceRange === 'above-5000') matchPrice = c.price > 5000
    return matchSearch && matchCat && matchPrice
  }), [courses, searchQuery, categoryFilter, priceRange])

  // Role check AFTER all hooks
  if (role === 'teamlead') return <TLCourses />

  const activeFiltersCount = [categoryFilter !== 'all', priceRange !== 'all'].filter(Boolean).length
  const avgPrice = courses.length > 0 ? courses.reduce((s, c) => s + c.price, 0) / courses.length : 0

  const stats = [
    { title: 'Total Courses', value: courses.length.toString(), icon: BookOpen, color: 'text-blue-600 bg-blue-100' },
    { title: 'Active Courses', value: courses.filter(c => c.isActive).length.toString(), icon: GraduationCap, color: 'text-green-600 bg-green-100' },
    { title: 'Categories', value: categories.length.toString(), icon: Grid3X3, color: 'text-purple-600 bg-purple-100' },
    { title: 'Avg. Price', value: formatCurrency(avgPrice), icon: IndianRupee, color: 'text-orange-600 bg-orange-100' },
  ]

  return (
    <div className="p-4 sm:p-6 space-y-5 min-h-screen">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">Courses</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {courses.length} courses across {categories.length} categories — live from Supabase
          </p>
        </div>
        <Button variant="outline" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />{error}
          <button onClick={() => void load()} className="ml-auto underline">Retry</button>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map(stat => (
          <div key={stat.title} className="flex items-center gap-3 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-4">
            <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0', stat.color)}>
              <stat.icon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{stat.title}</p>
              <p className="text-lg font-bold text-gray-900 dark:text-white">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Search + Filter */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-4 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <Input placeholder="Search courses…" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
              className="pl-10 h-10 bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700" />
            {searchQuery && <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X className="h-4 w-4" /></button>}
          </div>
          <div className="flex items-center gap-2">
            <Button variant={showFilters ? 'default' : 'outline'} size="sm" onClick={() => setShowFilters(!showFilters)}
              className={cn('h-10 px-3', showFilters && 'bg-orange-500 hover:bg-orange-600 text-white')}>
              <SlidersHorizontal className="h-4 w-4 mr-2" />Filters
              {activeFiltersCount > 0 && <span className="ml-1.5 w-5 h-5 rounded-full bg-white/20 text-xs flex items-center justify-center font-bold">{activeFiltersCount}</span>}
            </Button>
            <div className="flex items-center border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
              {(['grid', 'list'] as ViewMode[]).map(mode => (
                <button key={mode} onClick={() => setViewMode(mode)} className={cn('p-2 transition-colors', viewMode === mode ? 'bg-orange-50 dark:bg-orange-900/20 text-orange-600' : 'text-gray-400 hover:text-gray-600')}>
                  {mode === 'grid' ? <Grid3X3 className="h-4 w-4" /> : <List className="h-4 w-4" />}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Category pills */}
        <div className="flex flex-wrap gap-2">
          {['all', ...categories].map(cat => (
            <button key={cat} onClick={() => setCategoryFilter(cat)}
              className={cn('px-3 py-1.5 rounded-full text-xs font-semibold transition-all',
                categoryFilter === cat ? 'bg-orange-500 text-white shadow-sm' : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700')}>
              {cat === 'all' ? 'All Categories' : cat}
            </button>
          ))}
        </div>

        {showFilters && (
          <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-gray-100 dark:border-gray-800">
            <span className="text-xs font-medium text-gray-500">Price:</span>
            {([['all','All'],['under-3500','< ₹3,500'],['3500-5000','₹3,500–₹5,000'],['above-5000','> ₹5,000']] as [PriceRange,string][]).map(([v,l]) => (
              <button key={v} onClick={() => setPriceRange(v)}
                className={cn('px-2.5 py-1 rounded-md text-xs font-medium transition-colors', priceRange === v ? 'bg-orange-100 text-orange-700' : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800')}>
                {l}
              </button>
            ))}
            {activeFiltersCount > 0 && <button onClick={() => { setCategoryFilter('all'); setPriceRange('all') }} className="ml-auto text-xs text-red-500 hover:text-red-600 font-medium flex items-center gap-1"><X className="h-3 w-3" />Clear</button>}
          </div>
        )}
      </div>

      <p className="text-sm text-gray-500 dark:text-gray-400">
        Showing <span className="font-semibold text-gray-900 dark:text-white">{filtered.length}</span> of {courses.length} courses
      </p>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white dark:bg-gray-900 border border-dashed border-gray-300 dark:border-gray-700 rounded-xl p-12 text-center">
          <BookOpen className="h-10 w-10 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
          <p className="font-semibold text-gray-900 dark:text-white mb-1">No courses found</p>
          <p className="text-sm text-gray-500 mb-4">
            {courses.length === 0 ? 'No courses have been added to Supabase yet.' : 'Try adjusting your filters.'}
          </p>
          {activeFiltersCount > 0 && <Button variant="outline" size="sm" onClick={() => { setCategoryFilter('all'); setPriceRange('all'); setSearchQuery('') }}>Clear filters</Button>}
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map(course => {
            const { icon: Icon, gradient } = getCategoryStyle(course.category)
            return (
              <div key={course.id} className="group bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl overflow-hidden hover:shadow-lg hover:border-orange-200 dark:hover:border-orange-800 transition-all duration-200">
                <div className={cn('relative h-36 bg-gradient-to-br p-4 flex flex-col justify-between', gradient)}>
                  <div className="flex items-start justify-between">
                    <Badge className="text-[10px] font-bold uppercase bg-white/20 text-white backdrop-blur-sm border-0">
                      {course.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  <div className="flex items-end justify-between">
                    <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
                      <Icon className="w-6 h-6 text-white" />
                    </div>
                    <div className="text-right">
                      <p className="text-white/70 text-[10px] font-medium uppercase tracking-wide">Price</p>
                      <p className="text-white text-lg font-bold">₹{course.price.toLocaleString('en-IN')}</p>
                    </div>
                  </div>
                </div>
                <div className="p-4 space-y-3">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400 mb-1">{course.category}</p>
                    <h3 className="text-sm font-bold text-gray-900 dark:text-white line-clamp-2 leading-tight group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">{course.name}</h3>
                  </div>
                  {course.description && <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2">{course.description}</p>}
                  <div className="flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
                    <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{course.durationDays}d</span>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-gray-100 dark:border-gray-800">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center">
                        <span className="text-[10px] text-white font-bold">{course.instructorName.charAt(0)}</span>
                      </div>
                      <span className="text-xs text-gray-600 dark:text-gray-400 truncate">{course.instructorName}</span>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(course => {
            const { icon: Icon, gradient } = getCategoryStyle(course.category)
            return (
              <div key={course.id} className="group flex items-center gap-4 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-4 hover:shadow-md hover:border-orange-200 dark:hover:border-orange-800 transition-all duration-200">
                <div className={cn('w-12 h-12 rounded-xl bg-gradient-to-br flex-shrink-0 flex items-center justify-center', gradient)}>
                  <Icon className="w-6 h-6 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <h3 className="text-sm font-bold text-gray-900 dark:text-white truncate group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">{course.name}</h3>
                    <Badge className={cn('text-[10px] flex-shrink-0 border-0', course.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600')}>{course.isActive ? 'Active' : 'Inactive'}</Badge>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{course.category}</p>
                </div>
                <div className="hidden sm:flex items-center gap-5 text-xs text-gray-500 flex-shrink-0">
                  <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{course.durationDays}d</span>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-sm font-bold text-gray-900 dark:text-white">₹{course.price.toLocaleString('en-IN')}</p>
                  <p className="text-[10px] text-gray-400">{course.instructorName}</p>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
