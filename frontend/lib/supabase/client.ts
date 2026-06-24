import { createBrowserClient } from '@supabase/ssr'

let _client: ReturnType<typeof createBrowserClient> | null = null

export function createClient() {
  if (_client) return _client

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || ''
  const supabaseKey = publishableKey.startsWith('eyJ')
    ? publishableKey
    : (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || publishableKey)

  if (!supabaseUrl || !supabaseKey) {
    // Return a dummy client instead of crashing — auth calls will fail gracefully
    // rather than bringing down the whole app. Real error surfaces at login.
    console.warn('[supabase/client] Missing env vars — running in offline mode')
    _client = createBrowserClient(
      'https://placeholder.supabase.co',
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiJ9.placeholder'
    )
    return _client
  }

  _client = createBrowserClient(supabaseUrl, supabaseKey)
  return _client
}
