'use client'

import { useCallback, useEffect, useState } from 'react'
import { hrFoundationApi } from '@/lib/hr-foundation-api'
import { sanitizeErrorMessage } from '@/lib/api-error'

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
      setError(sanitizeErrorMessage(err, 'Unable to load HR data. Please try again.'))
    } finally {
      setLoading(false)
    }
  }, [path])

  useEffect(() => {
    void reload()
  }, [reload])

  return { data, loading, error, reload }
}
