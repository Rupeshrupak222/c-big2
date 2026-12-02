'use client'

import React, { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import {
  Shield, Users, UserCheck, Briefcase, Monitor,
  Eye, EyeOff, ArrowLeft, Lock, AlertTriangle,
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { signInWithPassword, forceSignIn, authFetch } from '@/lib/auth'
import { isLeadGenAccount } from '@/lib/lead-gen'
import { getProfile } from '@/lib/profile-store'
import { cn } from '@/lib/utils'
import { FieldError } from '@/components/ui/form-field'
import { toast } from '@/components/ui/toast'
import { sanitizeErrorMessage, toApiError, extractFieldErrors } from '@/lib/api-error'
import { focusFirstInvalidField, hasFieldErrors, validateEmail, validatePassword, validateRequired } from '@/lib/validation'

type Mode = null | 'admin' | 'teamlead' | 'teammember' | 'hr' | 'tech'
type TeamleadSubRole = 'teamlead' | 'manager'

const MODE_LABELS: Record<string, string> = {
  admin:      'Admin',
  teamlead:   'Team Leader',
  teammember: 'Employee',
  hr:         'HR',
  tech:       'Tech Team',
}

const ROLE_CARDS = [
  { key: 'admin'      as const, label: 'Admin',       icon: Shield    },
  { key: 'teamlead'   as const, label: 'Team Leader', icon: Users     },
  { key: 'teammember' as const, label: 'Employee',    icon: UserCheck },
  { key: 'hr'         as const, label: 'HR',          icon: Briefcase },
  { key: 'tech'       as const, label: 'Tech Team',   icon: Monitor   },
]

export default function LoginPage() {
  const router = useRouter()
  const [mode, setMode]         = useState<Mode>(null)
  const [subRole, setSubRole]   = useState<'admin' | 'operational_head'>('admin')
  const [tlSubRole, setTlSubRole] = useState<TeamleadSubRole>('teamlead')
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw]     = useState(false)
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState('')
  const [idleLogout, setIdleLogout] = useState(false)
  const [hasInteracted, setHasInteracted] = useState(false) // true after user picks a role
  const [showSessionDialog, setShowSessionDialog] = useState(false)
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false)
  const [tempCurrentPassword, setTempCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [changePassError, setChangePassError] = useState('')
  const [changePassLoading, setChangePassLoading] = useState(false)
  const [loginErrors, setLoginErrors] = useState<Record<string, string>>({})
  const [changePassErrors, setChangePassErrors] = useState<Record<string, string>>({})
  const loginFormRef = useRef<HTMLFormElement | null>(null)
  const changePassFormRef = useRef<HTMLFormElement | null>(null)
  const [activeLoggedInRole, setActiveLoggedInRole] = useState('')
  const [activeLoggedInUser, setActiveLoggedInUser] = useState<any>(null)
  const [showNewPw, setShowNewPw] = useState(false)
  const [showConfirmPw, setShowConfirmPw] = useState(false)
  const [forceLoading, setForceLoading] = useState(false)

  // Show notices for redirected logouts — do NOT clear session here
  // (clearing localStorage triggers cross-tab listener and kicks other logged-in tabs)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      if (params.get('reason') === 'idle') setIdleLogout(true)
      if (params.get('reason') === 'other_device') setError('You were signed out because another device logged into your account.')
    }
  }, [])

  function selectMode(m: Mode) {
    setMode(m)
    setSubRole('admin')
    setTlSubRole('teamlead')
    setEmail('')
    setPassword('')
    setError('')
    setLoginErrors({})
    setShowPw(false)
    setHasInteracted(true)
  }

  function goBack() {
    setMode(null)
    setEmail('')
    setPassword('')
    setError('')
    setLoginErrors({})
    setLoading(false)
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    if (!mode) return
    setError('')

    const trimEmail = email.trim().toLowerCase()
    const trimPass  = password.trim()

    const errors: Record<string, string> = {}
    const emailErr = validateEmail(trimEmail, { required: true })
    if (emailErr) errors.email = emailErr
    const passErr = validateRequired(trimPass, 'Password')
    if (passErr) errors.password = passErr

    setLoginErrors(errors)
    if (hasFieldErrors(errors)) {
      const firstMsg = Object.values(errors)[0] || 'Please fill in valid credentials.'
      setError(firstMsg)
      toast.warning(firstMsg)
      focusFirstInvalidField(errors, loginFormRef.current)
      return
    }

    const activeRole = mode === 'admin' ? subRole : mode === 'teamlead' ? tlSubRole : mode

    setLoading(true)
    try {
      const authResult = await signInWithPassword(trimEmail, trimPass, activeRole)
      if (authResult?.mustChangePassword) {
        setTempCurrentPassword(trimPass)
        setActiveLoggedInRole(activeRole)
        setActiveLoggedInUser(authResult?.user || null)
        setShowChangePasswordModal(true)
        toast.info('Please set a new personal password to continue.')
        return
      }
      toast.success('Signed in successfully.')
      redirectAfterLogin(activeRole, trimEmail, authResult?.user)
    } catch (err: any) {
      if (err?.code === 'ACTIVE_SESSION_EXISTS') {
        setShowSessionDialog(true)
        toast.warning('An active session was detected on another device.')
      } else {
        const msg = sanitizeErrorMessage(err, 'Invalid email or password.')
        setError(msg)
        toast.error(msg)
      }
    } finally {
      setLoading(false)
    }
  }

  function redirectAfterLogin(activeRole: string, userEmail = '', userProfile: any = null) {
    const normEmail = (userEmail || email).trim().toLowerCase()
    let isLeadGen = activeRole === 'lead_gen_team_leader' || activeRole === 'lead_gen'

    if (activeRole === 'teammember' || activeRole === 'teamlead') {
      try {
        const p = userProfile || getProfile()
        isLeadGen = isLeadGenAccount({
          role: userProfile?.role || activeRole,
          email: p?.email || normEmail,
          employeeId: p?.employeeId,
          designation: p?.designation,
          department: p?.department,
          company: p?.company || p?.teamName,
          teamName: p?.teamName || p?.company,
          isLeadGen: p?.isLeadGen,
        })
      } catch {
        isLeadGen = isLeadGenAccount({ role: activeRole, email: normEmail })
      }
    }

    if (isLeadGen) {
      router.replace('/lead-gen/dashboard')
    }
    else if (activeRole === 'manager')            router.replace('/manager/dashboard')
    else if (activeRole === 'teamlead')      router.replace('/team-leads')
    else if (activeRole === 'teammember')    router.replace('/employee-dashboard')
    else if (activeRole === 'hr')            router.replace('/hr/dashboard')
    else if (activeRole === 'tech')          router.replace('/tech-team')
    else if (activeRole === 'operational_head') router.replace('/operations/dashboard')
    else                                     router.replace('/admin/dashboard')
  }

  async function handleForceLogin() {
    const trimEmail = email.trim().toLowerCase()
    const trimPass  = password.trim()
    const activeRole = mode === 'admin' ? subRole : mode === 'teamlead' ? tlSubRole : mode!

    setForceLoading(true)
    setError('')
    try {
      const authResult = await forceSignIn(trimEmail, trimPass, activeRole)
      setShowSessionDialog(false)
      if (authResult?.mustChangePassword) {
        setTempCurrentPassword(trimPass)
        setActiveLoggedInRole(activeRole)
        setActiveLoggedInUser(authResult?.user || null)
        setShowChangePasswordModal(true)
        toast.info('Please set a new personal password to continue.')
        return
      }
      toast.success('Signed in successfully.')
      redirectAfterLogin(activeRole, trimEmail, authResult?.user)
    } catch (err) {
      setShowSessionDialog(false)
      const msg = sanitizeErrorMessage(err, 'Failed to sign in.')
      setError(msg)
      toast.error(msg)
    } finally {
      setForceLoading(false)
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault()
    setChangePassError('')

    const nextErrors: Record<string, string> = {}
    const pwErr = validatePassword(newPassword, { required: true, minLength: 8, requireComplexity: true })
    if (pwErr) nextErrors.newPassword = pwErr
    if (!confirmPassword) {
      nextErrors.confirmPassword = 'Please confirm your new password.'
    } else if (newPassword !== confirmPassword) {
      nextErrors.confirmPassword = 'Passwords do not match.'
    }
    setChangePassErrors(nextErrors)
    if (hasFieldErrors(nextErrors)) {
      const firstMsg = Object.values(nextErrors)[0] || 'Please fix the highlighted password fields.'
      setChangePassError(firstMsg)
      toast.warning(firstMsg)
      focusFirstInvalidField(nextErrors, changePassFormRef.current)
      return
    }

    setChangePassLoading(true)
    try {
      const res = await authFetch('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: tempCurrentPassword,
          newPassword,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) {
        throw toApiError(data, res.status, 'Failed to update password.')
      }
      if (data.token) {
        const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:'
        localStorage.setItem('crm_access_token', data.token)
        document.cookie = `crm_access_token=${data.token}; path=/; max-age=86400; SameSite=Strict${isHttps ? '; Secure' : ''}`
      }
      setShowChangePasswordModal(false)
      setChangePassErrors({})
      toast.success('Password updated successfully.')
      redirectAfterLogin(activeLoggedInRole, email, activeLoggedInUser)
    } catch (err: any) {
      const apiFields = extractFieldErrors(err)
      if (Object.keys(apiFields).length > 0) {
        setChangePassErrors(apiFields)
        focusFirstInvalidField(apiFields, changePassFormRef.current)
      }
      const msg = sanitizeErrorMessage(err, 'Failed to update password.')
      setChangePassError(msg)
      toast.error(msg)
    } finally {
      setChangePassLoading(false)
    }
  }

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden flex flex-col md:flex-row" data-theme="light">
      <Image src="/login_background.png" alt="" fill className="object-cover object-center" priority />
      <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/10 to-white/30 md:bg-gradient-to-r md:from-black/15 md:via-black/5 md:to-white/40" />

      {/* TOP / LEFT — Branding — rendered by SplashScreen, kept here only for layout spacing */}
      <div className="relative z-10 w-full md:w-[40%] flex-shrink-0 flex flex-col items-center justify-center text-center px-6 py-2 md:py-0 md:px-10" style={{ flex: '0 0 auto' }}>
        {/* Logo placeholder — keeps layout but invisible, splash logo sits on top */}
        <div className="hidden md:block" style={{ width: 200, height: 200, visibility: 'hidden' }} />
        <div className="block md:hidden" style={{ width: 100, height: 160, visibility: 'hidden' }} />
      </div>

      {/* BOTTOM / RIGHT — Login panel — takes remaining height on mobile */}
      <div className="relative z-10 flex-1 flex items-center justify-center px-4 pb-3 md:pb-0 sm:px-8 md:pl-8 lg:pl-16 overflow-hidden">
        <AnimatePresence mode="wait">

          {/* STEP 1 — Select role */}
          {mode === null && (
            <div className="w-full max-w-[520px]">
              <motion.div
                className="bg-white/75 backdrop-blur-2xl rounded-3xl p-4 sm:p-8 shadow-[0_8px_48px_rgba(249,115,22,0.12)] border border-white/40 ring-1 ring-orange-100/20"
                initial={{ opacity: 0, y: 30, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: hasInteracted ? 0.2 : 0.3, delay: hasInteracted ? 0 : 2.05, ease: [0.25, 0.46, 0.45, 0.94] }}
              >

                {/* Title — first element in */}
                <motion.div
                  initial={{ opacity: 0, y: -16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: hasInteracted ? 0.15 : 0.25, delay: hasInteracted ? 0 : 2.15 }}
                  className="text-center mb-4 sm:mb-8"
                >
                  <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Welcome Back</h2>
                  <p className="text-gray-500 text-sm mt-1">Choose your portal to sign in</p>
                </motion.div>

                {idleLogout && (
                  <div className="mb-5 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-center">
                    <p className="text-xs font-semibold text-amber-700">⏱ You were signed out after 15 minutes of inactivity.</p>
                  </div>
                )}

                {/* Hub Layout */}
                <motion.div
                  initial={{ opacity: 0, scale: 0.88 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: hasInteracted ? 0.2 : 0.3, delay: hasInteracted ? 0 : 2.2, ease: [0.34, 1.2, 0.64, 1] }}
                  className="relative w-full aspect-square max-w-[220px] sm:max-w-[380px] mx-auto"
                >
                  {/* Outer ring */}
                  <div className="absolute inset-4 rounded-full border-2 border-dashed border-orange-200 animate-[spin_60s_linear_infinite]" />
                  <div className="absolute inset-10 rounded-full border border-orange-100" />

                  {/* Radar sweep — SVG rotating beam */}
                  <svg className="absolute inset-0 w-full h-full pointer-events-none z-[1]" viewBox="0 0 200 200">
                    <defs>
                      <linearGradient id="radarBeam" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#f97316" stopOpacity="0.8" />
                        <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <g>
                      <animateTransform attributeName="transform" type="rotate" from="0 100 100" to="360 100 100" dur="4s" repeatCount="indefinite" />
                      {/* Beam line */}
                      <line x1="100" y1="100" x2="190" y2="100" stroke="url(#radarBeam)" strokeWidth="2" />
                      {/* Trailing cone */}
                      <path d="M100,100 L190,100 A90,90 0 0,0 163.6,36.4 Z" fill="rgba(249,115,22,0.08)" />
                    </g>
                  </svg>

                  {/* Glow pulses */}
                  <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 rounded-full bg-orange-500/10 animate-ping" style={{animationDuration:'3s'}} />

                  {/* CENTER — Tech Team (big) */}
                  <motion.div
                    className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: hasInteracted ? 0.15 : 0.3, delay: hasInteracted ? 0 : 2.25 }}
                  >
                    <button type="button" onClick={() => selectMode('tech')} className="group focus:outline-none">
                      <motion.div
                        whileHover={{ scale: 1.12 }} whileTap={{ scale: 0.95 }}
                        initial={{ scale: 0.4 }} animate={{ scale: 1 }}
                        transition={{ duration: hasInteracted ? 0.15 : 0.3, delay: hasInteracted ? 0 : 2.25, ease: [0.34, 1.3, 0.64, 1] }}
                        className="w-[88px] h-[88px] rounded-full bg-gradient-to-br from-orange-500 via-orange-600 to-red-500 flex items-center justify-center shadow-2xl shadow-orange-500/40 ring-[3px] ring-white ring-offset-2 ring-offset-orange-100">
                        <Monitor className="w-9 h-9 text-white drop-shadow-md" strokeWidth={1.5} />
                      </motion.div>
                      <p className="text-center font-bold text-[13px] text-orange-600 mt-2.5 tracking-tight">Tech Team</p>
                    </button>
                  </motion.div>

                  {/* Orbiting roles — each pops in with stagger */}
                  {[
                    { key: 'admin' as const,      label: 'Admin',       icon: Shield,    angle: -45,  i: 0 },
                    { key: 'teamlead' as const,   label: 'Team Leader', icon: Users,     angle: 45,   i: 1 },
                    { key: 'hr' as const,         label: 'HR',          icon: Briefcase, angle: 135,  i: 2 },
                    { key: 'teammember' as const, label: 'Employee',    icon: UserCheck, angle: 225,  i: 3 },
                  ].map(({ key, label, icon: Icon, angle, i }) => {
                    const rad = (angle * Math.PI) / 180
                    const radius = 42
                    const x = 50 + radius * Math.cos(rad)
                    const y = 50 + radius * Math.sin(rad)
                    return (
                      <motion.div
                        key={key}
                        className="absolute z-10 -translate-x-1/2 -translate-y-1/2"
                        style={{ left: `${x}%`, top: `${y}%` }}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: hasInteracted ? 0.15 : 0.25, delay: hasInteracted ? 0 : 2.3 + i * 0.05 }}
                      >
                        <button type="button" onClick={() => selectMode(key)}
                          className="group focus:outline-none">
                          <motion.div
                            whileHover={{ scale: 1.15, y: -4 }} whileTap={{ scale: 0.92 }}
                            initial={{ scale: 0.3 }} animate={{ scale: 1 }}
                            transition={{ duration: hasInteracted ? 0.15 : 0.3, delay: hasInteracted ? 0 : 2.3 + i * 0.05, ease: [0.34, 1.3, 0.64, 1] }}
                            className="w-[62px] h-[62px] rounded-full bg-white border-2 border-gray-100 group-hover:border-orange-400 flex items-center justify-center shadow-xl group-hover:shadow-orange-500/25 transition-colors duration-200">
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center shadow-md shadow-orange-500/20 group-hover:shadow-lg">
                              <Icon className="w-5 h-5 text-white" strokeWidth={1.8} />
                            </div>
                          </motion.div>
                          <p className="text-center font-semibold text-[11px] text-gray-600 group-hover:text-orange-600 mt-1.5 transition-colors whitespace-nowrap">{label}</p>
                        </button>
                      </motion.div>
                    )
                  })}

                  {/* SVG connector lines from center to each node */}
                  <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
                    <defs>
                      <linearGradient id="lineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#f97316" stopOpacity="0.6" />
                        <stop offset="100%" stopColor="#f97316" stopOpacity="0.1" />
                      </linearGradient>
                    </defs>
                    {[
                      { angle: -45 }, { angle: 45 }, { angle: 135 }, { angle: 225 },
                    ].map(({ angle }, i) => {
                      const rad = (angle * Math.PI) / 180
                      const r = 42
                      const ex = 50 + r * Math.cos(rad)
                      const ey = 50 + r * Math.sin(rad)
                      return <line key={i} x1="50" y1="50" x2={ex} y2={ey} stroke="url(#lineGrad)" strokeWidth="0.5" strokeDasharray="2 2" />
                    })}
                  </svg>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: hasInteracted ? 0.15 : 0.25, delay: hasInteracted ? 0 : 2.5 }}
                  className="flex items-center justify-center gap-2 mt-6"
                >
                  <Lock className="w-3 h-3 text-red-400" />
                  <p className="text-red-500 text-xs italic font-semibold">Do not share your login credentials.</p>
                </motion.div>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: hasInteracted ? 0.15 : 0.25, delay: hasInteracted ? 0 : 2.55 }}
                  className="flex items-center justify-center gap-3 mt-3"
                >
                  <a href="/privacy" className="text-[10px] text-gray-400 hover:text-orange-500 transition-colors">Privacy</a>
                  <span className="text-gray-300 text-[10px]">·</span>
                  <a href="/terms" className="text-[10px] text-gray-400 hover:text-orange-500 transition-colors">Terms</a>
                  <span className="text-gray-300 text-[10px]">·</span>
                  <a href="/contact" className="text-[10px] text-gray-400 hover:text-orange-500 transition-colors">Contact Support</a>
                </motion.div>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: hasInteracted ? 0.15 : 0.25, delay: hasInteracted ? 0 : 2.7 }}
                  className="text-center mt-3"
                >
                  <p className="text-[10px] text-gray-400">© 2026 SR&apos;s Adyapan Edutech Pvt. Ltd. All rights reserved.</p>
                </motion.div>
              </motion.div>
            </div>
          )}

          {/* STEP 2 — Login form */}
          {mode !== null && (
            <motion.div key="form" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.3 }} className="w-full max-w-md">
              <div className="bg-white/75 backdrop-blur-2xl rounded-3xl p-5 sm:p-8 shadow-[0_8px_48px_rgba(249,115,22,0.12)] border border-white/40 ring-1 ring-orange-100/20">
                <button type="button" onClick={goBack} className="flex items-center gap-1.5 text-gray-400 hover:text-orange-500 text-sm font-medium mb-6 transition-colors group">
                  <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                  Back
                </button>

                {/* Role header */}
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-100 to-orange-50 border-2 border-orange-200 flex items-center justify-center">
                    {mode === 'admin'            && <Shield    className="w-5 h-5 text-orange-500" />}
                    {mode === 'teamlead'         && <Users     className="w-5 h-5 text-orange-500" />}
                    {mode === 'teammember'       && <UserCheck className="w-5 h-5 text-orange-500" />}
                    {mode === 'hr'               && <Briefcase className="w-5 h-5 text-orange-500" />}
                    {mode === 'tech'             && <Monitor   className="w-5 h-5 text-orange-500" />}
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">{mode === 'admin' ? (subRole === 'operational_head' ? 'Operational Head' : 'Admin') : mode === 'teamlead' ? (tlSubRole === 'manager' ? 'Manager' : 'Team Leader') : MODE_LABELS[mode]} Login</h2>
                    <p className="text-gray-400 text-xs">Enter your credentials</p>
                  </div>
                </div>

                {mode === 'admin' && (
                  <div className="flex bg-gray-100 dark:bg-gray-800 rounded-xl p-1 mb-6 gap-1 border border-gray-200/50">
                    <button
                      type="button"
                      onClick={() => setSubRole('admin')}
                      className={cn(
                        "flex-1 py-2 text-xs font-bold rounded-lg transition-all",
                        subRole === 'admin'
                          ? "bg-white dark:bg-gray-700 text-orange-600 dark:text-orange-400 shadow-sm"
                          : "text-gray-500 hover:text-gray-900 dark:hover:text-white"
                      )}
                    >
                      Admin
                    </button>
                    <button
                      type="button"
                      onClick={() => setSubRole('operational_head')}
                      className={cn(
                        "flex-1 py-2 text-xs font-bold rounded-lg transition-all",
                        subRole === 'operational_head'
                          ? "bg-white dark:bg-gray-700 text-orange-600 dark:text-orange-400 shadow-sm"
                          : "text-gray-500 hover:text-gray-900 dark:hover:text-white"
                      )}
                    >
                      Operational Head
                    </button>
                  </div>
                )}

                {mode === 'teamlead' && (
                  <div className="flex bg-gray-100 dark:bg-gray-800 rounded-xl p-1 mb-6 gap-1 border border-gray-200/50">
                    <button
                      type="button"
                      onClick={() => setTlSubRole('teamlead')}
                      className={cn(
                        "flex-1 py-2 text-xs font-bold rounded-lg transition-all",
                        tlSubRole === 'teamlead'
                          ? "bg-white dark:bg-gray-700 text-orange-600 dark:text-orange-400 shadow-sm"
                          : "text-gray-500 hover:text-gray-900 dark:hover:text-white"
                      )}
                    >
                      Team Leader
                    </button>
                    <button
                      type="button"
                      onClick={() => setTlSubRole('manager')}
                      className={cn(
                        "flex-1 py-2 text-xs font-bold rounded-lg transition-all",
                        tlSubRole === 'manager'
                          ? "bg-white dark:bg-gray-700 text-orange-600 dark:text-orange-400 shadow-sm"
                          : "text-gray-500 hover:text-gray-900 dark:hover:text-white"
                      )}
                    >
                      Manager
                    </button>
                  </div>
                )}

                <form ref={loginFormRef} onSubmit={handleLogin} noValidate className="space-y-4">

                  {/* Email */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">Email <span className="text-red-500">*</span></label>
                    <input
                      data-field="email"
                      aria-invalid={Boolean(loginErrors.email)}
                      type="email"
                      value={email}
                      onChange={e => {
                        setEmail(e.target.value)
                        if (loginErrors.email) setLoginErrors(prev => { const next = { ...prev }; delete next.email; return next })
                      }}
                      placeholder="Enter your email"
                      autoComplete="email"
                      className={`w-full bg-gray-50 border rounded-xl px-4 py-3 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:bg-white transition-all placeholder:text-gray-400 ${
                        loginErrors.email
                          ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                          : 'border-gray-200 focus:ring-orange-400 focus:border-transparent'
                      }`}
                    />
                    <FieldError message={loginErrors.email} />
                  </div>

                  {/* Password */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">Password <span className="text-red-500">*</span></label>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-300" />
                      <input
                        data-field="password"
                        aria-invalid={Boolean(loginErrors.password)}
                        type={showPw ? 'text' : 'password'}
                        value={password}
                        onChange={e => {
                          setPassword(e.target.value)
                          if (loginErrors.password) setLoginErrors(prev => { const next = { ...prev }; delete next.password; return next })
                        }}
                        placeholder="Enter your password"
                        autoComplete="current-password"
                        className={`w-full bg-gray-50 border rounded-xl pl-10 pr-11 py-3 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:bg-white transition-all placeholder:text-gray-400 ${
                          loginErrors.password
                            ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                            : 'border-gray-200 focus:ring-orange-400 focus:border-transparent'
                        }`}
                      />
                      <button type="button" tabIndex={-1} onClick={() => setShowPw(v => !v)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-300 hover:text-gray-500 transition-colors">
                        {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <FieldError message={loginErrors.password} />
                  </div>

                  {/* Error */}
                  <AnimatePresence>
                    {error && (
                      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="bg-red-50 border border-red-200 text-red-600 text-xs rounded-xl px-4 py-3 flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-red-500 flex-shrink-0" />
                        {error}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Submit */}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-3 rounded-xl text-sm transition-all shadow-lg shadow-orange-500/25 hover:shadow-orange-500/40 flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />Signing in…</>
                    ) : (
                      `Sign in as ${mode === 'admin' ? (subRole === 'operational_head' ? 'Operational Head' : 'Admin') : mode === 'teamlead' ? (tlSubRole === 'manager' ? 'Manager' : 'Team Leader') : MODE_LABELS[mode]}`
                    )}
                  </button>
                </form>

                <div className="flex items-center justify-center gap-2 mt-5">
                  <Lock className="w-3 h-3 text-red-400" />
                  <p className="text-red-500 text-xs italic font-semibold">Do not share your login credentials.</p>
                </div>
                <div className="flex items-center justify-center gap-3 mt-3">
                  <a href="/privacy" className="text-[10px] text-gray-400 hover:text-orange-500 transition-colors">Privacy</a>
                  <span className="text-gray-300 text-[10px]">·</span>
                  <a href="/terms" className="text-[10px] text-gray-400 hover:text-orange-500 transition-colors">Terms</a>
                  <span className="text-gray-300 text-[10px]">·</span>
                  <a href="/contact" className="text-[10px] text-gray-400 hover:text-orange-500 transition-colors">Contact Support</a>
                </div>
                <p className="text-[10px] text-gray-400 text-center mt-3">© 2026 SR&apos;s Adyapan Edutech Pvt. Ltd. All rights reserved.</p>
              </div>
            </motion.div>
          )}

        </AnimatePresence>
      </div>

      {/* Active Session Dialog */}
      <AnimatePresence>
        {showSessionDialog && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm px-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white rounded-2xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-gray-100"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
                  <AlertTriangle className="w-6 h-6 text-amber-600" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-gray-900">Active Session Detected</h3>
                  <p className="text-sm text-gray-500">Another device is currently logged in</p>
                </div>
              </div>

              <p className="text-sm text-gray-600 mb-6 leading-relaxed">
                Your account is already active on another device or browser. 
                Only one session is allowed at a time. Do you want to <strong>end that session</strong> and login here?
              </p>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowSessionDialog(false)}
                  disabled={forceLoading}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleForceLogin}
                  disabled={forceLoading}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 text-white text-sm font-bold shadow-lg shadow-orange-500/25 hover:from-orange-600 hover:to-orange-700 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {forceLoading ? (
                    <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />Signing in…</>
                  ) : (
                    'Login Here'
                  )}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}

        {/* Forced First-Time Password Reset Modal (for newly allocated interns) */}
        {showChangePasswordModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 10 }}
              className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-gray-100"
            >
              <div className="flex items-center gap-3 mb-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowChangePasswordModal(false)
                    setNewPassword('')
                    setConfirmPassword('')
                    setChangePassError('')
                    setShowNewPw(false)
                    setShowConfirmPw(false)
                  }}
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors flex-shrink-0"
                  title="Go back to login"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <div className="w-10 h-10 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center flex-shrink-0">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-gray-900">Set New Password</h3>
                  <p className="text-xs text-gray-500">First-time login security requirement</p>
                </div>
              </div>

              <p className="text-sm text-gray-600 mb-5 leading-relaxed">
                You are logging in with a temporary assignment password. Please create your personal secure password before accessing your CRM Dashboard.
              </p>

              {changePassError && (
                <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-xs font-medium flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                  {changePassError}
                </div>
              )}

              <form ref={changePassFormRef} onSubmit={handleChangePassword} noValidate className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                    New Password <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      data-field="newPassword"
                      aria-invalid={Boolean(changePassErrors.newPassword)}
                      type={showNewPw ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value)
                        if (changePassErrors.newPassword) setChangePassErrors(prev => { const next = { ...prev }; delete next.newPassword; return next })
                      }}
                      placeholder="Min 8 chars, 1 uppercase, 1 symbol"
                      className={`w-full px-4 py-2.5 pr-11 rounded-xl border text-sm focus:outline-none focus:ring-2 ${
                        changePassErrors.newPassword
                          ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                          : 'border-gray-200 focus:ring-orange-500'
                      }`}
                    />
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => setShowNewPw(v => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                    >
                      {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <FieldError message={changePassErrors.newPassword} />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                    Confirm Password <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      data-field="confirmPassword"
                      aria-invalid={Boolean(changePassErrors.confirmPassword)}
                      type={showConfirmPw ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value)
                        if (changePassErrors.confirmPassword) setChangePassErrors(prev => { const next = { ...prev }; delete next.confirmPassword; return next })
                      }}
                      placeholder="Re-enter your new password"
                      className={`w-full px-4 py-2.5 pr-11 rounded-xl border text-sm focus:outline-none focus:ring-2 ${
                        changePassErrors.confirmPassword
                          ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                          : 'border-gray-200 focus:ring-orange-500'
                      }`}
                    />
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => setShowConfirmPw(v => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                    >
                      {showConfirmPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <FieldError message={changePassErrors.confirmPassword} />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={changePassLoading}
                    className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 text-white text-sm font-bold shadow-lg shadow-orange-500/25 hover:from-orange-600 hover:to-orange-700 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {changePassLoading ? (
                      <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />Updating Password…</>
                    ) : (
                      'Update Password & Continue'
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
