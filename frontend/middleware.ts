import { NextResponse, type NextRequest } from 'next/server'

/**
 * Server-side route protection middleware.
 * Verifies local JWT session cookie exists before allowing access to protected pages.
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
  '/display',
  '/get-started',
]

function isPublicPath(pathname: string): boolean {
  // Exact match or starts with a public path prefix
  return PUBLIC_PATHS.some(p => pathname === p || pathname.startsWith(p + '/'))
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Skip auth check for public pages, API routes, and static files
  const isStaticAudio = /\.(mp3|wav)$/i.test(pathname)
  if (isPublicPath(pathname) || pathname.startsWith('/api/') || isStaticAudio) {
    return NextResponse.next()
  }

  // Check if our custom JWT cookie exists
  const token = request.cookies.get('crm_access_token')?.value

  if (!token) {
    // No session — redirect to login
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('redirect', pathname)
    return NextResponse.redirect(loginUrl)
  }

  // Add security headers to all protected page responses
  const response = NextResponse.next()
  response.headers.set('X-Frame-Options', 'DENY')
  response.headers.set('X-Content-Type-Options', 'nosniff')

  return response
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|woff|woff2|ttf)).*)',
  ],
}
