const http = require('http')
const { prisma } = require('./db/prisma')

const PORT = process.env.PORT || 4000

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization',
  })
  res.end(JSON.stringify(data))
}

const server = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    })
    res.end()
    return
  }

  if (req.url === '/' || req.url === '/health' || req.url === '/api/health') {
    sendJson(res, 200, {
      status: 'ok',
      service: 'Adyapan CRM backend',
      timestamp: new Date().toISOString(),
    })
    return
  }

  if (req.method === 'GET' && req.url === '/api/health/db') {
    prisma.$queryRaw`SELECT 1`
      .then(() => {
        sendJson(res, 200, {
          success: true,
          message: 'Supabase PostgreSQL connected successfully',
        })
      })
      .catch((error) => {
        sendJson(res, 500, {
          success: false,
          message: 'Supabase PostgreSQL connection failed',
          error: error.message,
        })
      })
    return
  }

  sendJson(res, 404, {
    message: 'Route not found',
  })
})

server.listen(PORT, () => {
  console.log(`Backend running at http://localhost:${PORT}`)
})
