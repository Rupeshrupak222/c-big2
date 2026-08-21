'use client'

import React, { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Send, RefreshCw, MessageSquare } from 'lucide-react'
import { authFetch } from '@/lib/auth'

interface Message {
  id: string
  from: string
  fromRole: string
  reportData?: any
  createdAt: string
  reply?: string | null
  replies?: Array<{ text: string; from: string; at: string }>
  repliedAt?: string | null
}

export default function AdminHRUpdatesPage() {
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(true)
  const [replyingTo, setReplyingTo] = useState<string | null>(null)
  const [replyText, setReplyText] = useState('')
  const [replySending, setReplySending] = useState(false)
  const [dateFilter, setDateFilter] = useState('')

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

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">HR Daily Updates</h1>
          <p className="text-sm text-gray-500 mt-0.5">View daily reports from HR and send replies.</p>
        </div>
        <div className="flex items-center gap-3">
          <Input
            type="date"
            value={dateFilter}
            onChange={e => setDateFilter(e.target.value)}
            className="h-9 text-xs w-40"
          />
          {dateFilter && <button onClick={() => setDateFilter('')} className="text-xs text-orange-500 font-semibold hover:underline">Clear</button>}
          <Button variant="outline" onClick={loadMessages} className="gap-1.5">
            <RefreshCw className="w-4 h-4" /> Refresh
          </Button>
        </div>
      </div>

      {loading && <div className="flex justify-center py-12"><div className="w-6 h-6 border-2 border-orange-400 border-t-transparent rounded-full animate-spin" /></div>}

      {!loading && messages.filter(m => !dateFilter || m.createdAt.startsWith(dateFilter)).length === 0 && (
        <div className="text-center py-16 text-gray-400">
          <MessageSquare className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="text-sm">No HR reports received yet.</p>
        </div>
      )}

      <div className="space-y-4">
        {messages.filter(m => !dateFilter || m.createdAt.startsWith(dateFilter)).map(msg => (
          <Card key={msg.id} className="border-gray-200 hover:shadow-md transition-shadow">
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center text-xs font-bold text-orange-600">HR</span>
                  <div>
                    <p className="text-sm font-bold text-gray-900">{msg.from}</p>
                    <p className="text-[10px] text-gray-400">{new Date(msg.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
                  </div>
                </div>
              </div>

              {msg.reportData && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
                  {[
                    ['Total Employees', msg.reportData.totalEmployees],
                    ['Present', msg.reportData.present],
                    ['Absent', msg.reportData.absent],
                    ['New Joiners', msg.reportData.newJoinersToday],
                    ['Interviews', msg.reportData.interviewsScheduled],
                    ['Offers Released', msg.reportData.offerLetterReleased],
                    ['Offers Accepted', msg.reportData.offerLetterAccepted],
                    ['Expected Accept', msg.reportData.expectedAcceptance],
                  ].map(([label, val]) => (
                    <div key={String(label)} className="bg-gray-50 rounded-lg p-2.5 text-center">
                      <p className="text-xl font-bold text-gray-900">{val || '0'}</p>
                      <p className="text-[9px] text-gray-500 font-medium uppercase">{label}</p>
                    </div>
                  ))}
                </div>
              )}

              {msg.reportData?.employeeIssues && (
                <p className="text-xs text-gray-600 mb-1 bg-red-50 rounded-lg p-2"><strong className="text-red-600">Issues:</strong> {msg.reportData.employeeIssues}</p>
              )}
              {msg.reportData?.documentsPending && (
                <p className="text-xs text-gray-600 mb-1 bg-yellow-50 rounded-lg p-2"><strong className="text-yellow-700">Docs Pending:</strong> {msg.reportData.documentsPending}</p>
              )}
              {msg.reportData?.pendingHrTasks && (
                <p className="text-xs text-gray-600 mb-1 bg-blue-50 rounded-lg p-2"><strong className="text-blue-700">HR Tasks:</strong> {msg.reportData.pendingHrTasks}</p>
              )}
              {/* File attachments */}
              {msg.reportData?.joinerFileUrl && (
                <a href={msg.reportData.joinerFileUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 bg-blue-50 border border-blue-200 rounded-lg px-3 py-1.5 mr-2 hover:bg-blue-100">📎 New Joiners: {msg.reportData.joinerFileName || 'Download'}</a>
              )}
              {msg.reportData?.interviewFileUrl && (
                <a href={msg.reportData.interviewFileUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs font-semibold text-purple-600 bg-purple-50 border border-purple-200 rounded-lg px-3 py-1.5 hover:bg-purple-100">📎 Interviews: {msg.reportData.interviewFileName || 'Download'}</a>
              )}

              {/* All Replies (from both admin and HR) */}
              {msg.replies && msg.replies.length > 0 && (
                <div className="mt-3 space-y-2">
                  {msg.replies.map((r: any, i: number) => (
                    <div key={i} className={`rounded-lg p-3 ${r.from === msg.from ? 'bg-orange-50 border border-orange-200' : 'bg-emerald-50 border border-emerald-200'}`}>
                      <p className="text-[10px] font-bold mb-1" style={{ color: r.from === msg.from ? '#c2410c' : '#065f46' }}>
                        {r.from} ({new Date(r.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}):
                      </p>
                      <p className="text-sm text-gray-900">{r.text}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Reply Box — always available */}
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
    </div>
  )
}
