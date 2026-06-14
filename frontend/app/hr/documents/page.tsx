"use client"
import React, { useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ToastContainer, useToast } from '@/components/ui/toast'
import { FileText, Upload, Download, Eye, Trash2 } from 'lucide-react'

const DOCUMENTS = [
  { id: 'D001', employee: 'Catherine Francisco', category: 'Aadhar', fileName: 'aadhar_catherine.pdf', uploadedAt: new Date('2024-02-05') },
  { id: 'D002', employee: 'Raj Patel', category: 'PAN Card', fileName: 'pan_raj.pdf', uploadedAt: new Date('2024-01-20') },
  { id: 'D003', employee: 'Neha Sharma', category: 'Resume', fileName: 'resume_neha.pdf', uploadedAt: new Date('2024-03-12') },
  { id: 'D004', employee: 'Vikram Singh', category: 'Offer Letter', fileName: 'offer_vikram.pdf', uploadedAt: new Date('2024-01-05') },
  { id: 'D005', employee: 'Priya Mehta', category: 'Certificates', fileName: 'cert_priya.pdf', uploadedAt: new Date('2024-04-10') },
  { id: 'D006', employee: 'Kavya Nair', category: 'Experience Letter', fileName: 'exp_kavya.pdf', uploadedAt: new Date('2024-03-20') },
]

const CATEGORIES = ['All', 'Aadhar', 'PAN Card', 'Resume', 'Offer Letter', 'Experience Letter', 'Certificates', 'Contracts']

export default function HRDocumentsPage() {
  const [docs, setDocs] = useState(DOCUMENTS)
  const [catFilter, setCatFilter] = useState('All')
  const { toasts, addToast, removeToast } = useToast()

  const filtered = catFilter === 'All' ? docs : docs.filter(d => d.category === catFilter)

  function handleUpload() { addToast({ title: 'Upload', description: 'File upload dialog would open here.', type: 'info' }) }
  function handleDelete(id: string) { setDocs(prev => prev.filter(d => d.id !== id)); addToast({ title: 'Deleted', type: 'info' }) }

  return (
    <div className="p-6 space-y-6 min-h-screen bg-gray-50">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-gray-900">Documents</h1><p className="text-sm text-gray-500 mt-0.5">Store and manage employee documents.</p></div>
        <Button className="bg-orange-500 hover:bg-orange-600 text-white" onClick={handleUpload}><Upload className="h-4 w-4 mr-2" />Upload Document</Button>
      </div>

      <div className="flex gap-1.5 flex-wrap">{CATEGORIES.map(c => (<button key={c} onClick={() => setCatFilter(c)} className={`px-3 py-1.5 rounded-lg text-xs font-medium ${catFilter === c ? 'bg-orange-500 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}>{c}</button>))}</div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map(d => (
          <Card key={d.id} className="border border-gray-100 shadow-sm bg-white hover:shadow-md transition-shadow">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <div className="bg-orange-50 p-2.5 rounded-xl flex-shrink-0"><FileText className="h-5 w-5 text-orange-500" /></div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900 truncate">{d.fileName}</p>
                  <p className="text-xs text-gray-500">{d.employee}</p>
                  <div className="flex items-center gap-2 mt-2">
                    <Badge className="text-[10px] bg-gray-100 text-gray-600 border-0">{d.category}</Badge>
                    <span className="text-[10px] text-gray-400">{d.uploadedAt.toLocaleDateString()}</span>
                  </div>
                </div>
              </div>
              <div className="flex gap-2 mt-3 pt-3 border-t border-gray-100">
                <button onClick={() => addToast({ title: 'Preview', description: d.fileName, type: 'info' })} className="flex-1 flex items-center justify-center gap-1 py-1.5 text-xs font-medium text-gray-600 bg-gray-50 rounded-lg hover:bg-gray-100"><Eye className="h-3 w-3" />View</button>
                <button onClick={() => addToast({ title: 'Downloaded', type: 'success' })} className="flex-1 flex items-center justify-center gap-1 py-1.5 text-xs font-medium text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100"><Download className="h-3 w-3" />Download</button>
                <button onClick={() => handleDelete(d.id)} className="flex items-center justify-center gap-1 py-1.5 px-2 text-xs font-medium text-red-500 bg-red-50 rounded-lg hover:bg-red-100"><Trash2 className="h-3 w-3" /></button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      {filtered.length === 0 && <div className="text-center py-12 text-gray-400">No documents found</div>}
      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  )
}
