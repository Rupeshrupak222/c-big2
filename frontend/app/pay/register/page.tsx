"use client"

import React, { Suspense, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { CreditCard } from 'lucide-react'
import { openCashfreeCheckout } from '@/src/services/cashfree-checkout'
import { Logo } from '@/components/ui/logo'

function RegisterPaymentContent() {
  const searchParams = useSearchParams()
  const paymentSessionId = searchParams.get('session') || ''
  const orderId = searchParams.get('order') || ''
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handlePayNow() {
    setError('')

    if (!paymentSessionId) {
      setError('Payment session is missing or expired. Please request a new payment link.')
      return
    }

    if (process.env.NODE_ENV === 'development') {
      console.log('[Pay] Starting checkout', { paymentSessionId, orderId })
    }

    setLoading(true)
    try {
      await openCashfreeCheckout({
        paymentSessionId,
        redirectTarget: '_self',
      })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to open payment checkout.'
      if (process.env.NODE_ENV === 'development') {
        console.error('[Pay] Checkout error:', err)
      }
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  const sessionMissing = !paymentSessionId

  return (
    <main className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-md border border-gray-100 shadow-sm bg-white">
        <CardContent className="p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="h-14 w-14 rounded-xl border border-orange-100 bg-white flex items-center justify-center shadow-sm">
              <Logo size={46} priority />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl font-bold text-gray-900">Adyapan Registration</h1>
              <p className="text-sm text-gray-500">Complete your registration payment.</p>
            </div>
          </div>

          {orderId && (
            <div className="rounded-lg bg-gray-50 p-3">
              <p className="text-xs uppercase font-semibold text-gray-400">Order ID</p>
              <p className="text-sm text-gray-800 break-all">{orderId}</p>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-100 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {sessionMissing ? (
            <p className="text-sm text-red-600 text-center">
              Payment link is invalid or expired. Please request a new link.
            </p>
          ) : (
            <Button
              className="w-full bg-orange-500 hover:bg-orange-600 text-white"
              onClick={handlePayNow}
              disabled={loading}
            >
              <CreditCard className="h-4 w-4 mr-2" />
              {loading ? 'Opening Checkout...' : 'Pay Registration Fee'}
            </Button>
          )}
        </CardContent>
      </Card>
    </main>
  )
}

export default function RegisterPaymentPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-gray-50" />}>
      <RegisterPaymentContent />
    </Suspense>
  )
}
