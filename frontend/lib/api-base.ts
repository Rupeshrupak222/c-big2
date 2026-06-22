const configuredApiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, '')

export function apiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`

  if (configuredApiBase) {
    return `${configuredApiBase}${normalizedPath}`
  }

  // Route browser calls through Next.js. This avoids binding the UI to a
  // particular LAN address and lets the proxy reach the backend locally.
  return `/api${normalizedPath}`
}
