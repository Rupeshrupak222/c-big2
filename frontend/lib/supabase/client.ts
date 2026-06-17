import { createBrowserClient } from '@supabase/ssr'

let _client: ReturnType<typeof createBrowserClient> | null = null

export function createClient() {
  if (_client) return _client

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  // @supabase/ssr requires the JWT anon key (starts with "eyJ").
  // Fall back to NEXT_PUBLIC_SUPABASE_ANON_KEY if the publishable key is not a JWT.
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? ''
  const supabaseKey = publishableKey.startsWith('eyJ')
    ? publishableKey
    : (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '')

  if (!supabaseUrl || !supabaseKey) {
    throw new Error('Missing Supabase browser env vars')
  }

  _client = createBrowserClient(supabaseUrl, supabaseKey)
  return _client
}
