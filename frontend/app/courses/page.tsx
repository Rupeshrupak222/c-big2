"use client"

import React, { useState, useMemo } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Search,
  Plus,
  BookOpen,
  Users,
  Clock,
  MoreHorizontal,
  Edit,
  Eye,
  Copy,
  Trash2,
  IndianRupee,
  GraduationCap,
  Code,
  Briefcase,
  Cpu,
  LineChart,
  Wrench,
  FlaskConical,
  Building2,
  Grid3X3,
  List,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { mockCourses } from '@/data/mock-data'
import { formatCurrency } from '@/lib/utils'
import { cn } from '@/lib/utils'

import { getAuthRole } from '@/lib/auth'
import { TLCourses } from '@/components/tl'

// Category icon and gradient mapping
const categoryStyles: Record<string, { icon: React.ElementType; gradient: string; bg: string }> = {
  'CSE / IT DOMAINS': { icon: Code, gradient: 'from-blue-500 to-indigo-600', bg: 'bg-blue-50 dark:bg-blue-950/30' },
  'MANAGEMENT & COMMERCE': { icon: Briefcase, gradient: 'from-emerald-500 to-teal-600', bg: 'bg-emerald-50 dark:bg-emerald-950/30' },
  'ECE DOMAINS': { icon: Cpu, gradient: 'from-purple-500 to-violet-600', bg: 'bg-purple-50 dark:bg-purple-950/30' },
  'ECONOMICS': { icon: LineChart, gradient: 'from-amber-500 to-orange-600', bg: 'bg-amber-50 dark:bg-amber-950/30' },
  'MECHANICAL ENGINEERING': { icon: Wrench, gradient: 'from-slate-500 to-zinc-700', bg: 'bg-slate-50 dark:bg-slate-950/30' },
  'BIO & LIFE SCIENCES': { icon: FlaskConical, gradient: 'from-green-500 to-lime-600', bg: 'bg-green-50 dark:bg-green-950/30' },
  'CIVIL ENGINEERING': { icon: Building2, gradient: 'from-rose-500 to-pink-600', bg: 'bg-rose-50 dark:bg-rose-950/30' },
}

function getCategoryStyle(category: string) {
  return categoryStyles[category] || { icon: BookOpen, gradient: 'from-gray-500 to-gray-700', bg: 'bg-gray-50 dark:bg-gray-950/30' }
}

type ViewMode = 'grid' | 'list'
type PriceRange = 'all' | 'under-3500' | '3500-5000' | 'above-5000'

export default function CoursesPage() {
  if (getAuthRole() === 'teamlead') return <TLCourses />

  const [searchQuery, setSearchQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [priceRange, setPriceRange] = useState<PriceRange>('all')
  const [viewMode, setViewMode] = useState<ViewMode>('grid')
  const [showFilters, setShowFilters] = useState(false)

  const categories = useMemo(() =>
    Array.from(new Set(mockCourses.map(course => course.category))),
    []
  )

  const filteredCourses = useMemo(() => {
    return mockCourses.filter(course => {
      const matchesSearch = searchQuery === '' ||
        course.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        course.description.toLowerCase().includes(searchQuery.toLowerCase())
      const matchesCategory = categoryFilter === 'all' || course.category === categoryFilter
      const matchesStatus = statusFilter === 'all' || course.status === statusFilter
      let matchesPrice = true
      if (priceRange === 'under-3500') matchesPrice = course.price < 3500
      else if (priceRange === '3500-5000') matchesPrice = course.price >= 3500 && course.price <= 5000
      else if (priceRange === 'above-5000') matchesPrice = course.price > 5000
      return matchesSearch && matchesCategory && matchesStatus && matchesPrice
    })
  }, [searchQuery, categoryFilter, statusFilter, priceRange])

  const activeFiltersCount = [categoryFilter !== 'all', statusFilter !== 'all', priceRange !== 'all'].filter(Boolean).length

  const stats = [
    {
      title: 'Total Courses',
      value: mockCourses.length.toString(),
      icon: BookOpen,
      color: 'text-blue-600 bg-blue-100 dark:bg-blue-900/40',
    },
    {
      title: 'Active Courses',
      value: mockCourses.filter(c => c.status === 'active').length.toString(),
      icon: GraduationCap,
      color: 'text-green-600 bg-green-100 dark:bg-green-900/40',
    },
    {
      title: 'Categories',
      value: categories.length.toString(),
      icon: Grid3X3,
      color: 'text-purple-600 bg-purple-100 dark:bg-purple-900/40',
    },
    {
      title: 'Avg. Price',
      value: formatCurrency(Math.round(mockCourses.reduce((s, c) => s + c.price, 0) / mockCourses.length)),
      icon: IndianRupee,
      color: 'text-orange-600 bg-orange-100 dark:bg-orange-900/40',
    },
  ]

  function clearAllFilters() {
    setCategoryFilter('all')
    setStatusFilter('all')
    setPriceRange('all')
    setSearchQuery('')
  }

  return (
    <div className="p-4 sm:p-6 space-y-5 min-h-screen">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">Courses</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {mockCourses.length} courses across {categories.length} categories
          </p>
        </div>
        <Button className="bg-orange-500 hover:bg-orange-600 text-white shadow-sm w-fit">
          <Plus className="h-4 w-4 mr-2" />
          Add Course
        </Button>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((stat) => (
          <div key={stat.title} className="flex items-center gap-3 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-4">
            <div className={cn("w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0", stat.color)}>
              <stat.icon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{stat.title}</p>
              <p className="text-lg font-bold text-gray-900 dark:text-white">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Search + Filter Bar */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-4 space-y-4">
        {/* Top row: search + view toggle + filter button */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <Input
              placeholder="Search courses..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 h-10 bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant={showFilters ? "default" : "outline"}
              size="sm"
              onClick={() => setShowFilters(!showFilters)}
              className={cn("h-10 px-3", showFilters && "bg-orange-500 hover:bg-orange-600 text-white")}
            >
              <SlidersHorizontal className="h-4 w-4 mr-2" />
              Filters
              {activeFiltersCount > 0 && (
                <span className="ml-1.5 w-5 h-5 rounded-full bg-white/20 text-xs flex items-center justify-center font-bold">
                  {activeFiltersCount}
                </span>
              )}
            </Button>
            <div className="flex items-center border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
              <button
                onClick={() => setViewMode('grid')}
                className={cn("p-2 transition-colors", viewMode === 'grid' ? "bg-orange-50 dark:bg-orange-900/20 text-orange-600" : "text-gray-400 hover:text-gray-600")}
              >
                <Grid3X3 className="h-4 w-4" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={cn("p-2 transition-colors", viewMode === 'list' ? "bg-orange-50 dark:bg-orange-900/20 text-orange-600" : "text-gray-400 hover:text-gray-600")}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Category pills — always visible */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setCategoryFilter('all')}
            className={cn(
              "px-3 py-1.5 rounded-full text-xs font-semibold transition-all",
              categoryFilter === 'all'
                ? "bg-orange-500 text-white shadow-sm"
                : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700"
            )}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={cn(
                "px-3 py-1.5 rounded-full text-xs font-semibold transition-all",
                categoryFilter === cat
                  ? "bg-orange-500 text-white shadow-sm"
                  : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700"
              )}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Expandable filters */}
        {showFilters && (
          <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-gray-100 dark:border-gray-800">
            {/* Status filter */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Status:</span>
              <div className="flex gap-1">
                {['all', 'active', 'draft', 'archived'].map((status) => (
                  <button
                    key={status}
                    onClick={() => setStatusFilter(status)}
                    className={cn(
                      "px-2.5 py-1 rounded-md text-xs font-medium transition-colors capitalize",
                      statusFilter === status
                        ? "bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300"
                        : "text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800"
                    )}
                  >
                    {status === 'all' ? 'All' : status}
                  </button>
                ))}
              </div>
            </div>

            {/* Price filter */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Price:</span>
              <div className="flex gap-1">
                {[
                  { value: 'all' as PriceRange, label: 'All' },
                  { value: 'under-3500' as PriceRange, label: '< ₹3,500' },
                  { value: '3500-5000' as PriceRange, label: '₹3,500–₹5,000' },
                  { value: 'above-5000' as PriceRange, label: '> ₹5,000' },
                ].map((option) => (
                  <button
                    key={option.value}
                    onClick={() => setPriceRange(option.value)}
                    className={cn(
                      "px-2.5 py-1 rounded-md text-xs font-medium transition-colors",
                      priceRange === option.value
                        ? "bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300"
                        : "text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800"
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Clear all */}
            {activeFiltersCount > 0 && (
              <button
                onClick={clearAllFilters}
                className="ml-auto text-xs text-red-500 hover:text-red-600 font-medium flex items-center gap-1"
              >
                <X className="h-3 w-3" />
                Clear all
              </button>
            )}
          </div>
        )}
      </div>

      {/* Results count */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Showing <span className="font-semibold text-gray-900 dark:text-white">{filteredCourses.length}</span> of {mockCourses.length} courses
        </p>
      </div>

      {/* Course Cards — Grid View */}
      {viewMode === 'grid' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredCourses.map((course) => {
            const style = getCategoryStyle(course.category)
            const CategoryIcon = style.icon
            return (
              <div
                key={course.id}
                className="group bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl overflow-hidden hover:shadow-lg hover:border-orange-200 dark:hover:border-orange-800 transition-all duration-200"
              >
                {/* Thumbnail with gradient */}
                <div className={cn("relative h-36 bg-gradient-to-br", style.gradient, "p-4 flex flex-col justify-between")}>
                  <div className="flex items-start justify-between">
                    <Badge
                      className={cn(
                        "text-[10px] font-bold uppercase tracking-wide border-0",
                        course.status === 'active'
                          ? "bg-white/20 text-white backdrop-blur-sm"
                          : "bg-black/20 text-white/80 backdrop-blur-sm"
                      )}
                    >
                      {course.status}
                    </Badge>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button className="w-7 h-7 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center text-white hover:bg-white/30 transition-colors">
                          <MoreHorizontal className="h-4 w-4" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-40">
                        <DropdownMenuItem><Eye className="mr-2 h-4 w-4" />View</DropdownMenuItem>
                        <DropdownMenuItem><Edit className="mr-2 h-4 w-4" />Edit</DropdownMenuItem>
                        <DropdownMenuItem><Copy className="mr-2 h-4 w-4" />Duplicate</DropdownMenuItem>
                        <DropdownMenuItem className="text-red-600"><Trash2 className="mr-2 h-4 w-4" />Delete</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  <div className="flex items-end justify-between">
                    <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
                      <CategoryIcon className="w-6 h-6 text-white" />
                    </div>
                    <div className="text-right">
                      <p className="text-white/70 text-[10px] font-medium uppercase tracking-wide">Price</p>
                      <p className="text-white text-lg font-bold">₹{course.price.toLocaleString('en-IN')}</p>
                    </div>
                  </div>
                </div>

                {/* Content */}
                <div className="p-4 space-y-3">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500 mb-1">
                      {course.category}
                    </p>
                    <h3 className="text-sm font-bold text-gray-900 dark:text-white line-clamp-2 leading-tight group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
                      {course.title}
                    </h3>
                  </div>

                  <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2">
                    {course.description}
                  </p>

                  <div className="flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {course.duration}
                    </span>
                    <span className="flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      {course.studentsEnrolled}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-gray-100 dark:border-gray-800">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center flex-shrink-0">
                        <span className="text-[10px] text-white font-bold">
                          {course.instructor.charAt(0)}
                        </span>
                      </div>
                      <span className="text-xs text-gray-600 dark:text-gray-400 truncate">
                        {course.instructor}
                      </span>
                    </div>
                    <Button variant="ghost" size="sm" className="h-7 px-2 text-xs text-orange-600 hover:text-orange-700 hover:bg-orange-50 dark:hover:bg-orange-900/20">
                      View →
                    </Button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Course Cards — List View */}
      {viewMode === 'list' && (
        <div className="space-y-2">
          {filteredCourses.map((course) => {
            const style = getCategoryStyle(course.category)
            const CategoryIcon = style.icon
            return (
              <div
                key={course.id}
                className="group flex items-center gap-4 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-4 hover:shadow-md hover:border-orange-200 dark:hover:border-orange-800 transition-all duration-200"
              >
                {/* Icon */}
                <div className={cn("w-12 h-12 rounded-xl bg-gradient-to-br flex-shrink-0 flex items-center justify-center", style.gradient)}>
                  <CategoryIcon className="w-6 h-6 text-white" />
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <h3 className="text-sm font-bold text-gray-900 dark:text-white truncate group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
                      {course.title}
                    </h3>
                    <Badge
                      className={cn(
                        "text-[10px] capitalize flex-shrink-0",
                        course.status === 'active'
                          ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 border-0"
                          : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400 border-0"
                      )}
                    >
                      {course.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{course.category}</p>
                </div>

                {/* Meta */}
                <div className="hidden sm:flex items-center gap-5 text-xs text-gray-500 dark:text-gray-400 flex-shrink-0">
                  <span className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {course.duration}
                  </span>
                  <span className="flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" />
                    {course.studentsEnrolled}
                  </span>
                </div>

                {/* Price */}
                <div className="text-right flex-shrink-0">
                  <p className="text-sm font-bold text-gray-900 dark:text-white">₹{course.price.toLocaleString('en-IN')}</p>
                  <p className="text-[10px] text-gray-400">{course.duration}</p>
                </div>

                {/* Actions */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors flex-shrink-0">
                      <MoreHorizontal className="h-4 w-4" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-40">
                    <DropdownMenuItem><Eye className="mr-2 h-4 w-4" />View</DropdownMenuItem>
                    <DropdownMenuItem><Edit className="mr-2 h-4 w-4" />Edit</DropdownMenuItem>
                    <DropdownMenuItem><Copy className="mr-2 h-4 w-4" />Duplicate</DropdownMenuItem>
                    <DropdownMenuItem className="text-red-600"><Trash2 className="mr-2 h-4 w-4" />Delete</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            )
          })}
        </div>
      )}

      {/* Empty state */}
      {filteredCourses.length === 0 && (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-12 text-center">
          <div className="w-16 h-16 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center mx-auto mb-4">
            <BookOpen className="h-8 w-8 text-gray-400" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">No courses found</h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
            Try adjusting your search or filter criteria
          </p>
          <Button variant="outline" size="sm" onClick={clearAllFilters}>
            Clear all filters
          </Button>
        </div>
      )}
    </div>
  )
}
