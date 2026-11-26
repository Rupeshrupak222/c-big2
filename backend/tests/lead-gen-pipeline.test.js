const test = require('node:test')
const assert = require('node:assert/strict')

process.env.GOOGLE_FORMS_WEBHOOK_SECRET = 'pipeline-test-secret'
process.env.LEAD_GEN_DAILY_TARGET = '40'
process.env.LEAD_GEN_MONTHLY_TARGET = '1200'
process.env.GOOGLE_FORM_URL = 'https://docs.google.com/forms/d/e/example-form/viewform'
process.env.GOOGLE_FORM_REFERRAL_ENTRY = 'entry.612394456'

const { processGoogleFormsWebhook } = require('../services/google-forms-service')
const { getLeadGenDashboard, getLeadGenLeads } = require('../services/lead-gen-service')
const { getManagerTeamLeaders, getManagerLeads, assignLeadsToTeamLeader } = require('../services/manager-service')
const { getSalesLeads, getAdminDashboard } = require('../services/dashboard-service')
const { isDbConnectionError, addMockLead, assignMockLeads, assignMockLeadsToMember, getMockLeads } = require('../services/mock-store')

const DB_USERS = [
  {
    id: 'user-lg-emp',
    name: 'Lead Gen Emp One',
    email: 'emp1@leadgen.test',
    employeeId: 'ADP2001',
    role: 'SALES_MEMBER',
    isActive: true,
    designation: 'Lead Gen Specialist',
    specialization: null,
    EmployeeProfile: { department: 'Lead Generation' },
    team: { name: 'Lead Generation', teamLeader: { name: 'Lead Gen TL One', employeeId: 'ADP2000' } },
    leadingTeam: null,
  },
  {
    id: 'user-lg-tl',
    name: 'Lead Gen TL One',
    email: 'tl1@leadgen.test',
    employeeId: 'ADP2000',
    role: 'LEAD_GEN_TEAM_LEADER',
    isActive: true,
    designation: 'Lead Gen Team Leader',
    specialization: null,
    EmployeeProfile: { department: 'Lead Generation' },
    team: null,
    leadingTeam: { name: 'Lead Generation' },
  },
  {
    id: 'user-sales-emp',
    name: 'Sales Exec One',
    email: 'sales1@sales.test',
    employeeId: 'SLS100',
    role: 'SALES_MEMBER',
    isActive: true,
    designation: 'Inside Sales Specialist',
    specialization: null,
    EmployeeProfile: { department: 'Sales' },
    team: { name: 'Sales Alpha', teamLeader: { name: 'Sales TL One', employeeId: 'TL100' } },
    leadingTeam: null,
  },
]

test('Webhook keeps Lead Gen form submission unassigned and resolves attribution from DB users', async () => {
  const createdLeads = []
  const mockPrisma = {
    googleFormsLeadLog: { findUnique: async () => null, upsert: async () => ({}) },
    lead: {
      findUnique: async () => null,
      findFirst: async () => null,
      create: async ({ data }) => {
        const rec = { id: 'lead-lg-1', ...data }
        createdLeads.push(rec)
        return rec
      },
    },
    course: { findFirst: async () => null },
    user: {
      findMany: async () => DB_USERS,
      findFirst: async () => null,
      findUnique: async ({ where }) => {
        if (where.email === 'tl1@leadgen.test') {
          return {
            id: 'user-lg-tl',
            teamId: 'team-lg-1',
            role: 'LEAD_GEN_TEAM_LEADER',
            email: 'tl1@leadgen.test',
            employeeId: 'ADP2000',
            designation: 'Lead Gen Team Leader',
            specialization: null,
            team: { name: 'Lead Generation' },
          }
        }
        return null
      },
    },
  }

  const res = await processGoogleFormsWebhook(mockPrisma, {
    secret: 'pipeline-test-secret',
    body: {
      formId: 'example-form',
      submissionId: 'sub-lg-1',
      submittedBy: 'tl1@leadgen.test',
      collectedBy: 'tl1@leadgen.test',
      lead: {
        name: 'Riya Deshmukh',
        phone: '9822011223',
        email: 'riya@college.edu',
        course: 'Full Stack Web Development',
        collegeName: 'COEP',
        referralCode: 'ADP2001',
      },
    },
  })

  assert.equal(res.statusCode, 201)
  assert.equal(createdLeads.length, 1)
  assert.equal(createdLeads[0].referralCode, 'ADP2001')
  assert.equal(res.body.lead.leadGen.name, 'Lead Gen Emp One')
  assert.equal(createdLeads[0].assignedToId ?? null, null)
  assert.equal(createdLeads[0].teamId ?? null, null)
  assert.equal(createdLeads[0].assignedTo, undefined)
  assert.equal(createdLeads[0].team, undefined)
})

test('Lead Gen dashboard & feed attribute DB employees, TL link leads, and direct form leads with env config', async () => {
  const now = new Date()
  const leads = [
    {
      id: 'l-emp',
      name: 'Emp Student',
      mobile: '9000000001',
      email: null,
      collegeName: 'IITB',
      branchDepartment: 'CS',
      yearOfStudy: '3',
      referralCode: 'ADP2001',
      source: 'google_form',
      status: 'NEW',
      createdAt: now,
      courseInterested: { id: 'c1', name: 'MERN' },
    },
    {
      id: 'l-tl',
      name: 'TL Link Student',
      mobile: '9000000002',
      email: null,
      collegeName: 'VNIT',
      branchDepartment: 'IT',
      yearOfStudy: '4',
      referralCode: 'ADP2000',
      source: 'google_form',
      status: 'NEW',
      createdAt: now,
      courseInterested: { id: 'c1', name: 'MERN' },
    },
    {
      id: 'l-direct',
      name: 'Direct Form Student',
      mobile: '9000000003',
      email: null,
      collegeName: 'PICT',
      branchDepartment: 'ECE',
      yearOfStudy: '2',
      referralCode: null,
      source: 'google_form',
      status: 'NEW',
      createdAt: now,
      courseInterested: { id: 'c1', name: 'MERN' },
    },
  ]

  const mockPrisma = {
    user: { findMany: async () => DB_USERS },
    lead: {
      findMany: async ({ where }) => {
        if (JSON.stringify(where).includes('"referralCode":null')) {
          return leads.filter(l => l.source === 'google_form' && l.referralCode === null)
        }
        return leads
      },
    },
  }

  const empDash = await getLeadGenDashboard(mockPrisma, { employeeId: 'ADP2001', email: 'emp1@leadgen.test' }, {})
  assert.equal(empDash.config.dailyTarget, 40)
  assert.equal(empDash.config.monthlyTarget, 1200)
  assert.equal(empDash.config.referralEntryParam, 'entry.612394456')
  assert.equal(empDash.isIndividualEmployee, true)
  assert.equal(empDash.currentEmployee.stats.dailyTarget, 40)
  assert.equal(empDash.currentEmployee.stats.todayCount, 1)
  assert.equal(empDash.myRecentLeads.length, 1)
  assert.equal(empDash.myRecentLeads[0].id, 'l-emp')

  const tlDash = await getLeadGenDashboard(mockPrisma, { employeeId: 'ADP2000', role: 'LEAD_GEN_TEAM_LEADER' }, {})
  assert.equal(tlDash.isIndividualEmployee, false)
  assert.equal(tlDash.teamLeader.name, 'Lead Gen TL One')
  assert.equal(tlDash.teamLeader.stats.todayCount, 1)
  assert.equal(tlDash.summary.todayLeads, 3)
  assert.equal(tlDash.summary.directFormLeads, 1)
  assert.equal(tlDash.recentLeads.length, 3)

  const directOnly = await getLeadGenLeads(mockPrisma, { role: 'LEAD_GEN_TEAM_LEADER' }, { employeeCode: '__direct__' })
  assert.equal(directOnly.leads.length, 1)
  assert.equal(directOnly.leads[0].id, 'l-direct')
})

test('Manager filters out Lead Gen & non-sales TLs by DB attributes and assigns leads to Sales TLs', async () => {
  const allTeamsRows = [
    {
      teamId: 'team-sales-1',
      teamName: 'Sales Alpha',
      managerId: null,
      id: 'tl-sales-1',
      name: 'Rohan Sales TL',
      email: 'rohan@adyapan.com',
      mobile: '9999999991',
      role: 'TEAM_LEADER',
      employeeId: 'TL001',
      designation: 'Sales Team Leader',
      department: 'Sales',
      joiningDate: null,
    },
    {
      teamId: 'team-lg-1',
      teamName: 'Lead Generation',
      managerId: null,
      id: 'tl-lg-1',
      name: 'Lead Gen TL One',
      email: 'tl1@leadgen.test',
      mobile: '9999999992',
      role: 'LEAD_GEN_TEAM_LEADER',
      employeeId: 'ADP2000',
      designation: 'Lead Gen TL',
      department: 'Lead Generation',
      joiningDate: null,
    },
  ]

  let assignedUpdatePayload = null
  const mockPrisma = {
    $queryRawUnsafe: async (sql) => {
      if (sql.includes('WHERE t."managerId" = $1')) return []
      if (sql.includes('FROM "Team" t JOIN "User" u')) return allTeamsRows
      return []
    },
    user: { findMany: async () => DB_USERS },
    team: {
      findFirst: async ({ where }) => {
        if (where.teamLeaderId === 'tl-sales-1') {
          return {
            id: 'team-sales-1',
            name: 'Sales Alpha',
            managerId: null,
            teamLeader: { ...allTeamsRows[0], EmployeeProfile: { department: 'Sales' } },
          }
        }
        if (where.teamLeaderId === 'tl-lg-1') {
          return {
            id: 'team-lg-1',
            name: 'Lead Generation',
            managerId: null,
            teamLeader: { ...allTeamsRows[1], EmployeeProfile: { department: 'Lead Generation' } },
          }
        }
        return null
      },
      count: async () => 0,
    },
    lead: {
      findMany: async () => [],
      updateMany: async (args) => {
        assignedUpdatePayload = args
        return { count: args.where.id.in.length }
      },
    },
  }

  const managerActor = { id: 'mgr-1', role: 'MANAGER' }
  const tlResp = await getManagerTeamLeaders(mockPrisma, managerActor)
  assert.equal(tlResp.teamLeaders.length, 1)
  assert.equal(tlResp.teamLeaders[0].id, 'tl-sales-1')

  await assert.rejects(
    () => assignLeadsToTeamLeader(mockPrisma, managerActor, { leadIds: ['lead-1'], teamLeaderId: 'tl-lg-1' }),
    /Sales Team Leaders/,
  )

  const assignResp = await assignLeadsToTeamLeader(mockPrisma, managerActor, { leadIds: ['lead-1', 'lead-2'], teamLeaderId: 'tl-sales-1' })
  assert.equal(assignResp.success, true)
  assert.equal(assignResp.assignedCount, 2)
  assert.equal(assignedUpdatePayload.data.teamId, 'team-sales-1')
  assert.equal(assignedUpdatePayload.data.assignedToId, 'tl-sales-1')

  const mgrLeads = await getManagerLeads(mockPrisma, managerActor, {})
  assert.equal(mgrLeads.success, true)
  assert.equal(mgrLeads.leadGenList.length, 2)
})

test('Sales Leads & Admin Dashboard enrich DB Lead Gen attribution without hardcoded lists or 10-day cutoff', async () => {
  const oldLead = {
    id: 'old-lead-1',
    name: 'Old Student',
    mobile: '9888888888',
    email: 'old@example.com',
    referralCode: 'ADP2001',
    source: 'google_form',
    status: 'NEW',
    collegeName: 'BITS',
    assignedToId: 'user-sales-emp',
    teamId: null,
    createdAt: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000),
    assignedTo: { id: 'user-sales-emp', name: 'Sales Exec One' },
    courseInterested: { id: 'c1', name: 'Data Science' },
    team: { id: 't1', teamLeader: { id: 'tl1', name: 'Sales TL' } },
  }

  let capturedSalesWhere = null
  const mockPrisma = {
    lead: {
      findMany: async (args) => {
        capturedSalesWhere = args.where
        return [oldLead]
      },
      count: async () => 5,
    },
    enrollment: {
      aggregate: async () => ({ _sum: { paidAmount: 0, pendingAmount: 0 } }),
      findMany: async () => [],
      groupBy: async () => [],
    },
    sale: { count: async () => 0 },
    user: { count: async () => 3, findMany: async () => DB_USERS },
    team: { findMany: async () => [] },
    course: { findMany: async () => [] },
    payment: { findMany: async () => [] },
  }

  const salesRes = await getSalesLeads(mockPrisma, 'user-sales-emp', null)
  assert.equal(capturedSalesWhere.createdAt, undefined)
  assert.equal(salesRes.leads.length, 1)
  assert.equal(salesRes.leads[0].leadGen.code, 'ADP2001')
  assert.equal(salesRes.leads[0].leadGen.name, 'Lead Gen Emp One')

  const adminDash = await getAdminDashboard(mockPrisma)
  assert.equal(adminDash.summary.unassignedLeads, 5)
  assert.equal(adminDash.summary.googleFormsLeads, 5)
  assert.equal(adminDash.recentIncomingLeads[0].leadGen.code, 'ADP2001')
})

test('Mock store supports offline pipeline flow: add -> assign to Sales TL -> assign to Sales Member', () => {
  assert.equal(isDbConnectionError({ code: 'P1010', message: 'User was denied access' }), true)
  const created = addMockLead({ name: 'Offline Pipeline Lead', mobile: '9111122223', referralCode: 'LG_EMP01' })
  assert.equal(created.assignedToId, null)
  assert.equal(created.leadGen.code, 'LG_EMP01')

  const tlRes = assignMockLeads([created.id], 'mock-lead-01')
  assert.equal(tlRes.count, 1)

  const empRes = assignMockLeadsToMember({ id: 'mock-lead-01' }, [created.id], 'mock-emp-01')
  assert.equal(empRes.success, true)
  assert.equal(empRes.updatedCount, 1)

  const updated = getMockLeads().find(l => l.id === created.id)
  assert.equal(updated.assignedToId, 'mock-emp-01')
  assert.equal(updated.teamId, 'mock-team-01')
})
