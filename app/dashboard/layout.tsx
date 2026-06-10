export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // The layout is now handled by AppLayout in the root layout
  return <>{children}</>
}