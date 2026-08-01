/**
 * Display Management Service — Sales TV Display system
 * Manages DisplayScreen CRUD, token validation, and dashboard data for public displays.
 */
const crypto = require('crypto')

// ── Generate a unique secure display token ───────────────────────────────────
function generateDisplayToken() {
  return crypto.randomBytes(32).toString('hex')
}

// ── List all displays (admin) ────────────────────────────────────────────────
async function listDisplays(prisma) {
  const displays = await prisma.displayScreen.findMany({
    orderBy: { createdAt: 'desc' },
  })
  return { success: true, displays }
}

// ── Get single display (admin) ───────────────────────────────────────────────
async function getDisplay(prisma, id) {
  const display = await prisma.displayScreen.findUnique({ where: { id } })
  if (!display) throw Object.assign(new Error('Display not found'), { statusCode: 404 })
  return { success: true, display }
}

// ── Create display ───────────────────────────────────────────────────────────
async function createDisplay(prisma, { name, location, theme }) {
  if (!name || !name.trim()) throw Object.assign(new Error('Display name is required'), { statusCode: 400 })

  const token = generateDisplayToken()
  const display = await prisma.displayScreen.create({
    data: {
      name: name.trim(),
      token,
      location: location?.trim() || null,
      theme: theme || 'dark',
      status: 'OFFLINE',
      isActive: true,
    },
  })
  return { success: true, display }
}

// ── Update display ───────────────────────────────────────────────────────────
async function updateDisplay(prisma, id, { name, location, theme, isActive }) {
  const existing = await prisma.displayScreen.findUnique({ where: { id } })
  if (!existing) throw Object.assign(new Error('Display not found'), { statusCode: 404 })

  const data = {}
  if (name !== undefined) data.name = name.trim()
  if (location !== undefined) data.location = location?.trim() || null
  if (theme !== undefined) data.theme = theme
  if (isActive !== undefined) data.isActive = Boolean(isActive)

  const display = await prisma.displayScreen.update({ where: { id }, data })
  return { success: true, display }
}

// ── Delete display ───────────────────────────────────────────────────────────
async function deleteDisplay(prisma, id) {
  const existing = await prisma.displayScreen.findUnique({ where: { id } })
  if (!existing) throw Object.assign(new Error('Display not found'), { statusCode: 404 })

  await prisma.displayScreen.delete({ where: { id } })
  return { success: true }
}

// ── Regenerate token ─────────────────────────────────────────────────────────
async function regenerateToken(prisma, id) {
  const existing = await prisma.displayScreen.findUnique({ where: { id } })
  if (!existing) throw Object.assign(new Error('Display not found'), { statusCode: 404 })

  const token = generateDisplayToken()
  const display = await prisma.displayScreen.update({ where: { id }, data: { token } })
  return { success: true, display }
}

// ── Validate display token (public) ─────────────────────────────────────────
async function validateDisplayToken(prisma, token) {
  if (!token) return null
  const display = await prisma.displayScreen.findUnique({ where: { token } })
  if (!display || !display.isActive) return null
  return display
}

// ── Get display dashboard data (public — token-based auth) ───────────────────
async function getDisplayDashboardData(prisma, token) {
  const display = await validateDisplayToken(prisma, token)
  if (!display) throw Object.assign(new Error('Invalid or inactive display token'), { statusCode: 401 })

  // Mark display as online
  await prisma.displayScreen.update({
    where: { id: display.id },
    data: { status: 'ONLINE' },
  }).catch(() => {}) // non-critical

  const now = new Date()
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())

  // Fetch today's sales with details.
  // Only count sales where the enrollment was ALSO created today — this filters out
  // installment/pending-payment collections on existing enrollments, which create a
  // new Sale row but are NOT new registrations.
  const todaySales = await prisma.sale.findMany({
    where: {
      createdAt: { gte: todayStart },
      saleStatus: { in: ['SUCCESS', 'PARTIAL'] },
      enrollment: { createdAt: { gte: todayStart } },
    },
    include: {
      student: { select: { name: true } },
      salesperson: { select: { name: true, teamId: true, avatarUrl: true } },
      course: { select: { name: true } },
      team: { select: { name: true, teamLeader: { select: { name: true } } } },
    },
    orderBy: { createdAt: 'desc' },
  })

  // Today's stats
  const todaySalesCount = todaySales.length
  const todayRevenue = todaySales.reduce((sum, s) => sum + Number(s.amount), 0)

  // Leaderboard: top executives by today's sales amount
  const executiveMap = new Map()
  todaySales.forEach((sale) => {
    const key = sale.salespersonId
    if (!executiveMap.has(key)) {
      executiveMap.set(key, {
        name: sale.salesperson.name,
        avatarUrl: sale.salesperson.avatarUrl || null,
        teamName: sale.team?.name || 'N/A',
        salesCount: 0,
        totalAmount: 0,
      })
    }
    const entry = executiveMap.get(key)
    entry.salesCount += 1
    entry.totalAmount += Number(sale.amount)
  })

  const leaderboard = Array.from(executiveMap.values())
    .sort((a, b) => b.totalAmount - a.totalAmount)
    .slice(0, 10)

  // Get latest announcements
  const announcements = await prisma.announcement.findMany({
    where: { isPublished: true },
    orderBy: { createdAt: 'desc' },
    take: 5,
    select: { id: true, title: true, content: true, priority: true, createdAt: true },
  })

  // Recent sales for feed (last 10)
  const recentSales = todaySales.slice(0, 10).map((s) => ({
    id: s.id,
    studentName: s.student.name,
    executiveName: s.salesperson.name,
    tlName: s.team?.teamLeader?.name || 'N/A',
    course: s.course.name,
    amount: Number(s.amount),
    teamName: s.team?.name || 'N/A',
    paymentTime: s.createdAt,
  }))

  return {
    success: true,
    display: { id: display.id, name: display.name, theme: display.theme },
    data: {
      todaySalesCount,
      todayRevenue,
      leaderboard,
      announcements,
      recentSales,
      lastUpdated: now.toISOString(),
    },
  }
}

// ── Mark display offline ─────────────────────────────────────────────────────
async function markDisplayOffline(prisma, token) {
  const display = await prisma.displayScreen.findUnique({ where: { token } })
  if (display) {
    await prisma.displayScreen.update({
      where: { id: display.id },
      data: { status: 'OFFLINE' },
    }).catch(() => {})
  }
}

module.exports = {
  createDisplay,
  deleteDisplay,
  generateDisplayToken,
  getDisplay,
  getDisplayDashboardData,
  listDisplays,
  markDisplayOffline,
  regenerateToken,
  updateDisplay,
  validateDisplayToken,
}
