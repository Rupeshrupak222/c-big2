export type HrEmployeeStatus = 'ACTIVE' | 'INACTIVE' | 'TERMINATED'
export type HrEmployeeRole = 'TEAM_LEADER' | 'EMPLOYEE'
export type HrAttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' | 'LEAVE'
export type HrLeaveType = 'SICK' | 'CASUAL' | 'PAID' | 'UNPAID'
export type HrLeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED'

export type HrEmployee = {
  id: string
  userId: string
  employeeCode: string
  name: string
  email: string
  phone: string
  department: string
  designation: string
  teamLeadId: string | null
  teamLeadName: string
  joiningDate: string
  status: HrEmployeeStatus
  photoUrl: string | null
  emergencyContactName: string | null
  emergencyContactPhone: string | null
  role: HrEmployeeRole
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export type HrAttendance = {
  id: string
  employeeId: string
  employeeCode: string
  employeeName: string
  department: string
  date: string
  checkInTime: string | null
  checkOutTime: string | null
  workingHours: number
  status: HrAttendanceStatus
  checkInSource: 'WEB' | 'MOBILE' | null
  checkOutSource: 'WEB' | 'MOBILE' | null
  locationLat: number | null
  locationLng: number | null
  deviceInfo: string | null
  createdAt: string
  updatedAt: string
}

export type HrLeaveRequest = {
  id: string
  employeeId: string
  employeeCode: string
  employeeName: string
  department: string
  leaveType: HrLeaveType
  startDate: string
  endDate: string
  totalDays: number
  reason: string
  status: HrLeaveStatus
  approvedById: string | null
  approvedByName: string
  approvedAt: string | null
  rejectedReason: string | null
  createdAt: string
  updatedAt: string
}

export type HrLeaveBalance = {
  id: string
  employeeId: string
  sickLeave: number
  casualLeave: number
  paidLeave: number
  unpaidLeave: number
  year: number
}
