'use client'

import React, { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Send, RefreshCw, MessageSquare, Users, UserCheck, UserPlus, Calendar, FileText, AlertCircle, Clock } from 'lucide-react'
import { AdyapanLoader } from '@/components/ui/adyapan-loader'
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
  replies?: Array<{ text: string; from: string; at: string }>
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
  const [replyingTo, setReplyingTo] = useState<string | null>(null)
  const [replyText, setReplyText] = useState('')
  const [replySending, setReplySending] = useState(false)
  const [dateFilter, setDateFilter] = useState('')
  const [page, setPage] = useState(1)
  const PAGE_SIZE = 10

  // Reports after the date filter is applied — the base list for pagination.
  const filteredReports = messages.filter(m => !dateFilter || m.createdAt.startsWith(dateFilter))
  const paginatedReports = filteredReports.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  useEffect(() => { setPage(1) }, [dateFilter, messages.length])

  async function handleReply(reportId: string) {
    if (!replyText.trim()) return
    setReplySending(true)
    try {
      const res = await authFetch(`/hr/daily-reports/${reportId}/reply`, {
        method: 'POST',
        body: JSON.stringify({ reply: replyText.trim() }),
      })
      const data = await res.json()
      if (data.success) {
        setReplyText('')
        setReplyingTo(null)
        await loadMessages()
      }
    } catch (e) { console.error(e) }
    finally { setReplySending(false) }
  }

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
      // Upload files to backend server
      let joinerFileUrl = ''
      let interviewFileUrl = ''
      
      if (joinerFile) {
        const formData = new FormData()
        formData.append('file', joinerFile)
        const uploadRes = await authFetch('/hr/upload-file', { method: 'POST', body: formData })
        const uploadData = await uploadRes.json()
        if (uploadData.success) joinerFileUrl = uploadData.url
      }
      if (interviewFile) {
        const formData = new FormData()
        formData.append('file', interviewFile)
        const uploadRes = await authFetch('/hr/upload-file', { method: 'POST', body: formData })
        const uploadData = await uploadRes.json()
        if (uploadData.success) interviewFileUrl = uploadData.url
      }

      const res = await authFetch('/hr/daily-reports', {
        method: 'POST',
        body: JSON.stringify({
          ...report,
          joinerFileUrl,
          joinerFileName: joinerFile?.name || '',
          interviewFileUrl,
          interviewFileName: interviewFile?.name || '',
        }),
      })
      const data = await res.json()
      if (data.success) {
        setReport(emptyReport)
        setJoinerFile(null)
        setInterviewFile(null)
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
    { key: 'expectedAcceptance', label: 'Expected Acceptance Count (exactly)', icon: Clock },
    { key: 'employeeIssues', label: 'Employee Issues (optional)', icon: AlertCircle, type: 'textarea' },
    { key: 'documentsPending', label: 'Documents Pending', icon: FileText, type: 'textarea' },
    { key: 'pendingHrTasks', label: 'Pending HR Tasks', icon: Clock, type: 'textarea' },
  ]

  // File upload states
  const [joinerFile, setJoinerFile] = useState<File | null>(null)
  const [interviewFile, setInterviewFile] = useState<File | null>(null)

  const newJoinersCount = Number(report.newJoinersToday) || 0
  const interviewsCount = Number(report.interviewsScheduled) || 0

  // Validation: all mandatory except employeeIssues
  const canSend = report.totalEmployees && report.present && report.absent && report.newJoinersToday &&
    report.interviewsScheduled && report.offerLetterReleased && report.offerLetterAccepted &&
    report.expectedAcceptance && report.documentsPending && report.pendingHrTasks &&
    (newJoinersCount === 0 || joinerFile) && (interviewsCount === 0 || interviewFile)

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
                  placeholder={f.key === 'employeeIssues' ? 'Optional...' : `Enter ${f.label.toLowerCase()}...`}
                  rows={3}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 resize-none"
                />
              </div>
            ))}
          </div>

          {/* File upload for New Joiners */}
          {newJoinersCount > 0 && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <label className="text-[11px] font-semibold text-blue-700 block mb-1">Upload New Joiners List (Excel/PDF) *</label>
              <input
                type="file"
                accept=".xlsx,.xls,.pdf,.csv"
                onChange={e => setJoinerFile(e.target.files?.[0] || null)}
                className="text-sm text-gray-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-100 file:text-blue-700 hover:file:bg-blue-200"
              />
              {joinerFile && <p className="text-[10px] text-blue-600 mt-1">✓ {joinerFile.name}</p>}
            </div>
          )}

          {/* File upload for Interviews */}
          {interviewsCount > 0 && (
            <div className="bg-purple-50 border border-purple-200 rounded-lg p-3">
              <label className="text-[11px] font-semibold text-purple-700 block mb-1">Upload Interview Schedule (Excel/PDF) *</label>
              <input
                type="file"
                accept=".xlsx,.xls,.pdf,.csv"
                onChange={e => setInterviewFile(e.target.files?.[0] || null)}
                className="text-sm text-gray-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-purple-100 file:text-purple-700 hover:file:bg-purple-200"
              />
              {interviewFile && <p className="text-[10px] text-purple-600 mt-1">✓ {interviewFile.name}</p>}
            </div>
          )}

          <Button
            onClick={handleSendReport}
            disabled={sending || !canSend}
            className="bg-orange-500 hover:bg-orange-600 text-white gap-2"
          >
            {sending ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Send Report to Admin
          </Button>
        </CardContent>
      </Card>

      {/* Previous Reports & Replies */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-gray-900">Previous Reports & Admin Replies</h2>
          <div className="flex items-center gap-2">
            <Input
              type="date"
              value={dateFilter}
              onChange={e => setDateFilter(e.target.value)}
              className="h-8 text-xs w-40"
            />
            {dateFilter && <button onClick={() => setDateFilter('')} className="text-xs text-orange-500 font-semibold hover:underline">Clear</button>}
          </div>
        </div>
        {loading && <div className="flex justify-center py-8"><AdyapanLoader message="Loading reports" size="sm" /></div>}
        {!loading && filteredReports.length === 0 && (
          <p className="text-sm text-gray-400 text-center py-8">No reports sent yet. Send your first daily report above.</p>
        )}
        <div className="space-y-4">
          {paginatedReports.map(msg => (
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
                {/* All Replies */}
                {msg.replies && msg.replies.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {msg.replies.map((r: any, i: number) => (
                      <div key={i} className={`rounded-lg p-3 ${r.from === msg.from ? 'bg-orange-50 border border-orange-200' : 'bg-blue-50 border border-blue-200'}`}>
                        <p className="text-[10px] font-bold mb-1" style={{ color: r.from === msg.from ? '#c2410c' : '#1d4ed8' }}>
                          {r.from} ({new Date(r.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}):
                        </p>
                        <p className="text-sm text-gray-900">{r.text}</p>
                      </div>
                    ))}
                  </div>
                )}
                {/* HR Reply Box */}
                <div className="mt-3">
                  {replyingTo === msg.id ? (
                    <div className="flex gap-2">
                      <Input
                        value={replyText}
                        onChange={e => setReplyText(e.target.value)}
                        placeholder="Type your reply..."
                        className="flex-1 h-9 text-sm"
                        onKeyDown={e => { if (e.key === 'Enter') handleReply(msg.id) }}
                      />
                      <Button size="sm" onClick={() => handleReply(msg.id)} disabled={replySending} className="bg-orange-500 hover:bg-orange-600 text-white h-9 px-3">
                        {replySending ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setReplyingTo(null)} className="h-9">Cancel</Button>
                    </div>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => setReplyingTo(msg.id)} className="text-xs">
                      Reply
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        {filteredReports.length > PAGE_SIZE && (
          <div className="mt-4 flex items-center justify-between rounded-xl border border-gray-200 bg-white px-4 py-3 text-xs text-gray-500">
            <span>Showing {(page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, filteredReports.length)} of {filteredReports.length}</span>
            <div className="flex gap-1">
              <button className="rounded-md border border-gray-200 px-3 py-1.5 disabled:opacity-50" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Prev</button>
              <span className="px-3 py-1.5 font-medium text-gray-700">{page} / {Math.ceil(filteredReports.length / PAGE_SIZE)}</span>
              <button className="rounded-md border border-gray-200 px-3 py-1.5 disabled:opacity-50" disabled={page >= Math.ceil(filteredReports.length / PAGE_SIZE)} onClick={() => setPage(p => p + 1)}>Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
