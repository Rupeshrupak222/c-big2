/**
 * HR Module Mock Data
 * All employee data for the HR dashboard
 */

export const HR_STATS = {
  totalEmployees: 48,
  activeEmployees: 42,
  newHiresThisMonth: 5,
  openPositions: 3,
  pendingLeaves: 7,
  attendanceRate: 94.2,
  upcomingBirthdays: 2,
}

export const HR_EMPLOYEES = [
  { id: 'EMP001', name: 'Catherine Francisco', email: 'catherine.f@adyapan.com', phone: '+91 9876500101', avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&h=150&fit=crop&crop=face', department: 'Sales', designation: 'Sales Executive', joiningDate: new Date('2024-02-01'), salary: 45000, status: 'active' as const, reportingManager: 'Misha Verma', dob: new Date('1996-06-15') },
  { id: 'EMP002', name: 'Raj Patel', email: 'raj.patel@adyapan.com', phone: '+91 9876500102', avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&h=150&fit=crop&crop=face', department: 'Sales', designation: 'Senior Sales Executive', joiningDate: new Date('2024-01-15'), salary: 55000, status: 'active' as const, reportingManager: 'Misha Verma', dob: new Date('1994-03-22') },
  { id: 'EMP003', name: 'Neha Sharma', email: 'neha.sharma@adyapan.com', phone: '+91 9876500103', avatar: 'https://images.unsplash.com/photo-1494790108755-2616b332c2c2?w=150&h=150&fit=crop&crop=face', department: 'Sales', designation: 'Sales Executive', joiningDate: new Date('2024-03-10'), salary: 42000, status: 'active' as const, reportingManager: 'Grace Ruby', dob: new Date('1997-12-08') },
  { id: 'EMP004', name: 'Vikram Singh', email: 'vikram.s@adyapan.com', phone: '+91 9876500104', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop&crop=face', department: 'Technology', designation: 'Course Instructor', joiningDate: new Date('2024-01-01'), salary: 65000, status: 'active' as const, reportingManager: 'Admin User', dob: new Date('1992-08-30') },
  { id: 'EMP005', name: 'Priya Mehta', email: 'priya.m@adyapan.com', phone: '+91 9876500105', avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150&h=150&fit=crop&crop=face', department: 'Marketing', designation: 'Digital Marketing Lead', joiningDate: new Date('2024-04-01'), salary: 50000, status: 'active' as const, reportingManager: 'Admin User', dob: new Date('1995-06-20') },
  { id: 'EMP006', name: 'Arjun Reddy', email: 'arjun.r@adyapan.com', phone: '+91 9876500106', avatar: '', department: 'Sales', designation: 'Sales Executive', joiningDate: new Date('2024-05-12'), salary: 40000, status: 'inactive' as const, reportingManager: 'Donilton Harrington', dob: new Date('1998-01-14') },
  { id: 'EMP007', name: 'Kavya Nair', email: 'kavya.n@adyapan.com', phone: '+91 9876500107', avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&h=150&fit=crop&crop=face', department: 'Technology', designation: 'Course Instructor', joiningDate: new Date('2024-03-01'), salary: 60000, status: 'active' as const, reportingManager: 'Admin User', dob: new Date('1993-09-05') },
  { id: 'EMP008', name: 'Rohit Sharma', email: 'rohit.sh@adyapan.com', phone: '+91 9876500108', avatar: '', department: 'Marketing', designation: 'Content Writer', joiningDate: new Date('2024-06-15'), salary: 35000, status: 'active' as const, reportingManager: 'Priya Mehta', dob: new Date('1999-11-28') },
]

export const HR_ATTENDANCE = [
  { id: 'A001', employeeId: 'EMP001', name: 'Catherine Francisco', date: new Date('2024-12-01'), checkIn: '09:05', checkOut: '18:30', hours: '9h 25m', status: 'present' as const },
  { id: 'A002', employeeId: 'EMP002', name: 'Raj Patel', date: new Date('2024-12-01'), checkIn: '09:00', checkOut: '18:00', hours: '9h 00m', status: 'present' as const },
  { id: 'A003', employeeId: 'EMP003', name: 'Neha Sharma', date: new Date('2024-12-01'), checkIn: '09:45', checkOut: '18:15', hours: '8h 30m', status: 'late' as const },
  { id: 'A004', employeeId: 'EMP004', name: 'Vikram Singh', date: new Date('2024-12-01'), checkIn: '-', checkOut: '-', hours: '-', status: 'absent' as const },
  { id: 'A005', employeeId: 'EMP005', name: 'Priya Mehta', date: new Date('2024-12-01'), checkIn: '09:10', checkOut: '13:00', hours: '3h 50m', status: 'halfday' as const },
  { id: 'A006', employeeId: 'EMP007', name: 'Kavya Nair', date: new Date('2024-12-01'), checkIn: '09:00', checkOut: '18:00', hours: '9h 00m', status: 'wfh' as const },
]

export const HR_LEAVES = [
  { id: 'L001', employee: 'Catherine Francisco', type: 'Casual Leave', from: new Date('2024-12-10'), to: new Date('2024-12-11'), reason: 'Personal work', status: 'pending' as const },
  { id: 'L002', employee: 'Raj Patel', type: 'Sick Leave', from: new Date('2024-12-05'), to: new Date('2024-12-05'), reason: 'Fever', status: 'approved' as const },
  { id: 'L003', employee: 'Neha Sharma', type: 'Emergency Leave', from: new Date('2024-12-08'), to: new Date('2024-12-09'), reason: 'Family emergency', status: 'approved' as const },
  { id: 'L004', employee: 'Vikram Singh', type: 'Paid Leave', from: new Date('2024-12-15'), to: new Date('2024-12-20'), reason: 'Vacation', status: 'pending' as const },
  { id: 'L005', employee: 'Priya Mehta', type: 'Casual Leave', from: new Date('2024-12-12'), to: new Date('2024-12-12'), reason: 'Doctor appointment', status: 'pending' as const },
]

export const HR_RECRUITMENT = [
  { id: 'J001', position: 'Senior Sales Executive', department: 'Sales', vacancies: 2, applications: 15, status: 'open' as const },
  { id: 'J002', position: 'Full Stack Developer', department: 'Technology', vacancies: 1, applications: 28, status: 'open' as const },
  { id: 'J003', position: 'Content Marketing Specialist', department: 'Marketing', vacancies: 1, applications: 12, status: 'open' as const },
  { id: 'J004', position: 'Data Science Instructor', department: 'Technology', vacancies: 1, applications: 8, status: 'closed' as const },
]

export const HR_PAYROLL = [
  { id: 'PR001', employee: 'Catherine Francisco', department: 'Sales', salary: 45000, bonus: 5000, deductions: 3600, netSalary: 46400, status: 'paid' as const },
  { id: 'PR002', employee: 'Raj Patel', department: 'Sales', salary: 55000, bonus: 8000, deductions: 4400, netSalary: 58600, status: 'paid' as const },
  { id: 'PR003', employee: 'Neha Sharma', department: 'Sales', salary: 42000, bonus: 3000, deductions: 3360, netSalary: 41640, status: 'paid' as const },
  { id: 'PR004', employee: 'Vikram Singh', department: 'Technology', salary: 65000, bonus: 10000, deductions: 5200, netSalary: 69800, status: 'pending' as const },
  { id: 'PR005', employee: 'Priya Mehta', department: 'Marketing', salary: 50000, bonus: 5000, deductions: 4000, netSalary: 51000, status: 'paid' as const },
]

export const HR_ANNOUNCEMENTS = [
  { id: 'AN001', title: 'Diwali Holiday Notice', content: 'Office will remain closed from Nov 1-5 for Diwali celebrations.', date: new Date('2024-10-25'), priority: 'high' as const },
  { id: 'AN002', title: 'Monthly Team Meeting', content: 'All hands meeting scheduled for Dec 5 at 3 PM in the main hall.', date: new Date('2024-12-01'), priority: 'medium' as const },
  { id: 'AN003', title: 'New Health Insurance Policy', content: 'Updated health insurance policy effective from Jan 2025.', date: new Date('2024-11-20'), priority: 'high' as const },
  { id: 'AN004', title: 'Training Session: AI Tools', content: 'Mandatory training on AI tools for all departments on Dec 10.', date: new Date('2024-12-02'), priority: 'medium' as const },
]

export const HR_PERFORMANCE = [
  { id: 'EMP001', name: 'Catherine Francisco', department: 'Sales', attendance: 96, taskCompletion: 88, punctuality: 92, managerRating: 4.2, overall: 91 },
  { id: 'EMP002', name: 'Raj Patel', department: 'Sales', attendance: 98, taskCompletion: 95, punctuality: 99, managerRating: 4.8, overall: 97 },
  { id: 'EMP003', name: 'Neha Sharma', department: 'Sales', attendance: 90, taskCompletion: 82, punctuality: 78, managerRating: 3.8, overall: 82 },
  { id: 'EMP004', name: 'Vikram Singh', department: 'Technology', attendance: 92, taskCompletion: 96, punctuality: 88, managerRating: 4.5, overall: 93 },
  { id: 'EMP005', name: 'Priya Mehta', department: 'Marketing', attendance: 95, taskCompletion: 91, punctuality: 94, managerRating: 4.3, overall: 93 },
  { id: 'EMP007', name: 'Kavya Nair', department: 'Technology', attendance: 97, taskCompletion: 94, punctuality: 96, managerRating: 4.6, overall: 95 },
]
