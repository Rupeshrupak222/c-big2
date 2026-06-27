import Link from 'next/link'
import { Phone, Mail, Clock, MapPin, ArrowLeft, MessageSquare } from 'lucide-react'

export const metadata = {
  title: 'Contact Support — Adyapan CRM',
}

const faqs = [
  {
    q: 'I cannot log in to my account.',
    a: 'Make sure you are selecting the correct portal for your role (Admin, Team Leader, Employee, HR, or Tech). If the issue persists, contact your Admin or email support@adyapan.com with your registered email address.',
  },
  {
    q: 'How do I reset my password?',
    a: 'Password resets are managed by your Admin. Contact your Admin directly, or email support@adyapan.com and we will coordinate a reset for you.',
  },
  {
    q: 'My attendance was not recorded correctly.',
    a: 'Contact your HR manager to request a manual correction. For urgent cases, email support@adyapan.com with the date, your employee ID, and the correct check-in/check-out times.',
  },
  {
    q: 'I found a payment recorded incorrectly.',
    a: 'Do not attempt to modify payment records yourself. Raise the issue with your Admin immediately or email support@adyapan.com with the student name, enrollment ID, and details of the discrepancy.',
  },
  {
    q: 'How do I report a bug or technical issue?',
    a: 'Email support@adyapan.com with a description of the issue, which page or feature is affected, and a screenshot if possible. The Tech team aims to respond within 24 hours.',
  },
  {
    q: 'I need access to a module I cannot see.',
    a: 'Access is role-based and assigned by your Admin. Contact your Admin to request elevated permissions. The Tech team cannot grant access without Admin approval.',
  },
]

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-[#fdf8f5]">
      {/* Header */}
      <div className="bg-white border-b border-orange-100">
        <div className="max-w-3xl mx-auto px-6 py-5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center shadow-md shadow-orange-500/20">
            <MessageSquare className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Contact Support</h1>
            <p className="text-xs text-gray-400">We respond within 24 hours · Mon–Sat, 11 AM – 8 PM IST</p>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-6 py-10 space-y-6">

        {/* Contact cards */}
        <div className="grid sm:grid-cols-3 gap-4">
          <a
            href="tel:+918179124566"
            className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm flex flex-col items-center gap-3 text-center hover:border-orange-300 hover:shadow-orange-100/60 hover:shadow-md transition-all group"
          >
            <div className="w-10 h-10 rounded-xl bg-orange-50 group-hover:bg-orange-500 flex items-center justify-center transition-colors">
              <Phone className="w-5 h-5 text-orange-500 group-hover:text-white transition-colors" />
            </div>
            <div>
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-1">Phone</p>
              <p className="text-sm font-semibold text-gray-800">+91 81791 24566</p>
            </div>
          </a>

          <a
            href="mailto:support@adyapan.com"
            className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm flex flex-col items-center gap-3 text-center hover:border-orange-300 hover:shadow-orange-100/60 hover:shadow-md transition-all group"
          >
            <div className="w-10 h-10 rounded-xl bg-orange-50 group-hover:bg-orange-500 flex items-center justify-center transition-colors">
              <Mail className="w-5 h-5 text-orange-500 group-hover:text-white transition-colors" />
            </div>
            <div>
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-1">Email</p>
              <p className="text-sm font-semibold text-gray-800">support@adyapan.com</p>
            </div>
          </a>

          <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm flex flex-col items-center gap-3 text-center">
            <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center">
              <Clock className="w-5 h-5 text-orange-500" />
            </div>
            <div>
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-1">Hours</p>
              <p className="text-sm font-semibold text-gray-800">Mon–Sat</p>
              <p className="text-xs text-gray-500">11 AM – 8 PM IST</p>
            </div>
          </div>
        </div>

        {/* Address */}
        <a
          href="https://maps.google.com/?q=Sattva+Magnus+behind+Reliance+Bazaar+Shaikpet+Sabza+Colony+Ambedkar+Nagar+Hyderabad+Telangana+500008"
          target="_blank"
          rel="noopener noreferrer"
          className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm flex items-start gap-4 hover:border-orange-300 transition-colors group"
        >
          <div className="w-10 h-10 rounded-xl bg-orange-50 group-hover:bg-orange-500 flex items-center justify-center flex-shrink-0 transition-colors">
            <MapPin className="w-5 h-5 text-orange-500 group-hover:text-white transition-colors" />
          </div>
          <div>
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-1">Office</p>
            <p className="text-sm font-semibold text-gray-800 mb-0.5">SR's Adyapan Edutech Pvt. Ltd.</p>
            <p className="text-sm text-gray-500 leading-relaxed">
              Sattva Magnus, behind Reliance Bazaar Shaikpet,<br />
              Sabza Colony, Ambedkar Nagar,<br />
              Hyderabad, Telangana 500008
            </p>
          </div>
        </a>

        {/* FAQs */}
        <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
          <h2 className="text-sm font-bold text-gray-900 mb-5">Common Questions</h2>
          <div className="space-y-5">
            {faqs.map((faq) => (
              <div key={faq.q} className="border-b border-gray-50 last:border-0 pb-5 last:pb-0">
                <p className="text-sm font-semibold text-gray-800 mb-1.5">{faq.q}</p>
                <p className="text-sm text-gray-500 leading-relaxed">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>

        {/* CTA */}
        <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-2xl p-6 text-center shadow-lg shadow-orange-500/20">
          <p className="text-white font-semibold text-sm mb-1">Still need help?</p>
          <p className="text-orange-100 text-xs mb-4">
            Email us with your name, employee ID, and a description of the issue.
            We aim to respond within 24 hours.
          </p>
          <a
            href="mailto:support@adyapan.com?subject=CRM Support Request"
            className="inline-block bg-white text-orange-600 font-bold text-sm px-6 py-2.5 rounded-xl hover:bg-orange-50 transition-colors shadow-sm"
          >
            Email Support
          </a>
        </div>

        {/* Footer nav */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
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
            <Link href="/refund" className="hover:text-orange-500 transition-colors">Refund Policy</Link>
            <span>·</span>
            <Link href="/terms" className="hover:text-orange-500 transition-colors">Terms of Use</Link>
          </div>
        </div>

        <p className="text-center text-xs text-gray-400">
          © 2026 SR's Adyapan Edutech Pvt. Ltd. All rights reserved.
        </p>
      </div>
    </div>
  )
}
