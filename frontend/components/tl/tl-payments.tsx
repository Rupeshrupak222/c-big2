"use client"
import React, { useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Search } from 'lucide-react'
import { TL_PAYMENTS } from '@/data/team-lead-data'
import { formatCurrency } from '@/lib/utils'

export function TLPayments() {
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')

  const filtered = TL_PAYMENTS.filter(p => {
    const mf = filter === 'all' || p.status === filter
    const ms = p.student.toLowerCase().includes(search.toLowerCase()) || p.course.toLowerCase().includes(search.toLowerCase())
    return mf && ms
  })

  const collected = TL_PAYMENTS.filter(p => p.status === 'paid').reduce((s, p) => s + p.amount, 0)
  const pending = TL_PAYMENTS.filter(p => p.status === 'pending').reduce((s, p) => s + p.amount, 0)

  return (
    <div className="p-6 space-y-6 min-h-screen bg-gray-50">
      <div><h1 className="text-2xl font-bold text-gray-900 tracking-tight">Payments</h1><p className="text-sm text-gray-500 mt-0.5">Team-related payment tracking.</p></div>
      <div className="grid grid-cols-3 gap-4">
        <Card className="border border-gray-100 shadow-sm bg-white"><CardContent className="p-4"><p className="text-xs text-gray-400 uppercase font-semibold">Collected</p><p className="text-xl font-bold text-emerald-600 mt-1">{formatCurrency(collected)}</p></CardContent></Card>
        <Card className="border border-gray-100 shadow-sm bg-white"><CardContent className="p-4"><p className="text-xs text-gray-400 uppercase font-semibold">Pending</p><p className="text-xl font-bold text-yellow-600 mt-1">{formatCurrency(pending)}</p></CardContent></Card>
        <Card className="border border-gray-100 shadow-sm bg-white"><CardContent className="p-4"><p className="text-xs text-gray-400 uppercase font-semibold">Total</p><p className="text-xl font-bold text-gray-900 mt-1">{formatCurrency(collected + pending)}</p></CardContent></Card>
      </div>
      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" /><Input placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" /></div>
        <div className="flex gap-2">{['all','paid','pending','partial'].map(s => (<Badge key={s} variant={filter === s ? 'default' : 'outline'} className="cursor-pointer capitalize" onClick={() => setFilter(s)}>{s}</Badge>))}</div>
      </div>
      <Card className="border border-gray-100 shadow-sm bg-white"><CardContent className="p-0"><div className="overflow-x-auto"><table className="w-full"><thead className="bg-gray-50"><tr>{['Student','Course','Amount','Status','Date','Member'].map(h => <th key={h} className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase text-left">{h}</th>)}</tr></thead><tbody className="divide-y divide-gray-50">{filtered.map(p => (<tr key={p.id} className="hover:bg-gray-50/50"><td className="py-3 px-4 text-sm font-medium text-gray-900">{p.student}</td><td className="py-3 px-4 text-sm text-gray-600">{p.course}</td><td className="py-3 px-4 text-sm font-semibold text-gray-900">{formatCurrency(p.amount)}</td><td className="py-3 px-4"><Badge className={`text-[10px] border-0 ${p.status === 'paid' ? 'bg-emerald-50 text-emerald-700' : p.status === 'pending' ? 'bg-yellow-50 text-yellow-700' : 'bg-blue-50 text-blue-700'}`}>{p.status}</Badge></td><td className="py-3 px-4 text-xs text-gray-400">{p.date.toLocaleDateString()}</td><td className="py-3 px-4 text-sm text-gray-600">{p.member}</td></tr>))}</tbody></table></div>{filtered.length === 0 && <div className="text-center py-12 text-gray-400">No payments found</div>}</CardContent></Card>
    </div>
  )
}
