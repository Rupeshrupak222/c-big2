const crypto = require('crypto')
const fs = require('fs')
const path = require('path')

const credentialsPath = path.resolve(__dirname, '..', 'data', 'employee-login-credentials.credentials.local.csv')

function requireString(value, field) {
  if (typeof value !== 'string' || value.trim() === '') {
    const error = new Error(`${field} is required`)
    error.statusCode = 400
    throw error
  }
  return value.trim()
}

function normalizeEmail(value) {
  return requireString(value, 'email').toLowerCase()
}

function normalizePhone(value) {
  return requireString(value, 'mobile').replace(/\D/g, '')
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
  const existingCredentials = readExistingCredentials()
  const finalPassword = makePassword(password, existingCredentials.get(email))
  if (existingCredentials.has(email)) return { password: finalPassword, saved: false }

  fs.mkdirSync(path.dirname(credentialsPath), { recursive: true })
  const line = [email, finalPassword, role, employeeId || '', name, teamName || ''].map(csvCell).join(',')
  if (!fs.existsSync(credentialsPath) || fs.readFileSync(credentialsPath, 'utf8').trim() === '') {
    fs.writeFileSync(credentialsPath, '"email","password","role","employeeId","name","teamName"\n')
  }
  const current = fs.readFileSync(credentialsPath, 'utf8')
  fs.appendFileSync(credentialsPath, `${current.endsWith('\n') ? '' : '\n'}${line}\n`)
  return { password: finalPassword, saved: true }
}

async function createSupabaseAuthUser({ email, password, name, role }) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceRoleKey) return { skipped: true }

  const headers = {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    'Content-Type': 'application/json',
  }
  const body = {
    email,
    password,
    email_confirm: true,
    user_metadata: { name },
    app_metadata: { role },
  }
  const response = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  })

  if (response.ok) return { created: true }
  const payload = await response.json().catch(() => ({}))
  const message = payload.msg || payload.message || ''
  if (response.status === 422 || message.toLowerCase().includes('already')) {
    const listResponse = await fetch(`${supabaseUrl}/auth/v1/admin/users?page=1&per_page=1000`, { headers })
    if (!listResponse.ok) return { error: `Could not load existing Auth user: HTTP ${listResponse.status}` }
    const listPayload = await listResponse.json()
    const users = Array.isArray(listPayload) ? listPayload : listPayload.users || []
    const existing = users.find(user => normalizeEmail(user.email) === normalizeEmail(email))
    if (!existing) return { error: 'Existing Auth user could not be resolved' }

    const updateResponse = await fetch(`${supabaseUrl}/auth/v1/admin/users/${existing.id}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        ...body,
        user_metadata: { ...(existing.user_metadata || {}), name },
        app_metadata: { ...(existing.app_metadata || {}), role },
      }),
    })
    if (updateResponse.ok) return { updated: true }
    const updatePayload = await updateResponse.json().catch(() => ({}))
    return { error: updatePayload.msg || updatePayload.message || `HTTP ${updateResponse.status}` }
  }
  return { error: message || `HTTP ${response.status}` }
}

async function provisionLogin({ email, password, role, employeeId, name, teamName }) {
  const credential = saveLoginCredential({ email, password, role, employeeId, name, teamName })

  // Map DB role enum → Supabase app_metadata role string
  const roleMap = {
    TEAM_LEADER: 'teamlead',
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
  const teams = await prisma.team.findMany({
    include: {
      teamLeader: true,
      _count: { select: { users: true } },
    },
    orderBy: { name: 'asc' },
  })

  return {
    success: true,
    teamLeaders: teams.map(team => {
      const leader = team.teamLeader
      return {
      id: leader.id,
      name: leader.name,
      email: leader.email,
      mobile: leader.mobile,
      employeeId: leader.employeeId,
      designation: leader.designation,
      specialization: leader.specialization,
      joiningDate: leader.joiningDate,
      isActive: leader.isActive,
      teamId: team.id,
      teamName: team.name,
      memberCount: team._count?.users ?? 0,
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

  return prisma.$transaction(async (tx) => {
    const leader = await tx.user.findUnique({
      where: { id },
      include: { leadingTeam: true },
    })

    if (!leader || leader.role !== 'TEAM_LEADER') {
      const error = new Error('Team leader not found')
      error.statusCode = 404
      throw error
    }

    if (leader.leadingTeam) {
      await tx.user.updateMany({
        where: { teamId: leader.leadingTeam.id },
        data: { teamId: null },
      })
      await tx.lead.updateMany({
        where: { teamId: leader.leadingTeam.id },
        data: { teamId: null },
      })
      await tx.enrollment.updateMany({
        where: { teamId: leader.leadingTeam.id },
        data: { teamId: null },
      })
      await tx.payment.updateMany({
        where: { teamId: leader.leadingTeam.id },
        data: { teamId: null },
      })
      await tx.sale.updateMany({
        where: { teamId: leader.leadingTeam.id },
        data: { teamId: null },
      })
      await tx.team.delete({ where: { id: leader.leadingTeam.id } })
    }

    await tx.user.delete({ where: { id } })
    return { success: true, deletedId: id }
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

  const team = await prisma.team.findFirst({ where: { teamLeaderId: leaderId } })
  if (!team) {
    const error = new Error('Team not found for team leader')
    error.statusCode = 404
    throw error
  }

  const member = await prisma.user.findUnique({ where: { id: userId } })
  if (!member || member.role !== 'SALES_MEMBER' || member.teamId !== team.id) {
    const error = new Error('Team member not found in this team')
    error.statusCode = 404
    throw error
  }

  const hasHistory = await prisma.enrollment.count({ where: { salespersonId: userId } })
  if (hasHistory > 0) {
    await prisma.user.update({ where: { id: userId }, data: { isActive: false, teamId: null } })
    return { success: true, deletedId: userId, softDeleted: true }
  }

  await prisma.user.delete({ where: { id: userId } })
  return { success: true, deletedId: userId, softDeleted: false }
}

async function listEmployees(prisma) {
  const users = await prisma.user.findMany({
    where: { role: { in: ['TEAM_LEADER', 'SALES_MEMBER', 'TECH', 'TECH_LEAD', 'HR', 'OPERATIONAL_HEAD'] } },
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
      const revenue = user.sales.reduce((sum, sale) => sum + Number(sale.amount), 0)
      const leadsTotal = user.Lead.length
      const leadsConverted = user.Lead.filter(lead => lead.status === 'CONVERTED').length
      const leadsInterested = user.Lead.filter(lead => lead.status === 'INTERESTED').length
      const leadsConnected = user.Lead.filter(lead => ['CONNECTED', 'INTERESTED', 'DEMO_SCHEDULED', 'CONVERTED'].includes(lead.status)).length
      const leadsPending = user.Lead.filter(lead => lead.status === 'NEW').length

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
      designation: user.designation,
      specialization: user.specialization,
      role: user.role,
      teamId: user.leadingTeam?.id || user.teamId,
      teamName: user.leadingTeam?.name || user.team?.name || '',
      isActive: user.isActive,
      avatarUrl: user.avatarUrl || null,
    },
  }
}

async function listTeamMembersForLeader(prisma, teamLeaderId) {
  const leaderId = requireString(teamLeaderId, 'teamLeaderId')
  const team = await prisma.team.findFirst({
    where: { teamLeaderId: leaderId },
    include: {
      users: {
        where: { role: { in: ['SALES_MEMBER', 'TECH', 'TECH_LEAD', 'HR', 'OPERATIONAL_HEAD'] } },
        include: {
          sales: true,
          enrollmentsSold: true,
          Lead: true,
        },
        orderBy: { name: 'asc' },
      },
    },
  })

  if (!team) {
    const error = new Error('Team not found for team leader')
    error.statusCode = 404
    throw error
  }

  return {
    success: true,
    teamId: team.id,
    teamName: team.name,
    teamMembers: team.users.map(member => {
      const revenue = member.sales.reduce((sum, sale) => sum + Number(sale.amount), 0)
      const pendingAmount = member.enrollmentsSold.reduce((sum, e) => sum + Number(e.pendingAmount), 0)
      const leadsTotal = member.Lead.length
      const leadsConverted = member.enrollmentsSold.length
      const conversionRate = leadsTotal > 0 ? Math.round((leadsConverted / leadsTotal) * 100) : 0

      return {
        id: member.id,
        name: member.name,
        email: member.email,
        mobile: member.mobile,
        employeeId: member.employeeId,
        designation: member.designation,
        specialization: member.specialization,
        joiningDate: member.joiningDate,
        role: member.role,
        isActive: member.isActive,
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
  if (!member || member.role !== 'SALES_MEMBER' || member.teamId !== team.id) {
    const error = new Error('Team member not found in this team')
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
      teamName: team.name,
      isActive: updated.isActive,
      updatedAt: updated.updatedAt,
    },
  }
}

module.exports = {
  createTeamLeader,
  createTeamMember,
  updateTeamMember,
  deleteTeamLeader,
  deleteTeamMember,
  findUserByEmail,
  findUserById,
  listEmployees,
  listTeamLeaders,
  listTeamMembersForLeader,
  provisionLogin,
}
