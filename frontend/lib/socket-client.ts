import { io, Socket } from 'socket.io-client'

export function getSocketBase(): string {
  if (typeof window === 'undefined') return ''
  const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL
  if (socketUrl) return socketUrl.replace(/\/+$/, '')

  // In production (e.g. adyapancrm.in), connect to current origin where nginx reverse-proxies /socket.io/ to port 4000
  if (window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
    return window.location.origin
  }

  // Local development: connect to port 4000
  return `${window.location.protocol}//${window.location.hostname}:4000`
}

export function createLeadSocket(): Socket {
  const token = typeof window !== 'undefined' ? localStorage.getItem('crm_access_token') || '' : ''
  return io(getSocketBase(), {
    auth: { token },
    transports: ['websocket', 'polling'],
  })
}
