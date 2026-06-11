export const API = {
  AUTH: {
    LOGIN: '/auth/login',
    LOGOUT: '/auth/logout',
    REFRESH: '/auth/refresh',
    ME: '/auth/me',
    PASSWORD: '/auth/password',
  },
  STUDENTS: {
    BASE: '/students',
    BY_ID: (id: string) => `/students/${id}`,
    ENROLL: (id: string) => `/students/${id}/enroll`,
  },
  LEADS: {
    BASE: '/leads',
    BY_ID: (id: string) => `/leads/${id}`,
    STATUS: (id: string) => `/leads/${id}/status`,
    ASSIGN: (id: string) => `/leads/${id}/assign`,
  },
  SALES: {
    BASE: '/sales',
    BY_ID: (id: string) => `/sales/${id}`,
    SUMMARY: '/sales/summary',
  },
  PAYMENTS: {
    BASE: '/payments',
    BY_ID: (id: string) => `/payments/${id}`,
    CREATE_ORDER: '/cashfree/create-order',
    VERIFY: '/cashfree/verify-payment',
    WEBHOOK: '/cashfree/webhook',
    REMIND: (id: string) => `/payments/${id}/remind`,
    MARK_PAID: (id: string) => `/payments/${id}/mark-paid`,
  },
  REPORTS: {
    REVENUE: '/reports/revenue',
    SALES: '/reports/sales',
    STUDENTS: '/reports/students',
    COURSES: '/reports/courses',
  },
} as const
