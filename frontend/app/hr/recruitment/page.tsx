"use client"
import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Modal } from '@/components/ui/modal'
import { Input } from '@/components/ui/input'
import { ToastContainer, useToast } from '@/components/ui/toast'
import { Briefcase, Plus, Users, FileText } from 'lucide-react'
import { HR_RECRUITMENT } from '@/data/hr-data'

export default function HRRecruitmentPage() {
  const [jobs, setJobs] = useState(HR_RECRUITMENT)
  const [addOpen, setAddOpen] = useState(false)
  const [form, setForm] = useState({ position: '', department: '', vacancies: '1' })
  const { toasts, addToast, removeToast } = useToast()

  function handleAdd() {
    if (!form.position) { addToast({ title: 'Position required', type: 'error' }); return }
    setJobs(prev => [{ id: `J${Date.now()}`, position: form.position, department: form.department, vacancies: parseInt(form.vacancies) || 1, applications: 0, status: 'open' as const }, ...prev])
    setAddOpen(false); setForm({ position: '', department: '', vacancies: '1' })
    addToast({ title: 'Job Posted', description: `${form.position} opening created.`, type: 'success' })
  }

  function toggleStatus(id: string) {
    setJobs(prev => prev.map(j => j.id === id ? { ...j, status: j.status === 'open' ? 'closed' as const : 'open' as const } : j))
    addToast({ title: 'Status Updated', type: 'info' })
  }

  return (
    <div className="p-6 space-y-6 min-h-screen bg-gray-50">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-gray-900">Recruitment</h1><p className="text-sm text-gray-500 mt-0.5">Manage job openings and hiring pipeline.</p></div>
        <Button className="bg-orange-500 hover:bg-orange-600 text-white" onClick={() => setAddOpen(true)}><Plus className="h-4 w-4 mr-2" />Post Job</Button>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {[{ l: 'Open Positions', v: jobs.filter(j => j.status === 'open').length, i: Briefcase, c: 'bg-blue-50 text-blue-500' }, { l: 'Total Applications', v: jobs.reduce((s, j) => s + j.applications, 0), i: FileText, c: 'bg-emerald-50 text-emerald-500' }, { l: 'Total Vacancies', v: jobs.reduce((s, j) => s + j.vacancies, 0), i: Users, c: 'bg-orange-50 text-orange-500' }].map((s, i) => (
          <Card key={i} className="border border-gray-100 shadow-sm bg-white"><CardContent className="p-4 flex items-center gap-3"><div className={`${s.c} p-2 rounded-lg`}><s.i className="h-4 w-4" /></div><div><p className="text-lg font-bold text-gray-900">{s.v}</p><p className="text-xs text-gray-400">{s.l}</p></div></CardContent></Card>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {jobs.map(j => (
          <Card key={j.id} className="border border-gray-100 shadow-sm bg-white hover:shadow-md transition-shadow">
            <CardContent className="p-5">
              <div className="flex items-start justify-between mb-3">
                <div><p className="font-semibold text-gray-900">{j.position}</p><p className="text-xs text-gray-400">{j.department}</p></div>
                <Badge className={`text-[10px] border-0 ${j.status === 'open' ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>{j.status}</Badge>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex gap-4 text-xs text-gray-500"><span>{j.vacancies} vacancies</span><span>{j.applications} applications</span></div>
                <Button size="sm" variant="outline" className="text-xs h-7" onClick={() => toggleStatus(j.id)}>{j.status === 'open' ? 'Close' : 'Reopen'}</Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Post New Job">
        <div className="space-y-3">
          {[['Position Name','position','text'],['Department','department','text'],['Vacancies','vacancies','number']].map(([l,f,t]) => (
            <div key={f}><label className="text-sm font-semibold text-gray-700 block mb-1">{l}</label><Input type={t} value={(form as any)[f]} onChange={e => setForm(p => ({ ...p, [f]: e.target.value }))} /></div>
          ))}
          <div className="flex gap-3 pt-2"><Button className="flex-1 bg-orange-500 hover:bg-orange-600 text-white" onClick={handleAdd}>Post Job</Button><Button variant="outline" className="flex-1" onClick={() => setAddOpen(false)}>Cancel</Button></div>
        </div>
      </Modal>
      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  )
}
