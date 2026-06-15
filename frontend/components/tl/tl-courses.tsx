"use client"
import React from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { BookOpen, Users, DollarSign, TrendingUp } from 'lucide-react'
import { TL_STUDENTS, TL_SALES } from '@/data/team-lead-data'
import { formatCurrency } from '@/lib/utils'

export function TLCourses() {
  const courses = ['Full Stack Web Dev', 'Data Science & ML', 'Digital Marketing', 'Mobile App Dev']
  const stats = courses.map(c => {
    const studs = TL_STUDENTS.filter(s => s.course === c).length
    const sls = TL_SALES.filter(s => s.course.includes(c.split(' ')[0])).length
    const rev = TL_SALES.filter(s => s.course.includes(c.split(' ')[0])).reduce((sum, s) => sum + s.amount, 0)
    return { name: c, students: studs, sales: sls, revenue: rev, conversion: studs > 0 ? Math.round((sls / studs) * 100) : 0 }
  }).filter(c => c.students > 0 || c.sales > 0)

  return (
    <div className="p-6 space-y-6 min-h-screen">
      <div><h1 className="text-2xl font-bold text-gray-900 tracking-tight">Courses</h1><p className="text-sm text-gray-500 mt-0.5">Course performance for your team.</p></div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {stats.map((c, i) => (
          <Card key={i} className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 hover:shadow-md transition-shadow">
            <CardContent className="p-5">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3"><div className="bg-orange-50 p-2.5 rounded-xl"><BookOpen className="h-5 w-5 text-orange-500" /></div><div><p className="font-semibold text-gray-900">{c.name}</p><p className="text-xs text-gray-400">{c.students} students enrolled by team</p></div></div>
                <Badge className="bg-emerald-50 text-emerald-700 border-0 text-xs">{c.conversion}% conv.</Badge>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-gray-50 rounded-lg p-3 text-center"><Users className="h-3.5 w-3.5 text-blue-500 mx-auto mb-1" /><p className="text-sm font-bold">{c.students}</p><p className="text-[10px] text-gray-400">Students</p></div>
                <div className="bg-gray-50 rounded-lg p-3 text-center"><DollarSign className="h-3.5 w-3.5 text-emerald-500 mx-auto mb-1" /><p className="text-sm font-bold">{formatCurrency(c.revenue)}</p><p className="text-[10px] text-gray-400">Revenue</p></div>
                <div className="bg-gray-50 rounded-lg p-3 text-center"><TrendingUp className="h-3.5 w-3.5 text-orange-500 mx-auto mb-1" /><p className="text-sm font-bold">{c.sales}</p><p className="text-[10px] text-gray-400">Sales</p></div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
