/**
 * Trigger celebration overlay on the display.
 * Run: node trigger-celebration.js
 */
const path = require('path')
const dotenv = require('dotenv')
dotenv.config({ path: path.resolve(__dirname, '..', '.env') })
dotenv.config({ path: path.resolve(__dirname, '.env') })

const http = require('http')
const jwt = require('jsonwebtoken')

const JWT_SECRET = process.env.JWT_SECRET

async function main() {
  // Generate a valid admin token using known admin email
  const token = jwt.sign(
    { id: 'admin-test', email: 'admin@adyapan.in', role: 'ADMIN', name: 'Demo Admin' },
    JWT_SECRET,
    { expiresIn: '5m' }
  )

  const payload = JSON.stringify({
    studentName: 'Rahul Sharma',
    executiveName: 'Gaurav Kumar',
    tlName: 'Sakshi',
    course: 'Full Stack Web Development',
    amount: 25000,
  })

  console.log('Triggering celebration event on display...')

  const options = {
    hostname: '127.0.0.1',
    port: 4000,
    path: '/api/admin/displays/test-sale',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
      'Content-Length': Buffer.byteLength(payload),
    },
  }

  return new Promise((resolve) => {
    const req = http.request(options, (res) => {
      let data = ''
      res.on('data', (chunk) => { data += chunk })
      res.on('end', () => {
        console.log(`Status: ${res.statusCode}`)
        try {
          const json = JSON.parse(data)
          console.log('Response:', json)
          if (res.statusCode === 200 && json.success) {
            console.log('\n🎉 Celebration event sent! Check your display TV page now.')
          } else {
            console.log('\n❌ Failed:', json.message || 'Unknown error')
          }
        } catch {
          console.log('Raw response:', data)
        }
        resolve()
      })
    })

    req.on('error', (e) => {
      console.error('Error:', e.message)
      console.log('Make sure your backend is running on port 4000.')
      resolve()
    })

    req.write(payload)
    req.end()
  })
}

main().catch(console.error)
