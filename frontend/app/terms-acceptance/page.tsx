'use client'

import React, { useEffect, useState } from 'react'
import { Shield, CheckCircle2, Calendar, Clock } from 'lucide-react'
import { authFetch, getAuthRole } from '@/lib/auth'
import { cn } from '@/lib/utils'

export default function TermsAcceptancePage() {
  const role = getAuthRole()
  const isAdmin = role === 'admin' || role === 'superadmin'
  const [acceptance, setAcceptance] = useState<any>(null)
  const [allAcceptances, setAllAcceptances] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedCard, setSelectedCard] = useState<any>(null)
  const [page, setPage] = useState(1)
  const PAGE_SIZE = 10

  useEffect(() => {
    async function load() {
      try {
        if (isAdmin) {
          const res = await authFetch('/admin/terms-acceptances')
          const data = await res.json()
          if (data.success) setAllAcceptances(data.acceptances || [])
        } else {
          const res = await authFetch('/terms/my-acceptance')
          const data = await res.json()
          if (data.success && data.acceptance) {
            setAcceptance(data.acceptance)
          } else {
            // If accepted locally but no DB record, create one now
            const localAccepted = typeof window !== 'undefined' && localStorage.getItem('crm_tc_accepted_v1') === 'true'
            if (localAccepted) {
              const saveRes = await authFetch('/terms/accept', { method: 'POST' })
              const saveData = await saveRes.json()
              if (saveData.success && saveData.acceptance) setAcceptance(saveData.acceptance)
            }
          }
        }
      } catch {}
      finally { setLoading(false) }
    }
    load()
  }, [isAdmin])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  // Admin view — show all acceptances as cards
  if (isAdmin) {
    const paginatedAcceptances = allAcceptances.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

    return (
      <div className="p-5 sm:p-8 space-y-6 max-w-[1200px] mx-auto">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Terms & Conditions — Acceptances</h1>
          <p className="text-sm text-gray-500 mt-1">All employees who accepted the T&C agreement</p>
        </div>
        <div className="bg-orange-50 border border-orange-200 rounded-xl p-4 flex items-center gap-3">
          <Shield className="w-5 h-5 text-orange-500 flex-shrink-0" />
          <p className="text-sm text-orange-700">{allAcceptances.length} employee{allAcceptances.length !== 1 ? 's' : ''} accepted the terms and conditions</p>
        </div>
        {allAcceptances.length === 0 && (
          <div className="text-center py-12 text-gray-400">No acceptances recorded yet</div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {paginatedAcceptances.map(a => (
            <div key={a.id} onClick={() => setSelectedCard(a)} className="relative bg-white border border-gray-200 rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow cursor-pointer group overflow-hidden">
              {/* Rubber stamp image */}
              <div className="absolute top-2 right-2 w-[65px] h-[65px] opacity-85 rotate-[-10deg]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/acc.png" alt="Accepted" className="w-full h-full object-contain" />
              </div>

              <div className="flex items-center gap-3 mb-3 pr-20">
                <div className="w-10 h-10 rounded-xl bg-orange-100 flex items-center justify-center flex-shrink-0">
                  <span className="text-sm font-bold text-orange-700">{a.userName?.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()}</span>
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-sm text-gray-900 truncate">{a.userName}</p>
                  <p className="text-xs text-gray-500 truncate">{a.userEmail}</p>
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs text-gray-600">
                  <Shield className="w-3.5 h-3.5 text-gray-400" />
                  <span className="capitalize">{a.userRole?.replace('_', ' ').toLowerCase()}</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-gray-600">
                  <Calendar className="w-3.5 h-3.5 text-gray-400" />
                  <span>{new Date(a.acceptedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-gray-600">
                  <Clock className="w-3.5 h-3.5 text-gray-400" />
                  <span>{new Date(a.acceptedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}</span>
                </div>
              </div>
              <p className="mt-2 text-[10px] text-gray-400 group-hover:text-orange-500 transition-colors">Click to view terms</p>
            </div>
          ))}
        </div>
        {allAcceptances.length > PAGE_SIZE && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 text-xs text-gray-500">
            <span>Showing {(page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, allAcceptances.length)} of {allAcceptances.length}</span>
            <div className="flex gap-1">
              <button className="px-3 py-1.5 rounded-md border border-gray-200 disabled:opacity-50" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Prev</button>
              <span className="px-3 py-1.5 text-gray-700 font-medium">{page} / {Math.ceil(allAcceptances.length / PAGE_SIZE)}</span>
              <button className="px-3 py-1.5 rounded-md border border-gray-200 disabled:opacity-50" disabled={page >= Math.ceil(allAcceptances.length / PAGE_SIZE)} onClick={() => setPage(p => p + 1)}>Next</button>
            </div>
          </div>
        )}

        {/* Terms modal — shown when clicking a card */}
        {selectedCard && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={() => setSelectedCard(null)}>
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[85vh] overflow-y-auto p-6" onClick={e => e.stopPropagation()}>

              {/* ADYAPAN logo watermark — centered fixed in modal */}
              <div className="pointer-events-none select-none" style={{ position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', zIndex: 0 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/newlogo.png" alt="" style={{ width: 300, height: 300, opacity: 0.15, objectFit: 'contain' }} />
              </div>

              {/* Header with rubber stamp */}
              <div className="relative flex items-center justify-between mb-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-orange-100 flex items-center justify-center">
                    <span className="text-sm font-bold text-orange-700">{selectedCard.userName?.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()}</span>
                  </div>
                  <div>
                    <p className="font-bold text-gray-900">{selectedCard.userName}</p>
                    <p className="text-xs text-gray-500">{selectedCard.userEmail} · {selectedCard.userRole?.replace('_', ' ')}</p>
                  </div>
                </div>
                {/* Rubber stamp image */}
                <div className="w-[80px] h-[80px] rotate-[-12deg] flex-shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/acc.png" alt="Accepted" className="w-full h-full object-contain" />
                </div>
              </div>

              <div className="relative bg-gray-50 rounded-xl p-4 mb-5 flex items-center justify-between text-sm">
                <span className="text-gray-500">Accepted on</span>
                <span className="font-semibold text-gray-900">
                  {new Date(selectedCard.acceptedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })} at{' '}
                  {new Date(selectedCard.acceptedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}
                </span>
              </div>

              {/* CRM Terms heading */}
              <div className="relative mb-4 text-center">
                <h2 className="text-lg font-black text-gray-900 uppercase tracking-wide">Terms & Conditions</h2>
                <p className="text-xs text-gray-500 mt-0.5">SR&apos;s Adyapan Edutech Pvt. Ltd.</p>
              </div>

              {/* Terms content */}
              <div className="relative space-y-4 text-sm text-gray-700 leading-relaxed">
                <h3 className="font-bold text-gray-900 text-base">CRM Data Usage Policy</h3>
                <ul className="space-y-2 list-disc list-inside">
                  <li>All lead and student data accessed through this CRM is the exclusive property of SR&apos;s Adyapan Edutech Pvt. Ltd.</li>
                  <li>Exporting, copying, or sharing CRM data without written authorization is strictly prohibited.</li>
                  <li>Misuse of payment records, enrollment data, or employee information will result in immediate termination and legal action.</li>
                  <li>All activity within this CRM is logged and monitored. The company reserves the right to audit any user&apos;s activity at any time.</li>
                  <li>Sessions expire after inactivity. You are responsible for logging out on shared devices.</li>
                </ul>

                <h3 className="font-bold text-gray-900 text-base mt-6">Confidentiality Agreement</h3>
                <ol className="space-y-2 list-decimal list-inside">
                  <li>The employee shall maintain strict confidentiality regarding company information including student data, employee records, salary structures, incentives, financial information, business strategies, CRM data, training materials, technology, client/vendor information and any non-public company information.</li>
                  <li>The employee shall not disclose confidential information to any third party during or after employment except where authorized or required by law.</li>
                  <li>The employee shall not make false, defamatory or malicious statements about ADYAPAN, its directors, management, employees, customers, products or services in person, online or through social media.</li>
                  <li>All company property including laptops, IDs, documents, CRM access and data must be returned upon separation.</li>
                  <li>Any breach may result in disciplinary action including termination. The Company may also seek civil remedies and any other remedies available under applicable law.</li>
                  <li>This agreement shall be governed by the laws of India.</li>
                </ol>

                <h3 className="font-bold text-gray-900 text-base mt-6">Addendum – Confidentiality, Non-Solicitation & Liquidated Damages Clause</h3>
                <h4 className="font-semibold text-gray-800 text-sm">Employee Manipulation and Non-Solicitation</h4>
                <p>If, after a fair investigation, the Employee is found to have intentionally solicited, manipulated, induced, persuaded or encouraged employees of ADYAPAN to resign, join a competing organization, disclose confidential information, or otherwise act against the legitimate interests of the Company, and such conduct results in demonstrable financial loss to the Company, the following actions may be taken:</p>
                <ol className="space-y-2 list-decimal list-inside">
                  <li>Immediate disciplinary action, including suspension or termination of employment, and initiation of legal proceedings under applicable Indian law.</li>
                  <li>The Company may seek recovery of actual losses and damages through the appropriate legal process.</li>
                  <li>Where the Employee has expressly agreed that such misconduct is likely to cause substantial but difficult-to-quantify losses, the Company may seek to enforce liquidated damages of up to six (6) months&apos; gross salary, provided the amount represents a genuine pre-estimate of likely loss and is enforceable under applicable law.</li>
                  <li>The Company may seek injunctive or other equitable relief to prevent further harm.</li>
                  <li>This clause is in addition to, and does not limit, any other rights or remedies available to ADYAPAN under applicable law.</li>
                </ol>
              </div>

              <button onClick={() => setSelectedCard(null)} className="mt-6 w-full py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-sm font-semibold text-gray-700 transition-colors">
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    )
  }

  // Employee view — show their own acceptance
  return (
    <div className="p-5 sm:p-8 space-y-6 max-w-3xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Terms & Conditions</h1>
        <p className="text-sm text-gray-500 mt-1">Your agreement with SR's Adyapan Edutech Pvt. Ltd.</p>
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-14 h-14 flex-shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/acc.png" alt="Accepted" className="w-full h-full object-contain" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-900">Agreement Accepted</h2>
            <p className="text-sm text-gray-500">After entering this site, you have accepted the terms and conditions provided by SR's Adyapan Edutech Pvt. Ltd.</p>
          </div>
        </div>

        {acceptance && (
          <div className="bg-gray-50 rounded-xl p-4 space-y-2 mt-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-500">Accepted On</span>
              <span className="font-semibold text-gray-900">
                {new Date(acceptance.acceptedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-500">Time</span>
              <span className="font-semibold text-gray-900">
                {new Date(acceptance.acceptedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-500">Name</span>
              <span className="font-semibold text-gray-900">{acceptance.userName}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-500">Email</span>
              <span className="font-semibold text-gray-900">{acceptance.userEmail}</span>
            </div>
          </div>
        )}

        {!acceptance && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 mt-4">
            <p className="text-sm text-yellow-700">No acceptance record found. Please log out and log in again to accept the terms.</p>
          </div>
        )}
      </div>

      {/* Show the terms content */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-4 text-sm text-gray-700 leading-relaxed relative overflow-hidden">
        {/* Watermark */}
        <div className="pointer-events-none select-none" style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', zIndex: 0 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/newlogo.png" alt="" style={{ width: 250, height: 250, opacity: 0.12, objectFit: 'contain' }} />
        </div>

        <div className="relative z-10 space-y-4">
          <h3 className="font-bold text-gray-900 text-base">CRM Data Usage Policy</h3>
          <ul className="space-y-2 list-disc list-inside">
            <li>All lead and student data accessed through this CRM is the exclusive property of SR&apos;s Adyapan Edutech Pvt. Ltd.</li>
            <li>Exporting, copying, or sharing CRM data without written authorization is strictly prohibited.</li>
            <li>Misuse of payment records, enrollment data, or employee information will result in immediate termination and legal action.</li>
            <li>All activity within this CRM is logged and monitored. The company reserves the right to audit any user&apos;s activity at any time.</li>
            <li>Sessions expire after inactivity. You are responsible for logging out on shared devices.</li>
          </ul>

          <h3 className="font-bold text-gray-900 text-base mt-6">Confidentiality Agreement</h3>
          <ol className="space-y-2 list-decimal list-inside">
            <li>The employee shall maintain strict confidentiality regarding company information including student data, employee records, salary structures, incentives, financial information, business strategies, CRM data, training materials, technology, client/vendor information and any non-public company information.</li>
            <li>The employee shall not disclose confidential information to any third party during or after employment except where authorized or required by law.</li>
            <li>The employee shall not make false, defamatory or malicious statements about ADYAPAN, its directors, management, employees, customers, products or services in person, online or through social media.</li>
            <li>All company property including laptops, IDs, documents, CRM access and data must be returned upon separation.</li>
            <li>Any breach may result in disciplinary action including termination. The Company may also seek civil remedies and any other remedies available under applicable law.</li>
            <li>This agreement shall be governed by the laws of India.</li>
          </ol>

          <h3 className="font-bold text-gray-900 text-base mt-6">Addendum – Confidentiality, Non-Solicitation & Liquidated Damages Clause</h3>
          <h4 className="font-semibold text-gray-800 text-sm">Employee Manipulation and Non-Solicitation</h4>
          <p>If, after a fair investigation, the Employee is found to have intentionally solicited, manipulated, induced, persuaded or encouraged employees of ADYAPAN to resign, join a competing organization, disclose confidential information, or otherwise act against the legitimate interests of the Company, and such conduct results in demonstrable financial loss to the Company, the following actions may be taken:</p>
          <ol className="space-y-2 list-decimal list-inside">
            <li>Immediate disciplinary action, including suspension or termination of employment, and initiation of legal proceedings under applicable Indian law.</li>
            <li>The Company may seek recovery of actual losses and damages through the appropriate legal process.</li>
            <li>Where the Employee has expressly agreed that such misconduct is likely to cause substantial but difficult-to-quantify losses, the Company may seek to enforce liquidated damages of up to six (6) months&apos; gross salary, provided the amount represents a genuine pre-estimate of likely loss and is enforceable under applicable law.</li>
            <li>The Company may seek injunctive or other equitable relief to prevent further harm.</li>
            <li>This clause is in addition to, and does not limit, any other rights or remedies available to ADYAPAN under applicable law.</li>
          </ol>
        </div>
      </div>
    </div>
  )
}
