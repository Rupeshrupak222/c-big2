import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

/**
 * Next.js middleware — server-side route protection.
 *
 * Runs on every matched request BEFORE the page renders.
 * If the user has no valid Supabase session, they are redirected to /login.
 *
 * This is a first line of defence. The client-side AppLayout also performs
 * role-based verification via the backend /auth/me endpoint.
 */

// Routes that require an authenticated session
const PROTECTED_PREFIXES = [
  '/admin',
  '/hr',
  '/team-leads',
  '/team-members',
  '/employee-dashboard',
  '/tech-team',
  '/dashboard',
  '/students',
  '/courses',
  '/sales',
  '/payments',
  '/leads',
  '/reports',
  '/notifications',
  '/attendance',
  '/leaves',
  '/payroll',
  '/documents',
  '/announcements',
  '/settings',
  '/pay',
]

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(prefix => pathname === prefix || pathname.startsWith(prefix + '/'))
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname

  // Skip middleware for public routes, static files, and API proxied routes
  if (
    !isProtectedPath(pathname) ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.includes('.')
  ) {
    return NextResponse.next()
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

  // If Supabase is not configured, fall through to client-side auth
  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.next()
  }

  let response = NextResponse.next({ request })

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        )
      },
    },
  })

  // Refresh session if expired — required for Server Components
  const { data: { session } } = await supabase.auth.getSession()

  if (!session) {
    const loginUrl = new URL('/login', request.url)
    return NextResponse.redirect(loginUrl)
  }

  return response
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization)
     * - favicon.ico, public files with extensions
     * - /api routes (proxied to backend)
     * - /login (auth page itself)
     */
    '/((?!_next/static|_next/image|favicon|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js)|api|login).*)',
  ],
}
