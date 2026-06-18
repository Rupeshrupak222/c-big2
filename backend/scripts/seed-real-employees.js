const crypto = require('crypto')
const fs = require('fs')
const path = require('path')
const ExcelJS = require('exceljs')
const { PrismaClient } = require('@prisma/client')

require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', 'frontend', '.env.local') })

const prisma = new PrismaClient()
const credentialsPath = path.resolve(__dirname, '..', 'data', 'employee-login-credentials.credentials.local.csv')
const credentialsWorkbookPath = path.resolve(__dirname, '..', 'data', 'adyapanDataBase-with-logins.credentials.local.xlsx')
const defaultWorkbookPath = process.env.EMPLOYEE_WORKBOOK_PATH || 'E:\\adyapanDataBase (2).xlsx'
const dryRun = process.argv.includes('--dry-run')
const workbookPath = path.resolve(
  process.argv.find(argument => !argument.startsWith('--') && argument !== process.argv[0] && argument !== process.argv[1])
    || defaultWorkbookPath,
)

const requiredHeaders = [
  'Team Name',
  'Team Leader Name',
  'Employee ID',
  'Employee Name',
  'Designation',
  'Contact',
  'Email ID',
  'Joining Date',
  'Specialization',
]

const monthMap = new Map([
  ['january', 0],
  ['february', 1],
  ['march', 2],
  ['april', 3],
  ['may', 4],
  ['june', 5],
  ['july', 6],
  ['august', 7],
  ['september', 8],
  ['october', 9],
  ['november', 10],
  ['december', 11],
])

function normalizeText(value) {
  return String(value || '').trim().replace(/\s+/g, ' ')
}

function normalizeEmail(value) {
  return normalizeText(value).toLowerCase()
}

function normalizePhone(value) {
  return String(value || '').replace(/\D/g, '')
}

function normalizeHeader(value) {
  return normalizeText(value).toLowerCase()
}

function findHeaderColumn(headerMap, ...headerNames) {
  for (const headerName of headerNames) {
    const normalized = normalizeHeader(headerName)
    if (headerMap.has(normalized)) {
      return headerMap.get(normalized)
    }
  }
  return undefined
}

function findHeaderColumnWithKeyword(headerMap, ...keywords) {
  const normalizedKeywords = keywords.map(normalizeHeader)
  for (const [header, columnNumber] of headerMap.entries()) {
    if (normalizedKeywords.every(keyword => header.includes(keyword))) {
      return columnNumber
    }
  }
  return undefined
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(value))
}

function rowKey(row) {
  return `${normalizeText(row.teamName).toLowerCase()}::${normalizeText(row.teamLeaderName).toLowerCase()}`
}

function isTeamLeader(row) {
  return normalizeText(row.employeeName).toLowerCase() === normalizeText(row.teamLeaderName).toLowerCase()
}

function dateOnly(value) {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
}

function parseJoiningDate(raw) {
  if (raw instanceof Date) return dateOnly(raw)
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return dateOnly(new Date(Date.UTC(1899, 11, 30) + raw * 86400000))
  }

  const value = normalizeText(raw)
  if (!value) return null
  if (/^\d{5}(?:\.\d+)?$/.test(value)) {
    return dateOnly(new Date(Date.UTC(1899, 11, 30) + Number(value) * 86400000))
  }

  const numericDate = value.match(/^(\d{1,2})-(\d{1,2})-(\d{2,4})$/)
  if (numericDate) {
    const [, day, month, year] = numericDate
    const fullYear = Number(year.length === 2 ? `20${year}` : year)
    return new Date(Date.UTC(fullYear, Number(month) - 1, Number(day)))
  }

  const cleaned = value
    .replace(/(\d+)(st|nd|rd|th)/gi, '$1')
    .replace(/\bjan\b/gi, 'January')
    .replace(/\bfeb\b/gi, 'February')
    .replace(/\bmar\b/gi, 'March')
    .replace(/\bapr\b/gi, 'April')
    .replace(/\bjun\b/gi, 'June')

  const dayMonthYear = cleaned.match(/^(\d{1,2})[- ]([A-Za-z]+)(?:[- ](\d{2,4}))?$/)
  if (dayMonthYear) {
    const [, day, monthName, year = '2026'] = dayMonthYear
    const month = monthMap.get(monthName.toLowerCase())
    if (month !== undefined) {
      const fullYear = Number(year.length === 2 ? `20${year}` : year)
      return new Date(Date.UTC(fullYear, month, Number(day)))
    }
  }

  const monthDayYear = cleaned.match(/^([A-Za-z]+)[- ](\d{1,2})(?:[- ](\d{2,4}))?$/)
  if (monthDayYear) {
    const [, monthName, day, year = '2026'] = monthDayYear
    const month = monthMap.get(monthName.toLowerCase())
    if (month !== undefined) {
      const fullYear = Number(year.length === 2 ? `20${year}` : year)
      return new Date(Date.UTC(fullYear, month, Number(day)))
    }
  }

  const withYear = /\b20\d{2}\b/.test(cleaned) ? cleaned : `${cleaned} 2026`
  const parsed = new Date(withYear)
  return Number.isNaN(parsed.getTime()) ? null : dateOnly(parsed)
}

function parseCsvLine(line) {
  const cells = []
  let cell = ''
  let inQuotes = false

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index]
    const next = line[index + 1]
    if (char === '"' && next === '"') {
      cell += '"'
      index += 1
    } else if (char === '"') {
      inQuotes = !inQuotes
    } else if (char === ',' && !inQuotes) {
      cells.push(cell)
      cell = ''
    } else {
      cell += char
    }
  }

  cells.push(cell)
  return cells
}

function csvCell(value) {
  return `"${String(value || '').replace(/"/g, '""')}"`
}

function readExistingCredentials() {
  if (!fs.existsSync(credentialsPath)) return new Map()
  const lines = fs.readFileSync(credentialsPath, 'utf8').split(/\r?\n/).filter(Boolean)
  const headers = parseCsvLine(lines[0] || '').map(header => header.trim())
  const records = new Map()

  for (const line of lines.slice(1)) {
    const values = parseCsvLine(line)
    const record = Object.fromEntries(headers.map((header, index) => [header, values[index] || '']))
    if (record.email) records.set(normalizeEmail(record.email), record)
  }
  return records
}

function makePassword(existingCredential) {
  if (existingCredential?.password && existingCredential.password.length >= 8) {
    return existingCredential.password
  }
  return `Ady@${crypto.randomBytes(6).toString('hex')}!`
}

function authFingerprint({ email, password, role, name }) {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify({ email: normalizeEmail(email), password, role, name }))
    .digest('hex')
}

function workbookCellValue(cell) {
  if (cell.value instanceof Date) return cell.value
  if (typeof cell.value === 'number') return cell.value
  return normalizeText(cell.text)
}

function getPreferredEmergencyPhone(row) {
  return normalizePhone(row.parentPhone || row.emergencyPhone || row.fatherPhone || row.motherPhone || row.mobile)
}

function formatEmergencyContactName(row) {
  if (row.emergencyContactName) return row.emergencyContactName
  const parts = []
  if (row.fatherName) parts.push(row.fatherName)
  if (row.motherName) parts.push(row.motherName)
  return parts.join(' / ')
}

async function readEmployeeWorkbook(sourcePath) {
  if (!fs.existsSync(sourcePath)) {
    throw new Error(`Employee workbook not found: ${sourcePath}`)
  }

  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.readFile(sourcePath)
  const worksheet = workbook.worksheets[0]
  if (!worksheet) throw new Error('Employee workbook does not contain a worksheet')

  const headerMap = new Map()
  worksheet.getRow(1).eachCell((cell, columnNumber) => {
    headerMap.set(normalizeHeader(cell.text), columnNumber)
  })

  const missingHeaders = requiredHeaders.filter(header => !headerMap.has(normalizeHeader(header)))
  if (missingHeaders.length) {
    throw new Error(`Employee workbook is missing columns: ${missingHeaders.join(', ')}`)
  }

  const rows = []
  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return
    const value = header => {
      const columnNumber = headerMap.get(normalizeHeader(header))
      return columnNumber ? workbookCellValue(row.getCell(columnNumber)) : ''
    }
    const columnValue = columnNumber => columnNumber ? workbookCellValue(row.getCell(columnNumber)) : ''

    const fatherNameColumn = findHeaderColumn(headerMap, 'Father Name', "Father's Name", 'Father')
    const motherNameColumn = findHeaderColumn(headerMap, 'Mother Name', "Mother's Name", 'Mother')
    const emergencyPhoneColumn = findHeaderColumn(
      headerMap,
      'Emergency Phone',
      'Emergency Contact Phone',
      'Emergency Contact Number',
      'Emergency Phone Number',
      'Guardian Phone',
      'Guardian Contact',
    ) || findHeaderColumnWithKeyword(headerMap, 'emergency', 'phone')
    const parentPhoneColumn = findHeaderColumn(
      headerMap,
      'Parent Phone',
      'Parent Contact',
      'Parent Number',
      'Parent Mobile',
      'Alternate Mobile',
      'Alternate Mobile Number',
      "Parent's Phone",
      "Parent's Number",
      'Parents Phone',
      'Parents Number',
      'Parent Phone Number',
      'Parent Mobile Number',
      'Parents Mobile',
    ) || findHeaderColumnWithKeyword(headerMap, 'parent', 'phone')
      || findHeaderColumnWithKeyword(headerMap, 'parent', 'mobile')
      || findHeaderColumnWithKeyword(headerMap, 'alternate', 'mobile')
    const fatherPhoneColumn = findHeaderColumn(
      headerMap,
      'Father Phone',
      "Father's Phone",
      'Father Contact',
      "Father's Contact",
      'Father Mobile',
      'Father Phone Number',
      'Father Number',
      'Alternate Mobile Number',
      'Alternate Mobile Number (Father Number)',
      'Alternate Mobile Number (Father number)',
    ) || findHeaderColumnWithKeyword(headerMap, 'father', 'phone')
      || findHeaderColumnWithKeyword(headerMap, 'father', 'mobile')
      || findHeaderColumnWithKeyword(headerMap, 'alternate', 'mobile')
    const motherPhoneColumn = findHeaderColumn(
      headerMap,
      'Mother Phone',
      "Mother's Phone",
      'Mother Contact',
      "Mother's Contact",
      'Mother Mobile',
      'Mother Phone Number',
    ) || findHeaderColumnWithKeyword(headerMap, 'mother', 'phone')
      || findHeaderColumnWithKeyword(headerMap, 'mother', 'mobile')
    const emergencyContactNameColumn = findHeaderColumn(
      headerMap,
      'Emergency Contact Name',
      'Guardian Name',
      'Parent Name',
      'Emergency Contact Person',
      'Emergency Contact Person Name',
      'Parent/Guardian Name',
    ) || findHeaderColumnWithKeyword(headerMap, 'contact', 'name')

    const employeeName = normalizeText(value('Employee Name'))
    const email = normalizeEmail(value('Email ID'))
    if (!employeeName && !email) return

    const fatherName = normalizeText(columnValue(fatherNameColumn))
    const motherName = normalizeText(columnValue(motherNameColumn))
    const emergencyPhone = normalizePhone(columnValue(emergencyPhoneColumn))
    const parentPhone = normalizePhone(columnValue(parentPhoneColumn))
    const fatherPhone = normalizePhone(columnValue(fatherPhoneColumn))
    const motherPhone = normalizePhone(columnValue(motherPhoneColumn))
    const emergencyContactName = normalizeText(columnValue(emergencyContactNameColumn))

    rows.push({
      sourceRow: rowNumber,
      teamName: normalizeText(value('Team Name')),
      teamLeaderName: normalizeText(value('Team Leader Name')),
      employeeId: normalizeText(value('Employee ID')) || null,
      employeeName,
      designation: normalizeText(value('Designation')) || 'Sales',
      mobile: normalizePhone(value('Contact')),
      workbookEmail: email,
      joiningDate: parseJoiningDate(value('Joining Date')),
      specialization: normalizeText(value('Specialization')) || normalizeText(value('Designation')) || 'General',
      fatherName,
      motherName,
      emergencyPhone,
      parentPhone,
      fatherPhone,
      motherPhone,
      emergencyContactName,
    })
  })

  return { workbook, rows }
}

function validateRows(rows) {
  const errors = []
  const duplicateEmployeeIds = new Map()
  const duplicateEmails = new Map()

  for (const row of rows) {
    for (const field of ['teamName', 'teamLeaderName', 'employeeName', 'mobile']) {
      if (!row[field]) errors.push(`Row ${row.sourceRow}: ${field} is required`)
    }
    if (!row.employeeId && !isValidEmail(row.workbookEmail)) {
      errors.push(`Row ${row.sourceRow}: employee ID or a valid email is required`)
    }
    if (!row.joiningDate && normalizeText(row.joiningDate)) {
      errors.push(`Row ${row.sourceRow}: joining date is invalid`)
    }
    if (row.employeeId) {
      const key = row.employeeId.toLowerCase()
      duplicateEmployeeIds.set(key, [...(duplicateEmployeeIds.get(key) || []), row.sourceRow])
    }
    if (isValidEmail(row.workbookEmail)) {
      duplicateEmails.set(row.workbookEmail, [...(duplicateEmails.get(row.workbookEmail) || []), row.sourceRow])
    }
  }

  for (const [employeeId, sourceRows] of duplicateEmployeeIds) {
    if (sourceRows.length > 1) errors.push(`Employee ID ${employeeId} is duplicated on rows ${sourceRows.join(', ')}`)
  }
  for (const [email, sourceRows] of duplicateEmails) {
    if (sourceRows.length > 1) errors.push(`Email ${email} is duplicated on rows ${sourceRows.join(', ')}`)
  }

  if (errors.length) throw new Error(errors.join('\n'))
}

function displayTeamName(row, leaderCounts) {
  const count = leaderCounts.get(row.teamName.toLowerCase()) || 0
  return count > 1 ? `${row.teamName} - ${row.teamLeaderName}` : row.teamName
}

function comparableUser(user) {
  return {
    name: user.name,
    email: normalizeEmail(user.email),
    mobile: normalizePhone(user.mobile),
    employeeId: user.employeeId || null,
    designation: user.designation || null,
    specialization: user.specialization || null,
    joiningDate: user.joiningDate ? dateOnly(user.joiningDate).toISOString() : null,
    role: user.role,
    teamId: user.teamId || null,
    isActive: user.isActive,
  }
}

function userDataForRow(row, email, role, teamId) {
  return {
    name: row.employeeName,
    email,
    mobile: row.mobile,
    employeeId: row.employeeId,
    designation: row.designation,
    specialization: row.specialization,
    joiningDate: row.joiningDate,
    role,
    teamId,
    isActive: true,
  }
}

async function findExistingUser(tx, row) {
  const identifiers = []
  if (row.employeeId) identifiers.push({ employeeId: row.employeeId })
  if (isValidEmail(row.workbookEmail)) identifiers.push({ email: row.workbookEmail })
  if (row.mobile) identifiers.push({ mobile: row.mobile })
  if (!identifiers.length) return null

  const matches = await tx.user.findMany({ where: { OR: identifiers } })
  const uniqueMatches = [...new Map(matches.map(user => [user.id, user])).values()]
  if (uniqueMatches.length > 1) {
    throw new Error(`Row ${row.sourceRow}: employee ID, email, and mobile match different database users`)
  }
  return uniqueMatches[0] || null
}

async function upsertEmployee(tx, row, role, teamId, stats) {
  const existing = await findExistingUser(tx, row)
  const email = isValidEmail(row.workbookEmail)
    ? row.workbookEmail
    : existing?.email

  if (!email || !isValidEmail(email)) {
    throw new Error(`Row ${row.sourceRow}: ${row.employeeName} has no usable login email`)
  }
  if (!isValidEmail(row.workbookEmail) && existing?.email) {
    stats.warnings.push(`Row ${row.sourceRow}: preserved ${existing.email} because workbook email is invalid`)
  }

  const finalTeamId = role === 'TEAM_LEADER' && existing ? existing.teamId : teamId
  const data = userDataForRow(row, email, role, finalTeamId)
  let user
  if (existing) {
    const before = comparableUser(existing)
    user = await tx.user.update({ where: { id: existing.id }, data })
    const after = comparableUser(user)
    if (JSON.stringify(before) === JSON.stringify(after)) stats.unchanged += 1
    else stats.updated += 1
  } else {
    user = await tx.user.create({ data })
    stats.created += 1
  }

  const emergencyContactPhone = getPreferredEmergencyPhone(row)
  const emergencyContactName = formatEmergencyContactName(row)

  await tx.employeeProfile.upsert({
    where: { userId: user.id },
    update: {
      department: row.specialization || row.designation || 'General',
      emergencyContactName: emergencyContactName || undefined,
      emergencyContactPhone: emergencyContactPhone || undefined,
    },
    create: {
      userId: user.id,
      department: row.specialization || row.designation || 'General',
      employmentType: 'FULL_TIME',
      emergencyContactName: emergencyContactName || null,
      emergencyContactPhone: emergencyContactPhone || null,
    },
  })

  return { user, previousEmail: existing?.email || null }
}

function authHeaders(serviceRoleKey) {
  return {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    'Content-Type': 'application/json',
  }
}

async function listSupabaseAuthUsers(supabaseUrl, serviceRoleKey) {
  const users = []
  let page = 1
  while (true) {
    const response = await fetch(`${supabaseUrl}/auth/v1/admin/users?page=${page}&per_page=1000`, {
      headers: authHeaders(serviceRoleKey),
    })
    if (!response.ok) throw new Error(`Could not list Supabase Auth users: HTTP ${response.status}`)
    const payload = await response.json()
    const batch = Array.isArray(payload) ? payload : payload.users || []
    users.push(...batch)
    if (batch.length < 1000) break
    page += 1
  }
  return users
}

async function syncSupabaseAuthUser({
  authUsersByEmail,
  email,
  previousEmail,
  password,
  name,
  role,
  existingCredential,
}) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceRoleKey) return { status: 'skipped' }

  const existing = authUsersByEmail.get(normalizeEmail(email))
    || (previousEmail ? authUsersByEmail.get(normalizeEmail(previousEmail)) : null)
  const fingerprint = authFingerprint({ email, password, role, name })
  const metadataMatches = existing
    && existing.app_metadata?.role === role
    && existing.user_metadata?.name === name
  if (
    metadataMatches
    && existingCredential?.authUserId === existing.id
    && existingCredential?.authFingerprint === fingerprint
  ) {
    return { status: 'skipped', authUserId: existing.id, authFingerprint: fingerprint }
  }

  const body = {
    email,
    password,
    email_confirm: true,
    user_metadata: { ...(existing?.user_metadata || {}), name },
    app_metadata: { ...(existing?.app_metadata || {}), role },
  }

  const response = await fetch(
    existing ? `${supabaseUrl}/auth/v1/admin/users/${existing.id}` : `${supabaseUrl}/auth/v1/admin/users`,
    {
      method: existing ? 'PUT' : 'POST',
      headers: authHeaders(serviceRoleKey),
      body: JSON.stringify(body),
    },
  )
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}))
    throw new Error(payload.msg || payload.message || `HTTP ${response.status}`)
  }

  const payload = await response.json()
  const authUser = payload.user || payload
  authUsersByEmail.set(normalizeEmail(email), authUser)
  if (previousEmail && normalizeEmail(previousEmail) !== normalizeEmail(email)) {
    authUsersByEmail.delete(normalizeEmail(previousEmail))
  }
  return {
    status: existing ? 'updated' : 'created',
    authUserId: authUser.id,
    authFingerprint: fingerprint,
  }
}

function writeCredentialCsv(credentials) {
  const headers = [
    'email',
    'password',
    'role',
    'employeeId',
    'name',
    'teamName',
    'authUserId',
    'authFingerprint',
  ]
  const records = [...credentials.values()].sort((left, right) => left.name.localeCompare(right.name))
  const lines = [
    headers.map(csvCell).join(','),
    ...records.map(record => headers.map(header => csvCell(record[header])).join(',')),
  ]
  fs.mkdirSync(path.dirname(credentialsPath), { recursive: true })
  fs.writeFileSync(credentialsPath, `${lines.join('\n')}\n`)
}

async function writeCredentialWorkbook(sourceWorkbook, importedCredentials) {
  const existingSheet = sourceWorkbook.getWorksheet('Login Credentials')
  if (existingSheet) sourceWorkbook.removeWorksheet(existingSheet.id)

  const worksheet = sourceWorkbook.addWorksheet('Login Credentials')
  worksheet.columns = [
    { header: 'Employee ID', key: 'employeeId', width: 16 },
    { header: 'Employee Name', key: 'name', width: 30 },
    { header: 'Login ID', key: 'email', width: 38 },
    { header: 'Password', key: 'password', width: 24 },
    { header: 'Portal Role', key: 'role', width: 18 },
    { header: 'Team', key: 'teamName', width: 32 },
    { header: 'Auth Sync', key: 'authStatus', width: 16 },
  ]
  worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } }
  worksheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF97316' } }
  worksheet.views = [{ state: 'frozen', ySplit: 1 }]
  worksheet.autoFilter = 'A1:G1'

  for (const credential of importedCredentials.sort((left, right) => left.name.localeCompare(right.name))) {
    worksheet.addRow(credential)
  }

  fs.mkdirSync(path.dirname(credentialsWorkbookPath), { recursive: true })
  await sourceWorkbook.xlsx.writeFile(credentialsWorkbookPath)
}

async function main() {
  const { workbook, rows } = await readEmployeeWorkbook(workbookPath)
  validateRows(rows)

  const leaderRows = rows.filter(isTeamLeader)
  const memberRows = rows.filter(row => !isTeamLeader(row))
  const leaderCounts = leaderRows.reduce((counts, row) => {
    const key = row.teamName.toLowerCase()
    counts.set(key, (counts.get(key) || 0) + 1)
    return counts
  }, new Map())
  const stats = { created: 0, updated: 0, unchanged: 0, warnings: [] }

  if (dryRun) {
    console.log(`Workbook valid: ${rows.length} employees, ${leaderRows.length} team leaders, ${memberRows.length} team members.`)
    console.log('Dry run completed; database and Auth were not changed.')
    return
  }

  const syncedUsers = await prisma.$transaction(async tx => {
    const teamMap = new Map()
    const result = []

    for (const row of leaderRows) {
      const { user, previousEmail } = await upsertEmployee(tx, row, 'TEAM_LEADER', null, stats)
      const teamName = displayTeamName(row, leaderCounts)
      const existingTeam = await tx.team.findUnique({ where: { teamLeaderId: user.id } })
      const team = existingTeam
        ? await tx.team.update({ where: { id: existingTeam.id }, data: { name: teamName } })
        : await tx.team.create({ data: { name: teamName, teamLeaderId: user.id } })

      await tx.user.update({ where: { id: user.id }, data: { teamId: team.id } })
      teamMap.set(rowKey(row), team)
      result.push({ row, user: { ...user, teamId: team.id }, team, previousEmail })
    }

    for (const row of memberRows) {
      const team = teamMap.get(rowKey(row))
      if (!team) {
        throw new Error(`Row ${row.sourceRow}: no team leader row found for ${row.teamName}/${row.teamLeaderName}`)
      }
      const { user, previousEmail } = await upsertEmployee(tx, row, 'SALES_MEMBER', team.id, stats)
      result.push({ row, user, team, previousEmail })
    }

    return result
  }, {
    maxWait: 15000,
    timeout: 60000,
  })

  const credentialRecords = readExistingCredentials()
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  const authUsers = supabaseUrl && serviceRoleKey
    ? await listSupabaseAuthUsers(supabaseUrl, serviceRoleKey)
    : []
  const authUsersByEmail = new Map(authUsers.map(user => [normalizeEmail(user.email), user]))
  const importedCredentials = []
  const authStats = { created: 0, updated: 0, skipped: 0, failed: 0 }

  for (const { row, user, team, previousEmail } of syncedUsers) {
    const existingCredential = credentialRecords.get(normalizeEmail(user.email))
      || (previousEmail ? credentialRecords.get(normalizeEmail(previousEmail)) : null)
    const password = makePassword(existingCredential)
    const role = user.role
    const credential = {
      email: user.email,
      password,
      role,
      employeeId: user.employeeId || '',
      name: user.name,
      teamName: team.name,
      authUserId: existingCredential?.authUserId || '',
      authFingerprint: existingCredential?.authFingerprint || '',
    }

    if (previousEmail && normalizeEmail(previousEmail) !== normalizeEmail(user.email)) {
      credentialRecords.delete(normalizeEmail(previousEmail))
    }
    credentialRecords.set(normalizeEmail(user.email), credential)

    let authStatus = 'skipped'
    try {
      const authResult = await syncSupabaseAuthUser({
        authUsersByEmail,
        email: user.email,
        previousEmail,
        password,
        name: user.name,
        role: role === 'TEAM_LEADER' ? 'teamlead' : 'sales_member',
        existingCredential,
      })
      authStatus = authResult.status
      authStats[authStatus] += 1
      credential.authUserId = authResult.authUserId || credential.authUserId
      credential.authFingerprint = authResult.authFingerprint || credential.authFingerprint
    } catch (error) {
      authStatus = 'failed'
      authStats.failed += 1
      stats.warnings.push(`${user.email}: Supabase Auth sync failed (${error.message})`)
    }

    importedCredentials.push({ ...credential, authStatus })
  }

  writeCredentialCsv(credentialRecords)
  const importedStatusByEmail = new Map(
    importedCredentials.map(credential => [normalizeEmail(credential.email), credential.authStatus]),
  )
  const workbookCredentials = [...credentialRecords.values()].map(credential => ({
    ...credential,
    authStatus: importedStatusByEmail.get(normalizeEmail(credential.email)) || 'existing',
  }))
  await writeCredentialWorkbook(workbook, workbookCredentials)

  const [teamCount, employeeCount, profileCount] = await Promise.all([
    prisma.team.count(),
    prisma.user.count({ where: { role: { in: ['TEAM_LEADER', 'SALES_MEMBER'] } } }),
    prisma.employeeProfile.count(),
  ])

  console.log(`Workbook synced: ${rows.length} rows (${stats.created} created, ${stats.updated} updated, ${stats.unchanged} unchanged).`)
  console.log(`Supabase Auth: ${authStats.created} created, ${authStats.updated} updated, ${authStats.skipped} skipped, ${authStats.failed} failed.`)
  console.log(`Live totals: ${teamCount} teams, ${employeeCount} employees, ${profileCount} HR profiles.`)
  console.log(`Login workbook: ${credentialsWorkbookPath}`)
  for (const warning of stats.warnings) console.warn(`Warning: ${warning}`)
  if (authStats.failed) process.exitCode = 1
}

main()
  .catch(error => {
    console.error(error.message || error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
