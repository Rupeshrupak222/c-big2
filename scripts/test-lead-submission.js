/**
 * Test Google Form Lead Submission
 * Usage: node scripts/test-lead-submission.js [counselorCode] [studentName]
 * Example: node scripts/test-lead-submission.js ADP1212 "Rohit Sharma"
 */

const http = require('http')

const counselorCode = (process.argv[2] || 'ADP1212').toUpperCase().trim()
const randomId = Math.floor(1000 + Math.random() * 9000)
const studentName = process.argv[3] || `Test Student ${randomId}`
const phone = '98' + Math.floor(10000000 + Math.random() * 90000000)
const email = `student${randomId}@example.com`

const payload = {
  apiKey: 'dev-only-google-forms-secret-replace-in-production',
  source: 'google_form',
  formId: '1prwkUy-_VynK1HTDf-XSTNBYCjJJnucAqhe_6eY0Nsk',
  submissionId: `test-sub-${Date.now()}`,
  submittedAt: new Date().toISOString(),
  lead: {
    name: studentName,
    phone: phone,
    email: email,
    collegeName: 'Pune Institute of Computer Technology',
    branchDepartment: 'Computer Science',
    yearOfStudy: '3rd Year',
    course: 'Full Stack Web Development',
    referralCode: counselorCode,
  },
}

const body = JSON.stringify(payload)

console.log(`\n🚀 Sending test lead submission for counselor code: ${counselorCode}`)
console.log(`👤 Student: ${studentName} (${phone})`)
console.log(`🏫 College: ${payload.lead.collegeName}`)
console.log(`🔗 Target: http://localhost:4000/api/webhooks/google-forms\n`)

const req = http.request(
  {
    hostname: 'localhost',
    port: 4000,
    path: '/api/webhooks/google-forms',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(body),
    },
  },
  (res) => {
    let data = ''
    res.on('data', (chunk) => (data += chunk))
    res.on('end', () => {
      console.log(`Status Code: ${res.statusCode}`)
      try {
        const json = JSON.parse(data)
        console.log('Response:', JSON.stringify(json, null, 2))
        if (json.success) {
          console.log(`\n✅ Lead created successfully! ID: ${json.leadId}`)
          console.log(`🎯 Attributed to: ${counselorCode}`)
          console.log(`Check http://localhost:3000/lead-gen/dashboard to see the live update!`)
        } else {
          console.log(`\n❌ Error:`, json.message)
        }
      } catch {
        console.log('Raw Response:', data)
      }
    })
  }
)

req.on('error', (err) => {
  console.error(`\n❌ Could not connect to localhost:4000: ${err.message}`)
  console.error('Make sure the backend is running with: npm.cmd run dev')
})

req.write(body)
req.end()
