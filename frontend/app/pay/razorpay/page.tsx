"use client"

import React, { Suspense, useState } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { CreditCard, CheckCircle2 } from 'lucide-react'
import { openRazorpayCheckout } from '@/src/services/razorpay-checkout'
import { apiUrl } from '@/lib/api-base'

function RazorpayPaymentContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const orderId = searchParams.get('order') || ''
  const enrollmentId = searchParams.get('enrollment') || ''
  const amount = Number(searchParams.get('amount') || '0')
  const studentName = searchParams.get('name') || ''
  const studentEmail = searchParams.get('email') || ''
  const studentPhone = searchParams.get('phone') || ''
  const courseName = searchParams.get('course') || 'Course Fee'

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
      // Open Razorpay checkout — amount is bound to the order server-side
      const response = await openRazorpayCheckout({
        orderId,
        description: `Registration - ${courseName}`,
        prefill: {
          name: studentName,
          email: studentEmail,
          contact: studentPhone,
        },
        notes: { enrollmentId },
      })

      // Verify payment on backend (recorded amount derived from the order server-side)
      const verifyRes = await fetch(apiUrl('/razorpay/verify-payment'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          razorpay_order_id: response.razorpay_order_id,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_signature: response.razorpay_signature,
          enrollmentId,
        }),
      })

      const verifyData = await verifyRes.json()
      if (!verifyRes.ok) throw new Error(verifyData.message || 'Payment verification failed')

      setSuccess(true)
      // Redirect to success page after 2 seconds
      setTimeout(() => router.push('/pay/razorpay/success'), 2000)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Payment failed. Please try again.'
      if (!message.includes('cancelled')) {
        setError(message)
      }
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-green-50 to-white flex items-center justify-center p-4">
        <Card className="w-full max-w-md border border-green-100 shadow-sm bg-white">
          <CardContent className="p-6 text-center space-y-4">
            <div className="mx-auto h-14 w-14 rounded-full bg-green-100 flex items-center justify-center">
              <CheckCircle2 className="h-8 w-8 text-green-600" />
            </div>
            <h1 className="text-xl font-bold text-gray-900">Payment Successful!</h1>
            <p className="text-sm text-gray-600">Your payment has been verified and recorded.</p>
          </CardContent>
        </Card>
      </main>
    )
  }

  const orderMissing = !orderId

  return (
    <main className="min-h-screen bg-gradient-to-b from-orange-50 to-white flex items-center justify-center p-4">
      <Card className="w-full max-w-md border border-gray-100 shadow-lg bg-white">
        <CardContent className="p-6 space-y-5">
          <div className="text-center">
            <div className="h-14 w-14 rounded-xl bg-orange-100 flex items-center justify-center mx-auto mb-3">
              <CreditCard className="h-7 w-7 text-orange-600" />
            </div>
            <h1 className="text-xl font-bold text-gray-900">Adyapan Registration</h1>
            <p className="text-sm text-gray-500 mt-1">Complete your payment securely</p>
          </div>

          {amount > 0 && (
            <div className="rounded-lg bg-orange-50 border border-orange-100 p-4 text-center">
              <p className="text-xs text-gray-500 uppercase font-semibold">Amount to Pay</p>
              <p className="text-2xl font-bold text-orange-600 mt-1">₹{amount.toLocaleString('en-IN')}</p>
              {courseName && <p className="text-xs text-gray-500 mt-1">{courseName}</p>}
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
              {loading ? 'Processing...' : `Pay ₹${amount.toLocaleString('en-IN')}`}
            </Button>
          )}

          <p className="text-xs text-gray-400 text-center">
            Secure payment powered by Razorpay
          </p>
        </CardContent>
      </Card>
    </main>
  )
}

export default function RazorpayPaymentPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-gradient-to-b from-orange-50 to-white" />}>
      <RazorpayPaymentContent />
    </Suspense>
  )
}
