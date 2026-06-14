"use client"
import React, { useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ToastContainer, useToast } from '@/components/ui/toast'
import { Clock, CheckCircle, XCircle } from 'lucide-react'
import { HR_LEAVES } from '@/data/hr-data'

export default function HRLeavesPage() {
  const [leaves, setLeaves] = useState(HR_LEAVES)
  const { toasts, addToast, removeToast } = useToast()
  const [filter, setFilter] = useState('all')

  const filtered = leaves.filter(l => filter === 'all' || l.status === filter)

  function handleAction(id: string, action: 'approved' | 'rejected') {
    setLeaves(prev => prev.map(l => l.id === id ? { ...l, status: action as any } : l))
    addToast({ title: `Leave ${action === 'approved' ? 'Approved' : 'Rejected'}`, type: action === 'approved' ? 'success' : 'info' })
  }

  return (
    <div className="p-6 space-y-6 min-h-screen bg-gray-50">
      <div><h1 className="text-2xl font-bold text-gray-900">Leave Management</h1><p className="text-sm text-gray-500 mt-0.5">Approve, reject, or forward leave requests.</p></div>

      <div className="grid grid-cols-3 gap-4">
        {[{ l: 'Pending', v: leaves.filter(l => l.status === 'pending').length, i: Clock, c: 'bg-yellow-50 text-yellow-500' }, { l: 'Approved', v: leaves.filter(l => l.status === 'approved').length, i: CheckCircle, c: 'bg-emerald-50 text-emerald-500' }, { l: 'Rejected', v: leaves.filter(l => l.status === 'rejected').length, i: XCircle, c: 'bg-red-50 text-red-500' }].map((s, i) => (
          <Card key={i} className="border border-gray-100 shadow-sm bg-white"><CardContent className="p-4 flex items-center gap-3"><div className={`${s.c} p-2 rounded-lg`}><s.i className="h-4 w-4" /></div><div><p className="text-lg font-bold text-gray-900">{s.v}</p><p className="text-xs text-gray-400">{s.l}</p></div></CardContent></Card>
        ))}
      </div>

      <div className="flex gap-1.5">{['all','pending','approved','rejected'].map(s => (<button key={s} onClick={() => setFilter(s)} className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize ${filter === s ? 'bg-orange-500 text-white' : 'bg-gray-100 text-gray-500'}`}>{s}</button>))}</div>

      <div className="space-y-3">
        {filtered.map(l => (
          <Card key={l.id} className="border border-gray-100 shadow-sm bg-white">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-gray-900">{l.employee}</p>
                <p className="text-xs text-gray-500">{l.type} • {l.from.toLocaleDateString()} to {l.to.toLocaleDateString()}</p>
                <p className="text-xs text-gray-400 mt-1">Reason: {l.reason}</p>
              </div>
              <div className="flex items-center gap-2">
                {l.status === 'pending' ? (
                  <>
                    <button onClick={() => handleAction(l.id, 'approved')} className="px-3 py-1.5 bg-emerald-50 text-emerald-700 text-xs font-semibold rounded-lg hover:bg-emerald-100">Approve</button>
                    <button onClick={() => handleAction(l.id, 'rejected')} className="px-3 py-1.5 bg-red-50 text-red-600 text-xs font-semibold rounded-lg hover:bg-red-100">Reject</button>
                  </>
                ) : (
                  <Badge className={`text-[10px] border-0 ${l.status === 'approved' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>{l.status}</Badge>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
        {filtered.length === 0 && <div className="text-center py-12 text-gray-400">No leave requests</div>}
      </div>
      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  )
}
