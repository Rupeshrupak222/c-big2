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
    source: 'website',
    status: 'CONTACTED',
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
    courseInterestedId: 'course-03',
    courseInterested: { id: 'course-03', name: 'Cloud Computing & DevOps' },
    assignedToId: 'mock-emp-01',
    assignedTo: { id: 'mock-emp-01', name: 'Demo Employee' },
    teamId: 'mock-team-01',
    team: { id: 'mock-team-01', name: 'Sales Alpha' },
    createdAt: new Date(Date.now() - 172800000).toISOString(),
    updatedAt: new Date(Date.now() - 172800000).toISOString(),
  },
]

function findMockUserByEmail(email) {
  const norm = String(email || '').trim().toLowerCase()
  const user = MOCK_USERS.find((u) => u.email.toLowerCase() === norm)
  if (user) return user

  // Check Lead Gen Directory (Hemant Raj TL + 11 specialists)
  try {
    const { getAllLeadGen } = require('./lead-gen-directory')
    const all = getAllLeadGen()
    const member = all.find(m => m.email && m.email.toLowerCase() === norm)
    if (member) {
      return {
        id: `mock-${member.code.toLowerCase()}`,
        name: member.name,
        email: member.email,
        role: member.isTeamLeader ? 'TEAM_LEADER' : 'SALES_MEMBER',
        isActive: true,
        mobile: '9876543210',
        employeeId: member.code,
        designation: member.isTeamLeader ? 'Lead Gen Team Leader' : 'Lead Gen Specialist',
        teamName: 'Lead Generation',
        teamId: 'mock-team-lead-gen',
        avatarUrl: null,
      }
    }
  } catch (err) {}

  return null
}

function findMockUserById(id) {
  const user = MOCK_USERS.find((u) => u.id === id)
  if (user) return user
  try {
    const norm = String(id || '').toLowerCase()
    if (norm.startsWith('mock-')) {
      const { getAllLeadGen } = require('./lead-gen-directory')
      const member = getAllLeadGen().find(m => `mock-${m.code.toLowerCase()}` === norm)
      if (member) {
        return {
          id: `mock-${member.code.toLowerCase()}`,
          name: member.name,
          email: member.email,
          role: member.isTeamLeader ? 'TEAM_LEADER' : 'SALES_MEMBER',
          isActive: true,
          mobile: '9876543210',
          employeeId: member.code,
          designation: member.isTeamLeader ? 'Lead Gen Team Leader' : 'Lead Gen Specialist',
        }
      }
    }
  } catch {}
  return null
}

function isValidMockPassword(email, password) {
  if (process.env.NODE_ENV === 'production') return false
  const user = findMockUserByEmail(email)
  if (!user) return false
  const validPasswords = ['admin@12345', 'admin123', 'admin@123', 'lead@12345', 'lead123', 'password', '123456', 'admin']
  return validPasswords.includes(String(password || '').trim().toLowerCase())
}

function getMockLeads() {
  return [...MOCK_LEADS]
}

function addMockLead(data) {
  const newLead = {
    id: 'lead-mock-' + Date.now(),
    name: data.name || 'Unknown',
    email: data.email || null,
    mobile: data.mobile || data.phone || '',
    source: data.source || 'google_form',
    status: data.status || 'NEW',
    collegeName: data.collegeName || null,
    branchDepartment: data.branchDepartment || null,
    referralCode: data.referralCode || null,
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
  return newLead
}

function assignMockLeads(leadIds, teamLeaderId) {
  const tl = findMockUserById(teamLeaderId)
  const team = MOCK_TEAMS.find((t) => t.teamLeaderId === teamLeaderId) || MOCK_TEAMS[0]
  let count = 0
  MOCK_LEADS = MOCK_LEADS.map((lead) => {
    if (leadIds.includes(lead.id)) {
      count++
      return {
        ...lead,
        assignedToId: teamLeaderId,
        assignedTo: tl ? { id: tl.id, name: tl.name } : null,
        teamId: team?.id || null,
        team: team || null,
        updatedAt: new Date().toISOString(),
      }
    }
    return lead
  })
  return count
}

function getMockDashboardData() {
  const totalLeads = MOCK_LEADS.length
  const newLeads = MOCK_LEADS.filter((l) => l.status === 'NEW').length
  const convertedLeads = MOCK_LEADS.filter((l) => l.status === 'CONVERTED').length
  const unassignedLeads = MOCK_LEADS.filter((l) => !l.assignedToId).length

  return {
    metrics: {
      totalLeads,
      newLeads,
      convertedLeads,
      unassignedLeads,
      totalRevenue: 185000,
      activeStudents: 24,
      totalCourses: MOCK_COURSES.length,
    },
    recentLeads: MOCK_LEADS.slice(0, 10),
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
  const ownLeads = MOCK_LEADS.filter(l => !emp?.id || l.assignedToId === emp.id || emp.role === 'SALES_MEMBER')
  const ownSales = MOCK_SALES_RECORDS.filter(s => !emp?.id || s.salespersonId === emp.id || emp.role === 'SALES_MEMBER')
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
  const course = MOCK_COURSES.find(c => c.id === body.courseId) || MOCK_COURSES.find(c => c.name.toLowerCase() === String(body.courseName || '').toLowerCase())
  const totalFee = Number(body.amount || course?.price || 0)
  const discount = Math.max(0, Number(body.discount || 0))
  const netFee = Math.max(0, totalFee - discount)
  const nowIso = new Date().toISOString()
  const enrollmentId = `enr-mock-${Date.now()}`
  const paymentId = `pay-mock-${Date.now()}`
  const saleId = `sale-mock-${Date.now()}`
  const studentName = String(body.name || body.studentName || 'Student').trim()
  const courseName = course?.name || String(body.courseName || 'Course').trim()

  MOCK_SALES_RECORDS.unshift({
    id: saleId,
    enrollmentId,
    studentName,
    courseId: course?.id || `course-custom-${Date.now()}`,
    courseName,
    courseCategory: course?.category || String(body.program || 'General'),
    amount: netFee,
    paidAmount: 0,
    pendingAmount: netFee,
    saleStatus: netFee === 0 ? 'SUCCESS' : 'PARTIAL',
    paymentStatus: netFee === 0 ? 'PAID' : 'PENDING',
    salespersonId: actor?.id || 'mock-emp-01',
    createdAt: nowIso,
  })

  MOCK_PAYMENTS.unshift({
    id: paymentId,
    enrollmentId,
    studentId: `stu-mock-${Date.now()}`,
    studentCode: `STU${Math.floor(1000 + Math.random() * 9000)}`,
    studentName,
    studentEmail: String(body.email || '').trim(),
    studentMobile: String(body.phone || body.mobile || '').trim(),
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
    enrollmentPaidAmount: 0,
    enrollmentPendingAmount: netFee,
    enrollmentStatus: netFee === 0 ? 'PAID' : 'PENDING',
    saleStatus: netFee === 0 ? 'SUCCESS' : 'PARTIAL',
    paymentMode: body.paymentMode === 'online' ? 'CASHFREE' : 'CASH',
    paymentStatus: netFee === 0 ? 'PAID' : 'CREATED',
    dueDate: nowIso,
    paidAt: netFee === 0 ? nowIso : null,
    createdAt: nowIso,
  })

  return {
    success: true,
    _mock: true,
    enrollmentId,
    paymentId,
    saleId,
    studentName,
    courseName,
    amount: netFee,
    paymentStatus: netFee === 0 ? 'PAID' : 'CREATED',
    saleStatus: netFee === 0 ? 'SUCCESS' : 'PARTIAL',
    pendingApproval: netFee > 0,
  }
}

function getMockAuthorizedPayments() {
  const collected = MOCK_PAYMENTS.filter(p => p.paymentStatus === 'PAID').reduce((s, p) => s + Number(p.amountPaid || 0), 0)
  const pending = MOCK_PAYMENTS.reduce((s, p) => s + Number(p.enrollmentPendingAmount ?? p.dueAmount ?? 0), 0)
  return {
    success: true,
    _mock: true,
    payments: MOCK_PAYMENTS,
    summary: { collected, pending, overdue: 0, total: collected + pending },
  }
}

function completeMockPayment(id, body = {}) {
  const target = MOCK_PAYMENTS.find(p => p.id === id || p.enrollmentId === id)
  if (!target) return { success: false, message: 'Payment not found', statusCode: 404 }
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

module.exports = {
  MOCK_USERS,
  MOCK_TEAMS,
  MOCK_COURSES,
  findMockUserByEmail,
  findMockUserById,
  isValidMockPassword,
  getMockLeads,
  addMockLead,
  assignMockLeads,
  getMockDashboardData,
  getMockSalesDashboard,
  addMockSalesMemberSale,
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
}

