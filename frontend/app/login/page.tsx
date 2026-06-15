'use client'

import React, { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import {
  Shield, Users, UserCheck, Briefcase,
  Eye, EyeOff, ArrowLeft, Lock,
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { signInWithPassword, clearLocalSession } from '@/lib/auth'

type Mode = null | 'admin' | 'teamlead' | 'teammember' | 'hr'

const MODE_LABELS: Record<string, string> = {
  admin:      'Admin',
  teamlead:   'Team Leader',
  teammember: 'Employee',
  hr:         'HR',
}

const ROLE_CARDS = [
  { key: 'admin'      as const, label: 'Admin',       icon: Shield    },
  { key: 'teamlead'   as const, label: 'Team Leader', icon: Users     },
  { key: 'teammember' as const, label: 'Employee',    icon: UserCheck },
  { key: 'hr'         as const, label: 'HR',          icon: Briefcase },
]

export default function LoginPage() {
  const router = useRouter()
  const [mode, setMode]         = useState<Mode>(null)
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw]     = useState(false)
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState('')

  // Clear local session state instantly (no network call)
  useEffect(() => {
    clearLocalSession()
  }, [])

  function selectMode(m: 'admin' | 'teamlead' | 'teammember' | 'hr') {
    setMode(m)
    setEmail('')
    setPassword('')
    setError('')
    setShowPw(false)
  }

  function goBack() {
    setMode(null)
    setEmail('')
    setPassword('')
    setError('')
    setLoading(false)
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    if (!mode) return
    setError('')

    const trimEmail = email.trim().toLowerCase()
    const trimPass  = password.trim()

    if (!trimEmail || !trimPass) {
      setError('Please fill in both fields.')
      return
    }

    setLoading(true)
    try {
      await signInWithPassword(trimEmail, trimPass, mode)
      if (mode === 'teamlead')   router.replace('/team-leads')
      else if (mode === 'teammember') router.replace('/employee-dashboard')
      else if (mode === 'hr')    router.replace('/hr/dashboard')
      else                       router.replace('/dashboard')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid email or password.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative min-h-screen w-full overflow-hidden flex" data-theme="light">
      <Image src="/login_background.png" alt="" fill className="object-cover object-center" priority />
      <div className="absolute inset-0 bg-gradient-to-r from-black/10 via-transparent to-white/70" />

      {/* LEFT — Branding */}
      <div className="relative z-10 w-[40%] flex flex-col items-center justify-center text-center px-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="flex flex-col items-center"
        >
          <p className="text-white/90 text-lg font-medium mb-6 tracking-wide">Welcome to</p>
          <div className="relative mb-6">
            <Image src="/newlogo.png" alt="Adyapan Logo" width={130} height={130} className="rounded-full" />
          </div>
          <h1 className="text-white text-4xl font-black mb-3" style={{ letterSpacing: '8px', textShadow: '0 2px 8px rgba(0,0,0,0.3)' }}>ADYAPAN</h1>
          <div className="w-16 h-0.5 bg-gradient-to-r from-transparent via-orange-400 to-transparent mb-4" />
          <p className="text-white/80 text-sm font-medium leading-relaxed max-w-xs">
            Hub for Smarter Connections,<br />Stronger Relationships, Better Results.
          </p>
        </motion.div>
      </div>

      {/* RIGHT — Login panel */}
      <div className="relative z-10 flex-1 flex items-center justify-center px-8">
        <AnimatePresence mode="wait">

          {/* STEP 1 — Select role */}
          {mode === null && (
            <motion.div key="roles" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.3 }} className="w-full max-w-md">
              <div className="bg-white/95 backdrop-blur-xl rounded-3xl p-8 shadow-2xl shadow-black/10 border border-white/50">
                <div className="flex items-center gap-2 mb-2">
                  <Shield className="w-5 h-5 text-orange-500" />
                  <h2 className="text-2xl font-bold text-gray-900">Log in</h2>
                </div>
                <p className="text-gray-500 text-sm mb-8">Select your role to continue.</p>

                <div className="grid grid-cols-2 gap-4">
                  {ROLE_CARDS.map(({ key, label, icon: Icon }) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => selectMode(key)}
                      className="group relative bg-white border-2 border-gray-100 hover:border-orange-400 rounded-2xl p-5 flex flex-col items-center justify-center gap-3 transition-all duration-300 hover:shadow-xl hover:shadow-orange-500/15 hover:-translate-y-1.5 active:scale-95 text-center h-[140px]"
                    >
                      <div className="absolute inset-0 bg-gradient-to-b from-orange-50/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 rounded-2xl" />
                      <div className="relative w-12 h-12 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center group-hover:scale-110 transition-all duration-300 shadow-md shadow-orange-500/20 group-hover:shadow-lg group-hover:shadow-orange-500/30">
                        <Icon className="w-6 h-6 text-white" strokeWidth={1.8} />
                      </div>
                      <p className="relative font-bold text-sm text-gray-800 group-hover:text-orange-600 transition-colors">{label}</p>
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-center gap-2 mt-6">
                  <Lock className="w-3 h-3 text-gray-300" />
                  <p className="text-gray-400 text-xs italic">Do not share your login credentials.</p>
                </div>
              </div>
            </motion.div>
          )}

          {/* STEP 2 — Login form */}
          {mode !== null && (
            <motion.div key="form" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.3 }} className="w-full max-w-md">
              <div className="bg-white/95 backdrop-blur-xl rounded-3xl p-8 shadow-2xl shadow-black/10 border border-white/50">
                <button type="button" onClick={goBack} className="flex items-center gap-1.5 text-gray-400 hover:text-orange-500 text-sm font-medium mb-6 transition-colors group">
                  <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                  Back
                </button>

                {/* Role header */}
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-100 to-orange-50 border-2 border-orange-200 flex items-center justify-center">
                    {mode === 'admin'      && <Shield    className="w-5 h-5 text-orange-500" />}
                    {mode === 'teamlead'   && <Users     className="w-5 h-5 text-orange-500" />}
                    {mode === 'teammember' && <UserCheck className="w-5 h-5 text-orange-500" />}
                    {mode === 'hr'         && <Briefcase className="w-5 h-5 text-orange-500" />}
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">{MODE_LABELS[mode]} Login</h2>
                    <p className="text-gray-400 text-xs">Enter your credentials</p>
                  </div>
                </div>

                <form onSubmit={handleLogin} noValidate className="space-y-4">

                  {/* Email */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">Email</label>
                    <input
                      type="email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="Enter your email"
                      autoComplete="email"
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-transparent focus:bg-white transition-all placeholder:text-gray-400"
                    />
                  </div>

                  {/* Password */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">Password</label>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-300" />
                      <input
                        type={showPw ? 'text' : 'password'}
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        autoComplete="current-password"
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-10 pr-11 py-3 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-transparent focus:bg-white transition-all placeholder:text-gray-400"
                      />
                      <button type="button" tabIndex={-1} onClick={() => setShowPw(v => !v)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-300 hover:text-gray-500 transition-colors">
                        {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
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
                    disabled={loading || !email || !password}
                    className="w-full bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-3 rounded-xl text-sm transition-all shadow-lg shadow-orange-500/25 hover:shadow-orange-500/40 flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />Signing in…</>
                    ) : (
                      `Sign in as ${MODE_LABELS[mode]}`
                    )}
                  </button>
                </form>

                <div className="flex items-center justify-center gap-2 mt-5">
                  <Lock className="w-3 h-3 text-gray-300" />
                  <p className="text-gray-400 text-xs italic">Do not share your login credentials.</p>
                </div>
              </div>
            </motion.div>
          )}

        </AnimatePresence>
      </div>
    </div>
  )
}
