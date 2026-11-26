export type Employee = {
  id: string
  name: string
  email: string
  mobile: string
  employeeId: string | null
  designation: string | null
  specialization: string | null
  joiningDate: string | null
  role: 'TEAM_LEADER' | 'LEAD_GEN_TEAM_LEADER' | 'SALES_MEMBER' | 'ADMIN' | 'SUPER_ADMIN' | 'HR' | 'TECH' | 'TECH_LEAD' | 'EMPLOYEE' | 'HR_MANAGER'
  isLeadGen?: boolean
  teamId: string | null
  teamName: string
  reportingManager: string
  isActive: boolean
  department: string
  dateOfBirth: string | null
  gender: string
  address: string
  emergencyContactName: string
  emergencyContactPhone: string
  employmentType: 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERN'
  baseSalary: number
  bankName: string
  bankAccountNumber: string
  bankIfsc: string
  panNumber: string
  uanNumber: string
  notes: string
  onboardingDate: string | null
  ojtStartDate: string | null
  ojtEndDate: string | null
  trainingStartDate: string | null
  trainingEndDate: string | null
  probationPeriod: string
  exitDate: string | null
  exitReason: string | null
  createdAt: string
  updatedAt: string
}

export type TeamOption = { id: string; name: string }

export type Attendance = {
  id: string
  userId: string
  employeeName: string
  employeeCode: string | null
  department: string
  date: string
  checkIn: string | null
  checkOut: string | null
  status: string
  workMinutes: number
  notes: string | null
  checkInSelfie: string | null
  checkOutSelfie: string | null
}

export type LeaveRequest = {
  id: string
  userId: string
  employeeName: string
  employeeCode: string | null
  leaveType: string
  startDate: string
  endDate: string
  totalDays: number
  reason: string
  status: string
  reviewerName: string
  reviewNote: string | null
}

export type JobApplication = {
  id: string
  candidateName: string
  email: string
  mobile: string
  resumeUrl: string | null
  currentCompany: string | null
  experienceYears: number | null
  stage: string
  interviewAt: string | null
  notes: string | null
  appliedAt: string
}

export type JobOpening = {
  id: string
  title: string
  department: string
  location: string | null
  employmentType: string
  vacancies: number
  description: string | null
  requirements: string | null
  status: string
  closingDate: string | null
  applicationCount: number
  applications: JobApplication[]
  createdAt: string
}

export type PayrollRecord = {
  id: string
  userId: string
  employeeName: string
  employeeCode: string | null
  department: string
  payrollMonth: string
  baseSalary: number
  bonus: number
  deductions: number
  netSalary: number
  status: string
  paidAt: string | null
  paymentReference: string | null
  notes: string | null
}

export type EmployeeDocument = {
  id: string
  userId: string
  employeeName: string
  employeeCode: string | null
  name: string
  documentType: string
  fileUrl: string
  issuedAt: string | null
  expiresAt: string | null
  status: string
  notes: string | null
}

export type PerformanceReview = {
  id: string
  userId: string
  employeeName: string
  employeeCode: string | null
  department: string
  reviewerName: string
  reviewPeriod: string
  attendanceScore: number
  taskScore: number
  punctualityScore: number
  managerRating: number
  overallScore: number
  strengths: string | null
  improvements: string | null
  goals: string | null
}

export type Announcement = {
  id: string
  title: string
  content: string
  priority: string
  audience: string
  isPublished: boolean
  publishedAt: string | null
  createdByName: string
  createdAt: string
}
