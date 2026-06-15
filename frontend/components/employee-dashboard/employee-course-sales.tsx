'use client'

import React from 'react'
import { motion } from 'framer-motion'
import { BookOpen } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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

export function EmployeeCourseSales({ courseSales }: Props) {
  const maxRevenue = Math.max(...courseSales.map(c => c.revenue), 1)

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.25, duration: 0.4 }}
    >
      <Card className="border-0 shadow-md bg-white dark:bg-gray-800 h-full">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-orange-500" />
            Course-wise Sales
            <span className="ml-auto text-xs font-normal text-gray-400">
              {courseSales.length} courses
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {courseSales.length > 0 ? (
            <div className="space-y-3">
              {courseSales.map((course, index) => (
                <div key={course.courseId} className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                        {course.courseName}
                      </p>
                      <p className="text-[10px] text-gray-400 uppercase tracking-wide">
                        {course.category} • {course.totalSales} sale{course.totalSales !== 1 ? 's' : ''}
                      </p>
                    </div>
                    <p className="text-sm font-semibold text-gray-900 dark:text-white ml-3">
                      {formatCurrency(course.revenue)}
                    </p>
                  </div>
                  {/* Progress bar */}
                  <div className="w-full h-1.5 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                    <motion.div
                      className="h-full bg-gradient-to-r from-orange-400 to-orange-500 rounded-full"
                      initial={{ width: 0 }}
                      animate={{ width: `${(course.revenue / maxRevenue) * 100}%` }}
                      transition={{ delay: 0.3 + index * 0.05, duration: 0.5 }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-6 text-sm text-gray-400">
              No course sales yet
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  )
}
