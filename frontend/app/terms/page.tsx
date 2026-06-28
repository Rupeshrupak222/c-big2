import Link from 'next/link'
import { FileText, ArrowLeft } from 'lucide-react'

export const metadata = {
  title: 'Terms of Use — Adyapan CRM',
}

const sections = [
  {
    title: '1. About This Platform',
    items: [
      'Adyapan CRM is a proprietary internal tool owned and operated by SR\'s Adyapan Edutech Pvt. Ltd.',
      'It is used exclusively by authorised employees and staff to manage business operations including leads, student enrollments, sales, payments, HR, and certificates.',
      'Access is granted by Adyapan administrators. Unauthorised access is strictly prohibited.',
    ],
  },
  {
    title: '2. Authorised Use',
    items: [
      'You must be an authorised employee or staff member of Adyapan Edutech to use this CRM.',
      'Your login credentials are personal and must not be shared with anyone else.',
      'You must use the login portal corresponding to your designated role (Admin, Team Leader, Employee, HR, or Tech).',
      'Sessions automatically expire after 15 minutes of inactivity. You are responsible for logging out on shared or public devices.',
      'You must not attempt to access modules or data outside the permissions granted to your role.',
    ],
  },
  {
    title: '3. Lead & Student Data',
    items: [
      'Lead and student data entered into the CRM is the property of SR\'s Adyapan Edutech Pvt. Ltd.',
      'You must enter accurate and complete information. Fabricating or falsifying lead or student records is grounds for disciplinary action.',
      'Lead data must be used solely for the purpose of converting prospects into enrolled students. Misuse of lead data (e.g. personal solicitation) is prohibited.',
      'Converted leads and enrolled students must have their data updated in the CRM promptly.',
    ],
  },
  {
    title: '4. Payments & Financial Records',
    items: [
      'All student course fee payments must be recorded accurately in the CRM, whether processed via Cashfree, Cash, UPI, or Bank Transfer.',
      'Cash payments collected must be reported and entered into the system on the same day.',
      'Falsifying payment records or enrollments is a serious violation and may result in termination and legal action.',
      'Cashfree online payments are processed through a secure payment gateway. Do not attempt to manually alter payment status except through proper system workflows.',
      'Refund requests from students must be escalated to an Admin and cannot be unilaterally processed by sales staff.',
    ],
  },
  {
    title: '5. Attendance & HR',
    items: [
      'Employees are required to mark attendance accurately using the designated attendance feature, including the check-in and check-out selfie.',
      'Attempting to mark attendance fraudulently (e.g. for an absent colleague) is a violation of company policy.',
      'Leave requests submitted through the CRM must be genuine. False leave applications may result in disciplinary action.',
      'HR data (salary, bank details, PAN, UAN) entered into the CRM must be accurate and kept up to date.',
      'Payroll records are generated based on CRM attendance and leave data. Disputes must be raised with HR through the proper channel.',
    ],
  },
  {
    title: '6. Certificates',
    items: [
      'Certificates may only be issued to students who have genuinely completed the applicable course or program.',
      'Generating certificates for ineligible students or for fictitious students is prohibited and may result in legal consequences.',
      'All certificate issuance actions are logged in the audit trail. Admins may review this log at any time.',
      'Certificates issued by Adyapan remain the intellectual property of SR\'s Adyapan Edutech Pvt. Ltd.',
    ],
  },
  {
    title: '7. Data Confidentiality',
    items: [
      'All data you access through the CRM — student records, financial data, employee profiles, leads — is confidential company information.',
      'You must not copy, export, or share CRM data with external parties without explicit written permission from an Admin.',
      'Bulk exports of student, lead, or employee data require Admin approval.',
      'You must not screenshot or share sensitive information (bank details, salaries, payment records) via messaging apps or personal email.',
    ],
  },
  {
    title: '8. System Integrity',
    items: [
      'You must not attempt to reverse-engineer, modify, or bypass any feature or access control in the CRM.',
      'Automated scripts, bots, or scraping tools must not be used against the CRM without written authorisation.',
      'You must report any bugs, errors, or security vulnerabilities to the Tech team immediately at support@adyapan.com.',
      'Intentional disruption of the CRM system is a serious offence and will be treated as a security incident.',
    ],
  },
  {
    title: '9. Consequences of Violation',
    items: [
      'Violations of these terms may result in immediate suspension of CRM access.',
      'Serious violations — such as data theft, fraudulent records, or misuse of financial data — may result in termination of employment and legal proceedings.',
      'The company reserves the right to audit any user\'s activity log at any time without prior notice.',
    ],
  },
  {
    title: '10. Changes to These Terms',
    items: [
      'SR\'s Adyapan Edutech Pvt. Ltd. may update these terms as the CRM evolves.',
      'Updates will be communicated via system announcements or email.',
      'Continued use of the CRM following an update constitutes acceptance of the revised terms.',
    ],
  },
  {
    title: '11. Governing Law',
    items: [
      'These terms are governed by the laws of India.',
      'Any disputes relating to the use of this CRM shall be subject to the jurisdiction of courts in Hyderabad, Telangana.',
    ],
  },
  {
    title: '12. Contact',
    items: [
      'SR\'s Adyapan Edutech Pvt. Ltd.',
      'Sattva Magnus, behind Reliance Bazaar Shaikpet, Sabza Colony, Ambedkar Nagar, Hyderabad, Telangana 500008',
      'Email: support@adyapan.com',
      'Legal queries: legal@adyapan.com',
      'Phone: +91 81791 24566',
    ],
  },
]

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#fdf8f5]">
      {/* Header */}
      <div className="bg-white border-b border-orange-100">
        <div className="max-w-3xl mx-auto px-6 py-5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center shadow-md shadow-orange-500/20">
            <FileText className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Terms of Use</h1>
            <p className="text-xs text-gray-400">Last updated: June 2026 · Adyapan CRM (Internal Platform)</p>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-6 py-10">
        {/* Intro */}
        <div className="bg-white rounded-2xl border border-orange-100 p-6 mb-8 shadow-sm">
          <p className="text-sm text-gray-600 leading-relaxed">
            By logging into the Adyapan CRM, you agree to these Terms of Use. This is an
            internal business platform operated by{' '}
            <span className="font-semibold text-gray-900">SR's Adyapan Edutech Pvt. Ltd.</span>{' '}
            These terms define your responsibilities as an authorised user and govern how
            you may access and use CRM data, features, and records.
          </p>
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
            <Link href="/refund" className="hover:text-orange-500 transition-colors">Refund Policy</Link>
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
