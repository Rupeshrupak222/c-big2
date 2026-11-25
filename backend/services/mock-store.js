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

function getMockSalesDashboard(actor) {
  const emp = actor || MOCK_USERS.find(u => u.role === 'SALES_MEMBER')
  const ownLeads = MOCK_LEADS.filter(l => !emp?.id || l.assignedToId === emp.id || emp.role === 'SALES_MEMBER')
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
      ownRevenue: 50000,
      ownPendingPayments: 10000,
      ownConvertedStudents: 1,
      ownLeads: ownLeads.length,
      ownSales: 1,
    },
    leads: ownLeads,
    enrolledStudents: [
      {
        id: 'enr-mock-01',
        studentName: 'Neha Gupta',
        courseName: 'Cloud Computing & DevOps',
        totalCourseFee: 60000,
        paidAmount: 50000,
        pendingAmount: 10000,
        paymentStatus: 'PARTIAL',
      },
    ],
    courseSales: [
      { courseId: 'course-03', courseName: 'Cloud Computing & DevOps', category: 'Cloud Engineering', revenue: 50000, totalSales: 1 },
    ],
    recentPayments: [
      { id: 'pay-mock-01', studentName: 'Neha Gupta', courseName: 'Cloud Computing & DevOps', amountPaid: 50000, paymentStatus: 'PAID' },
    ],
    targetProgress: {
      revenue: 50000,
      target: 100000,
      percentage: 50,
    },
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
      baseSalary: 0,
      joiningDate: new Date().toISOString(),
    })),
    teams: MOCK_TEAMS.map(t => ({ id: t.id, name: t.name })),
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
  getMockHrEmployees,
}

