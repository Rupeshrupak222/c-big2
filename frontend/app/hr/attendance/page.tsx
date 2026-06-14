"use client"
import React, { useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Search, Calendar, CheckCircle, XCircle, Clock } from 'lucide-react'
import { HR_ATTENDANCE } from '@/data/hr-data'

const statusStyles: Record<string, string> = { present: 'bg-emerald-50 text-emerald-700', absent: 'bg-red-50 text-red-600', late: 'bg-yellow-50 text-yellow-700', halfday: 'bg-blue-50 text-blue-700', wfh: 'bg-violet-50 text-violet-700' }

export default function HRAttendancePage() {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')

  const filtered = HR_ATTENDANCE.filter(a => {
    const ms = a.name.toLowerCase().includes(search.toLowerCase())
    const mf = filter === 'all' || a.status === filter
    return ms && mf
  })

  const present = HR_ATTENDANCE.filter(a => a.status === 'present' || a.status === 'wfh').length
  const rate = Math.round((present / HR_ATTENDANCE.length) * 100)

  return (
    <div className="p-6 space-y-6 min-h-screen bg-gray-50">
      <div><h1 className="text-2xl font-bold text-gray-900">Attendance</h1><p className="text-sm text-gray-500 mt-0.5">Track daily employee attendance.</p></div>

      <div className="grid grid-cols-4 gap-4">
        {[{ l: 'Present', v: HR_ATTENDANCE.filter(a => a.status === 'present').length, i: CheckCircle, c: 'bg-emerald-50 text-emerald-500' }, { l: 'Absent', v: HR_ATTENDANCE.filter(a => a.status === 'absent').length, i: XCircle, c: 'bg-red-50 text-red-500' }, { l: 'Late', v: HR_ATTENDANCE.filter(a => a.status === 'late').length, i: Clock, c: 'bg-yellow-50 text-yellow-500' }, { l: 'Attendance Rate', v: `${rate}%`, i: Calendar, c: 'bg-blue-50 text-blue-500' }].map((s, i) => (
          <Card key={i} className="border border-gray-100 shadow-sm bg-white"><CardContent className="p-4 flex items-center gap-3"><div className={`${s.c} p-2 rounded-lg`}><s.i className="h-4 w-4" /></div><div><p className="text-lg font-bold text-gray-900">{s.v}</p><p className="text-xs text-gray-400">{s.l}</p></div></CardContent></Card>
        ))}
      </div>

      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" /><Input placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" /></div>
        <div className="flex gap-1.5">{['all','present','absent','late','halfday','wfh'].map(s => (<button key={s} onClick={() => setFilter(s)} className={`px-2.5 py-1 rounded-lg text-xs font-medium capitalize ${filter === s ? 'bg-orange-500 text-white' : 'bg-gray-100 text-gray-500'}`}>{s === 'all' ? 'All' : s === 'wfh' ? 'WFH' : s}</button>))}</div>
      </div>

      <Card className="border border-gray-100 shadow-sm bg-white"><CardContent className="p-0"><div className="overflow-x-auto"><table className="w-full"><thead className="bg-gray-50"><tr>{['Employee','Date','Check In','Check Out','Hours','Status'].map(h => <th key={h} className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase text-left">{h}</th>)}</tr></thead><tbody className="divide-y divide-gray-50">
        {filtered.map(a => (
          <tr key={a.id} className="hover:bg-gray-50/50">
            <td className="py-3 px-4 text-sm font-medium text-gray-900">{a.name}</td>
            <td className="py-3 px-4 text-xs text-gray-500">{a.date.toLocaleDateString()}</td>
            <td className="py-3 px-4 text-sm text-gray-600">{a.checkIn}</td>
            <td className="py-3 px-4 text-sm text-gray-600">{a.checkOut}</td>
            <td className="py-3 px-4 text-sm text-gray-600">{a.hours}</td>
            <td className="py-3 px-4"><Badge className={`text-[10px] border-0 capitalize ${statusStyles[a.status] || 'bg-gray-100 text-gray-500'}`}>{a.status === 'wfh' ? 'WFH' : a.status}</Badge></td>
          </tr>
        ))}
      </tbody></table></div></CardContent></Card>
    </div>
  )
}
