import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export function createClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || ''
  const supabaseKey = publishableKey.startsWith('eyJ')
    ? publishableKey
    : (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || publishableKey)

  if (!supabaseUrl || !supabaseKey) {
    throw new Error('Missing Supabase server env vars')
  }

  const cookieStore = cookies()

  return createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options)
          })
        } catch {
          // Server Components cannot set cookies. Middleware/route handlers can.
        }
      },
    },
  })
}
