const path = require('path')
const dotenv = require('dotenv')
dotenv.config({ path: path.resolve(__dirname, '.env') })
const http = require('http')
const jwt = require('jsonwebtoken')

const token = jwt.sign(
  { id: 'admin-test', email: 'admin@adyapan.in', role: 'ADMIN', name: 'Demo Admin' },
  process.env.JWT_SECRET,
  { expiresIn: '5m' }
)

console.log('Triggering Day End Winner...')
const options = {
  hostname: '127.0.0.1', port: 4000,
  path: '/api/admin/displays/day-end-winner',
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}`, 'Content-Length': 0 },
}

const req = http.request(options, (res) => {
  let data = ''
  res.on('data', (c) => { data += c })
  res.on('end', () => {
    console.log(`Status: ${res.statusCode}`)
    const json = JSON.parse(data)
    console.log('Response:', JSON.stringify(json, null, 2))
    if (json.success) console.log(`\n🏆 Winner: ${json.winner.team} (${json.winner.sales} sales)\n😢 Loser: ${json.loser.team} (${json.loser.sales} sales)`)
  })
})
req.on('error', (e) => console.error('Error:', e.message))
req.end()
