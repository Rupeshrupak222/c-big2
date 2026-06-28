import { NextResponse, type NextRequest } from 'next/server'

/**
 * Minimal middleware — only handles static/API pass-through.
 * Full auth protection is handled client-side in AppLayout + layout.tsx files.
 * 
 * Keeping middleware lightweight avoids SSR crashes from Supabase key mismatches.
 */
export function middleware(request: NextRequest) {
  return NextResponse.next()
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js)).*)',
  ],
}
