"use client"
import React, { useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Search, Download } from 'lucide-react'
import { TL_STUDENTS } from '@/data/team-lead-data'
import { formatCurrency } from '@/lib/utils'
import { useToast, ToastContainer } from '@/components/ui/toast'

export function TLStudents() {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const { toasts, addToast, removeToast } = useToast()

  const filtered = TL_STUDENTS.filter(s => {
    const ms = s.name.toLowerCase().includes(search.toLowerCase()) || s.course.toLowerCase().includes(search.toLowerCase())
    const mf = statusFilter === 'all' || s.paymentStatus === statusFilter
    return ms && mf
  })

  function handleExport() {
    const rows = [['Name','Course','Assigned Member','Payment Status','Enrolled','Amount']]
    filtered.forEach(s => rows.push([s.name, s.course, s.assignedMember, s.paymentStatus, s.enrolledAt.toLocaleDateString(), s.amount.toString()]))
    const blob = new Blob([rows.map(r => r.join(',')).join('\n')], { type: 'text/csv' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'team-students.csv'; a.click()
    addToast({ title: 'Exported', description: 'team-students.csv downloaded.', type: 'success' })
  }

  return (
    <div className="p-6 space-y-6 min-h-screen">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-gray-900 tracking-tight">Students</h1><p className="text-sm text-gray-500 mt-0.5">Students enrolled by your team.</p></div>
        <Button variant="outline" onClick={handleExport}><Download className="h-4 w-4 mr-2" />Export CSV</Button>
      </div>
      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" /><Input placeholder="Search students..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" /></div>
        <div className="flex gap-2">{['all','paid','pending','partial'].map(s => (<Badge key={s} variant={statusFilter === s ? 'default' : 'outline'} className="cursor-pointer capitalize" onClick={() => setStatusFilter(s)}>{s}</Badge>))}</div>
      </div>
      <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900"><CardContent className="p-0"><div className="overflow-x-auto"><table className="w-full min-w-[700px]"><thead className="bg-gray-50"><tr>{['Student','Course','Assigned Member','Payment','Enrolled','Amount'].map(h => <th key={h} className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase text-left">{h}</th>)}</tr></thead><tbody className="divide-y divide-gray-50">{filtered.map(s => (<tr key={s.id} className="hover:bg-gray-50/50"><td className="py-3 px-4 text-sm font-medium text-gray-900">{s.name}</td><td className="py-3 px-4 text-sm text-gray-600">{s.course}</td><td className="py-3 px-4 text-sm text-gray-600">{s.assignedMember}</td><td className="py-3 px-4"><Badge className={`text-[10px] border-0 ${s.paymentStatus === 'paid' ? 'bg-emerald-50 text-emerald-700' : s.paymentStatus === 'pending' ? 'bg-yellow-50 text-yellow-700' : 'bg-blue-50 text-blue-700'}`}>{s.paymentStatus}</Badge></td><td className="py-3 px-4 text-xs text-gray-400">{s.enrolledAt.toLocaleDateString()}</td><td className="py-3 px-4 text-sm font-semibold text-gray-900">{formatCurrency(s.amount)}</td></tr>))}</tbody></table></div>{filtered.length === 0 && <div className="text-center py-12 text-gray-400">No students found</div>}</CardContent></Card>
      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  )
}
