"use client"

import React, { Suspense, useState } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { CreditCard, CheckCircle2 } from 'lucide-react'
import { openRazorpayCheckout } from '@/src/services/razorpay-checkout'
import { Logo } from '@/components/ui/logo'
import { apiUrl } from '@/lib/api-base'

function RegisterPaymentContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const orderId = searchParams.get('order') || ''
  const enrollmentId = searchParams.get('enrollment') || ''
  const amount = Number(searchParams.get('amount') || '0')
  const studentName = searchParams.get('name') || ''
  const studentEmail = searchParams.get('email') || ''
  const studentPhone = searchParams.get('phone') || ''

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  async function handlePayNow() {
    setError('')

    if (!orderId) {
      setError('Payment order is missing or expired. Please request a new payment link.')
      return
    }

    setLoading(true)
    try {
      const response = await openRazorpayCheckout({
        orderId,
        amount: amount || 2000,
        description: 'Registration Fee - Adyapan',
        prefill: {
          name: studentName,
          email: studentEmail,
          contact: studentPhone,
        },
        notes: { enrollmentId },
      })

      // Verify payment on backend
      const verifyRes = await fetch(apiUrl('/razorpay/verify-payment'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          razorpay_order_id: response.razorpay_order_id,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_signature: response.razorpay_signature,
          enrollmentId,
          amountPaid: amount,
        }),
      })

      const verifyData = await verifyRes.json()
      if (!verifyRes.ok) throw new Error(verifyData.message || 'Payment verification failed')

      setSuccess(true)
      setTimeout(() => router.push('/pay/register/success'), 2000)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Payment failed.'
      if (!message.includes('cancelled')) {
        setError(message)
      }
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <main className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md border border-green-100 shadow-sm bg-white">
          <CardContent className="p-6 text-center space-y-3">
            <div className="mx-auto h-12 w-12 rounded-full bg-emerald-50 flex items-center justify-center">
              <CheckCircle2 className="h-6 w-6 text-emerald-600" />
            </div>
            <h1 className="text-xl font-bold text-gray-900">Payment Successful!</h1>
            <p className="text-sm text-gray-500">Redirecting...</p>
          </CardContent>
        </Card>
      </main>
    )
  }

  const orderMissing = !orderId

  return (
    <main className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-md border border-gray-100 shadow-sm bg-white">
        <CardContent className="p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="h-14 w-14 rounded-xl border border-orange-100 bg-white flex items-center justify-center shadow-sm overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/newlogo.png" alt="Adyapan" className="w-12 h-12 object-contain" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl font-bold text-gray-900">Adyapan Registration</h1>
              <p className="text-sm text-gray-500">Complete your registration payment.</p>
            </div>
          </div>

          {amount > 0 && (
            <div className="rounded-lg bg-orange-50 border border-orange-100 p-3 text-center">
              <p className="text-xs text-gray-500 uppercase font-semibold">Registration Fee</p>
              <p className="text-2xl font-bold text-orange-600">₹{amount.toLocaleString('en-IN')}</p>
            </div>
          )}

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

          {orderMissing ? (
            <p className="text-sm text-red-600 text-center">
              Payment link is invalid or expired. Please request a new link.
            </p>
          ) : (
            <Button
              className="w-full bg-orange-500 hover:bg-orange-600 text-white h-12 text-base font-semibold"
              onClick={handlePayNow}
              disabled={loading}
            >
              <CreditCard className="h-5 w-5 mr-2" />
              {loading ? 'Processing...' : `Pay ₹${amount > 0 ? amount.toLocaleString('en-IN') : ''} Registration Fee`}
            </Button>
          )}

          <p className="text-xs text-gray-400 text-center">Secure payment powered by Razorpay</p>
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
