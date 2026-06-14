"use client"
import React from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ToastContainer, useToast } from '@/components/ui/toast'
import { Download, DollarSign, CreditCard, TrendingUp } from 'lucide-react'
import { HR_PAYROLL } from '@/data/hr-data'
import { formatCurrency } from '@/lib/utils'

export default function HRPayrollPage() {
  const { toasts, addToast, removeToast } = useToast()
  const totalSalary = HR_PAYROLL.reduce((s, p) => s + p.netSalary, 0)
  const paid = HR_PAYROLL.filter(p => p.status === 'paid').length

  function handleDownloadSlip(name: string) {
    addToast({ title: 'Salary Slip Downloaded', description: `${name}'s salary slip generated.`, type: 'success' })
  }

  return (
    <div className="p-6 space-y-6 min-h-screen bg-gray-50">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-gray-900">Payroll</h1><p className="text-sm text-gray-500 mt-0.5">Salary management and payslip generation.</p></div>
        <Button variant="outline" onClick={() => addToast({ title: 'Report Generated', type: 'success' })}><Download className="h-4 w-4 mr-2" />Payroll Report</Button>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {[{ l: 'Total Payroll', v: formatCurrency(totalSalary), i: DollarSign, c: 'bg-emerald-50 text-emerald-500' }, { l: 'Paid', v: `${paid}/${HR_PAYROLL.length}`, i: CreditCard, c: 'bg-blue-50 text-blue-500' }, { l: 'Avg Salary', v: formatCurrency(Math.round(totalSalary / HR_PAYROLL.length)), i: TrendingUp, c: 'bg-orange-50 text-orange-500' }].map((s, i) => (
          <Card key={i} className="border border-gray-100 shadow-sm bg-white"><CardContent className="p-4 flex items-center gap-3"><div className={`${s.c} p-2 rounded-lg`}><s.i className="h-4 w-4" /></div><div><p className="text-lg font-bold text-gray-900">{s.v}</p><p className="text-xs text-gray-400">{s.l}</p></div></CardContent></Card>
        ))}
      </div>

      <Card className="border border-gray-100 shadow-sm bg-white"><CardContent className="p-0"><div className="overflow-x-auto"><table className="w-full"><thead className="bg-gray-50"><tr>{['Employee','Department','Salary','Bonus','Deductions','Net Salary','Status','Actions'].map(h => <th key={h} className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase text-left">{h}</th>)}</tr></thead><tbody className="divide-y divide-gray-50">
        {HR_PAYROLL.map(p => (
          <tr key={p.id} className="hover:bg-gray-50/50">
            <td className="py-3 px-4 text-sm font-medium text-gray-900">{p.employee}</td>
            <td className="py-3 px-4 text-sm text-gray-600">{p.department}</td>
            <td className="py-3 px-4 text-sm text-gray-600">{formatCurrency(p.salary)}</td>
            <td className="py-3 px-4 text-sm text-emerald-600">+{formatCurrency(p.bonus)}</td>
            <td className="py-3 px-4 text-sm text-red-500">-{formatCurrency(p.deductions)}</td>
            <td className="py-3 px-4 text-sm font-bold text-gray-900">{formatCurrency(p.netSalary)}</td>
            <td className="py-3 px-4"><Badge className={`text-[10px] border-0 ${p.status === 'paid' ? 'bg-emerald-50 text-emerald-700' : 'bg-yellow-50 text-yellow-700'}`}>{p.status}</Badge></td>
            <td className="py-3 px-4"><button onClick={() => handleDownloadSlip(p.employee)} className="text-xs text-orange-500 hover:text-orange-700 font-medium">Download Slip</button></td>
          </tr>
        ))}
      </tbody></table></div></CardContent></Card>
      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  )
}
