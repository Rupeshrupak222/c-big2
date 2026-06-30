import Link from 'next/link'
import { Shield, ArrowLeft } from 'lucide-react'

export const metadata = {
  title: 'Privacy Policy — Adyapan CRM',
}

const sections = [
  {
    title: '1. What This CRM Is',
    items: [
      'Adyapan CRM is an internal platform used by SR\'s Adyapan Edutech Pvt. Ltd. to manage leads, student enrollments, sales, payments, employee HR records, attendance, payroll, and certificates.',
      'Access is restricted to authorised employees — Admins, Team Leaders, Sales Members, HR, and Tech staff. Students do not log in to this system directly.',
      'This policy applies to all users who access the Adyapan CRM portal.',
    ],
  },
  {
    title: '2. Data We Collect',
    items: [
      'Employee Data: Full name, email address, mobile number, date of birth, gender, home address, emergency contact details, bank account number, IFSC code, PAN number, UAN number, and salary information.',
      'Student & Lead Data: Name, email address, and mobile number of prospective and enrolled students.',
      'Attendance Data: Daily check-in and check-out timestamps, work minutes, and selfie photos taken at the time of check-in and check-out.',
      'Payment Data: Amount paid, payment mode (Razorpay, Cash, UPI, Bank Transfer), Razorpay order IDs and payment IDs, due amounts, and payment dates.',
      'Document Data: File URLs for employee documents (identity proofs, contracts, etc.) and job applicant resumes uploaded to cloud storage.',
      'Certificate Data: Student name, email, course name, duration, start/end dates, and generated certificate PDFs.',
      'System Data: Login activity, role-based access logs, and certificate audit trails.',
    ],
  },
  {
    title: '3. How We Use This Data',
    items: [
      'To manage leads through the sales pipeline and track conversions.',
      'To enroll students into courses and track their payment and access status.',
      'To process and record course fee payments via Razorpay or manual methods.',
      'To manage employee profiles, payroll, leave requests, and performance reviews.',
      'To record and monitor employee attendance including selfie verification.',
      'To generate and deliver student certificates via email as PDF attachments.',
      'To sync leads and attendance data with the Adyapan mobile app via Firebase.',
      'To produce management reports on sales performance, team activity, and revenue.',
    ],
  },
  {
    title: '4. Third-Party Services',
    items: [
      'Razorpay: Used as the payment gateway for processing course fee payments. Payment credentials (card/UPI details) are handled entirely by Razorpay and are never stored on our systems.',
      'Supabase: Our PostgreSQL database and authentication provider. All CRM data is stored in a Supabase-hosted database with row-level security enabled.',
      'Firebase (Google): Used to sync attendance records and leads between the CRM and the Adyapan mobile field app.',
      'AWS EC2: The CRM backend server is hosted on Amazon Web Services infrastructure.',
      'SMTP (Email): Certificate PDFs and system notifications are delivered via SMTP email. We do not use a third-party email marketing service.',
    ],
  },
  {
    title: '5. Data Access & Roles',
    items: [
      'Super Admins and Admins have full access to all CRM data.',
      'Team Leaders can access data for their own team members, leads, and students.',
      'Sales Members can access their own leads, students, and sales records.',
      'HR and HR Managers can access employee profiles, attendance, leave, payroll, and recruitment data.',
      'Tech staff have access to the Tech Team module only.',
      'No user can access data outside their permitted role scope.',
    ],
  },
  {
    title: '6. Sensitive Data — Attendance Selfies',
    items: [
      'The CRM captures selfie photos during employee check-in and check-out for attendance verification.',
      'These photos are stored securely in Supabase Storage and are accessible only to Admins and HR.',
      'Selfie photos are used solely for attendance verification purposes and are not shared with any third party.',
      'Photos are retained as long as the employee\'s account is active or as required for compliance.',
    ],
  },
  {
    title: '7. Data Security',
    items: [
      'All data is transmitted over HTTPS/TLS encryption.',
      'Authentication is managed by Supabase Auth with JWT tokens. Sessions are invalidated after 15 minutes of inactivity.',
      'Razorpay payments are PCI-DSS compliant. We do not store card, UPI, or netbanking credentials.',
      'Employee bank details, PAN, and UAN numbers are stored in the database and accessible only to HR and Admin roles.',
      'The CRM backend is hosted on a private AWS EC2 instance with restricted network access.',
    ],
  },
  {
    title: '8. Data Retention',
    items: [
      'Employee data is retained for the duration of employment and for a reasonable period thereafter as required by applicable Indian labour laws.',
      'Payment and financial records are retained for a minimum of 7 years for GST and tax compliance.',
      'Lead data is retained for the duration of the sales pipeline activity.',
      'Certificate records are retained permanently for verification purposes.',
      'Attendance and leave records are retained as required for payroll and compliance.',
    ],
  },
  {
    title: '9. Your Rights',
    items: [
      'Access: You may request a summary of personal data held about you by emailing support@adyapan.com.',
      'Correction: If your personal data is inaccurate, contact your HR manager or email support@adyapan.com to have it corrected.',
      'Deletion: Account deletion requests can be submitted to support@adyapan.com. Note that certain records may be retained for legal and compliance purposes.',
      'Data portability is not supported through self-service; contact support for data export requests.',
    ],
  },
  {
    title: '10. Changes to This Policy',
    items: [
      'We may update this Privacy Policy as the CRM evolves.',
      'Users will be notified of material changes via system announcements or email.',
      'Continued use of the CRM after changes constitutes acceptance of the updated policy.',
    ],
  },
  {
    title: '11. Contact',
    items: [
      'SR\'s Adyapan Edutech Pvt. Ltd.',
      'Sattva Magnus, behind Reliance Bazaar Shaikpet, Sabza Colony, Ambedkar Nagar, Hyderabad, Telangana 500008',
      'Email: support@adyapan.com',
      'Phone: +91 81791 24566',
    ],
  },
]

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#fdf8f5]">
      {/* Header */}
      <div className="bg-white border-b border-orange-100">
        <div className="max-w-3xl mx-auto px-6 py-5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center shadow-md shadow-orange-500/20">
            <Shield className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Privacy Policy</h1>
            <p className="text-xs text-gray-400">Last updated: June 2026 · Adyapan CRM (Internal Platform)</p>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-6 py-10">
        {/* Intro */}
        <div className="bg-white rounded-2xl border border-orange-100 p-6 mb-8 shadow-sm">
          <p className="text-sm text-gray-600 leading-relaxed">
            This Privacy Policy describes how{' '}
            <span className="font-semibold text-gray-900">SR's Adyapan Edutech Pvt. Ltd.</span>{' '}
            collects, uses, and protects data within the Adyapan CRM — an internal tool
            used by authorised staff to manage students, leads, sales, payments,
            HR operations, and certificates. This is not a public-facing consumer platform.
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
            <Link href="/terms" className="hover:text-orange-500 transition-colors">Terms of Use</Link>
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
