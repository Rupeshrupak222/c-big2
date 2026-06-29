"use client"

import React, { Suspense, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { CreditCard, CheckCircle2, XCircle, Clock, AlertTriangle } from 'lucide-react'
import { openCashfreeCheckout } from '@/src/services/cashfree-checkout'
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
  cashfreeOrderId?: string
  expiresAt?: string
  paidAt?: string
}

function BalancePaymentContent() {
  const params = useParams()
  const linkId = params.linkId as string
  const [linkData, setLinkData] = useState<LinkData | null>(null)
  const [loading, setLoading] = useState(true)
  const [paying, setPaying] = useState(false)
  const [error, setError] = useState('')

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
    } catch (err) {
      setError('Unable to load payment details. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  async function handlePayNow() {
    if (!linkData?.paymentSessionId) {
      setError('Payment session is missing or expired.')
      return
    }

    setPaying(true)
    setError('')
    try {
      await openCashfreeCheckout({
        paymentSessionId: linkData.paymentSessionId,
        redirectTarget: '_self',
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open payment checkout.')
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

  // Error states
  if (!linkData || (!linkData.success && !linkData.expired && !linkData.alreadyPaid && !linkData.cancelled)) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-orange-50 to-white flex items-center justify-center p-4">
        <Card className="w-full max-w-md border border-red-100 shadow-sm bg-white">
          <CardContent className="p-6 text-center space-y-4">
            <XCircle className="h-12 w-12 text-red-400 mx-auto" />
            <h1 className="text-lg font-bold text-gray-900">Payment Link Not Found</h1>
            <p className="text-sm text-gray-600">
              {linkData?.message || error || 'This payment link is invalid or has been removed.'}
            </p>
            <p className="text-xs text-gray-400">Please contact your counselor for a new link.</p>
          </CardContent>
        </Card>
      </main>
    )
  }

  // Already paid
  if (linkData.alreadyPaid) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-green-50 to-white flex items-center justify-center p-4">
        <Card className="w-full max-w-md border border-green-100 shadow-sm bg-white">
          <CardContent className="p-6 text-center space-y-4">
            <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto" />
            <h1 className="text-lg font-bold text-gray-900">Payment Already Completed</h1>
            <p className="text-sm text-gray-600">{linkData.message}</p>
            {linkData.paidAt && (
              <p className="text-xs text-gray-400">
                Paid on: {new Date(linkData.paidAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
            )}
          </CardContent>
        </Card>
      </main>
    )
  }

  // Expired
  if (linkData.expired) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-yellow-50 to-white flex items-center justify-center p-4">
        <Card className="w-full max-w-md border border-yellow-100 shadow-sm bg-white">
          <CardContent className="p-6 text-center space-y-4">
            <Clock className="h-12 w-12 text-yellow-500 mx-auto" />
            <h1 className="text-lg font-bold text-gray-900">Link Expired</h1>
            <p className="text-sm text-gray-600">{linkData.message}</p>
            <p className="text-xs text-gray-400">Request a new payment link from your counselor.</p>
          </CardContent>
        </Card>
      </main>
    )
  }

  // Cancelled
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

  // Active payment link — show payment details and Pay button
  return (
    <main className="min-h-screen bg-gradient-to-b from-orange-50 to-white flex items-center justify-center p-4">
      <Card className="w-full max-w-md border border-gray-100 shadow-lg bg-white">
        <CardContent className="p-6 space-y-5">
          {/* Header */}
          <div className="text-center">
            <div className="h-14 w-14 rounded-xl bg-orange-100 flex items-center justify-center mx-auto mb-3">
              <CreditCard className="h-7 w-7 text-orange-600" />
            </div>
            <h1 className="text-xl font-bold text-gray-900">Balance Payment</h1>
            <p className="text-sm text-gray-500 mt-1">Complete your remaining course fee payment</p>
          </div>

          {/* Student Info */}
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

          {/* Fee Breakdown */}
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

          {/* Expiry Notice */}
          {linkData.expiresAt && (
            <p className="text-xs text-gray-400 text-center">
              Link valid till: {new Date(linkData.expiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
            </p>
          )}

          {/* Error */}
          {error && (
            <div className="rounded-lg border border-red-100 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {/* Pay Button */}
          <Button
            className="w-full bg-orange-500 hover:bg-orange-600 text-white h-12 text-base font-semibold"
            onClick={handlePayNow}
            disabled={paying}
          >
            <CreditCard className="h-5 w-5 mr-2" />
            {paying ? 'Opening Checkout...' : `Pay ${formatCurrency(linkData.amount || 0)}`}
          </Button>

          <p className="text-xs text-gray-400 text-center">
            Secure payment powered by Cashfree
          </p>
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
