'use client'

import React, { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Send, RefreshCw, MessageSquare, Users, UserCheck, UserPlus, Calendar, FileText, AlertCircle, Clock } from 'lucide-react'
import { authFetch } from '@/lib/auth'

interface DailyReport {
  id?: string
  totalEmployees: string
  present: string
  absent: string
  newJoinersToday: string
  interviewsScheduled: string
  offerLetterReleased: string
  offerLetterAccepted: string
  expectedAcceptance: string
  employeeIssues: string
  documentsPending: string
  pendingHrTasks: string
  createdAt?: string
}

interface Message {
  id: string
  from: string
  fromRole: string
  content: string
  reportData?: DailyReport
  createdAt: string
  reply?: string
  repliedAt?: string
}

const emptyReport: DailyReport = {
  totalEmployees: '', present: '', absent: '', newJoinersToday: '',
  interviewsScheduled: '', offerLetterReleased: '', offerLetterAccepted: '',
  expectedAcceptance: '', employeeIssues: '', documentsPending: '', pendingHrTasks: '',
}

export default function HRMessagesPage() {
  const [report, setReport] = useState<DailyReport>(emptyReport)
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)

  async function loadMessages() {
    setLoading(true)
    try {
      const res = await authFetch('/hr/daily-reports')
      const data = await res.json()
      if (data.success) setMessages(data.messages || [])
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }

  useEffect(() => { loadMessages() }, [])

  async function handleSendReport() {
    if (!report.totalEmployees || !report.present) return
    setSending(true)
    try {
      const res = await authFetch('/hr/daily-reports', {
        method: 'POST',
        body: JSON.stringify(report),
      })
      const data = await res.json()
      if (data.success) {
        setReport(emptyReport)
        await loadMessages()
      }
    } catch (e) { console.error(e) }
    finally { setSending(false) }
  }

  const fields: { key: keyof DailyReport; label: string; icon: React.ElementType; type?: string }[] = [
    { key: 'totalEmployees', label: 'Total Employees', icon: Users },
    { key: 'present', label: 'Present Today', icon: UserCheck },
    { key: 'absent', label: 'Absent Today', icon: Users },
    { key: 'newJoinersToday', label: 'New Joiners Today', icon: UserPlus },
    { key: 'interviewsScheduled', label: 'Interviews Scheduled', icon: Calendar },
    { key: 'offerLetterReleased', label: 'Offer Letters Released', icon: FileText },
    { key: 'offerLetterAccepted', label: 'Offer Letters Accepted', icon: FileText },
    { key: 'expectedAcceptance', label: 'Expected Acceptance Count', icon: Clock },
    { key: 'employeeIssues', label: 'Employee Issues', icon: AlertCircle, type: 'textarea' },
    { key: 'documentsPending', label: 'Documents Pending', icon: FileText, type: 'textarea' },
    { key: 'pendingHrTasks', label: 'Pending HR Tasks', icon: Clock, type: 'textarea' },
  ]

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Daily Report to Admin</h1>
          <p className="text-sm text-gray-500 mt-0.5">Send your daily HR report. Admin can view and reply.</p>
        </div>
        <Button variant="outline" onClick={loadMessages} className="gap-1.5">
          <RefreshCw className="w-4 h-4" /> Refresh
        </Button>
      </div>

      {/* Report Form */}
      <Card className="border-orange-200 bg-orange-50/30">
        <CardContent className="p-5 space-y-4">
          <h2 className="text-sm font-bold text-gray-900 flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-orange-500" /> Send Daily Report
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {fields.filter(f => f.type !== 'textarea').map(f => (
              <div key={f.key}>
                <label className="text-[11px] font-semibold text-gray-600 block mb-1">{f.label}</label>
                <Input
                  type="number"
                  value={report[f.key]}
                  onChange={e => setReport({ ...report, [f.key]: e.target.value })}
                  placeholder="0"
                  className="h-9 text-sm"
                />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {fields.filter(f => f.type === 'textarea').map(f => (
              <div key={f.key}>
                <label className="text-[11px] font-semibold text-gray-600 block mb-1">{f.label}</label>
                <textarea
                  value={report[f.key]}
                  onChange={e => setReport({ ...report, [f.key]: e.target.value })}
                  placeholder={`Enter ${f.label.toLowerCase()}...`}
                  rows={3}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 resize-none"
                />
              </div>
            ))}
          </div>
          <Button
            onClick={handleSendReport}
            disabled={sending || !report.totalEmployees || !report.present}
            className="bg-orange-500 hover:bg-orange-600 text-white gap-2"
          >
            {sending ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Send Report to Admin
          </Button>
        </CardContent>
      </Card>

      {/* Previous Reports & Replies */}
      <div>
        <h2 className="text-sm font-bold text-gray-900 mb-3">Previous Reports & Admin Replies</h2>
        {loading && <div className="flex justify-center py-8"><div className="w-6 h-6 border-2 border-orange-400 border-t-transparent rounded-full animate-spin" /></div>}
        {!loading && messages.length === 0 && (
          <p className="text-sm text-gray-400 text-center py-8">No reports sent yet. Send your first daily report above.</p>
        )}
        <div className="space-y-4">
          {messages.map(msg => (
            <Card key={msg.id} className="border-gray-200">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold text-gray-500">{new Date(msg.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                  <span className="text-[10px] font-semibold text-orange-600 bg-orange-50 px-2 py-0.5 rounded-full">From: {msg.from}</span>
                </div>
                {msg.reportData && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
                    {[
                      ['Total Emp', msg.reportData.totalEmployees],
                      ['Present', msg.reportData.present],
                      ['Absent', msg.reportData.absent],
                      ['New Joiners', msg.reportData.newJoinersToday],
                      ['Interviews', msg.reportData.interviewsScheduled],
                      ['Offers Released', msg.reportData.offerLetterReleased],
                      ['Offers Accepted', msg.reportData.offerLetterAccepted],
                      ['Expected Accept', msg.reportData.expectedAcceptance],
                    ].map(([label, val]) => (
                      <div key={String(label)} className="bg-gray-50 rounded-lg p-2 text-center">
                        <p className="text-lg font-bold text-gray-900">{val || '0'}</p>
                        <p className="text-[9px] text-gray-500 font-medium">{label}</p>
                      </div>
                    ))}
                  </div>
                )}
                {msg.reportData?.employeeIssues && (
                  <p className="text-xs text-gray-600 mb-1"><strong>Issues:</strong> {msg.reportData.employeeIssues}</p>
                )}
                {msg.reportData?.documentsPending && (
                  <p className="text-xs text-gray-600 mb-1"><strong>Docs Pending:</strong> {msg.reportData.documentsPending}</p>
                )}
                {msg.reportData?.pendingHrTasks && (
                  <p className="text-xs text-gray-600 mb-1"><strong>HR Tasks:</strong> {msg.reportData.pendingHrTasks}</p>
                )}
                {msg.reply && (
                  <div className="mt-3 bg-blue-50 border border-blue-200 rounded-lg p-3">
                    <p className="text-[10px] font-bold text-blue-600 mb-1">Admin Reply ({msg.repliedAt ? new Date(msg.repliedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}):</p>
                    <p className="text-sm text-blue-900">{msg.reply}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  )
}
