'use client'

/**
 * Simple profile store using localStorage + custom events.
 * Components subscribe via the 'profile-updated' window event.
 */

const AVATAR_KEY = 'crm_avatar'
const PROFILE_KEY = 'crm_profile'
const TEAM_LEAD_AVATAR =
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=160&h=160&fit=crop&crop=face'

export interface ProfileData {
  name: string
  email: string
  phone: string
  company: string
  avatarUrl: string
  employeeId?: string
  designation?: string
}

export const DEFAULT_ADMIN_PROFILE: ProfileData = {
  name: 'Admin User',
  email: 'rupeshrupak609@gmail.com',
  phone: '+91 9876500000',
  company: 'Adyapan EdTech',
  avatarUrl: '',
}

export const DEFAULT_TEAM_LEAD_PROFILE: ProfileData = {
  name: 'Team Lead',
  email: '',
  phone: '',
  company: 'Assigned Team',
  avatarUrl: TEAM_LEAD_AVATAR,
}

export const DEFAULT_PROFILE = DEFAULT_ADMIN_PROFILE

function getRole(): 'admin' | 'teamlead' {
  if (typeof window === 'undefined') return 'admin'
  return localStorage.getItem('crm_login_role') === 'teamlead' ? 'teamlead' : 'admin'
}

function getDefaultProfile(): ProfileData {
  return getRole() === 'teamlead' ? DEFAULT_TEAM_LEAD_PROFILE : DEFAULT_ADMIN_PROFILE
}

function getProfileKey(): string {
  return `${PROFILE_KEY}_${getRole()}`
}

export function getProfile(): ProfileData {
  if (typeof window === 'undefined') return DEFAULT_ADMIN_PROFILE
  const defaultProfile = getDefaultProfile()

  try {
    const raw = localStorage.getItem(getProfileKey())
    return raw ? { ...defaultProfile, ...JSON.parse(raw) } : defaultProfile
  } catch {
    return defaultProfile
  }
}

export function saveProfile(data: Partial<ProfileData>): void {
  if (typeof window === 'undefined') return
  const current = getProfile()
  const updated = { ...current, ...data }
  localStorage.setItem(getProfileKey(), JSON.stringify(updated))
  window.dispatchEvent(new CustomEvent('profile-updated', { detail: updated }))
}

export function saveAvatar(dataUrl: string): void {
  saveProfile({ avatarUrl: dataUrl })
}

export function getAvatar(): string {
  return getProfile().avatarUrl
}
