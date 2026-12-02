const crypto = require('crypto')
const fs = require('fs')
const path = require('path')
const { isLeadGenUser } = require('./lead-gen-directory')

const credentialsPath = path.resolve(__dirname, '..', 'data', 'employee-login-credentials.credentials.local.csv')

let userArchiveSchemaPromise = null

async function ensureUserArchiveSchema(prisma) {
  if (!prisma || typeof prisma.$executeRawUnsafe !== 'function') return
  if (!userArchiveSchemaPromise) {
    userArchiveSchemaPromise = (async () => {
      await prisma.$executeRawUnsafe('ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3)')
      await prisma.$executeRawUnsafe('CREATE INDEX IF NOT EXISTS "User_deletedAt_idx" ON "User"("deletedAt")')
    })().catch((err) => {
      userArchiveSchemaPromise = null
      throw err
    })
  }
  return userArchiveSchemaPromise
}

async function hasUserHistory(tx, userId) {
  const counts = await Promise.all([
    tx.enrollment.count({ where: { salespersonId: userId } }),
    tx.sale.count({ where: { salespersonId: userId } }),
    tx.payment.count({ where: { salespersonId: userId } }),
    tx.lead.count({ where: { assignedToId: userId } }),
    tx.announcement.count({ where: { createdById: userId } }),
    tx.jobOpening.count({ where: { createdById: userId } }),
    tx.leaveRequest.count({ where: { OR: [{ userId }, { reviewerId: userId }] } }),
    tx.performanceReview.count({ where: { OR: [{ userId }, { reviewerId: userId }] } }),
    tx.certificateAuditLog.count({ where: { userId } }),
    tx.attendanceRecord.count({ where: { userId } }),
    tx.payrollRecord.count({ where: { userId } }),
  ])
  return counts.some(count => count > 0)
}

async function removeOrArchiveUser(tx, userId) {
  // Unlink and remove any team led by this user while preserving all payments/sales/enrollments
  const leadingTeam = await tx.team.findUnique({
    where: { teamLeaderId: userId },
    select: { id: true },
  })
  if (leadingTeam) {
    await tx.user.updateMany({ where: { teamId: leadingTeam.id }, data: { teamId: null } })
    await tx.lead.updateMany({ where: { teamId: leadingTeam.id }, data: { teamId: null } })
    await tx.enrollment.updateMany({ where: { teamId: leadingTeam.id }, data: { teamId: null } })
    await tx.payment.updateMany({ where: { teamId: leadingTeam.id }, data: { teamId: null } })
    await tx.sale.updateMany({ where: { teamId: leadingTeam.id }, data: { teamId: null } })
    await tx.team.delete({ where: { id: leadingTeam.id } })
  }

  // Unlink any teams where this user was assigned as manager
  await tx.team.updateMany({
    where: { managerId: userId },
    data: { managerId: null },
  })

  if (await hasUserHistory(tx, userId)) {
    // Soft-delete / archive: preserve all payments, sales, enrollments, and audit history
    await tx.user.update({
      where: { id: userId },
      data: {
        isActive: false,
        deletedAt: new Date(),
        teamId: null,
        activeSessionId: null,
      },
    })
    return { archived: true }
  }

  await tx.user.delete({ where: { id: userId } })
  return { archived: false }
}

function requireString(value, field) {
  if (typeof value !== 'string' || value.trim() === '') {
    const error = new Error(`${field} is required`)
    error.statusCode = 400
    error.field = field
    error.fieldErrors = { [field]: error.message }
    throw error
  }
  return value.trim()
}

function normalizeEmail(value) {
  const email = requireString(value, 'email').toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    const error = new Error('Please enter a valid email address.')
    error.statusCode = 400
    error.field = 'email'
    error.fieldErrors = { email: error.message }
    throw error
  }
  return email
}

function normalizePhone(value) {
  let digits = requireString(value, 'mobile').replace(/\D/g, '')
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1)
  else if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2)
  if (!/^\d{10}$/.test(digits)) {
    const error = new Error('Please enter a valid 10-digit mobile number.')
    error.statusCode = 400
    error.field = 'mobile'
    error.fieldErrors = { mobile: error.message }
    throw error
  }
  return digits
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
  const lines = fs.readFileSync(credentialsPath, 'utf8').split(/\r?\n/).filter(Boolean).slice(1)
  return new Map(lines.map(line => {
    const [email, password] = parseCsvLine(line)
    return [email, password]
  }))
}

function makePassword(inputPassword, existingPassword) {
  if (existingPassword) return existingPassword
  if (typeof inputPassword === 'string' && inputPassword.trim()) return inputPassword.trim()
  return `Ady@${crypto.randomBytes(5).toString('hex')}!`
}

function saveLoginCredential({ email, password, role, employeeId, name, teamName }) {
  // SECURITY FIX: No longer writes plaintext passwords to disk.
  // Only generates/resolves the password for hashing purposes.
  const finalPassword = makePassword(password, null)
  return { password: finalPassword, saved: false }
}

const { prisma: dbPrisma } = require('../db/prisma')
const bcrypt = require('bcryptjs')

async function createSupabaseAuthUser({ email, password, name, role }) {
  // Bypassed: Supabase Auth is disabled and replaced by local JWT Auth.
  return { skipped: true }
}

async function provisionLogin({ email, password, role, employeeId, name, teamName }) {
  const credential = saveLoginCredential({ email, password, role, employeeId, name, teamName })

  // Update passwordHash in the local database
  try {
    const passwordHash = await bcrypt.hash(credential.password, 10)
    await dbPrisma.user.update({
      where: { email: email.trim().toLowerCase() },
      data: { passwordHash },
    })
    console.log(`[provisionLogin] Successfully saved passwordHash for ${email}`)
  } catch (err) {
    console.error(`[provisionLogin] Failed to update passwordHash for ${email}:`, err.message)
  }

  // Map DB role enum → Supabase app_metadata role string (retained for backward compatibility structure)
  const roleMap = {
    TEAM_LEADER: 'teamlead',
    LEAD_GEN_TEAM_LEADER: 'teamlead',
    SALES_MEMBER: 'sales_member',
    HR: 'hr',
    HR_MANAGER: 'hr',
    ADMIN: 'admin',
    SUPER_ADMIN: 'admin',
    TECH: 'tech',
    TECH_LEAD: 'tech_lead',
    OPERATIONAL_HEAD: 'operational_head',
  }
  const authRole = roleMap[role] || 'sales_member'

  const auth = await createSupabaseAuthUser({ email, password: credential.password, name, role: authRole })
  return {
    credentialsSaved: credential.saved,
    authUserCreated: Boolean(auth.created || auth.updated),
    authUserUpdated: Boolean(auth.updated),
    authSkipped: Boolean(auth.skipped),
    authError: auth.error || null,
  }
}

async function listTeamLeaders(prisma) {
  await ensureUserArchiveSchema(prisma).catch(() => {})
  const teams = await prisma.team.findMany({
    include: {
      teamLeader: true,
      // Total members (any non-archived status) and active-only members, so the UI can show
      // the real active size while still indicating past/inactive members.
      _count: { select: { users: { where: { deletedAt: null } } } },
      users: { where: { isActive: true, deletedAt: null }, select: { id: true } },
    },
    orderBy: { name: 'asc' },
  })

  // Fetch manager names for teams that have managerId
  const managerIds = teams.map(t => t.managerId).filter(Boolean)
  let managerMap = {}
  if (managerIds.length > 0) {
    try {
      const managers = await prisma.user.findMany({
        where: { id: { in: managerIds } },
        select: { id: true, name: true },
      })
      managerMap = Object.fromEntries(managers.map(m => [m.id, m.name]))
    } catch (e) {
      // Fallback: try raw query in case Prisma types don't include manager relation
      try {
        const managers = await prisma.$queryRawUnsafe(
          `SELECT id, name FROM "User" WHERE id = ANY($1::text[])`,
          managerIds
        )
        managerMap = Object.fromEntries(managers.map(m => [m.id, m.name]))
      } catch (e2) { /* ignore */ }
    }
  }

  return {
    success: true,
    teamLeaders: teams
      // Keep inactive/resigned leaders in the list (shown read-only with an
      // "Inactive" stamp on the frontend) so their team + member count stays
      // visible for historical reference. Skip deleted/archived or missing leaders.
      .filter(team => team.teamLeader && !team.teamLeader.deletedAt)
      .map(team => {
      const leader = team.teamLeader
      return {
      id: leader.id,
      name: leader.name,
      email: leader.email,
      mobile: leader.mobile,
      role: leader.role,
      employeeId: leader.employeeId,
      designation: leader.designation,
      specialization: leader.specialization,
      joiningDate: leader.joiningDate,
      isActive: leader.isActive,
      teamId: team.id,
      teamName: team.name,
      managerId: team.managerId || null,
      managerName: team.managerId ? (managerMap[team.managerId] || null) : null,
      memberCount: team._count?.users ?? 0,
      activeMemberCount: team.users?.length ?? 0,
      createdAt: leader.createdAt,
      updatedAt: leader.updatedAt,
      }
    }),
  }
}

async function createTeamLeader(prisma, input) {
  const name = requireString(input.name, 'name')
  const email = normalizeEmail(input.email)
  const mobile = normalizePhone(input.mobile || input.phone)
  const teamName = requireString(input.teamName, 'teamName')

  const created = await prisma.$transaction(async (tx) => {
    const leader = await tx.user.create({
      data: {
        name,
        email,
        mobile,
        employeeId: input.employeeId || null,
        designation: input.designation || 'Sales',
        specialization: input.specialization || 'Sales',
        joiningDate: input.joiningDate ? new Date(input.joiningDate) : null,
        role: 'TEAM_LEADER',
        isActive: input.isActive !== false,
      },
    })

    const team = await tx.team.create({
      data: {
        id: crypto.randomUUID(),
        name: teamName,
        teamLeaderId: leader.id,
        updatedAt: new Date(),
      },
    })

    const updatedLeader = await tx.user.update({
      where: { id: leader.id },
      data: { teamId: team.id },
      include: { leadingTeam: true, team: true },
    })

    return {
      success: true,
      teamLeader: {
        id: updatedLeader.id,
        name: updatedLeader.name,
        email: updatedLeader.email,
        mobile: updatedLeader.mobile,
        employeeId: updatedLeader.employeeId,
        designation: updatedLeader.designation,
        specialization: updatedLeader.specialization,
        joiningDate: updatedLeader.joiningDate,
        isActive: updatedLeader.isActive,
        teamId: team.id,
        teamName: team.name,
        createdAt: updatedLeader.createdAt,
        updatedAt: updatedLeader.updatedAt,
      },
    }
  })

  const login = await provisionLogin({
    email: created.teamLeader.email,
    password: input.password,
    role: 'TEAM_LEADER',
    employeeId: created.teamLeader.employeeId,
    name: created.teamLeader.name,
    teamName: created.teamLeader.teamName,
  })

  return { ...created, login }
}

async function deleteTeamLeader(prisma, teamLeaderId) {
  const id = requireString(teamLeaderId, 'teamLeaderId')
  await ensureUserArchiveSchema(prisma).catch(() => {})

  return prisma.$transaction(async (tx) => {
    const leader = await tx.user.findUnique({
      where: { id },
      select: { id: true, role: true },
    })

    if (!leader || !['TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER'].includes(leader.role)) {
      const error = new Error('Team leader not found')
      error.statusCode = 404
      throw error
    }

    const { archived } = await removeOrArchiveUser(tx, id)
    return { success: true, deletedId: id, archived }
  })
}

async function updateTeamLeader(prisma, teamLeaderId, input) {
  const id = requireString(teamLeaderId, 'teamLeaderId')
  await ensureUserArchiveSchema(prisma).catch(() => {})

  return prisma.$transaction(async (tx) => {
    const leader = await tx.user.findUnique({
      where: { id },
      include: { leadingTeam: true },
    })

    if (!leader || leader.deletedAt || !['TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER'].includes(leader.role)) {
      const error = new Error('Team leader not found')
      error.statusCode = 404
      throw error
    }

    const nextIsActive = input.isActive !== undefined ? Boolean(input.isActive) : leader.isActive
    const nextJoiningDate = input.joiningDate === ''
      ? null
      : input.joiningDate !== undefined
        ? new Date(input.joiningDate)
        : leader.joiningDate

    const updated = await tx.user.update({
      where: { id },
      data: {
        ...(input.name ? { name: requireString(input.name, 'name') } : {}),
        ...(input.email ? { email: normalizeEmail(input.email) } : {}),
        ...(input.mobile || input.phone ? { mobile: normalizePhone(input.mobile || input.phone) } : {}),
        ...(input.employeeId !== undefined ? { employeeId: input.employeeId ? String(input.employeeId).trim() : null } : {}),
        ...(input.designation !== undefined ? { designation: input.designation ? String(input.designation).trim() : null } : {}),
        ...(input.specialization !== undefined ? { specialization: input.specialization ? String(input.specialization).trim() : null } : {}),
        ...(input.joiningDate !== undefined ? { joiningDate: nextJoiningDate } : {}),
        ...(input.isActive !== undefined ? { isActive: nextIsActive, ...(!nextIsActive ? { activeSessionId: null } : {}) } : {}),
      },
    })

    let updatedTeamName = leader.leadingTeam?.name || ''
    if (leader.leadingTeam && input.teamName && String(input.teamName).trim()) {
      const updatedTeam = await tx.team.update({
        where: { id: leader.leadingTeam.id },
        data: { name: requireString(input.teamName, 'teamName') },
      })
      updatedTeamName = updatedTeam.name
    }

    return {
      success: true,
      teamLeader: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        mobile: updated.mobile,
        employeeId: updated.employeeId,
        designation: updated.designation,
        specialization: updated.specialization,
        joiningDate: updated.joiningDate,
        role: updated.role,
        isActive: updated.isActive,
        teamId: leader.leadingTeam?.id || updated.teamId || '',
        teamName: updatedTeamName,
        updatedAt: updated.updatedAt,
      },
    }
  })
}

async function createTeamMember(prisma, teamLeaderId, input) {
  const leaderId = requireString(teamLeaderId, 'teamLeaderId')
  const name = requireString(input.name, 'name')
  const email = normalizeEmail(input.email)
  const mobile = normalizePhone(input.mobile || input.phone)

  const team = await prisma.team.findFirst({ where: { teamLeaderId: leaderId } })
  if (!team) {
    const error = new Error('Team not found for team leader')
    error.statusCode = 404
    throw error
  }

  const member = await prisma.user.create({
    data: {
      name,
      email,
      mobile,
      employeeId: input.employeeId || null,
      designation: input.designation || input.role || 'Sales',
      specialization: input.specialization || input.role || 'Sales',
      joiningDate: input.joiningDate ? new Date(input.joiningDate) : null,
      role: 'SALES_MEMBER',
      teamId: team.id,
      isActive: input.isActive !== false,
    },
  })

  const result = {
    success: true,
    teamMember: {
      id: member.id,
      name: member.name,
      email: member.email,
      mobile: member.mobile,
      employeeId: member.employeeId,
      designation: member.designation,
      specialization: member.specialization,
      joiningDate: member.joiningDate,
      role: member.role,
      teamId: member.teamId,
      teamName: team.name,
      isActive: member.isActive,
      createdAt: member.createdAt,
    },
  }

  const login = await provisionLogin({
    email: member.email,
    password: input.password,
    role: 'SALES_MEMBER',
    employeeId: member.employeeId,
    name: member.name,
    teamName: team.name,
  })

  return { ...result, login }
}

async function deleteTeamMember(prisma, teamLeaderId, memberId) {
  const leaderId = requireString(teamLeaderId, 'teamLeaderId')
  const userId = requireString(memberId, 'memberId')
  await ensureUserArchiveSchema(prisma).catch(() => {})

  return prisma.$transaction(async (tx) => {
    const team = await tx.team.findFirst({ where: { teamLeaderId: leaderId } })
    if (!team) {
      const error = new Error('Team not found for team leader')
      error.statusCode = 404
      throw error
    }

    const member = await tx.user.findUnique({ where: { id: userId } })
    if (!member || member.teamId !== team.id || ['ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER'].includes(member.role)) {
      const error = new Error('Team member not found in this team')
      error.statusCode = 404
      throw error
    }

    const { archived } = await removeOrArchiveUser(tx, userId)
    return { success: true, deletedId: userId, softDeleted: archived, archived }
  })
}

async function listEmployees(prisma) {
  await ensureUserArchiveSchema(prisma).catch(() => {})
  const users = await prisma.user.findMany({
    // Only active, non-archived members appear in admin lists; archived users' data is retained.
    where: { isActive: true, deletedAt: null, role: { in: ['TEAM_LEADER', 'SALES_MEMBER', 'TECH', 'TECH_LEAD', 'HR', 'OPERATIONAL_HEAD'] } },
    include: {
      team: {
        include: {
          teamLeader: true,
        },
      },
      leadingTeam: true,
      sales: true,
      enrollmentsSold: true,
      Lead: true,
    },
    orderBy: [{ role: 'asc' }, { name: 'asc' }],
  })

  return {
    success: true,
    employees: users.map(user => {
      const team = user.leadingTeam || user.team
      const teamLeader = user.role === 'TEAM_LEADER' ? user : user.team?.teamLeader
      const revenue = user.enrollmentsSold.reduce((sum, e) => sum + Number(e.paidAmount || 0), 0)
      const userLeads = user.Lead || user.assignedLeads || []
      const leadsTotal = userLeads.length
      const leadsConverted = userLeads.filter(lead => lead.status === 'CONVERTED').length
      const leadsInterested = userLeads.filter(lead => lead.status === 'INTERESTED').length
      const leadsConnected = userLeads.filter(lead => ['CONNECTED', 'INTERESTED', 'DEMO_SCHEDULED', 'CONVERTED'].includes(lead.status)).length
      const leadsPending = userLeads.filter(lead => lead.status === 'NEW').length

      return {
        id: user.id,
        firebaseUid: user.firebaseUid,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        employeeId: user.employeeId,
        designation: user.designation,
        specialization: user.specialization,
        joiningDate: user.joiningDate,
        role: user.role,
        teamId: team?.id || user.teamId,
        teamName: team?.name || '',
        teamLeaderId: teamLeader?.id || '',
        teamLeaderName: teamLeader?.name || '',
        isActive: user.isActive,
        revenue,
        salesCount: user.sales.length,
        studentsAdded: user.enrollmentsSold.length,
        conversionRate: user.enrollmentsSold.length > 0 ? 100 : 0,
        leadsTotal,
        leadsConnected,
        leadsInterested,
        leadsPending,
        leadsConverted,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      }
    }),
  }
}

async function findUserByEmail(prisma, emailInput) {
  const email = requireString(emailInput, 'email').toLowerCase()
  const user = await prisma.user.findUnique({
    where: { email },
    include: { team: true, leadingTeam: true },
  })

  if (!user) {
    const error = new Error('User not found')
    error.statusCode = 404
    throw error
  }

  return {
    success: true,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      mobile: user.mobile,
      employeeId: user.employeeId,
      internCode: user.internCode || null,
      isTemporary: Boolean(user.isTemporary),
      mustChangePassword: Boolean(user.mustChangePassword),
      designation: user.designation,
      specialization: user.specialization,
      role: user.role,
      teamId: user.leadingTeam?.id || user.teamId,
      teamName: user.leadingTeam?.name || user.team?.name || '',
      isActive: user.isActive,
    },
  }
}

async function findUserById(prisma, userIdInput) {
  const id = requireString(userIdInput, 'userId')
  const user = await prisma.user.findUnique({
    where: { id },
    include: { team: true, leadingTeam: true, employeeProfile: true },
  })

  if (!user) {
    const error = new Error('User not found')
    error.statusCode = 404
    throw error
  }

  return {
    success: true,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      mobile: user.mobile,
      employeeId: user.employeeId,
      internCode: user.internCode || null,
      isTemporary: Boolean(user.isTemporary),
      mustChangePassword: Boolean(user.mustChangePassword),
      designation: user.designation,
      specialization: user.specialization,
      department: user.employeeProfile?.department || user.EmployeeProfile?.department || null,
      role: user.role,
      isLeadGen: isLeadGenUser(user),
      teamId: user.leadingTeam?.id || user.teamId,
      teamName: user.leadingTeam?.name || user.team?.name || '',
      isActive: user.isActive,
      avatarUrl: user.avatarUrl || null,
    },
  }
}

async function listTeamMembersForLeader(prisma, teamLeaderId) {
  const leaderId = requireString(teamLeaderId, 'teamLeaderId')
  await ensureUserArchiveSchema(prisma).catch(() => {})
  const team = await prisma.team.findFirst({
    where: { teamLeaderId: leaderId },
    include: {
      users: {
        // Include inactive/resigned members too so the team's full history is visible,
        // while hiding explicitly deleted/archived members.
        where: { deletedAt: null, role: { in: ['SALES_MEMBER', 'TECH', 'TECH_LEAD', 'HR', 'OPERATIONAL_HEAD'] } },
        include: {
          sales: true,
          enrollmentsSold: true,
          Lead: true,
          internAssignments: {
            where: { status: 'ACTIVE' },
            take: 1,
          },
        },
        orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      },
    },
  })

  if (!team) {
    return {
      success: true,
      teamId: null,
      teamName: null,
      teamMembers: [],
    }
  }

  return {
    success: true,
    teamId: team.id,
    teamName: team.name,
    teamMembers: (team.users || []).map(member => {
      const revenue = member.enrollmentsSold.reduce((sum, e) => sum + Number(e.paidAmount || 0), 0)
      const pendingAmount = member.enrollmentsSold.reduce((sum, e) => sum + Number(e.pendingAmount || 0), 0)
      const leadsTotal = (member.Lead || member.assignedLeads || []).length
      const leadsConverted = member.enrollmentsSold.length
      const conversionRate = leadsTotal > 0 ? Math.round((leadsConverted / leadsTotal) * 100) : 0

      const activeInternAssignment = member.isTemporary ? member.internAssignments?.[0] : null
      const displayName = activeInternAssignment
        ? `${activeInternAssignment.internName} (${member.internCode || 'Intern'})`
        : member.name

      return {
        id: member.id,
        name: displayName,
        rawName: member.name,
        isTemporary: Boolean(member.isTemporary),
        internCode: member.internCode || null,
        collegeName: activeInternAssignment?.collegeName || null,
        internEmail: activeInternAssignment?.internEmail || null,
        expiresAt: activeInternAssignment?.expiresAt || null,
        email: member.email,
        mobile: member.mobile,
        employeeId: member.employeeId,
        designation: member.designation,
        specialization: member.specialization,
        joiningDate: member.joiningDate,
        role: member.role,
        isActive: member.isActive,
        firebaseUid: member.firebaseUid || null,
        revenue,
        pendingAmount,
        salesCount: member.sales.length,
        studentsAdded: new Set(member.enrollmentsSold.map(e => e.studentId)).size,
        leadsTotal,
        leadsConverted,
        conversionRate,
      }
    }),
  }
}

async function updateTeamMember(prisma, teamLeaderId, memberId, input) {
  const leaderId = requireString(teamLeaderId, 'teamLeaderId')
  const userId = requireString(memberId, 'memberId')

  const team = await prisma.team.findFirst({ where: { teamLeaderId: leaderId } })
  if (!team) {
    const error = new Error('Team not found for team leader')
    error.statusCode = 404
    throw error
  }

  const member = await prisma.user.findUnique({ where: { id: userId } })
  if (!member || member.deletedAt || member.teamId !== team.id || ['ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER'].includes(member.role)) {
    const error = new Error('Team member not found in this team')
    error.statusCode = 404
    throw error
  }

  const nextIsActive = input.isActive !== undefined ? Boolean(input.isActive) : member.isActive
  const nextJoiningDate = input.joiningDate === ''
    ? null
    : input.joiningDate !== undefined
      ? new Date(input.joiningDate)
      : member.joiningDate

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(input.name ? { name: requireString(input.name, 'name') } : {}),
      ...(input.email ? { email: normalizeEmail(input.email) } : {}),
      ...(input.mobile || input.phone ? { mobile: normalizePhone(input.mobile || input.phone) } : {}),
      ...(input.employeeId !== undefined ? { employeeId: input.employeeId ? String(input.employeeId).trim() : null } : {}),
      ...(input.designation !== undefined ? { designation: input.designation ? String(input.designation).trim() : null } : {}),
      ...(input.specialization !== undefined ? { specialization: input.specialization ? String(input.specialization).trim() : null } : {}),
      ...(input.joiningDate !== undefined ? { joiningDate: nextJoiningDate } : {}),
      ...(input.isActive !== undefined ? { isActive: nextIsActive, ...(!nextIsActive ? { activeSessionId: null } : {}) } : {}),
    },
  })

  return {
    success: true,
    teamMember: {
      id: updated.id,
      name: updated.name,
      email: updated.email,
      mobile: updated.mobile,
      employeeId: updated.employeeId,
      designation: updated.designation,
      specialization: updated.specialization,
      joiningDate: updated.joiningDate,
      role: updated.role,
      teamId: updated.teamId,
      teamName: team.name,
      isActive: updated.isActive,
      updatedAt: updated.updatedAt,
    },
  }
}

// ─── Tech Team Member Management (TECH_LEAD only) ────────────────────────────

async function listTechTeamMembers(prisma, techLeaderId) {
  const leaderId = requireString(techLeaderId, 'techLeaderId')

  // Find team where this tech lead is the leader
  let team = await prisma.team.findFirst({ where: { teamLeaderId: leaderId } })

  // If team exists, get members from it
  if (team) {
    const members = await prisma.user.findMany({
      where: { teamId: team.id },
      orderBy: { name: 'asc' },
    })
    // Also include the leader themselves
    const leader = await prisma.user.findUnique({ where: { id: leaderId } })
    const allMembers = leader ? [leader, ...members.filter(m => m.id !== leaderId)] : members

    if (allMembers.length > 0) {
      return {
        success: true,
        teamId: team.id,
        teamName: team.name,
        teamMembers: allMembers.map(m => ({
          id: m.id,
          name: m.name,
          email: m.email,
          mobile: m.mobile,
          employeeId: m.employeeId,
          designation: m.designation,
          specialization: m.specialization,
          joiningDate: m.joiningDate,
          role: m.role,
          isActive: m.isActive,
        })),
      }
    }
  }

  // Fallback: find all tech users by role (covers cases where team isn't set up yet)
  const techMembers = await prisma.user.findMany({
    where: { role: { in: ['TECH', 'TECH_LEAD'] }, isActive: true },
    orderBy: [{ role: 'desc' }, { name: 'asc' }], // TECH_LEAD first
  })

  if (techMembers.length > 0) {
    return {
      success: true,
      teamId: team ? team.id : null,
      teamName: team ? team.name : 'Tech Team',
      teamMembers: techMembers.map(m => ({
        id: m.id,
        name: m.name,
        email: m.email,
        mobile: m.mobile,
        employeeId: m.employeeId,
        designation: m.designation,
        specialization: m.specialization,
        joiningDate: m.joiningDate,
        role: m.role,
        isActive: m.isActive,
      })),
    }
  }

  // No members in DB at all — return empty (user needs to run seed script or add members)
  return {
    success: true,
    teamId: null,
    teamName: 'Tech Team',
    teamMembers: [],
  }
}

async function createTechTeamMember(prisma, techLeaderId, input) {
  const leaderId = requireString(techLeaderId, 'techLeaderId')
  const name = requireString(input.name, 'name')
  const email = normalizeEmail(input.email)
  // Mobile is unique in DB — generate a unique placeholder if not provided
  let mobile = input.mobile || input.phone || ''
  if (mobile) {
    mobile = normalizePhone(mobile)
  } else {
    // Generate a unique placeholder based on timestamp
    mobile = `99${Date.now().toString().slice(-8)}`
  }

  // Find or create a team for the tech leader
  let team = await prisma.team.findFirst({ where: { teamLeaderId: leaderId } })
  if (!team) {
    // Create a tech team for this leader
    const crypto = require('crypto')
    team = await prisma.team.create({
      data: {
        id: crypto.randomUUID(),
        name: 'Tech Team',
        teamLeaderId: leaderId,
        updatedAt: new Date(),
      },
    })
  }

  let member
  try {
    member = await prisma.user.create({
      data: {
        name,
        email,
        mobile,
        employeeId: input.employeeId || null,
        designation: input.designation || input.role || 'Software Developer',
        specialization: input.specialization || input.skills || null,
        joiningDate: input.joiningDate ? new Date(input.joiningDate) : new Date(),
        role: 'TECH',
        teamId: team.id,
        isActive: input.isActive !== false,
      },
    })
  } catch (err) {
    if (err.code === 'P2002') {
      const field = err.meta?.target?.[0] || 'email/phone'
      const error = new Error(`A user with this ${field} already exists.`)
      error.statusCode = 409
      throw error
    }
    throw err
  }

  const result = {
    success: true,
    teamMember: {
      id: member.id,
      name: member.name,
      email: member.email,
      mobile: member.mobile,
      employeeId: member.employeeId,
      designation: member.designation,
      specialization: member.specialization,
      joiningDate: member.joiningDate,
      role: member.role,
      teamId: member.teamId,
      teamName: team.name,
      isActive: member.isActive,
      createdAt: member.createdAt,
    },
  }

  // Provision login credentials
  if (input.password) {
    const login = await provisionLogin({
      email: member.email,
      password: input.password,
      role: 'TECH',
      employeeId: member.employeeId,
      name: member.name,
      teamName: team.name,
    })
    return { ...result, login }
  }

  return result
}

async function updateTechTeamMember(prisma, techLeaderId, memberId, input) {
  const leaderId = requireString(techLeaderId, 'techLeaderId')
  const userId = requireString(memberId, 'memberId')

  const member = await prisma.user.findUnique({ where: { id: userId } })
  if (!member || !['TECH', 'TECH_LEAD'].includes(member.role)) {
    const error = new Error('Tech team member not found')
    error.statusCode = 404
    throw error
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(input.name ? { name: requireString(input.name, 'name') } : {}),
      ...(input.mobile ? { mobile: normalizePhone(input.mobile) } : {}),
      ...(input.designation !== undefined ? { designation: input.designation || null } : {}),
      ...(input.specialization !== undefined ? { specialization: input.specialization || null } : {}),
      ...(input.isActive !== undefined ? { isActive: Boolean(input.isActive) } : {}),
    },
  })

  return {
    success: true,
    teamMember: {
      id: updated.id,
      name: updated.name,
      email: updated.email,
      mobile: updated.mobile,
      employeeId: updated.employeeId,
      designation: updated.designation,
      specialization: updated.specialization,
      joiningDate: updated.joiningDate,
      role: updated.role,
      teamId: updated.teamId,
      isActive: updated.isActive,
      updatedAt: updated.updatedAt,
    },
  }
}

async function deleteTechTeamMember(prisma, techLeaderId, memberId) {
  const leaderId = requireString(techLeaderId, 'techLeaderId')
  const userId = requireString(memberId, 'memberId')

  const member = await prisma.user.findUnique({ where: { id: userId } })
  if (!member || member.role !== 'TECH') {
    const error = new Error('Tech team member not found')
    error.statusCode = 404
    throw error
  }

  // Soft delete (deactivate) instead of hard delete to preserve data.
  // Keep teamId so we retain which team they belonged to (history).
  await prisma.user.update({ where: { id: userId }, data: { isActive: false } })
  return { success: true, deletedId: userId, softDeleted: true }
}

module.exports = {
  createTeamLeader,
  createTeamMember,
  createTechTeamMember,
  updateTeamLeader,
  updateTeamMember,
  updateTechTeamMember,
  deleteTeamLeader,
  deleteTeamMember,
  deleteTechTeamMember,
  ensureUserArchiveSchema,
  findUserByEmail,
  findUserById,
  listEmployees,
  listTeamLeaders,
  listTeamMembersForLeader,
  listTechTeamMembers,
  provisionLogin,
  removeOrArchiveUser,
}
