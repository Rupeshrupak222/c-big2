"use client"
import React, { useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { ToastContainer, useToast } from '@/components/ui/toast'
import { Bell, Plus, Edit, Trash2 } from 'lucide-react'
import { HR_ANNOUNCEMENTS } from '@/data/hr-data'

export default function HRAnnouncementsPage() {
  const [items, setItems] = useState(HR_ANNOUNCEMENTS)
  const [addOpen, setAddOpen] = useState(false)
  const [form, setForm] = useState({ title: '', content: '', priority: 'medium' })
  const { toasts, addToast, removeToast } = useToast()

  function handleAdd() {
    if (!form.title) { addToast({ title: 'Title required', type: 'error' }); return }
    setItems(prev => [{ id: `AN${Date.now()}`, title: form.title, content: form.content, date: new Date(), priority: form.priority as any }, ...prev])
    setAddOpen(false); setForm({ title: '', content: '', priority: 'medium' })
    addToast({ title: 'Announcement Published', type: 'success' })
  }

  function handleDelete(id: string) { setItems(prev => prev.filter(i => i.id !== id)); addToast({ title: 'Deleted', type: 'info' }) }

  return (
    <div className="p-6 space-y-6 min-h-screen bg-gray-50">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-gray-900">Announcements</h1><p className="text-sm text-gray-500 mt-0.5">Publish company-wide announcements.</p></div>
        <Button className="bg-orange-500 hover:bg-orange-600 text-white" onClick={() => setAddOpen(true)}><Plus className="h-4 w-4 mr-2" />New Announcement</Button>
      </div>

      <div className="space-y-4">
        {items.map(a => (
          <Card key={a.id} className="border border-gray-100 shadow-sm bg-white hover:shadow-md transition-shadow">
            <CardContent className="p-5">
              <div className="flex items-start justify-between">
                <div className="flex gap-3">
                  <div className={`p-2 rounded-lg flex-shrink-0 ${a.priority === 'high' ? 'bg-red-50' : 'bg-blue-50'}`}>
                    <Bell className={`h-4 w-4 ${a.priority === 'high' ? 'text-red-500' : 'text-blue-500'}`} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-gray-900">{a.title}</h3>
                      <Badge className={`text-[10px] border-0 ${a.priority === 'high' ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-blue-600'}`}>{a.priority}</Badge>
                    </div>
                    <p className="text-sm text-gray-600 mt-1">{a.content}</p>
                    <p className="text-xs text-gray-400 mt-2">{a.date.toLocaleDateString()}</p>
                  </div>
                </div>
                <button onClick={() => handleDelete(a.id)} className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500"><Trash2 className="h-4 w-4" /></button>
              </div>
            </CardContent>
          </Card>
        ))}
        {items.length === 0 && <div className="text-center py-12 text-gray-400">No announcements</div>}
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="New Announcement">
        <div className="space-y-3">
          <div><label className="text-sm font-semibold text-gray-700 block mb-1">Title</label><Input value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} /></div>
          <div><label className="text-sm font-semibold text-gray-700 block mb-1">Content</label><textarea className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm min-h-[100px] focus:outline-none focus:ring-2 focus:ring-orange-400" value={form.content} onChange={e => setForm(p => ({ ...p, content: e.target.value }))} /></div>
          <div><label className="text-sm font-semibold text-gray-700 block mb-1">Priority</label><select className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm" value={form.priority} onChange={e => setForm(p => ({ ...p, priority: e.target.value }))}><option value="medium">Medium</option><option value="high">High</option></select></div>
          <div className="flex gap-3 pt-2"><Button className="flex-1 bg-orange-500 hover:bg-orange-600 text-white" onClick={handleAdd}>Publish</Button><Button variant="outline" className="flex-1" onClick={() => setAddOpen(false)}>Cancel</Button></div>
        </div>
      </Modal>
      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  )
}
