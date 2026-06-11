'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { Shield, Users, Eye, EyeOff, ArrowLeft, Lock, Mail, Sparkles } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { signInWithPassword } from '@/lib/auth'

type Mode = null | 'admin' | 'teamlead'

const LOGIN_HINTS = {
  admin: 'admin@adyapan.com',
  teamlead: 'teambaaz@adyapan.com',
}

const PASSWORD_HINTS = {
  admin: 'Admin@12345',
  teamlead: '12345678',
}

export default function LoginPage() {
  const router = useRouter()
  const [mode, setMode] = useState<Mode>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  function selectMode(m: 'admin' | 'teamlead') {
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
    const trimPass = password.trim()

    if (!trimEmail || !trimPass) {
      setError('Please fill in both fields.')
      return
    }

    setLoading(true)
    try {
      await signInWithPassword(trimEmail, trimPass, mode)
      router.push(mode === 'teamlead' ? '/team-leads' : '/dashboard')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid email or password.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative min-h-screen w-full overflow-hidden flex">
      {/* Full-page background */}
      <Image
        src="/login_background.png"
        alt=""
        fill
        className="object-cover object-center"
        priority
      />
      {/* Gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-r from-black/10 via-transparent to-white/70" />

      {/* ── LEFT — Branding ──────────────────────────────────── */}
      <div className="relative z-10 w-[44%] flex flex-col items-center justify-center text-center px-12">
        {/* Floating particles effect */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-1/4 left-1/4 w-2 h-2 bg-orange-400/30 rounded-full animate-pulse" />
          <div className="absolute top-1/3 right-1/3 w-1.5 h-1.5 bg-yellow-400/40 rounded-full animate-pulse delay-700" />
          <div className="absolute bottom-1/3 left-1/3 w-1 h-1 bg-orange-300/50 rounded-full animate-pulse delay-1000" />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="flex flex-col items-center"
        >
          <p className="text-white/90 text-lg font-medium mb-6 tracking-wide">Welcome to</p>

          {/* Gold coin — enhanced */}
          <div className="relative mb-6">
            <div className="absolute inset-0 bg-orange-400/20 rounded-full blur-2xl scale-150" />
            <div
              className="relative w-36 h-36 rounded-full flex flex-col items-center justify-center select-none"
              style={{
                background: 'radial-gradient(circle at 38% 32%, #ffe566 0%, #f5a820 42%, #c97800 100%)',
                boxShadow: '0 12px 40px rgba(201, 120, 0, 0.5), inset 0 2px 12px rgba(255,255,255,0.4)',
              }}
            >
              <span className="text-3xl font-black" style={{ color: '#5c2e00', letterSpacing: '-1px' }}>ady.</span>
              <span className="text-[9px] font-bold tracking-[4px] mt-0.5" style={{ color: '#7a4000' }}>ADYAPAN</span>
            </div>
          </div>

          <h1 className="text-white text-4xl font-black mb-3" style={{ letterSpacing: '8px', textShadow: '0 2px 8px rgba(0,0,0,0.3)' }}>
            ADYAPAN
          </h1>
          <div className="w-16 h-0.5 bg-gradient-to-r from-transparent via-orange-400 to-transparent mb-4" />
          <p className="text-white/80 text-sm font-medium leading-relaxed max-w-xs">
            CRM for Smarter Connections,<br />
            Stronger Relationships, Better Results.
          </p>
        </motion.div>
      </div>

      {/* ── RIGHT — Login panel ───────────────────────────────── */}
      <div className="relative z-10 flex-1 flex items-center justify-center px-10">
        <AnimatePresence mode="wait">

          {/* ── STEP 1: Choose role ── */}
          {mode === null && (
            <motion.div
              key="pick"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
              className="w-full max-w-lg"
            >
              {/* Glass card */}
              <div className="bg-white/95 backdrop-blur-xl rounded-3xl p-10 shadow-2xl shadow-black/10 border border-white/50">
                <div className="flex items-center gap-2 mb-2">
                  <Sparkles className="w-5 h-5 text-orange-500" />
                  <h2 className="text-3xl font-bold text-gray-900">Log in</h2>
                </div>
                <p className="text-gray-500 text-sm mb-10">Please choose your login type to continue.</p>

                <div className="grid grid-cols-2 gap-6">
                  {/* Admin Card */}
                  <button
                    type="button"
                    onClick={() => selectMode('admin')}
                    className="group relative bg-gradient-to-b from-white to-gray-50 border-2 border-gray-100 hover:border-orange-400 rounded-2xl p-6 flex flex-col items-center justify-between gap-5 transition-all duration-300 hover:shadow-2xl hover:shadow-orange-500/10 hover:-translate-y-2 text-center overflow-hidden h-[220px]"
                  >
                    <div className="absolute inset-0 bg-gradient-to-b from-orange-50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                    
                    <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-br from-orange-100 to-orange-50 border-2 border-orange-200 flex items-center justify-center group-hover:scale-110 group-hover:border-orange-400 transition-all duration-300 mt-2">
                      <Shield className="w-7 h-7 text-orange-500" strokeWidth={1.5} />
                    </div>
                    <div className="relative text-center">
                      <p className="font-bold text-lg text-gray-900">Admin Login</p>
                    </div>
                    <span className="relative w-full bg-gradient-to-r from-orange-500 to-orange-600 group-hover:from-orange-600 group-hover:to-orange-700 text-white font-semibold py-2.5 rounded-xl text-sm text-center transition-all duration-300 shadow-lg shadow-orange-500/25 group-hover:shadow-orange-500/40">
                      Login as Admin
                    </span>
                  </button>

                  {/* Team Lead Card */}
                  <button
                    type="button"
                    onClick={() => selectMode('teamlead')}
                    className="group relative bg-gradient-to-b from-white to-gray-50 border-2 border-gray-100 hover:border-orange-400 rounded-2xl p-6 flex flex-col items-center justify-between gap-5 transition-all duration-300 hover:shadow-2xl hover:shadow-orange-500/10 hover:-translate-y-2 text-center overflow-hidden h-[220px]"
                  >
                    <div className="absolute inset-0 bg-gradient-to-b from-orange-50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                    
                    <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-br from-orange-100 to-orange-50 border-2 border-orange-200 flex items-center justify-center group-hover:scale-110 group-hover:border-orange-400 transition-all duration-300 mt-2">
                      <Users className="w-7 h-7 text-orange-500" strokeWidth={1.5} />
                    </div>
                    <div className="relative text-center">
                      <p className="font-bold text-lg text-gray-900">TL Login</p>
                    </div>
                    <span className="relative w-full bg-gradient-to-r from-orange-500 to-orange-600 group-hover:from-orange-600 group-hover:to-orange-700 text-white font-semibold py-2.5 rounded-xl text-sm text-center transition-all duration-300 shadow-lg shadow-orange-500/25 group-hover:shadow-orange-500/40">
                      Login as TL
                    </span>
                  </button>
                </div>

                <div className="flex items-center justify-center gap-2 mt-8">
                  <Lock className="w-3 h-3 text-gray-300" />
                  <p className="text-gray-400 text-xs italic">
                    Do not share your login credentials with anyone.
                  </p>
                </div>
              </div>
            </motion.div>
          )}

          {/* ── STEP 2: Enter credentials ── */}
          {mode !== null && (
            <motion.div
              key="form"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
              className="w-full max-w-md"
            >
              {/* Glass card */}
              <div className="bg-white/95 backdrop-blur-xl rounded-3xl p-10 shadow-2xl shadow-black/10 border border-white/50">
                <button
                  type="button"
                  onClick={goBack}
                  className="flex items-center gap-1.5 text-gray-400 hover:text-orange-500 text-sm font-medium mb-8 transition-colors group"
                >
                  <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                  Back
                </button>

                {/* Header */}
                <div className="flex items-center gap-4 mb-8">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-orange-100 to-orange-50 border-2 border-orange-200 flex items-center justify-center flex-shrink-0">
                    {mode === 'admin' ? <Shield className="w-6 h-6 text-orange-500" /> : <Users className="w-6 h-6 text-orange-500" />}
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold text-gray-900">
                      {mode === 'admin' ? 'Admin Login' : 'Team Leader Login'}
                    </h2>
                    <p className="text-gray-400 text-xs mt-0.5">
                      Enter your credentials to continue
                    </p>
                  </div>
                </div>

                <form onSubmit={handleLogin} noValidate className="space-y-5">
                  {/* Email */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-300" />
                      <input
                        type="email"
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        placeholder={LOGIN_HINTS[mode]}
                        autoComplete="email"
                        autoFocus
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-11 pr-4 py-3.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-transparent focus:bg-white transition-all placeholder:text-gray-400"
                      />
                    </div>
                  </div>

                  {/* Password */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-300" />
                      <input
                        type={showPw ? 'text' : 'password'}
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        autoComplete="current-password"
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-11 pr-12 py-3.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-transparent focus:bg-white transition-all placeholder:text-gray-400"
                      />
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={() => setShowPw(v => !v)}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-300 hover:text-gray-500 transition-colors"
                      >
                        {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Error */}
                  <AnimatePresence>
                    {error && (
                      <motion.div
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        className="bg-red-50 border border-red-200 text-red-600 text-xs rounded-xl px-4 py-3 flex items-center gap-2"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-red-500 flex-shrink-0" />
                        {error}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Submit */}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold py-3.5 rounded-xl text-sm transition-all shadow-lg shadow-orange-500/25 hover:shadow-orange-500/40 flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Signing in…
                      </>
                    ) : (
                      `Sign in as ${mode === 'admin' ? 'Admin' : 'Team Leader'}`
                    )}
                  </button>
                </form>

                <div className="flex items-center justify-center gap-2 mt-6">
                  <Lock className="w-3 h-3 text-gray-300" />
                  <p className="text-gray-400 text-xs italic">
                    Do not share your login credentials with anyone.
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
