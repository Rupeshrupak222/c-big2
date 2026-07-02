import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'

/**
 * Server-side route protection middleware.
 * Verifies Supabase session exists before allowing access to protected pages.
 * Redirects unauthenticated users to /login.
 */

// Pages that don't require authentication
const PUBLIC_PATHS = [
  '/',
  '/login',
  '/privacy-policy',
  '/terms-of-use',
  '/contact-support',
  '/pay',
  '/verify',
]

function isPublicPath(pathname: string): boolean {
  // Exact match or starts with a public path prefix
  return PUBLIC_PATHS.some(p => pathname === p || pathname.startsWith(p + '/'))
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Skip auth check for public pages, API routes, and static files
  if (isPublicPath(pathname) || pathname.startsWith('/api/')) {
    return NextResponse.next()
  }

  // Check if Supabase is configured
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || ''
  const supabaseKey = publishableKey.startsWith('eyJ')
    ? publishableKey
    : (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || publishableKey)

  if (!supabaseUrl || !supabaseKey) {
    // Supabase not configured — allow through (dev mode)
    return NextResponse.next()
  }

  // Create a Supabase client that reads cookies from the request
  let response = NextResponse.next({ request })

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          request.cookies.set(name, value)
        })
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options)
        })
      },
    },
  })

  // Check for a valid session using getUser (verifies against Supabase backend and auto-refreshes if needed)
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    // No session — redirect to login
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('redirect', pathname)
    const redirectResponse = NextResponse.redirect(loginUrl)

    // Copy cookies from our updated response (which may clear/update session cookies)
    response.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie)
    })

    return redirectResponse
  }

  // Add security headers to all protected page responses
  response.headers.set('X-Frame-Options', 'DENY')
  response.headers.set('X-Content-Type-Options', 'nosniff')

  return response
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|woff|woff2|ttf)).*)',
  ],
}
