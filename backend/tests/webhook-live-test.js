const http = require('http')

function test(name, data) {
  return new Promise((resolve) => {
    const body = JSON.stringify(data)
    const req = http.request({
      hostname: 'localhost',
      port: 4000,
      path: '/api/webhooks/google-forms',
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
    }, (res) => {
      let d = ''
      res.on('data', c => d += c)
      res.on('end', () => resolve(`${name}: ${res.statusCode} ${d}`))
    })
    req.on('error', e => resolve(`${name}: ERROR ${e.message}`))
    req.write(body)
    req.end()
  })
}

const SECRET = 'dev-only-google-forms-secret-replace-in-production'

// Only test paths that don't require a database connection
// (since we don't have a real DB in this environment)
async function main() {
  const results = await Promise.all([
    test('Invalid secret', { apiKey: 'wrong', formId: 'f1', submissionId: 's1', lead: { name: 'Test', phone: '9876543210' } }),
    test('Missing formId', { apiKey: SECRET, submissionId: 's1', lead: { name: 'Test', phone: '9876543210' } }),
  ])

  // These tests hit the database (which isn't available) so use a timeout
  const dbTests = await Promise.allSettled([
    Promise.race([
      test('Invalid phone', { apiKey: SECRET, formId: 'f1', submissionId: 's1', lead: { name: 'Test', phone: '123' } }),
      new Promise(r => setTimeout(() => r('Invalid phone: TIMEOUT (no DB)'), 5000)),
    ]),
    Promise.race([
      test('Valid (DB will fail)', { apiKey: SECRET, formId: 'f1', submissionId: 's1', submittedAt: '2026-11-10T10:30:00Z', lead: { name: 'Rahul', phone: '9876543210', email: 'rahul@gmail.com', course: 'Full Stack' } }),
      new Promise(r => setTimeout(() => r('Valid (DB will fail): TIMEOUT (no DB)'), 5000)),
    ]),
  ])

  results.forEach(r => console.log(r))
  dbTests.forEach(r => {
    if (r.status === 'fulfilled') console.log(r.value)
    else console.log('DB test error:', r.reason?.message)
  })
}

main()
