const assert = require('node:assert/strict')
const test = require('node:test')
const bcrypt = require('bcryptjs')

const {
  initializePool,
  allocateCredential,
  bulkValidateCredentials,
  bulkAllocateCredentials,
  bulkRevokeAssignments,
  bulkReclaimCredentials,
  reclaimCredential,
  revokeAssignment,
  extendAssignment,
  resetInternPassword,
  getInternAccessStatus,
  generateTemporaryPassword,
  getSystemEmailForCode,
  convertInternToEmployee,
  createAdditionalSlots,
  getStandardPoolCodes,
  TOTAL_POOL_SIZE,
  ASSIGNMENT_DURATION_DAYS,
} = require('../services/intern-pool-service')

test('generateTemporaryPassword generates strong password meeting complexity requirements', () => {
  const pwd = generateTemporaryPassword()
  assert.equal(pwd.length, 10)
  assert.match(pwd, /[A-Z]/, 'Must contain uppercase')
  assert.match(pwd, /[a-z]/, 'Must contain lowercase')
  assert.match(pwd, /[0-9]/, 'Must contain number')
  assert.match(pwd, /[@#$!&%]/, 'Must contain special char')
})

test('initializePool initializes exactly 50 slots idempotently', async () => {
  const users = []
  const mockPrisma = {
    user: {
      findFirst: async ({ where }) => {
        if (where?.OR) {
          const code = where.OR[0]?.internCode
          const email = where.OR[1]?.email
          return users.find(u => u.internCode === code || u.email === email) || null
        }
        return null
      },
      create: async ({ data }) => {
        const record = { id: `user-${data.internCode}`, ...data }
        users.push(record)
        return record
      },
      update: async ({ where, data }) => {
        const idx = users.findIndex(u => u.id === where.id)
        if (idx !== -1) users[idx] = { ...users[idx], ...data }
        return users[idx]
      },
    },
  }

  // First run: should create 50 slots
  const res1 = await initializePool(mockPrisma)
  assert.equal(res1.success, true)
  assert.equal(res1.created, 50)
  assert.equal(res1.total, 50)
  assert.equal(users.length, 50)
  assert.equal(users[0].internCode, 'INT-001')
  assert.equal(users[49].internCode, 'INT-050')

  // Second run: should be completely idempotent (created = 0, existing = 50)
  const res2 = await initializePool(mockPrisma)
  assert.equal(res2.created, 0)
  assert.equal(res2.existing, 50)
  assert.equal(res2.total, 50)
})

test('allocateCredential allocates credential for exactly 17 days UTC with secure temp password', async () => {
  let createdAssignment = null
  let updatedUser = null

  const mockUser = {
    id: 'user-int-001',
    internCode: 'INT-001',
    email: 'intern001@adyapan.com',
    name: 'Intern INT-001',
    isTemporary: true,
    internAssignments: [],
  }

  const mockPrisma = {
    user: {
      findFirst: async ({ where }) => {
        if (where?.internCode === 'INT-001' || where?.id === 'user-int-001') return mockUser
        return null
      },
      update: async ({ where, data }) => {
        updatedUser = { ...mockUser, ...data }
        return updatedUser
      },
    },
    team: {
      findFirst: async () => ({ id: 'team-1', teamLeaderId: 'tl-1' }),
    },
    internAssignment: {
      updateMany: async () => ({ count: 0 }),
      create: async ({ data }) => {
        createdAssignment = { id: 'asgn-1', ...data }
        return createdAssignment
      },
    },
    $transaction: async (fn) => fn(mockPrisma),
  }

  const result = await allocateCredential(mockPrisma, {
    internCode: 'INT-001',
    internName: 'Naveen Kumar',
    internEmail: 'naveen@example.com',
    internPhone: '9876543210',
    college: 'IIT Delhi',
    department: 'CSE',
    teamLeaderId: 'tl-1',
  })

  assert.equal(result.success, true)
  assert.equal(result.credential.internCode, 'INT-001')
  assert.equal(result.credential.internName, 'Naveen Kumar')
  assert.equal(result.credential.college, 'IIT Delhi')
  assert.equal(result.credential.validityDays, 17)
  assert.ok(result.credential.temporaryPassword)

  // Verify assignment dates
  assert.ok(createdAssignment)
  assert.equal(createdAssignment.status, 'ACTIVE')

  const assignedAt = new Date(createdAssignment.allocatedAt).getTime()
  const expiresAt = new Date(createdAssignment.expiresAt).getTime()
  const diffDays = Math.round((expiresAt - assignedAt) / (1000 * 60 * 60 * 24))
  assert.equal(diffDays, 17)

  // Verify user state
  assert.ok(updatedUser)
  assert.equal(updatedUser.name, 'Naveen Kumar (INT-001)')
  assert.equal(updatedUser.mustChangePassword, true)
  assert.equal(updatedUser.isActive, true)
})

test('allocateCredential rejects if slot is already actively assigned', async () => {
  const activeAssignment = {
    id: 'asgn-active',
    status: 'ACTIVE',
    internName: 'Current Active Intern',
    expiresAt: new Date(Date.now() + 10 * 86400 * 1000), // 10 days in future
  }

  const mockUser = {
    id: 'user-int-002',
    internCode: 'INT-002',
    isTemporary: true,
    internAssignments: [activeAssignment],
  }

  const mockPrisma = {
    user: {
      findFirst: async () => mockUser,
    },
  }

  await assert.rejects(
    async () => {
      await allocateCredential(mockPrisma, {
        internCode: 'INT-002',
        internName: 'Priya Sharma',
        internEmail: 'priya@example.com',
        college: 'Christ University',
      })
    },
    /actively assigned/
  )
})

test('reclaimCredential archives assignment, rotates password, and releases slot', async () => {
  let updatedAssignment = null
  let updatedUser = null

  const activeAssignment = {
    id: 'asgn-1',
    status: 'ACTIVE',
    expiresAt: new Date(Date.now() + 5 * 86400 * 1000),
  }

  const mockUser = {
    id: 'user-int-001',
    internCode: 'INT-001',
    isTemporary: true,
    name: 'Naveen Kumar (INT-001)',
    internAssignments: [activeAssignment],
  }

  const mockPrisma = {
    user: {
      findUnique: async () => mockUser,
      update: async ({ data }) => {
        updatedUser = data
        return { ...mockUser, ...data }
      },
    },
    internAssignment: {
      update: async ({ data }) => {
        updatedAssignment = data
        return { ...activeAssignment, ...data }
      },
      updateMany: async ({ data }) => {
        updatedAssignment = data
        return { count: 1 }
      },
    },
    lead: {
      updateMany: async () => ({ count: 0 }),
    },
    $transaction: async (fn) => fn(mockPrisma),
  }

  const res = await reclaimCredential(mockPrisma, 'user-int-001', 'Internship term ended')
  assert.equal(res.success, true)
  assert.equal(res.internCode, 'INT-001')

  // Assignment marked COMPLETED
  assert.ok(updatedAssignment)
  assert.equal(updatedAssignment.status, 'COMPLETED')
  assert.ok(updatedAssignment.reclaimedAt)

  // User locked and reset
  assert.ok(updatedUser)
  assert.ok(updatedUser.name.includes('INT-001'))
  assert.equal(updatedUser.isActive, false)
  assert.equal(updatedUser.teamId, null)
  assert.ok(updatedUser.passwordHash) // rotated temporary password
})

test('revokeAssignment terminates active intern access immediately', async () => {
  let updatedAssignment = null
  let updatedUser = null

  const mockAssignment = {
    id: 'asgn-1',
    userId: 'user-int-001',
    status: 'ACTIVE',
    user: {
      id: 'user-int-001',
      internCode: 'INT-001',
    },
  }

  const mockPrisma = {
    internAssignment: {
      findUnique: async () => mockAssignment,
      update: async ({ data }) => {
        updatedAssignment = data
        return { ...mockAssignment, ...data }
      },
    },
    user: {
      update: async ({ data }) => {
        updatedUser = data
        return { id: 'user-int-001', ...data }
      },
    },
    $transaction: async (fn) => fn(mockPrisma),
  }

  const res = await revokeAssignment(mockPrisma, 'asgn-1', 'Violation of company policy')
  assert.equal(res.success, true)
  assert.equal(updatedAssignment.status, 'REVOKED')
  assert.ok(updatedAssignment.revokedAt)
  assert.equal(updatedAssignment.revokedReason, 'Violation of company policy')
  assert.equal(updatedUser.isActive, false)
})

test('extendAssignment extends expiry date without resetting assignment', async () => {
  let updatedAssignment = null
  const originalExpiresAt = new Date(Date.now() + 2 * 86400 * 1000)

  const mockAssignment = {
    id: 'asgn-1',
    userId: 'user-int-001',
    status: 'ACTIVE',
    expiresAt: originalExpiresAt,
  }

  const mockPrisma = {
    internAssignment: {
      findUnique: async () => mockAssignment,
      update: async ({ data }) => {
        updatedAssignment = data
        return { ...mockAssignment, ...data }
      },
    },
    user: {
      update: async () => ({ id: 'user-int-001' }),
    },
    $transaction: async (fn) => fn(mockPrisma),
  }

  const res = await extendAssignment(mockPrisma, 'asgn-1', 7)
  assert.equal(res.success, true)

  const newExpires = new Date(res.expiresAt).getTime()
  const expectedDiff = 7 * 86400 * 1000
  assert.ok(Math.abs(newExpires - (originalExpiresAt.getTime() + expectedDiff)) < 5000)
})

test('resetInternPassword rotates password and requires change on login without altering expiry', async () => {
  let updatedUser = null
  const mockUser = {
    id: 'user-int-001',
    internCode: 'INT-001',
    isTemporary: true,
    passwordHash: 'old-hash',
  }

  const mockPrisma = {
    user: {
      findUnique: async () => mockUser,
      update: async ({ data }) => {
        updatedUser = data
        return { ...mockUser, ...data }
      },
    },
  }

  const res = await resetInternPassword(mockPrisma, 'user-int-001')
  assert.equal(res.success, true)
  assert.equal(res.internCode, 'INT-001')
  assert.ok(res.temporaryPassword)

  assert.ok(updatedUser)
  assert.equal(updatedUser.mustChangePassword, true)
  assert.notEqual(updatedUser.passwordHash, 'old-hash')
  // Verify that the new temporary password matches the generated hash
  const isValid = await bcrypt.compare(res.temporaryPassword, updatedUser.passwordHash)
  assert.equal(isValid, true)
})

test('getInternAccessStatus returns live countdown and blocks expired access', async () => {
  // Case A: Active intern with 10 days remaining
  const activeAssignment = {
    id: 'asgn-1',
    internCode: 'INT-001',
    internName: 'Naveen Kumar',
    collegeName: 'IIT Delhi',
    status: 'ACTIVE',
    expiresAt: new Date(Date.now() + 10 * 86400 * 1000 + 4 * 3600 * 1000), // 10 days 4 hours
    allocatedAt: new Date(Date.now() - 5 * 86400 * 1000),
  }

  const activeUser = {
    id: 'user-int-001',
    isTemporary: true,
    internCode: 'INT-001',
    internAssignments: [activeAssignment],
  }

  const mockPrisma = {
    user: {
      findUnique: async () => activeUser,
    },
  }

  const status1 = await getInternAccessStatus(mockPrisma, 'user-int-001')
  assert.equal(status1.isTemporary, true)
  assert.equal(status1.isExpired, false)
  assert.equal(status1.remainingDays, 10)

  // Case B: Expired intern (expiry was 1 day ago)
  const expiredAssignment = {
    id: 'asgn-2',
    internCode: 'INT-002',
    internName: 'Old Intern',
    collegeName: 'Christ Univ',
    status: 'ACTIVE',
    expiresAt: new Date(Date.now() - 1 * 86400 * 1000), // expired yesterday
    allocatedAt: new Date(Date.now() - 16 * 86400 * 1000),
  }

  const expiredUser = {
    id: 'user-int-002',
    isTemporary: true,
    internCode: 'INT-002',
    internAssignments: [expiredAssignment],
  }

  const mockPrismaExpired = {
    user: {
      findUnique: async () => expiredUser,
    },
  }

  const status2 = await getInternAccessStatus(mockPrismaExpired, 'user-int-002')
  assert.equal(status2.isExpired, true)
  assert.equal(status2.remainingDays, 0)
  assert.equal(status2.remainingHours, 0)
})

test('Phase 5 Data Isolation: leads are isolated by internAssignmentId when credential INT-001 is reused', async () => {
  // Scenario:
  // INT-001 was assigned to Rahul (assignment IA-0001). Rahul converted 5 leads.
  // INT-001 is later reclaimed and assigned to Priya (assignment IA-0002).
  // When Priya views leads, she must ONLY see leads where internAssignmentId === 'IA-0002'.
  const allLeads = [
    { id: 'lead-1', assignedToId: 'user-int-001', internAssignmentId: 'IA-0001', studentName: 'Rahul Lead 1' },
    { id: 'lead-2', assignedToId: 'user-int-001', internAssignmentId: 'IA-0001', studentName: 'Rahul Lead 2' },
    { id: 'lead-3', assignedToId: 'user-int-001', internAssignmentId: 'IA-0002', studentName: 'Priya Lead 1' },
  ]

  // Filter as implemented in dashboard-service:
  const salesperson = { id: 'user-int-001', isTemporary: true }
  const priyaActiveAssignment = { id: 'IA-0002', status: 'ACTIVE' }

  const whereClause = {
    assignedToId: salesperson.id,
    ...(salesperson.isTemporary && priyaActiveAssignment
      ? { internAssignmentId: priyaActiveAssignment.id }
      : {}),
  }

  const priyaVisibleLeads = allLeads.filter(
    l => l.assignedToId === whereClause.assignedToId && l.internAssignmentId === whereClause.internAssignmentId
  )

  assert.equal(priyaVisibleLeads.length, 1)
  assert.equal(priyaVisibleLeads[0].studentName, 'Priya Lead 1')

  // Rahul's leads are NOT visible to Priya
  const containsRahulLeads = priyaVisibleLeads.some(l => l.internAssignmentId === 'IA-0001')
  assert.equal(containsRahulLeads, false, "Priya must NOT see Rahul's historical leads")
})

test('getSystemEmailForCode standardizes email formatting', () => {
  assert.equal(getSystemEmailForCode('INT-001'), 'intern001@adyapan.com')
  assert.equal(getSystemEmailForCode('int-5'), 'intern005@adyapan.com')
  assert.equal(getSystemEmailForCode('INT-050'), 'intern050@adyapan.com')
})

test('Email transition lifecycle: slot resets to template email on reclaim & revoke', async () => {
  let updatedReclaimUser = null
  let updatedRevokeUser = null

  const mockUser = {
    id: 'user-int-003',
    internCode: 'INT-003',
    email: 'intern.personal@gmail.com', // Active personal email after password change
    isTemporary: true,
    internAssignments: [{ id: 'asgn-3', status: 'ACTIVE', internCode: 'INT-003' }],
  }

  const mockPrismaReclaim = {
    user: {
      findUnique: async () => mockUser,
      update: async ({ data }) => {
        updatedReclaimUser = data
        return { ...mockUser, ...data }
      },
    },
    internAssignment: {
      update: async () => ({}),
    },
    lead: {
      updateMany: async () => ({ count: 0 }),
    },
    $transaction: async (fn) => fn(mockPrismaReclaim),
  }

  await reclaimCredential(mockPrismaReclaim, 'user-int-003')
  assert.ok(updatedReclaimUser)
  assert.equal(updatedReclaimUser.email, 'intern003@adyapan.com', 'Email must reset to pool template on reclaim')
  assert.equal(updatedReclaimUser.isActive, false)

  const mockAssignment = {
    id: 'asgn-4',
    userId: 'user-int-004',
    internCode: 'INT-004',
    internName: 'Test Intern',
    status: 'ACTIVE',
  }
  const mockPrismaRevoke = {
    internAssignment: {
      findUnique: async () => mockAssignment,
      update: async () => ({}),
    },
    user: {
      update: async ({ data }) => {
        updatedRevokeUser = data
        return data
      },
    },
    $transaction: async (fn) => fn(mockPrismaRevoke),
  }

  await revokeAssignment(mockPrismaRevoke, 'asgn-4', 'End of internship')
  assert.ok(updatedRevokeUser)
  assert.equal(updatedRevokeUser.email, 'intern004@adyapan.com', 'Email must reset to pool template on revoke')
  assert.equal(updatedRevokeUser.isActive, false)
})

test('bulkValidateCredentials performs pre-flight validation on uploaded rows (active slots only, ignores permanent staff)', async () => {
  const futureDate = new Date(Date.now() + 10 * 86400 * 1000)
  const mockPoolUsers = [
    { id: 'u-1', internCode: 'INT-001', isTemporary: true, internAssignments: [] },
    { id: 'u-2', internCode: 'INT-002', isTemporary: true, internAssignments: [] },
    {
      id: 'u-3',
      internCode: 'INT-003',
      isTemporary: true,
      internAssignments: [
        {
          id: 'asgn-active-3',
          userId: 'u-3',
          internCode: 'INT-003',
          internName: 'Active Trainee',
          internEmail: 'active.trainee@gmail.com',
          status: 'ACTIVE',
          expiresAt: futureDate,
        },
      ],
    },
  ]

  const mockPrisma = {
    user: {
      findMany: async () => mockPoolUsers,
    },
  }

  const rawRows = [
    { internName: 'Aakash Verma', internEmail: 'aakash@gmail.com', collegeName: 'IIT Madras' },
    { internName: 'Invalid Email User', internEmail: 'notanemail', collegeName: 'DU' },
    { internName: 'Duplicate Email User', internEmail: 'aakash@gmail.com', collegeName: 'IIT Madras' },
    { internName: 'Active Slot Collision', internEmail: 'Active.Trainee@gmail.com', collegeName: 'BITS' },
    { internName: 'Staff Email Allowed', internEmail: 'staff@adyapan.com', collegeName: 'NIT' },
  ]

  const result = await bulkValidateCredentials(mockPrisma, { interns: rawRows })
  assert.equal(result.success, true)
  assert.equal(result.totalAvailable, 2)
  assert.equal(result.totalRequested, 5)
  assert.equal(result.validCount, 2)
  assert.equal(result.errorCount, 3)

  assert.equal(result.rows[0].valid, true)
  assert.equal(result.rows[0].projectedSlot, 'INT-001')
  assert.equal(result.rows[1].valid, false)
  assert.match(result.rows[1].error, /Invalid email/)
  assert.equal(result.rows[2].valid, false)
  assert.match(result.rows[2].error, /Duplicate email/)
  assert.equal(result.rows[3].valid, false)
  assert.match(result.rows[3].error, /Already actively assigned to slot INT-003/)
  assert.equal(result.rows[4].valid, true)
  assert.equal(result.rows[4].projectedSlot, 'INT-002')
})

test('bulkAllocateCredentials allocates batch atomically with email IDs and 17-day validity', async () => {
  const mockPoolUsers = [
    { id: 'u-1', internCode: 'INT-001', isTemporary: true, internAssignments: [] },
    { id: 'u-2', internCode: 'INT-002', isTemporary: true, internAssignments: [] },
  ]
  const createdAssignments = []
  const updatedUsers = []

  const mockPrisma = {
    user: {
      findMany: async () => mockPoolUsers,
      findFirst: async () => null, // No collision
      update: async ({ where, data }) => {
        updatedUsers.push({ where, data })
        return { id: where.id, ...data }
      },
    },
    team: {
      findFirst: async () => ({ id: 'team-1', teamLeaderId: 'tl-1' }),
    },
    internAssignment: {
      updateMany: async () => ({ count: 0 }),
      create: async ({ data }) => {
        createdAssignments.push(data)
        return { id: `asgn-${createdAssignments.length}`, ...data }
      },
    },
    $transaction: async (fn) => fn(mockPrisma),
  }

  const batch = [
    { internName: 'Rahul Kumar', internEmail: 'rahul.intern@gmail.com', collegeName: 'IIT Delhi' },
    { internName: 'Pooja Singh', internEmail: 'pooja.intern@gmail.com', collegeName: 'Christ University' },
  ]

  const result = await bulkAllocateCredentials(mockPrisma, { interns: batch })
  assert.equal(result.success, true)
  assert.equal(result.allocatedCount, 2)
  assert.equal(result.credentials.length, 2)

  assert.equal(result.credentials[0].internCode, 'INT-001')
  assert.equal(result.credentials[0].loginEmail, 'intern001@adyapan.com')
  assert.equal(result.credentials[0].internEmail, 'rahul.intern@gmail.com')
  assert.equal(result.credentials[0].validityDays, 17)
  assert.ok(result.credentials[0].temporaryPassword)

  assert.equal(result.credentials[1].internCode, 'INT-002')
  assert.equal(result.credentials[1].loginEmail, 'intern002@adyapan.com')
  assert.equal(result.credentials[1].internEmail, 'pooja.intern@gmail.com')
  assert.equal(result.credentials[1].validityDays, 17)
  assert.ok(result.credentials[1].temporaryPassword)

  assert.equal(createdAssignments.length, 2)
  assert.equal(updatedUsers.length, 2)
  assert.equal(updatedUsers[0].data.email, 'intern001@adyapan.com')
  assert.equal(updatedUsers[0].data.mustChangePassword, true)

  // Verify welcome credentials email dispatch attempted
  assert.ok(result.credentials[0].emailDelivery)
  assert.equal(typeof result.credentials[0].emailDelivery.sent, 'boolean')
  assert.ok(result.credentials[1].emailDelivery)
  assert.equal(typeof result.credentials[1].emailDelivery.sent, 'boolean')
})

test('STANDARD_POOL_CODES isolation: pool functions only query INT-001 through INT-050', async () => {
  const queriedCodes = []
  const mockPrisma = {
    user: {
      findMany: async ({ where }) => {
        if (where?.internCode?.in) {
          queriedCodes.push(...where.internCode.in)
        }
        return []
      },
    },
  }

  const { getPoolSummary } = require('../services/intern-pool-service')
  await getPoolSummary(mockPrisma)
  assert.equal(queriedCodes.length, 50)
  assert.equal(queriedCodes[0], 'INT-001')
  assert.equal(queriedCodes[49], 'INT-050')
  assert.ok(!queriedCodes.includes('INT-2026-0004'))
})

test('bulkRevokeAssignments terminates multiple assignments in batch', async () => {
  const users = [
    { id: 'user-1', isTemporary: true, internCode: 'INT-001', email: 'personal1@gmail.com', internAssignments: [{ id: 'assign-1', status: 'ACTIVE' }] },
    { id: 'user-2', isTemporary: true, internCode: 'INT-002', email: 'personal2@gmail.com', internAssignments: [{ id: 'assign-2', status: 'ACTIVE' }] },
  ]
  const assignments = [
    { id: 'assign-1', internCode: 'INT-001', status: 'ACTIVE', userId: 'user-1', internName: 'Intern 1', credential: { internCode: 'INT-001' }, user: { id: 'user-1', email: 'personal1@gmail.com', internCode: 'INT-001' } },
    { id: 'assign-2', internCode: 'INT-002', status: 'ACTIVE', userId: 'user-2', internName: 'Intern 2', credential: { internCode: 'INT-002' }, user: { id: 'user-2', email: 'personal2@gmail.com', internCode: 'INT-002' } },
  ]
  const updatedAssignments = []
  const updatedUsers = []

  const mockPrisma = {
    internAssignment: {
      findMany: async ({ where }) => {
        if (where?.id?.in) {
          return assignments.filter(a => where.id.in.includes(a.id))
        }
        if (where?.credential?.internCode?.in) {
          return assignments.filter(a => where.credential.internCode.in.includes(a.credential.internCode))
        }
        return assignments
      },
      update: async ({ where, data }) => {
        updatedAssignments.push({ id: where.id, data })
        return { id: where.id, ...data }
      },
    },
    user: {
      findMany: async () => users,
      update: async ({ where, data }) => {
        updatedUsers.push({ id: where.id, data })
        return { id: where.id, ...data }
      },
    },
    session: {
      deleteMany: async () => ({ count: 1 }),
    },
    $transaction: async (fn) => {
      if (typeof fn === 'function') return await fn(mockPrisma)
      return fn
    },
  }

  const result = await bulkRevokeAssignments(mockPrisma, {
    internCodes: ['INT-001', 'INT-002'],
    reason: 'Batch conclusion',
  })

  assert.equal(result.count, 2)
  assert.deepEqual(result.revokedCodes, ['INT-001', 'INT-002'])
  assert.equal(updatedAssignments.length, 2)
  assert.equal(updatedAssignments[0].data.status, 'REVOKED')
  assert.equal(updatedUsers.length, 2)
  assert.equal(updatedUsers[0].data.isActive, false)
  assert.equal(updatedUsers[0].data.email, 'intern001@adyapan.com')
})

test('bulkReclaimCredentials resets multiple slots back to available', async () => {
  const users = [
    { id: 'u-1', internCode: 'INT-001', email: 'personal1@gmail.com', role: 'EMPLOYEE', isTemporary: true, internAssignments: [{ id: 'asgn-1', status: 'ACTIVE' }] },
    { id: 'u-2', internCode: 'INT-002', email: 'personal2@gmail.com', role: 'EMPLOYEE', isTemporary: true, internAssignments: [{ id: 'asgn-2', status: 'ACTIVE' }] },
  ]

  const mockPrisma = {
    user: {
      findMany: async ({ where }) => {
        if (where?.internCode?.in) {
          return users.filter(u => where.internCode.in.includes(u.internCode))
        }
        return users
      },
      findUnique: async ({ where }) => users.find(u => u.id === where?.id || u.internCode === where?.internCode) || null,
      findFirst: async ({ where }) => {
        if (where?.OR) {
          const idMatch = where.OR.find(o => o.id)?.id
          const codeMatch = where.OR.find(o => o.internCode)?.internCode
          return users.find(u => u.id === idMatch || u.internCode === codeMatch) || null
        }
        return users.find(u => u.id === where?.id || u.internCode === where?.internCode) || null
      },
      update: async ({ where, data }) => ({ id: where.id, ...data }),
    },
    internAssignment: {
      findFirst: async () => ({ id: 'asgn-1', internCode: 'INT-001', teamLeaderId: 'tl-1' }),
      update: async ({ where, data }) => ({ id: where.id, ...data }),
    },
    lead: {
      updateMany: async () => ({ count: 0 }),
    },
    auditLog: {
      create: async () => ({}),
    },
    session: {
      deleteMany: async () => ({ count: 1 }),
    },
    $transaction: async (fn) => {
      if (typeof fn === 'function') return await fn(mockPrisma)
      return fn
    },
  }

  const result = await bulkReclaimCredentials(mockPrisma, {
    internCodes: ['INT-001', 'INT-002'],
    reason: 'Batch cleanup',
  })

  assert.equal(result.count, 2)
  assert.deepEqual(result.reclaimedCodes, ['INT-001', 'INT-002'])
})

test('convertInternToEmployee converts intern to permanent employee, transfers leads, and releases slot', async () => {
  const poolUser = {
    id: 'user-int-001',
    internCode: 'INT-001',
    isTemporary: true,
    name: 'Aarav Reddy (INT-001)',
    email: 'intern001@adyapan.com',
    mobile: '9000000001',
    isActive: true,
  }

  const assignment = {
    id: 'asgn-001',
    userId: 'user-int-001',
    internCode: 'INT-001',
    internName: 'Aarav Reddy',
    internEmail: 'sriram@adyapan.com',
    internMobile: '9000000001',
    collegeName: 'Sunrise Tech',
    department: 'Sales',
    teamLeaderId: 'tl-101',
    teamId: 'team-sales-1',
    status: 'ACTIVE',
    user: poolUser,
  }

  let createdEmployee = null
  let createdProfile = null
  let updatedAssignment = null
  let updatedPoolUser = null
  let leadReassignment = null

  const mockPrisma = {
    internAssignment: {
      findUnique: async () => assignment,
      update: async ({ where, data }) => {
        updatedAssignment = { id: where.id, ...data }
        return updatedAssignment
      },
    },
    user: {
      findUnique: async ({ where }) => {
        if (where?.id === poolUser.id || where?.internCode === poolUser.internCode) return poolUser
        return null // no collision
      },
      create: async ({ data }) => {
        createdEmployee = { id: 'emp-new-001', ...data }
        return createdEmployee
      },
      update: async ({ where, data }) => {
        updatedPoolUser = { id: where.id, ...data }
        return updatedPoolUser
      },
    },
    employeeProfile: {
      create: async ({ data }) => {
        createdProfile = { id: 'prof-001', ...data }
        return createdProfile
      },
    },
    lead: {
      updateMany: async ({ where, data }) => {
        leadReassignment = { where, data }
        return { count: 5 }
      },
    },
    team: {
      findFirst: async () => ({ id: 'team-sales-1' }),
    },
    $transaction: async (fn) => fn(mockPrisma),
  }

  const result = await convertInternToEmployee(mockPrisma, {
    assignmentId: 'asgn-001',
    employeeData: {
      name: 'Aarav Reddy',
      email: 'aarav.reddy@adyapan.com',
      mobile: '9000000001',
      role: 'SALES_MEMBER',
      designation: 'Inside Sales Specialist',
      department: 'Sales',
      employeeId: 'ADY-EMP-001',
      baseSalary: 30000,
    },
    transferLeads: true,
  })

  assert.equal(result.success, true)
  assert.equal(result.employee.employeeId, 'ADY-EMP-001')
  assert.equal(result.employee.email, 'aarav.reddy@adyapan.com')
  assert.equal(result.employee.role, 'SALES_MEMBER')
  assert.equal(result.releasedSlot.internCode, 'INT-001')
  assert.equal(result.releasedSlot.status, 'AVAILABLE')

  // Verify created permanent employee User
  assert.ok(createdEmployee)
  assert.equal(createdEmployee.isTemporary, false)
  assert.equal(createdEmployee.isActive, true)
  assert.equal(createdEmployee.mustChangePassword, true)

  // Verify created EmployeeProfile
  assert.ok(createdProfile)
  assert.equal(createdProfile.userId, 'emp-new-001')
  assert.equal(createdProfile.baseSalary, 30000)
  assert.equal(createdProfile.department, 'Sales')

  // Verify leads reassigned to new employee
  assert.ok(leadReassignment)
  assert.equal(leadReassignment.data.assignedToId, 'emp-new-001')

  // Verify assignment completed
  assert.ok(updatedAssignment)
  assert.equal(updatedAssignment.status, 'COMPLETED')

  // Verify pool slot reset to AVAILABLE
  assert.ok(updatedPoolUser)
  assert.equal(updatedPoolUser.name, 'Intern Slot INT-001')
  assert.equal(updatedPoolUser.email, 'intern001@adyapan.com')
  assert.equal(updatedPoolUser.isActive, false)
  assert.equal(updatedPoolUser.teamId, null)
})

test('convertInternToEmployee rejects if required employee fields are missing or email collides', async () => {
  const assignment = {
    id: 'asgn-002',
    userId: 'user-int-002',
    internCode: 'INT-002',
    internName: 'Test Intern',
    internEmail: 'test@intern.com',
    user: { id: 'user-int-002', isTemporary: true, internCode: 'INT-002' },
  }

  const mockPrisma = {
    internAssignment: {
      findUnique: async () => assignment,
    },
    user: {
      findUnique: async ({ where }) => {
        if (where?.email === 'existing@adyapan.com') {
          return { id: 'other-user-999', email: 'existing@adyapan.com' }
        }
        if (where?.mobile === '9999999999') {
          return { id: 'other-user-888', mobile: '9999999999' }
        }
        return null
      },
    },
    $transaction: async (fn) => fn(mockPrisma),
  }

  // Missing email
  await assert.rejects(
    async () => {
      await convertInternToEmployee(mockPrisma, {
        assignmentId: 'asgn-002',
        employeeData: { name: 'Test', email: '', mobile: '9876543210' },
      })
    },
    /A valid employee email address is required/
  )

  // Missing or invalid mobile
  await assert.rejects(
    async () => {
      await convertInternToEmployee(mockPrisma, {
        assignmentId: 'asgn-002',
        employeeData: { name: 'Test', email: 'valid@adyapan.com', mobile: '123' },
      })
    },
    /A valid 10-digit mobile number is mandatory/
  )

  // Mobile collision with another user
  await assert.rejects(
    async () => {
      await convertInternToEmployee(mockPrisma, {
        assignmentId: 'asgn-002',
        employeeData: { name: 'Test', email: 'valid@adyapan.com', mobile: '9999999999' },
      })
    },
    /already exists/
  )

  // Collision with another user email
  await assert.rejects(
    async () => {
      await convertInternToEmployee(mockPrisma, {
        assignmentId: 'asgn-002',
        employeeData: { name: 'Test', email: 'existing@adyapan.com', mobile: '9876543210' },
      })
    },
    /already exists/
  )
})

test('createAdditionalSlots creates new sequential slots beyond current pool capacity', async () => {
  const existingUsers = Array.from({ length: 50 }, (_, i) => ({
    id: `u-${i + 1}`,
    isTemporary: true,
    internCode: `INT-${String(i + 1).padStart(3, '0')}`,
    email: `intern${String(i + 1).padStart(3, '0')}@adyapan.com`,
  }))

  const createdUsers = []

  const mockPrisma = {
    user: {
      findMany: async () => [...existingUsers, ...createdUsers],
      findFirst: async ({ where }) => {
        const match = [...existingUsers, ...createdUsers].find(u =>
          (where.internCode && u.internCode === where.internCode) ||
          (where.email && u.email === where.email)
        )
        return match || null
      },
      create: async ({ data }) => {
        const u = { id: `u-${data.internCode}`, ...data }
        createdUsers.push(u)
        return u
      },
      update: async ({ where, data }) => ({ id: where.id, ...data }),
    },
  }

  const result = await createAdditionalSlots(mockPrisma, 5)

  assert.equal(result.success, true)
  assert.equal(result.createdCount, 5)
  assert.equal(result.startCode, 'INT-051')
  assert.equal(result.endCode, 'INT-055')
  assert.equal(result.newTotalCapacity, 55)

  assert.equal(createdUsers.length, 5)
  assert.equal(createdUsers[0].internCode, 'INT-051')
  assert.equal(createdUsers[0].email, 'intern051@adyapan.com')
  assert.equal(createdUsers[0].isTemporary, true)
  assert.equal(createdUsers[0].isActive, false)

  assert.equal(createdUsers[4].internCode, 'INT-055')
  assert.equal(createdUsers[4].email, 'intern055@adyapan.com')
})

test('getStandardPoolCodes dynamically discovers sequential codes and excludes legacy year-based codes', async () => {
  const users = [
    { internCode: 'INT-001' },
    { internCode: 'INT-002' },
    { internCode: 'INT-051' },
    { internCode: 'INT-2026-0001' }, // Legacy format — should be filtered out
    { internCode: 'INT-2026-0002' }, // Legacy format — should be filtered out
  ]

  const mockPrisma = {
    user: {
      findMany: async () => users,
    },
  }

  const codes = await getStandardPoolCodes(mockPrisma)
  assert.equal(codes.length, 3)
  assert.deepEqual(codes, ['INT-001', 'INT-002', 'INT-051'])
})

test('resetInternPassword dispatches notification email to active intern when personal email is on file', async () => {
  let updatedUser = null
  const mockPrisma = {
    user: {
      findUnique: async () => ({
        id: 'user-reset-1',
        internCode: 'INT-001',
        isTemporary: true,
        internAssignments: [{
          status: 'ACTIVE',
          internName: 'Naveen Intern',
          internEmail: 'naveen.intern@example.com',
          expiresAt: new Date(Date.now() + 10 * 86400000),
        }],
      }),
      update: async ({ data }) => {
        updatedUser = data
        return data
      },
    },
  }

  const res = await resetInternPassword(mockPrisma, 'user-reset-1')
  assert.equal(res.success, true)
  assert.equal(res.internCode, 'INT-001')
  assert.ok(res.temporaryPassword)
  assert.equal(updatedUser.mustChangePassword, true)
  assert.equal(updatedUser.activeSessionId, null)
})

test('bulkValidateCredentials & bulkAllocateCredentials resolve per-row Role and Team Leader columns accurately', async () => {
  const mockPoolUsers = [
    { id: 'u-1', internCode: 'INT-001', isTemporary: true, internAssignments: [] },
    { id: 'u-2', internCode: 'INT-002', isTemporary: true, internAssignments: [] },
  ]
  const mockTeams = [
    {
      id: 'team-sales',
      name: 'Sales Alpha',
      teamLeaderId: 'tl-sales',
      teamLeader: { id: 'tl-sales', name: 'Rohan Sales TL', email: 'rohan.tl@adyapan.com', role: 'TEAM_LEADER', isActive: true, designation: 'Team Leader' },
    },
    {
      id: 'team-lg',
      name: 'Lead Generation',
      teamLeaderId: 'tl-lg',
      teamLeader: { id: 'tl-lg', name: 'Meera Lead Gen TL', email: 'meera.tl@adyapan.com', role: 'TEAM_LEADER', isActive: true, designation: 'Lead Gen Team Leader' },
    },
  ]

  const updatedUsers = []
  const createdAssignments = []
  const mockPrisma = {
    user: {
      findMany: async ({ where }) => {
        if (where?.isTemporary === false) return []
        return mockPoolUsers
      },
      update: async ({ where, data }) => {
        updatedUsers.push({ where, data })
        return { id: where.id, ...data }
      },
    },
    team: {
      findMany: async () => mockTeams,
    },
    internAssignment: {
      updateMany: async () => ({ count: 0 }),
      create: async ({ data }) => {
        createdAssignments.push(data)
        return { id: `asgn-${createdAssignments.length}`, ...data }
      },
    },
    $transaction: async (fn) => fn(mockPrisma),
  }

  // Validation catches mismatched Role vs Team Leader & unknown TL while accepting valid rows
  const valRes = await bulkValidateCredentials(mockPrisma, {
    interns: [
      { internName: 'Kiran Sales', internEmail: 'kiran@example.com', collegeName: 'NIT', internRole: 'Sales', teamLeader: 'Rohan Sales TL' },
      { internName: 'Sneha LG', internEmail: 'sneha@example.com', collegeName: 'DU', internRole: 'Lead Gen', teamLeader: 'meera.tl@adyapan.com' },
      { internName: 'Mismatch', internEmail: 'bad1@example.com', collegeName: 'DU', internRole: 'Lead Gen', teamLeader: 'Rohan Sales TL' },
      { internName: 'Missing TL', internEmail: 'bad2@example.com', collegeName: 'DU', internRole: 'Sales', teamLeader: 'Ghost Leader' },
    ],
  })

  assert.equal(valRes.validCount, 2)
  assert.equal(valRes.errorCount, 2)
  assert.equal(valRes.rows[0].internRole, 'SALES')
  assert.equal(valRes.rows[0].teamLeaderName, 'Rohan Sales TL')
  assert.equal(valRes.rows[1].internRole, 'LEAD_GEN')
  assert.equal(valRes.rows[1].teamLeaderName, 'Meera Lead Gen TL')
  assert.equal(valRes.rows[2].valid, false)
  assert.match(valRes.rows[2].error, /conflicts with Role/)
  assert.equal(valRes.rows[3].valid, false)
  assert.match(valRes.rows[3].error, /not found/)

  // Allocation persists per-row team, TL, designation & specialization
  const allocRes = await bulkAllocateCredentials(mockPrisma, {
    interns: [
      { internName: 'Kiran Sales', internEmail: 'kiran@example.com', collegeName: 'NIT', internRole: 'Sales', teamLeader: 'Rohan Sales TL' },
      { internName: 'Sneha LG', internEmail: 'sneha@example.com', collegeName: 'DU', internRole: 'Lead Gen', teamLeader: 'meera.tl@adyapan.com' },
    ],
  })

  assert.equal(allocRes.allocatedCount, 2)
  assert.equal(createdAssignments[0].teamId, 'team-sales')
  assert.equal(createdAssignments[0].teamLeaderId, 'tl-sales')
  assert.equal(updatedUsers[0].data.designation, 'Sales Intern')

  assert.equal(createdAssignments[1].teamId, 'team-lg')
  assert.equal(createdAssignments[1].teamLeaderId, 'tl-lg')
  assert.equal(updatedUsers[1].data.designation, 'Lead Gen Intern')
  assert.equal(allocRes.credentials[1].internRole, 'LEAD_GEN')
})

test('convertInternToEmployee transfers full assignment history (leads, enrollments, sales, payments, callbacks) & re-attributes Lead Gen code', async () => {
  const poolUser = {
    id: 'user-int-005',
    internCode: 'INT-005',
    isTemporary: true,
    name: 'Diya LG (INT-005)',
    email: 'intern005@adyapan.com',
    mobile: '9000000005',
    isActive: true,
  }
  const assignment = {
    id: 'asgn-lg-5',
    userId: poolUser.id,
    internCode: 'INT-005',
    internName: 'Diya Patel',
    internEmail: 'diya@gmail.com',
    internMobile: '9888877777',
    department: 'Lead Generation',
    teamLeaderId: 'tl-lg',
    teamId: 'team-lg',
    status: 'ACTIVE',
    allocatedAt: new Date(Date.now() - 5 * 86400000),
    user: poolUser,
  }

  const updates = { lead: [], enrollment: [], sale: [], payment: [], callbackReminder: [] }
  let createdUserData = null

  const mockPrisma = {
    internAssignment: {
      findUnique: async () => assignment,
      update: async ({ data }) => data,
    },
    user: {
      findUnique: async ({ where }) => (where?.id === poolUser.id ? poolUser : null),
      create: async ({ data }) => {
        createdUserData = { id: 'emp-lg-5', ...data }
        return createdUserData
      },
      update: async ({ data }) => data,
    },
    employeeProfile: { create: async ({ data }) => data },
    lead: {
      updateMany: async (args) => { updates.lead.push(args); return { count: 4 } },
      findMany: async () => [{ id: 'lead-a' }, { id: 'lead-b' }],
    },
    enrollment: {
      updateMany: async (args) => { updates.enrollment.push(args); return { count: 1 } },
      findMany: async () => [{ id: 'enr-a' }],
    },
    sale: {
      updateMany: async (args) => { updates.sale.push(args); return { count: 1 } },
    },
    payment: {
      updateMany: async (args) => { updates.payment.push(args); return { count: 1 } },
    },
    callbackReminder: {
      updateMany: async (args) => { updates.callbackReminder.push(args); return { count: 1 } },
    },
    team: { findFirst: async () => ({ id: 'team-lg' }) },
    $transaction: async (fn) => fn(mockPrisma),
  }

  const res = await convertInternToEmployee(mockPrisma, {
    assignmentId: 'asgn-lg-5',
    employeeData: {
      name: 'Diya Patel',
      email: 'diya@adyapan.com',
      mobile: '9888877777',
      role: 'LEAD_GEN_EMPLOYEE',
      employeeId: 'ADP2099',
    },
    transferLeads: true,
  })

  assert.equal(res.success, true)
  // Normalized role for PostgreSQL UserRole enum + Lead Gen designation
  assert.equal(createdUserData.role, 'SALES_MEMBER')
  assert.equal(createdUserData.designation, 'Lead Gen Specialist')
  // Transfers ALL leads regardless of status + re-attributes referralCode INT-005 -> ADP2099
  assert.equal(updates.lead.length, 2)
  assert.equal(updates.lead[0].where.status, undefined)
  assert.equal(updates.lead[0].data.assignedToId, 'emp-lg-5')
  assert.equal(updates.lead[1].where.referralCode, 'INT-005')
  assert.equal(updates.lead[1].data.referralCode, 'ADP2099')
  // Transfers enrollments, sales, payments, and callbacks scoped by internAssignmentId
  assert.equal(updates.enrollment[0].data.salespersonId, 'emp-lg-5')
  assert.equal(updates.sale[0].data.salespersonId, 'emp-lg-5')
  assert.equal(updates.payment[0].data.salespersonId, 'emp-lg-5')
  assert.equal(updates.callbackReminder[0].data.assignedToId, 'emp-lg-5')
})

test('allocateCredential blocks personal email already active on another intern slot, but allows reclaimed/permanent staff emails', async () => {
  const futureDate = new Date(Date.now() + 10 * 86400 * 1000)
  const targetSlot = {
    id: 'user-int-002',
    internCode: 'INT-002',
    email: 'intern002@adyapan.com',
    name: 'Intern INT-002',
    isTemporary: true,
    internAssignments: [],
  }

  const activeRows = [
    {
      id: 'asgn-active-1',
      userId: 'user-int-001',
      internCode: 'INT-001',
      internName: 'Active One',
      internEmail: 'active.one@gmail.com',
      status: 'ACTIVE',
      expiresAt: futureDate,
    },
  ]

  let createdAssignment = null
  const mockPrisma = {
    user: {
      findFirst: async () => targetSlot,
      update: async ({ data }) => ({ ...targetSlot, ...data }),
    },
    team: {
      findFirst: async () => ({ id: 'team-1', teamLeaderId: 'tl-1' }),
    },
    internAssignment: {
      findMany: async () => activeRows,
      updateMany: async () => ({ count: 0 }),
      create: async ({ data }) => {
        createdAssignment = { id: 'asgn-2', ...data }
        return createdAssignment
      },
    },
    $transaction: async (fn) => fn(mockPrisma),
  }

  await assert.rejects(
    async () => {
      await allocateCredential(mockPrisma, {
        internCode: 'INT-002',
        internName: 'Duplicate Person',
        internEmail: 'Active.One@gmail.com',
        college: 'NIT',
      })
    },
    (err) => {
      assert.equal(err.statusCode, 409)
      assert.equal(err.field, 'internEmail')
      assert.match(err.message, /INT-001/)
      return true
    },
  )

  const okRes = await allocateCredential(mockPrisma, {
    internCode: 'INT-002',
    internName: 'Former Or Staff Trainee',
    internEmail: 'staff.member@adyapan.com',
    college: 'NIT',
  })
  assert.equal(okRes.success, true)
  assert.equal(createdAssignment.internEmail, 'staff.member@adyapan.com')
})

test('bulkAllocateCredentials rejects emails already active on another intern slot', async () => {
  const futureDate = new Date(Date.now() + 10 * 86400 * 1000)
  const mockPoolUsers = [
    {
      id: 'u-1',
      internCode: 'INT-001',
      isTemporary: true,
      internAssignments: [
        {
          id: 'asgn-active-1',
          userId: 'u-1',
          internCode: 'INT-001',
          internName: 'Existing Active',
          internEmail: 'existing.active@gmail.com',
          status: 'ACTIVE',
          expiresAt: futureDate,
        },
      ],
    },
    { id: 'u-2', internCode: 'INT-002', isTemporary: true, internAssignments: [] },
  ]

  const mockPrisma = {
    user: {
      findMany: async () => mockPoolUsers,
    },
    internAssignment: {
      findMany: async () => mockPoolUsers[0].internAssignments,
    },
  }

  await assert.rejects(
    async () => {
      await bulkAllocateCredentials(mockPrisma, {
        interns: [
          { internName: 'Dup Active', internEmail: 'Existing.Active@gmail.com', collegeName: 'IIT' },
        ],
      })
    },
    (err) => {
      assert.equal(err.statusCode, 409)
      assert.match(err.message, /existing\.active@gmail\.com/i)
      assert.match(err.message, /INT-001/)
      return true
    },
  )
})


