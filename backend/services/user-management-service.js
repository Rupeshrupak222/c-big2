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
    orderBy: { createdAt: 'desc' },
  })

  return {
    success: true,
    teamLeaders: leaders.map(leader => ({
      id: leader.id,
      name: leader.name,
      email: leader.email,
      mobile: leader.mobile,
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

module.exports = {
  createTeamLeader,
  createTeamMember,
  deleteTeamLeader,
  deleteTeamMember,
  listTeamLeaders,
}
