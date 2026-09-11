"use client"

import React, { Suspense, useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { CreditCard, CheckCircle2, XCircle, Clock, AlertTriangle } from 'lucide-react'
import { openRazorpayCheckout } from '@/src/services/razorpay-checkout'
import { apiUrl } from '@/lib/api-base'

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

type LinkData = {
  success: boolean
  expired?: boolean
  alreadyPaid?: boolean
  cancelled?: boolean
  message?: string
  linkId?: string
  amount?: number
  studentName?: string
  courseName?: string
  coursePrice?: number
  totalCourseFee?: number
  paidAmount?: number
  pendingAmount?: number
  paymentSessionId?: string
  razorpayOrderId?: string
  cashfreeOrderId?: string
  expiresAt?: string
  paidAt?: string
}

function BalancePaymentContent() {
  const params = useParams()
  const router = useRouter()
  const linkId = params.linkId as string
  const [linkData, setLinkData] = useState<LinkData | null>(null)
  const [loading, setLoading] = useState(true)
  const [paying, setPaying] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    if (!linkId) return
    fetchLinkData()
  }, [linkId])

  async function fetchLinkData() {
    setLoading(true)
    setError('')
    try {
      const response = await fetch(apiUrl(`/public/payment-link/${linkId}`))
      const data = await response.json()
      setLinkData(data)
    } catch {
      setError('Unable to load payment details. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  async function handlePayNow() {
    const orderId = linkData?.razorpayOrderId || linkData?.cashfreeOrderId
    if (!orderId) {
      setError('Payment order is missing or expired.')
      return
    }

    setPaying(true)
    setError('')
    try {
      const response = await openRazorpayCheckout({
        orderId, // amount is bound to the order server-side
        description: `Balance Payment - ${linkData?.courseName || 'Course Fee'}`,
        prefill: {
          name: linkData?.studentName || '',
        },
      })

      // Verify payment (recorded amount derived from the order server-side)
      const verifyRes = await fetch(apiUrl('/razorpay/verify-payment'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          razorpay_order_id: response.razorpay_order_id,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_signature: response.razorpay_signature,
          enrollmentId: linkData?.linkId, // will be resolved by backend via order notes
        }),
      })

      const verifyData = await verifyRes.json()
      if (!verifyRes.ok) throw new Error(verifyData.message || 'Payment verification failed')

      setSuccess(true)
      setTimeout(() => router.push('/pay/balance/success'), 2000)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Payment failed.'
      if (!message.includes('cancelled')) {
        setError(message)
      }
    } finally {
      setPaying(false)
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-orange-50 to-white flex items-center justify-center p-4">
        <Card className="w-full max-w-md border border-gray-100 shadow-sm bg-white">
          <CardContent className="p-6 text-center">
            <div className="animate-pulse space-y-3">
              <div className="h-4 bg-gray-200 rounded w-2/3 mx-auto" />
              <div className="h-4 bg-gray-200 rounded w-1/2 mx-auto" />
            </div>
            <p className="text-gray-500 mt-4 text-sm">Loading payment details...</p>
          </CardContent>
        </Card>
      </main>
    )
  }

  if (success) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-green-50 to-white flex items-center justify-center p-4">
        <Card className="w-full max-w-md border border-green-100 shadow-sm bg-white">
          <CardContent className="p-6 text-center space-y-4">
            <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto" />
            <h1 className="text-lg font-bold text-gray-900">Payment Successful!</h1>
            <p className="text-sm text-gray-600">Your balance payment has been recorded.</p>
          </CardContent>
        </Card>
      </main>
    )
  }

  if (!linkData || (!linkData.success && !linkData.expired && !linkData.alreadyPaid && !linkData.cancelled)) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-orange-50 to-white flex items-center justify-center p-4">
        <Card className="w-full max-w-md border border-red-100 shadow-sm bg-white">
          <CardContent className="p-6 text-center space-y-4">
            <XCircle className="h-12 w-12 text-red-400 mx-auto" />
            <h1 className="text-lg font-bold text-gray-900">Payment Link Not Found</h1>
            <p className="text-sm text-gray-600">{linkData?.message || error || 'This payment link is invalid.'}</p>
          </CardContent>
        </Card>
      </main>
    )
  }

  if (linkData.alreadyPaid) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-green-50 to-white flex items-center justify-center p-4">
        <Card className="w-full max-w-md border border-green-100 shadow-sm bg-white">
          <CardContent className="p-6 text-center space-y-4">
            <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto" />
            <h1 className="text-lg font-bold text-gray-900">Payment Already Completed</h1>
            <p className="text-sm text-gray-600">{linkData.message}</p>
          </CardContent>
        </Card>
      </main>
    )
  }

  if (linkData.expired) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-yellow-50 to-white flex items-center justify-center p-4">
        <Card className="w-full max-w-md border border-yellow-100 shadow-sm bg-white">
          <CardContent className="p-6 text-center space-y-4">
            <Clock className="h-12 w-12 text-yellow-500 mx-auto" />
            <h1 className="text-lg font-bold text-gray-900">Link Expired</h1>
            <p className="text-sm text-gray-600">{linkData.message}</p>
          </CardContent>
        </Card>
      </main>
    )
  }

  if (linkData.cancelled) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-gray-50 to-white flex items-center justify-center p-4">
        <Card className="w-full max-w-md border border-gray-200 shadow-sm bg-white">
          <CardContent className="p-6 text-center space-y-4">
            <AlertTriangle className="h-12 w-12 text-gray-400 mx-auto" />
            <h1 className="text-lg font-bold text-gray-900">Link Cancelled</h1>
            <p className="text-sm text-gray-600">{linkData.message}</p>
          </CardContent>
        </Card>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-orange-50 to-white flex items-center justify-center p-4">
      <Card className="w-full max-w-md border border-gray-100 shadow-lg bg-white">
        <CardContent className="p-6 space-y-5">
          <div className="text-center">
            <div className="h-14 w-14 rounded-xl bg-orange-100 flex items-center justify-center mx-auto mb-3 overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/newlogo.png" alt="Adyapan" className="w-12 h-12 object-contain" />
            </div>
            <h1 className="text-xl font-bold text-gray-900">Balance Payment</h1>
            <p className="text-sm text-gray-500 mt-1">Complete your remaining course fee</p>
          </div>

          <div className="rounded-lg bg-gray-50 p-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Student</span>
              <span className="font-medium text-gray-900">{linkData.studentName}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Course</span>
              <span className="font-medium text-gray-900">{linkData.courseName}</span>
            </div>
          </div>

          <div className="rounded-lg border border-orange-100 bg-orange-50/50 p-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Total Course Fee</span>
              <span className="font-semibold text-gray-900">{formatCurrency(linkData.totalCourseFee || 0)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Amount Paid</span>
              <span className="font-semibold text-green-600">{formatCurrency(linkData.paidAmount || 0)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Total Pending</span>
              <span className="font-semibold text-yellow-600">{formatCurrency(linkData.pendingAmount || 0)}</span>
            </div>
            <hr className="border-orange-200" />
            <div className="flex justify-between">
              <span className="text-sm font-bold text-gray-900">Pay Now</span>
              <span className="text-lg font-bold text-orange-600">{formatCurrency(linkData.amount || 0)}</span>
            </div>
          </div>

          {linkData.expiresAt && (
            <p className="text-xs text-gray-400 text-center">
              Link valid till: {new Date(linkData.expiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
            </p>
          )}

          {error && (
            <div className="rounded-lg border border-red-100 bg-red-50 p-3 text-sm text-red-700">{error}</div>
          )}

          <Button
            className="w-full bg-orange-500 hover:bg-orange-600 text-white h-12 text-base font-semibold"
            onClick={handlePayNow}
            disabled={paying}
          >
            <CreditCard className="h-5 w-5 mr-2" />
            {paying ? 'Processing...' : `Pay ${formatCurrency(linkData.amount || 0)}`}
          </Button>

          <p className="text-xs text-gray-400 text-center">Secure payment powered by Razorpay</p>
        </CardContent>
      </Card>
    </main>
  )
}

export default function BalancePaymentPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-gradient-to-b from-orange-50 to-white" />}>
      <BalancePaymentContent />
    </Suspense>
  )
}
