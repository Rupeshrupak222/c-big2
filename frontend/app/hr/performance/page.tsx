"use client"
import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Award, TrendingUp, Star } from 'lucide-react'
import { HR_PERFORMANCE, HR_EMPLOYEES } from '@/data/hr-data'

export default function HRPerformancePage() {
  const [sortBy, setSortBy] = useState<'overall' | 'attendance' | 'taskCompletion'>('overall')
  const sorted = [...HR_PERFORMANCE].sort((a, b) => b[sortBy] - a[sortBy])
  const topPerformers = sorted.filter(p => p.overall >= 90)
  const needsImprovement = sorted.filter(p => p.overall < 85)

  return (
    <div className="p-6 space-y-6 min-h-screen bg-gray-50">
      <div><h1 className="text-2xl font-bold text-gray-900">Performance</h1><p className="text-sm text-gray-500 mt-0.5">Track and evaluate employee performance metrics.</p></div>

      <div className="grid grid-cols-3 gap-4">
        <Card className="border border-gray-100 shadow-sm bg-white"><CardContent className="p-4 flex items-center gap-3"><div className="bg-yellow-50 p-2 rounded-lg"><Award className="h-4 w-4 text-yellow-500" /></div><div><p className="text-lg font-bold text-gray-900">{topPerformers.length}</p><p className="text-xs text-gray-400">Top Performers</p></div></CardContent></Card>
        <Card className="border border-gray-100 shadow-sm bg-white"><CardContent className="p-4 flex items-center gap-3"><div className="bg-red-50 p-2 rounded-lg"><TrendingUp className="h-4 w-4 text-red-500" /></div><div><p className="text-lg font-bold text-gray-900">{needsImprovement.length}</p><p className="text-xs text-gray-400">Needs Improvement</p></div></CardContent></Card>
        <Card className="border border-gray-100 shadow-sm bg-white"><CardContent className="p-4 flex items-center gap-3"><div className="bg-blue-50 p-2 rounded-lg"><Star className="h-4 w-4 text-blue-500" /></div><div><p className="text-lg font-bold text-gray-900">{Math.round(HR_PERFORMANCE.reduce((s, p) => s + p.overall, 0) / HR_PERFORMANCE.length)}%</p><p className="text-xs text-gray-400">Avg Score</p></div></CardContent></Card>
      </div>

      <div className="flex gap-1.5">{(['overall','attendance','taskCompletion'] as const).map(k => (<button key={k} onClick={() => setSortBy(k)} className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize ${sortBy === k ? 'bg-orange-500 text-white' : 'bg-gray-100 text-gray-500'}`}>{k === 'taskCompletion' ? 'Tasks' : k}</button>))}</div>

      <Card className="border border-gray-100 shadow-sm bg-white"><CardContent className="p-0"><div className="overflow-x-auto"><table className="w-full"><thead className="bg-gray-50"><tr>{['Rank','Employee','Attendance','Tasks','Punctuality','Rating','Overall'].map(h => <th key={h} className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase text-left">{h}</th>)}</tr></thead><tbody className="divide-y divide-gray-50">
        {sorted.map((p, i) => {
          const emp = HR_EMPLOYEES.find(e => e.id === p.id)
          return (
            <tr key={p.id} className="hover:bg-gray-50/50">
              <td className="py-3 px-4"><span className={`w-6 h-6 rounded-full inline-flex items-center justify-center text-xs font-bold ${i === 0 ? 'bg-yellow-100 text-yellow-700' : i === 1 ? 'bg-gray-100 text-gray-600' : 'bg-orange-50 text-orange-600'}`}>#{i + 1}</span></td>
              <td className="py-3 px-4"><div className="flex items-center gap-2"><Avatar className="h-7 w-7"><AvatarImage src={emp?.avatar} /><AvatarFallback className="bg-orange-50 text-orange-700 text-[10px] font-bold">{p.name.split(' ').map(n => n[0]).join('')}</AvatarFallback></Avatar><div><p className="text-sm font-semibold text-gray-900">{p.name}</p><p className="text-xs text-gray-400">{p.department}</p></div></div></td>
              <td className="py-3 px-4"><div className="flex items-center gap-2"><Progress value={p.attendance} className="h-1.5 w-12" /><span className="text-xs text-gray-600">{p.attendance}%</span></div></td>
              <td className="py-3 px-4"><div className="flex items-center gap-2"><Progress value={p.taskCompletion} className="h-1.5 w-12" /><span className="text-xs text-gray-600">{p.taskCompletion}%</span></div></td>
              <td className="py-3 px-4 text-sm text-gray-600">{p.punctuality}%</td>
              <td className="py-3 px-4 text-sm text-gray-600">⭐ {p.managerRating}</td>
              <td className="py-3 px-4"><Badge className={`text-[10px] border-0 ${p.overall >= 90 ? 'bg-emerald-50 text-emerald-700' : p.overall >= 80 ? 'bg-blue-50 text-blue-700' : 'bg-yellow-50 text-yellow-700'}`}>{p.overall}%</Badge></td>
            </tr>
          )
        })}
      </tbody></table></div></CardContent></Card>
    </div>
  )
}
