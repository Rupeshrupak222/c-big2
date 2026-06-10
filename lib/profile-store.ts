'use client'

/**
 * Simple profile store using localStorage + custom events.
 * Components subscribe via the 'profile-updated' window event.
 */

const AVATAR_KEY = 'crm_avatar'
const PROFILE_KEY = 'crm_profile'

export interface ProfileData {
  name: string
  email: string
  phone: string
  company: string
  avatarUrl: string
}

export const DEFAULT_PROFILE: ProfileData = {
  name: 'Admin User',
  email: 'admin@adyapan.com',
  phone: '+91 9876500000',
  company: 'Adyapan EdTech',
  avatarUrl: '',
}

export function getProfile(): ProfileData {
  if (typeof window === 'undefined') return DEFAULT_PROFILE
  try {
    const raw = localStorage.getItem(PROFILE_KEY)
    return raw ? { ...DEFAULT_PROFILE, ...JSON.parse(raw) } : DEFAULT_PROFILE
  } catch {
    return DEFAULT_PROFILE
  }
}

export function saveProfile(data: Partial<ProfileData>): void {
  if (typeof window === 'undefined') return
  const current = getProfile()
  const updated = { ...current, ...data }
  localStorage.setItem(PROFILE_KEY, JSON.stringify(updated))
  window.dispatchEvent(new CustomEvent('profile-updated', { detail: updated }))
}

export function saveAvatar(dataUrl: string): void {
  saveProfile({ avatarUrl: dataUrl })
}

export function getAvatar(): string {
  return getProfile().avatarUrl
}
