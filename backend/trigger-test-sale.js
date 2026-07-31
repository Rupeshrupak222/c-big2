/**
 * Trigger a test SALE_CREATED event on the display.
 * Requires: backend server running with the test-sale endpoint.
 * 
 * Usage: node trigger-test-sale.js
 * 
 * You need to pass a valid admin JWT token. Get it from your browser:
 * localStorage.getItem('crm_access_token')
 */
const http = require('http')

const TOKEN = process.argv[2] || process.env.ADMIN_TOKEN || ''

if (!TOKEN) {
  console.log('Usage: node trigger-test-sale.js <admin-jwt-token>')
  console.log('')
  console.log('Get your token from the browser console while logged in as admin:')
  console.log("  localStorage.getItem('crm_access_token')")
  process.exit(1)
}

const payload = JSON.stringify({
  studentName: 'Test Display Student',
  executiveName: 'Gaurav Kumar',
  tlName: 'Sakshi',
  course: 'Full Stack Web Development',
  amount: 25000,
})

const options = {
  hostname: '127.0.0.1',
  port: 4000,
  path: '/api/admin/displays/test-sale',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${TOKEN}`,
    'Content-Length': Buffer.byteLength(payload),
  },
}

const req = http.request(options, (res) => {
  let data = ''
  res.on('data', (chunk) => { data += chunk })
  res.on('end', () => {
    console.log(`Status: ${res.statusCode}`)
    console.log('Response:', data)
    if (res.statusCode === 200) {
      console.log('\n🎉 Celebration event sent! Check your display TV page.')
    }
  })
})

req.on('error', (e) => {
  console.error('Error:', e.message)
  console.log('Make sure your backend is running on port 4000')
})

req.write(payload)
req.end()
