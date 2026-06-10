'use client'

import { useState, useEffect } from 'react'
import { getProfile, type ProfileData } from './profile-store'

export function useProfile() {
  const [profile, setProfile] = useState<ProfileData>(getProfile)

  useEffect(() => {
    // Sync on mount (handles SSR hydration)
    setProfile(getProfile())

    function onUpdate(e: Event) {
      setProfile((e as CustomEvent<ProfileData>).detail)
    }
    window.addEventListener('profile-updated', onUpdate)
    return () => window.removeEventListener('profile-updated', onUpdate)
  }, [])

  return profile
}
