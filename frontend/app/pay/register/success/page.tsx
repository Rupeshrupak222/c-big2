"use client"

import React from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { CheckCircle2 } from 'lucide-react'
import { Logo } from '@/components/ui/logo'

export default function RegisterPaymentSuccessPage() {
  return (
    <main className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-md border border-gray-100 shadow-sm bg-white">
        <CardContent className="p-6 text-center space-y-3">
          <div className="mx-auto h-16 w-16 rounded-xl border border-orange-100 bg-white flex items-center justify-center shadow-sm overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/newlogo.png" alt="Adyapan" className="w-14 h-14 object-contain" />
          </div>
          <div className="mx-auto h-12 w-12 rounded-full bg-emerald-50 flex items-center justify-center">
            <CheckCircle2 className="h-6 w-6 text-emerald-600" />
          </div>
          <h1 className="text-xl font-bold text-gray-900">Payment Successful!</h1>
          <p className="text-sm text-gray-500">
            Your registration payment has been verified and recorded successfully.
          </p>
        </CardContent>
      </Card>
    </main>
  )
}
