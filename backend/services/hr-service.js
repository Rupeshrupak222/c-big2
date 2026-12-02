const { provisionLogin, ensureUserArchiveSchema, removeOrArchiveUser } = require('./user-management-service')
const crypto = require('crypto')
const { deleteFirebaseAnnouncement, publishAnnouncementToFirebase } = require('./firebase-sync-service')
const { notifyHrmsEmployeeChange } = require('./hrms-sync-service')
const { isLeadGenUser } = require('./lead-gen-directory')
const { ensureSalesPayrollSchema, computeBulkSalesPayroll } = require('./sales-payroll-service')

const EMPLOYEE_ROLES = ['ADMIN', 'SUPER_ADMIN', 'HR', 'TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER', 'SALES_MEMBER', 'TECH_LEAD', 'TECH', 'OPERATIONAL_HEAD']
const ATTENDANCE_STATUSES = ['PRESENT', 'ABSENT', 'LATE', 'HALF_DAY', 'WORK_FROM_HOME', 'LEAVE']
const LEAVE_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']
const JOB_STATUSES = ['OPEN', 'PAUSED', 'CLOSED']
const APPLICATION_STAGES = ['APPLIED', 'SCREENING', 'INTERVIEW', 'OFFERED', 'HIRED', 'REJECTED']
const PAYROLL_STATUSES = ['DRAFT', 'PROCESSING', 'PAID', 'FAILED']
const DOCUMENT_STATUSES = ['ACTIVE', 'EXPIRED', 'PENDING_REVIEW']
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT']
const EMPLOYMENT_TYPES = ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN']

function badRequest(message, field = null) {
  const error = new Error(message)
  error.statusCode = 400
  if (field) {
    error.field = field
    error.fieldErrors = { [field]: message }
  }
  throw error
}

function conflict(message, field = null) {
  const error = new Error(message)
  error.statusCode = 409
  if (field) {
    error.field = field
    error.fieldErrors = { [field]: message }
  }
  throw error
}

function notFound(message) {
  const error = new Error(message)
  error.statusCode = 404
  throw error
}

function required(value, field) {
  if (typeof value !== 'string' || !value.trim()) badRequest(`${field} is required`, field)
  return value.trim()
}

function normalizePhone10(value, field = 'mobile') {
  const raw = required(String(value || ''), field).replace(/\D/g, '')
  let normalized = raw
  if (normalized.length === 11 && normalized.startsWith('0')) {
    normalized = normalized.slice(1)
  } else if (normalized.length === 12 && normalized.startsWith('91')) {
    normalized = normalized.slice(2)
  }
  if (!/^\d{10}$/.test(normalized)) {
    badRequest('Please enter a valid 10-digit mobile number.', field)
  }
  return normalized
}

function validateEmailAddress(value, field = 'email') {
  const cleaned = required(value, field).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
    badRequest('Please enter a valid email address.', field)
  }
  return cleaned
}

function optional(value) {
  if (value === undefined || value === null || value === '') return null
  return String(value).trim() || null
}

function numberValue(value, field, fallback = 0) {
  if (value === undefined || value === null || value === '') return fallback
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) badRequest(`${field} must be a valid number`, field)
  return parsed
}

function integerValue(value, field, fallback = 0) {
  const parsed = numberValue(value, field, fallback)
  if (!Number.isInteger(parsed)) badRequest(`${field} must be a whole number`, field)
  return parsed
}

function dateValue(value, field, nullable = false) {
  if (!value) {
    if (nullable) return null
    badRequest(`${field} is required`, field)
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) badRequest(`${field} must be a valid date`, field)
  return date
}

function calendarDate(value, field = 'date') {
  const raw = required(String(value || ''), field)
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) badRequest(`${field} must use YYYY-MM-DD format`, field)
  return new Date(`${match[1]}-${match[2]}-${match[3]}T00:00:00.000Z`)
}

function monthDate(value) {
  const raw = required(String(value || ''), 'payrollMonth')
  const match = raw.match(/^(\d{4})-(\d{2})/)
  if (!match) badRequest('payrollMonth must use YYYY-MM format', 'payrollMonth')
  return new Date(`${match[1]}-${match[2]}-01T00:00:00.000Z`)
}

function enumValue(value, allowed, field, fallback) {
  const normalized = String(value || fallback || '').trim().toUpperCase()
  if (!allowed.includes(normalized)) badRequest(`${field} is invalid`, field)
  return normalized
}

// Demo/test account emails — hidden from all views
const DEMO_EMAILS = ['demoemployee@gmail.com', 'demoteamleader@gmail.com', 'demohr@gmail.com', 'demomanager@gmail.com', 'demooperation@gmail.com']

function employeeWhere(includeLeadGenTl = true) {
  // Exclude ADMIN and SUPER_ADMIN from the employee list — they are system accounts,
  // not staff members, and should not appear in HR/employee views.
  // Also exclude demo/test accounts and explicitly archived/deleted accounts.
  const roles = includeLeadGenTl
    ? ['HR', 'TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER', 'SALES_MEMBER', 'TECH_LEAD', 'TECH', 'OPERATIONAL_HEAD']
    : ['HR', 'TEAM_LEADER', 'SALES_MEMBER', 'TECH_LEAD', 'TECH', 'OPERATIONAL_HEAD']
  return { deletedAt: null, role: { in: roles }, email: { notIn: DEMO_EMAILS } }
}

function normalizeEmployeeInput(input) {
  const rawRole = String(input.role || '').trim().toUpperCase()
  if (rawRole === 'LEAD_GEN_EMPLOYEE') {
    const dept = optional(input.department) || 'Lead Generation'
    const desig = optional(input.designation) || 'Lead Gen Specialist'
    const spec = optional(input.specialization)
    const hasLeadGenTag = `${dept} ${desig} ${spec || ''}`.toLowerCase().includes('lead gen')
    return {
      ...input,
      role: 'SALES_MEMBER',
      designation: desig,
      department: dept,
      specialization: hasLeadGenTag ? spec : (spec || 'Lead Generation'),
    }
  }
  if (rawRole === 'SALES_MEMBER') {
    const spec = optional(input.specialization)
    return {
      ...input,
      specialization: spec && spec.toLowerCase().includes('lead gen') ? null : spec,
    }
  }
  if (rawRole === 'LEAD_GEN_TEAM_LEADER') {
    const dept = optional(input.department) || 'Lead Generation'
    const desig = optional(input.designation) || 'Lead Gen Team Leader'
    const spec = optional(input.specialization)
    const hasLeadGenTag = `${dept} ${desig} ${spec || ''}`.toLowerCase().includes('lead gen')
    return {
      ...input,
      role: 'TEAM_LEADER',
      designation: desig,
      department: dept,
      specialization: hasLeadGenTag ? spec : (spec || 'Lead Generation'),
      teamName: optional(input.teamName) || 'Lead Generation',
    }
  }
  if (rawRole === 'TEAM_LEADER') {
    const spec = optional(input.specialization)
    return {
      ...input,
      specialization: spec && spec.toLowerCase().includes('lead gen') ? null : spec,
    }
  }
  return input
}

function employeeShape(user) {
  const profile = user.employeeProfile || user.EmployeeProfile
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    mobile: user.mobile,
    employeeId: user.employeeId,
    designation: user.designation,
    specialization: user.specialization,
    joiningDate: user.joiningDate,
    role: user.role,
    isLeadGen: isLeadGenUser(user),
    teamId: user.leadingTeam?.id || user.teamId,
    teamName: user.leadingTeam?.name || user.team?.name || '',
    reportingManager: (user.role === 'TEAM_LEADER' || user.role === 'LEAD_GEN_TEAM_LEADER') ? '' : user.team?.teamLeader?.name || '',
    isActive: user.isActive,
    department: profile?.department || user.specialization || user.designation || 'General',
    dateOfBirth: profile?.dateOfBirth || null,
    gender: profile?.gender || '',
    address: profile?.address || '',
    emergencyContactName: profile?.emergencyContactName || '',
    emergencyContactPhone: profile?.emergencyContactPhone || '',
    employmentType: profile?.employmentType || 'FULL_TIME',
    baseSalary: Number(profile?.baseSalary || 0),
    bankName: profile?.bankName || '',
    bankAccountNumber: profile?.bankAccountNumber || '',
    bankIfsc: profile?.bankIfsc || '',
    panNumber: profile?.panNumber || '',
    uanNumber: profile?.uanNumber || '',
    notes: profile?.notes || '',
    onboardingDate: profile?.onboardingDate || null,
    ojtStartDate: profile?.ojtStartDate || null,
    ojtEndDate: profile?.ojtEndDate || null,
    trainingStartDate: profile?.trainingStartDate || null,
    trainingEndDate: profile?.trainingEndDate || null,
    probationPeriod: profile?.probationPeriod || '',
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  }
}

async function listEmployeeRows(prisma) {
  await ensureUserArchiveSchema(prisma).catch(() => {})
  try {
    return await prisma.user.findMany({
      where: employeeWhere(true),
      include: {
        employeeProfile: true,
        leadingTeam: true,
        team: { include: { teamLeader: true } },
      },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    })
  } catch (err) {
    if (String(err?.message || '').includes('LEAD_GEN_TEAM_LEADER') || String(err?.message || '').includes('22P02')) {
      return await prisma.user.findMany({
        where: employeeWhere(false),
        include: {
          employeeProfile: true,
          leadingTeam: true,
          team: { include: { teamLeader: true } },
        },
        orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      })
    }
    throw err
  }
}

async function getEmployees(prisma) {
  const [users, teams, trainingData] = await Promise.all([
    listEmployeeRows(prisma),
    prisma.team.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.$queryRawUnsafe(`SELECT "userId", "onboardingDate", "ojtStartDate", "ojtEndDate", "trainingStartDate", "trainingEndDate", "probationPeriod" FROM "EmployeeProfile"`).catch(() => []),
  ])
  // Build a lookup map for training fields by userId
  const trainingMap = new Map()
  for (const row of trainingData) {
    trainingMap.set(row.userId, row)
  }
  const employees = users.map(user => {
    const shaped = employeeShape(user)
    const training = trainingMap.get(user.id)
    if (training) {
      shaped.onboardingDate = training.onboardingDate || null
      shaped.ojtStartDate = training.ojtStartDate || null
      shaped.ojtEndDate = training.ojtEndDate || null
      shaped.trainingStartDate = training.trainingStartDate || null
      shaped.trainingEndDate = training.trainingEndDate || null
      shaped.probationPeriod = training.probationPeriod || ''
    }
    return shaped
  })
  return { success: true, employees, teams }
}

async function createEmployee(prisma, rawInput) {
  const input = normalizeEmployeeInput(rawInput)
  const name = required(input.name, 'name')
  const email = validateEmailAddress(input.email, 'email')
  const mobile = normalizePhone10(input.mobile, 'mobile')
  const password = required(input.password, 'password')
  const role = enumValue(input.role, EMPLOYEE_ROLES, 'role', 'SALES_MEMBER')
  const employmentType = enumValue(input.employmentType, EMPLOYMENT_TYPES, 'employmentType', 'FULL_TIME')
  const employeeId = optional(input.employeeId)
  const baseSalary = numberValue(input.baseSalary, 'baseSalary')

  if (password.length < 8) badRequest('Password must contain at least 8 characters.', 'password')
  if (baseSalary < 0) badRequest('Base salary cannot be negative.', 'baseSalary')
  if ((role === 'TEAM_LEADER' || role === 'LEAD_GEN_TEAM_LEADER') && !optional(input.teamName)) {
    badRequest('Team name is required for Team Leaders.', 'teamName')
  }

  // Pre-check duplicates cleanly so users receive immediate field-specific feedback
  if (prisma.user?.findFirst) {
    const existingEmail = await prisma.user.findFirst({ where: { email }, select: { id: true } })
    if (existingEmail) conflict('An account with this email address already exists. Please use a different email.', 'email')

    const existingMobile = await prisma.user.findFirst({ where: { mobile }, select: { id: true } })
    if (existingMobile) conflict('An account with this mobile number already exists. Please use a different mobile number.', 'mobile')

    if (employeeId) {
      const existingEmpId = await prisma.user.findFirst({ where: { employeeId }, select: { id: true } })
      if (existingEmpId) conflict('An employee with this Employee ID already exists. Please use a unique Employee ID.', 'employeeId')
    }
  }

  const result = await prisma.$transaction(async tx => {
    let user = await tx.user.create({
      data: {
        name,
        email,
        mobile,
        employeeId,
        designation: optional(input.designation),
        specialization: optional(input.specialization),
        joiningDate: input.joiningDate ? dateValue(input.joiningDate, 'joiningDate') : new Date(),
        role,
        teamId: (role === 'SALES_MEMBER' || role === 'TECH') ? optional(input.teamId) : null,
        isActive: input.isActive !== false,
        employeeProfile: {
          create: {
            id: crypto.randomUUID(),
            department: required(input.department || input.specialization || input.designation || 'General', 'department'),
            dateOfBirth: input.dateOfBirth ? dateValue(input.dateOfBirth, 'dateOfBirth') : null,
            gender: optional(input.gender),
            address: input.currentAddress || input.permanentAddress
              ? `Permanent: ${input.permanentAddress || ''}${input.currentAddress ? ' | Current: ' + input.currentAddress : ''}`
              : optional(input.address),
            emergencyContactName: optional(input.emergencyContactName),
            emergencyContactPhone: optional(input.emergencyContactPhone),
            employmentType,
            baseSalary,
            bankName: optional(input.bankName),
            bankAccountNumber: optional(input.bankAccountNumber),
            bankIfsc: optional(input.bankIfsc),
            panNumber: optional(input.panNumber),
            uanNumber: optional(input.uanNumber),
            notes: optional(input.notes),
            updatedAt: new Date(),
          },
        },
      },
    })

    if (role === 'TEAM_LEADER' || role === 'LEAD_GEN_TEAM_LEADER') {
      const team = await tx.team.create({
        data: {
          id: crypto.randomUUID(),
          name: required(input.teamName, 'teamName'),
          teamLeaderId: user.id,
          updatedAt: new Date(),
        },
      })
      user = await tx.user.update({
        where: { id: user.id },
        data: { teamId: team.id },
      })
    }

    user = await tx.user.findUnique({
      where: { id: user.id },
      include: {
        employeeProfile: true,
        leadingTeam: true,
        team: { include: { teamLeader: true } },
      },
    })
    return employeeShape(user)
  })

  const login = await provisionLogin({
    email,
    password,
    role,
    employeeId: result.employeeId,
    name,
    teamName: result.teamName,
  })

  if (login.authError) {
    await prisma.user.delete({ where: { id: result.id } })
    const error = new Error(`Employee login could not be created: ${login.authError}`)
    error.statusCode = 502
    throw error
  }

  // Update training & probation fields via raw SQL (columns may not be in generated Prisma client yet)
  const profile = await prisma.employeeProfile.findUnique({ where: { userId: result.id } })
  if (profile && (input.onboardingDate || input.ojtStartDate || input.ojtEndDate || input.trainingStartDate || input.trainingEndDate || input.probationPeriod)) {
    await prisma.$executeRawUnsafe(
      `UPDATE "EmployeeProfile" SET "onboardingDate" = $1, "ojtStartDate" = $2, "ojtEndDate" = $3, "trainingStartDate" = $4, "trainingEndDate" = $5, "probationPeriod" = $6 WHERE "id" = $7`,
      input.onboardingDate ? dateValue(input.onboardingDate, 'onboardingDate') : null,
      input.ojtStartDate ? dateValue(input.ojtStartDate, 'ojtStartDate') : null,
      input.ojtEndDate ? dateValue(input.ojtEndDate, 'ojtEndDate') : null,
      input.trainingStartDate ? dateValue(input.trainingStartDate, 'trainingStartDate') : null,
      input.trainingEndDate ? dateValue(input.trainingEndDate, 'trainingEndDate') : null,
      optional(input.probationPeriod) || null,
      profile.id,
    )
  }

  // Notify HRMS about new employee (fire-and-forget)
  notifyHrmsEmployeeChange(prisma, result.id, 'employee.created').catch(() => { })

  return { success: true, employee: result, login }
}

async function updateEmployee(prisma, id, rawInput) {
  const input = normalizeEmployeeInput(rawInput)
  const existing = await prisma.user.findUnique({ where: { id } })
  if (!existing || !EMPLOYEE_ROLES.includes(existing.role)) notFound('Employee not found')

  const baseSalary = numberValue(input.baseSalary, 'baseSalary')
  if (baseSalary < 0) badRequest('Base salary cannot be negative.', 'baseSalary')

  const profileData = {
    department: required(input.department || input.specialization || input.designation || 'General', 'department'),
    dateOfBirth: input.dateOfBirth ? dateValue(input.dateOfBirth, 'dateOfBirth') : null,
    gender: optional(input.gender),
    address: input.currentAddress || input.permanentAddress
      ? `Permanent: ${input.permanentAddress || ''}${input.currentAddress ? ' | Current: ' + input.currentAddress : ''}`
      : optional(input.address),
    emergencyContactName: optional(input.emergencyContactName),
    emergencyContactPhone: optional(input.emergencyContactPhone),
    employmentType: enumValue(input.employmentType, EMPLOYMENT_TYPES, 'employmentType', 'FULL_TIME'),
    baseSalary,
    bankName: optional(input.bankName),
    bankAccountNumber: optional(input.bankAccountNumber),
    bankIfsc: optional(input.bankIfsc),
    panNumber: optional(input.panNumber),
    uanNumber: optional(input.uanNumber),
    notes: optional(input.notes),
  }

  // Allow HR to change the login email. It's the login identifier, so normalise it
  // and reject if another user already owns it.
  let emailUpdate = {}
  if (input.email && String(input.email).trim().toLowerCase() !== existing.email) {
    const newEmail = validateEmailAddress(input.email, 'email')
    const clash = prisma.user?.findFirst ? await prisma.user.findFirst({ where: { email: newEmail }, select: { id: true } }) : null
    if (clash && clash.id !== id) conflict('An account with this email address already exists. Please use a different email.', 'email')
    emailUpdate = { email: newEmail }
  }

  const nextMobile = normalizePhone10(input.mobile || existing.mobile, 'mobile')
  if (nextMobile !== existing.mobile && prisma.user?.findFirst) {
    const mobileClash = await prisma.user.findFirst({ where: { mobile: nextMobile }, select: { id: true } })
    if (mobileClash && mobileClash.id !== id) conflict('An account with this mobile number already exists. Please use a different mobile number.', 'mobile')
  }

  const nextEmployeeId = optional(input.employeeId)
  if (nextEmployeeId && nextEmployeeId !== existing.employeeId && prisma.user?.findFirst) {
    const empIdClash = await prisma.user.findFirst({ where: { employeeId: nextEmployeeId }, select: { id: true } })
    if (empIdClash && empIdClash.id !== id) conflict('An employee with this Employee ID already exists. Please use a unique Employee ID.', 'employeeId')
  }

  const user = await prisma.user.update({
    where: { id },
    data: {
      ...emailUpdate,
      name: required(input.name || existing.name, 'name'),
      mobile: nextMobile,
      employeeId: nextEmployeeId,
      designation: optional(input.designation),
      specialization: optional(input.specialization),
      joiningDate: input.joiningDate ? dateValue(input.joiningDate, 'joiningDate') : existing.joiningDate,
      teamId: input.teamId !== undefined ? (input.teamId || null) : existing.teamId,
      isActive: input.isActive !== false,
      ...(input.role && input.role !== existing.role && EMPLOYEE_ROLES.includes(input.role) ? { role: input.role } : {}),
      employeeProfile: {
        upsert: {
          create: { id: crypto.randomUUID(), ...profileData, updatedAt: new Date() },
          update: profileData,
        },
      },
    },
    include: {
      employeeProfile: true,
      leadingTeam: true,
      team: { include: { teamLeader: true } },
    },
  })

  // Update training & probation fields via raw SQL (these columns may not be in generated Prisma client yet)
  const userProfile = user.employeeProfile || user.EmployeeProfile
  if (userProfile) {
    await prisma.$executeRawUnsafe(
      `UPDATE "EmployeeProfile" SET "onboardingDate" = $1, "ojtStartDate" = $2, "ojtEndDate" = $3, "trainingStartDate" = $4, "trainingEndDate" = $5, "probationPeriod" = $6 WHERE "id" = $7`,
      input.onboardingDate ? dateValue(input.onboardingDate, 'onboardingDate') : null,
      input.ojtStartDate ? dateValue(input.ojtStartDate, 'ojtStartDate') : null,
      input.ojtEndDate ? dateValue(input.ojtEndDate, 'ojtEndDate') : null,
      input.trainingStartDate ? dateValue(input.trainingStartDate, 'trainingStartDate') : null,
      input.trainingEndDate ? dateValue(input.trainingEndDate, 'trainingEndDate') : null,
      optional(input.probationPeriod) || null,
      userProfile.id,
    )
  }

  // Re-fetch with updated training fields
  const updated = await prisma.user.findUnique({
    where: { id },
    include: {
      employeeProfile: true,
      leadingTeam: true,
      team: { include: { teamLeader: true } },
    },
  })

  const shaped = employeeShape(updated)
  // Fetch training fields via raw SQL since they may not be in Prisma client yet
  const trainingRows = await prisma.$queryRawUnsafe(
    `SELECT "onboardingDate", "ojtStartDate", "ojtEndDate", "trainingStartDate", "trainingEndDate", "probationPeriod" FROM "EmployeeProfile" WHERE "userId" = $1`,
    id
  ).catch(() => [])
  if (trainingRows.length > 0) {
    const t = trainingRows[0]
    shaped.onboardingDate = t.onboardingDate || null
    shaped.ojtStartDate = t.ojtStartDate || null
    shaped.ojtEndDate = t.ojtEndDate || null
    shaped.trainingStartDate = t.trainingStartDate || null
    shaped.trainingEndDate = t.trainingEndDate || null
    shaped.probationPeriod = t.probationPeriod || ''
  }

  // Notify HRMS about employee update (fire-and-forget)
  notifyHrmsEmployeeChange(prisma, id, 'employee.updated').catch(() => { })

  return { success: true, employee: shaped }
}

async function deactivateEmployee(prisma, id) {
  const existing = await prisma.user.findUnique({ where: { id } })
  if (!existing || !EMPLOYEE_ROLES.includes(existing.role)) notFound('Employee not found')
  await prisma.user.update({ where: { id }, data: { isActive: false } })

  // Notify HRMS about deactivation (fire-and-forget)
  notifyHrmsEmployeeChange(prisma, id, 'employee.deactivated').catch(() => { })

  return { success: true, employeeId: id, isActive: false }
}

async function archiveEmployee(prisma, id) {
  await ensureUserArchiveSchema(prisma).catch(() => { })
  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({
      where: { id },
      select: { id: true, role: true },
    })
    if (!existing || !EMPLOYEE_ROLES.includes(existing.role) || ['ADMIN', 'SUPER_ADMIN'].includes(existing.role)) {
      notFound('Employee not found')
    }

    const { archived } = await removeOrArchiveUser(tx, id)
    return { archived }
  })

  notifyHrmsEmployeeChange(prisma, id, 'employee.deactivated').catch(() => { })
  return { success: true, employeeId: id, deletedId: id, archived: result.archived }
}

async function getDashboard(prisma) {
  await ensureUserArchiveSchema(prisma).catch(() => { })
  const now = new Date()
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
  const monthEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1))
  const weekAhead = new Date(now.getTime() + 7 * 86400000)

  // Run all independent queries in parallel — was sequential (8 round-trips → 1)
  const [
    totalEmployees,
    activeEmployees,
    newHiresThisMonth,
    openPositions,
    pendingLeaves,
    attendance,
    profiles,
    topPerformers,
    pendingLeaveRows,
    recentUsers,
  ] = await Promise.all([
    prisma.user.count({ where: { ...employeeWhere(), isActive: true } }),
    prisma.user.count({ where: { ...employeeWhere(), isActive: true } }),
    prisma.user.count({
      where: {
        ...employeeWhere(),
        OR: [
          { joiningDate: { gte: monthStart, lt: monthEnd } },
          { joiningDate: null, createdAt: { gte: monthStart, lt: monthEnd } },
        ],
      },
    }),
    prisma.jobOpening.count({ where: { status: 'OPEN' } }),
    prisma.leaveRequest.count({ where: { status: 'PENDING' } }),
    prisma.attendanceRecord.groupBy({
      by: ['status'],
      where: { date: { gte: monthStart, lt: monthEnd } },
      _count: true,
    }),
    prisma.employeeProfile.findMany({
      where: { dateOfBirth: { not: null }, User: { isActive: true, role: { in: EMPLOYEE_ROLES } } },
      select: { dateOfBirth: true },
    }),
    prisma.performanceReview.findMany({
      include: { user: { include: { employeeProfile: true } } },
      orderBy: [{ overallScore: 'desc' }, { createdAt: 'desc' }],
      take: 5,
    }),
    prisma.leaveRequest.findMany({
      where: { status: 'PENDING' },
      include: { user: true },
      orderBy: { createdAt: 'asc' },
      take: 6,
    }),
    prisma.user.findMany({
      where: employeeWhere(),
      include: {
        employeeProfile: true,
        leadingTeam: true,
        team: { include: { teamLeader: true } },
      },
      orderBy: [{ joiningDate: 'desc' }, { createdAt: 'desc' }],
      take: 6,
    }),
  ])

  const attendanceTotal = attendance.reduce((sum, item) => sum + item._count, 0)
  const attended = attendance.reduce((sum, item) => {
    if (['PRESENT', 'LATE', 'WORK_FROM_HOME'].includes(item.status)) return sum + item._count
    if (item.status === 'HALF_DAY') return sum + item._count * 0.5
    return sum
  }, 0)

  const upcomingBirthdays = profiles.filter(profile => {
    const dob = profile.dateOfBirth
    if (!dob) return false
    let next = new Date(now.getFullYear(), dob.getMonth(), dob.getDate())
    if (next < new Date(now.getFullYear(), now.getMonth(), now.getDate())) {
      next = new Date(now.getFullYear() + 1, dob.getMonth(), dob.getDate())
    }
    return next <= weekAhead
  }).length

  return {
    success: true,
    stats: {
      totalEmployees,
      activeEmployees,
      newHiresThisMonth,
      openPositions,
      pendingLeaves,
      attendanceRate: attendanceTotal ? Number(((attended / attendanceTotal) * 100).toFixed(1)) : 0,
      upcomingBirthdays,
    },
    topPerformers: topPerformers.map(review => ({
      id: review.id,
      employeeId: review.userId,
      name: review.user.name,
      department: review.user.employeeProfile?.department || review.user.EmployeeProfile?.department || review.user.specialization || 'General',
      overallScore: review.overallScore,
      reviewPeriod: review.reviewPeriod,
    })),
    pendingLeaves: pendingLeaveRows.map(leave => ({
      id: leave.id,
      employeeId: leave.userId,
      employeeName: leave.user.name,
      leaveType: leave.leaveType,
      startDate: leave.startDate,
      endDate: leave.endDate,
      totalDays: Number(leave.totalDays),
      reason: leave.reason,
      status: leave.status,
    })),
    recentEmployees: recentUsers.map(employeeShape),
  }
}

async function getAttendance(prisma, query) {
  const date = query.date ? calendarDate(query.date) : null
  const from = query.from ? calendarDate(query.from, 'from') : null
  const to = query.to ? calendarDate(query.to, 'to') : null
  const rows = await prisma.attendanceRecord.findMany({
    where: {
      ...(date ? { date } : {}),
      ...(from || to ? { date: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}),
    },
    include: { User: { include: { employeeProfile: true } } },
    orderBy: [{ date: 'desc' }, { User: { name: 'asc' } }],
  })
  return {
    success: true,
    attendance: rows.map(row => ({
      ...row,
      employeeName: row.User.name,
      employeeCode: row.User.employeeId,
      firebaseUid: row.User.firebaseUid,
      department: row.User.employeeProfile?.department || row.User.EmployeeProfile?.department || row.User.specialization || 'General',
    })),
  }
}

async function saveAttendance(prisma, input) {
  const userId = required(input.userId, 'userId')
  const date = calendarDate(input.date)
  const status = enumValue(input.status, ATTENDANCE_STATUSES, 'status', 'PRESENT')
  const checkIn = input.checkIn ? dateValue(`${String(input.date).slice(0, 10)}T${input.checkIn}:00+05:30`, 'checkIn') : null
  const checkOut = input.checkOut ? dateValue(`${String(input.date).slice(0, 10)}T${input.checkOut}:00+05:30`, 'checkOut') : null
  const workMinutes = checkIn && checkOut ? Math.max(0, Math.round((checkOut - checkIn) / 60000)) : 0

  const employee = await prisma.user.findFirst({ where: { id: userId, role: { in: EMPLOYEE_ROLES } } })
  if (!employee) notFound('Employee not found')

  const record = await prisma.attendanceRecord.upsert({
    where: { userId_date: { userId, date } },
    create: { id: crypto.randomUUID(), userId, date, status, checkIn, checkOut, workMinutes, notes: optional(input.notes), updatedAt: new Date() },
    update: { status, checkIn, checkOut, workMinutes, notes: optional(input.notes) },
    include: { User: { include: { employeeProfile: true } } },
  })

  // Mirror the change to Firebase so the mobile app stays in sync.
  // Runs in the background — we don't await so the HTTP response is not delayed.
  if (employee.firebaseUid) {
    const { writeFirebaseAttendance } = require('./firebase-sync-service')
    const dateKey = String(input.date).slice(0, 10)
    writeFirebaseAttendance({
      firebaseUid: employee.firebaseUid,
      dateKey,
      checkIn,
      checkOut,
      status,
      notes: optional(input.notes),
      workMinutes,
    }).catch(err => console.warn('[saveAttendance] Firebase write failed (non-fatal):', err.message))
  }

  return {
    success: true,
    attendance: {
      ...record,
      employeeName: record.User.name,
      employeeCode: record.User.employeeId,
      firebaseUid: record.User.firebaseUid,
      department: record.User.employeeProfile?.department || record.User.EmployeeProfile?.department || record.User.specialization || 'General',
    },
  }
}

async function deleteAttendance(prisma, id) {
  await prisma.attendanceRecord.delete({ where: { id } }).catch(() => notFound('Attendance record not found'))
  return { success: true, deletedId: id }
}

async function getLeaves(prisma) {
  // Fetch from both Prisma DB and Firebase Firestore in parallel
  const [prismaRows, firebaseLeaves] = await Promise.all([
    prisma.leaveRequest.findMany({
      include: { user: true, reviewer: true },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      take: 500,
    }),
    getFirestoreLeaves().catch((err) => { console.warn('[getLeaves] Firestore fetch failed:', err.message); return [] }),
  ])

  const prismaLeaves = prismaRows.map(row => ({
    ...row,
    totalDays: Number(row.totalDays),
    employeeName: row.user.name,
    employeeCode: row.user.employeeId,
    reviewerName: row.reviewer?.name || '',
    source: 'database',
  }))

  // Merge: Firebase leaves that don't exist in Prisma (avoid duplicates)
  const prismaKeys = new Set(prismaLeaves.map(l => `${l.userId}_${l.startDate?.toISOString?.()?.slice(0, 10) || ''}_${l.leaveType || ''}`))
  const uniqueFirebaseLeaves = firebaseLeaves.filter(fl => {
    const key = `${fl.userId}_${fl.startDate?.toISOString?.()?.slice(0, 10) || ''}_${fl.leaveType || ''}`
    return !prismaKeys.has(key)
  })

  const allLeaves = [...prismaLeaves, ...uniqueFirebaseLeaves]
    .sort((a, b) => {
      if (a.status === 'PENDING' && b.status !== 'PENDING') return -1
      if (b.status === 'PENDING' && a.status !== 'PENDING') return 1
      return new Date(b.createdAt) - new Date(a.createdAt)
    })

  return { success: true, leaves: allLeaves }
}

/** Fetch leave requests from Firestore leaveRequests collection */
async function getFirestoreLeaves() {
  const { hasFirebaseConfig, initializeFirebase } = require('./firebase-sync-service')
  if (!hasFirebaseConfig()) return []

  const { getFirestore } = require('firebase-admin/firestore')
  initializeFirebase()
  const db = getFirestore()

  const snap = await db.collection('leaveRequests').orderBy('appliedAt', 'desc').limit(500).get()
  if (snap.empty) return []

  return snap.docs.map(doc => {
    const d = doc.data()

    // Parse dates — format is "DD/MM/YYYY"
    const parseDate = (str) => {
      if (!str) return new Date()
      const parts = str.split('/')
      if (parts.length === 3) return new Date(`${parts[2]}-${parts[1]}-${parts[0]}`)
      return new Date(str)
    }

    const startDate = parseDate(d.fromDate)
    const endDate = parseDate(d.toDate)
    const totalDays = Math.max(1, Math.floor((endDate - startDate) / 86400000) + 1)

    // Convert Firestore Timestamp to Date
    const appliedAt = d.appliedAt?._seconds ? new Date(d.appliedAt._seconds * 1000) : new Date()
    const reviewedAt = d.reviewedAt?._seconds ? new Date(d.reviewedAt._seconds * 1000) : null

    // Map status to match CRM format
    const statusMap = { 'Pending': 'PENDING', 'Approved': 'APPROVED', 'Rejected': 'REJECTED', 'Cancelled': 'CANCELLED' }
    const status = statusMap[d.status] || (d.status || 'PENDING').toUpperCase()

    return {
      id: `firebase_${doc.id}`,
      firestoreId: doc.id,
      userId: d.uid || '',
      leaveType: d.leaveType || 'Casual Leave',
      startDate,
      endDate,
      totalDays,
      reason: d.reason || '',
      status,
      reviewerId: null,
      reviewNote: '',
      reviewedAt,
      createdAt: appliedAt,
      updatedAt: reviewedAt || appliedAt,
      employeeName: d.employeeName || 'Unknown',
      employeeCode: '',
      employeeEmail: d.employeeEmail || '',
      reviewerName: '',
      documentUrl: d.documentUrl || '',
      source: 'firebase',
    }
  })
}

async function createLeave(prisma, input) {
  const userId = required(input.userId, 'userId')
  const startDate = calendarDate(input.startDate, 'startDate')
  const endDate = calendarDate(input.endDate, 'endDate')
  if (endDate < startDate) badRequest('endDate cannot be before startDate')
  const totalDays = input.totalDays
    ? numberValue(input.totalDays, 'totalDays')
    : Math.floor((endDate - startDate) / 86400000) + 1
  const row = await prisma.leaveRequest.create({
    data: {
      id: crypto.randomBytes(12).toString('hex'),
      userId,
      leaveType: required(input.leaveType, 'leaveType'),
      startDate,
      endDate,
      totalDays,
      reason: required(input.reason, 'reason'),
      status: enumValue(input.status, LEAVE_STATUSES, 'status', 'PENDING'),
      updatedAt: new Date(),
    },
  })
  return { success: true, leave: row }
}

async function updateLeave(prisma, id, input, actorId) {
  // Handle Firebase-sourced leaves (id starts with "firebase_")
  if (id.startsWith('firebase_')) {
    const firestoreId = id.replace('firebase_', '')
    const status = enumValue(input.status, LEAVE_STATUSES, 'status', 'PENDING')
    try {
      const { hasFirebaseConfig, initializeFirebase } = require('./firebase-sync-service')
      if (hasFirebaseConfig()) {
        const { getFirestore } = require('firebase-admin/firestore')
        initializeFirebase()
        const db = getFirestore()
        const updateData = {
          status: status === 'APPROVED' ? 'Approved' : status === 'REJECTED' ? 'Rejected' : status === 'CANCELLED' ? 'Cancelled' : 'Pending',
          reviewedAt: new Date(),
        }
        if (input.reviewNote) updateData.reviewNote = input.reviewNote
        await db.collection('leaveRequests').doc(firestoreId).update(updateData)
      }
    } catch (err) {
      console.warn('[updateLeave] Firestore update failed:', err.message)
    }
    return { success: true, leave: { id, status } }
  }

  const current = await prisma.leaveRequest.findUnique({ where: { id } })
  if (!current) notFound('Leave request not found')
  const status = enumValue(input.status, LEAVE_STATUSES, 'status', current.status)
  const row = await prisma.leaveRequest.update({
    where: { id },
    data: {
      status,
      reviewNote: optional(input.reviewNote),
      reviewerId: status === 'PENDING' ? null : actorId,
      reviewedAt: status === 'PENDING' ? null : new Date(),
    },
  })
  return { success: true, leave: row }
}

async function deleteLeave(prisma, id) {
  // Handle Firebase-sourced leaves (id starts with "firebase_")
  if (id.startsWith('firebase_')) {
    const firestoreId = id.replace('firebase_', '')
    try {
      const { hasFirebaseConfig, initializeFirebase } = require('./firebase-sync-service')
      if (hasFirebaseConfig()) {
        const { getFirestore } = require('firebase-admin/firestore')
        initializeFirebase()
        const db = getFirestore()
        await db.collection('leaveRequests').doc(firestoreId).delete()
      }
    } catch (err) {
      console.warn('[deleteLeave] Firestore delete failed:', err.message)
    }
    return { success: true, deletedId: id }
  }

  await prisma.leaveRequest.delete({ where: { id } }).catch(() => notFound('Leave request not found'))
  return { success: true, deletedId: id }
}

async function getRecruitment(prisma) {
  const openings = await prisma.jobOpening.findMany({
    include: {
      _count: { select: { applications: true } },
      applications: { orderBy: { appliedAt: 'desc' } },
    },
    orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
  })
  return {
    success: true,
    openings: openings.map(opening => ({
      ...opening,
      applicationCount: opening._count.applications,
      applications: opening.applications.map(application => ({
        ...application,
        experienceYears: application.experienceYears === null ? null : Number(application.experienceYears),
      })),
    })),
  }
}

async function createJobOpening(prisma, input, actorId) {
  const row = await prisma.jobOpening.create({
    data: {
      id: crypto.randomBytes(12).toString('hex'),
      title: required(input.title, 'title'),
      department: required(input.department, 'department'),
      location: optional(input.location),
      employmentType: enumValue(input.employmentType, EMPLOYMENT_TYPES, 'employmentType', 'FULL_TIME'),
      vacancies: Math.max(1, integerValue(input.vacancies, 'vacancies', 1)),
      description: optional(input.description),
      requirements: optional(input.requirements),
      status: enumValue(input.status, JOB_STATUSES, 'status', 'OPEN'),
      closingDate: input.closingDate ? dateValue(input.closingDate, 'closingDate') : null,
      createdById: actorId,
      updatedAt: new Date(),
    },
  })
  return { success: true, opening: row }
}

async function updateJobOpening(prisma, id, input) {
  const current = await prisma.jobOpening.findUnique({ where: { id } })
  if (!current) notFound('Job opening not found')
  const row = await prisma.jobOpening.update({
    where: { id },
    data: {
      title: required(input.title || current.title, 'title'),
      department: required(input.department || current.department, 'department'),
      location: optional(input.location),
      employmentType: enumValue(input.employmentType, EMPLOYMENT_TYPES, 'employmentType', current.employmentType),
      vacancies: Math.max(1, integerValue(input.vacancies, 'vacancies', current.vacancies)),
      description: optional(input.description),
      requirements: optional(input.requirements),
      status: enumValue(input.status, JOB_STATUSES, 'status', current.status),
      closingDate: input.closingDate ? dateValue(input.closingDate, 'closingDate') : null,
    },
  })
  return { success: true, opening: row }
}

async function deleteJobOpening(prisma, id) {
  await prisma.jobOpening.delete({ where: { id } }).catch(() => notFound('Job opening not found'))
  return { success: true, deletedId: id }
}

async function createApplication(prisma, openingId, input) {
  const opening = await prisma.jobOpening.findUnique({ where: { id: openingId } })
  if (!opening) notFound('Job opening not found')
  const row = await prisma.jobApplication.create({
    data: {
      id: crypto.randomBytes(12).toString('hex'),
      jobOpeningId: openingId,
      candidateName: required(input.candidateName, 'candidateName'),
      email: required(input.email, 'email').toLowerCase(),
      mobile: required(input.mobile, 'mobile'),
      resumeUrl: optional(input.resumeUrl),
      currentCompany: optional(input.currentCompany),
      experienceYears: input.experienceYears === '' || input.experienceYears === undefined
        ? null
        : numberValue(input.experienceYears, 'experienceYears'),
      stage: enumValue(input.stage, APPLICATION_STAGES, 'stage', 'APPLIED'),
      interviewAt: input.interviewAt ? dateValue(input.interviewAt, 'interviewAt') : null,
      notes: optional(input.notes),
      updatedAt: new Date(),
    },
  })
  return { success: true, application: row }
}

async function updateApplication(prisma, id, input) {
  const current = await prisma.jobApplication.findUnique({ where: { id } })
  if (!current) notFound('Application not found')
  const row = await prisma.jobApplication.update({
    where: { id },
    data: {
      stage: enumValue(input.stage, APPLICATION_STAGES, 'stage', current.stage),
      interviewAt: input.interviewAt ? dateValue(input.interviewAt, 'interviewAt') : null,
      notes: optional(input.notes),
      resumeUrl: input.resumeUrl === undefined ? current.resumeUrl : optional(input.resumeUrl),
    },
  })
  return { success: true, application: row }
}

async function deleteApplication(prisma, id) {
  await prisma.jobApplication.delete({ where: { id } }).catch(() => notFound('Application not found'))
  return { success: true, deletedId: id }
}

async function getPayroll(prisma, query) {
  await ensureSalesPayrollSchema(prisma).catch(() => { })
  const month = query.month ? monthDate(query.month) : null
  const [rows, users] = await Promise.all([
    prisma.payrollRecord.findMany({
      where: month ? { payrollMonth: month } : {},
      include: { User: { include: { employeeProfile: true } } },
      orderBy: [{ payrollMonth: 'desc' }, { User: { name: 'asc' } }],
    }),
    query.month ? listEmployeeRows(prisma) : Promise.resolve([]),
  ])

  let salesMetricsByUser = new Map()
  if (query.month && users.length > 0) {
    const [, mo, yr] = (() => {
      const m = String(query.month).match(/^(\d{4})-(\d{2})/)
      return m ? [null, Number(m[2]), Number(m[1])] : [null, null, null]
    })()
    if (mo && yr) {
      salesMetricsByUser = await computeBulkSalesPayroll(prisma, users, mo, yr).catch(() => new Map())
    }
  }

  return {
    success: true,
    payroll: rows.map(row => ({
      ...row,
      baseSalary: Number(row.baseSalary),
      bonus: Number(row.bonus),
      deductions: Number(row.deductions),
      netSalary: Number(row.netSalary),
      salesCount: Number(row.salesCount || 0),
      verifiedSalesRevenue: Number(row.verifiedSalesRevenue || 0),
      targetAmount: Number(row.targetAmount || 0),
      salesCommission: Number(row.salesCommission || 0),
      salesMilestoneBonus: Number(row.salesMilestoneBonus || 0),
      employeeName: row.User.name,
      employeeCode: row.User.employeeId,
      department: row.User.employeeProfile?.department || row.User.EmployeeProfile?.department || row.User.specialization || 'General',
    })),
    salesSummaryByUser: Object.fromEntries(salesMetricsByUser.entries()),
  }
}

async function savePayroll(prisma, input) {
  await ensureSalesPayrollSchema(prisma).catch(() => { })
  const userId = required(input.userId, 'userId')
  const payrollMonth = monthDate(input.payrollMonth)
  const employee = await prisma.user.findFirst({
    where: { id: userId, role: { in: EMPLOYEE_ROLES } },
    include: { employeeProfile: true },
  })
  if (!employee) notFound('Employee not found')
  const baseSalary = numberValue(input.baseSalary, 'baseSalary', Number(employee.employeeProfile?.baseSalary || employee.EmployeeProfile?.baseSalary || 0))
  const bonus = numberValue(input.bonus, 'bonus')
  const deductions = numberValue(input.deductions, 'deductions')
  const netSalary = baseSalary + bonus - deductions
  const status = enumValue(input.status, PAYROLL_STATUSES, 'status', 'DRAFT')
  const data = {
    baseSalary,
    bonus,
    deductions,
    netSalary,
    salesCount: integerValue(input.salesCount, 'salesCount', 0),
    verifiedSalesRevenue: numberValue(input.verifiedSalesRevenue, 'verifiedSalesRevenue', 0),
    targetAmount: numberValue(input.targetAmount, 'targetAmount', 0),
    salesCommission: numberValue(input.salesCommission, 'salesCommission', 0),
    salesMilestoneBonus: numberValue(input.salesMilestoneBonus, 'salesMilestoneBonus', 0),
    status,
    paidAt: status === 'PAID' ? (input.paidAt ? dateValue(input.paidAt, 'paidAt') : new Date()) : null,
    paymentReference: optional(input.paymentReference),
    notes: optional(input.notes),
  }
  const row = await prisma.payrollRecord.upsert({
    where: { userId_payrollMonth: { userId, payrollMonth } },
    create: { id: crypto.randomBytes(12).toString('hex'), userId, payrollMonth, updatedAt: new Date(), ...data },
    update: data,
  })
  return { success: true, payroll: row }
}

async function syncSalesPayroll(prisma, monthStr) {
  await ensureSalesPayrollSchema(prisma)
  const payrollMonth = monthDate(monthStr)
  const match = String(monthStr).match(/^(\d{4})-(\d{2})/)
  const year = Number(match[1])
  const month = Number(match[2])
  const monthStart = new Date(Date.UTC(year, month - 1, 1))
  const monthEnd = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999))

  const users = await prisma.user.findMany({
    where: { ...employeeWhere(), isActive: true },
    include: {
      employeeProfile: true,
      AttendanceRecord: { where: { date: { gte: monthStart, lte: monthEnd } } },
    },
  })

  const salesMetricsByUser = await computeBulkSalesPayroll(prisma, users, month, year)
  const { calculateSalaryForEmployee } = require('./payrollService')

  let synced = 0
  for (const user of users) {
    const existing = await prisma.payrollRecord.findUnique({
      where: { userId_payrollMonth: { userId: user.id, payrollMonth } },
      select: { id: true, status: true },
    })
    if (existing && (existing.status === 'PAID' || existing.status === 'PROCESSING')) continue

    const salesMetrics = salesMetricsByUser.get(user.id) || null
    const profileData = user.employeeProfile || user.EmployeeProfile || {}
    const profileInput = {
      ...profileData,
      baseSalary: profileData.baseSalary || 0,
      gender: profileData.gender || 'Male',
      employmentType: profileData.employmentType || 'FULL_TIME',
      User: user,
      userId: user.id,
    }
    const calc = calculateSalaryForEmployee(profileInput, user.AttendanceRecord || [], month, year, salesMetrics)
    const bonus = salesMetrics ? salesMetrics.totalSalesIncentive : 0
    const deductions = Number(calc.deductions?.total || 0)
    const baseSalary = Number(calc.baseSalary || 0)
    const netSalary = Math.max(0, calc.netSalary)

    await prisma.payrollRecord.upsert({
      where: { userId_payrollMonth: { userId: user.id, payrollMonth } },
      create: {
        id: crypto.randomBytes(12).toString('hex'),
        userId: user.id,
        payrollMonth,
        baseSalary,
        bonus,
        deductions,
        netSalary,
        salesCount: salesMetrics?.salesCount || 0,
        verifiedSalesRevenue: salesMetrics?.verifiedRevenue || 0,
        targetAmount: salesMetrics?.targetAmount || 0,
        salesCommission: salesMetrics?.salesCommission || 0,
        salesMilestoneBonus: salesMetrics?.milestoneBonus || 0,
        status: 'DRAFT',
        notes: salesMetrics?.ruleName ? `Auto-calculated via rule: ${salesMetrics.ruleName}` : null,
        updatedAt: new Date(),
      },
      update: {
        baseSalary,
        bonus,
        deductions,
        netSalary,
        salesCount: salesMetrics?.salesCount || 0,
        verifiedSalesRevenue: salesMetrics?.verifiedRevenue || 0,
        targetAmount: salesMetrics?.targetAmount || 0,
        salesCommission: salesMetrics?.salesCommission || 0,
        salesMilestoneBonus: salesMetrics?.milestoneBonus || 0,
        updatedAt: new Date(),
      },
    })
    synced++
  }

  return { success: true, synced, month: `${year}-${String(month).padStart(2, '0')}` }
}

async function deletePayroll(prisma, id) {
  await prisma.payrollRecord.delete({ where: { id } }).catch(() => notFound('Payroll record not found'))
  return { success: true, deletedId: id }
}

async function getDocuments(prisma) {
  const rows = await prisma.employeeDocument.findMany({
    include: { User: true },
    orderBy: { createdAt: 'desc' },
    take: 1000,
  })
  return {
    success: true,
    documents: rows.map(row => ({
      ...row,
      employeeName: row.User.name,
      employeeCode: row.User.employeeId,
    })),
  }
}

async function createDocument(prisma, input) {
  const row = await prisma.employeeDocument.create({
    data: {
      id: crypto.randomBytes(12).toString('hex'),
      userId: required(input.userId, 'userId'),
      name: required(input.name, 'name'),
      documentType: required(input.documentType, 'documentType'),
      fileUrl: required(input.fileUrl, 'fileUrl'),
      issuedAt: input.issuedAt ? dateValue(input.issuedAt, 'issuedAt') : null,
      expiresAt: input.expiresAt ? dateValue(input.expiresAt, 'expiresAt') : null,
      status: enumValue(input.status, DOCUMENT_STATUSES, 'status', 'ACTIVE'),
      notes: optional(input.notes),
      updatedAt: new Date(),
    },
  })

  // Notify HRMS about new document (fire-and-forget)
  notifyHrmsEmployeeChange(prisma, input.userId, 'document.created').catch(() => { })

  return { success: true, document: row }
}

async function updateDocument(prisma, id, input) {
  const current = await prisma.employeeDocument.findUnique({ where: { id } })
  if (!current) notFound('Document not found')
  const row = await prisma.employeeDocument.update({
    where: { id },
    data: {
      name: required(input.name || current.name, 'name'),
      documentType: required(input.documentType || current.documentType, 'documentType'),
      fileUrl: required(input.fileUrl || current.fileUrl, 'fileUrl'),
      issuedAt: input.issuedAt ? dateValue(input.issuedAt, 'issuedAt') : null,
      expiresAt: input.expiresAt ? dateValue(input.expiresAt, 'expiresAt') : null,
      status: enumValue(input.status, DOCUMENT_STATUSES, 'status', current.status),
      notes: optional(input.notes),
    },
  })

  // Notify HRMS about document update (fire-and-forget)
  notifyHrmsEmployeeChange(prisma, current.userId, 'document.updated').catch(() => { })

  return { success: true, document: row }
}

async function deleteDocument(prisma, id) {
  const doc = await prisma.employeeDocument.findUnique({ where: { id } })
  await prisma.employeeDocument.delete({ where: { id } }).catch(() => notFound('Document not found'))

  // Notify HRMS about document deletion (fire-and-forget)
  if (doc) notifyHrmsEmployeeChange(prisma, doc.userId, 'document.deleted').catch(() => { })

  return { success: true, deletedId: id }
}

async function getPerformance(prisma) {
  const rows = await prisma.performanceReview.findMany({
    include: { user: { include: { employeeProfile: true } }, reviewer: true },
    orderBy: [{ reviewPeriod: 'desc' }, { overallScore: 'desc' }],
  })
  return {
    success: true,
    reviews: rows.map(row => ({
      ...row,
      managerRating: Number(row.managerRating),
      employeeName: row.user.name,
      employeeCode: row.user.employeeId,
      department: row.user.employeeProfile?.department || row.user.EmployeeProfile?.department || row.user.specialization || 'General',
      reviewerName: row.reviewer.name,
    })),
  }
}

function score(value, field) {
  const parsed = integerValue(value, field)
  if (parsed < 0 || parsed > 100) badRequest(`${field} must be between 0 and 100`)
  return parsed
}

async function savePerformance(prisma, input, actorId) {
  const userId = required(input.userId, 'userId')
  const reviewPeriod = required(input.reviewPeriod, 'reviewPeriod')
  const attendanceScore = score(input.attendanceScore, 'attendanceScore')
  const taskScore = score(input.taskScore, 'taskScore')
  const punctualityScore = score(input.punctualityScore, 'punctualityScore')
  const managerRating = numberValue(input.managerRating, 'managerRating')
  if (managerRating < 0 || managerRating > 5) badRequest('managerRating must be between 0 and 5')
  const overallScore = input.overallScore === undefined || input.overallScore === ''
    ? Math.round((attendanceScore + taskScore + punctualityScore + managerRating * 20) / 4)
    : score(input.overallScore, 'overallScore')
  const data = {
    reviewerId: actorId,
    attendanceScore,
    taskScore,
    punctualityScore,
    managerRating,
    overallScore,
    strengths: optional(input.strengths),
    improvements: optional(input.improvements),
    goals: optional(input.goals),
  }
  const row = await prisma.performanceReview.upsert({
    where: { userId_reviewPeriod: { userId, reviewPeriod } },
    create: { id: crypto.randomBytes(12).toString('hex'), userId, reviewPeriod, updatedAt: new Date(), ...data },
    update: data,
  })
  return { success: true, review: row }
}

async function deletePerformance(prisma, id) {
  await prisma.performanceReview.delete({ where: { id } }).catch(() => notFound('Performance review not found'))
  return { success: true, deletedId: id }
}

async function getAnnouncements(prisma) {
  const rows = await prisma.announcement.findMany({
    include: { createdBy: true },
    orderBy: [{ isPublished: 'desc' }, { createdAt: 'desc' }],
  })
  return {
    success: true,
    announcements: rows.map(row => ({ ...row, createdByName: row.createdBy.name })),
  }
}

async function createAnnouncement(prisma, input, actorId) {
  const isPublished = input.isPublished !== false
  const row = await prisma.announcement.create({
    data: {
      id: crypto.randomUUID(),
      title: required(input.title, 'title'),
      content: required(input.content, 'content'),
      priority: enumValue(input.priority, PRIORITIES, 'priority', 'MEDIUM'),
      audience: required(input.audience || 'ALL', 'audience').toUpperCase(),
      isPublished,
      publishedAt: isPublished ? new Date() : null,
      createdById: actorId,
      updatedAt: new Date(),
    },
  })
  await publishAnnouncementToFirebase(row).catch(error => {
    console.warn('Firebase announcement publish failed:', error.message || error)
  })
  return { success: true, announcement: row }
}

async function updateAnnouncement(prisma, id, input) {
  const current = await prisma.announcement.findUnique({ where: { id } })
  if (!current) notFound('Announcement not found')
  const isPublished = input.isPublished !== false
  const row = await prisma.announcement.update({
    where: { id },
    data: {
      title: required(input.title || current.title, 'title'),
      content: required(input.content || current.content, 'content'),
      priority: enumValue(input.priority, PRIORITIES, 'priority', current.priority),
      audience: required(input.audience || current.audience, 'audience').toUpperCase(),
      isPublished,
      publishedAt: isPublished ? current.publishedAt || new Date() : null,
      updatedAt: new Date(),
    },
  })
  await publishAnnouncementToFirebase(row).catch(error => {
    console.warn('Firebase announcement update failed:', error.message || error)
  })
  return { success: true, announcement: row }
}

async function deleteAnnouncement(prisma, id) {
  await prisma.announcement.delete({ where: { id } }).catch(() => notFound('Announcement not found'))
  await deleteFirebaseAnnouncement(id).catch(error => {
    console.warn('Firebase announcement delete failed:', error.message || error)
  })
  return { success: true, deletedId: id }
}

async function getSettings(prisma) {
  const settings = await prisma.hRSetting.upsert({
    where: { id: 'company' },
    create: { id: 'company', updatedAt: new Date() },
    update: {},
  })
  return { success: true, settings }
}

async function updateSettings(prisma, input) {
  const payrollDay = integerValue(input.payrollDay, 'payrollDay', 7)
  if (payrollDay < 1 || payrollDay > 28) badRequest('payrollDay must be between 1 and 28')
  const settings = await prisma.hRSetting.upsert({
    where: { id: 'company' },
    create: {
      id: 'company',
      companyName: required(input.companyName || 'Adyapan', 'companyName'),
      workdayStart: required(input.workdayStart || '09:00', 'workdayStart'),
      workdayEnd: required(input.workdayEnd || '18:00', 'workdayEnd'),
      workingDays: required(input.workingDays || 'MON,TUE,WED,THU,FRI,SAT', 'workingDays'),
      casualLeaveDays: integerValue(input.casualLeaveDays, 'casualLeaveDays', 12),
      sickLeaveDays: integerValue(input.sickLeaveDays, 'sickLeaveDays', 12),
      paidLeaveDays: integerValue(input.paidLeaveDays, 'paidLeaveDays', 18),
      payrollDay,
      lateGraceMinutes: integerValue(input.lateGraceMinutes, 'lateGraceMinutes', 15),
      attendanceTimezone: required(input.attendanceTimezone || 'Asia/Kolkata', 'attendanceTimezone'),
      updatedAt: new Date(),
    },
    update: {
      companyName: required(input.companyName, 'companyName'),
      workdayStart: required(input.workdayStart, 'workdayStart'),
      workdayEnd: required(input.workdayEnd, 'workdayEnd'),
      workingDays: required(input.workingDays, 'workingDays'),
      casualLeaveDays: integerValue(input.casualLeaveDays, 'casualLeaveDays'),
      sickLeaveDays: integerValue(input.sickLeaveDays, 'sickLeaveDays'),
      paidLeaveDays: integerValue(input.paidLeaveDays, 'paidLeaveDays'),
      payrollDay,
      lateGraceMinutes: integerValue(input.lateGraceMinutes, 'lateGraceMinutes'),
      attendanceTimezone: required(input.attendanceTimezone, 'attendanceTimezone'),
    },
  })
  return { success: true, settings }
}

module.exports = {
  archiveEmployee,
  createAnnouncement,
  createApplication,
  createDocument,
  createEmployee,
  createJobOpening,
  createLeave,
  deactivateEmployee,
  deleteAnnouncement,
  deleteApplication,
  deleteAttendance,
  deleteDocument,
  deleteJobOpening,
  deleteLeave,
  deletePayroll,
  deletePerformance,
  getAnnouncements,
  getAttendance,
  getDashboard,
  getDocuments,
  getEmployees,
  getLeaves,
  getPayroll,
  getPerformance,
  getRecruitment,
  getSettings,
  saveAttendance,
  savePayroll,
  savePerformance,
  syncSalesPayroll,
  updateAnnouncement,
  updateApplication,
  updateDocument,
  updateEmployee,
  updateJobOpening,
  updateLeave,
  updateSettings,
}
