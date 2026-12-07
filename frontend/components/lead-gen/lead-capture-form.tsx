'use client'

import React, { useMemo, useState } from 'react'
import {
  CheckCircle2,
  Loader2,
  AlertCircle,
  GraduationCap,
  BookOpen,
  UserCheck,
  Search,
  Lock,
  Sparkles,
  Check,
  X,
  PhoneCall,
  Languages,
} from 'lucide-react'

export interface LeadCaptureCategory {
  id: string
  label: string
  courses: string[]
}

export interface LeadFormSettings {
  badgeText: string
  title: string
  subtitle: string
  successHeadline: string
  successMessage: string
  footerNote: string
  crMandatory: boolean
  crOptionalForGrad: boolean
  referFriendsMandatory: boolean
  counselorCodeMandatory: boolean
  updatedByName?: string | null
  updatedByRole?: string | null
  updatedAt?: string | null
}

export interface LeadCaptureOptions {
  categories: LeadCaptureCategory[]
  courses: string[]
  yearOptions: string[]
  languageOptions: string[]
  settings?: LeadFormSettings
}

export const DEFAULT_LEAD_FORM_SETTINGS: LeadFormSettings = {
  badgeText: 'Official Adyapan Program Registration',
  title: 'Internship Certification Program — Guaranteed Stipend 2027',
  subtitle: 'Complete all required fields on this single page. Fields marked with * are mandatory.',
  successHeadline: 'Thank You for Registering!',
  successMessage: 'Your Internship Certification Program registration has been recorded in Adyapan CRM.',
  footerNote: 'By submitting this form, you confirm the details provided are accurate for the Adyapan Internship Certification Program 2027.',
  crMandatory: true,
  crOptionalForGrad: false,
  referFriendsMandatory: false,
  counselorCodeMandatory: false,
}

export const DEFAULT_LEAD_CAPTURE_OPTIONS: LeadCaptureOptions = {
  yearOptions: ['1st Year', '2nd Year', '3rd Year', '4th Year', 'Pass out/Graduated'],
  languageOptions: ['HINDI/English', 'MARATHI/ENGLISH', 'TELUGU/ENGLISH', 'TAMIL/ENGLISH', 'KANNADA/ENGLISH', 'Others'],
  categories: [
    {
      id: 'cse',
      label: 'Computer Science & IT',
      courses: [
        '.NET', 'Agentic AI', 'AI', 'AI (Generative & Agentic)', 'AI with ML', 'AI/ML',
        'Android App Development', 'App Development', 'AR/VR', 'AWS', 'Azure', 'Blockchain',
        'Blockchain & Bitcoin', 'Business Analytics', 'CCNA 200-301', 'Cloud Computing',
        'Cybersecurity', 'Data Analytics', 'Data Engineering', 'Data Science', 'Data Structures',
        'Deep Learning', 'Devops', 'Docker', 'DSA & System Design', 'DSA with Python',
        'Ethical Hacking with Linux', 'Full Stack Development', 'Full Stack Web Development',
        'Gen AI & Agentic AI', 'Generative AI & LLM', 'Java', 'Java Full Stack',
        'Java Interviews', 'Machine Learning (ML)', 'Manual Testing', 'Metaverse',
        'ML with Python', 'Mobile App Development', 'Programming in Java',
        'Programming in Python', 'Python', 'Python Full Stack Development', 'Quantum Computing',
        'SAS Programming', 'Selenium Testing', 'ServiceNow', 'Snowflake Zero to Hero',
        'Spring Boot', 'Unix / Linux', 'Web Development', 'Web3',
      ],
    },
    {
      id: 'ece',
      label: 'ECE / EEE & Core Tech',
      courses: ['Drone Engineering', 'Electrical CAD', 'Embedded System', 'Industrial Robotics', 'IOT', 'MATLAB-A', 'Robotics', 'VLSI'],
    },
    {
      id: 'mech',
      label: 'Mechanical & Civil',
      courses: ['AutoCAD', 'Car Designing', 'CATIA', 'Construction Planning', 'HEV - Hybrid Electric Vehicle', 'IC Engine Design', 'Machine Design', 'Product Management', 'Project Management'],
    },
    {
      id: 'chemical',
      label: 'Chemical & Petroleum',
      courses: ['Aspen HYSYS', 'Aspen Plus', 'Aspen Plus 2', 'Chemistry', 'Petroleum Engineering'],
    },
    {
      id: 'management',
      label: 'Management & Finance',
      courses: [
        'ACCA F4 Business', 'Advanced Product Management', 'Digital Marketing',
        'Digital Marketing & Growth Strategy', 'Finance', 'HRM – Human Resource & Management',
        'Investment banking & Finance', 'Microsoft Excel', 'Operation & Supply Chain',
        'Placement Preparation', 'Placement Preparation & Aptitude', 'Power BI',
        'Product & Project Management', 'Salesforce', 'SAP', 'SAP ABAP Basic / Advance',
        'SAP FICO', 'SAP GRC ARM', 'SAP MM', 'SAP Security', 'SAP SuccessFactors',
        'SAP UI5 Fiori', 'Startup & Entrepreneurship', 'Stock Market', 'Supply Chain Management',
      ],
    },
    {
      id: 'pharma',
      label: 'Medical, Pharma & Bio',
      courses: [
        'Bioinformatics', 'Biostatistics', 'Clinical SaaS', 'Clinical SAS',
        'Clinical Trail & Research (Pharma)', 'Genetic Engineering', 'Medical Coding (Pharma)',
        'Medical New', 'Microbiology', 'Molecular Biology', 'Nanotechnology (Pharma/ECE)',
        'Nutrition & Health Management', 'Pediatrics', 'Pharmacovigilance', 'Psychology (Health Science)',
      ],
    },
    {
      id: 'agriculture',
      label: 'Agriculture',
      courses: ['Agriculture'],
    },
    {
      id: 'design',
      label: 'Design & Creative',
      courses: ['Graphic Design', 'UI/UX (Design)'],
    },
    {
      id: 'other',
      label: 'Other',
      courses: ['Other'],
    },
  ],
  courses: [],
}

export interface LeadCaptureFormProps {
  lockedCounselorCode?: string | null
  counselorName?: string | null
  verificationWarning?: string | null
  options?: LeadCaptureOptions | null
}

function normalize10Digits(raw: string) {
  let d = raw.replace(/\D/g, '')
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2)
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1)
  return d
}

export function LeadCaptureForm({
  lockedCounselorCode,
  counselorName,
  verificationWarning,
  options,
}: LeadCaptureFormProps) {
  const catalog = options && options.categories?.length ? options : DEFAULT_LEAD_CAPTURE_OPTIONS
  const settings: LeadFormSettings = {
    ...DEFAULT_LEAD_FORM_SETTINGS,
    ...(options?.settings || {}),
  }
  const lockedCodeUpper = lockedCounselorCode ? lockedCounselorCode.trim().toUpperCase() : ''

  const [studentName, setStudentName] = useState('')
  const [studentEmail, setStudentEmail] = useState('')
  const [personalEmail, setPersonalEmail] = useState('')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [whatsappNumber, setWhatsappNumber] = useState('')
  const [collegeName, setCollegeName] = useState('')
  const [branchDepartment, setBranchDepartment] = useState('')
  const [yearOfStudy, setYearOfStudy] = useState('')
  const [selectedDomains, setSelectedDomains] = useState<string[]>([])
  const [otherDomainText, setOtherDomainText] = useState('')
  const [preferredLanguage, setPreferredLanguage] = useState('')
  const [otherLanguageText, setOtherLanguageText] = useState('')
  const [referralCode, setReferralCode] = useState('')
  const [counselorCodeInput, setCounselorCodeInput] = useState(lockedCodeUpper)
  const [crName, setCrName] = useState('')
  const [crNumber, setCrNumber] = useState('')
  const [referFriends, setReferFriends] = useState('')

  const [activeCategory, setActiveCategory] = useState<string>('all')
  const [domainSearch, setDomainSearch] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [submittedResult, setSubmittedResult] = useState<{
    duplicate?: boolean
    message?: string
    leadId?: string
    domainsCount?: number
  } | null>(null)

  const filteredCategories = useMemo(() => {
    const q = domainSearch.trim().toLowerCase()
    return catalog.categories
      .filter(cat => activeCategory === 'all' || cat.id === activeCategory)
      .map(cat => ({
        ...cat,
        courses: (q ? cat.courses.filter(c => c.toLowerCase().includes(q)) : [...cat.courses]).sort((a, b) =>
          a.localeCompare(b, 'en', { sensitivity: 'base' })
        ),
      }))
      .filter(cat => cat.courses.length > 0)
  }, [catalog.categories, activeCategory, domainSearch])

  function toggleDomain(course: string) {
    setSelectedDomains(prev =>
      prev.includes(course) ? prev.filter(c => c !== course) : [...prev, course]
    )
  }

  function handleSameAsPhone() {
    if (phoneNumber.trim()) {
      setWhatsappNumber(phoneNumber.trim())
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    const emailRx = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (studentName.trim().length < 2) {
      setError('Please enter your full name.')
      return
    }
    if (!emailRx.test(studentEmail.trim())) {
      setError('Please enter a valid College Mail ID.')
      return
    }
    if (!emailRx.test(personalEmail.trim())) {
      setError('Please enter a valid Personal Email ID.')
      return
    }
    const phone10 = normalize10Digits(phoneNumber)
    if (phone10.length !== 10) {
      setError('Please enter a valid 10-digit Phone Number.')
      return
    }
    const wa10 = normalize10Digits(whatsappNumber)
    if (wa10.length !== 10) {
      setError('Please enter a valid 10-digit WhatsApp Number.')
      return
    }
    if (!collegeName.trim()) {
      setError('Please enter your College Name.')
      return
    }
    if (!branchDepartment.trim()) {
      setError('Please enter your Branch / Department.')
      return
    }
    if (!yearOfStudy) {
      setError('Please select your Year of Study.')
      return
    }
    if (selectedDomains.length === 0) {
      setError('Please select at least one Interested Domain.')
      return
    }
    if (selectedDomains.includes('Other') && !otherDomainText.trim()) {
      setError('Please specify your Other Interested Domain.')
      return
    }
    if (!preferredLanguage) {
      setError('Please select your Preferred Language.')
      return
    }
    if (preferredLanguage === 'Others' && !otherLanguageText.trim()) {
      setError('Please specify your Preferred Language.')
      return
    }
    if (!referralCode.trim()) {
      setError('Please enter your Referral Code.')
      return
    }

    const effectiveCounselorCode = (lockedCodeUpper || counselorCodeInput).trim().toUpperCase()
    if (settings.counselorCodeMandatory && !effectiveCounselorCode) {
      setError('Please enter your Counselor Code (Emp ID).')
      return
    }

    const isGraduated = /pass\s*out|graduat/i.test(yearOfStudy)
    const isCrRequired = Boolean(settings.crMandatory) && !(Boolean(settings.crOptionalForGrad) && isGraduated)
    const crClean = crName.trim()
    const crPhone10 = normalize10Digits(crNumber)
    const placeholderCrNames = new Set(['na', 'n/a', 'none', 'nil', 'null', '-', '--'])

    if (isCrRequired) {
      if (crClean.length < 2 || placeholderCrNames.has(crClean.toLowerCase())) {
        setError('Please enter a valid Class Representative (CR) Name.')
        return
      }
      if (crPhone10.length !== 10 || /^(\d)\1{9}$/.test(crPhone10)) {
        setError('Please enter a valid 10-digit Class Representative (CR) Number.')
        return
      }
    } else if (crNumber.trim() && crPhone10.length !== 10) {
      setError('Class Representative (CR) Number must be a valid 10-digit phone number.')
      return
    }

    if (settings.referFriendsMandatory && !referFriends.trim()) {
      setError('Please enter Refer to Friends details.')
      return
    }

    setSubmitting(true)
    try {
      const res = await fetch('/api/public/lead-capture', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName: studentName.trim(),
          studentEmail: studentEmail.trim(),
          collegeEmail: studentEmail.trim(),
          personalEmail: personalEmail.trim(),
          phoneNumber: phone10,
          whatsappNumber: wa10,
          collegeName: collegeName.trim(),
          branchDepartment: branchDepartment.trim(),
          yearOfStudy,
          interestedDomains: selectedDomains,
          otherDomain: selectedDomains.includes('Other') ? otherDomainText.trim() : undefined,
          preferredLanguage,
          otherLanguage: preferredLanguage === 'Others' ? otherLanguageText.trim() : undefined,
          referralCode: referralCode.trim(),
          counselorCode: effectiveCounselorCode || undefined,
          crName: crName.trim() || undefined,
          crNumber: crPhone10 || crNumber.trim() || undefined,
          referFriends: referFriends.trim() || undefined,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Submission failed. Please check your details and try again.')
      }
      setSubmittedResult({
        duplicate: Boolean(data.duplicate),
        message: data.message,
        leadId: data.leadId,
        domainsCount: selectedDomains.length,
      })
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong while submitting.')
    } finally {
      setSubmitting(false)
    }
  }

  function handleResetForNew() {
    setSubmittedResult(null)
    setError('')
    setStudentName('')
    setStudentEmail('')
    setPersonalEmail('')
    setPhoneNumber('')
    setWhatsappNumber('')
    setCollegeName('')
    setBranchDepartment('')
    setYearOfStudy('')
    setSelectedDomains([])
    setOtherDomainText('')
    setPreferredLanguage('')
    setOtherLanguageText('')
    setReferralCode('')
    setCounselorCodeInput(lockedCodeUpper)
    setCrName('')
    setCrNumber('')
    setReferFriends('')
  }

  const inputClass =
    'w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 bg-white text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500/30 focus:border-purple-500 transition-all'
  const labelClass = 'block text-xs font-semibold text-gray-700 mb-1.5'

  if (submittedResult) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-orange-50 py-10 px-4 flex items-center justify-center">
        <div className="w-full max-w-xl bg-white border border-purple-100 rounded-3xl shadow-xl p-8 text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center">
            <CheckCircle2 className="w-9 h-9 text-emerald-600" />
          </div>
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-purple-50 text-purple-700 border border-purple-200">
              <Sparkles className="w-3.5 h-3.5" />
              {submittedResult.duplicate ? 'Enquiry Updated' : 'Registration Confirmed'}
            </span>
            <h1 className="text-2xl font-extrabold text-gray-900">
              {submittedResult.duplicate
                ? 'Welcome Back to Adyapan!'
                : settings.successHeadline}
            </h1>
            <p className="text-sm text-gray-600 leading-relaxed">
              {submittedResult.message || settings.successMessage}
            </p>
          </div>

          <div className="bg-gray-50 rounded-2xl p-4 text-left text-xs text-gray-600 space-y-1.5 border border-gray-100">
            <div className="flex justify-between">
              <span className="font-semibold text-gray-500">Student Name:</span>
              <span className="font-bold text-gray-900">{studentName}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-semibold text-gray-500">Domains Selected:</span>
              <span className="font-bold text-gray-900">{submittedResult.domainsCount} Domain(s)</span>
            </div>
            <div className="flex justify-between">
              <span className="font-semibold text-gray-500">Referral Code:</span>
              <span className="font-mono font-bold text-gray-900">{referralCode}</span>
            </div>
            {(lockedCodeUpper || counselorCodeInput) && (
              <div className="flex justify-between">
                <span className="font-semibold text-gray-500">Counselor Code:</span>
                <span className="font-mono font-bold text-purple-700">
                  {lockedCodeUpper || counselorCodeInput}
                  {counselorName ? ` (${counselorName})` : ''}
                </span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleResetForNew}
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-sm transition-colors"
          >
            Submit Another Response
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50/70 via-white to-orange-50/60 py-6 sm:py-10 px-3 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-5">
        {/* Header Card */}
        <div className="bg-white border border-purple-100 rounded-3xl shadow-sm overflow-hidden">
          <div className="h-2 bg-gradient-to-r from-purple-600 via-indigo-600 to-orange-500" />
          <div className="p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 text-purple-700 border border-purple-200 mb-1.5">
                <Sparkles className="w-3 h-3 text-purple-600" />
                {settings.badgeText}
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900 tracking-tight">
                {settings.title}
              </h1>
              <p className="text-xs text-gray-500 mt-1">
                {settings.subtitle}
              </p>
            </div>

            <div className="flex items-center flex-shrink-0 self-start sm:self-center">
              <img
                src="/newlogo.png"
                alt="Adyapan Logo"
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-contain bg-purple-50/70 p-2 border border-purple-100 shadow-sm flex-shrink-0"
              />
            </div>
          </div>
        </div>

        {verificationWarning && (
          <div className="flex items-center gap-2.5 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
            <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <span>{verificationWarning}</span>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2.5 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
            <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Section 1: Student Identity & Contact */}
          <div className="bg-white border border-gray-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 pb-2 border-b border-gray-100">
              <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                <PhoneCall className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-gray-900">Student Contact Details</h2>
                <p className="text-[11px] text-gray-500">Enter accurate contact numbers and email IDs for program updates</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className={labelClass}>
                  STUDENT NAME <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={studentName}
                  onChange={e => setStudentName(e.target.value)}
                  placeholder="Enter your full name"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>
                  COLLEGE MAIL ID <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={studentEmail}
                  onChange={e => setStudentEmail(e.target.value)}
                  placeholder="college.id@university.edu"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>
                  PERSONAL EMAIL ID <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={personalEmail}
                  onChange={e => setPersonalEmail(e.target.value)}
                  placeholder="name@gmail.com"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>
                  PHONE NUMBER <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={phoneNumber}
                  onChange={e => setPhoneNumber(e.target.value)}
                  placeholder="10-digit mobile number"
                  className={inputClass}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-gray-700">
                    WHATSAPP NUMBER <span className="text-red-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleSameAsPhone}
                    className="text-[11px] font-semibold text-purple-600 hover:text-purple-700 hover:underline"
                  >
                    Same as phone
                  </button>
                </div>
                <input
                  type="tel"
                  required
                  value={whatsappNumber}
                  onChange={e => setWhatsappNumber(e.target.value)}
                  placeholder="10-digit WhatsApp number"
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          {/* Section 2: College & Academic Details */}
          <div className="bg-white border border-gray-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 pb-2 border-b border-gray-100">
              <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <GraduationCap className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-gray-900">Academic Background</h2>
                <p className="text-[11px] text-gray-500">Your college, stream, and current academic year</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>
                  COLLEGE NAME <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={collegeName}
                  onChange={e => setCollegeName(e.target.value)}
                  placeholder="Enter your college / university name"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>
                  BRANCH / DEPARTMENT <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={branchDepartment}
                  onChange={e => setBranchDepartment(e.target.value)}
                  placeholder="e.g. CSE, ECE, Mechanical, B.Pharm, BBA"
                  className={inputClass}
                />
              </div>

              <div className="sm:col-span-2">
                <label className={labelClass}>
                  YEAR OF STUDY <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {catalog.yearOptions.map(yr => {
                    const active = yearOfStudy === yr
                    return (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => setYearOfStudy(yr)}
                        className={`px-3 py-2.5 rounded-xl text-xs font-semibold border text-center transition-all ${active
                          ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                          : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-purple-300'
                          }`}
                      >
                        {yr}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Interested Domains & Preferred Language */}
          <div className="bg-white border border-gray-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-gray-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-gray-900">
                    Interested Domains <span className="text-red-500">*</span>
                  </h2>
                  <p className="text-[11px] text-gray-500">
                    Select one or more training & internship domains
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center self-start sm:self-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                {selectedDomains.length} Selected
              </span>
            </div>

            {selectedDomains.length > 0 && (
              <div className="flex flex-wrap gap-1.5 p-3 rounded-2xl bg-purple-50/70 border border-purple-100">
                {selectedDomains.map(dom => (
                  <span
                    key={dom}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white text-purple-800 border border-purple-200 shadow-xs"
                  >
                    {dom}
                    <button
                      type="button"
                      onClick={() => toggleDomain(dom)}
                      className="text-purple-400 hover:text-red-500"
                      aria-label={`Remove ${dom}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Search + Category Tabs */}
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={domainSearch}
                  onChange={e => setDomainSearch(e.target.value)}
                  placeholder="Search courses (e.g. Bioinformatics, Pharmacovigilance, Data Science, Python, VLSI...)"
                  className="w-full pl-10 pr-4 py-2 text-xs rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/30"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveCategory('all')}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-all ${activeCategory === 'all'
                    ? 'bg-gray-900 text-white border-gray-900'
                    : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                    }`}
                >
                  All Streams
                </button>
                {catalog.categories.map(cat => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-all ${activeCategory === cat.id
                      ? 'bg-purple-600 text-white border-purple-600'
                      : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-purple-50 hover:text-purple-700'
                      }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Domain Checkboxes by Category */}
            <div className="max-h-72 overflow-y-auto pr-1 space-y-4">
              {filteredCategories.length === 0 ? (
                <p className="text-xs text-gray-500 text-center py-6">
                  No domains match &ldquo;{domainSearch}&rdquo;.
                </p>
              ) : (
                filteredCategories.map(cat => (
                  <div key={cat.id} className="space-y-2">
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                      {cat.label}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                      {cat.courses.map(course => {
                        const checked = selectedDomains.includes(course)
                        return (
                          <button
                            key={course}
                            type="button"
                            onClick={() => toggleDomain(course)}
                            className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-left text-xs font-medium transition-all ${checked
                              ? 'bg-purple-50 border-purple-500 text-purple-900 shadow-xs'
                              : 'bg-white border-gray-200 text-gray-700 hover:border-purple-300 hover:bg-gray-50'
                              }`}
                          >
                            <span
                              className={`w-4 h-4 rounded flex items-center justify-center flex-shrink-0 border ${checked
                                ? 'bg-purple-600 border-purple-600 text-white'
                                : 'border-gray-300 bg-white'
                                }`}
                            >
                              {checked && <Check className="w-3 h-3" />}
                            </span>
                            <span className="truncate">{course}</span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            {selectedDomains.includes('Other') && (
              <div>
                <label className={labelClass}>
                  SPECIFY OTHER DOMAIN <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={otherDomainText}
                  onChange={e => setOtherDomainText(e.target.value)}
                  placeholder="Enter your custom domain or course interest"
                  className={inputClass}
                />
              </div>
            )}

            {/* Preferred Language */}
            <div className="pt-2 border-t border-gray-100 space-y-3">
              <div>
                <label className={labelClass}>
                  <span className="inline-flex items-center gap-1.5">
                    <Languages className="w-3.5 h-3.5 text-purple-600" />
                    Preferred Language <span className="text-red-500">*</span>
                  </span>
                </label>
                <select
                  required
                  value={preferredLanguage}
                  onChange={e => setPreferredLanguage(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Select preferred training language</option>
                  {catalog.languageOptions.map(lang => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>

              {preferredLanguage === 'Others' && (
                <div>
                  <label className={labelClass}>
                    SPECIFY PREFERRED LANGUAGE <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={otherLanguageText}
                    onChange={e => setOtherLanguageText(e.target.value)}
                    placeholder="e.g. Bengali / English, Odia / English"
                    className={inputClass}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Section 4: Referral Code, Counselor Code & CR Info */}
          <div className="bg-white border border-gray-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 pb-2 border-b border-gray-100">
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <UserCheck className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-gray-900">Referral & Counselor Details</h2>
                <p className="text-[11px] text-gray-500">
                  Referral Code and Counselor Code (Employee ID) are separate fields
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>
                  REFERRAL CODE <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={referralCode}
                  onChange={e => setReferralCode(e.target.value)}
                  placeholder="Enter your referral code"
                  className={inputClass}
                />
                <p className="text-[10px] text-gray-400 mt-1">
                  Enter the student/scholarship referral code shared with you.
                </p>
              </div>

              <div>
                <label className={labelClass}>
                  COUNSELOR CODE (EMP ID){' '}
                  {settings.counselorCodeMandatory && !lockedCodeUpper ? (
                    <span className="text-red-500">*</span>
                  ) : null}
                  {lockedCodeUpper && (
                    <span className="ml-1.5 inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600">
                      <Lock className="w-3 h-3" /> Auto-filled
                    </span>
                  )}
                </label>
                <input
                  type="text"
                  required={Boolean(settings.counselorCodeMandatory) && !lockedCodeUpper}
                  value={lockedCodeUpper || counselorCodeInput}
                  onChange={e => !lockedCodeUpper && setCounselorCodeInput(e.target.value.toUpperCase())}
                  readOnly={Boolean(lockedCodeUpper)}
                  placeholder={settings.counselorCodeMandatory ? 'e.g. ADP1499' : 'e.g. ADP1499 (Optional)'}
                  className={`${inputClass} font-mono ${lockedCodeUpper ? 'bg-gray-100 text-gray-700 cursor-not-allowed border-emerald-200' : ''
                    }`}
                />
                <p className="text-[10px] text-gray-400 mt-1">
                  {counselorName
                    ? `Credited to counselor: ${counselorName} (${lockedCodeUpper})`
                    : 'Employee ID of the Adyapan counselor guiding you.'}
                </p>
              </div>

              {(() => {
                const isGraduated = /pass\s*out|graduat/i.test(yearOfStudy)
                const crRequired = Boolean(settings.crMandatory) && !(Boolean(settings.crOptionalForGrad) && isGraduated)
                return (
                  <>
                    <div>
                      <label className={labelClass}>
                        CLASS REPRESENTATIVE [CR] NAME{' '}
                        {crRequired ? <span className="text-red-500">*</span> : '(Optional)'}
                      </label>
                      <input
                        type="text"
                        required={crRequired}
                        value={crName}
                        onChange={e => setCrName(e.target.value)}
                        placeholder={crRequired ? 'Enter your college CR full name' : 'CR Full Name (if applicable)'}
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className={labelClass}>
                        CLASS REPRESENTATIVE [CR] NUMBER{' '}
                        {crRequired ? <span className="text-red-500">*</span> : '(Optional)'}
                      </label>
                      <input
                        type="tel"
                        required={crRequired}
                        value={crNumber}
                        onChange={e => setCrNumber(e.target.value)}
                        placeholder={crRequired ? '10-digit CR mobile number' : 'CR 10-digit mobile (if applicable)'}
                        className={inputClass}
                      />
                    </div>
                  </>
                )
              })()}

              <div className="sm:col-span-2">
                <label className={labelClass}>
                  REFER TO FRIENDS{' '}
                  {settings.referFriendsMandatory ? <span className="text-red-500">*</span> : '(Optional)'}
                </label>
                <textarea
                  required={Boolean(settings.referFriendsMandatory)}
                  value={referFriends}
                  onChange={e => setReferFriends(e.target.value)}
                  rows={2}
                  placeholder="Share friends' names & phone numbers (e.g. Rahul - 9876543210, Priya - 9876543211)"
                  className={`${inputClass} resize-none`}
                />
              </div>
            </div>
          </div>

          {/* Submit Bar */}
          <div className="bg-white border border-gray-200 rounded-3xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-xs text-gray-500">
              {settings.footerNote}
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white text-sm font-bold shadow-lg shadow-purple-500/20 disabled:opacity-60 transition-all flex-shrink-0"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Submitting...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Submit Registration
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
