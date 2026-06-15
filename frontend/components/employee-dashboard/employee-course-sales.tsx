'use client'

import React from 'react'
import { motion } from 'framer-motion'
import { BookOpen, TrendingUp } from 'lucide-react'
import { formatCurrency } from '@/lib/utils'

interface CourseSale {
  courseId: string
  courseName: string
  category: string
  revenue: number
  totalSales: number
}

interface Props {
  courseSales: CourseSale[]
}

const COLORS = [
  'from-orange-400 to-rose-400',
  'from-blue-400 to-indigo-400',
  'from-emerald-400 to-teal-400',
  'from-violet-400 to-purple-400',
  'from-amber-400 to-orange-400',
  'from-pink-400 to-rose-400',
]

export function EmployeeCourseSales({ courseSales }: Props) {
  const maxRevenue = Math.max(...courseSales.map(c => c.revenue), 1)
  const totalRevenue = courseSales.reduce((sum, c) => sum + c.revenue, 0)

  return (
    <div className="rounded-2xl bg-white dark:bg-gray-800/80 border border-gray-100 dark:border-gray-700/50 overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-700/50 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center">
            <BookOpen className="w-4 h-4 text-white" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Course Sales</h3>
            <p className="text-[11px] text-gray-400">{formatCurrency(totalRevenue)} total</p>
          </div>
        </div>
        <div className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-semibold bg-emerald-50 dark:bg-emerald-900/20 px-2 py-1 rounded-lg">
          <TrendingUp className="w-3 h-3" />
          {courseSales.length} courses
        </div>
      </div>

      <div className="p-5">
        {courseSales.length > 0 ? (
          <div className="space-y-4">
            {courseSales.map((course, index) => (
              <motion.div
                key={course.courseId}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.06 }}
                className="space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                      {course.courseName}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[10px] text-gray-400 uppercase tracking-wide font-medium">
                        {course.category}
                      </span>
                      <span className="text-[10px] text-gray-300">•</span>
                      <span className="text-[10px] text-gray-400 font-medium">
                        {course.totalSales} sale{course.totalSales !== 1 ? 's' : ''}
                      </span>
                    </div>
                  </div>
                  <p className="text-sm font-bold text-gray-900 dark:text-white ml-3 tabular-nums">
                    {formatCurrency(course.revenue)}
                  </p>
                </div>
                {/* Progress bar */}
                <div className="w-full h-2 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                  <motion.div
                    className={`h-full bg-gradient-to-r ${COLORS[index % COLORS.length]} rounded-full`}
                    initial={{ width: 0 }}
                    animate={{ width: `${(course.revenue / maxRevenue) * 100}%` }}
                    transition={{ delay: 0.3 + index * 0.08, duration: 0.6, ease: 'easeOut' }}
                  />
                </div>
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="text-center py-10">
            <div className="w-12 h-12 mx-auto rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center mb-3">
              <BookOpen className="w-5 h-5 text-gray-400" />
            </div>
            <p className="text-sm text-gray-400 font-medium">No course sales yet</p>
          </div>
        )}
      </div>
    </div>
  )
}
