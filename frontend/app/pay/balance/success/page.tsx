"use client"

import React from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { CheckCircle2 } from 'lucide-react'

export default function BalancePaymentSuccessPage() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-green-50 to-white flex items-center justify-center p-4">
      <Card className="w-full max-w-md border border-green-100 shadow-sm bg-white">
        <CardContent className="p-6 text-center space-y-4">
          <div className="mx-auto h-14 w-14 rounded-full bg-green-100 flex items-center justify-center">
            <CheckCircle2 className="h-8 w-8 text-green-600" />
          </div>
          <h1 className="text-xl font-bold text-gray-900">Payment Successful!</h1>
          <p className="text-sm text-gray-600">
            Your balance payment has been submitted successfully.
          </p>
          <p className="text-xs text-gray-400">
            Your enrollment status will be updated automatically once Cashfree confirms the payment.
            You will receive a confirmation shortly.
          </p>
        </CardContent>
      </Card>
    </main>
  )
}
