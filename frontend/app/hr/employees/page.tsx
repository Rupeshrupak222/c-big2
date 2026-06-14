"use client"

import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Modal } from '@/components/ui/modal'
import { ToastContainer, useToast } from '@/components/ui/toast'
import { Search, Plus, Eye, Edit, Trash2, Users, UserCheck, UserPlus, Download } from 'lucide-react'
import { HR_EMPLOYEES } from '@/data/hr-data'
import { formatCurrency } from '@/lib/utils'

export default function HREmployeesPage() {
  const [employees, setEmployees] = useState(HR_EMPLOYEES)
  const [search, setSearch] = useState('')
  const [deptFilter, setDeptFilter] = useState('all')
  const [addOpen, setAddOpen] = useState(false)
  const [viewOpen, setViewOpen] = useState(false)
  const [selected, setSelected] = useState<typeof HR_EMPLOYEES[0] | null>(null)
  const [form, setForm] = useState({ name: '', email: '', phone: '', department: 'Sales', designation: '', salary: '', reportingManager: '' })
  const { toasts, addToast, removeToast } = useToast()

  const depts = ['all', ...new Set(employees.map(e => e.department))]
  const filtered = employees.filter(e => {
    const ms = e.name.toLowerCase().includes(search.toLowerCase()) || e.email.toLowerCase().includes(search.toLowerCase())
    const md = deptFilter === 'all' || e.department === deptFilter
    return ms && md
  })

  function handleAdd() {
    if (!form.name || !form.email) { addToast({ title: 'Name and email required', type: 'error' }); return }
    const newEmp = { ...form, id: `EMP${Date.now()}`, avatar: '', joiningDate: new Date(), salary: parseInt(form.salary) || 0, status: 'active' as const, dob: new Date('1995-01-01') }
    setEmployees(prev => [newEmp, ...prev])
    setAddOpen(false); setForm({ name: '', email: '', phone: '', department: 'Sales', designation: '', salary: '', reportingManager: '' })
    addToast({ title: 'Employee Added', description: `${form.name} has been added. Login credentials generated.`, type: 'success' })
  }

  function handleDeactivate(emp: typeof HR_EMPLOYEES[0]) {
    setEmployees(prev => prev.map(e => e.id === emp.id ? { ...e, status: e.status === 'active' ? 'inactive' as const : 'active' as const } : e))
    addToast({ title: emp.status === 'active' ? 'Deactivated' : 'Activated', description: `${emp.name} status updated.`, type: 'info' })
  }

  function handleExport() {
    const rows = [['ID','Name','Email','Phone','Department','Designation','Joining Date','Status','Salary']]
    filtered.forEach(e => rows.push([e.id, e.name, e.email, e.phone, e.department, e.designation, e.joiningDate.toLocaleDateString(), e.status, e.salary.toString()]))
    const blob = new Blob([rows.map(r => r.join(',')).join('\n')], { type: 'text/csv' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'employees.csv'; a.click()
    addToast({ title: 'Exported', type: 'success' })
  }

  return (
    <div className="p-6 space-y-6 min-h-screen bg-gray-50">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-gray-900">Employees</h1><p className="text-sm text-gray-500 mt-0.5">Manage all employees in the organization.</p></div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleExport}><Download className="h-4 w-4 mr-2" />Export</Button>
          <Button className="bg-orange-500 hover:bg-orange-600 text-white" onClick={() => setAddOpen(true)}><Plus className="h-4 w-4 mr-2" />Add Employee</Button>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4">
        {[{ l: 'Total', v: employees.length, i: Users, c: 'bg-blue-50 text-blue-500' }, { l: 'Active', v: employees.filter(e => e.status === 'active').length, i: UserCheck, c: 'bg-emerald-50 text-emerald-500' }, { l: 'New This Month', v: 3, i: UserPlus, c: 'bg-orange-50 text-orange-500' }, { l: 'Departments', v: new Set(employees.map(e => e.department)).size, i: Users, c: 'bg-violet-50 text-violet-500' }].map((s, i) => (
          <Card key={i} className="border border-gray-100 shadow-sm bg-white"><CardContent className="p-4 flex items-center gap-3"><div className={`${s.c} p-2 rounded-lg`}><s.i className="h-4 w-4" /></div><div><p className="text-lg font-bold text-gray-900">{s.v}</p><p className="text-xs text-gray-400">{s.l}</p></div></CardContent></Card>
        ))}
      </div>

      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" /><Input placeholder="Search employees..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" /></div>
        <div className="flex gap-1.5">{depts.map(d => (<button key={d} onClick={() => setDeptFilter(d)} className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-all ${deptFilter === d ? 'bg-orange-500 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}>{d}</button>))}</div>
      </div>

      <Card className="border border-gray-100 shadow-sm bg-white"><CardContent className="p-0"><div className="overflow-x-auto"><table className="w-full"><thead className="bg-gray-50"><tr>{['Employee','Department','Designation','Joined','Salary','Status','Actions'].map(h => <th key={h} className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase text-left">{h}</th>)}</tr></thead><tbody className="divide-y divide-gray-50">
        {filtered.map(e => (
          <tr key={e.id} className="hover:bg-gray-50/50">
            <td className="py-3 px-4"><div className="flex items-center gap-3"><Avatar className="h-9 w-9"><AvatarImage src={e.avatar} /><AvatarFallback className="bg-orange-50 text-orange-700 text-xs font-bold">{e.name.split(' ').map(n => n[0]).join('')}</AvatarFallback></Avatar><div><p className="text-sm font-semibold text-gray-900">{e.name}</p><p className="text-xs text-gray-400">{e.email}</p></div></div></td>
            <td className="py-3 px-4 text-sm text-gray-600">{e.department}</td>
            <td className="py-3 px-4 text-sm text-gray-600">{e.designation}</td>
            <td className="py-3 px-4 text-xs text-gray-400">{e.joiningDate.toLocaleDateString()}</td>
            <td className="py-3 px-4 text-sm font-medium text-gray-900">{formatCurrency(e.salary)}</td>
            <td className="py-3 px-4"><Badge className={`text-[10px] border-0 ${e.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>{e.status}</Badge></td>
            <td className="py-3 px-4"><div className="flex gap-1">
              <button onClick={() => { setSelected(e); setViewOpen(true) }} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400"><Eye className="h-3.5 w-3.5" /></button>
              <button onClick={() => handleDeactivate(e)} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400"><Edit className="h-3.5 w-3.5" /></button>
            </div></td>
          </tr>
        ))}
      </tbody></table></div>{filtered.length === 0 && <div className="text-center py-12 text-gray-400">No employees found</div>}</CardContent></Card>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Employee">
        <div className="space-y-3">
          {[['Full Name','name','text'],['Email','email','email'],['Phone','phone','tel'],['Department','department','text'],['Designation','designation','text'],['Salary','salary','number'],['Reporting Manager','reportingManager','text']].map(([l,f,t]) => (
            <div key={f}><label className="text-sm font-semibold text-gray-700 block mb-1">{l}</label><Input type={t} value={(form as any)[f]} onChange={e => setForm(p => ({ ...p, [f]: e.target.value }))} /></div>
          ))}
          <div className="flex gap-3 pt-2"><Button className="flex-1 bg-orange-500 hover:bg-orange-600 text-white" onClick={handleAdd}>Add Employee</Button><Button variant="outline" className="flex-1" onClick={() => setAddOpen(false)}>Cancel</Button></div>
        </div>
      </Modal>

      <Modal open={viewOpen} onClose={() => setViewOpen(false)} title="Employee Profile">
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center gap-4"><Avatar className="h-16 w-16 border-2 border-orange-200"><AvatarImage src={selected.avatar} /><AvatarFallback className="bg-orange-50 text-orange-700 font-bold text-lg">{selected.name.split(' ').map(n => n[0]).join('')}</AvatarFallback></Avatar><div><h3 className="text-xl font-bold text-gray-900">{selected.name}</h3><p className="text-sm text-gray-500">{selected.designation} • {selected.department}</p><Badge className={`mt-1 text-[10px] border-0 ${selected.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>{selected.status}</Badge></div></div>
            <div className="grid grid-cols-2 gap-3">{[['Employee ID', selected.id],['Email', selected.email],['Phone', selected.phone],['Joined', selected.joiningDate.toLocaleDateString()],['Salary', formatCurrency(selected.salary)],['Manager', selected.reportingManager]].map(([k,v]) => (<div key={k} className="bg-gray-50 rounded-lg p-3"><p className="text-[10px] text-gray-400 uppercase font-semibold">{k}</p><p className="text-sm font-semibold text-gray-900 mt-0.5">{v}</p></div>))}</div>
          </div>
        )}
      </Modal>

      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  )
}
