const crypto = require('crypto')

const DEFAULT_STATUS = 'ISSUED'

function badRequest(message) {
  const error = new Error(message)
  error.statusCode = 400
  throw error
}

function notFound(message) {
  const error = new Error(message)
  error.statusCode = 404
  throw error
}

function required(value, field) {
  if (typeof value !== 'string' || !value.trim()) badRequest(`${field} is required`)
  return value.trim()
}

function optional(value) {
  if (value === undefined || value === null || value === '') return null
  return String(value).trim() || null
}

function certificateTemplatePath(value) {
  const rawPath = required(value, 'pdfPath').replace(/\\/g, '/')
  const normalized = rawPath.replace(/^\.\//, '')
  const prefix = 'backend/uploads/certificate-templates/'

  if (
    !normalized.startsWith(prefix) ||
    normalized.includes('..') ||
    !/^[a-zA-Z0-9._/-]+\.pdf$/i.test(normalized)
  ) {
    badRequest('pdfPath must reference a server-managed certificate template')
  }

  return normalized
}

function dateValue(value, field, fallback = null) {
  if (!value) {
    if (fallback) return fallback
    badRequest(`${field} is required`)
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) badRequest(`${field} must be a valid date`)
  return date
}

function normalizeStatus(value) {
  return String(value || DEFAULT_STATUS).trim().toUpperCase()
}

function createCourseCode(courseName) {
  const words = String(courseName || '')
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)

  if (!words.length) return 'COURSE'
  if (words.length === 1) return words[0].slice(0, 8)
  return words.map(word => word.slice(0, 3)).join('').slice(0, 10)
}

function randomCode(length = 6) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = crypto.randomBytes(length)
  let value = ''
  for (const byte of bytes) value += alphabet[byte % alphabet.length]
  return value
}

function certificateShape(row) {
  return {
    id: row.id,
    certificateId: row.certificateId,
    studentName: row.studentName,
    email: row.email,
    contactNumber: row.contactNumber || null,
    courseName: row.courseName,
    duration: row.duration,
    startDate: row.startDate,
    endDate: row.endDate,
    issueDate: row.issueDate,
    certificateType: row.certificateType,
    pdfPath: row.pdfPath,
    status: row.status,
    createdAt: row.createdAt,
    auditLogs: row.auditLogs?.map(log => ({
      id: log.id,
      action: log.action,
      userId: log.userId,
      userName: log.user?.name || '',
      userEmail: log.user?.email || '',
      createdAt: log.createdAt,
    })) || [],
  }
}

async function generateCertificateId(prisma, courseName, issueDate = new Date()) {
  const year = issueDate.getUTCFullYear()
  const courseCode = createCourseCode(courseName)

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const certificateId = `ADY-${year}-${courseCode}-${randomCode()}`
    const existing = await prisma.studentCertificate.findUnique({ where: { certificateId } })
    if (!existing) return certificateId
  }

  badRequest('Unable to generate a unique certificate ID. Please try again.')
}

async function writeAuditLog(prisma, action, actorId, certificateId) {
  if (!actorId) return null
  return prisma.certificateAuditLog.create({
    data: { action, userId: actorId, certificateId },
  })
}

async function preventDuplicate(prisma, input, excludeId = null) {
  const email = required(input.email, 'email').toLowerCase()
  const courseName = required(input.courseName, 'courseName')
  const certificateType = required(input.certificateType, 'certificateType')
  const studentName = required(input.studentName, 'studentName')
  const duration = required(input.duration, 'duration')
  const contactNumber = optional(input.contactNumber)

  const duplicate = await prisma.studentCertificate.findFirst({
    where: {
      email: { equals: email, mode: 'insensitive' },
      courseName: { equals: courseName, mode: 'insensitive' },
      certificateType: { equals: certificateType, mode: 'insensitive' },
      studentName: { equals: studentName, mode: 'insensitive' },
      duration: { equals: duration, mode: 'insensitive' },
      contactNumber: contactNumber
        ? { equals: contactNumber, mode: 'insensitive' }
        : { equals: null },
      status: { not: 'REVOKED' },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { id: true, certificateId: true },
  })

  if (duplicate) {
    const error = new Error(`Certificate already exists for this student, course and certificate type: ${duplicate.certificateId}`)
    error.statusCode = 409
    throw error
  }
}

async function createCertificate(prisma, input, actorId) {
  await preventDuplicate(prisma, input)

  const issueDate = dateValue(input.issueDate, 'issueDate', new Date())
  const certificateId = optional(input.certificateId) || await generateCertificateId(prisma, input.courseName, issueDate)

  const existingId = await prisma.studentCertificate.findUnique({ where: { certificateId } })
  if (existingId) {
    const error = new Error(`Certificate ID already exists: ${certificateId}`)
    error.statusCode = 409
    throw error
  }

  const certificate = await prisma.$transaction(async tx => {
    const row = await tx.studentCertificate.create({
      data: {
        certificateId,
        studentName: required(input.studentName, 'studentName'),
        email: required(input.email, 'email').toLowerCase(),
        contactNumber: optional(input.contactNumber),
        courseName: required(input.courseName, 'courseName'),
        duration: required(input.duration, 'duration'),
        startDate: dateValue(input.startDate, 'startDate'),
        endDate: dateValue(input.endDate, 'endDate'),
        issueDate,
        certificateType: required(input.certificateType, 'certificateType'),
        pdfPath: certificateTemplatePath(input.pdfPath),
        status: normalizeStatus(input.status),
      },
    })
    await writeAuditLog(tx, 'CREATE', actorId, row.certificateId)
    return row
  })

  return { success: true, certificate: certificateShape(certificate) }
}

function buildCertificateWhere(query = {}) {
  const search = optional(query.q || query.search)
  const status = optional(query.status)
  const certificateType = optional(query.certificateType || query.type)
  const excludeType = optional(query.excludeType)
  const courseName = optional(query.courseName || query.course)
  const email = optional(query.email)
  const from = optional(query.from || query.issueFrom)
  const to = optional(query.to || query.issueTo)

  return {
    ...(status ? (status.toUpperCase() === 'ISSUED' ? {
      status: { not: 'REVOKED' },
      auditLogs: {
        some: { action: 'EMAIL_SENT' }
      }
    } : status.toUpperCase() === 'NOT_ISSUED' ? {
      status: { not: 'REVOKED' },
      auditLogs: {
        none: { action: 'EMAIL_SENT' }
      }
    } : { status: status.toUpperCase() }) : {}),
    ...(certificateType ? { certificateType } : (excludeType ? { certificateType: { not: excludeType } } : {})),
    ...(courseName ? { courseName: { contains: courseName, mode: 'insensitive' } } : {}),
    ...(email ? { email: { contains: email.toLowerCase(), mode: 'insensitive' } } : {}),
    ...(from || to ? {
      issueDate: {
        ...(from ? { gte: dateValue(from, 'from') } : {}),
        ...(to ? { lte: dateValue(to, 'to') } : {}),
      },
    } : {}),
    ...(search ? {
      OR: [
        { certificateId: { contains: search, mode: 'insensitive' } },
        { studentName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search.toLowerCase(), mode: 'insensitive' } },
        { courseName: { contains: search, mode: 'insensitive' } },
        { certificateType: { contains: search, mode: 'insensitive' } },
      ],
    } : {}),
  }
}

function pageOptions(query = {}) {
  const take = Math.min(Math.max(Number(query.limit || 50), 1), 100)
  const page = Math.max(Number(query.page || 1), 1)
  return { take, skip: (page - 1) * take, page }
}

async function listCertificates(prisma, query = {}) {
  const where = buildCertificateWhere(query)
  const { take, skip, page } = pageOptions(query)
  const [total, rows] = await Promise.all([
    prisma.studentCertificate.count({ where }),
    prisma.studentCertificate.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }],
      include: {
        auditLogs: {
          include: { user: { select: { id: true, name: true, email: true } } },
          orderBy: { createdAt: 'desc' },
        },
      },
      take,
      skip,
    }),
  ])

  return {
    success: true,
    certificates: rows.map(certificateShape),
    pagination: { page, limit: take, total },
  }
}

async function searchCertificates(prisma, query = {}) {
  return listCertificates(prisma, { ...query, q: query.q || query.search || '' })
}

async function filterCertificates(prisma, query = {}) {
  return listCertificates(prisma, query)
}

async function getCertificate(prisma, id) {
  const row = await prisma.studentCertificate.findFirst({
    where: {
      OR: [{ id }, { certificateId: id }],
    },
    include: {
      auditLogs: {
        include: { user: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: 'desc' },
      },
    },
  })
  if (!row) notFound('Certificate not found')
  return { success: true, certificate: certificateShape(row) }
}

module.exports = {
  buildCertificateWhere,
  certificateTemplatePath,
  certificateShape,
  createCertificate,
  filterCertificates,
  generateCertificateId,
  getCertificate,
  listCertificates,
  searchCertificates,
  writeAuditLog,
}
