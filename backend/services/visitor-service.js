'use strict'

/**
 * Visitor Tracking Service
 * Handles all visitor log CRUD operations and analytics aggregation.
 */

const UAParser = require('ua-parser-js')

// ── Utility helpers ───────────────────────────────────────────────────────────

function parseUserAgent(ua) {
  if (!ua) return { browser: null, os: null, deviceType: 'desktop' }
  const parsed = new UAParser(ua).getResult()
  const browser = parsed.browser?.name || null
  const os = parsed.os?.name || null
  let deviceType = 'desktop'
  if (parsed.device?.type === 'mobile') deviceType = 'mobile'
  else if (parsed.device?.type === 'tablet') deviceType = 'tablet'
  return { browser, os, deviceType }
}

function extractIp(req) {
  const forwarded = req.headers?.['x-forwarded-for']
  if (forwarded) return String(forwarded).split(',')[0].trim()
  return req.socket?.remoteAddress || null
}

// Extract clean domain from a URL string
function extractDomain(urlStr) {
  if (!urlStr) return null
  try {
    const u = new URL(urlStr.startsWith('http') ? urlStr : `https://${urlStr}`)
    return u.hostname.replace(/^www\./, '')
  } catch {
    return String(urlStr).replace(/^www\./, '').split('/')[0] || null
  }
}

// Date helpers
function startOfDay(d) {
  const dt = new Date(d)
  dt.setHours(0, 0, 0, 0)
  return dt
}
function endOfDay(d) {
  const dt = new Date(d)
  dt.setHours(23, 59, 59, 999)
  return dt
}

// ── Track a page view (public endpoint, no auth required) ────────────────────

async function trackPageView(prisma, body, req) {
  const {
    sessionId,
    page,
    referrer,
    name,
    email,
    phone,
    country,
    city,
    duration,
    sourceWebsite,
    // new fields from v2 tracker
    region,
    timezone,
    language,
    screenWidth,
    screenHeight,
    formSubmit,
    _geoEnrich,  // internal flag — geo enrichment update
  } = body

  if (!sessionId || !page) {
    const err = new Error('sessionId and page are required')
    err.statusCode = 400
    throw err
  }

  // Input length validation to prevent oversized data storage
  const MAX_SHORT = 100   // sessionId, country, city, browser, etc.
  const MAX_MEDIUM = 255  // page, referrer, email, name
  const MAX_LONG = 500    // userAgent, sourceWebsite

  function truncate(val, max) {
    if (!val || typeof val !== 'string') return val
    return val.slice(0, max)
  }

  // For geo enrichment updates — just update an existing record if possible
  // rather than creating a duplicate row
  if (_geoEnrich && country) {
    try {
      await prisma.visitorLog.updateMany({
        where: { sessionId: String(sessionId), country: null },
        data: {
          country: String(country),
          city: city ? String(city) : null,
        }
      })
    } catch {}
    return { success: true, enriched: true }
  }

  const userAgent = req.headers?.['user-agent'] || body.userAgent || null
  // IP: prefer body.ipAddress (from geo API), fall back to request IP
  const ipAddress = body.ipAddress || extractIp(req) || null
  const { browser, os, deviceType: parsedDeviceType } = parseUserAgent(userAgent)
  const deviceType = body.deviceType || parsedDeviceType

  // Resolve source website
  const originHeader = req.headers?.['origin'] || req.headers?.['referer'] || null
  const resolvedSource =
    (sourceWebsite ? extractDomain(sourceWebsite) : null) ||
    (originHeader ? extractDomain(originHeader) : null) ||
    (referrer ? extractDomain(referrer) : null) ||
    null

  const log = await prisma.visitorLog.create({
    data: {
      sessionId: truncate(String(sessionId), MAX_SHORT),
      page: truncate(String(page), MAX_MEDIUM),
      referrer: referrer ? truncate(String(referrer), MAX_MEDIUM) : null,
      sourceWebsite: resolvedSource ? truncate(resolvedSource, MAX_MEDIUM) : null,
      name: name ? truncate(String(name), MAX_MEDIUM) : null,
      email: email ? truncate(String(email).toLowerCase(), MAX_MEDIUM) : null,
      phone: phone ? truncate(String(phone), MAX_SHORT) : null,
      userAgent: userAgent ? truncate(userAgent, MAX_LONG) : null,
      ipAddress: ipAddress ? truncate(ipAddress, MAX_SHORT) : null,
      country: country ? truncate(String(country), MAX_SHORT) : null,
      city: city ? truncate(String(city), MAX_SHORT) : null,
      browser,
      os,
      deviceType,
      duration: duration ? Number(duration) : 0,
    },
  })

  return { success: true, id: log.id }
}

// ── Visitor stats (KPI cards) ─────────────────────────────────────────────────

async function getVisitorStats(prisma) {
  const now = new Date()
  const todayStart = startOfDay(now)
  const todayEnd = endOfDay(now)

  // Active = visited in last 5 minutes
  const activeThreshold = new Date(now.getTime() - 5 * 60 * 1000)

  const [
    totalPageViews,
    todayPageViews,
    activePageViews,
    allSessions,
    todaySessions,
  ] = await Promise.all([
    prisma.visitorLog.count(),
    prisma.visitorLog.count({ where: { createdAt: { gte: todayStart, lte: todayEnd } } }),
    prisma.visitorLog.count({ where: { createdAt: { gte: activeThreshold } } }),
    prisma.visitorLog.groupBy({ by: ['sessionId'] }),
    prisma.visitorLog.groupBy({ by: ['sessionId'], where: { createdAt: { gte: todayStart, lte: todayEnd } } }),
  ])

  const totalVisitors = allSessions.length
  const todayVisitors = todaySessions.length

  // Returning visitors = sessions that have > 1 visit in history
  const sessionVisitCounts = await prisma.visitorLog.groupBy({
    by: ['sessionId'],
    _count: { sessionId: true },
  })
  const returningVisitors = sessionVisitCounts.filter(s => s._count.sessionId > 1).length
  // Active unique sessions in last 5 min
  const activeSessions = await prisma.visitorLog.groupBy({
    by: ['sessionId'],
    where: { createdAt: { gte: activeThreshold } },
  })

  return {
    success: true,
    stats: {
      totalVisitors,
      activeVisitors: activeSessions.length,
      todayVisitors,
      returningVisitors,
      totalPageViews,
      todayPageViews,
    },
  }
}

// ── Visitor list (table) ──────────────────────────────────────────────────────

async function getVisitors(prisma, query) {
  const {
    search,
    searchName,
    searchEmail,
    searchPhone,
    filter,
    country,
    device,
    browser,
    sourceWebsite,  // new filter
    page = '1',
    pageSize = '25',
    sortBy = 'lastVisit',
    sortDir = 'desc',
  } = query

  const pageNum = Math.max(1, parseInt(page, 10) || 1)
  const size = Math.min(100, Math.max(1, parseInt(pageSize, 10) || 25))

  // Date filter
  const now = new Date()
  let dateFilter = {}
  if (filter === 'today') {
    dateFilter = { createdAt: { gte: startOfDay(now), lte: endOfDay(now) } }
  } else if (filter === '7days') {
    dateFilter = { createdAt: { gte: new Date(now.getTime() - 7 * 86400000) } }
  } else if (filter === '30days') {
    dateFilter = { createdAt: { gte: new Date(now.getTime() - 30 * 86400000) } }
  }

  // Build per-log filters
  const logWhere = { ...dateFilter }
  if (country) logWhere.country = { equals: country, mode: 'insensitive' }
  if (device) logWhere.deviceType = { equals: device, mode: 'insensitive' }
  if (browser) logWhere.browser = { equals: browser, mode: 'insensitive' }
  if (sourceWebsite) logWhere.sourceWebsite = { equals: sourceWebsite, mode: 'insensitive' }

  // Aggregate by session
  const allLogs = await prisma.visitorLog.findMany({
    where: logWhere,
    orderBy: { createdAt: 'asc' },
  })

  // Group by sessionId
  const sessionMap = new Map()
  for (const log of allLogs) {
    const sid = log.sessionId
    if (!sessionMap.has(sid)) {
      sessionMap.set(sid, {
        sessionId: sid,
        name: log.name,
        email: log.email,
        phone: log.phone,
        ipAddress: log.ipAddress,
        country: log.country,
        city: log.city,
        deviceType: log.deviceType,
        browser: log.browser,
        os: log.os,
        sourceWebsite: log.sourceWebsite,
        firstVisit: log.createdAt,
        lastVisit: log.createdAt,
        lastVisitedPage: log.page,
        totalVisits: 1,
        pagesViewed: new Set([log.page]),
        totalDuration: log.duration || 0,
        logs: [log],
      })
    } else {
      const session = sessionMap.get(sid)
      if (!session.name && log.name) session.name = log.name
      if (!session.email && log.email) session.email = log.email
      if (!session.phone && log.phone) session.phone = log.phone
      if (!session.sourceWebsite && log.sourceWebsite) session.sourceWebsite = log.sourceWebsite
      if (log.createdAt > session.lastVisit) {
        session.lastVisit = log.createdAt
        session.lastVisitedPage = log.page
      }
      session.totalVisits += 1
      session.pagesViewed.add(log.page)
      session.totalDuration += log.duration || 0
      session.logs.push(log)
    }
  }

  // Also propagate identity fields to all logs in session when form submit arrives
  // This means if user fills form on page 3, pages 1 & 2 also show their identity
  // We do this lazily in the aggregation below — the session already has it

  // Convert to array
  let visitors = Array.from(sessionMap.values()).map(s => ({
    ...s,
    pagesViewed: s.pagesViewed.size,
    isReturning: s.totalVisits > 1,
  }))

  // Active status: last visit in last 5 minutes
  const activeThreshold = new Date(now.getTime() - 5 * 60 * 1000)

  // Filter: new / returning
  if (filter === 'new') {
    visitors = visitors.filter(v => !v.isReturning)
  } else if (filter === 'returning') {
    visitors = visitors.filter(v => v.isReturning)
  }

  // Search filters
  const searchTerm = (search || '').toLowerCase().trim()
  const nameTerm = (searchName || '').toLowerCase().trim()
  const emailTerm = (searchEmail || '').toLowerCase().trim()
  const phoneTerm = (searchPhone || '').toLowerCase().trim()

  if (searchTerm) {
    visitors = visitors.filter(v =>
      (v.name || '').toLowerCase().includes(searchTerm) ||
      (v.email || '').toLowerCase().includes(searchTerm) ||
      (v.phone || '').toLowerCase().includes(searchTerm) ||
      v.sessionId.toLowerCase().includes(searchTerm)
    )
  }
  if (nameTerm) visitors = visitors.filter(v => (v.name || '').toLowerCase().includes(nameTerm))
  if (emailTerm) visitors = visitors.filter(v => (v.email || '').toLowerCase().includes(emailTerm))
  if (phoneTerm) visitors = visitors.filter(v => (v.phone || '').toLowerCase().includes(phoneTerm))

  // Sort
  const sortMap = {
    lastVisit: 'lastVisit',
    firstVisit: 'firstVisit',
    totalVisits: 'totalVisits',
    pagesViewed: 'pagesViewed',
  }
  const sortKey = sortMap[sortBy] || 'lastVisit'
  visitors.sort((a, b) => {
    const av = a[sortKey]
    const bv = b[sortKey]
    if (av instanceof Date && bv instanceof Date) {
      return sortDir === 'asc' ? av - bv : bv - av
    }
    return sortDir === 'asc' ? av - bv : bv - av
  })

  const total = visitors.length
  const totalPages = Math.ceil(total / size)
  const offset = (pageNum - 1) * size
  const paginatedVisitors = visitors.slice(offset, offset + size).map(v => ({
    sessionId: v.sessionId,
    name: v.name || null,
    email: v.email || null,
    phone: v.phone || null,
    ipAddress: v.ipAddress || null,
    country: v.country || null,
    city: v.city || null,
    deviceType: v.deviceType || null,
    browser: v.browser || null,
    os: v.os || null,
    sourceWebsite: v.sourceWebsite || null,
    firstVisit: v.firstVisit,
    lastVisit: v.lastVisit,
    lastVisitedPage: v.lastVisitedPage,
    totalVisits: v.totalVisits,
    pagesViewed: v.pagesViewed,
    totalDuration: v.totalDuration,
    isOnline: v.lastVisit >= activeThreshold,
    isReturning: v.isReturning,
  }))

  return {
    success: true,
    visitors: paginatedVisitors,
    pagination: { page: pageNum, pageSize: size, total, totalPages },
  }
}

// ── Visitor detail (single session) ──────────────────────────────────────────

async function getVisitorDetail(prisma, sessionId) {
  if (!sessionId) {
    const err = new Error('sessionId is required')
    err.statusCode = 400
    throw err
  }

  const logs = await prisma.visitorLog.findMany({
    where: { sessionId },
    orderBy: { createdAt: 'asc' },
  })

  if (logs.length === 0) {
    const err = new Error('Visitor not found')
    err.statusCode = 404
    throw err
  }

  // Aggregate session info
  const first = logs[0]
  const last = logs[logs.length - 1]
  let name = null
  let email = null
  let phone = null

  for (const log of logs) {
    if (!name && log.name) name = log.name
    if (!email && log.email) email = log.email
    if (!phone && log.phone) phone = log.phone
  }

  const now = new Date()
  const activeThreshold = new Date(now.getTime() - 5 * 60 * 1000)
  const totalDuration = logs.reduce((acc, l) => acc + (l.duration || 0), 0)
  const uniquePages = new Set(logs.map(l => l.page))

  const pageHistory = logs.map(log => ({
    id: log.id,
    page: log.page,
    referrer: log.referrer,
    visitedAt: log.createdAt,
    duration: log.duration || 0,
  }))

  return {
    success: true,
    visitor: {
      sessionId,
      name,
      email,
      phone,
      ipAddress: first.ipAddress,
      country: first.country,
      city: first.city,
      deviceType: first.deviceType,
      browser: first.browser,
      os: first.os,
      sourceWebsite: first.sourceWebsite || null,
      firstVisit: first.createdAt,
      lastVisit: last.createdAt,
      entryPage: first.page,
      exitPage: last.page,
      totalVisits: logs.length,
      pagesViewed: uniquePages.size,
      totalDuration,
      isOnline: last.createdAt >= activeThreshold,
      isReturning: logs.length > 1,
      pageHistory,
    },
  }
}

// ── Filter options (distinct values for dropdowns) ──────────────────────────

async function getVisitorFilterOptions(prisma) {
  const [countries, devices, browsers, sources] = await Promise.all([
    prisma.visitorLog.groupBy({ by: ['country'], where: { country: { not: null } }, orderBy: { country: 'asc' } }),
    prisma.visitorLog.groupBy({ by: ['deviceType'], where: { deviceType: { not: null } } }),
    prisma.visitorLog.groupBy({ by: ['browser'], where: { browser: { not: null } }, orderBy: { browser: 'asc' } }),
    prisma.visitorLog.groupBy({ by: ['sourceWebsite'], where: { sourceWebsite: { not: null } }, orderBy: { sourceWebsite: 'asc' } }),
  ])

  return {
    success: true,
    countries: countries.map(r => r.country).filter(Boolean),
    devices: devices.map(r => r.deviceType).filter(Boolean),
    browsers: browsers.map(r => r.browser).filter(Boolean),
    sources: sources.map(r => r.sourceWebsite).filter(Boolean),
  }
}

module.exports = {
  trackPageView,
  getVisitorStats,
  getVisitors,
  getVisitorDetail,
  getVisitorFilterOptions,
}
