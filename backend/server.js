const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') })

const http = require('http')
const { URL } = require('url')
const { prisma } = require('./db/prisma')
const {
  createCashfreeOrderWithEnrollment,
  createTeamLeaderRegistrationPaymentLink,
  handleCashfreeWebhook,
  verifyAndRecordCashfreePayment,
} = require('./services/cashfree-payment-workflow')
const {
  getAdminDashboard,
  getAdminEnrollments,
  getAdminPayments,
  getAdminTeamsPerformance,
  getEnrollmentPaymentHistory,
  getSalesDashboard,
  getSalesLeads,
  getSalesPayments,
  getSalesStudents,
  getStudentFullDetails,
  getTeamLeaderDashboard,
  getTeamLeaderPayments,
  getTeamLeaderPerformance,
} = require('./services/dashboard-service')
const {
  createTeamLeader,
  createTeamMember,
  deleteTeamLeader,
  deleteTeamMember,
  findUserByEmail,
  findUserById,
  listEmployees,
  listTeamLeaders,
  listTeamMembersForLeader,
} = require('./services/user-management-service')

const PORT = process.env.PORT || 4000

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization,X-User-Id,X-User-Role,X-Webhook-Signature,X-Webhook-Timestamp,X-Cashfree-Signature',
  })
  res.end(JSON.stringify(data))
}

function sendError(res, error) {
  const statusCode = error.statusCode || error.status || 500
  sendJson(res, statusCode, {
    success: false,
    message: error.message || 'Internal server error',
  })
}

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', chunk => chunks.push(chunk))
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

async function readJsonBody(req) {
  const rawBody = await readRawBody(req)
  if (!rawBody) return {}
  try {
    return JSON.parse(rawBody)
  } catch {
    const error = new Error('Invalid JSON body')
    error.statusCode = 400
    throw error
  }
}

function getActorId(req, url) {
  return req.headers['x-user-id'] || url.searchParams.get('userId') || url.searchParams.get('actorId')
}

function requireActorId(req, url, label = 'userId') {
  const actorId = getActorId(req, url)
  if (!actorId) {
    const error = new Error(`${label} is required. Pass it as X-User-Id header or ?userId= query.`)
    error.statusCode = 400
    throw error
  }
  return String(actorId)
}

async function routeRequest(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`)
  const path = url.pathname

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,Authorization,X-User-Id,X-User-Role,X-Webhook-Signature,X-Webhook-Timestamp,X-Cashfree-Signature',
    })
    res.end()
    return
  }

  // Enforce admin-only access for all /api/admin routes using DB role check
  if (path.startsWith('/api/admin')) {
    try {
      const actorId = getActorId(req, url)
      if (!actorId) {
        const error = new Error('Admin access requires X-User-Id header')
        error.statusCode = 401
        throw error
      }

      const user = await prisma.user.findUnique({ where: { id: String(actorId) } })
      if (!user || user.role !== 'ADMIN') {
        const error = new Error('Forbidden: admin role required')
        error.statusCode = 403
        throw error
      }
    } catch (err) {
      sendError(res, err)
      return
    }
  }

  if (req.method === 'GET' && (path === '/' || path === '/health' || path === '/api/health')) {
    sendJson(res, 200, {
      status: 'ok',
      service: 'Adyapan CRM backend',
      timestamp: new Date().toISOString(),
    })
    return
  }

  if (req.method === 'GET' && path === '/api/health/db') {
    await prisma.$queryRaw`SELECT 1`
    sendJson(res, 200, {
      success: true,
      message: 'Supabase PostgreSQL connected successfully',
    })
    return
  }

  if (req.method === 'POST' && path === '/api/cashfree/create-order') {
    const body = await readJsonBody(req)
    const result = await createCashfreeOrderWithEnrollment(prisma, body)
    sendJson(res, 201, result)
    return
  }

  if (req.method === 'POST' && path === '/api/team-leader/registration-payment-link') {
    const userId = requireActorId(req, url, 'team leader userId')
    const body = await readJsonBody(req)
    const result = await createTeamLeaderRegistrationPaymentLink(prisma, userId, body)
    sendJson(res, 201, result)
    return
  }

  if (req.method === 'POST' && path === '/api/cashfree/verify-payment') {
    const body = await readJsonBody(req)
    const result = await verifyAndRecordCashfreePayment(prisma, body)
    sendJson(res, 200, result)
    return
  }

  if (req.method === 'POST' && path === '/api/cashfree/webhook') {
    const rawBody = await readRawBody(req)
    const signature = req.headers['x-webhook-signature'] || req.headers['x-cashfree-signature']
    const timestamp = req.headers['x-webhook-timestamp']
    const result = await handleCashfreeWebhook(prisma, { rawBody, signature, timestamp })
    sendJson(res, 200, result)
    return
  }

  if (req.method === 'GET' && path === '/api/admin/dashboard') {
    sendJson(res, 200, await getAdminDashboard(prisma))
    return
  }

  if (req.method === 'GET' && path === '/api/admin/teams/performance') {
    sendJson(res, 200, await getAdminTeamsPerformance(prisma))
    return
  }

  if (req.method === 'GET' && path === '/api/admin/payments') {
    sendJson(res, 200, await getAdminPayments(prisma))
    return
  }

  if (req.method === 'GET' && path === '/api/admin/enrollments') {
    sendJson(res, 200, await getAdminEnrollments(prisma))
    return
  }

  if (req.method === 'GET' && path === '/api/admin/team-leaders') {
    sendJson(res, 200, await listTeamLeaders(prisma))
    return
  }

  if (req.method === 'GET' && path === '/api/admin/employees') {
    sendJson(res, 200, await listEmployees(prisma))
    return
  }

  if (req.method === 'GET' && path === '/api/users/by-email') {
    sendJson(res, 200, await findUserByEmail(prisma, url.searchParams.get('email')))
    return
  }

  if (req.method === 'GET' && path === '/api/users/by-id') {
    sendJson(res, 200, await findUserById(prisma, url.searchParams.get('userId')))
    return
  }

  if (req.method === 'GET' && path === '/api/courses') {
    const courses = await prisma.course.findMany({
      where: { isActive: true },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    })
    sendJson(res, 200, {
      success: true,
      courses: courses.map(course => ({
        id: course.id,
        name: course.name,
        category: course.category,
        price: Number(course.price),
        durationDays: course.durationDays,
        instructorName: course.instructorName,
        description: course.description,
        isActive: course.isActive,
      })),
    })
    return
  }

  if (req.method === 'POST' && path === '/api/admin/team-leaders') {
    const body = await readJsonBody(req)
    sendJson(res, 201, await createTeamLeader(prisma, body))
    return
  }

  const adminTeamLeaderMatch = path.match(/^\/api\/admin\/team-leaders\/([^/]+)$/)
  if (req.method === 'DELETE' && adminTeamLeaderMatch) {
    sendJson(res, 200, await deleteTeamLeader(prisma, adminTeamLeaderMatch[1]))
    return
  }

  if (req.method === 'GET' && path === '/api/team-leader/dashboard') {
    const userId = requireActorId(req, url, 'team leader userId')
    const result = await getTeamLeaderDashboard(prisma, userId)
    sendJson(res, result.statusCode || 200, result)
    return
  }

  if (req.method === 'GET' && path === '/api/team-leader/team-members') {
    const userId = requireActorId(req, url, 'team leader userId')
    const result = await listTeamMembersForLeader(prisma, userId)
    sendJson(res, result.statusCode || 200, result)
    return
  }

  if (req.method === 'POST' && path === '/api/team-leader/team-members') {
    const userId = requireActorId(req, url, 'team leader userId')
    const body = await readJsonBody(req)
    sendJson(res, 201, await createTeamMember(prisma, userId, body))
    return
  }

  const teamMemberMatch = path.match(/^\/api\/team-leader\/team-members\/([^/]+)$/)
  if (req.method === 'DELETE' && teamMemberMatch) {
    const userId = requireActorId(req, url, 'team leader userId')
    sendJson(res, 200, await deleteTeamMember(prisma, userId, teamMemberMatch[1]))
    return
  }

  if (req.method === 'GET' && path === '/api/team-leader/payments') {
    const userId = requireActorId(req, url, 'team leader userId')
    const result = await getTeamLeaderPayments(prisma, userId)
    sendJson(res, result.statusCode || 200, result)
    return
  }

  if (req.method === 'GET' && path === '/api/team-leader/performance') {
    const userId = requireActorId(req, url, 'team leader userId')
    const result = await getTeamLeaderPerformance(prisma, userId)
    sendJson(res, result.statusCode || 200, result)
    return
  }

  if (req.method === 'GET' && path === '/api/sales/dashboard') {
    const userId = requireActorId(req, url, 'salesperson userId')
    const result = await getSalesDashboard(prisma, userId)
    sendJson(res, result.statusCode || 200, result)
    return
  }

  if (req.method === 'GET' && path === '/api/sales/my-leads') {
    const userId = requireActorId(req, url, 'salesperson userId')
    sendJson(res, 200, await getSalesLeads(prisma, userId))
    return
  }

  if (req.method === 'GET' && path === '/api/sales/my-students') {
    const userId = requireActorId(req, url, 'salesperson userId')
    sendJson(res, 200, await getSalesStudents(prisma, userId))
    return
  }

  if (req.method === 'GET' && path === '/api/sales/my-payments') {
    const userId = requireActorId(req, url, 'salesperson userId')
    sendJson(res, 200, await getSalesPayments(prisma, userId))
    return
  }

  const studentMatch = path.match(/^\/api\/students\/([^/]+)\/full-details$/)
  if (req.method === 'GET' && studentMatch) {
    const result = await getStudentFullDetails(prisma, studentMatch[1])
    sendJson(res, result.statusCode || 200, result)
    return
  }

  const enrollmentMatch = path.match(/^\/api\/enrollments\/([^/]+)\/payment-history$/)
  if (req.method === 'GET' && enrollmentMatch) {
    const result = await getEnrollmentPaymentHistory(prisma, enrollmentMatch[1])
    sendJson(res, result.statusCode || 200, result)
    return
  }

  sendJson(res, 404, {
    success: false,
    message: 'Route not found',
  })
}

const server = http.createServer((req, res) => {
  routeRequest(req, res).catch(error => sendError(res, error))
})

server.listen(PORT, () => {
  console.log(`Backend running at http://localhost:${PORT}`)
})
