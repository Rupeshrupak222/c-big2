'use client'

import React, { useEffect, useState } from 'react'
import { Shield, CheckCircle2, AlertTriangle } from 'lucide-react'
import { cn } from '@/lib/utils'

const TC_ACCEPTED_KEY = 'crm_tc_accepted_v1'

export function useTermsAccepted() {
  if (typeof window === 'undefined') return true
  return localStorage.getItem(TC_ACCEPTED_KEY) === 'true'
}

export function markTermsAccepted() {
  if (typeof window !== 'undefined') {
    localStorage.setItem(TC_ACCEPTED_KEY, 'true')
  }
}

interface TermsModalProps {
  onAccept: () => void
}

export function TermsModal({ onAccept }: TermsModalProps) {
  const [checked, setChecked] = useState(false)
  const [scrolledToBottom, setScrolledToBottom] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  function handleScroll(e: React.UIEvent<HTMLDivElement>) {
    const el = e.currentTarget
    const atBottom = el.scrollHeight - el.scrollTop <= el.clientHeight + 40
    if (atBottom) setScrolledToBottom(true)
  }

  async function handleAccept() {
    if (!checked || !scrolledToBottom) return
    setSubmitting(true)
    try {
      // Record acceptance in backend
      const { authFetch } = await import('@/lib/auth')
      await authFetch('/terms/accept', { method: 'POST' })
    } catch { /* still mark locally even if backend fails */ }
    markTermsAccepted()
    setSubmitting(false)
    onAccept()
  }

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-t-2xl px-6 py-5 flex-shrink-0">
          <div className="flex items-center gap-3">
            <img src="/newlogo.png" alt="Adyapan" className="w-10 h-10 rounded-xl object-contain" />
            <div>
              <h2 className="text-lg font-bold text-white">Employee Agreement & Terms</h2>
              <p className="text-orange-100 text-xs mt-0.5">SR's Adyapan Edutech Pvt. Ltd. — Read carefully before proceeding</p>
            </div>
          </div>
        </div>

        {/* Scrollable content */}
        <div
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto px-6 py-5 space-y-5 text-sm text-gray-700 leading-relaxed relative"
        >
          {/* Watermark - fixed center */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-0">
            <img src="/newlogo.png" alt="" className="w-72 h-72 object-contain opacity-[0.22]" style={{position:'fixed'}} />
          </div>
          {/* Confidentiality */}
          <div>
            <h3 className="font-bold text-gray-900 text-base mb-2">Confidentiality Agreement</h3>
            <ol className="space-y-3 list-decimal list-inside">
              <li>The employee shall maintain strict confidentiality regarding company information including student data, employee records, salary structures, incentives, financial information, business strategies, CRM data, training materials, technology, client/vendor information and any non-public company information.</li>
              <li>The employee shall not disclose confidential information to any third party during or after employment except where authorized or required by law.</li>
              <li>The employee shall not make false, defamatory or malicious statements about ADYAPAN, its directors, management, employees, customers, products or services in person, online or through social media.</li>
              <li>All company property including laptops, IDs, documents, CRM access and data must be returned upon separation.</li>
              <li>Any breach may result in disciplinary action including termination. The Company may also seek civil remedies and any other remedies available under applicable law.</li>
              <li>This agreement shall be governed by the laws of India.</li>
            </ol>
          </div>

          <hr className="border-gray-200" />

          {/* Non-Solicitation & Liquidated Damages */}
          <div>
            <h3 className="font-bold text-gray-900 text-base mb-1">Addendum – Confidentiality, Non-Solicitation & Liquidated Damages Clause</h3>
            <h4 className="font-semibold text-gray-800 mb-2">Employee Manipulation and Non-Solicitation</h4>
            <p className="mb-3">If, after a fair investigation, the Employee is found to have intentionally solicited, manipulated, induced, persuaded or encouraged employees of ADYAPAN to resign, join a competing organization, disclose confidential information, or otherwise act against the legitimate interests of the Company, and such conduct results in demonstrable financial loss to the Company, the following actions may be taken:</p>
            <ol className="space-y-3 list-decimal list-inside">
              <li>Immediate disciplinary action, including suspension or termination of employment, and initiation of legal proceedings under applicable Indian law.</li>
              <li>The Company may seek recovery of actual losses and damages through the appropriate legal process.</li>
              <li>Where the Employee has expressly agreed that such misconduct is likely to cause substantial but difficult-to-quantify losses, the Company may seek to enforce liquidated damages of up to six (6) months' gross salary, provided the amount represents a genuine pre-estimate of likely loss and is enforceable under applicable law.</li>
              <li>The Company may seek injunctive or other equitable relief to prevent further harm.</li>
              <li>This clause is in addition to, and does not limit, any other rights or remedies available to ADYAPAN under applicable law.</li>
            </ol>
          </div>

          <hr className="border-gray-200" />

          {/* CRM Usage */}
          <div>
            <h3 className="font-bold text-gray-900 text-base mb-2">CRM Data Usage Policy</h3>
            <ul className="space-y-2 list-disc list-inside">
              <li>All lead and student data accessed through this CRM is the exclusive property of SR's Adyapan Edutech Pvt. Ltd.</li>
              <li>Exporting, copying, or sharing CRM data without written authorization is strictly prohibited.</li>
              <li>Misuse of payment records, enrollment data, or employee information will result in immediate termination and legal action.</li>
              <li>All activity within this CRM is logged and monitored. The company reserves the right to audit any user's activity at any time.</li>
              <li>Sessions expire after inactivity. You are responsible for logging out on shared devices.</li>
            </ul>
          </div>

          <div className="bg-orange-50 border border-orange-200 rounded-xl p-4">
            <div className="flex gap-2">
              <AlertTriangle className="w-4 h-4 text-orange-500 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-orange-700 font-medium">
                By accepting, you acknowledge that you have read, understood and agree to be bound by all the above terms. Violation of these terms may result in termination and/or legal proceedings under Indian law.
              </p>
            </div>
          </div>

          {/* Scroll indicator */}
          {!scrolledToBottom && (
            <p className="text-center text-xs text-gray-400 italic">↓ Scroll to the bottom to enable acceptance</p>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-100 flex-shrink-0 space-y-3">
          <label className={cn(
            'flex items-start gap-3 cursor-pointer rounded-xl border p-3 transition-colors',
            scrolledToBottom ? 'border-orange-200 hover:bg-orange-50' : 'border-gray-200 opacity-50 cursor-not-allowed'
          )}>
            <input
              type="checkbox"
              checked={checked}
              onChange={e => scrolledToBottom && setChecked(e.target.checked)}
              disabled={!scrolledToBottom}
              className="mt-0.5 w-4 h-4 accent-orange-500 flex-shrink-0"
            />
            <span className="text-sm text-gray-700">
              I have read and understood all the terms above, and I agree to comply with them as a condition of my continued access to the Adyapan CRM.
            </span>
          </label>

          <button
            onClick={handleAccept}
            disabled={!checked || !scrolledToBottom || submitting}
            className={cn(
              'w-full py-3 rounded-xl font-bold text-sm transition-all',
              checked && scrolledToBottom && !submitting
                ? 'bg-orange-500 hover:bg-orange-600 text-white shadow-md shadow-orange-500/20'
                : 'bg-gray-200 text-gray-400 cursor-not-allowed'
            )}
          >
            {submitting ? 'Processing...' : checked && scrolledToBottom ? (
              <span className="flex items-center justify-center gap-2">
                <CheckCircle2 className="w-4 h-4" /> I Accept — Enter CRM
              </span>
            ) : (
              'Read all terms and check the box to continue'
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
