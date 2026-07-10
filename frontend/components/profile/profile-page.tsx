'use client'

import React, { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import {
  User, Mail, Phone, Briefcase, Building2, BadgeCheck,
  Camera, Save, RefreshCw, CheckCircle2, AlertCircle, Key, Eye, EyeOff,
} from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { getProfile, saveProfile } from '@/lib/profile-store'
import { authFetch, getAuthRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/client'

interface ProfileField {
  icon: React.ElementType
  label: string
  key: string
  type?: string
  editable?: boolean
  placeholder?: string
}

const FIELDS: ProfileField[] = [
  { icon: User,       label: 'Full Name',    key: 'name',        editable: true, placeholder: 'Your full name' },
  { icon: Mail,       label: 'Email',        key: 'email',       editable: false },
  { icon: Phone,      label: 'Phone',        key: 'phone',       editable: true, placeholder: 'Mobile number' },
  { icon: BadgeCheck, label: 'Employee ID',  key: 'employeeId',  editable: false },
  { icon: Briefcase,  label: 'Designation',  key: 'designation', editable: false },
  { icon: Building2,  label: 'Team / Dept',  key: 'company',     editable: false },
]

export function ProfilePage() {
  const role = getAuthRole()
  const [profile, setProfile] = useState(getProfile())
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({ name: '', phone: '' })
  const [saving, setSaving] = useState(false)
  const [saveMsg, setSaveMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  // Avatar upload
  const fileRef = useRef<HTMLInputElement>(null)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [avatarError, setAvatarError] = useState<string | null>(null)

  // Password change
  const [showPwSection, setShowPwSection] = useState(false)
  const [pwForm, setPwForm] = useState({ current: '', next: '', confirm: '' })
  const [showPw, setShowPw] = useState(false)
  const [pwSaving, setPwSaving] = useState(false)
  const [pwMsg, setPwMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => {
    const p = getProfile()
    setProfile(p)
    setForm({ name: p.name, phone: p.phone })
  }, [])

  const initials = profile.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || '??'

  const roleLabel: Record<string, string> = {
    admin: 'Admin', superadmin: 'Super Admin', hr: 'HR Manager',
    teamlead: 'Team Leader', teammember: 'Inside Sales Specialist',
    tech: 'Tech Member', tech_lead: 'Tech Team Leader',
  }

  // ── Save profile name/phone ──────────────────────────────────────────────
  async function handleSave() {
    setSaving(true)
    setSaveMsg(null)
    try {
      const updated = { ...profile, name: form.name.trim() || profile.name, phone: form.phone.trim() }
      saveProfile(updated)
      setProfile(updated)
      setEditing(false)
      setSaveMsg({ type: 'success', text: 'Profile updated successfully!' })
    } catch {
      setSaveMsg({ type: 'error', text: 'Failed to save. Please try again.' })
    } finally {
      setSaving(false)
      setTimeout(() => setSaveMsg(null), 4000)
    }
  }

  // ── Avatar upload ────────────────────────────────────────────────────────
  async function handleAvatarUpload(file: File) {
    setUploadingAvatar(true)
    setAvatarError(null)
    try {
      const supabase = createClient()
      const ext = file.name.split('.').pop() || 'jpg'
      const path = `avatars/${profile.email || 'user'}-${Date.now()}.${ext}`
      const { data, error } = await supabase.storage
        .from('avatars')
        .upload(path, file, { cacheControl: '3600', upsert: true })
      if (error) throw new Error(error.message)
      const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(data.path)
      const updated = { ...profile, avatarUrl: urlData.publicUrl }
      saveProfile(updated)
      setProfile(updated)
    } catch (e: any) {
      // Fallback: use object URL locally (won't persist across sessions)
      const localUrl = URL.createObjectURL(file)
      const updated = { ...profile, avatarUrl: localUrl }
      saveProfile(updated)
      setProfile(updated)
      setAvatarError('Photo saved locally. Storage bucket not configured for permanent save.')
    } finally {
      setUploadingAvatar(false)
    }
  }

  // ── Password change ──────────────────────────────────────────────────────
  async function handlePasswordChange() {
    if (!pwForm.next || pwForm.next !== pwForm.confirm) {
      setPwMsg({ type: 'error', text: 'New passwords do not match.' })
      return
    }
    if (pwForm.next.length < 8) {
      setPwMsg({ type: 'error', text: 'Password must be at least 8 characters.' })
      return
    }
    setPwSaving(true)
    setPwMsg(null)
    try {
      const res = await authFetch('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword: pwForm.current, newPassword: pwForm.next }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || 'Password change failed.')
      setPwMsg({ type: 'success', text: 'Password changed successfully!' })
      setPwForm({ current: '', next: '', confirm: '' })
      setShowPwSection(false)
    } catch (e: any) {
      setPwMsg({ type: 'error', text: e.message || 'Failed to change password.' })
    } finally {
      setPwSaving(false)
      setTimeout(() => setPwMsg(null), 5000)
    }
  }

  return (
    <div className="p-5 sm:p-8 max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">My Profile</h1>
        <p className="text-sm text-gray-500 mt-1">View and update your personal information</p>
      </div>

      {/* Avatar + basic info card */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
        className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-6 shadow-sm">
        <div className="flex items-center gap-5">
          {/* Avatar */}
          <div className="relative flex-shrink-0">
            <Avatar className="h-20 w-20 rounded-2xl shadow-md">
              <AvatarImage src={profile.avatarUrl || undefined} className="object-cover" />
              <AvatarFallback className="bg-gradient-to-br from-orange-400 to-orange-600 text-white text-xl font-bold rounded-2xl">
                {initials}
              </AvatarFallback>
            </Avatar>
            <button
              onClick={() => fileRef.current?.click()}
              disabled={uploadingAvatar}
              className="absolute -bottom-2 -right-2 w-8 h-8 bg-orange-500 hover:bg-orange-600 text-white rounded-full flex items-center justify-center shadow-md transition-colors disabled:opacity-50"
              title="Change photo"
            >
              {uploadingAvatar
                ? <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                : <Camera className="w-3.5 h-3.5" />
              }
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden"
              onChange={e => { const f = e.target.files?.[0]; if (f) handleAvatarUpload(f) }} />
          </div>

          {/* Name + role */}
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white truncate">{profile.name}</h2>
            {profile.designation && (
              <p className="text-sm text-gray-500 truncate">{profile.designation}</p>
            )}
            <span className="inline-block mt-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-orange-100 text-orange-700">
              {roleLabel[role || ''] || role}
            </span>
          </div>
        </div>
        {avatarError && (
          <p className="mt-3 text-xs text-amber-600 flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5" /> {avatarError}
          </p>
        )}
      </motion.div>

      {/* Profile fields */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}
        className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-base font-bold text-gray-900 dark:text-white">Personal Information</h3>
          {!editing
            ? <Button size="sm" variant="outline" onClick={() => { setEditing(true); setForm({ name: profile.name, phone: profile.phone }) }}>Edit</Button>
            : <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => setEditing(false)}>Cancel</Button>
                <Button size="sm" onClick={handleSave} disabled={saving}
                  className="bg-orange-500 hover:bg-orange-600 text-white gap-1.5">
                  {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  Save
                </Button>
              </div>
          }
        </div>

        {FIELDS.map(field => {
          const value = (profile as any)[field.key] || '—'
          const isEditing = editing && field.editable
          return (
            <div key={field.key} className="flex items-start gap-4">
              <div className="w-8 h-8 rounded-lg bg-orange-50 dark:bg-orange-900/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                <field.icon className="w-4 h-4 text-orange-500" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-0.5">{field.label}</p>
                {isEditing ? (
                  <input
                    type={field.type || 'text'}
                    value={(form as any)[field.key] ?? ''}
                    onChange={e => setForm(f => ({ ...f, [field.key]: e.target.value }))}
                    placeholder={field.placeholder}
                    className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  />
                ) : (
                  <p className="text-sm font-medium text-gray-800 dark:text-gray-200 truncate">{value}</p>
                )}
              </div>
            </div>
          )
        })}

        {saveMsg && (
          <div className={`flex items-center gap-2 text-sm rounded-xl px-4 py-2.5 ${saveMsg.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-600 border border-red-200'}`}>
            {saveMsg.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            {saveMsg.text}
          </div>
        )}
      </motion.div>

      {/* Change Password */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
        className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center">
              <Key className="w-4 h-4 text-blue-500" />
            </div>
            <h3 className="text-base font-bold text-gray-900 dark:text-white">Change Password</h3>
          </div>
          <Button size="sm" variant="outline" onClick={() => setShowPwSection(v => !v)}>
            {showPwSection ? 'Cancel' : 'Change'}
          </Button>
        </div>

        {showPwSection && (
          <div className="mt-4 space-y-3">
            {[
              { label: 'Current Password', key: 'current' },
              { label: 'New Password',     key: 'next' },
              { label: 'Confirm New Password', key: 'confirm' },
            ].map(f => (
              <div key={f.key}>
                <label className="text-xs font-medium text-gray-500 mb-1 block">{f.label}</label>
                <div className="relative">
                  <input
                    type={showPw ? 'text' : 'password'}
                    value={(pwForm as any)[f.key]}
                    onChange={e => setPwForm(p => ({ ...p, [f.key]: e.target.value }))}
                    className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                    placeholder="••••••••"
                  />
                  <button type="button" onClick={() => setShowPw(v => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            ))}

            {pwMsg && (
              <div className={`flex items-center gap-2 text-sm rounded-xl px-4 py-2.5 ${pwMsg.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-600 border border-red-200'}`}>
                {pwMsg.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                {pwMsg.text}
              </div>
            )}

            <Button onClick={handlePasswordChange} disabled={pwSaving || !pwForm.current || !pwForm.next || !pwForm.confirm}
              className="w-full bg-blue-500 hover:bg-blue-600 text-white gap-2">
              {pwSaving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Key className="w-4 h-4" />}
              Update Password
            </Button>
          </div>
        )}
      </motion.div>
    </div>
  )
}
