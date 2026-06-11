"use client"

import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Input } from '@/components/ui/input'
import { Search, Download, Filter, MoreHorizontal, Eye } from 'lucide-react'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { mockPayments } from '@/data/mock-data'
import { formatCurrency, formatDate, getInitials } from '@/lib/utils'
import { useToast, ToastContainer } from '@/components/ui/toast'

export function RecentTransactions() {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const { toasts, addToast, removeToast } = useToast()

  const filtered = mockPayments.filter(t => {
    const ms = t.student.name.toLowerCase().includes(search.toLowerCase()) || t.course.title.toLowerCase().includes(search.toLowerCase())
    const mf = filter === 'all' || t.status === filter
    return ms && mf
  })

  function handleExport() {
    const rows = [['ID','Student','Course','Amount','Status','Date','Method']]
    filtered.forEach(t => rows.push([t.transactionId, t.student.name, t.course.title, t.amount.toString(), t.status, formatDate(t.dueDate), t.paymentMethod || '']))
    const blob = new Blob([rows.map(r => r.join(',')).join('\n')], { type: 'text/csv' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'transactions.csv'; a.click()
    addToast({ title: 'Exported', description: 'transactions.csv downloaded', type: 'success' })
  }

  return (
    <Card className="border border-gray-200 shadow-sm bg-white overflow-hidden">
      <CardHeader className="border-b border-gray-100 px-5 py-4">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-bold flex items-center gap-2">
            Recent Transactions
            <Badge variant="outline" className="text-xs font-medium">{filtered.length}</Badge>
          </CardTitle>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="h-8 text-xs" onClick={handleExport}>
              <Download className="h-3.5 w-3.5 mr-1.5" />Export
            </Button>
            <Button variant="outline" size="sm" className="h-8 w-8 p-0">
              <Filter className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        <div className="flex items-center gap-3 mt-3">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
            <Input placeholder="Search transactions..." value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-8 text-xs" />
          </div>
          <div className="flex gap-1.5">
            {['all', 'paid', 'pending', 'overdue'].map(s => (
              <button key={s} onClick={() => setFilter(s)}
                className={`px-2.5 py-1 rounded-full text-xs font-medium capitalize transition-all ${filter === s ? 'bg-orange-500 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}>
                {s === 'all' ? 'All' : s}
              </button>
            ))}
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {/* Compact list view instead of wide table */}
        <div className="divide-y divide-gray-50">
          {filtered.map((t) => (
            <div key={t.id} className="flex items-center gap-3 px-5 py-3 hover:bg-gray-50/70 transition-colors">
              {/* Avatar */}
              <Avatar className="h-9 w-9 flex-shrink-0">
                <AvatarImage src={t.student.avatar} />
                <AvatarFallback className="bg-orange-50 text-orange-700 text-xs font-bold">{getInitials(t.student.name)}</AvatarFallback>
              </Avatar>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-gray-900 truncate">{t.student.name}</p>
                  <Badge className={`text-[9px] px-1.5 py-0 h-4 border-0 flex-shrink-0 ${
                    t.status === 'paid' ? 'bg-emerald-50 text-emerald-700' :
                    t.status === 'pending' ? 'bg-yellow-50 text-yellow-700' :
                    'bg-red-50 text-red-600'
                  }`}>
                    {t.status === 'paid' ? 'Paid' : t.status === 'pending' ? 'Pending' : 'Overdue'}
                  </Badge>
                </div>
                <p className="text-xs text-gray-400 truncate">{t.course.title} • {formatDate(t.dueDate)}</p>
              </div>

              {/* Amount */}
              <div className="text-right flex-shrink-0">
                <p className="text-sm font-bold text-gray-900">{formatCurrency(t.amount)}</p>
                <p className="text-[10px] text-gray-400">{t.paymentMethod || 'N/A'}</p>
              </div>

              {/* Actions */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-gray-100 text-gray-400 flex-shrink-0">
                    <MoreHorizontal className="h-4 w-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-40">
                  <DropdownMenuItem onClick={() => addToast({ title: 'Viewing', description: t.transactionId, type: 'info' })}>
                    <Eye className="mr-2 h-3.5 w-3.5" />View
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => {
                    const txt = `Receipt: ${t.transactionId}\nStudent: ${t.student.name}\nCourse: ${t.course.title}\nAmount: ${formatCurrency(t.amount)}\nStatus: ${t.status}`
                    const blob = new Blob([txt], { type: 'text/plain' })
                    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `receipt-${t.transactionId}.txt`; a.click()
                    addToast({ title: 'Downloaded', type: 'success' })
                  }}>
                    <Download className="mr-2 h-3.5 w-3.5" />Receipt
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ))}
        </div>

        {filtered.length === 0 && (
          <div className="text-center py-10 text-gray-400 text-sm">No transactions found</div>
        )}
      </CardContent>

      <ToastContainer toasts={toasts} onClose={removeToast} />
    </Card>
  )
}
