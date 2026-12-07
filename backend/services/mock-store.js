/**
 * Adyapan CRM — Offline Development Mock Store
 *
 * Provides in-memory data for users, leads, teams, and dashboard analytics
 * when no PostgreSQL database is running. This allows instant UI/API testing
 * with zero external configuration or credentials.
 */

const crypto = require('crypto')

const MOCK_USERS = [
  {
    id: 'mock-admin-01',
    name: 'Admin User',
    email: 'admin@adyapan.com',
    role: 'ADMIN',
    isActive: true,
    mobile: '9876543210',
    employeeId: 'ADM001',
    designation: 'System Administrator',
    teamName: 'Executive',
    teamId: null,
    avatarUrl: null,
  },
  {
    id: 'mock-lead-01',
    name: 'Team Leader',
    email: 'lead@adyapan.com',
    role: 'TEAM_LEADER',
    isActive: true,
    mobile: '9876543211',
    employeeId: 'TL001',
    designation: 'Sales Team Leader',
    teamName: 'Sales Alpha',
    teamId: 'mock-team-01',
    avatarUrl: null,
  },
  {
    id: 'mock-hr-01',
    name: 'HR Manager',
    email: 'hr@adyapan.com',
    role: 'HR',
    isActive: true,
    mobile: '9876543212',
    employeeId: 'HR001',
    designation: 'Human Resources Head',
    teamName: 'HR',
    teamId: null,
    avatarUrl: null,
  },
  {
    id: 'mock-emp-01',
    name: 'Demo Employee',
    email: 'demoemployee@gmail.com',
    role: 'SALES_MEMBER',
    isActive: true,
    mobile: '9876543213',
    employeeId: 'EMP001',
    designation: 'Senior Sales Executive',
    teamName: 'Sales Alpha',
    teamId: 'mock-team-01',
    avatarUrl: null,
  },
  {
    id: 'mock-mgr-01',
    name: 'Demo Manager',
    email: 'demomanager@gmail.com',
    role: 'MANAGER',
    isActive: true,
    mobile: '9876543214',
    employeeId: 'MGR001',
    designation: 'Branch Manager',
    teamName: 'Management',
    teamId: null,
    avatarUrl: null,
  },
  {
    id: 'mock-op-01',
    name: 'Demo Operations Head',
    email: 'demooperation@gmail.com',
    role: 'OPERATIONAL_HEAD',
    isActive: true,
    mobile: '9876543215',
    employeeId: 'OPS001',
    designation: 'Head of Operations',
    teamName: 'Operations',
    teamId: null,
    avatarUrl: null,
  },
  {
    id: 'mock-lg-tl-01',
    name: 'Demo Lead Gen TL',
    email: 'leadgen.tl@adyapan.com',
    role: 'LEAD_GEN_TEAM_LEADER',
    isActive: true,
    mobile: '9876543216',
    employeeId: 'LG_TL01',
    designation: 'Lead Gen Team Leader',
    department: 'Lead Generation',
    teamName: 'Lead Generation',
    teamId: 'mock-team-lg-01',
    avatarUrl: null,
  },
  {
    id: 'mock-lg-01',
    name: 'Demo Lead Gen Exec',
    email: 'leadgen.emp@adyapan.com',
    role: 'SALES_MEMBER',
    isActive: true,
    mobile: '9876543217',
    employeeId: 'LG_EMP01',
    designation: 'Lead Gen Specialist',
    department: 'Lead Generation',
    teamName: 'Lead Generation',
    teamId: 'mock-team-lg-01',
    avatarUrl: null,
  },
]

const MOCK_TEAMS = [
  {
    id: 'mock-team-01',
    name: 'Sales Alpha',
    teamLeaderId: 'mock-lead-01',
    teamLeader: {
      id: 'mock-lead-01',
      name: 'Team Leader',
      email: 'lead@adyapan.com',
      mobile: '9876543211',
    },
  },
  {
    id: 'mock-team-02',
    name: 'Sales Beta',
    teamLeaderId: 'mock-lead-02',
    teamLeader: {
      id: 'mock-lead-02',
      name: 'Rohan (TL Beta)',
      email: 'rohan.tl@adyapan.com',
      mobile: '9876543299',
    },
  },
]

const MOCK_COURSES = [
  {
    id: 'course-01',
    name: 'Full Stack Web Development',
    category: 'Software Engineering',
    price: 50000,
    durationDays: 180,
    instructorName: 'Vikram Singh',
    isActive: true,
  },
  {
    id: 'course-02',
    name: 'Data Science & Machine Learning',
    category: 'Data Science',
    price: 75000,
    durationDays: 240,
    instructorName: 'Dr. Anita Rao',
    isActive: true,
  },
  {
    id: 'course-03',
    name: 'Cloud Computing & DevOps',
    category: 'Cloud Engineering',
    price: 60000,
    durationDays: 150,
    instructorName: 'Karan Mehra',
    isActive: true,
  },
]

let MOCK_LEADS = [
  {
    id: 'lead-mock-01',
    name: 'Aarav Patel',
    email: 'aarav.patel@example.com',
    mobile: '9876543210',
    source: 'google_form',
    status: 'NEW',
    collegeName: 'VNIT Nagpur',
    branchDepartment: 'CSE',
    yearOfStudy: '3rd Year',
    referralCode: 'LG_EMP01',
    courseInterestedId: 'course-01',
    courseInterested: { id: 'course-01', name: 'Full Stack Web Development' },
    assignedToId: null,
    assignedTo: null,
    teamId: null,
    team: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'lead-mock-02',
    name: 'Pooja Nair',
    email: 'pooja.nair@example.com',
    mobile: '9876543211',
    source: 'google_form',
    status: 'NEW',
    collegeName: 'MIT Pune',
    branchDepartment: 'IT',
    yearOfStudy: 'Final Year',
    referralCode: 'ADP0988',
    courseInterestedId: 'course-02',
    courseInterested: { id: 'course-02', name: 'Data Science & Machine Learning' },
    assignedToId: null,
    assignedTo: null,
    teamId: null,
    team: null,
    createdAt: new Date(Date.now() - 3600000).toISOString(),
    updatedAt: new Date(Date.now() - 3600000).toISOString(),
  },
  {
    id: 'lead-mock-03',
    name: 'Rahul Sharma',
    email: 'rahul.sharma@example.com',
    mobile: '9876543212',
    source: 'google_form',
    status: 'NEW',
    collegeName: 'COEP Pune',
    branchDepartment: 'ECE',
    yearOfStudy: '3rd Year',
    referralCode: 'LG_TL01',
    courseInterestedId: 'course-01',
    courseInterested: { id: 'course-01', name: 'Full Stack Web Development' },
    assignedToId: 'mock-lead-01',
    assignedTo: { id: 'mock-lead-01', name: 'Team Leader' },
    teamId: 'mock-team-01',
    team: { id: 'mock-team-01', name: 'Sales Alpha', teamLeader: { id: 'mock-lead-01', name: 'Team Leader' } },
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    updatedAt: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: 'lead-mock-04',
    name: 'Neha Gupta',
    email: 'neha.gupta@example.com',
    mobile: '9876543213',
    source: 'google_form',
    status: 'CONVERTED',
    collegeName: 'NIT Surat',
    branchDepartment: 'CSE',
    yearOfStudy: '4th Year',
    referralCode: 'LG_EMP01',
    courseInterestedId: 'course-03',
    courseInterested: { id: 'course-03', name: 'Cloud Computing & DevOps' },
    assignedToId: 'mock-emp-01',
    assignedTo: { id: 'mock-emp-01', name: 'Demo Employee' },
    teamId: 'mock-team-01',
    team: { id: 'mock-team-01', name: 'Sales Alpha', teamLeader: { id: 'mock-lead-01', name: 'Team Leader' } },
    createdAt: new Date(Date.now() - 172800000).toISOString(),
    updatedAt: new Date(Date.now() - 172800000).toISOString(),
  },
]

function findMockUserByEmail(email) {
  const norm = String(email || '').trim().toLowerCase()
  return MOCK_USERS.find((u) => u.email.toLowerCase() === norm) || null
}

function findMockUserById(id) {
  return MOCK_USERS.find((u) => u.id === id) || null
}

function getMockLeadGenDirectory() {
  const { isLeadGenUser, mapUserToLeadGenEntry } = require('./lead-gen-directory')
  const tl = MOCK_USERS.find(u => u.role === 'LEAD_GEN_TEAM_LEADER')
  return MOCK_USERS.filter(isLeadGenUser).map(u => {
    const entry = mapUserToLeadGenEntry(u)
    if (!entry.isTeamLeader && tl) {
      entry.teamLeader = tl.name
      entry.teamLeaderCode = tl.employeeId
    }
    return entry
  })
}

function isValidMockPassword(email, password) {
  if (process.env.NODE_ENV === 'production') return false
  const user = findMockUserByEmail(email)
  if (!user) return false
  const validPasswords = ['admin@12345', 'admin123', 'admin@123', 'lead@12345', 'lead123', 'password', '123456', 'admin']
  return validPasswords.includes(String(password || '').trim().toLowerCase())
}

function isDbConnectionError(err) {
  if (!err) return false
  const code = String(err.code || '').toUpperCase()
  if (['P1000', 'P1001', 'P1002', 'P1010', 'ECONNREFUSED', 'ETIMEDOUT'].includes(code)) return true
  const msg = String(err.message || '').toLowerCase()
  return (
    msg.includes("can't reach database server") ||
    msg.includes('denied access') ||
    msg.includes('authentication failed') ||
    msg.includes('permission denied') ||
    msg.includes('etimedout') ||
    msg.includes('econnrefused') ||
    msg.includes('connect')
  )
}

function getMockLeads() {
  const { resolveLeadGen } = require('./lead-gen-directory')
  const { enrichLeadWithSla } = require('./lead-governance-service')
  const entries = getMockLeadGenDirectory()
  return MOCK_LEADS.map(l => {
    const attrCode = l.counselorCode || (l.source === 'crm_lead_form' ? null : l.referralCode)
    return enrichLeadWithSla({
      ...l,
      leadGen: attrCode ? resolveLeadGen(attrCode, entries) : null,
    })
  })
}

function addMockLead(data) {
  const newLead = {
    id: 'lead-mock-' + Date.now(),
    name: data.name || 'Unknown',
    email: data.email || null,
    personalEmail: data.personalEmail || null,
    mobile: data.mobile || data.phone || '',
    whatsappNumber: data.whatsappNumber || null,
    source: data.source || 'google_form',
    status: data.status || 'NEW',
    collegeName: data.collegeName || null,
    branchDepartment: data.branchDepartment || null,
    yearOfStudy: data.yearOfStudy || null,
    interestedDomains: data.interestedDomains || null,
    preferredLanguages: data.preferredLanguages || null,
    crName: data.crName || null,
    crNumber: data.crNumber || null,
    referFriends: data.referFriends || null,
    referralCode: data.referralCode || null,
    counselorCode: data.counselorCode || null,
    callResponse: data.callResponse || null,
    lastCallAt: data.lastCallAt || null,
    callAttempts: Number(data.callAttempts || 0),
    lastCallNote: data.lastCallNote || null,
    courseInterestedId: data.courseInterestedId || 'course-01',
    courseInterested: MOCK_COURSES.find((c) => c.id === data.courseInterestedId) || { id: 'course-01', name: 'Full Stack Web Development' },
    assignedToId: data.assignedToId || null,
    assignedTo: data.assignedToId ? findMockUserById(data.assignedToId) : null,
    teamId: data.teamId || null,
    team: data.teamId ? MOCK_TEAMS.find((t) => t.id === data.teamId) : null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
  MOCK_LEADS.unshift(newLead)
  const { resolveLeadGen } = require('./lead-gen-directory')
  const entries = getMockLeadGenDirectory()
  const attrCode = newLead.counselorCode || (newLead.source === 'crm_lead_form' ? null : newLead.referralCode)
  return {
    ...newLead,
    leadGen: attrCode ? resolveLeadGen(attrCode, entries) : null,
  }
}

function assignMockLeads(leadIds, teamLeaderId) {
  const team = MOCK_TEAMS.find((t) => t.teamLeaderId === teamLeaderId)
  if (!team) return { count: 0, teamLeaderName: null, teamName: null }
  const tl = team.teamLeader || findMockUserById(teamLeaderId)
  let count = 0
  MOCK_LEADS = MOCK_LEADS.map((lead) => {
    if (leadIds.includes(lead.id)) {
      count++
      return {
        ...lead,
        assignedToId: teamLeaderId,
        assignedTo: tl ? { id: tl.id, name: tl.name, email: tl.email } : null,
        teamId: team.id,
        team: { id: team.id, name: team.name, teamLeader: team.teamLeader },
        updatedAt: new Date().toISOString(),
      }
    }
    return lead
  })
  return { count, teamLeaderName: tl?.name, teamName: team.name }
}

function assignMockLeadsToMember(actor, leadIds, memberId) {
  const team = MOCK_TEAMS.find((t) => t.teamLeaderId === actor?.id) || MOCK_TEAMS[0]
  const member = MOCK_USERS.find((u) => u.id === memberId && u.role === 'SALES_MEMBER')
  if (!member) return { statusCode: 403, success: false, message: 'Member not found in your team' }
  let count = 0
  MOCK_LEADS = MOCK_LEADS.map((lead) => {
    const inScope = lead.assignedToId === actor?.id || (team && lead.teamId === team.id)
    if (leadIds.includes(lead.id) && inScope) {
      count++
      return {
        ...lead,
        assignedToId: member.id,
        assignedTo: { id: member.id, name: member.name, email: member.email },
        teamId: lead.teamId || team?.id || null,
        team: lead.team || team || null,
        updatedAt: new Date().toISOString(),
      }
    }
    return lead
  })
  return { statusCode: 200, success: true, updatedCount: count }
}

function updateMockLead(id, data = {}) {
  let updated = null
  MOCK_LEADS = MOCK_LEADS.map((lead) => {
    if (lead.id !== id) return lead
    updated = {
      ...lead,
      ...(data.name ? { name: data.name } : {}),
      ...(data.mobile ? { mobile: data.mobile } : {}),
      ...(data.email !== undefined ? { email: data.email || null } : {}),
      ...(data.status ? { status: data.status } : {}),
      ...(data.source ? { source: data.source } : {}),
      updatedAt: new Date().toISOString(),
    }
    return updated
  })
  return updated
}

function getMockLeadGenDashboard(actor, options = {}) {
  const { resolveLeadGen } = require('./lead-gen-directory')
  const { getLeadGenConfig } = require('./lead-gen-service')
  const config = getLeadGenConfig()
  const allEntries = getMockLeadGenDirectory()
  const members = allEntries.filter(m => !m.isTeamLeader)
  const enriched = getMockLeads().filter(l => l.counselorCode || l.referralCode || l.source === 'google_form' || l.source === 'crm_lead_form')
  const now = new Date()
  const codeStats = {}
  for (const e of allEntries) codeStats[e.code] = { today: 0, month: 0, total: 0 }

  let todayLeads = 0
  let monthLeads = 0
  for (const lead of enriched) {
    const dt = new Date(lead.createdAt)
    const isToday = dt.toDateString() === now.toDateString()
    const isMonth = dt.getMonth() === now.getMonth() && dt.getFullYear() === now.getFullYear()
    todayLeads += isToday ? 1 : 0
    monthLeads += isMonth ? 1 : 0
    if (lead.leadGen && codeStats[lead.leadGen.code]) {
      codeStats[lead.leadGen.code].total += 1
      if (isToday) codeStats[lead.leadGen.code].today += 1
      if (isMonth) codeStats[lead.leadGen.code].month += 1
    }
  }

  const empParam = String(options.employee || '').trim()
  const matched =
    (empParam && empParam.toLowerCase() !== 'all' ? resolveLeadGen(empParam, allEntries) : null) ||
    resolveLeadGen(actor?.employeeId, allEntries) ||
    resolveLeadGen(actor?.email, allEntries) ||
    resolveLeadGen(actor?.name, allEntries)
  const isIndividualEmployee = Boolean(matched && !matched.isTeamLeader)
  const currentMember = isIndividualEmployee ? matched : null
  const myStats = currentMember ? codeStats[currentMember.code] : null
  const tlEntry = (matched && matched.isTeamLeader) ? matched : allEntries.find(e => e.isTeamLeader) || null
  const teamDailyTarget = members.length * config.dailyTarget

  return {
    success: true,
    _mock: true,
    config,
    teamLeader: tlEntry ? {
      name: tlEntry.name,
      employeeId: tlEntry.code,
      email: tlEntry.email,
      teamName: tlEntry.teamName || 'Lead Generation',
      stats: {
        todayCount: codeStats[tlEntry.code]?.today || 0,
        monthCount: codeStats[tlEntry.code]?.month || 0,
        totalCount: codeStats[tlEntry.code]?.total || 0,
      },
    } : null,
    summary: {
      totalLeads: enriched.length,
      todayLeads,
      monthLeads,
      teamDailyTarget,
      overallTargetPercent: teamDailyTarget > 0 ? Math.min(100, Math.round((todayLeads / teamDailyTarget) * 100)) : 0,
      activeMembersCount: Object.values(codeStats).filter(s => s.today > 0).length,
      totalMembersCount: members.length,
    },
    members: members.map(m => {
      const st = codeStats[m.code] || { today: 0, month: 0, total: 0 }
      const targetPct = config.dailyTarget > 0 ? Math.min(100, Math.round((st.today / config.dailyTarget) * 100)) : 0
      return {
        name: m.name,
        employeeId: m.code,
        email: m.email,
        teamLeader: m.teamLeader,
        todayCount: st.today,
        monthCount: st.month,
        totalCount: st.total,
        dailyTarget: config.dailyTarget,
        targetPercent: targetPct,
        performanceStatus: (config.dailyTarget > 0 && st.today >= config.dailyTarget) ? 'EXCEEDED' : (config.onTrackThreshold > 0 && st.today >= config.onTrackThreshold) ? 'ON_TRACK' : st.today > 0 ? 'IN_PROGRESS' : 'PENDING',
      }
    }),
    recentLeads: enriched.slice(0, 30),
    isIndividualEmployee,
    currentEmployee: currentMember ? {
      name: currentMember.name,
      employeeId: currentMember.code,
      email: currentMember.email,
      teamLeader: currentMember.teamLeader,
      teamLeaderCode: currentMember.teamLeaderCode,
      stats: {
        todayCount: myStats?.today || 0,
        monthCount: myStats?.month || 0,
        totalCount: myStats?.total || 0,
        dailyTarget: config.dailyTarget,
        monthlyTarget: config.monthlyTarget,
        remainingToday: config.dailyTarget > 0 ? Math.max(0, config.dailyTarget - (myStats?.today || 0)) : 0,
        targetPercent: config.dailyTarget > 0 ? Math.min(100, Math.round(((myStats?.today || 0) / config.dailyTarget) * 100)) : 0,
      },
    } : null,
    myRecentLeads: currentMember ? enriched.filter(l => l.leadGen?.code === currentMember.code) : [],
  }
}

function getMockLeadGenLeads(options = {}) {
  const { employeeCode, employee, search } = options
  const target = String(employeeCode || employee || '').trim()
  let leads = getMockLeads().filter(l => l.counselorCode || l.referralCode || l.source === 'google_form' || l.source === 'crm_lead_form')
  if (target === '__direct__') {
    leads = leads.filter(l => !l.counselorCode && !l.leadGen && (l.source === 'crm_lead_form' || !l.referralCode))
  } else if (target && target !== 'all') {
    leads = leads.filter(l => (l.leadGen?.code || l.counselorCode || l.referralCode || '').toUpperCase().includes(target.toUpperCase()))
  }
  if (search) {
    const q = String(search).toLowerCase()
    leads = leads.filter(l => (l.name || '').toLowerCase().includes(q) || (l.mobile || '').includes(q) || (l.collegeName || '').toLowerCase().includes(q))
  }
  return {
    success: true,
    _mock: true,
    count: leads.length,
    leads,
    leadGenList: getMockLeadGenDirectory().filter(m => !m.isTeamLeader),
  }
}

function getMockManagerTeamLeaders() {
  return {
    success: true,
    _mock: true,
    teamLeaders: MOCK_TEAMS.map(t => ({
      id: t.teamLeader.id,
      name: t.teamLeader.name,
      email: t.teamLeader.email,
      mobile: t.teamLeader.mobile,
      teamId: t.id,
      teamName: t.name,
      memberCount: MOCK_USERS.filter(u => u.teamId === t.id && u.role === 'SALES_MEMBER').length,
      revenue: 50000,
      sales: 1,
      members: MOCK_USERS.filter(u => u.teamId === t.id && u.role === 'SALES_MEMBER'),
    })),
  }
}

function getMockManagerLeads(options = {}) {
  const { status, search, referralCode } = options
  let leads = getMockLeads()
  if (status === 'UNASSIGNED') leads = leads.filter(l => !l.teamId && !l.assignedToId)
  else if (status === 'ASSIGNED') leads = leads.filter(l => Boolean(l.teamId || l.assignedToId))
  else if (status && status !== 'all') leads = leads.filter(l => l.status === status)
  if (referralCode && referralCode !== 'all') {
    leads = leads.filter(l => (l.counselorCode || l.referralCode || l.leadGen?.code || '').toUpperCase().includes(referralCode.toUpperCase()))
  }
  if (search) {
    const q = String(search).toLowerCase()
    leads = leads.filter(l => (l.name || '').toLowerCase().includes(q) || (l.mobile || '').includes(q) || (l.collegeName || '').toLowerCase().includes(q) || (l.counselorCode || '').toLowerCase().includes(q))
  }
  return { success: true, _mock: true, count: leads.length, leads, leadGenList: getMockLeadGenDirectory() }
}

function getMockDashboardData() {
  const leads = getMockLeads()
  const totalLeads = leads.length
  const newLeads = leads.filter((l) => l.status === 'NEW').length
  const convertedLeads = leads.filter((l) => l.status === 'CONVERTED').length
  const unassignedLeads = leads.filter((l) => !l.assignedToId && !l.teamId).length
  const googleFormsLeads = leads.filter((l) => l.source === 'google_form' || l.source === 'crm_lead_form').length

  return {
    _mock: true,
    summary: {
      totalRevenue: 185000,
      paidAmount: 185000,
      pendingAmount: 10000,
      overdueAmount: 0,
      overdueCount: 0,
      totalStudents: 24,
      totalEnrollments: 12,
      totalSales: 12,
      totalTeamLeaders: MOCK_TEAMS.length,
      totalEmployees: MOCK_USERS.filter(u => u.role === 'SALES_MEMBER' || u.role === 'TEAM_LEADER').length,
      totalLeads,
      connectedLeads: leads.filter(l => l.status === 'CONNECTED').length,
      convertedLeads,
      unassignedLeads,
      googleFormsLeads,
    },
    teamWiseRevenue: MOCK_TEAMS.map(t => ({
      teamId: t.id,
      teamName: t.name,
      teamLeader: t.teamLeader.name,
      revenue: 50000,
      pendingAmount: 10000,
      totalSales: 1,
      totalEnrollments: 1,
    })),
    teamWisePendingAmount: MOCK_TEAMS.map(t => ({ teamId: t.id, teamName: t.name, pendingAmount: 10000 })),
    courseWiseSales: MOCK_COURSES.map(c => ({ courseId: c.id, courseName: c.name, category: c.category, revenue: c.price, totalSales: 1 })),
    recentTransactions: [],
    recentIncomingLeads: leads.slice(0, 8),
    topPerformingTeam: null,
    topPerformingSalesMembers: [],
    metrics: {
      totalLeads,
      newLeads,
      convertedLeads,
      unassignedLeads,
      totalRevenue: 185000,
      activeStudents: 24,
      totalCourses: MOCK_COURSES.length,
    },
    recentLeads: leads.slice(0, 10),
    teams: MOCK_TEAMS,
    courses: MOCK_COURSES,
  }
}

let MOCK_PAYMENTS = [
  {
    id: 'pay-mock-01',
    enrollmentId: 'enr-mock-01',
    studentId: 'stu-mock-01',
    studentCode: 'STU1001',
    studentName: 'Neha Gupta',
    studentEmail: 'neha.gupta@example.com',
    studentMobile: '9876543213',
    courseId: 'course-03',
    courseName: 'Cloud Computing & DevOps',
    courseCategory: 'Cloud Engineering',
    salespersonId: 'mock-emp-01',
    salespersonName: 'Demo Employee',
    teamId: 'mock-team-01',
    teamName: 'Sales Alpha',
    amountPaid: 50000,
    dueAmount: 10000,
    totalCourseFee: 60000,
    enrollmentPaidAmount: 50000,
    enrollmentPendingAmount: 10000,
    enrollmentStatus: 'PARTIAL',
    saleStatus: 'PARTIAL',
    paymentMode: 'CASHFREE',
    paymentStatus: 'PAID',
    dueDate: new Date().toISOString(),
    paidAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  },
]

let MOCK_SALES_RECORDS = [
  {
    id: 'sale-mock-01',
    enrollmentId: 'enr-mock-01',
    studentName: 'Neha Gupta',
    courseId: 'course-03',
    courseName: 'Cloud Computing & DevOps',
    courseCategory: 'Cloud Engineering',
    amount: 50000,
    paidAmount: 50000,
    pendingAmount: 10000,
    saleStatus: 'SUCCESS',
    paymentStatus: 'PARTIAL',
    salespersonId: 'mock-emp-01',
    createdAt: new Date().toISOString(),
  },
]

let MOCK_PAYROLL_RULES = []

function getMockSalesDashboard(actor) {
  const emp = actor || MOCK_USERS.find(u => u.role === 'SALES_MEMBER')
  const ownLeads = getMockLeads().filter(l => !emp?.id || l.assignedToId === emp.id || emp.role === 'SALES_MEMBER')
  const allOwnSales = MOCK_SALES_RECORDS.filter(s => !emp?.id || s.salespersonId === emp.id || emp.role === 'SALES_MEMBER')
  const ownSales = allOwnSales.filter(s => !s.isCancelled)
  const cancelledCount = allOwnSales.filter(s => s.isCancelled).length
  const verified = ownSales.filter(s => s.saleStatus === 'SUCCESS')
  const pending = ownSales.filter(s => s.saleStatus !== 'SUCCESS')
  const ownRevenue = verified.reduce((sum, s) => sum + Number(s.paidAmount || 0), 0)
  const totalDealValue = ownSales.reduce((sum, s) => sum + Number(s.amount || 0), 0)

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const monthlySeries = MONTHS.map((label, idx) => ({ month: label, monthIndex: idx + 1, revenue: 0, salesCount: 0 }))
  for (const s of verified) {
    const dt = new Date(s.createdAt)
    if (monthlySeries[dt.getMonth()]) {
      monthlySeries[dt.getMonth()].revenue += Number(s.amount || 0)
      monthlySeries[dt.getMonth()].salesCount += 1
    }
  }

  const courseMap = new Map()
  for (const s of (verified.length > 0 ? verified : ownSales)) {
    const cur = courseMap.get(s.courseId) || { courseId: s.courseId, courseName: s.courseName, category: s.courseCategory || 'General', revenue: 0, totalSales: 0 }
    cur.revenue += Number(s.amount || 0)
    cur.totalSales += 1
    courseMap.set(s.courseId, cur)
  }

  const { evaluateSalesRuleForMetrics, selectActiveRuleForRole } = require('./sales-payroll-service')
  const activeRule = selectActiveRuleForRole(MOCK_PAYROLL_RULES, 'SALES_MEMBER')
  const payrollPreview = evaluateSalesRuleForMetrics({
    rule: activeRule,
    verifiedRevenue: ownRevenue,
    targetAmount: 100000,
  })

  return {
    success: true,
    _mock: true,
    salesperson: {
      id: emp.id,
      name: emp.name || 'Demo Employee',
      email: emp.email || 'demoemployee@gmail.com',
      mobile: emp.mobile || '9876543213',
      teamId: emp.teamId || 'mock-team-01',
      teamName: emp.teamName || 'Sales Alpha',
    },
    summary: {
      ownRevenue,
      totalDealValue,
      ownPendingPayments: ownSales.reduce((sum, s) => sum + Number(s.pendingAmount || 0), 0),
      ownConvertedStudents: new Set(ownSales.map(s => s.studentName)).size,
      ownLeads: ownLeads.length,
      ownSales: ownSales.length,
      verifiedSalesCount: verified.length,
      pendingSalesCount: pending.length,
      cancelledSalesCount: cancelledCount,
    },
    leads: ownLeads,
    enrolledStudents: ownSales.map(s => ({
      id: s.enrollmentId,
      studentName: s.studentName,
      courseName: s.courseName,
      totalCourseFee: s.amount,
      paidAmount: s.paidAmount,
      pendingAmount: s.pendingAmount,
      paymentStatus: s.paymentStatus,
    })),
    courseSales: Array.from(courseMap.values()),
    recentSales: ownSales.slice(0, 15),
    recentPayments: [],
    monthlySeries,
    payrollPreview: { ...payrollPreview, verifiedRevenue: ownRevenue, salesCount: verified.length, pendingSalesCount: pending.length },
    targetProgress: {
      revenue: ownRevenue,
      target: 100000,
      percentage: Math.round((ownRevenue / 100000) * 100),
    },
  }
}

function addMockSalesMemberSale(actor, body) {
  const { computeDiscountPct, getDiscountApprovalThresholdPct } = require('./crm-governance-service')
  const course = MOCK_COURSES.find(c => c.id === body.courseId) || MOCK_COURSES.find(c => c.name.toLowerCase() === String(body.courseName || '').toLowerCase())
  const totalFee = Number(body.amount || course?.price || 0)
  const discount = Math.max(0, Number(body.discount || 0))
  const netFee = Math.max(0, totalFee - discount)
  const discountPct = computeDiscountPct(totalFee, discount)
  const threshold = getDiscountApprovalThresholdPct()
  const role = String(actor?.role || '').toUpperCase()
  const discountApprovalStatus = discountPct <= 0 ? 'NONE' : (discountPct > threshold && role === 'SALES_MEMBER' ? 'PENDING' : 'APPROVED')
  const nowIso = new Date().toISOString()
  const enrollmentId = `enr-mock-${Date.now()}`
  const paymentId = `pay-mock-${Date.now()}`
  const saleId = `sale-mock-${Date.now()}`
  const studentName = String(body.name || body.studentName || 'Student').trim()
  const studentMobile = String(body.phone || body.mobile || '').replace(/\D/g, '').slice(-10)
  const studentEmail = String(body.email || '').trim().toLowerCase()
  const courseName = course?.name || String(body.courseName || 'Course').trim()
  const paymentMode = body.paymentMode === 'online' ? 'CASHFREE' : 'CASH'

  MOCK_SALES_RECORDS.unshift({
    id: saleId,
    enrollmentId,
    studentName,
    studentMobile,
    studentEmail,
    courseId: course?.id || `course-custom-${Date.now()}`,
    courseName,
    courseCategory: course?.category || String(body.program || 'General'),
    totalCourseFee: totalFee,
    discount,
    discountPct,
    discountApprovalStatus,
    paymentMode,
    amount: netFee,
    paidAmount: 0,
    pendingAmount: netFee,
    saleStatus: netFee === 0 ? 'SUCCESS' : 'PARTIAL',
    paymentStatus: netFee === 0 ? 'PAID' : 'PENDING',
    salespersonId: actor?.id || 'mock-emp-01',
    teamId: actor?.teamId || 'mock-team-01',
    isCancelled: false,
    createdAt: nowIso,
  })

  MOCK_PAYMENTS.unshift({
    id: paymentId,
    enrollmentId,
    studentId: `stu-mock-${Date.now()}`,
    studentCode: `STU${Math.floor(1000 + Math.random() * 9000)}`,
    studentName,
    studentEmail,
    studentMobile,
    courseId: course?.id || 'course-01',
    courseName,
    courseCategory: course?.category || 'General',
    salespersonId: actor?.id || 'mock-emp-01',
    salespersonName: actor?.name || 'Demo Employee',
    teamId: actor?.teamId || 'mock-team-01',
    teamName: actor?.teamName || 'Sales Alpha',
    amountPaid: 0,
    dueAmount: netFee,
    totalCourseFee: totalFee,
    discount,
    discountPct,
    discountApprovalStatus,
    enrollmentPaidAmount: 0,
    enrollmentPendingAmount: netFee,
    enrollmentStatus: netFee === 0 ? 'PAID' : 'PENDING',
    saleStatus: netFee === 0 ? 'SUCCESS' : 'PARTIAL',
    paymentMode,
    paymentStatus: netFee === 0 ? 'PAID' : 'CREATED',
    isCancelled: false,
    dueDate: nowIso,
    paidAt: netFee === 0 ? nowIso : null,
    createdAt: nowIso,
  })

  if (discountApprovalStatus === 'PENDING') {
    pushMockAuditLog({
      action: 'DISCOUNT_APPROVAL_REQUESTED',
      entityType: 'ENROLLMENT',
      entityId: enrollmentId,
      actor,
      reason: `Discount ${discountPct}% exceeds ${threshold}% threshold`,
      metadata: { studentName, totalCourseFee: totalFee, discount, discountPct },
    })
  }

  return {
    success: true,
    _mock: true,
    enrollmentId,
    paymentId,
    saleId,
    studentName,
    courseName,
    amount: netFee,
    discount,
    discountPct,
    discountApprovalStatus,
    paymentStatus: netFee === 0 ? 'PAID' : 'CREATED',
    saleStatus: netFee === 0 ? 'SUCCESS' : 'PARTIAL',
    pendingApproval: netFee > 0,
  }
}

function getMockAuthorizedPayments() {
  const active = MOCK_PAYMENTS.filter(p => !p.isCancelled)
  const collected = active.filter(p => p.paymentStatus === 'PAID').reduce((s, p) => s + Number(p.amountPaid || 0), 0)
  const pending = active.reduce((s, p) => s + Number(p.enrollmentPendingAmount ?? p.dueAmount ?? 0), 0)
  return {
    success: true,
    _mock: true,
    payments: active,
    summary: { collected, pending, overdue: 0, total: collected + pending },
  }
}

function completeMockPayment(id, body = {}) {
  const target = MOCK_PAYMENTS.find(p => !p.isCancelled && (p.id === id || p.enrollmentId === id))
  if (!target) return { success: false, message: 'Payment not found', statusCode: 404 }
  if (target.discountApprovalStatus === 'PENDING' || target.discountApprovalStatus === 'REJECTED') {
    return { success: false, statusCode: 400, message: `Discount (${target.discountPct || 0}%) requires approval before payment completion.` }
  }
  const remaining = Number(target.enrollmentPendingAmount ?? target.dueAmount ?? 0)
  const collect = body.amountPaid !== undefined ? Math.min(Number(body.amountPaid), remaining) : remaining
  const nowIso = new Date().toISOString()
  target.amountPaid = Number(target.amountPaid || 0) + collect
  target.enrollmentPaidAmount = Number(target.enrollmentPaidAmount || 0) + collect
  target.enrollmentPendingAmount = Math.max(0, remaining - collect)
  target.dueAmount = target.enrollmentPendingAmount
  target.paymentStatus = 'PAID'
  target.enrollmentStatus = target.enrollmentPendingAmount <= 0 ? 'PAID' : 'PARTIAL'
  target.saleStatus = target.enrollmentPendingAmount <= 0 ? 'SUCCESS' : 'PARTIAL'
  target.paidAt = nowIso

  const sale = MOCK_SALES_RECORDS.find(s => s.enrollmentId === target.enrollmentId)
  if (sale) {
    sale.paidAmount = target.enrollmentPaidAmount
    sale.pendingAmount = target.enrollmentPendingAmount
    sale.paymentStatus = target.enrollmentStatus
    sale.saleStatus = target.saleStatus
  }
  return {
    success: true,
    _mock: true,
    enrollmentId: target.enrollmentId,
    paymentId: target.id,
    paidAmount: target.enrollmentPaidAmount,
    pendingAmount: target.enrollmentPendingAmount,
    paymentStatus: target.paymentStatus,
    saleStatus: target.saleStatus,
  }
}

function getMockHrEmployees() {
  const { isLeadGenUser } = require('./lead-gen-directory')
  return {
    success: true,
    _mock: true,
    employees: MOCK_USERS.map(u => ({
      ...u,
      department: u.role === 'HR' ? 'HR' : u.teamName || 'Sales',
      isLeadGen: isLeadGenUser(u),
      employmentType: 'FULL_TIME',
      baseSalary: 25000,
      joiningDate: new Date().toISOString(),
    })),
    teams: MOCK_TEAMS.map(t => ({ id: t.id, name: t.name })),
  }
}

let mockLeadFormConfigOverride = null

function getMockLeadFormConfig() {
  return mockLeadFormConfigOverride
}

function saveMockLeadFormConfig(configData) {
  mockLeadFormConfigOverride = configData ? { ...configData } : null
  return mockLeadFormConfigOverride
}

function resetMockLeadFormConfig() {
  mockLeadFormConfigOverride = null
  return null
}

const MOCK_PAYROLL_RECORDS = new Map()

function listMockPayrollRules() {
  return { success: true, _mock: true, rules: MOCK_PAYROLL_RULES }
}

function saveMockPayrollRule(input = {}) {
  const name = String(input.name || '').trim()
  if (!name) return { success: false, message: 'Rule name is required', statusCode: 400 }
  const slabs = (Array.isArray(input.slabs) ? input.slabs : []).map((s, idx) => ({
    id: s.id || `mock-slab-${Date.now()}-${idx}`,
    tierLabel: String(s.tierLabel || `Tier ${idx + 1}`).trim(),
    minValue: Number(s.minValue || 0),
    maxValue: s.maxValue === '' || s.maxValue === null || s.maxValue === undefined ? null : Number(s.maxValue),
    commissionPct: Number(s.commissionPct || 0),
    flatBonus: Number(s.flatBonus || 0),
    sortOrder: idx,
  }))
  if (slabs.length === 0) return { success: false, message: 'At least one commission slab tier is required', statusCode: 400 }

  const ruleId = input.id || `mock-rule-${Date.now()}`
  const appliesToRole = String(input.appliesToRole || 'SALES_MEMBER').toUpperCase()
  const isActive = input.isActive !== false
  if (isActive) {
    for (const r of MOCK_PAYROLL_RULES) {
      if (r.appliesToRole === appliesToRole && r.id !== ruleId) r.isActive = false
    }
  }
  const nowIso = new Date().toISOString()
  const rule = {
    id: ruleId,
    name,
    appliesToRole,
    revenueBasis: String(input.revenueBasis || 'PAID_COLLECTION').toUpperCase(),
    slabBasis: String(input.slabBasis || 'TARGET_PERCENT').toUpperCase(),
    slabEvaluationMode: String(input.slabEvaluationMode || 'HIGHEST_TIER').toUpperCase(),
    baseSalaryMode: String(input.baseSalaryMode || 'FIXED_WITH_ATTENDANCE').toUpperCase(),
    minTargetPctForFullBase: Number(input.minTargetPctForFullBase || 0),
    belowTargetBaseFactorPct: Number(input.belowTargetBaseFactorPct ?? 100),
    excludeRefunded: input.excludeRefunded !== false,
    excludeMiddleDrop: input.excludeMiddleDrop !== false,
    internTdsAmount: input.internTdsAmount === '' || input.internTdsAmount === null || input.internTdsAmount === undefined ? null : Number(input.internTdsAmount),
    isActive,
    createdAt: nowIso,
    updatedAt: nowIso,
    slabs,
  }
  const existingIdx = MOCK_PAYROLL_RULES.findIndex(r => r.id === ruleId)
  if (existingIdx >= 0) MOCK_PAYROLL_RULES[existingIdx] = rule
  else MOCK_PAYROLL_RULES.unshift(rule)
  return { success: true, _mock: true, rule }
}

function deleteMockPayrollRule(id) {
  const idx = MOCK_PAYROLL_RULES.findIndex(r => r.id === id)
  if (idx < 0) return { success: false, message: 'Payroll rule not found', statusCode: 404 }
  MOCK_PAYROLL_RULES.splice(idx, 1)
  return { success: true, _mock: true }
}

function buildMockSalesSummaryMap() {
  const { selectActiveRuleForRole, evaluateSalesRuleForMetrics } = require('./sales-payroll-service')
  const map = {}
  for (const u of MOCK_USERS) {
    const rule = selectActiveRuleForRole(MOCK_PAYROLL_RULES, u.role)
    const userPayments = MOCK_PAYMENTS.filter(p => p.salespersonId === u.id && p.paymentStatus === 'PAID')
    const userSales = MOCK_SALES_RECORDS.filter(s => s.salespersonId === u.id && s.saleStatus === 'SUCCESS')
    const pendingSales = MOCK_SALES_RECORDS.filter(s => s.salespersonId === u.id && s.saleStatus === 'PARTIAL')
    const paidRevenue = userPayments.reduce((sum, p) => sum + Number(p.amountPaid || 0), 0)
    const bookedRevenue = userSales.reduce((sum, s) => sum + Number(s.amount || 0), 0)
    const verifiedRevenue = rule?.revenueBasis === 'BOOKED_SALE_VALUE' ? bookedRevenue : paidRevenue
    const targetAmount = u.role === 'SALES_MEMBER' ? 100000 : 0
    const evaluated = evaluateSalesRuleForMetrics({ rule, verifiedRevenue, targetAmount })
    map[u.id] = {
      ...evaluated,
      verifiedRevenue,
      paidRevenue,
      bookedRevenue,
      salesCount: userSales.length,
      pendingSalesCount: pendingSales.length,
      internTdsAmount: rule?.internTdsAmount ?? null,
    }
  }
  return map
}

function getMockHrPayroll(monthStr) {
  const keyPrefix = monthStr || new Date().toISOString().slice(0, 7)
  const salesSummaryByUser = buildMockSalesSummaryMap()
  const payroll = []
  for (const u of MOCK_USERS) {
    const rec = MOCK_PAYROLL_RECORDS.get(`${u.id}_${keyPrefix}`)
    if (rec) payroll.push(rec)
  }
  return { success: true, _mock: true, payroll, salesSummaryByUser }
}

function syncMockSalesPayroll(monthStr) {
  const keyPrefix = monthStr || new Date().toISOString().slice(0, 7)
  const salesSummaryByUser = buildMockSalesSummaryMap()
  const updated = []
  for (const u of MOCK_USERS) {
    const sp = salesSummaryByUser[u.id] || {}
    const baseSalary = 25000
    const adjustedBase = Math.round(baseSalary * (Number(sp.baseFactorPct ?? 100) / 100))
    const bonus = Number(sp.totalSalesIncentive || 0)
    const existing = MOCK_PAYROLL_RECORDS.get(`${u.id}_${keyPrefix}`)
    const deductions = existing ? existing.deductions : 0
    const rec = {
      id: existing?.id || `mock-pr-${u.id}-${keyPrefix}`,
      userId: u.id,
      userName: u.name,
      payrollMonth: `${keyPrefix}-01T00:00:00.000Z`,
      baseSalary: adjustedBase,
      bonus,
      deductions,
      netSalary: Math.max(0, adjustedBase + bonus - deductions),
      salesCount: sp.salesCount || 0,
      verifiedSalesRevenue: sp.verifiedRevenue || 0,
      targetAmount: sp.targetAmount || 0,
      salesCommission: sp.salesCommission || 0,
      salesMilestoneBonus: sp.milestoneBonus || 0,
      status: existing?.status || 'DRAFT',
    }
    MOCK_PAYROLL_RECORDS.set(`${u.id}_${keyPrefix}`, rec)
    updated.push(rec)
  }
  return { success: true, _mock: true, synced: updated.length, payroll: updated }
}

function getMockSalaryCalculation(month, year) {
  const { calculateSalaryForEmployee } = require('./payrollService')
  const summaryMap = buildMockSalesSummaryMap()
  const data = MOCK_USERS.map(u => {
    const emp = {
      userId: u.id,
      name: u.name,
      employeeNo: u.employeeId || u.id,
      designation: u.designation || u.role,
      department: u.teamName || 'Sales',
      employeeType: 'Employee',
      baseSalary: 25000,
      hra: 0,
      conveyance: 0,
      specialAllow: 0,
      performPay: 0,
      pfDeduction: 1800,
      profTax: 200,
      weekOff: 'TUESDAY',
      User: u,
    }
    return calculateSalaryForEmployee(emp, [], month, year, summaryMap[u.id] || null)
  })
  return { success: true, _mock: true, data }
}

function getMockAuthorizedPaymentOptions(actor) {
  const role = String(actor?.role || '').toUpperCase()
  if (!['ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER', 'MANAGER'].includes(role)) {
    return { success: false, message: 'Forbidden: payment management is restricted to Admin, Team Leader, and Manager', statusCode: 403 }
  }
  const enrollments = MOCK_PAYMENTS.map(p => ({
    enrollmentId: p.enrollmentId,
    studentId: p.studentId,
    studentCode: p.studentCode || null,
    studentName: p.studentName,
    studentMobile: p.studentMobile || '',
    courseId: p.courseId,
    courseName: p.courseName,
    totalCourseFee: Number(p.totalCourseFee || 0),
    discount: 0,
    paidAmount: Number(p.enrollmentPaidAmount ?? p.amountPaid ?? 0),
    pendingAmount: Number(p.enrollmentPendingAmount ?? p.dueAmount ?? 0),
    paymentStatus: p.enrollmentStatus || p.paymentStatus || 'PENDING',
    salespersonId: p.salespersonId,
    salespersonName: p.salespersonName,
  }))
  const salespeople = MOCK_USERS.filter(u => ['SALES_MEMBER', 'TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER'].includes(u.role)).map(u => ({
    id: u.id,
    name: u.name,
    role: u.role,
    teamId: u.teamId || null,
    teamName: u.teamName || null,
  }))
  return { success: true, _mock: true, enrollments, courses: MOCK_COURSES, salespeople }
}

function createMockAuthorizedPayment(actor, body = {}) {
  const role = String(actor?.role || '').toUpperCase()
  if (!['ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER', 'MANAGER'].includes(role)) {
    return { success: false, message: 'Forbidden: payment management is restricted to Admin, Team Leader, and Manager', statusCode: 403 }
  }

  if (body.enrollmentId) {
    return completeMockPayment(body.enrollmentId, body)
  }

  const studentName = String(body.studentName || body.name || '').trim()
  const mobile = String(body.mobile || body.phone || '').replace(/\D/g, '').slice(-10)
  const course = MOCK_COURSES.find(c => c.id === body.courseId) || MOCK_COURSES.find(c => c.name.toLowerCase() === String(body.courseName || '').toLowerCase())
  const totalFee = Number(body.totalCourseFee ?? body.amount ?? course?.price ?? 0)
  const discount = Math.max(0, Number(body.discount) || 0)
  const netFee = Math.max(0, totalFee - discount)
  const paidNow = Number(body.amountPaid ?? netFee)
  if (!studentName || !/^\d{10}$/.test(mobile)) {
    return { success: false, message: 'Valid student name and 10-digit mobile are required', statusCode: 400 }
  }
  if (!Number.isFinite(paidNow) || paidNow <= 0) {
    return { success: false, message: 'Paid amount must be greater than 0', statusCode: 400 }
  }
  if (paidNow > netFee) {
    return { success: false, message: 'Paid amount cannot exceed net course fee', statusCode: 422 }
  }

  const sp = MOCK_USERS.find(u => u.id === body.salespersonId) || actor || MOCK_USERS[1]
  const pendingNow = Math.max(0, netFee - paidNow)
  const nowIso = body.paidAt ? new Date(body.paidAt).toISOString() : new Date().toISOString()
  const enrollmentId = `enr-mock-${Date.now()}`
  const paymentId = `pay-mock-${Date.now()}`
  const saleId = `sale-mock-${Date.now()}`
  const courseName = course?.name || String(body.courseName || 'Course').trim()

  const enrollStatus = pendingNow <= 0 ? 'PAID' : 'PARTIAL'
  const saleStatus = pendingNow <= 0 ? 'SUCCESS' : 'PARTIAL'

  MOCK_SALES_RECORDS.unshift({
    id: saleId,
    enrollmentId,
    studentName,
    courseId: course?.id || 'course-01',
    courseName,
    courseCategory: course?.category || 'General',
    amount: netFee,
    paidAmount: paidNow,
    pendingAmount: pendingNow,
    saleStatus,
    paymentStatus: enrollStatus,
    salespersonId: sp.id,
    createdAt: nowIso,
  })

  MOCK_PAYMENTS.unshift({
    id: paymentId,
    enrollmentId,
    studentId: `stu-mock-${Date.now()}`,
    studentCode: `STU${Math.floor(1000 + Math.random() * 9000)}`,
    studentName,
    studentEmail: String(body.email || '').trim(),
    studentMobile: mobile,
    courseId: course?.id || 'course-01',
    courseName,
    courseCategory: course?.category || 'General',
    salespersonId: sp.id,
    salespersonName: sp.name || 'Team Leader',
    teamId: sp.teamId || actor?.teamId || 'mock-team-01',
    teamName: sp.teamName || 'Sales Alpha',
    amountPaid: paidNow,
    dueAmount: pendingNow,
    totalCourseFee: totalFee,
    enrollmentPaidAmount: paidNow,
    enrollmentPendingAmount: pendingNow,
    enrollmentStatus: enrollStatus,
    saleStatus,
    paymentMode: String(body.paymentMode || 'CASH').toUpperCase(),
    paymentStatus: 'PAID',
    dueDate: nowIso,
    paidAt: nowIso,
    createdAt: nowIso,
  })

  return {
    success: true,
    _mock: true,
    enrollmentId,
    paymentId,
    saleId,
    paidAmount: paidNow,
    pendingAmount: pendingNow,
    paymentStatus: 'PAID',
    enrollmentStatus: enrollStatus,
    saleStatus,
  }
}

/**
 * Delete a pending mock sale record (and matching mock payments) by sale ID or enrollment ID.
 * Mirrors DB ownership and verified-payment safeguards for non-production mock fallback.
 */
function deleteMockSalesMemberSale(actor, recordId) {
  const cleanId = String(recordId || '').trim()
  if (!cleanId) return { success: false, statusCode: 400, message: 'Sale record id is required' }

  const role = String(actor?.role || '').trim().toUpperCase()
  if (!['SALES_MEMBER', 'ADMIN', 'SUPER_ADMIN'].includes(role)) {
    return { success: false, statusCode: 403, message: 'Forbidden: insufficient role to delete sale record' }
  }

  const saleMatch = MOCK_SALES_RECORDS.find(s => s.id === cleanId || s.enrollmentId === cleanId) || null
  const paymentMatch = MOCK_PAYMENTS.find(p => p.id === cleanId || p.enrollmentId === cleanId) || null
  if (!saleMatch && !paymentMatch) {
    return { success: false, statusCode: 404, message: 'Sale record not found' }
  }

  const enrollmentId = saleMatch?.enrollmentId || paymentMatch?.enrollmentId || null
  const ownerId = saleMatch?.salespersonId || paymentMatch?.salespersonId || null
  const isAdmin = role === 'ADMIN' || role === 'SUPER_ADMIN'
  if (!isAdmin && ownerId && actor?.id && ownerId !== actor.id) {
    return { success: false, statusCode: 403, message: 'Forbidden: you can only delete your own sales' }
  }

  const paidAmount = Number(saleMatch?.paidAmount ?? paymentMatch?.enrollmentPaidAmount ?? paymentMatch?.amountPaid ?? 0)
  const isPaidOrVerified =
    paidAmount > 0 ||
    String(saleMatch?.saleStatus || '').toUpperCase() === 'SUCCESS' ||
    String(saleMatch?.paymentStatus || '').toUpperCase() === 'PAID' ||
    String(paymentMatch?.paymentStatus || '').toUpperCase() === 'PAID'

  if (!isAdmin && isPaidOrVerified) {
    return {
      success: false,
      statusCode: 400,
      message: 'Verified or paid sales cannot be deleted by sales members. Contact Admin or Operations.',
    }
  }

  for (let i = MOCK_SALES_RECORDS.length - 1; i >= 0; i--) {
    const s = MOCK_SALES_RECORDS[i]
    if (s.id === cleanId || (enrollmentId && s.enrollmentId === enrollmentId)) {
      MOCK_SALES_RECORDS.splice(i, 1)
    }
  }

  for (let i = MOCK_PAYMENTS.length - 1; i >= 0; i--) {
    const p = MOCK_PAYMENTS[i]
    if (p.id === cleanId || (enrollmentId && p.enrollmentId === enrollmentId)) {
      MOCK_PAYMENTS.splice(i, 1)
    }
  }

  return {
    success: true,
    _mock: true,
    deletedSaleId: saleMatch?.id || cleanId,
    deletedEnrollmentId: enrollmentId,
    message: 'Sale record deleted successfully',
  }
}

let MOCK_AUDIT_LOGS = []
let MOCK_LEAD_ACTIVITIES = []
let MOCK_CRM_NOTIFICATIONS = []

function pushMockAuditLog({ action, entityType, entityId, actor = null, reason = null, metadata = null }) {
  MOCK_AUDIT_LOGS.unshift({
    id: `audit-mock-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    action: String(action || '').toUpperCase(),
    entityType: String(entityType || '').toUpperCase(),
    entityId: String(entityId || ''),
    actorId: actor?.id || null,
    actorName: actor?.name || 'User',
    actorRole: actor?.role || null,
    reason: reason || null,
    metadata: metadata || null,
    createdAt: new Date().toISOString(),
  })
}

function listMockAuditLogs(options = {}) {
  const search = String(options.search || '').trim().toLowerCase()
  const action = options.action ? String(options.action).toUpperCase() : null
  const logs = MOCK_AUDIT_LOGS.filter(l => {
    if (action && action !== 'ALL' && l.action !== action) return false
    if (!search) return true
    return `${l.action} ${l.actorName || ''} ${l.reason || ''} ${JSON.stringify(l.metadata || {})}`.toLowerCase().includes(search)
  })
  return { success: true, _mock: true, logs: logs.slice(0, Number(options.limit || 80)) }
}

function pushMockNotification({ userId, type, title, message, linkUrl = null }) {
  if (!userId) return
  MOCK_CRM_NOTIFICATIONS.unshift({
    id: `notif-mock-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    userId,
    type: type || 'INFO',
    title,
    message,
    linkUrl,
    isRead: false,
    createdAt: new Date().toISOString(),
  })
}

function listMockCrmNotifications(actor) {
  const list = MOCK_CRM_NOTIFICATIONS.filter(n => !actor?.id || n.userId === actor.id).slice(0, 40)
  return { success: true, _mock: true, notifications: list, unreadCount: list.filter(n => !n.isRead).length }
}

function markMockCrmNotificationsRead(actor, notificationId = null) {
  MOCK_CRM_NOTIFICATIONS = MOCK_CRM_NOTIFICATIONS.map(n => {
    if (actor?.id && n.userId !== actor.id) return n
    if (notificationId && n.id !== notificationId) return n
    return { ...n, isRead: true }
  })
  return { success: true, _mock: true }
}

function pushMockLeadActivity({ leadId, type, title, description = null, actor = null, metadata = null }) {
  MOCK_LEAD_ACTIVITIES.unshift({
    id: `lact-mock-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    leadId,
    type: String(type || 'NOTE').toUpperCase(),
    title,
    description,
    actorId: actor?.id || null,
    actorName: actor?.name || 'System',
    actorRole: actor?.role || null,
    metadata,
    createdAt: new Date().toISOString(),
  })
}

function listMockLeadActivities(leadId) {
  const lead = getMockLeads().find(l => l.id === leadId)
  if (!lead) return { success: false, statusCode: 404, message: 'Lead not found' }
  const activities = MOCK_LEAD_ACTIVITIES.filter(a => a.leadId === leadId)
  if (!activities.some(a => a.type === 'CREATED')) {
    activities.push({
      id: `baseline-${lead.id}`,
      leadId: lead.id,
      type: 'CREATED',
      title: `Lead captured (${lead.source || 'direct'})`,
      description: lead.referralCode ? `Attribution: ${lead.referralCode}` : null,
      actorName: 'System',
      createdAt: lead.createdAt,
    })
  }
  activities.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  return { success: true, _mock: true, lead, activities, callbacks: [] }
}

function addMockLeadNoteActivity(actor, leadId, { note = '', outcome = '', nextStatus = '' } = {}) {
  const lead = MOCK_LEADS.find(l => l.id === leadId)
  if (!lead) return { success: false, statusCode: 404, message: 'Lead not found' }
  const cleanNote = String(note || '').trim()
  const reqStatus = String(nextStatus || '').trim().toUpperCase()
  if (reqStatus && reqStatus !== lead.status) {
    const prev = lead.status
    lead.status = reqStatus
    lead.updatedAt = new Date().toISOString()
    pushMockLeadActivity({ leadId, type: 'STATUS_CHANGE', title: `Status updated: ${prev} → ${reqStatus}`, description: cleanNote || null, actor })
  } else {
    lead.updatedAt = new Date().toISOString()
  }
  if (cleanNote || outcome) {
    pushMockLeadActivity({ leadId, type: 'CALL_NOTE', title: outcome ? `Call / Follow-Up (${outcome})` : 'Call / Follow-Up Note', description: cleanNote || outcome, actor })
  }
  return listMockLeadActivities(leadId)
}

function recordMockLeadCallResponse(actor, leadId, { callResponse, note = '', callbackScheduledAt = null } = {}) {
  const { normalizeCallResponseMeta, CALL_RESPONSE_OPTIONS, enrichLeadWithSla } = require('./lead-governance-service')
  const meta = normalizeCallResponseMeta(callResponse)
  if (!meta) {
    return {
      success: false,
      statusCode: 400,
      message: `Invalid call response. Must be one of: ${CALL_RESPONSE_OPTIONS.map(o => o.label).join(', ')}`,
    }
  }
  const cleanNote = String(note || '').trim()
  if (meta.requiresNote && !cleanNote) {
    return { success: false, statusCode: 400, message: `Please enter a short note/reason when marking "${meta.label}".` }
  }
  let parsedCb = null
  if (meta.requiresCallback) {
    if (!callbackScheduledAt) {
      return { success: false, statusCode: 400, message: 'Please select a callback Date & Time for "Call Back Later".' }
    }
    parsedCb = new Date(callbackScheduledAt)
    if (Number.isNaN(parsedCb.getTime())) {
      return { success: false, statusCode: 400, message: 'Invalid callback Date & Time format.' }
    }
  }
  const lead = MOCK_LEADS.find(l => l.id === leadId)
  if (!lead) return { success: false, statusCode: 404, message: 'Lead not found' }

  const nowIso = new Date().toISOString()
  const nextAttempts = Number(lead.callAttempts || 0) + 1
  const prevStatus = lead.status || 'NEW'
  let nextStatus = prevStatus
  if (meta.key === 'CALL_PICKED' && prevStatus === 'NEW') nextStatus = 'CONNECTED'
  else if (meta.key === 'INTERESTED' && (prevStatus === 'NEW' || prevStatus === 'CONNECTED')) nextStatus = 'INTERESTED'
  else if (meta.key === 'PAID') nextStatus = 'CONVERTED'

  lead.callResponse = meta.key
  lead.lastCallAt = nowIso
  lead.callAttempts = nextAttempts
  lead.lastCallNote = cleanNote || lead.lastCallNote || null
  lead.status = nextStatus
  lead.updatedAt = nowIso

  pushMockLeadActivity({
    leadId,
    type: 'CALL_RESPONSE',
    title: `Attempt #${nextAttempts} — ${meta.label}`,
    description: cleanNote || (parsedCb ? `Callback scheduled for ${parsedCb.toLocaleString('en-IN')}` : null),
    actor,
    metadata: { callResponse: meta.key, attempt: nextAttempts, callbackScheduledAt: parsedCb ? parsedCb.toISOString() : null },
  })
  let createdCallback = null
  if (meta.key === 'CALL_BACK_LATER' && parsedCb) {
    try {
      const { createCallback } = require('./callback-service')
      const targetUserId = lead.assignedToId || actor?.id
      if (targetUserId) {
        Promise.resolve(
          createCallback(null, targetUserId, {
            leadId,
            scheduledAt: parsedCb.toISOString(),
            note: cleanNote || `Call Back Later (${actor?.name || 'Counselor'})`,
          })
        ).then(r => { createdCallback = r?.callback || null }).catch(() => {})
      }
    } catch {}
  }
  const tl = listMockLeadActivities(leadId)
  return { success: true, _mock: true, lead: enrichLeadWithSla(lead), callback: createdCallback, activities: tl.activities || [] }
}

function listMockDuplicateLeads() {
  const { normalizePhone10, normalizeEmailClean, enrichLeadWithSla } = require('./lead-governance-service')
  const byKey = new Map()
  for (const l of MOCK_LEADS) {
    const p = normalizePhone10(l.mobile)
    const e = normalizeEmailClean(l.email)
    const key = p ? `phone:${p}` : e ? `email:${e}` : null
    if (!key) continue
    if (!byKey.has(key)) byKey.set(key, [])
    byKey.get(key).push(l)
  }
  const groups = []
  for (const [key, list] of byKey.entries()) {
    if (list.length > 1) groups.push({ key, matchValue: key.replace(/^(phone|email):/, ''), count: list.length, leads: list.map(enrichLeadWithSla) })
  }
  return { success: true, _mock: true, groups }
}

function mergeMockLeads(actor, { primaryLeadId, duplicateLeadIds = [] } = {}) {
  const primary = MOCK_LEADS.find(l => l.id === primaryLeadId)
  if (!primary) return { success: false, statusCode: 404, message: 'Primary lead not found' }
  const dupSet = new Set((duplicateLeadIds || []).filter(id => id && id !== primaryLeadId))
  MOCK_LEADS = MOCK_LEADS.filter(l => !dupSet.has(l.id))
  for (const a of MOCK_LEAD_ACTIVITIES) {
    if (dupSet.has(a.leadId)) a.leadId = primaryLeadId
  }
  pushMockLeadActivity({ leadId: primaryLeadId, type: 'DUPLICATE_INQUIRY', title: `Merged ${dupSet.size} duplicate lead(s)`, actor })
  pushMockAuditLog({ action: 'DUPLICATE_LEAD_MERGED', entityType: 'LEAD', entityId: primaryLeadId, actor, reason: `Merged ${dupSet.size} duplicate(s)` })
  return { success: true, _mock: true, primaryLeadId, mergedCount: dupSet.size }
}

function resolveMockSaleAccess(actor, recordId, { allowAdminsWhenPaid = true, allowLeadershipWhenPaid = false } = {}) {
  const role = String(actor?.role || '').trim().toUpperCase()
  if (!['SALES_MEMBER', 'TEAM_LEADER', 'MANAGER', 'ADMIN', 'SUPER_ADMIN'].includes(role)) {
    return { error: { success: false, statusCode: 403, message: 'Forbidden: insufficient role' } }
  }
  const sale = MOCK_SALES_RECORDS.find(s => s.id === recordId || s.enrollmentId === recordId) || null
  const payment = MOCK_PAYMENTS.find(p => p.id === recordId || p.enrollmentId === recordId) || null
  if (!sale && !payment) return { error: { success: false, statusCode: 404, message: 'Sale record not found' } }
  const ownerId = sale?.salespersonId || payment?.salespersonId || null
  const isAdmin = role === 'ADMIN' || role === 'SUPER_ADMIN'
  const isLeadership = isAdmin || role === 'TEAM_LEADER' || role === 'MANAGER'
  if (role === 'SALES_MEMBER' && ownerId && actor?.id && ownerId !== actor.id) {
    return { error: { success: false, statusCode: 403, message: 'Forbidden: you can only modify your own sales' } }
  }
  const paidAmount = Number(sale?.paidAmount ?? payment?.enrollmentPaidAmount ?? payment?.amountPaid ?? 0)
  const isPaid = paidAmount > 0 || String(sale?.saleStatus || '').toUpperCase() === 'SUCCESS' || String(sale?.paymentStatus || '').toUpperCase() === 'PAID'
  const canModifyPaid = allowLeadershipWhenPaid ? isLeadership : (isAdmin && allowAdminsWhenPaid)
  if (!canModifyPaid && isPaid) {
    return { error: { success: false, statusCode: 400, message: 'Verified or paid sales cannot be modified by sales members.' } }
  }
  return { sale, payment, enrollmentId: sale?.enrollmentId || payment?.enrollmentId || null }
}

function cancelMockSalesMemberSale(actor, recordId, { reason = '', notes = '' } = {}) {
  const { error, sale, payment, enrollmentId } = resolveMockSaleAccess(actor, recordId, { allowAdminsWhenPaid: true })
  if (error) return error
  const cleanReason = String(reason || '').trim() || 'Cancelled by user'
  const nowIso = new Date().toISOString()
  if (sale) {
    sale.isCancelled = true
    sale.cancelledAt = nowIso
    sale.cancelledByName = actor?.name || 'User'
    sale.cancellationReason = cleanReason
    sale.cancellationNotes = notes || ''
    sale.saleStatus = 'FAILED'
  }
  if (payment) {
    payment.isCancelled = true
    payment.paymentStatus = 'FAILED'
  }
  pushMockAuditLog({
    action: 'CANCEL_SALE',
    entityType: 'ENROLLMENT',
    entityId: enrollmentId || recordId,
    actor,
    reason: cleanReason,
    metadata: { studentName: sale?.studentName || payment?.studentName, courseName: sale?.courseName || payment?.courseName },
  })
  return { success: true, _mock: true, cancelledSaleId: sale?.id || recordId, cancelledEnrollmentId: enrollmentId, reason: cleanReason }
}

function restoreMockCancelledSale(actor, recordId) {
  const { error, sale, payment, enrollmentId } = resolveMockSaleAccess(actor, recordId, { allowAdminsWhenPaid: true })
  if (error) return error
  if (!sale?.isCancelled && !payment?.isCancelled) return { success: false, statusCode: 400, message: 'Sale is already active' }
  if (sale) {
    sale.isCancelled = false
    sale.cancelledAt = null
    sale.cancellationReason = null
    sale.saleStatus = Number(sale.amount || 0) === 0 ? 'SUCCESS' : 'PARTIAL'
  }
  if (payment) {
    payment.isCancelled = false
    payment.paymentStatus = Number(payment.dueAmount || 0) === 0 ? 'PAID' : 'CREATED'
  }
  pushMockAuditLog({ action: 'RESTORE_SALE', entityType: 'ENROLLMENT', entityId: enrollmentId || recordId, actor, reason: 'Restored cancelled pending sale' })
  return { success: true, _mock: true, restoredEnrollmentId: enrollmentId, message: 'Sale record restored successfully' }
}

function listMockSalesRecords(actor) {
  const role = String(actor?.role || '').toUpperCase()
  const rows = MOCK_SALES_RECORDS.filter(s => !s.isCancelled && (role !== 'SALES_MEMBER' || s.salespersonId === actor?.id))
  return {
    success: true,
    _mock: true,
    salesRecords: rows.map(s => ({
      id: s.id,
      enrollmentId: s.enrollmentId,
      courseId: s.courseId,
      studentName: s.studentName,
      studentMobile: s.studentMobile || '',
      studentEmail: s.studentEmail || '',
      courseName: s.courseName,
      salespersonId: s.salespersonId,
      salespersonName: 'Demo Employee',
      teamId: null,
      teamName: null,
      totalCourseFee: Number(s.totalCourseFee ?? s.amount ?? 0),
      discount: Number(s.discount || 0),
      discountPct: Number(s.discountPct || 0),
      discountApprovalStatus: s.discountApprovalStatus || 'NONE',
      paymentMode: s.paymentMode || 'offline',
      amount: Number(s.amount || 0),
      paidAmount: Number(s.paidAmount || 0),
      pendingAmount: Number(s.pendingAmount ?? s.amount ?? 0),
      saleStatus: s.saleStatus || 'PARTIAL',
      paymentStatus: s.paymentStatus || 'PENDING',
      enrollmentDate: s.enrollmentDate || s.createdAt,
      createdAt: s.createdAt,
    })),
  }
}

function listMockCancelledSales(actor) {
  const role = String(actor?.role || '').toUpperCase()
  const rows = MOCK_SALES_RECORDS.filter(s => s.isCancelled && (role !== 'SALES_MEMBER' || s.salespersonId === actor?.id))
  return {
    success: true,
    _mock: true,
    cancelledSales: rows.map(s => ({
      id: s.id,
      enrollmentId: s.enrollmentId,
      studentName: s.studentName,
      studentMobile: s.studentMobile || '',
      courseName: s.courseName,
      totalCourseFee: Number(s.totalCourseFee ?? s.amount ?? 0),
      discount: Number(s.discount || 0),
      amount: Number(s.amount || 0),
      salespersonName: 'Demo Employee',
      cancelledAt: s.cancelledAt,
      cancelledByName: s.cancelledByName || 'User',
      cancellationReason: s.cancellationReason || 'Cancelled',
      cancellationNotes: s.cancellationNotes || '',
    })),
  }
}

function editMockSalesMemberSale(actor, recordId, body = {}) {
  const { error, sale, payment, enrollmentId } = resolveMockSaleAccess(actor, recordId, { allowLeadershipWhenPaid: true })
  if (error) return error
  const { computeDiscountPct, getDiscountApprovalThresholdPct } = require('./crm-governance-service')
  const course = (body.courseId && MOCK_COURSES.find(c => c.id === body.courseId)) || (body.courseName && MOCK_COURSES.find(c => c.name.toLowerCase() === String(body.courseName).toLowerCase())) || null
  const totalFee = body.amount !== undefined && body.amount !== '' ? Number(body.amount) : Number(sale?.totalCourseFee ?? sale?.amount ?? 0)
  const discount = body.discount !== undefined ? Math.max(0, Number(body.discount)) : Number(sale?.discount || 0)
  const netFee = Math.max(0, totalFee - discount)
  const discountPct = computeDiscountPct(totalFee, discount)
  const role = String(actor?.role || '').toUpperCase()
  const isLeadership = ['TEAM_LEADER', 'MANAGER', 'ADMIN', 'SUPER_ADMIN'].includes(role)
  const status = discountPct <= 0 ? 'NONE' : (discountPct > getDiscountApprovalThresholdPct() && role === 'SALES_MEMBER' ? 'PENDING' : 'APPROVED')
  const rawStatus = String(body.paymentStatus || body.status || '').trim().toUpperCase()
  let nextPaid = Number(sale?.paidAmount || 0)
  let nextPending = Math.max(0, netFee - nextPaid)
  let nextEnrollmentStatus = sale?.paymentStatus || 'PENDING'
  let nextSaleStatus = sale?.saleStatus || 'PARTIAL'
  if (rawStatus && isLeadership) {
    if (rawStatus === 'PENDING') { nextPaid = 0; nextPending = netFee; nextEnrollmentStatus = 'PENDING'; nextSaleStatus = 'PARTIAL' }
    else if (rawStatus === 'PARTIAL' || rawStatus === 'PARTIALLY_COMPLETED') {
      nextPaid = Number(body.paidAmount || nextPaid || 0)
      nextPending = Math.max(0, netFee - nextPaid)
      nextEnrollmentStatus = 'PARTIAL'; nextSaleStatus = 'PARTIAL'
    } else if (rawStatus === 'COMPLETED' || rawStatus === 'PAID') {
      nextPaid = netFee; nextPending = 0; nextEnrollmentStatus = 'PAID'; nextSaleStatus = 'PARTIAL'
    } else if (rawStatus === 'VERIFIED' || rawStatus === 'SUCCESS') {
      nextPaid = netFee; nextPending = 0; nextEnrollmentStatus = 'PAID'; nextSaleStatus = 'SUCCESS'
    }
  }
  const nextDate = body.enrollmentDate || body.registrationDate
  if (sale) {
    if (body.name || body.studentName) sale.studentName = String(body.name || body.studentName).trim()
    if (body.phone || body.mobile) sale.studentMobile = String(body.phone || body.mobile).replace(/\D/g, '').slice(-10)
    if (body.email !== undefined) sale.studentEmail = String(body.email || '').trim().toLowerCase()
    if (course) { sale.courseId = course.id; sale.courseName = course.name }
    if (nextDate) sale.enrollmentDate = nextDate
    sale.totalCourseFee = totalFee
    sale.discount = discount
    sale.discountPct = discountPct
    sale.discountApprovalStatus = status
    sale.amount = netFee
    sale.paidAmount = nextPaid
    sale.pendingAmount = nextPending
    sale.paymentStatus = nextEnrollmentStatus
    sale.saleStatus = nextSaleStatus
  }
  if (payment) {
    if (sale) {
      payment.studentName = sale.studentName
      payment.courseName = sale.courseName
    }
    payment.totalCourseFee = totalFee
    payment.discount = discount
    payment.discountPct = discountPct
    payment.discountApprovalStatus = status
    payment.amountPaid = nextPaid
    payment.enrollmentPaidAmount = nextPaid
    payment.dueAmount = nextPending
    payment.enrollmentPendingAmount = nextPending
    payment.paymentStatus = nextEnrollmentStatus === 'PAID' ? 'PAID' : 'CREATED'
    payment.saleStatus = nextSaleStatus
  }
  pushMockAuditLog({ action: 'EDIT_SALE', entityType: 'ENROLLMENT', entityId: enrollmentId || recordId, actor, reason: 'Updated sale / registration details' })
  return { success: true, _mock: true, enrollmentId, discountPct, discountApprovalStatus: status, paymentStatus: nextEnrollmentStatus, saleStatus: nextSaleStatus }
}

function listMockDiscountApprovals() {
  const { getDiscountApprovalThresholdPct } = require('./crm-governance-service')
  const approvals = MOCK_SALES_RECORDS
    .filter(s => !s.isCancelled && ['PENDING', 'REJECTED', 'APPROVED'].includes(s.discountApprovalStatus))
    .map(s => ({
      enrollmentId: s.enrollmentId,
      saleId: s.id,
      studentName: s.studentName,
      studentMobile: s.studentMobile || '',
      courseName: s.courseName,
      salespersonId: s.salespersonId,
      salespersonName: 'Demo Employee',
      teamName: 'Sales Alpha',
      totalCourseFee: Number(s.totalCourseFee ?? s.amount),
      discount: Number(s.discount || 0),
      netAmount: Number(s.amount || 0),
      discountPct: Number(s.discountPct || 0),
      discountApprovalStatus: s.discountApprovalStatus,
      discountReviewNote: s.discountReviewNote || null,
      discountReviewedByName: s.discountReviewedByName || null,
      updatedAt: s.createdAt,
    }))
  return { success: true, _mock: true, thresholdPct: getDiscountApprovalThresholdPct(), approvals }
}

function reviewMockDiscountDecision(actor, recordId, { decision, note = '' } = {}) {
  const normalized = String(decision || '').toUpperCase()
  const sale = MOCK_SALES_RECORDS.find(s => s.id === recordId || s.enrollmentId === recordId)
  const payment = MOCK_PAYMENTS.find(p => p.id === recordId || p.enrollmentId === recordId)
  if (!sale && !payment) return { success: false, statusCode: 404, message: 'Sale not found' }
  if (sale) {
    sale.discountApprovalStatus = normalized
    sale.discountReviewNote = note || null
    sale.discountReviewedByName = actor?.name || actor?.role || 'Reviewer'
  }
  if (payment) payment.discountApprovalStatus = normalized
  pushMockAuditLog({ action: normalized === 'APPROVED' ? 'DISCOUNT_APPROVED' : 'DISCOUNT_REJECTED', entityType: 'ENROLLMENT', entityId: sale?.enrollmentId || recordId, actor, reason: note || normalized })
  return { success: true, _mock: true, discountApprovalStatus: normalized }
}

module.exports = {
  MOCK_USERS,
  MOCK_TEAMS,
  MOCK_COURSES,
  isDbConnectionError,
  findMockUserByEmail,
  findMockUserById,
  isValidMockPassword,
  getMockLeadGenDirectory,
  getMockLeads,
  addMockLead,
  assignMockLeads,
  assignMockLeadsToMember,
  updateMockLead,
  getMockLeadGenDashboard,
  getMockLeadGenLeads,
  getMockManagerTeamLeaders,
  getMockManagerLeads,
  getMockDashboardData,
  getMockSalesDashboard,
  addMockSalesMemberSale,
  deleteMockSalesMemberSale,
  cancelMockSalesMemberSale,
  restoreMockCancelledSale,
  listMockCancelledSales,
  listMockSalesRecords,
  editMockSalesMemberSale,
  listMockDiscountApprovals,
  reviewMockDiscountDecision,
  listMockAuditLogs,
  listMockCrmNotifications,
  markMockCrmNotificationsRead,
  listMockLeadActivities,
  addMockLeadNoteActivity,
  recordMockLeadCallResponse,
  listMockDuplicateLeads,
  mergeMockLeads,
  pushMockNotification,
  pushMockAuditLog,
  pushMockLeadActivity,
  getMockAuthorizedPayments,
  completeMockPayment,
  getMockAuthorizedPaymentOptions,
  createMockAuthorizedPayment,
  getMockHrEmployees,
  MOCK_PAYROLL_RULES,
  listMockPayrollRules,
  saveMockPayrollRule,
  deleteMockPayrollRule,
  getMockHrPayroll,
  syncMockSalesPayroll,
  getMockSalaryCalculation,
  getMockLeadFormConfig,
  saveMockLeadFormConfig,
  resetMockLeadFormConfig,
}

