/**
 * Next.js Edge Middleware — server-side route protection.
 * Runs before any page is served; checks for a Supabase session cookie.
 * This is a lightweight guard — full role verification still happens
 * client-side and backend-side. This just prevents unauthenticated
 * cold-loads of protected pages (avoids brief flash of protected content).
 */
import { type NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'

// Routes that require authentication
const PROTECTED_PREFIXES = [
  '/admin',
  '/hr',
  '/team-leads',
  '/team-members',
  '/leads',
  '/students',
  '/courses',
  '/sales',
  '/payments',
  '/reports',
  '/notifications',
  '/settings',
  '/employee-dashboard',
  '/tech-team',
]

// Routes always allowed without auth
const PUBLIC_PATHS = ['/login', '/pay', '/verify', '/api/public', '/api/health', '/_next', '/favicon', '/newlogo']

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Always allow public paths
  if (PUBLIC_PATHS.some(p => pathname.startsWith(p)) || pathname === '/') {
    return NextResponse.next()
  }

  // Only guard protected paths
  const isProtected = PROTECTED_PREFIXES.some(p => pathname.startsWith(p))
  if (!isProtected) return NextResponse.next()

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  // If Supabase isn't configured, allow through (dev mode)
  if (!supabaseUrl || !supabaseKey) return NextResponse.next()

  const response = NextResponse.next()

  try {
    const supabase = createServerClient(supabaseUrl, supabaseKey, {
      cookies: {
        getAll() { return request.cookies.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options)
          })
        },
      },
    })

    const { data: { session } } = await supabase.auth.getSession()

    if (!session) {
      const loginUrl = new URL('/login', request.url)
      return NextResponse.redirect(loginUrl)
    }
  } catch {
    // If session check fails, allow through — client-side will handle it
    return response
  }

  return response
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|newlogo.png|login_background.png).*)',
  ],
}
