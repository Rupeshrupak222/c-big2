"use client"
import React, { useEffect, useState } from 'react'
import { BookOpen, Clock, IndianRupee, Loader2, Search, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { formatCurrency, cn } from '@/lib/utils'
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

const CATEGORY_COLORS: Record<string, string> = {
  'CSE / IT DOMAINS':       'from-blue-500 to-indigo-600',
  'MANAGEMENT & COMMERCE':  'from-emerald-500 to-teal-600',
  'ECE DOMAINS':            'from-purple-500 to-violet-600',
  'ECONOMICS':              'from-amber-500 to-orange-600',
  'MECHANICAL ENGINEERING': 'from-slate-500 to-zinc-700',
  'BIO & LIFE SCIENCES':    'from-green-500 to-lime-600',
  'CIVIL ENGINEERING':      'from-rose-500 to-pink-600',
}
function catColor(c: string) { return CATEGORY_COLORS[c] ?? 'from-gray-500 to-gray-700' }

export function TLCourses() {
  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  useEffect(() => {
    authFetch('/courses')
      .then(r => r.json())
      .then(d => setCourses(d.courses ?? []))
      .catch(e => setError(e.message || 'Failed to load courses'))
      .finally(() => setLoading(false))
  }, [])

  const filtered = courses.filter(c => {
    const q = search.trim().toLowerCase()
    return !q || c.name.toLowerCase().includes(q) || c.category.toLowerCase().includes(q)
  })

  return (
    <div className="p-6 space-y-5 min-h-screen">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">Courses</h1>
        <p className="text-sm text-gray-500 mt-0.5">{courses.length} courses available for your team.</p>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <Input placeholder="Search courses…" value={search} onChange={e => setSearch(e.target.value)}
          className="pl-10 bg-white dark:bg-gray-900" />
        {search && <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"><X className="h-4 w-4" /></button>}
      </div>

      {loading && (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      {!loading && !error && filtered.length === 0 && (
        <div className="flex flex-col items-center py-20 text-gray-400">
          <BookOpen className="h-12 w-12 mb-3 opacity-40" />
          <p className="text-lg font-medium">{search ? 'No courses match your search' : 'No courses available'}</p>
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map(course => (
            <div key={course.id}
              className="group bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl overflow-hidden hover:shadow-lg hover:border-orange-200 transition-all duration-200">
              {/* Header */}
              <div className={cn('h-28 bg-gradient-to-br p-4 flex flex-col justify-between', catColor(course.category))}>
                <Badge className="self-start text-[10px] font-bold bg-white/20 text-white border-0 backdrop-blur-sm">
                  {course.isActive ? 'Active' : 'Inactive'}
                </Badge>
                <div className="flex items-end justify-between">
                  <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
                    <BookOpen className="w-5 h-5 text-white" />
                  </div>
                  <div className="text-right">
                    <p className="text-white/70 text-[10px] uppercase tracking-wide">Price</p>
                    <p className="text-white text-base font-bold">₹{course.price.toLocaleString('en-IN')}</p>
                  </div>
                </div>
              </div>

              {/* Body */}
              <div className="p-4 space-y-2">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">{course.category}</p>
                <h3 className="text-sm font-bold text-gray-900 dark:text-white line-clamp-2 leading-snug group-hover:text-orange-600 transition-colors">{course.name}</h3>
                {course.description && <p className="text-xs text-gray-500 line-clamp-2">{course.description}</p>}
                <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-gray-800 text-xs text-gray-500">
                  <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{course.durationDays} days</span>
                  <span className="truncate ml-2">{course.instructorName}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
