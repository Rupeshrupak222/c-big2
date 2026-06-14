'use client'

import { useCallback, useEffect, useState } from 'react'
import { hrApi } from '@/lib/hr-api'

export function useHrData<T>(path: string, initialData: T) {
  const [data, setData] = useState<T>(initialData)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setData(await hrApi<T>(path))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load HR data')
    } finally {
      setLoading(false)
    }
  }, [path])

  useEffect(() => {
    void reload()
  }, [reload])

  return { data, setData, loading, error, reload }
}
