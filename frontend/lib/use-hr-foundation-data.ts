'use client'

import { useCallback, useEffect, useState } from 'react'
import { hrFoundationApi } from '@/lib/hr-foundation-api'

export function useHrFoundationData<T>(path: string, initialData: T) {
  const [data, setData] = useState(initialData)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setData(await hrFoundationApi<T>(path))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load HR data')
    } finally {
      setLoading(false)
    }
  }, [path])

  useEffect(() => {
    void reload()
  }, [reload])

  return { data, loading, error, reload }
}
