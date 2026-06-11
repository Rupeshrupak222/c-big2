'use client'

import { useState, useEffect } from 'react'
import { getProfile, type ProfileData } from './profile-store'
import { AUTH_STATE_CHANGED, syncCurrentUserProfile } from './auth'

export function useProfile() {
  const [profile, setProfile] = useState<ProfileData>(getProfile)

  useEffect(() => {
    // Sync on mount (handles SSR hydration)
    setProfile(getProfile())
    syncCurrentUserProfile().catch(() => undefined)

    function onUpdate(e: Event) {
      setProfile((e as CustomEvent<ProfileData>).detail)
    }

    function refreshProfile() {
      setProfile(getProfile())
      syncCurrentUserProfile().catch(() => undefined)
    }

    window.addEventListener('profile-updated', onUpdate)
    window.addEventListener(AUTH_STATE_CHANGED, refreshProfile)
    window.addEventListener('storage', refreshProfile)

    return () => {
      window.removeEventListener('profile-updated', onUpdate)
      window.removeEventListener(AUTH_STATE_CHANGED, refreshProfile)
      window.removeEventListener('storage', refreshProfile)
    }
  }, [])

  return profile
}
