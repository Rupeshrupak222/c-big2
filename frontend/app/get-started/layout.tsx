import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Get Started - ADYAPAN Registration',
  description: 'Complete your registration with ADYAPAN Edutech',
}

export default function GetStartedLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
