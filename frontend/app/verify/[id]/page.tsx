'use client'

import React, { useEffect, useState } from 'react'
import { Award, Download, Eye, FileText, GraduationCap, ShieldAlert, ShieldCheck } from 'lucide-react'
import { apiUrl } from '@/lib/api-base'

interface Certificate {
  id: string
  certificateId: string
  studentName: string
  email: string
  courseName: string
  duration: string
  startDate: string
  endDate: string
  issueDate: string
  certificateType: string
  status: string
}

export default function VerifyPage({ params }: { params: { id: string } }) {
  const { id } = params
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [cert, setCert] = useState<Certificate | null>(null)
  const [valid, setValid] = useState<boolean>(true)
  const [reason, setReason] = useState<string>('')
  const [showCongrats, setShowCongrats] = useState(false)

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
          
          if (data.valid) {
            setShowCongrats(true)
            setTimeout(() => {
              setShowCongrats(false)
            }, 6000)
          }
        } else {
          setError(data.message || 'Certificate Not Found')
          document.title = 'Certificate Not Found — ADYAPAN'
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
            <h1 className="text-2xl font-extrabold text-red-600 tracking-tight">Certificate Not Found</h1>
            <p className="text-sm text-gray-500 mt-3 leading-relaxed max-w-sm mx-auto">
              The Certificate ID <span className="font-mono bg-gray-50 border px-1.5 py-0.5 rounded text-red-500 break-all font-semibold">{id}</span> does not exist in the Adyapan registry or has been revoked.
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
    <div className="min-h-screen bg-[#fdf8f5] py-10 px-4 sm:px-6 relative">
      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes confetti-fall {
          0% { transform: translateY(-20px) rotate(0deg); opacity: 1; }
          100% { transform: translateY(105vh) rotate(360deg); opacity: 0; }
        }
        @keyframes pop-in {
          0% { transform: scale(0.6); opacity: 0; }
          70% { transform: scale(1.08); }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes fade-out-delayed {
          0% { opacity: 1; pointer-events: auto; }
          80% { opacity: 1; pointer-events: auto; }
          100% { opacity: 0; pointer-events: none; }
        }
        @keyframes slide-up {
          0% { transform: translateY(20px); opacity: 0; }
          100% { transform: translateY(0); opacity: 1; }
        }
        .animate-confetti-fall {
          animation: confetti-fall linear infinite;
        }
        .animate-pop-in {
          animation: pop-in 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
        }
        .animate-fade-out-delayed {
          animation: fade-out-delayed 5s ease-in-out forwards;
        }
        .animate-slide-up {
          animation: slide-up 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .animate-slide-up-delayed {
          animation: slide-up 0.8s cubic-bezier(0.16, 1, 0.3, 1) 0.2s forwards;
          opacity: 0;
        }
      `}} />

      <div className="max-w-5xl mx-auto">
        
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
              <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
              <span className="text-xs font-bold text-green-700">Verified Credential</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 px-3 py-1 bg-red-50 border border-red-200 rounded-full">
              <div className="w-2 h-2 rounded-full bg-red-500"></div>
              <span className="text-xs font-bold text-red-700">Expired / Revoked</span>
            </div>
          )}
        </div>

        {/* Verification Body: Split-Screen Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* LEFT SIDE: Verification Details */}
          <div className="lg:col-span-5 space-y-6 animate-slide-up">
            <div className="bg-white rounded-3xl border border-orange-100 p-8 shadow-sm space-y-6">
              
              {/* Verified Stamp/Badge */}
              {valid ? (
                <div className="flex items-center gap-3 bg-green-50 border border-green-200 rounded-2xl p-4 shadow-sm">
                  <div className="w-10 h-10 rounded-xl bg-green-500 flex items-center justify-center flex-shrink-0 text-white">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-green-950 tracking-tight">VERIFIED CERTIFICATE</h4>
                    <p className="text-[11px] text-green-800 leading-normal">
                      This document is authentic and registered with Adyapan.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3 bg-red-50 border border-red-200 rounded-2xl p-4 shadow-sm">
                  <div className="w-10 h-10 rounded-xl bg-red-500 flex items-center justify-center flex-shrink-0 text-white">
                    <ShieldAlert className="w-6 h-6 animate-pulse" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-red-950 tracking-tight">INACTIVE CREDENTIAL</h4>
                    <p className="text-[11px] text-red-850 leading-normal font-semibold">
                      {reason || 'This certificate has expired or has been revoked.'}
                    </p>
                  </div>
                </div>
              )}

              <div className="space-y-4 pt-2">
                <div>
                  <h1 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Student Name</h1>
                  <p className="text-xl font-extrabold text-gray-900 mt-0.5">{cert.studentName}</p>
                </div>

                <div className="border-t border-gray-50 pt-3">
                  <h2 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Course Name</h2>
                  <p className="text-base font-bold text-gray-800 mt-0.5">{cert.courseName}</p>
                </div>

                <div className="border-t border-gray-50 pt-3">
                  <h2 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Certificate Type</h2>
                  <p className="text-sm font-semibold text-gray-800 mt-0.5">{cert.certificateType}</p>
                </div>

                <div className="grid grid-cols-2 gap-4 border-t border-gray-50 pt-3">
                  <div>
                    <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Course Duration</h3>
                    <p className="text-sm font-semibold text-gray-800 mt-0.5">{cert.duration}</p>
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Issue Date</h3>
                    <p className="text-sm font-semibold text-gray-800 mt-0.5">{formatDateStr(cert.issueDate)}</p>
                  </div>
                </div>

                <div className="border-t border-gray-50 pt-3">
                  <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Certificate ID</h3>
                  <p className="text-xs font-mono bg-orange-50 border border-orange-100 rounded-lg p-2.5 text-orange-700 mt-1 select-all break-all text-center font-semibold">
                    {cert.certificateId}
                  </p>
                </div>
              </div>

            </div>
          </div>

          {/* RIGHT SIDE: Preview & Action */}
          <div className="lg:col-span-7 animate-slide-up-delayed">
            <div className="bg-white rounded-3xl border border-orange-100 p-6 shadow-sm flex flex-col justify-between h-full">
              
              <div>
                <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2 mb-4">
                  <FileText className="w-4 h-4 text-orange-500" />
                  Certificate Preview
                </h3>

                {/* PDF Viewer / Preview Container */}
                <div className="bg-gray-50 border rounded-2xl overflow-hidden aspect-[4/3] flex items-center justify-center relative shadow-inner">
                  {/* Embedded PDF for desktop */}
                  <iframe
                    src={`${downloadUrl}#toolbar=0`}
                    className="w-full h-full border-none hidden sm:block"
                    title="Certificate PDF Preview"
                  />
                  
                  {/* Congratulations Overlay on Certificate */}
                  {showCongrats && (
                    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-black/25 text-white p-6 animate-fade-out-delayed">
                      {/* Confetti inside the container */}
                      <div className="absolute inset-0 overflow-hidden pointer-events-none">
                        {[...Array(35)].map((_, i) => {
                          const size = Math.random() * 8 + 4;
                          const colors = ['bg-yellow-300', 'bg-white', 'bg-orange-300', 'bg-red-300', 'bg-blue-300', 'bg-pink-300'];
                          const color = colors[Math.floor(Math.random() * colors.length)];
                          const left = Math.random() * 100;
                          const delay = Math.random() * 1.5;
                          const duration = Math.random() * 2 + 1.5;
                          const style = {
                            left: `${left}%`,
                            animationDelay: `${delay}s`,
                            animationDuration: `${duration}s`,
                            width: `${size}px`,
                            height: `${size}px`,
                          };
                          return (
                            <div
                              key={i}
                              className={`absolute top-0 rounded-full opacity-80 animate-confetti-fall ${color}`}
                              style={style}
                            />
                          );
                        })}
                      </div>

                      {/* Congratulation Message */}
                      <div className="text-center space-y-3.5 z-20 animate-pop-in">
                        <div className="w-16 h-16 rounded-2xl bg-white/20 flex items-center justify-center text-3xl mx-auto animate-bounce">
                          🎉
                        </div>
                        <h3 className="text-2xl font-black tracking-tight">Congratulations!</h3>
                        <p className="text-sm font-medium text-orange-50 max-w-xs mx-auto leading-normal">
                          Successfully verified certificate for
                          <span className="block text-base font-extrabold text-white mt-1 select-text">{cert.studentName}</span>
                        </p>
                        <div className="inline-block bg-white/20 rounded-xl px-4 py-1.5 text-xs font-bold text-white border border-white/10 mt-1 select-text">
                          {cert.courseName}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Mobile Fallback Card */}
                  <div className="sm:hidden p-6 text-center">
                    <Award className="w-12 h-12 text-orange-400 mx-auto mb-3" />
                    <span className="text-sm font-bold text-gray-700 block">Certificate Credential PDF</span>
                    <span className="text-xs text-gray-400 block mt-1">PDF preview is not supported on mobile screens. Click below to view the PDF.</span>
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

              {/* Action Button: Download Certificate */}
              <div className="mt-6 border-t border-gray-50 pt-5">
                <a
                  href={`${downloadUrl}?download=true`}
                  download={`${cert.studentName.replace(/[^a-zA-Z0-9]/g, '_')}_Certificate.pdf`}
                  className="w-full flex items-center justify-center gap-2 bg-gradient-to-br from-orange-500 to-orange-600 text-white font-bold py-4 px-4 rounded-2xl hover:from-orange-600 hover:to-orange-700 transition-all shadow-md shadow-orange-500/10 active:scale-[0.98]"
                >
                  <Download className="w-4 h-4" />
                  Download Certificate
                </a>
              </div>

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
