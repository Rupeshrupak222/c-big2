'use client'

import React, { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { CheckCircle2, Loader2, AlertCircle, GraduationCap, BookOpen, CreditCard, Users, FileImage } from 'lucide-react'

const SESSION_TYPES = ['LIVE', 'RECORDED', 'PLACEMENT ASSISTANCE'] as const
const TRAINING_MODES = ['Online', 'Offline']
const YEAR_OPTIONS = ['1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year', 'Graduated', 'Other']
const MONTH_OPTIONS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

type Domain = { id: string; name: string; sessionType: string }

export type GetStartedFormProps = {
  referredByTlId?: string
  referredByTlName?: string
  verificationWarning?: string
}

export function GetStartedForm({ referredByTlId, referredByTlName, verificationWarning }: GetStartedFormProps = {}) {
  const [effectiveTlId, setEffectiveTlId] = useState<string | undefined>(referredByTlId)
  const [effectiveTlName, setEffectiveTlName] = useState<string | undefined>(referredByTlName)

  useEffect(() => {
    if (referredByTlId) {
      setEffectiveTlId(referredByTlId)
      if (referredByTlName) setEffectiveTlName(referredByTlName)
      return
    }
    try {
      if (typeof window !== 'undefined') {
        const storedId = localStorage.getItem('adyapan_get_started_tl_id') || sessionStorage.getItem('adyapan_get_started_tl_id')
        const storedName = localStorage.getItem('adyapan_get_started_tl_name') || sessionStorage.getItem('adyapan_get_started_tl_name')
        if (storedId) {
          setEffectiveTlId(storedId)
          if (storedName) setEffectiveTlName(storedName)
        }
      }
    } catch {}
  }, [referredByTlId, referredByTlName])
  const [step, setStep] = useState(0)
  const [domains, setDomains] = useState<Domain[]>([])
  const [domainsLoading, setDomainsLoading] = useState(true)
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    contactNumber: '',
    whatsappNumber: '',
    collegeName: '',
    fieldOfStudy: '',
    yearOfStudy: '',
    sessionType: '',
    preferredDomainLive: '',
    preferredDomainRecorded: '',
    preferredMonth: '',
    modeOfTraining: '',
    jobAssistanceDomain: '',
    amountPaid: '',
    pendingAmount: '',
    totalFee: '',
    executiveName: '',
    referFriends: '',
    registrationDate: '',
    pendingPaymentDate: '',
  })
  const [paymentFile, setPaymentFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLDivElement>(null)

  // Fetch domains on mount
  useEffect(() => {
    fetch('/api/public/get-started-domains')
      .then(r => r.json())
      .then(data => {
        if (data.success) setDomains(data.domains)
      })
      .catch(() => {})
      .finally(() => setDomainsLoading(false))
  }, [])

  const liveDomains = domains.filter(d => d.sessionType === 'LIVE' || d.sessionType === 'BOTH')
  const recordedDomains = domains.filter(d => d.sessionType === 'RECORDED' || d.sessionType === 'BOTH')

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }))
    setError('')
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        setError('File size must be under 10 MB')
        return
      }
      setPaymentFile(file)
      setPreviewUrl(URL.createObjectURL(file))
      setError('')
    }
  }

  const steps = [
    { title: 'Personal Info', icon: Users },
    { title: 'Academic', icon: GraduationCap },
    { title: 'Course', icon: BookOpen },
    { title: 'Payment', icon: CreditCard },
  ]

  function validateStep(s: number): string | null {
    if (s === 0) {
      if (!formData.name.trim()) return 'Full name is required'
      if (!formData.email.trim()) return 'Email is required'
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) return 'Enter a valid email'
      if (!formData.contactNumber.trim()) return 'Contact number is required'
      if (!formData.whatsappNumber.trim()) return 'WhatsApp number is required'
    }
    if (s === 1) {
      if (!formData.collegeName.trim()) return 'College name is required'
      if (!formData.fieldOfStudy.trim()) return 'Field of study is required'
      if (!formData.yearOfStudy) return 'Year of study is required'
    }
    if (s === 2) {
      if (!formData.sessionType) return 'Session type is required'
      if (formData.sessionType === 'LIVE' && !formData.preferredDomainLive) return 'Preferred domain for Live Session is required'
      if (formData.sessionType === 'RECORDED' && !formData.preferredDomainRecorded) return 'Preferred domain for Recorded Session is required'
      if (formData.sessionType === 'PLACEMENT ASSISTANCE' && !formData.jobAssistanceDomain.trim()) return 'Domain for placement assistance is required'
      if (!formData.preferredMonth) return 'Preferred month is required'
      if (!formData.modeOfTraining) return 'Mode of training is required'
    }
    if (s === 3) {
      if (!formData.amountPaid.trim()) return 'Amount paid is required'
      if (!formData.totalFee.trim()) return 'Total fee is required'
      if (!paymentFile) return 'Payment screenshot is required'
      if (!formData.registrationDate) return 'Registration date is required'
      if (!formData.pendingPaymentDate) return 'Pending payment date is required'
      if (formData.registrationDate > formData.pendingPaymentDate) return 'Registration date must be on or before pending payment date'
      if (!formData.executiveName.trim()) return 'Executive name is required'
      if (!formData.referFriends.trim()) return 'Please provide referral details'
    }
    return null
  }

  function nextStep() {
    const err = validateStep(step)
    if (err) { setError(err); return }
    setError('')
    setStep(s => Math.min(s + 1, 3))
    formRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function prevStep() {
    setError('')
    setStep(s => Math.max(s - 1, 0))
  }

  async function handleSubmit() {
    const err = validateStep(3)
    if (err) { setError(err); return }
    setError('')
    setSubmitting(true)
    try {
      const fd = new FormData()
      Object.entries(formData).forEach(([key, value]) => {
        if (value) fd.append(key, value)
      })
      if (paymentFile) fd.append('paymentScreenshot', paymentFile)
      if (effectiveTlId) fd.append('referredByTlId', effectiveTlId)
      if (effectiveTlName) fd.append('referredByTlName', effectiveTlName)

      const res = await fetch('/api/public/get-started', { method: 'POST', body: fd })
      const json = await res.json()

      if (res.ok && json.success) {
        setSubmitted(true)
      } else {
        setError(json.message || 'Something went wrong. Please try again.')
      }
    } catch {
      setError('Network error. Please check your connection and try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (submitted) {
    return (
      <div className="min-h-[100dvh] bg-gradient-to-br from-orange-50 via-white to-amber-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', duration: 0.5 }}
          className="bg-white rounded-3xl shadow-2xl p-8 md:p-12 max-w-md w-full text-center border border-orange-100"
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: 'spring' }}
            className="w-20 h-20 bg-gradient-to-br from-green-400 to-emerald-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg shadow-green-200"
          >
            <CheckCircle2 className="w-10 h-10 text-white" />
          </motion.div>
          <h2 className="text-2xl font-bold text-gray-900 mb-3">Registration Submitted!</h2>
          <p className="text-gray-600 leading-relaxed">
            Thank you for completing your registration. You will receive a confirmation email from <strong>ADYAPAN</strong> within 24 hours.
          </p>
          <div className="mt-6 p-3 bg-orange-50 rounded-xl">
            <p className="text-xs text-orange-700">You can safely close this page now.</p>
          </div>
        </motion.div>
      </div>
    )
  }

  return (
    <div className="min-h-[100dvh] bg-gradient-to-br from-orange-50 via-white to-amber-50 flex flex-col">
      {/* Header */}
      <div className="bg-white/80 backdrop-blur-lg border-b border-orange-100 sticky top-0 z-10">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-orange-400 to-amber-500 rounded-xl flex items-center justify-center shadow-md shadow-orange-200">
            <img src="/newlogo.png" alt="Adyapan" className="w-7 h-7 rounded-lg" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-gray-900 leading-tight">Get Started with ADYAPAN</h1>
            <p className="text-xs text-gray-500">Complete your registration to begin your course</p>
            {effectiveTlName && (
              <p className="text-xs text-orange-600 font-medium mt-0.5">Referred by: {effectiveTlName}</p>
            )}
          </div>
        </div>
      </div>

      {verificationWarning && (
        <div className="max-w-2xl mx-auto w-full px-4 pt-3">
          <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0 text-amber-600" />
            <span>Registration will be attributed to your team tracking code.</span>
          </div>
        </div>
      )}

      {/* Step Indicator */}
      <div className="max-w-2xl mx-auto w-full px-4 pt-6 pb-2">
        <div className="flex items-center justify-between">
          {steps.map((s, i) => (
            <div key={i} className="flex items-center gap-2 flex-1">
              <button
                onClick={() => { if (i < step) setStep(i) }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                  i === step
                    ? 'bg-orange-500 text-white shadow-md shadow-orange-200'
                    : i < step
                      ? 'bg-green-100 text-green-700'
                      : 'bg-gray-100 text-gray-400'
                }`}
              >
                {i < step ? <CheckCircle2 className="w-3.5 h-3.5" /> : <s.icon className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{s.title}</span>
              </button>
              {i < 3 && <div className={`flex-1 h-0.5 rounded-full ${i < step ? 'bg-green-300' : 'bg-gray-200'}`} />}
            </div>
          ))}
        </div>
      </div>

      {/* Form Body */}
      <div className="flex-1 max-w-2xl mx-auto w-full px-4 py-4" ref={formRef}>
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
            className="bg-white rounded-2xl shadow-lg shadow-orange-100/50 border border-orange-100/60 p-5 md:p-7"
          >
            {/* Step 0: Personal Info */}
            {step === 0 && (
              <div className="space-y-5">
                <StepHeader title="Personal Information" subtitle="Tell us about yourself" />
                <Field label="Full Name" required hint="As per the enrollment">
                  <input type="text" name="name" value={formData.name} onChange={handleChange} placeholder="Enter your full name" className="fi" />
                </Field>
                <Field label="Email" required hint="Email used for enrollment process">
                  <input type="email" name="email" value={formData.email} onChange={handleChange} placeholder="your.email@example.com" className="fi" />
                </Field>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Contact Number" required>
                    <input type="tel" name="contactNumber" value={formData.contactNumber} onChange={handleChange} placeholder="+91 XXXXX XXXXX" className="fi" />
                  </Field>
                  <Field label="WhatsApp Number" required>
                    <input type="tel" name="whatsappNumber" value={formData.whatsappNumber} onChange={handleChange} placeholder="+91 XXXXX XXXXX" className="fi" />
                  </Field>
                </div>
              </div>
            )}

            {/* Step 1: Academic */}
            {step === 1 && (
              <div className="space-y-5">
                <StepHeader title="Academic Details" subtitle="Your educational background" />
                <Field label="College / University Name" required>
                  <input type="text" name="collegeName" value={formData.collegeName} onChange={handleChange} placeholder="Enter your college name" className="fi" />
                </Field>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Field of Study" required>
                    <input type="text" name="fieldOfStudy" value={formData.fieldOfStudy} onChange={handleChange} placeholder="e.g. B.Tech CSE, BCA" className="fi" />
                  </Field>
                  <Field label="Current Year of Study" required>
                    <select name="yearOfStudy" value={formData.yearOfStudy} onChange={handleChange} className="fi">
                      <option value="">Select year</option>
                      {YEAR_OPTIONS.map(y => <option key={y} value={y}>{y}</option>)}
                    </select>
                  </Field>
                </div>
              </div>
            )}

            {/* Step 2: Course Preferences */}
            {step === 2 && (
              <div className="space-y-5">
                <StepHeader title="Course Preferences" subtitle="Choose your training options" />
                <Field label="What session do you want?" required hint="Live Session, Recorded Session, or Placement Assistance">
                  <div className="grid grid-cols-3 gap-3">
                    {SESSION_TYPES.map(type => (
                      <label
                        key={type}
                        className={`flex items-center justify-center gap-2 p-3 rounded-xl border-2 cursor-pointer transition-all ${
                          formData.sessionType === type
                            ? 'border-orange-500 bg-orange-50 text-orange-700 shadow-sm'
                            : 'border-gray-200 hover:border-orange-200 hover:bg-orange-50/30'
                        }`}
                      >
                        <input type="radio" name="sessionType" value={type} checked={formData.sessionType === type} onChange={handleChange} className="sr-only" />
                        <span className="text-sm font-semibold">{type}</span>
                      </label>
                    ))}
                  </div>
                </Field>

                {formData.sessionType === 'LIVE' && (
                  <Field label="Preferred Domain — LIVE SESSION" required hint="Selected Domain for Training & Internship">
                    {domainsLoading ? (
                      <div className="fi flex items-center justify-center text-gray-400 text-sm"><Loader2 className="w-4 h-4 animate-spin mr-2" />Loading domains...</div>
                    ) : (
                      <select name="preferredDomainLive" value={formData.preferredDomainLive} onChange={handleChange} className="fi">
                        <option value="">Select domain for Live</option>
                        {liveDomains.map(d => <option key={d.id} value={d.name}>{d.name}</option>)}
                      </select>
                    )}
                  </Field>
                )}

                {formData.sessionType === 'RECORDED' && (
                  <Field label="Preferred Domain — RECORDED SESSION" required hint="Selected Domain for Training & Internship">
                    {domainsLoading ? (
                      <div className="fi flex items-center justify-center text-gray-400 text-sm"><Loader2 className="w-4 h-4 animate-spin mr-2" />Loading domains...</div>
                    ) : (
                      <select name="preferredDomainRecorded" value={formData.preferredDomainRecorded} onChange={handleChange} className="fi">
                        <option value="">Select domain for Recorded</option>
                        {recordedDomains.map(d => <option key={d.id} value={d.name}>{d.name}</option>)}
                      </select>
                    )}
                  </Field>
                )}

                {formData.sessionType === 'PLACEMENT ASSISTANCE' && (
                  <Field label="Domain for Placement Assistance" required hint="Enter the domain you are looking for placement assistance">
                    <input type="text" name="jobAssistanceDomain" value={formData.jobAssistanceDomain} onChange={handleChange} placeholder="e.g. Full Stack Development, Data Science, DevOps" className="fi" />
                  </Field>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Preferred Month" required hint="Expected month to begin">
                    <select name="preferredMonth" value={formData.preferredMonth} onChange={handleChange} className="fi">
                      <option value="">Select month</option>
                      {MONTH_OPTIONS.map(m => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </Field>
                  <Field label="Mode of Training" required>
                    <select name="modeOfTraining" value={formData.modeOfTraining} onChange={handleChange} className="fi">
                      <option value="">Select mode</option>
                      {TRAINING_MODES.map(m => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </Field>
                </div>
              </div>
            )}

            {/* Step 3: Payment & Other */}
            {step === 3 && (
              <div className="space-y-5">
                <StepHeader title="Payment & Other Details" subtitle="Complete your registration" />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <Field label="Amount Paid" required>
                    <input type="text" name="amountPaid" value={formData.amountPaid} onChange={handleChange} placeholder="e.g. 5000" className="fi" />
                  </Field>
                  <Field label="Pending Amount">
                    <input type="text" name="pendingAmount" value={formData.pendingAmount} onChange={handleChange} placeholder="e.g. 10000" className="fi" />
                  </Field>
                  <Field label="Total Fee" required hint="Fee quoted by Executive">
                    <input type="text" name="totalFee" value={formData.totalFee} onChange={handleChange} placeholder="e.g. 15000" className="fi" />
                  </Field>
                </div>

                <Field label="Payment Screenshot" required hint="Upload screenshot of payment receipt (Max 10 MB)">
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className={`relative border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-all ${
                      paymentFile ? 'border-green-300 bg-green-50/50' : 'border-gray-300 hover:border-orange-400 hover:bg-orange-50/30'
                    }`}
                  >
                    <input ref={fileInputRef} type="file" accept="image/*,.pdf" onChange={handleFileChange} className="hidden" />
                    {previewUrl && paymentFile?.type.startsWith('image/') ? (
                      <div className="flex items-center gap-3">
                        <img src={previewUrl} alt="Preview" className="w-16 h-16 rounded-lg object-cover border border-gray-200" />
                        <div className="text-left">
                          <p className="text-sm font-medium text-green-700">{paymentFile.name}</p>
                          <p className="text-xs text-gray-500">{(paymentFile.size / 1024 / 1024).toFixed(2)} MB</p>
                          <p className="text-xs text-orange-600 mt-1">Click to change</p>
                        </div>
                      </div>
                    ) : paymentFile ? (
                      <div className="flex items-center justify-center gap-2 text-green-700">
                        <CheckCircle2 className="w-5 h-5" />
                        <span className="text-sm font-medium">{paymentFile.name}</span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-2 py-3 text-gray-500">
                        <FileImage className="w-8 h-8 text-orange-300" />
                        <span className="text-sm font-medium">Click to upload payment screenshot</span>
                        <span className="text-xs text-gray-400">PNG, JPG, or PDF up to 10 MB</span>
                      </div>
                    )}
                  </div>
                </Field>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Registration Date" required>
                    <input
                      type="date"
                      name="registrationDate"
                      value={formData.registrationDate}
                      max={formData.pendingPaymentDate || undefined}
                      onChange={handleChange}
                      className="fi"
                    />
                  </Field>
                  <Field label="Pending Payment Date" required>
                    <input
                      type="date"
                      name="pendingPaymentDate"
                      value={formData.pendingPaymentDate}
                      min={formData.registrationDate || undefined}
                      onChange={handleChange}
                      className="fi"
                    />
                  </Field>
                </div>

                <Field label="Executive Name" required hint="Name of the Executive who assisted with registration">
                  <input type="text" name="executiveName" value={formData.executiveName} onChange={handleChange} placeholder="Enter executive name" className="fi" />
                </Field>

                <Field label="Refer Your Friends" required hint="Share 3 Friends' Name & Contact Details for Batch Addition in Major Project">
                  <textarea
                    name="referFriends"
                    value={formData.referFriends}
                    onChange={handleChange as any}
                    placeholder="e.g. Rahul - 9876543210, Priya - 9876543211, Amit - 9876543212"
                    rows={3}
                    className="fi !h-auto min-h-[80px] resize-none"
                  />
                </Field>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Error */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mt-3 flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm"
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {error}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Navigation Buttons */}
        <div className="mt-5 flex items-center gap-3">
          {step > 0 && (
            <button onClick={prevStep} className="h-11 px-6 rounded-xl border border-gray-200 text-gray-700 font-medium text-sm hover:bg-gray-50 transition-all">
              Back
            </button>
          )}
          <div className="flex-1" />
          {step < 3 ? (
            <button onClick={nextStep} className="h-11 px-8 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 text-white font-semibold text-sm shadow-lg shadow-orange-200 hover:shadow-xl hover:from-orange-600 hover:to-amber-600 transition-all">
              Continue
            </button>
          ) : (
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="h-11 px-8 rounded-xl bg-gradient-to-r from-green-500 to-emerald-500 text-white font-semibold text-sm shadow-lg shadow-green-200 hover:shadow-xl hover:from-green-600 hover:to-emerald-600 disabled:opacity-60 disabled:cursor-not-allowed transition-all flex items-center gap-2"
            >
              {submitting ? <><Loader2 className="w-4 h-4 animate-spin" />Submitting...</> : 'Submit Registration'}
            </button>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="max-w-2xl mx-auto w-full px-4 pb-6">
        <p className="text-xs text-gray-400 text-center">
          By submitting, you agree to ADYAPAN&apos;s terms and conditions.
        </p>
      </div>

      <style jsx>{`
        .fi {
          width: 100%;
          height: 44px;
          padding: 10px 14px;
          border: 1.5px solid #e5e7eb;
          border-radius: 12px;
          font-size: 14px;
          background: #fafbfc;
          transition: all 0.2s ease;
          outline: none;
          color: #1f2937;
        }
        .fi:focus {
          border-color: #f97316;
          box-shadow: 0 0 0 3px rgba(249, 115, 22, 0.08);
          background: #fff;
        }
        .fi::placeholder {
          color: #9ca3af;
        }
        select.fi {
          appearance: none;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%236b7280' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
          background-repeat: no-repeat;
          background-position: right 12px center;
          padding-right: 36px;
        }
        textarea.fi {
          height: auto;
        }
      `}</style>
    </div>
  )
}

function StepHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="mb-1">
      <h2 className="text-lg font-bold text-gray-900">{title}</h2>
      <p className="text-sm text-gray-500">{subtitle}</p>
    </div>
  )
}

function Field({ label, required, hint, children }: { label: string; required?: boolean; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-gray-700">
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {hint && <p className="text-xs text-gray-400 -mt-0.5">{hint}</p>}
      {children}
    </div>
  )
}
