'use client'

import React, { useEffect, useState } from 'react'
import { Award, CheckCircle, Download, Eye, FileText, GraduationCap, ShieldAlert, ShieldCheck } from 'lucide-react'
import { apiUrl } from '@/lib/api-base'

interface Certificate {
  id: string
  certificateId: string
  studentName: string
  email: string
  courseName: string
  issueDate: string
  certificateType: string
  status: string
}

export default function CertificateVerifyPage({ params }: { params: { id: string } }) {
  const { id } = params
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [cert, setCert] = useState<Certificate | null>(null)
  const [valid, setValid] = useState<boolean>(true)
  const [reason, setReason] = useState<string>('')

  useEffect(() => {
    async function fetchCertificate() {
      try {
        const res = await fetch(apiUrl(`/public/certificates/verify/${id}`))
        const data = await res.json()
        if (res.ok && data.success) {
          setCert(data.certificate)
          setValid(data.valid)
          setReason(data.reason || '')
          document.title = data.valid 
            ? `Verified Certificate: ${data.certificate.studentName} — ADYAPAN`
            : `Expired/Revoked Certificate: ${data.certificate.studentName} — ADYAPAN`
        } else {
          setError(data.message || 'Invalid or Revoked Certificate')
          document.title = 'Invalid Certificate — ADYAPAN'
        }
      } catch (err) {
        setError('Connection error or invalid Certificate ID')
        document.title = 'Verification Error — ADYAPAN'
      } finally {
        setLoading(false)
      }
    }
    fetchCertificate()
  }, [id])

  const downloadUrl = apiUrl(`/public/certificates/download/${id}`)

  const formatDateStr = (dateStr?: string) => {
    if (!dateStr) return ''
    try {
      const date = new Date(dateStr)
      return date.toLocaleDateString('en-US', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    } catch {
      return dateStr
    }
  }

  // Render Loading State
  if (loading) {
    return (
      <div className="min-h-screen bg-[#fdf8f5] flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-2xl border border-orange-100 shadow-sm max-w-md w-full text-center">
          <div className="w-12 h-12 border-4 border-orange-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <h2 className="text-lg font-bold text-gray-900">Verifying Credential...</h2>
          <p className="text-sm text-gray-500 mt-1">Checking signature against Adyapan registry</p>
        </div>
      </div>
    )
  }

  // Render Error / Invalid State
  if (error || !cert) {
    return (
      <div className="min-h-screen bg-[#fdf8f5] flex flex-col justify-between p-6">
        <div className="max-w-xl mx-auto w-full my-auto">
          <div className="bg-white rounded-3xl border border-red-100 p-8 shadow-md text-center">
            <div className="w-16 h-16 rounded-2xl bg-red-50 flex items-center justify-center mx-auto mb-6 shadow-sm">
              <ShieldAlert className="w-8 h-8 text-red-500" />
            </div>
            <h1 className="text-2xl font-extrabold text-red-600 tracking-tight">Invalid or Revoked Certificate</h1>
            <p className="text-sm text-gray-500 mt-3 leading-relaxed max-w-sm mx-auto">
              The Certificate ID <span className="font-mono bg-gray-50 border px-1.5 py-0.5 rounded text-red-500 break-all font-semibold">{id}</span> does not exist in the Adyapan registry or the credential has been revoked or expired.
            </p>
            <div className="mt-8 border-t border-gray-100 pt-6">
              <p className="text-xs text-gray-400">
                If you believe this is an error, please contact Adyapan support at{' '}
                <a href="mailto:support@adyapan.com" className="text-orange-500 font-semibold hover:underline">
                  support@adyapan.com
                </a>
              </p>
            </div>
          </div>
        </div>
        <p className="text-center text-xs text-gray-400 mt-6">
          © 2026 SR's Adyapan Edutech Pvt. Ltd. All rights reserved.
        </p>
      </div>
    )
  }

  // Render Valid Verified State
  return (
    <div className="min-h-screen bg-[#fdf8f5] py-10 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto">
        
        {/* Header Branding */}
        <div className="flex items-center justify-between mb-8 pb-5 border-b border-orange-100">
          <div className="flex items-center gap-1.5">
            <img src="/newlogo.png" alt="Adyapan" className="w-10 h-10 object-contain rounded-xl" />
            <div>
              <span className="text-lg font-black text-gray-900 tracking-tight">ADYAPAN</span>
            </div>
          </div>
          {valid ? (
            <div className="flex items-center gap-2 px-3 py-1 bg-green-50 border border-green-200 rounded-full">
              <CheckCircle className="w-4 h-4 text-green-600" />
              <span className="text-xs font-bold text-green-700">Verified Credential</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 px-3 py-1 bg-red-50 border border-red-200 rounded-full">
              <ShieldAlert className="w-4 h-4 text-red-600" />
              <span className="text-xs font-bold text-red-700">Expired / Revoked</span>
            </div>
          )}
        </div>

        {/* Verification Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Certificate Metadata (Left) */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white rounded-3xl border border-orange-100 p-6 shadow-sm space-y-6">
              
              <div>
                <h1 className="text-sm font-bold text-gray-400 uppercase tracking-wider">Student Name</h1>
                <p className="text-xl font-extrabold text-gray-900 mt-1">{cert.studentName}</p>
              </div>

              <div className="border-t border-gray-50 pt-4">
                <h2 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Course / Program</h2>
                <p className="text-base font-bold text-gray-800 mt-1">{cert.courseName}</p>
              </div>

              <div className="grid grid-cols-2 gap-4 border-t border-gray-50 pt-4">
                <div>
                  <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Credential Type</h3>
                  <p className="text-sm font-semibold text-gray-800 mt-0.5">{cert.certificateType}</p>
                </div>
                <div>
                  <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Issue Date</h3>
                  <p className="text-sm font-semibold text-gray-800 mt-0.5">{formatDateStr(cert.issueDate)}</p>
                </div>
              </div>

              <div className="border-t border-gray-50 pt-4">
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Certificate ID</h3>
                <p className="text-xs font-mono bg-orange-50 border border-orange-100 rounded-lg p-2.5 text-orange-700 mt-1 select-all break-all text-center font-semibold">
                  {cert.certificateId}
                </p>
              </div>

              <div className="border-t border-gray-50 pt-5">
                <a
                  href={downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center justify-center gap-2 bg-gradient-to-br from-orange-500 to-orange-600 text-white font-bold py-3.5 px-4 rounded-2xl hover:from-orange-600 hover:to-orange-700 transition-all shadow-md shadow-orange-500/10 active:scale-[0.98]"
                >
                  <Download className="w-4 h-4" />
                  Download Certificate PDF
                </a>
              </div>

            </div>

            {/* Verification Confirmation Box */}
            {valid ? (
              <div className="bg-gradient-to-br from-green-500/5 to-green-600/10 rounded-3xl border border-green-200/50 p-5 flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-green-500 flex items-center justify-center flex-shrink-0 text-white shadow-sm shadow-green-500/20">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-green-950">Officially Authenticated</h4>
                  <p className="text-xs text-green-800 leading-relaxed mt-1">
                    This document has been verified by the Adyapan registry database and is valid. Any tampering with this credential renders it invalid.
                  </p>
                </div>
              </div>
            ) : (
              <div className="bg-gradient-to-br from-red-500/5 to-red-600/10 rounded-3xl border border-red-200/50 p-5 flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-red-500 flex items-center justify-center flex-shrink-0 text-white shadow-sm shadow-red-500/20">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-red-950">Inactive Credential</h4>
                  <p className="text-xs text-red-800 leading-relaxed mt-1 font-semibold">
                    {reason || 'This certificate has expired or has been revoked.'}
                  </p>
                </div>
              </div>
            )}

          </div>

          {/* Certificate PDF Preview (Right) */}
          <div className="lg:col-span-7">
            <div className="bg-white rounded-3xl border border-orange-100 p-6 shadow-sm h-full flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-orange-500" />
                    Certificate Preview
                  </h3>
                  <a
                    href={downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-orange-500 font-semibold hover:underline"
                  >
                    Open in new tab
                  </a>
                </div>

                {/* PDF Viewer / Preview Container */}
                <div className="bg-gray-50 border rounded-2xl overflow-hidden aspect-[4/3] flex items-center justify-center relative shadow-inner">
                  {/* Embedded PDF for supported devices */}
                  <iframe
                    src={`${downloadUrl}#toolbar=0`}
                    className="w-full h-full border-none hidden sm:block"
                    title="Certificate PDF Preview"
                  />
                  {/* Mobile Fallback Card */}
                  <div className="sm:hidden p-6 text-center">
                    <Award className="w-12 h-12 text-orange-400 mx-auto mb-3" />
                    <span className="text-sm font-bold text-gray-700 block">Certificate Credential PDF</span>
                    <span className="text-xs text-gray-400 block mt-1">PDF view is disabled on mobile devices. Click below to view the PDF.</span>
                    <a
                      href={downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-4 inline-flex items-center gap-1.5 bg-orange-50 text-orange-600 text-xs font-bold py-2 px-4 rounded-xl border border-orange-100"
                    >
                      <Eye className="w-3.5 h-3.5" /> View PDF
                    </a>
                  </div>
                </div>
              </div>

              <p className="text-[10px] text-gray-400 mt-6 text-center leading-relaxed">
                Adyapan Academy issues secured digital credentials. For security reviews or concerns, please contact our Technical Team at support@adyapan.com.
              </p>
            </div>
          </div>

        </div>

        {/* Footer */}
        <p className="mt-12 text-center text-xs text-gray-400">
          © 2026 SR's Adyapan Edutech Pvt. Ltd. All rights reserved.
        </p>

      </div>
    </div>
  )
}
