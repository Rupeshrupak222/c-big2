import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Sales Display - Adyapan',
  description: 'Live sales display for Smart TV',
}

export default function DisplayLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
