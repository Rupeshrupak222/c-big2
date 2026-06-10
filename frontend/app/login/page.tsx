'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { Shield, Users, Eye, EyeOff, ArrowLeft } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { setAuth } from '@/lib/auth'

type Mode = null | 'admin' | 'teamlead'

const CREDENTIALS = {
  admin:    { email: 'admin@adyapan.com', password: '12345678' },
  teamlead: { email: 'lead@adyapan.com',  password: 'lead123'  },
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
    const trimPass  = password.trim()

    if (!trimEmail || !trimPass) {
      setError('Please fill in both fields.')
      return
    }

    const valid = CREDENTIALS[mode]
    if (trimEmail !== valid.email || trimPass !== valid.password) {
      setError(
        mode === 'admin'
          ? 'Incorrect email or password. (admin@adyapan.com / 12345678)'
          : 'Incorrect email or password.'
      )
      return
    }

    setLoading(true)
    // Simulate network delay — remove when wiring real API
    await new Promise(r => setTimeout(r, 800))
    setAuth(mode)
    router.push('/dashboard')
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
      <div className="absolute inset-0 bg-black/5" />

      {/* ── LEFT  — Branding ──────────────────────────────────── */}
      <div className="relative z-10 w-[44%] flex flex-col items-center justify-center text-center px-12">
        <p className="text-white text-xl font-semibold mb-5 drop-shadow">Welcome to</p>

        {/* Gold coin */}
        <div
          className="w-40 h-40 rounded-full flex flex-col items-center justify-center mb-5 select-none"
          style={{
            background: 'radial-gradient(circle at 38% 32%, #ffe566 0%, #f5a820 42%, #c97800 100%)',
            boxShadow: '0 8px 32px rgba(0,0,0,0.4), inset 0 2px 10px rgba(255,255,255,0.35)',
          }}
        >
          <span className="text-3xl font-black" style={{ color: '#5c2e00', letterSpacing: '-1px' }}>ady.</span>
          <span className="text-[10px] font-bold tracking-[4px] mt-0.5" style={{ color: '#7a4000' }}>ADYAPAN</span>
        </div>

        <h1 className="text-white text-3xl font-black mb-4 drop-shadow-lg" style={{ letterSpacing: '9px' }}>
          ADYAPAN
        </h1>
        <p className="text-white/90 text-sm font-medium leading-relaxed max-w-xs drop-shadow">
          CRM for Smarter Connections,<br />
          Stronger Relationships, Better Results.
        </p>
      </div>

      {/* ── RIGHT — Login panel ───────────────────────────────── */}
      <div className="relative z-10 flex-1 flex items-center justify-center px-10">
        <AnimatePresence mode="wait">

          {/* ── STEP 1: Choose role ── */}
          {mode === null && (
            <motion.div
              key="pick"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -18 }}
              transition={{ duration: 0.22 }}
              className="w-full max-w-md"
            >
              <h2 className="text-3xl font-bold text-orange-500 mb-1">Log in</h2>
              <p className="text-gray-500 text-sm mb-8">Please choose your login type to continue.</p>

              <div className="grid grid-cols-2 gap-5">
                {/* Admin */}
                <button
                  type="button"
                  onClick={() => selectMode('admin')}
                  className="group bg-white/90 backdrop-blur-sm border-2 border-gray-100 hover:border-orange-400 rounded-2xl p-6 flex flex-col items-center gap-3 transition-all duration-200 hover:shadow-xl hover:-translate-y-1 text-left"
                >
                  <div className="w-14 h-14 rounded-full bg-orange-50 border-2 border-orange-200 flex items-center justify-center group-hover:bg-orange-100 transition-colors">
                    <Shield className="w-7 h-7 text-orange-500" strokeWidth={1.5} />
                  </div>
                  <div className="text-center">
                    <p className="font-bold text-gray-800">Admin Login</p>
                    <p className="text-gray-400 text-xs mt-1 leading-relaxed">
                      Access full system features and manage the CRM.
                    </p>
                  </div>
                  <span className="w-full bg-orange-500 hover:bg-orange-600 text-white font-semibold py-2.5 rounded-xl text-sm text-center transition-colors shadow-sm block">
                    Login as Admin
                  </span>
                </button>

                {/* Team Lead */}
                <button
                  type="button"
                  onClick={() => selectMode('teamlead')}
                  className="group bg-white/90 backdrop-blur-sm border-2 border-gray-100 hover:border-orange-400 rounded-2xl p-6 flex flex-col items-center gap-3 transition-all duration-200 hover:shadow-xl hover:-translate-y-1 text-left"
                >
                  <div className="w-14 h-14 rounded-full bg-orange-50 border-2 border-orange-200 flex items-center justify-center group-hover:bg-orange-100 transition-colors">
                    <Users className="w-7 h-7 text-orange-500" strokeWidth={1.5} />
                  </div>
                  <div className="text-center">
                    <p className="font-bold text-gray-800">Team Lead Login</p>
                    <p className="text-gray-400 text-xs mt-1 leading-relaxed">
                      Access team data, manage activities and track progress.
                    </p>
                  </div>
                  <span className="w-full bg-orange-500 hover:bg-orange-600 text-white font-semibold py-2.5 rounded-xl text-sm text-center transition-colors shadow-sm block">
                    Login as Team Lead
                  </span>
                </button>
              </div>

              <p className="text-center text-gray-400 text-xs mt-7 italic">
                *Do not share your login credentials with anyone.
              </p>
            </motion.div>
          )}

          {/* ── STEP 2: Enter credentials ── */}
          {mode !== null && (
            <motion.div
              key="form"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -18 }}
              transition={{ duration: 0.22 }}
              className="w-full max-w-sm"
            >
              <button
                type="button"
                onClick={goBack}
                className="flex items-center gap-1.5 text-gray-400 hover:text-orange-500 text-sm font-medium mb-7 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>

              <div className="flex items-center gap-3 mb-1">
                <div className="w-10 h-10 rounded-full bg-white/80 border-2 border-orange-200 flex items-center justify-center flex-shrink-0">
                  {mode === 'admin' ? <Shield className="w-5 h-5 text-orange-500" /> : <Users className="w-5 h-5 text-orange-500" />}
                </div>
                <h2 className="text-2xl font-bold text-orange-500">
                  {mode === 'admin' ? 'Admin Login' : 'Team Lead Login'}
                </h2>
              </div>
              <p className="text-gray-400 text-xs mb-7 ml-[52px]">
                {CREDENTIALS[mode].email}
              </p>

              <form onSubmit={handleLogin} noValidate className="space-y-4">
                {/* Email */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder={CREDENTIALS[mode].email}
                    autoComplete="email"
                    autoFocus
                    className="w-full bg-white/90 border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-transparent transition-all placeholder:text-gray-300"
                  />
                </div>

                {/* Password */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPw ? 'text' : 'password'}
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      className="w-full bg-white/90 border border-gray-200 rounded-xl px-4 py-3 pr-11 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-transparent transition-all placeholder:text-gray-300"
                    />
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => setShowPw(v => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-300 hover:text-gray-500 transition-colors"
                    >
                      {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Error */}
                {error && (
                  <div className="bg-red-50 border border-red-200 text-red-600 text-xs rounded-xl px-4 py-3">
                    {error}
                  </div>
                )}

                {/* Submit */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold py-3 rounded-xl text-sm transition-all shadow-sm flex items-center justify-center gap-2 mt-1"
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Signing in…
                    </>
                  ) : (
                    `Sign in as ${mode === 'admin' ? 'Admin' : 'Team Lead'}`
                  )}
                </button>
              </form>

              <p className="text-center text-gray-400 text-xs mt-7 italic">
                *Do not share your login credentials with anyone.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
