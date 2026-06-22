"use client"
import React, { useState, useRef } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { ToastContainer, useToast } from '@/components/ui/toast'
import { Save, Camera, Shield, Eye, EyeOff, Bell } from 'lucide-react'
import { TL_PROFILE } from '@/data/team-lead-data'
import { authFetch } from '@/lib/auth'

export function TLSettings() {
  const { toasts, addToast, removeToast } = useToast()
  const [profile, setProfile] = useState({ name: TL_PROFILE.name, email: TL_PROFILE.email, phone: '+91 9876543000' })
  const [password, setPassword] = useState({ current: '', newPass: '', confirm: '' })
  const [showPw, setShowPw] = useState(false)
  const [avatar, setAvatar] = useState(TL_PROFILE.avatar)
  const [saving, setSaving] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  function handleAvatar(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]; if (!file) return
    const reader = new FileReader()
    reader.onload = ev => { setAvatar(ev.target?.result as string); addToast({ title: 'Photo Updated', type: 'success' }) }
    reader.readAsDataURL(file)
  }

  async function handleSave() {
    if (!profile.name) { addToast({ title: 'Name required', type: 'error' }); return }
    setSaving(true); await new Promise(r => setTimeout(r, 800)); setSaving(false)
    addToast({ title: 'Settings Saved', type: 'success' })
  }

  const [changingPw, setChangingPw] = useState(false)

  async function handlePw() {
    if (!password.current) { addToast({ title: 'Enter current password', type: 'error' }); return }
    if (password.newPass.length < 8) { addToast({ title: 'Min 8 characters', type: 'error' }); return }
    if (password.newPass !== password.confirm) { addToast({ title: "Passwords don't match", type: 'error' }); return }

    setChangingPw(true)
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
      addToast({ title: 'Password Updated', description: 'Synced to both CRM and mobile app.', type: 'success' })
    } catch (err) {
      addToast({ title: 'Error', description: err instanceof Error ? err.message : 'Failed to update password', type: 'error' })
    } finally {
      setChangingPw(false)
    }
  }

  return (
    <div className="p-4 sm:p-6 space-y-6 min-h-screen">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">Settings</h1><p className="text-sm text-gray-500 mt-0.5">Update your profile and preferences.</p></div>
        <Button className="bg-orange-500 hover:bg-orange-600 text-white flex-shrink-0" onClick={handleSave} disabled={saving}><Save className="h-4 w-4 mr-2" />{saving ? 'Saving...' : 'Save'}</Button>
      </div>

      <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900"><CardHeader><CardTitle>Profile</CardTitle></CardHeader><CardContent>
        <div className="flex flex-col sm:flex-row items-start gap-6 sm:gap-8">
          <div className="flex flex-col items-center gap-3">
            <div className="relative cursor-pointer group" onClick={() => fileRef.current?.click()}>
              <Avatar className="h-24 w-24 border-4 border-orange-100"><AvatarImage src={avatar} className="object-cover" /><AvatarFallback className="bg-orange-50 text-orange-700 font-bold text-2xl">MV</AvatarFallback></Avatar>
              <div className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"><Camera className="w-6 h-6 text-white" /></div>
            </div>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleAvatar} />
            <p className="text-[10px] text-gray-400">Click to change</p>
          </div>
          <div className="flex-1 grid grid-cols-2 gap-4">
            <div><label className="text-sm font-semibold text-gray-700 block mb-1">Name</label><Input value={profile.name} onChange={e => setProfile(p => ({ ...p, name: e.target.value }))} /></div>
            <div><label className="text-sm font-semibold text-gray-700 block mb-1">Email</label><Input value={profile.email} disabled className="bg-gray-50" /></div>
            <div><label className="text-sm font-semibold text-gray-700 block mb-1">Phone</label><Input value={profile.phone} onChange={e => setProfile(p => ({ ...p, phone: e.target.value }))} /></div>
            <div><label className="text-sm font-semibold text-gray-700 block mb-1">Role</label><Input value="Team Lead" disabled className="bg-gray-50" /></div>
          </div>
        </div>
        <p className="text-xs text-gray-400 mt-4 italic">Role and permissions cannot be changed.</p>
      </CardContent></Card>

      <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900"><CardHeader><CardTitle>Change Password</CardTitle></CardHeader><CardContent>
        <div className="grid grid-cols-3 gap-4">
          {[['Current','current'],['New','newPass'],['Confirm','confirm']].map(([l, f]) => (
            <div key={f}><label className="text-sm font-semibold text-gray-700 block mb-1">{l}</label><div className="relative"><Input type={showPw ? 'text' : 'password'} value={(password as any)[f]} onChange={e => setPassword(p => ({ ...p, [f]: e.target.value }))} />{f === 'current' && <button onClick={() => setShowPw(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">{showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>}</div></div>
          ))}
        </div>
        <Button className="mt-4 bg-orange-500 hover:bg-orange-600 text-white" onClick={handlePw} disabled={changingPw}><Shield className="h-4 w-4 mr-2" />{changingPw ? 'Updating...' : 'Update Password'}</Button>
      </CardContent></Card>

      <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900"><CardHeader><CardTitle>Notifications</CardTitle></CardHeader><CardContent>
        <div className="space-y-3">{['New lead assigned', 'Sale completed', 'Payment received', 'Team member update'].map(item => (<label key={item} className="flex items-center gap-3 cursor-pointer"><input type="checkbox" defaultChecked className="w-4 h-4 accent-orange-500 rounded" /><span className="text-sm text-gray-700">{item}</span></label>))}</div>
      </CardContent></Card>

      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  )
}
