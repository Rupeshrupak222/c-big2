const configuredApiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, '')

export function apiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`

  if (configuredApiBase) {
    return `${configuredApiBase}${normalizedPath}`
  }

  if (typeof window !== 'undefined') {
    return `${window.location.protocol}//${window.location.hostname}:4000/api${normalizedPath}`
  }

  return `http://localhost:4000/api${normalizedPath}`
}
