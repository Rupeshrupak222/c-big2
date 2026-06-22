"use client"

import React, { useState, useRef, useCallback } from 'react'
import { motion } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { ToastContainer, useToast } from '@/components/ui/toast'
import { useTheme } from 'next-themes'
import {
  User, Palette, Shield, Zap, Bell, Save,
  Eye, EyeOff, Moon, Sun, Check, Camera, Upload, Trash2, X
} from 'lucide-react'
import { saveProfile, saveAvatar, getProfile } from '@/lib/profile-store'
import { useProfile } from '@/lib/use-profile'

import { getAuthRole, authFetch } from '@/lib/auth'
import { TLSettings } from '@/components/tl'

export default function SettingsPage() {
  const { theme, setTheme } = useTheme()
  const { toasts, addToast, removeToast } = useToast()
  const profile = useProfile()

  const [showPassword, setShowPassword] = useState(false)
  const [saving, setSaving] = useState(false)
  const [notificationsEnabled, setNotificationsEnabled] = useState(true)
  const [twoFA, setTwoFA] = useState(false)
  const [localProfile, setLocalProfile] = useState(() => getProfile())
  const [password, setPassword] = useState({ current: '', newPass: '', confirm: '' })

  // Avatar state
  const [avatarPreview, setAvatarPreview] = useState<string>(() => getProfile().avatarUrl)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [showAvatarOverlay, setShowAvatarOverlay] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Role check AFTER all hooks — rules of hooks require unconditional calls
  if (getAuthRole() === 'teamlead') return <TLSettings />

  // ── Avatar upload ────────────────────────────────────────
  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      addToast({ title: 'Invalid file', description: 'Please select an image file (JPG, PNG, GIF, WebP).', type: 'error' })
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      addToast({ title: 'File too large', description: 'Image must be under 5 MB.', type: 'error' })
      return
    }

    setUploadingAvatar(true)
    const reader = new FileReader()
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string
      // Resize to max 400×400 to keep localStorage size reasonable
      const img = new Image()
      img.onload = () => {
        const MAX = 400
        const canvas = document.createElement('canvas')
        const scale = Math.min(MAX / img.width, MAX / img.height, 1)
        canvas.width  = Math.round(img.width  * scale)
        canvas.height = Math.round(img.height * scale)
        const ctx = canvas.getContext('2d')!
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        const resized = canvas.toDataURL('image/jpeg', 0.88)
        setAvatarPreview(resized)
        saveAvatar(resized)
        setUploadingAvatar(false)
        addToast({ title: 'Photo Updated', description: 'Your profile photo has been changed.', type: 'success' })
      }
      img.src = dataUrl
    }
    reader.readAsDataURL(file)
    // Reset input so same file can be re-selected
    e.target.value = ''
  }

  function handleRemoveAvatar() {
    setAvatarPreview('')
    saveAvatar('')
    addToast({ title: 'Photo Removed', description: 'Your profile photo has been removed.', type: 'info' })
  }

  // ── Profile save ─────────────────────────────────────────
  async function handleSave() {
    if (!localProfile.name || !localProfile.email) {
      addToast({ title: 'Error', description: 'Name and email are required.', type: 'error' })
      return
    }
    setSaving(true)
    await new Promise(r => setTimeout(r, 800))
    saveProfile(localProfile)
    setSaving(false)
    addToast({ title: 'Settings Saved', description: 'Your profile has been updated.', type: 'success' })
  }

  // ── Password ─────────────────────────────────────────────
  const [changingPassword, setChangingPassword] = useState(false)

  async function handlePasswordChange() {
    if (!password.current) { addToast({ title: 'Error', description: 'Enter your current password.', type: 'error' }); return }
    if (password.newPass.length < 8) { addToast({ title: 'Error', description: 'New password must be at least 8 characters.', type: 'error' }); return }
    if (password.newPass !== password.confirm) { addToast({ title: 'Error', description: "Passwords don't match.", type: 'error' }); return }

    setChangingPassword(true)
    try {
      const res = await authFetch('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: password.current,
          newPassword: password.newPass,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to update password')
      }
      setPassword({ current: '', newPass: '', confirm: '' })
      addToast({ title: 'Password Updated', description: 'Your password has been synced to both CRM and mobile app.', type: 'success' })
    } catch (err) {
      addToast({ title: 'Error', description: err instanceof Error ? err.message : 'Failed to update password', type: 'error' })
    } finally {
      setChangingPassword(false)
    }
  }

  function toggleTheme() {
    const next = theme === 'light' ? 'dark' : 'light'
    setTheme(next)
    addToast({ title: `${next === 'dark' ? 'Dark' : 'Light'} Mode`, type: 'info' })
  }

  const settingsCategories = [
    { title: 'Profile Settings', description: 'Manage your account information', icon: User, color: 'from-blue-500 to-indigo-600' },
    { title: 'Appearance', description: 'Customize theme and visual preferences', icon: Palette, color: 'from-purple-500 to-pink-600' },
    { title: 'Security', description: 'Password and two-factor auth', icon: Shield, color: 'from-green-500 to-teal-600' },
    { title: 'Integrations', description: 'Connect with third-party services', icon: Zap, color: 'from-yellow-500 to-orange-600' },
    { title: 'Notifications', description: 'Configure notification preferences', icon: Bell, color: 'from-red-500 to-pink-600' },
  ]

  const initials = localProfile.name
    .split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)

  return (
    <div className="p-4 sm:p-6 space-y-6 min-h-screen">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">Settings</h1>
          <p className="text-sm text-gray-500 mt-0.5">Manage your account settings and preferences.</p>
        </div>
        <Button className="bg-orange-500 hover:bg-orange-600 text-white flex-shrink-0" onClick={handleSave} disabled={saving}>
          {saving
            ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />Saving...</>
            : <><Save className="h-4 w-4 mr-2" />Save Changes</>
          }
        </Button>
      </div>

      {/* Profile */}
      <Card className="border-0 shadow-sm bg-white">
        <CardHeader><CardTitle className="text-lg font-semibold">Profile Information</CardTitle></CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row items-start gap-6 sm:gap-8">

            {/* ── Avatar section ── */}
            <div className="flex flex-col items-center gap-3 flex-shrink-0">
              {/* Avatar with hover overlay */}
              <div
                className="relative group cursor-pointer"
                onMouseEnter={() => setShowAvatarOverlay(true)}
                onMouseLeave={() => setShowAvatarOverlay(false)}
                onClick={() => fileInputRef.current?.click()}
              >
                <Avatar className="h-28 w-28 border-4 border-orange-200 shadow-lg ring-2 ring-orange-100">
                  <AvatarImage src={avatarPreview || undefined} className="object-cover" />
                  <AvatarFallback className="bg-gradient-to-br from-orange-400 to-orange-600 text-white font-bold text-3xl">
                    {initials}
                  </AvatarFallback>
                </Avatar>

                {/* Hover overlay */}
                <div className={`absolute inset-0 rounded-full bg-black/55 flex flex-col items-center justify-center gap-1 transition-opacity duration-200 ${showAvatarOverlay || uploadingAvatar ? 'opacity-100' : 'opacity-0'}`}>
                  {uploadingAvatar ? (
                    <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <Camera className="w-6 h-6 text-white" />
                      <span className="text-white text-[10px] font-semibold">Change</span>
                    </>
                  )}
                </div>

                {/* Orange camera badge */}
                <div className="absolute -bottom-1 -right-1 w-9 h-9 bg-orange-500 border-2 border-white rounded-full flex items-center justify-center shadow-lg pointer-events-none">
                  <Camera className="w-4 h-4 text-white" />
                </div>
              </div>

              {/* Hidden file input */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/gif,image/webp"
                className="hidden"
                onChange={handleFileChange}
              />

              {/* Action buttons */}
              <div className="flex flex-col gap-2 w-full">
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full text-xs gap-1.5 border-orange-200 text-orange-600 hover:bg-orange-50"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingAvatar}
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload Photo
                </Button>
                {avatarPreview && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full text-xs gap-1.5 border-red-200 text-red-500 hover:bg-red-50"
                    onClick={handleRemoveAvatar}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </Button>
                )}
              </div>

              <p className="text-[10px] text-gray-400 text-center leading-relaxed">
                JPG, PNG, GIF or WebP<br />Max 5 MB
              </p>
            </div>

            {/* ── Profile fields ── */}
            <div className="flex-1 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {([
                  ['Full Name',    'name',    'text'],
                  ['Email',        'email',   'email'],
                  ['Phone',        'phone',   'tel'],
                  ['Company',      'company', 'text'],
                ] as [string, keyof typeof localProfile, string][]).map(([label, field, type]) => (
                  <div key={field}>
                    <label className="text-sm font-semibold text-gray-700 block mb-1">{label}</label>
                    <Input
                      type={type}
                      value={localProfile[field] as string}
                      onChange={e => setLocalProfile(p => ({ ...p, [field]: e.target.value }))}
                    />
                  </div>
                ))}
              </div>
              <Badge className="bg-green-100 text-green-700 border-green-300 border">
                <Check className="h-3 w-3 mr-1" />Verified Account
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Password */}
      <Card className="border-0 shadow-sm bg-white">
        <CardHeader><CardTitle className="text-lg font-semibold">Change Password</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {([
              ['Current Password', 'current'],
              ['New Password',     'newPass'],
              ['Confirm Password', 'confirm'],
            ] as [string, keyof typeof password][]).map(([label, field]) => (
              <div key={field}>
                <label className="text-sm font-semibold text-gray-700 block mb-1">{label}</label>
                <div className="relative">
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={password[field]}
                    onChange={e => setPassword(p => ({ ...p, [field]: e.target.value }))}
                  />
                  {field === 'current' && (
                    <button
                      onClick={() => setShowPassword(p => !p)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
          <Button className="mt-4 bg-orange-500 hover:bg-orange-600 text-white" onClick={handlePasswordChange} disabled={changingPassword}>
            {changingPassword
              ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />Updating...</>
              : <><Shield className="h-4 w-4 mr-2" />Update Password</>
            }
          </Button>
        </CardContent>
      </Card>

      {/* Categories */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {settingsCategories.map((cat, i) => (
          <motion.div key={cat.title} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}>
            <Card
              className="border-0 shadow-sm bg-white hover:shadow-md transition-all cursor-pointer group"
              onClick={() => addToast({ title: cat.title, description: `${cat.title} panel coming soon.`, type: 'info' })}
            >
              <CardContent className="p-5">
                <div className="flex items-start gap-4">
                  <div className={`p-2.5 rounded-xl bg-gradient-to-br ${cat.color} shadow group-hover:scale-110 transition-transform`}>
                    <cat.icon className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900 group-hover:text-orange-600 transition-colors">{cat.title}</h3>
                    <p className="text-sm text-gray-500 mt-0.5">{cat.description}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Quick Settings */}
      <Card className="border-0 shadow-sm bg-white">
        <CardHeader><CardTitle className="text-lg font-semibold">Quick Settings</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Theme */}
            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-100">
              <div className="flex items-center gap-3">
                {theme === 'dark' ? <Moon className="h-5 w-5 text-indigo-500" /> : <Sun className="h-5 w-5 text-yellow-500" />}
                <span className="font-medium text-gray-900 text-sm">{theme === 'dark' ? 'Dark Mode' : 'Light Mode'}</span>
              </div>
              <Button variant="outline" size="sm" onClick={toggleTheme}>
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </Button>
            </div>
            {/* Notifications */}
            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-100">
              <div className="flex items-center gap-3">
                <Bell className="h-5 w-5 text-gray-500" />
                <span className="font-medium text-gray-900 text-sm">Notifications</span>
              </div>
              <button
                onClick={() => { setNotificationsEnabled(p => !p); addToast({ title: notificationsEnabled ? 'Notifications Off' : 'Notifications On', type: 'info' }) }}
                className={`relative w-11 h-6 rounded-full transition-colors ${notificationsEnabled ? 'bg-orange-500' : 'bg-gray-300'}`}
              >
                <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${notificationsEnabled ? 'translate-x-5' : 'translate-x-0'}`} />
              </button>
            </div>
            {/* 2FA */}
            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-100">
              <div className="flex items-center gap-3">
                <Shield className="h-5 w-5 text-gray-500" />
                <span className="font-medium text-gray-900 text-sm">2FA Security</span>
              </div>
              <button
                onClick={() => { setTwoFA(p => !p); addToast({ title: twoFA ? '2FA Disabled' : '2FA Enabled', type: twoFA ? 'warning' : 'success' }) }}
                className={`relative w-11 h-6 rounded-full transition-colors ${twoFA ? 'bg-orange-500' : 'bg-gray-300'}`}
              >
                <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${twoFA ? 'translate-x-5' : 'translate-x-0'}`} />
              </button>
            </div>
          </div>
        </CardContent>
      </Card>

      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  )
}
