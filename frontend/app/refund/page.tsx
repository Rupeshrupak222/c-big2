import Link from 'next/link'
import { RefreshCw, ArrowLeft } from 'lucide-react'

export const metadata = {
  title: 'Refund & Cancellation Policy — Adyapan',
  description: 'Refund and cancellation policy for SR\'s Adyapan Edutech Pvt. Ltd. course fee payments.',
}

const sections = [
  {
    title: '1. Overview',
    items: [
      'This Refund & Cancellation Policy applies to course fee payments made to SR\'s Adyapan Edutech Pvt. Ltd. ("Adyapan") through the Adyapan CRM payment portal.',
      'Payments are processed securely via Razorpay Payments, a PCI-DSS compliant payment gateway.',
      'By completing a payment, the student or their guardian agrees to the terms set out in this policy.',
    ],
  },
  {
    title: '2. Cancellation Policy',
    items: [
      'Cancellation requests must be submitted in writing to support@adyapan.com within 7 days of the payment date.',
      'Cancellations requested after 7 days of payment may not be eligible for a refund at Adyapan\'s discretion.',
      'If a student has already accessed course materials, attended sessions, or received study resources, a cancellation fee may be applied.',
      'Course seat cancellations for upcoming batches that have not yet commenced will be reviewed on a case-by-case basis.',
    ],
  },
  {
    title: '3. Refund Eligibility',
    items: [
      'Full Refund: A full refund is issued if the cancellation request is received within 7 days of payment and the course has not yet commenced.',
      'Partial Refund: If the course has commenced but less than 20% of the content has been delivered, a partial refund of up to 50% of the fee paid may be considered.',
      'No Refund: No refund is issued once more than 20% of the course content has been delivered, or if the student has received study materials, login access, or certificates.',
      'Technical Failures: In the event of a failed or duplicate payment due to a technical error, a full refund will be processed within 5–7 business days.',
    ],
  },
  {
    title: '4. Refund Process',
    items: [
      'To initiate a refund, email support@adyapan.com with your full name, enrolled course, payment date, payment amount, and reason for the refund request.',
      'Refund requests are reviewed and processed within 7–10 business days of receipt.',
      'Approved refunds are credited back to the original payment method (card, UPI, net banking, or wallet) used at the time of payment.',
      'Refunds for cash or bank transfer payments will be processed via bank transfer to the account provided by the student.',
      'Adyapan is not responsible for delays caused by the student\'s bank or payment provider after the refund has been initiated.',
    ],
  },
  {
    title: '5. Non-Refundable Items',
    items: [
      'Registration or enrollment fees, if any, are non-refundable.',
      'Convenience fees or payment gateway charges are non-refundable.',
      'Fees for completed or partially delivered courses where refund eligibility criteria are not met.',
      'Fees paid for study materials, books, or learning resources that have been dispatched or accessed.',
    ],
  },
  {
    title: '6. Payment Disputes',
    items: [
      'If you believe you have been charged incorrectly, contact us immediately at support@adyapan.com with your payment details.',
      'We will investigate and resolve payment disputes within 5 business days.',
      'Do not initiate a chargeback with your bank without first contacting Adyapan — most payment issues can be resolved directly and quickly.',
      'Fraudulent or unjustified chargebacks may result in suspension of enrollment access.',
    ],
  },
  {
    title: '7. Contact for Refund Requests',
    items: [
      'SR\'s Adyapan Edutech Pvt. Ltd.',
      'Sattva Magnus, behind Reliance Bazaar Shaikpet, Sabza Colony, Ambedkar Nagar, Hyderabad, Telangana 500008',
      'Email: support@adyapan.com',
      'Phone: +91 81791 24566',
      'Support Hours: Monday – Saturday, 11 AM – 8 PM IST',
    ],
  },
]

export default function RefundPage() {
  return (
    <div className="min-h-screen bg-[#fdf8f5]">
      {/* Header */}
      <div className="bg-white border-b border-orange-100">
        <div className="max-w-3xl mx-auto px-6 py-5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center shadow-md shadow-orange-500/20">
            <RefreshCw className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Refund & Cancellation Policy</h1>
            <p className="text-xs text-gray-400">Last updated: June 2026 · SR's Adyapan Edutech Pvt. Ltd.</p>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-6 py-10">
        {/* Intro */}
        <div className="bg-white rounded-2xl border border-orange-100 p-6 mb-8 shadow-sm">
          <p className="text-sm text-gray-600 leading-relaxed">
            SR's{' '}
            <span className="font-semibold text-gray-900">Adyapan Edutech Pvt. Ltd.</span>{' '}
            is committed to transparent and fair handling of course fee payments. This policy
            outlines the conditions under which refunds and cancellations are accepted for
            payments made through our online payment portal powered by Razorpay Payments.
          </p>
        </div>

        {/* Highlight box */}
        <div className="bg-orange-50 border border-orange-200 rounded-2xl p-5 mb-8 flex gap-4">
          <RefreshCw className="w-5 h-5 text-orange-500 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-orange-800 mb-1">Quick Summary</p>
            <p className="text-sm text-orange-700 leading-relaxed">
              Refund requests within <strong>7 days</strong> of payment and before course commencement
              are eligible for a full refund. Failed or duplicate payments are refunded within{' '}
              <strong>5–7 business days</strong>. Email{' '}
              <a href="mailto:support@adyapan.com" className="underline">support@adyapan.com</a> to initiate any request.
            </p>
          </div>
        </div>

        {/* Sections */}
        <div className="space-y-5">
          {sections.map((section) => (
            <div key={section.title} className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
              <h2 className="text-sm font-bold text-gray-900 mb-4">{section.title}</h2>
              <ul className="space-y-2.5">
                {section.items.map((item) => (
                  <li key={item} className="flex gap-2.5 text-sm text-gray-600 leading-relaxed">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-orange-400 flex-shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Footer nav */}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/login"
            className="flex items-center gap-1.5 text-sm text-gray-400 hover:text-orange-500 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Login
          </Link>
          <div className="flex items-center gap-4 text-xs text-gray-400">
            <Link href="/privacy" className="hover:text-orange-500 transition-colors">Privacy Policy</Link>
            <span>·</span>
            <Link href="/terms" className="hover:text-orange-500 transition-colors">Terms of Use</Link>
            <span>·</span>
            <Link href="/contact" className="hover:text-orange-500 transition-colors">Contact Support</Link>
          </div>
        </div>

        <p className="mt-8 text-center text-xs text-gray-400">
          © 2026 SR's Adyapan Edutech Pvt. Ltd. All rights reserved.
        </p>
      </div>
    </div>
  )
}
