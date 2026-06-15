const assert = require('node:assert/strict')
const test = require('node:test')
const {
  getOwnEmployee,
  listEmployees,
  listLeaves,
  ownAttendance,
  ownLeaveBalance,
  ownLeaves,
  rejectLeave,
  updateEmployee,
  updateOwnEmployee,
} = require('../services/hr-foundation-service')

function employee(id, userId, role = 'EMPLOYEE') {
  return {
    id,
    userId,
    employeeCode: `CODE-${id}`,
    name: `Employee ${id}`,
    email: `${id}@example.com`,
    phone: '919999999999',
    department: 'Sales',
    designation: 'Executive',
    teamLeadId: null,
    teamLead: null,
    joiningDate: new Date('2026-01-01'),
    status: 'ACTIVE',
    photoUrl: null,
    emergencyContactName: null,
    emergencyContactPhone: null,
    user: { id: userId, role, isActive: true },
    createdAt: new Date(),
    updatedAt: new Date(),
  }
}

test('employee list is scoped to the authenticated employee record', async () => {
  let capturedWhere
  const own = employee('emp-1', 'user-1')
  const prisma = {
    employee: {
      findUnique: async () => own,
      findMany: async ({ where }) => {
        capturedWhere = where
        return [own]
      },
    },
  }
  const result = await listEmployees(prisma, { id: 'user-1', role: 'EMPLOYEE' })
  assert.equal(result.employees.length, 1)
  assert.deepEqual(capturedWhere.AND[0], { id: 'emp-1' })
})

test('team lead list is scoped to self and direct reports', async () => {
  let capturedWhere
  const own = employee('lead-1', 'user-lead', 'TEAM_LEADER')
  const prisma = {
    employee: {
      findUnique: async () => own,
      findMany: async ({ where }) => {
        capturedWhere = where
        return [own]
      },
    },
  }
  await listEmployees(prisma, { id: 'user-lead', role: 'TEAM_LEADER' })
  assert.deepEqual(capturedWhere.AND[0], { OR: [{ id: 'lead-1' }, { teamLeadId: 'lead-1' }] })
})

test('leave list applies employee relation scope for non-manager roles', async () => {
  let capturedWhere
  const own = employee('emp-1', 'user-1')
  const prisma = {
    employee: { findUnique: async () => own },
    leaveRequest: {
      findMany: async ({ where }) => {
        capturedWhere = where
        return []
      },
    },
  }
  await listLeaves(prisma, { id: 'user-1', role: 'EMPLOYEE' })
  assert.deepEqual(capturedWhere.AND[0], { employee: { is: { id: 'emp-1' } } })
})

test('employee cannot update another employee', async () => {
  await assert.rejects(
    () => updateEmployee({}, { id: 'user-1', role: 'EMPLOYEE' }, 'emp-2', {}),
    error => error.statusCode === 403,
  )
})

test('team lead cannot reject leave requests', async () => {
  await assert.rejects(
    () => rejectLeave({}, { id: 'user-lead', role: 'TEAM_LEADER' }, 'leave-1', { rejectedReason: 'No' }),
    error => error.statusCode === 403,
  )
})

test('own profile resolves the employee linked to the authenticated user', async () => {
  const own = employee('emp-1', 'user-1')
  const prisma = {
    employee: {
      findUnique: async () => own,
      findFirst: async ({ where }) => {
        assert.deepEqual(where.AND[0], { id: 'emp-1' })
        return own
      },
    },
  }
  const result = await getOwnEmployee(prisma, { id: 'user-1', role: 'EMPLOYEE' })
  assert.equal(result.employee.id, 'emp-1')
})

test('own attendance cannot be redirected to another employee', async () => {
  const own = employee('emp-1', 'user-1')
  const prisma = {
    employee: {
      findUnique: async () => own,
      findFirst: async () => own,
    },
    attendance: {
      findMany: async ({ where }) => {
        assert.equal(where.employeeId, 'emp-1')
        return []
      },
    },
  }
  const result = await ownAttendance(prisma, { id: 'user-1', role: 'EMPLOYEE' })
  assert.deepEqual(result.attendance, [])
})

test('own leave history filters by the linked employee id', async () => {
  let capturedWhere
  const own = employee('emp-1', 'user-1')
  const prisma = {
    employee: { findUnique: async () => own },
    leaveRequest: {
      findMany: async ({ where }) => {
        capturedWhere = where
        return []
      },
    },
  }
  await ownLeaves(prisma, { id: 'user-1', role: 'EMPLOYEE' })
  assert.equal(capturedWhere.employeeId, 'emp-1')
})

test('own leave balance uses the linked employee id', async () => {
  const own = employee('emp-1', 'user-1')
  const prisma = {
    employee: {
      findUnique: async () => own,
      findFirst: async () => own,
    },
    leaveBalance: {
      upsert: async ({ where }) => {
        assert.equal(where.employeeId_year.employeeId, 'emp-1')
        return {
          id: 'balance-1',
          employeeId: 'emp-1',
          year: 2026,
          sickLeave: 10,
          casualLeave: 8,
          paidLeave: 12,
          unpaidLeave: 0,
        }
      },
    },
  }
  const result = await ownLeaveBalance(prisma, { id: 'user-1', role: 'EMPLOYEE' }, { year: 2026 })
  assert.equal(result.balance.employeeId, 'emp-1')
})

test('own profile update only changes self-service profile fields', async () => {
  const own = {
    ...employee('emp-1', 'user-1'),
    photoUrl: null,
    emergencyContactName: null,
    emergencyContactPhone: null,
  }
  let employeeData
  const prisma = {
    employee: {
      findUnique: async () => own,
    },
    $transaction: async callback => callback({
      user: { update: async () => ({}) },
      employee: {
        update: async ({ data }) => {
          employeeData = data
          return { ...own, ...data }
        },
      },
    }),
  }
  const result = await updateOwnEmployee(prisma, { id: 'user-1', role: 'EMPLOYEE' }, {
    name: 'Updated Employee',
    phone: '+91 90000 00000',
    department: 'Attempted override',
  })
  assert.equal(result.employee.name, 'Updated Employee')
  assert.equal(employeeData.phone, '919000000000')
  assert.equal(employeeData.department, undefined)
})
