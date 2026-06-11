function requireString(value, field) {
  if (typeof value !== 'string' || value.trim() === '') {
    const error = new Error(`${field} is required`)
    error.statusCode = 400
    throw error
  }
  return value.trim()
}

async function listTeamLeaders(prisma) {
  const leaders = await prisma.user.findMany({
    where: { role: 'TEAM_LEADER' },
    include: { leadingTeam: true, team: true },
    orderBy: { name: 'asc' },
  })

  return {
    success: true,
    teamLeaders: leaders.map(leader => ({
      id: leader.id,
      name: leader.name,
      email: leader.email,
      mobile: leader.mobile,
      employeeId: leader.employeeId,
      designation: leader.designation,
      specialization: leader.specialization,
      joiningDate: leader.joiningDate,
      isActive: leader.isActive,
      teamId: leader.leadingTeam?.id || leader.teamId,
      teamName: leader.leadingTeam?.name || leader.team?.name || '',
      createdAt: leader.createdAt,
      updatedAt: leader.updatedAt,
    })),
  }
}

async function createTeamLeader(prisma, input) {
  const name = requireString(input.name, 'name')
  const email = requireString(input.email, 'email')
  const mobile = requireString(input.mobile || input.phone, 'mobile')
  const teamName = requireString(input.teamName, 'teamName')

  return prisma.$transaction(async (tx) => {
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
        name: teamName,
        teamLeaderId: leader.id,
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
  const email = requireString(input.email, 'email')
  const mobile = requireString(input.mobile || input.phone, 'mobile')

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

  return {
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
    where: { role: { in: ['TEAM_LEADER', 'SALES_MEMBER'] } },
    include: {
      team: {
        include: {
          teamLeader: true,
        },
      },
      leadingTeam: true,
      sales: true,
      enrollmentsSold: true,
    },
    orderBy: [{ role: 'asc' }, { name: 'asc' }],
  })

  return {
    success: true,
    employees: users.map(user => {
      const team = user.leadingTeam || user.team
      const teamLeader = user.role === 'TEAM_LEADER' ? user : user.team?.teamLeader
      const revenue = user.sales.reduce((sum, sale) => sum + Number(sale.amount), 0)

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
        teamId: team?.id || user.teamId,
        teamName: team?.name || '',
        teamLeaderId: teamLeader?.id || '',
        teamLeaderName: teamLeader?.name || '',
        isActive: user.isActive,
        revenue,
        salesCount: user.sales.length,
        studentsAdded: user.enrollmentsSold.length,
        conversionRate: user.enrollmentsSold.length > 0 ? 100 : 0,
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
      role: user.role,
      teamId: user.leadingTeam?.id || user.teamId,
      teamName: user.leadingTeam?.name || user.team?.name || '',
      isActive: user.isActive,
    },
  }
}

async function listTeamMembersForLeader(prisma, teamLeaderId) {
  const leaderId = requireString(teamLeaderId, 'teamLeaderId')
  const team = await prisma.team.findFirst({
    where: { teamLeaderId: leaderId },
    include: {
      users: {
        where: { role: 'SALES_MEMBER' },
        include: {
          sales: true,
          enrollmentsSold: true,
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
        salesCount: member.sales.length,
        studentsAdded: member.enrollmentsSold.length,
        conversionRate: member.enrollmentsSold.length > 0 ? 100 : 0,
      }
    }),
  }
}

module.exports = {
  createTeamLeader,
  createTeamMember,
  deleteTeamLeader,
  deleteTeamMember,
  findUserByEmail,
  listEmployees,
  listTeamLeaders,
  listTeamMembersForLeader,
}
