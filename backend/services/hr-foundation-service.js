const MANAGER_ROLES = new Set(['SUPER_ADMIN', 'HR_MANAGER', 'ADMIN', 'HR'])
const TEAM_LEAD_ROLES = new Set(['TEAM_LEADER'])
const EMPLOYEE_ROLES = new Set(['EMPLOYEE', 'SALES_MEMBER', 'OPERATIONAL_HEAD'])
const CREATE_EMPLOYEE_ROLES = ['TEAM_LEADER', 'EMPLOYEE', 'OPERATIONAL_HEAD']
const EMPLOYEE_STATUSES = ['ACTIVE', 'INACTIVE', 'TERMINATED']
const ATTENDANCE_STATUSES = ['PRESENT', 'ABSENT', 'LATE', 'HALF_DAY', 'LEAVE']
const ATTENDANCE_SOURCES = ['WEB', 'MOBILE']
const LEAVE_TYPES = ['SICK', 'CASUAL', 'PAID', 'UNPAID']

function httpError(statusCode, message) {
  const error = new Error(message)
  error.statusCode = statusCode
  throw error
}

function requiredString(value, field) {
  if (typeof value !== 'string' || !value.trim()) httpError(400, `${field} is required`)
  return value.trim()
}

function optionalString(value) {
  if (value === undefined || value === null || value === '') return null
  return String(value).trim() || null
}

function enumValue(value, allowed, field, fallback) {
  const normalized = String(value || fallback || '').trim().toUpperCase()
  if (!allowed.includes(normalized)) httpError(400, `${field} must be one of: ${allowed.join(', ')}`)
  return normalized
}

function numberValue(value, field, { min = -Infinity, max = Infinity, nullable = true } = {}) {
  if (value === undefined || value === null || value === '') {
    if (nullable) return null
    httpError(400, `${field} is required`)
  }
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    httpError(400, `${field} must be between ${min} and ${max}`)
  }
  return parsed
}

function calendarDate(value, field = 'date') {
  const raw = requiredString(String(value || ''), field)
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) httpError(400, `${field} must use YYYY-MM-DD format`)
  const date = new Date(`${raw}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime())) httpError(400, `${field} must be a valid date`)
  return date
}

function dateTime(value, field) {
  const parsed = new Date(requiredString(String(value || ''), field))
  if (Number.isNaN(parsed.getTime())) httpError(400, `${field} must be a valid date-time`)
  return parsed
}

function indiaDateString(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]))
  return `${values.year}-${values.month}-${values.day}`
}

function indiaMinutes(date) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date)
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]))
  return Number(values.hour) * 60 + Number(values.minute)
}

function isManager(actor) {
  return MANAGER_ROLES.has(actor.role)
}

function employeeInclude() {
  return {
    user: { select: { id: true, role: true, isActive: true } },
    teamLead: { select: { id: true, employeeCode: true, name: true } },
  }
}

function employeeShape(employee) {
  return {
    id: employee.id,
    userId: employee.userId,
    employeeCode: employee.employeeCode,
    name: employee.name,
    email: employee.email,
    phone: employee.phone,
    department: employee.department,
    designation: employee.designation,
    teamLeadId: employee.teamLeadId,
    teamLeadName: employee.teamLead?.name || '',
    joiningDate: employee.joiningDate,
    status: employee.status,
    photoUrl: employee.photoUrl,
    emergencyContactName: employee.emergencyContactName,
    emergencyContactPhone: employee.emergencyContactPhone,
    role: employee.user?.role === 'TEAM_LEADER' ? 'TEAM_LEADER' : 'EMPLOYEE',
    isActive: employee.status === 'ACTIVE' && employee.user?.isActive !== false,
    createdAt: employee.createdAt,
    updatedAt: employee.updatedAt,
  }
}

async function actorEmployee(prisma, actor) {
  return prisma.employee.findUnique({ where: { userId: actor.id } })
}

async function employeeScope(prisma, actor) {
  if (isManager(actor)) return {}
  const own = await actorEmployee(prisma, actor)
  if (!own) httpError(403, 'This login is not linked to an HR employee record')
  if (TEAM_LEAD_ROLES.has(actor.role)) {
    return { OR: [{ id: own.id }, { teamLeadId: own.id }] }
  }
  if (EMPLOYEE_ROLES.has(actor.role)) return { id: own.id }
  httpError(403, 'This role cannot access HR employee data')
}

async function resolveScopedEmployee(prisma, actor, employeeId) {
  const scope = await employeeScope(prisma, actor)
  const employee = await prisma.employee.findFirst({
    where: { AND: [{ id: employeeId }, scope] },
    include: employeeInclude(),
  })
  if (!employee) httpError(404, 'Employee not found or outside your access scope')
  return employee
}

async function resolveTargetEmployee(prisma, actor, requestedEmployeeId) {
  if (requestedEmployeeId) return resolveScopedEmployee(prisma, actor, requestedEmployeeId)
  const own = await actorEmployee(prisma, actor)
  if (!own) httpError(400, 'employeeId is required for this login')
  return resolveScopedEmployee(prisma, actor, own.id)
}

async function provisionSupabaseUser({ email, password, name, role }) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceRoleKey) return { skipped: true }

  const headers = {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    'Content-Type': 'application/json',
  }
  const authRole = role === 'TEAM_LEADER' ? 'teamlead' : 'sales_member'
  const body = {
    email,
    password,
    email_confirm: true,
    user_metadata: { name },
    app_metadata: { role: authRole },
  }
  let response = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  })
  if (response.ok) return { created: true }

  const payload = await response.json().catch(() => ({}))
  const message = String(payload.message || payload.msg || '')
  if (response.status !== 422 && !message.toLowerCase().includes('already')) {
    httpError(502, message || 'Unable to create employee login')
  }

  response = await fetch(`${supabaseUrl}/auth/v1/admin/users?page=1&per_page=1000`, { headers })
  if (!response.ok) httpError(502, 'Unable to resolve existing employee login')
  const list = await response.json()
  const users = Array.isArray(list) ? list : list.users || []
  const existing = users.find(user => String(user.email || '').toLowerCase() === email)
  if (!existing) httpError(502, 'Existing employee login could not be resolved')

  response = await fetch(`${supabaseUrl}/auth/v1/admin/users/${existing.id}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(body),
  })
  if (!response.ok) httpError(502, 'Unable to update existing employee login')
  return { updated: true }
}

async function listEmployees(prisma, actor, query = {}) {
  const scope = await employeeScope(prisma, actor)
  const search = optionalString(query.search)
  const status = query.status ? enumValue(query.status, EMPLOYEE_STATUSES, 'status') : null
  const employees = await prisma.employee.findMany({
    where: {
      AND: [
        scope,
        ...(status ? [{ status }] : []),
        ...(search ? [{
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
            { employeeCode: { contains: search, mode: 'insensitive' } },
            { department: { contains: search, mode: 'insensitive' } },
            { designation: { contains: search, mode: 'insensitive' } },
          ],
        }] : []),
      ],
    },
    include: employeeInclude(),
    orderBy: [{ status: 'asc' }, { name: 'asc' }],
  })
  return { success: true, employees: employees.map(employeeShape) }
}

async function getEmployee(prisma, actor, id) {
  return { success: true, employee: employeeShape(await resolveScopedEmployee(prisma, actor, id)) }
}

async function getOwnEmployee(prisma, actor) {
  const employee = await actorEmployee(prisma, actor)
  if (!employee) httpError(404, 'This login is not linked to an HR employee record')
  return getEmployee(prisma, actor, employee.id)
}

async function createEmployee(prisma, actor, input) {
  if (!isManager(actor)) httpError(403, 'Only Super Admin or HR Manager can create employees')
  const name = requiredString(input.name, 'name')
  const email = requiredString(input.email, 'email').toLowerCase()
  const phone = requiredString(input.phone || input.mobile, 'phone').replace(/\D/g, '')
  const password = requiredString(input.password, 'password')
  const role = enumValue(input.role, CREATE_EMPLOYEE_ROLES, 'role', 'EMPLOYEE')
  const employeeCode = requiredString(input.employeeCode || input.employeeId, 'employeeCode')
  const teamLeadId = optionalString(input.teamLeadId)
  if (password.length < 8) httpError(400, 'password must contain at least 8 characters')
  if (teamLeadId) {
    const leader = await prisma.employee.findFirst({
      where: { id: teamLeadId, user: { role: 'TEAM_LEADER' }, status: 'ACTIVE' },
    })
    if (!leader) httpError(400, 'teamLeadId must reference an active team lead')
  }

  const employee = await prisma.$transaction(async tx => {
    const user = await tx.user.create({
      data: {
        name,
        email,
        mobile: phone,
        phone,
        employeeId: employeeCode,
        designation: requiredString(input.designation, 'designation'),
        specialization: optionalString(input.department),
        joiningDate: input.joiningDate ? calendarDate(input.joiningDate, 'joiningDate') : new Date(),
        role,
        isActive: input.status !== 'INACTIVE' && input.status !== 'TERMINATED',
      },
    })
    return tx.employee.create({
      data: {
        userId: user.id,
        employeeCode,
        name,
        email,
        phone,
        department: requiredString(input.department, 'department'),
        designation: requiredString(input.designation, 'designation'),
        teamLeadId,
        joiningDate: input.joiningDate ? calendarDate(input.joiningDate, 'joiningDate') : new Date(),
        status: enumValue(input.status, EMPLOYEE_STATUSES, 'status', 'ACTIVE'),
        photoUrl: optionalString(input.photoUrl),
        emergencyContactName: optionalString(input.emergencyContactName),
        emergencyContactPhone: optionalString(input.emergencyContactPhone),
        leaveBalances: {
          create: {
            year: new Date().getFullYear(),
            sickLeave: numberValue(input.sickLeave, 'sickLeave', { min: 0 }) ?? 12,
            casualLeave: numberValue(input.casualLeave, 'casualLeave', { min: 0 }) ?? 12,
            paidLeave: numberValue(input.paidLeave, 'paidLeave', { min: 0 }) ?? 18,
            unpaidLeave: numberValue(input.unpaidLeave, 'unpaidLeave', { min: 0 }) ?? 0,
          },
        },
      },
      include: employeeInclude(),
    })
  })

  try {
    await provisionSupabaseUser({ email, password, name, role })
  } catch (error) {
    await prisma.user.delete({ where: { id: employee.userId } }).catch(() => undefined)
    throw error
  }

  return { success: true, employee: employeeShape(employee) }
}

async function updateEmployee(prisma, actor, id, input) {
  if (!isManager(actor)) httpError(403, 'Only Super Admin or HR Manager can update employees')
  const current = await prisma.employee.findUnique({ where: { id }, include: employeeInclude() })
  if (!current) httpError(404, 'Employee not found')
  const status = enumValue(input.status, EMPLOYEE_STATUSES, 'status', current.status)
  const phone = requiredString(input.phone || current.phone, 'phone').replace(/\D/g, '')
  const teamLeadId = input.teamLeadId === undefined ? current.teamLeadId : optionalString(input.teamLeadId)
  if (teamLeadId === id) httpError(400, 'An employee cannot report to themselves')

  const updated = await prisma.$transaction(async tx => {
    await tx.user.update({
      where: { id: current.userId },
      data: {
        name: requiredString(input.name || current.name, 'name'),
        mobile: phone,
        phone,
        employeeId: requiredString(input.employeeCode || current.employeeCode, 'employeeCode'),
        designation: requiredString(input.designation || current.designation, 'designation'),
        specialization: requiredString(input.department || current.department, 'department'),
        joiningDate: input.joiningDate ? calendarDate(input.joiningDate, 'joiningDate') : current.joiningDate,
        isActive: status === 'ACTIVE',
      },
    })
    return tx.employee.update({
      where: { id },
      data: {
        employeeCode: requiredString(input.employeeCode || current.employeeCode, 'employeeCode'),
        name: requiredString(input.name || current.name, 'name'),
        phone,
        department: requiredString(input.department || current.department, 'department'),
        designation: requiredString(input.designation || current.designation, 'designation'),
        teamLeadId,
        joiningDate: input.joiningDate ? calendarDate(input.joiningDate, 'joiningDate') : current.joiningDate,
        status,
        photoUrl: input.photoUrl === undefined ? current.photoUrl : optionalString(input.photoUrl),
        emergencyContactName: input.emergencyContactName === undefined ? current.emergencyContactName : optionalString(input.emergencyContactName),
        emergencyContactPhone: input.emergencyContactPhone === undefined ? current.emergencyContactPhone : optionalString(input.emergencyContactPhone),
      },
      include: employeeInclude(),
    })
  })
  return { success: true, employee: employeeShape(updated) }
}

async function updateOwnEmployee(prisma, actor, input) {
  const current = await actorEmployee(prisma, actor)
  if (!current) httpError(404, 'This login is not linked to an HR employee record')
  const name = input.name === undefined ? current.name : requiredString(input.name, 'name')
  const phone = input.phone === undefined
    ? current.phone
    : requiredString(input.phone, 'phone').replace(/\D/g, '')

  const updated = await prisma.$transaction(async tx => {
    await tx.user.update({
      where: { id: current.userId },
      data: { name, mobile: phone, phone },
    })
    return tx.employee.update({
      where: { id: current.id },
      data: {
        name,
        phone,
        photoUrl: input.photoUrl === undefined ? current.photoUrl : optionalString(input.photoUrl),
        emergencyContactName: input.emergencyContactName === undefined
          ? current.emergencyContactName
          : optionalString(input.emergencyContactName),
        emergencyContactPhone: input.emergencyContactPhone === undefined
          ? current.emergencyContactPhone
          : optionalString(input.emergencyContactPhone),
      },
      include: employeeInclude(),
    })
  })
  return { success: true, employee: employeeShape(updated) }
}

async function deleteEmployee(prisma, actor, id) {
  if (!isManager(actor)) httpError(403, 'Only Super Admin or HR Manager can terminate employees')
  const current = await prisma.employee.findUnique({ where: { id } })
  if (!current) httpError(404, 'Employee not found')
  await prisma.$transaction([
    prisma.employee.update({ where: { id }, data: { status: 'TERMINATED' } }),
    prisma.user.update({ where: { id: current.userId }, data: { isActive: false } }),
  ])
  return { success: true, employeeId: id, status: 'TERMINATED' }
}

async function checkIn(prisma, actor, input) {
  const employee = await resolveTargetEmployee(prisma, actor, optionalString(input.employeeId))
  if (employee.status !== 'ACTIVE') httpError(409, 'Inactive employees cannot check in')
  const now = input.checkInTime ? dateTime(input.checkInTime, 'checkInTime') : new Date()
  const date = calendarDate(input.date || indiaDateString(now))
  const source = enumValue(input.source || input.checkInSource, ATTENDANCE_SOURCES, 'source', 'MOBILE')
  const existing = await prisma.attendance.findUnique({ where: { employeeId_date: { employeeId: employee.id, date } } })
  if (existing?.checkInTime) httpError(409, 'Employee has already checked in for this date')
  const settings = await prisma.hRSetting.findUnique({ where: { id: 'company' } })
  const [startHour, startMinute] = String(settings?.workdayStart || '09:00').split(':').map(Number)
  const lateAfter = startHour * 60 + startMinute + Number(settings?.lateGraceMinutes || 15)
  const status = input.status && isManager(actor)
    ? enumValue(input.status, ATTENDANCE_STATUSES, 'status')
    : indiaMinutes(now) > lateAfter ? 'LATE' : 'PRESENT'

  const attendance = await prisma.attendance.upsert({
    where: { employeeId_date: { employeeId: employee.id, date } },
    create: {
      employeeId: employee.id,
      date,
      checkInTime: now,
      status,
      checkInSource: source,
      locationLat: numberValue(input.locationLat, 'locationLat', { min: -90, max: 90 }),
      locationLng: numberValue(input.locationLng, 'locationLng', { min: -180, max: 180 }),
      deviceInfo: optionalString(input.deviceInfo),
    },
    update: {
      checkInTime: now,
      status,
      checkInSource: source,
      locationLat: numberValue(input.locationLat, 'locationLat', { min: -90, max: 90 }),
      locationLng: numberValue(input.locationLng, 'locationLng', { min: -180, max: 180 }),
      deviceInfo: optionalString(input.deviceInfo),
    },
    include: { employee: true },
  })
  return { success: true, attendance: attendanceShape(attendance) }
}

async function checkOut(prisma, actor, input) {
  const employee = await resolveTargetEmployee(prisma, actor, optionalString(input.employeeId))
  const now = input.checkOutTime ? dateTime(input.checkOutTime, 'checkOutTime') : new Date()
  const date = calendarDate(input.date || indiaDateString(now))
  const source = enumValue(input.source || input.checkOutSource, ATTENDANCE_SOURCES, 'source', 'MOBILE')
  const current = await prisma.attendance.findUnique({ where: { employeeId_date: { employeeId: employee.id, date } } })
  if (!current?.checkInTime) httpError(409, 'Employee must check in before checking out')
  if (current.checkOutTime) httpError(409, 'Employee has already checked out for this date')
  if (now <= current.checkInTime) httpError(400, 'checkOutTime must be after checkInTime')
  const workingHours = Number(((now - current.checkInTime) / 3600000).toFixed(2))
  const status = workingHours < 4 ? 'HALF_DAY' : current.status
  const attendance = await prisma.attendance.update({
    where: { id: current.id },
    data: {
      checkOutTime: now,
      checkOutSource: source,
      workingHours,
      status,
      locationLat: numberValue(input.locationLat, 'locationLat', { min: -90, max: 90 }) ?? current.locationLat,
      locationLng: numberValue(input.locationLng, 'locationLng', { min: -180, max: 180 }) ?? current.locationLng,
      deviceInfo: optionalString(input.deviceInfo) || current.deviceInfo,
    },
    include: { employee: true },
  })
  return { success: true, attendance: attendanceShape(attendance) }
}

function attendanceShape(row) {
  return {
    id: row.id,
    employeeId: row.employeeId,
    employeeCode: row.employee?.employeeCode,
    employeeName: row.employee?.name,
    department: row.employee?.department,
    date: row.date,
    checkInTime: row.checkInTime,
    checkOutTime: row.checkOutTime,
    workingHours: Number(row.workingHours || 0),
    status: row.status,
    checkInSource: row.checkInSource,
    checkOutSource: row.checkOutSource,
    locationLat: row.locationLat === null || row.locationLat === undefined ? null : Number(row.locationLat),
    locationLng: row.locationLng === null || row.locationLng === undefined ? null : Number(row.locationLng),
    deviceInfo: row.deviceInfo,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

async function attendanceToday(prisma, actor, query = {}) {
  const date = calendarDate(query.date || indiaDateString())
  const scope = await employeeScope(prisma, actor)
  const employees = await prisma.employee.findMany({
    where: { AND: [scope, { status: 'ACTIVE' }] },
    include: {
      attendance: { where: { date }, take: 1 },
    },
    orderBy: { name: 'asc' },
  })
  const rows = employees.map(employee => {
    const row = employee.attendance[0]
    return row
      ? attendanceShape({ ...row, employee })
      : attendanceShape({
        id: `absent-${employee.id}`,
        employeeId: employee.id,
        employee,
        date,
        checkInTime: null,
        checkOutTime: null,
        workingHours: 0,
        status: 'ABSENT',
        checkInSource: null,
        checkOutSource: null,
        locationLat: null,
        locationLng: null,
        deviceInfo: null,
        createdAt: date,
        updatedAt: date,
      })
  })
  return {
    success: true,
    date,
    summary: {
      totalEmployees: rows.length,
      present: rows.filter(row => ['PRESENT', 'HALF_DAY'].includes(row.status)).length,
      absent: rows.filter(row => row.status === 'ABSENT').length,
      late: rows.filter(row => row.status === 'LATE').length,
      leave: rows.filter(row => row.status === 'LEAVE').length,
    },
    attendance: rows,
  }
}

async function employeeAttendance(prisma, actor, employeeId, query = {}) {
  const employee = await resolveScopedEmployee(prisma, actor, employeeId)
  const from = query.from ? calendarDate(query.from, 'from') : new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1))
  const to = query.to ? calendarDate(query.to, 'to') : new Date()
  const rows = await prisma.attendance.findMany({
    where: { employeeId: employee.id, date: { gte: from, lte: to } },
    include: { employee: true },
    orderBy: { date: 'desc' },
  })
  return { success: true, employee: employeeShape(employee), attendance: rows.map(attendanceShape) }
}

async function ownAttendance(prisma, actor, query = {}) {
  const employee = await actorEmployee(prisma, actor)
  if (!employee) httpError(404, 'This login is not linked to an HR employee record')
  return employeeAttendance(prisma, actor, employee.id, query)
}

function monthRange(value) {
  const raw = value || indiaDateString().slice(0, 7)
  const match = String(raw).match(/^(\d{4})-(\d{2})$/)
  if (!match) httpError(400, 'month must use YYYY-MM format')
  const year = Number(match[1])
  const month = Number(match[2])
  if (month < 1 || month > 12) httpError(400, 'month must be valid')
  return {
    label: raw,
    start: new Date(Date.UTC(year, month - 1, 1)),
    end: new Date(Date.UTC(year, month, 1)),
    days: new Date(Date.UTC(year, month, 0)).getUTCDate(),
  }
}

async function monthlyAttendanceReport(prisma, actor, query = {}) {
  const range = monthRange(query.month)
  const scope = await employeeScope(prisma, actor)
  const employees = await prisma.employee.findMany({
    where: { AND: [scope, { status: { not: 'TERMINATED' } }] },
    include: {
      attendance: {
        where: { date: { gte: range.start, lt: range.end } },
        orderBy: { date: 'asc' },
      },
    },
    orderBy: { name: 'asc' },
  })
  const chart = Array.from({ length: range.days }, (_, index) => ({
    date: new Date(Date.UTC(range.start.getUTCFullYear(), range.start.getUTCMonth(), index + 1)).toISOString().slice(0, 10),
    present: 0,
    absent: 0,
    late: 0,
    leave: 0,
  }))
  const report = employees.map(employee => {
    const counts = { present: 0, absent: 0, late: 0, halfDay: 0, leave: 0, workingHours: 0 }
    for (const row of employee.attendance) {
      const day = row.date.getUTCDate() - 1
      counts.workingHours += Number(row.workingHours || 0)
      if (row.status === 'LATE') {
        counts.late += 1
        chart[day].late += 1
      } else if (row.status === 'LEAVE') {
        counts.leave += 1
        chart[day].leave += 1
      } else if (row.status === 'ABSENT') {
        counts.absent += 1
        chart[day].absent += 1
      } else if (row.status === 'HALF_DAY') {
        counts.halfDay += 1
        chart[day].present += 1
      } else {
        counts.present += 1
        chart[day].present += 1
      }
    }
    return {
      employeeId: employee.id,
      employeeCode: employee.employeeCode,
      employeeName: employee.name,
      department: employee.department,
      ...counts,
      workingHours: Number(counts.workingHours.toFixed(2)),
    }
  })
  return { success: true, month: range.label, chart, report }
}

function leaveShape(row) {
  return {
    id: row.id,
    employeeId: row.employeeId,
    employeeCode: row.employee?.employeeCode,
    employeeName: row.employee?.name,
    department: row.employee?.department,
    leaveType: row.leaveType,
    startDate: row.startDate,
    endDate: row.endDate,
    totalDays: Number(row.totalDays),
    reason: row.reason,
    status: row.status,
    approvedById: row.approvedById,
    approvedByName: row.approvedBy?.name || '',
    approvedAt: row.approvedAt,
    rejectedReason: row.rejectedReason,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

function leaveInclude() {
  return { employee: true, approvedBy: { select: { id: true, name: true } } }
}

async function applyLeave(prisma, actor, input) {
  const employee = await resolveTargetEmployee(prisma, actor, optionalString(input.employeeId))
  const leaveType = enumValue(input.leaveType, LEAVE_TYPES, 'leaveType')
  const startDate = calendarDate(input.startDate, 'startDate')
  const endDate = calendarDate(input.endDate, 'endDate')
  if (endDate < startDate) httpError(400, 'endDate cannot be before startDate')
  const totalDays = numberValue(input.totalDays, 'totalDays', { min: 0.5 })
    ?? Math.floor((endDate - startDate) / 86400000) + 1
  const overlap = await prisma.leaveRequest.findFirst({
    where: {
      employeeId: employee.id,
      status: { in: ['PENDING', 'APPROVED'] },
      startDate: { lte: endDate },
      endDate: { gte: startDate },
    },
  })
  if (overlap) httpError(409, 'An overlapping pending or approved leave request already exists')
  const row = await prisma.leaveRequest.create({
    data: {
      employeeId: employee.id,
      userId: employee.userId,
      leaveType,
      startDate,
      endDate,
      totalDays,
      reason: requiredString(input.reason, 'reason'),
    },
    include: leaveInclude(),
  })
  return { success: true, leave: leaveShape(row) }
}

async function listLeaves(prisma, actor, query = {}) {
  const scope = await employeeScope(prisma, actor)
  const status = query.status ? enumValue(query.status, ['PENDING', 'APPROVED', 'REJECTED'], 'status') : null
  const rows = await prisma.leaveRequest.findMany({
    where: {
      AND: [
        { employee: { is: scope } },
        ...(status ? [{ status }] : []),
      ],
    },
    include: leaveInclude(),
    orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
  })
  return { success: true, leaves: rows.map(leaveShape) }
}

async function ownLeaves(prisma, actor, query = {}) {
  const employee = await actorEmployee(prisma, actor)
  if (!employee) httpError(404, 'This login is not linked to an HR employee record')
  const status = query.status ? enumValue(query.status, ['PENDING', 'APPROVED', 'REJECTED'], 'status') : null
  const rows = await prisma.leaveRequest.findMany({
    where: {
      employeeId: employee.id,
      ...(status ? { status } : {}),
    },
    include: leaveInclude(),
    orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
  })
  return { success: true, leaves: rows.map(leaveShape) }
}

async function pendingLeaves(prisma, actor) {
  return listLeaves(prisma, actor, { status: 'PENDING' })
}

function balanceField(leaveType) {
  return {
    SICK: 'sickLeave',
    CASUAL: 'casualLeave',
    PAID: 'paidLeave',
    UNPAID: 'unpaidLeave',
  }[leaveType]
}

async function approveLeave(prisma, actor, id) {
  if (!isManager(actor)) httpError(403, 'Only Super Admin or HR Manager can approve leave')
  const row = await prisma.leaveRequest.findUnique({ where: { id }, include: leaveInclude() })
  if (!row) httpError(404, 'Leave request not found')
  if (row.status !== 'PENDING') httpError(409, 'Only pending leave requests can be approved')
  const field = balanceField(row.leaveType)
  const year = row.startDate.getUTCFullYear()

  const approved = await prisma.$transaction(async tx => {
    const balance = await tx.leaveBalance.upsert({
      where: { employeeId_year: { employeeId: row.employeeId, year } },
      create: { employeeId: row.employeeId, year },
      update: {},
    })
    const available = Number(balance[field])
    const requested = Number(row.totalDays)
    if (row.leaveType !== 'UNPAID' && available < requested) {
      httpError(409, `Insufficient ${row.leaveType.toLowerCase()} leave balance`)
    }
    if (row.leaveType !== 'UNPAID') {
      await tx.leaveBalance.update({
        where: { id: balance.id },
        data: { [field]: { decrement: requested } },
      })
    }
    return tx.leaveRequest.update({
      where: { id },
      data: {
        status: 'APPROVED',
        approvedById: actor.id,
        approvedAt: new Date(),
        reviewerId: actor.id,
        reviewedAt: new Date(),
        reviewNote: null,
        rejectedReason: null,
      },
      include: leaveInclude(),
    })
  })
  return { success: true, leave: leaveShape(approved) }
}

async function rejectLeave(prisma, actor, id, input) {
  if (!isManager(actor)) httpError(403, 'Only Super Admin or HR Manager can reject leave')
  const current = await prisma.leaveRequest.findUnique({ where: { id } })
  if (!current) httpError(404, 'Leave request not found')
  if (current.status !== 'PENDING') httpError(409, 'Only pending leave requests can be rejected')
  const rejectedReason = requiredString(input.rejectedReason || input.reason, 'rejectedReason')
  const row = await prisma.leaveRequest.update({
    where: { id },
    data: {
      status: 'REJECTED',
      rejectedReason,
      approvedById: actor.id,
      reviewerId: actor.id,
      reviewedAt: new Date(),
      reviewNote: rejectedReason,
    },
    include: leaveInclude(),
  })
  return { success: true, leave: leaveShape(row) }
}

async function leaveBalance(prisma, actor, employeeId, query = {}) {
  const employee = await resolveScopedEmployee(prisma, actor, employeeId)
  const year = query.year ? Number(query.year) : new Date().getFullYear()
  if (!Number.isInteger(year) || year < 2000 || year > 2200) httpError(400, 'year is invalid')
  const balance = await prisma.leaveBalance.upsert({
    where: { employeeId_year: { employeeId: employee.id, year } },
    create: { employeeId: employee.id, year },
    update: {},
  })
  return {
    success: true,
    employee: employeeShape(employee),
    balance: {
      ...balance,
      sickLeave: Number(balance.sickLeave),
      casualLeave: Number(balance.casualLeave),
      paidLeave: Number(balance.paidLeave),
      unpaidLeave: Number(balance.unpaidLeave),
    },
  }
}

async function ownLeaveBalance(prisma, actor, query = {}) {
  const employee = await actorEmployee(prisma, actor)
  if (!employee) httpError(404, 'This login is not linked to an HR employee record')
  return leaveBalance(prisma, actor, employee.id, query)
}

async function dashboard(prisma, actor) {
  // Supabase session-mode pool sizes are intentionally small; keep this fan-out bounded.
  const employeesData = await listEmployees(prisma, actor)
  const todayData = await attendanceToday(prisma, actor)
  const leavesData = await listLeaves(prisma, actor)
  const monthly = await monthlyAttendanceReport(prisma, actor)
  const recentCheckIns = todayData.attendance
    .filter(row => row.checkInTime)
    .sort((left, right) => new Date(right.checkInTime) - new Date(left.checkInTime))
    .slice(0, 8)
  return {
    success: true,
    metrics: {
      totalEmployees: employeesData.employees.filter(employee => employee.status === 'ACTIVE').length,
      presentToday: todayData.summary.present,
      absentToday: todayData.summary.absent,
      lateToday: todayData.summary.late,
      pendingLeaveRequests: leavesData.leaves.filter(leave => leave.status === 'PENDING').length,
    },
    monthlyAttendance: monthly.chart,
    recentCheckIns,
    leaveStatus: leavesData.leaves.slice(0, 10),
  }
}

module.exports = {
  applyLeave,
  approveLeave,
  attendanceToday,
  checkIn,
  checkOut,
  createEmployee,
  dashboard,
  deleteEmployee,
  employeeAttendance,
  getEmployee,
  getOwnEmployee,
  leaveBalance,
  listEmployees,
  listLeaves,
  monthlyAttendanceReport,
  ownAttendance,
  ownLeaveBalance,
  ownLeaves,
  pendingLeaves,
  rejectLeave,
  updateEmployee,
  updateOwnEmployee,
}
