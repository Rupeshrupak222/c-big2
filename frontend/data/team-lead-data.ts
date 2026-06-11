/**
 * Team Lead Mock Data — filtered to teamLeadId = current logged-in TL
 * In production: all queries use WHERE team_lead_id = currentUser.id
 */

export const TL_PROFILE = {
  id: 'TL001',
  name: 'Misha Verma',
  email: 'teambaaz@adyapan.com',
  avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&h=150&fit=crop&crop=face',
  teamSize: 6,
  target: 3500000,
}

export const TL_MEMBERS = [
  { id: 'TM001', name: 'Catherine Francisco', email: 'catherine.f@adyapan.com', phone: '+91 9876500101', avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&h=150&fit=crop&crop=face', role: 'Sales Executive', status: 'active' as const, joinedAt: new Date('2024-02-01'), targetSales: 10, performance: { revenue: 425000, salesCount: 12, conversionRate: 18.5, leadsAssigned: 45, leadsConverted: 8, studentsAdded: 6 } },
  { id: 'TM002', name: 'Raj Patel', email: 'raj.patel@adyapan.com', phone: '+91 9876500102', avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&h=150&fit=crop&crop=face', role: 'Senior Sales Executive', status: 'active' as const, joinedAt: new Date('2024-01-15'), targetSales: 15, performance: { revenue: 675000, salesCount: 18, conversionRate: 25.2, leadsAssigned: 52, leadsConverted: 13, studentsAdded: 11 } },
  { id: 'TM003', name: 'Neha Sharma', email: 'neha.sharma@adyapan.com', phone: '+91 9876500103', avatar: 'https://images.unsplash.com/photo-1494790108755-2616b332c2c2?w=150&h=150&fit=crop&crop=face', role: 'Sales Executive', status: 'active' as const, joinedAt: new Date('2024-03-10'), targetSales: 10, performance: { revenue: 380000, salesCount: 9, conversionRate: 20.1, leadsAssigned: 38, leadsConverted: 7, studentsAdded: 5 } },
  { id: 'TM004', name: 'Vikram Singh', email: 'vikram.s@adyapan.com', phone: '+91 9876500104', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop&crop=face', role: 'Sales Executive', status: 'active' as const, joinedAt: new Date('2024-04-05'), targetSales: 12, performance: { revenue: 520000, salesCount: 14, conversionRate: 22.8, leadsAssigned: 48, leadsConverted: 11, studentsAdded: 8 } },
  { id: 'TM005', name: 'Priya Mehta', email: 'priya.m@adyapan.com', phone: '+91 9876500105', avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150&h=150&fit=crop&crop=face', role: 'Junior Sales', status: 'active' as const, joinedAt: new Date('2024-06-01'), targetSales: 8, performance: { revenue: 290000, salesCount: 7, conversionRate: 15.9, leadsAssigned: 35, leadsConverted: 5, studentsAdded: 4 } },
  { id: 'TM006', name: 'Arjun Reddy', email: 'arjun.r@adyapan.com', phone: '+91 9876500106', avatar: '', role: 'Sales Executive', status: 'inactive' as const, joinedAt: new Date('2024-05-12'), targetSales: 10, performance: { revenue: 185000, salesCount: 4, conversionRate: 12.3, leadsAssigned: 28, leadsConverted: 3, studentsAdded: 2 } },
]

export const TL_STUDENTS = [
  { id: 'S001', name: 'Ankit Gupta', course: 'Full Stack Web Dev', assignedMember: 'Catherine Francisco', paymentStatus: 'paid' as const, enrolledAt: new Date('2024-09-01'), amount: 50000 },
  { id: 'S002', name: 'Meera Joshi', course: 'Data Science & ML', assignedMember: 'Raj Patel', paymentStatus: 'paid' as const, enrolledAt: new Date('2024-09-15'), amount: 75000 },
  { id: 'S003', name: 'Rohit Kumar', course: 'Digital Marketing', assignedMember: 'Neha Sharma', paymentStatus: 'pending' as const, enrolledAt: new Date('2024-10-01'), amount: 25000 },
  { id: 'S004', name: 'Sneha Patel', course: 'Mobile App Dev', assignedMember: 'Vikram Singh', paymentStatus: 'paid' as const, enrolledAt: new Date('2024-10-10'), amount: 60000 },
  { id: 'S005', name: 'Karan Shah', course: 'Full Stack Web Dev', assignedMember: 'Raj Patel', paymentStatus: 'partial' as const, enrolledAt: new Date('2024-10-20'), amount: 50000 },
  { id: 'S006', name: 'Divya Nair', course: 'Data Science & ML', assignedMember: 'Catherine Francisco', paymentStatus: 'paid' as const, enrolledAt: new Date('2024-11-01'), amount: 75000 },
  { id: 'S007', name: 'Amit Verma', course: 'Digital Marketing', assignedMember: 'Priya Mehta', paymentStatus: 'pending' as const, enrolledAt: new Date('2024-11-10'), amount: 25000 },
  { id: 'S008', name: 'Pooja Sharma', course: 'Full Stack Web Dev', assignedMember: 'Vikram Singh', paymentStatus: 'paid' as const, enrolledAt: new Date('2024-11-20'), amount: 50000 },
]

export const TL_SALES = [
  { id: 'SL001', member: 'Catherine Francisco', course: 'Full Stack Web Dev', amount: 50000, date: new Date('2024-11-28'), student: 'Ankit Gupta' },
  { id: 'SL002', member: 'Raj Patel', course: 'Data Science & ML', amount: 75000, date: new Date('2024-11-25'), student: 'Meera Joshi' },
  { id: 'SL003', member: 'Vikram Singh', course: 'Mobile App Dev', amount: 60000, date: new Date('2024-11-20'), student: 'Sneha Patel' },
  { id: 'SL004', member: 'Raj Patel', course: 'Full Stack Web Dev', amount: 50000, date: new Date('2024-11-15'), student: 'Karan Shah' },
  { id: 'SL005', member: 'Catherine Francisco', course: 'Data Science & ML', amount: 75000, date: new Date('2024-11-10'), student: 'Divya Nair' },
  { id: 'SL006', member: 'Neha Sharma', course: 'Digital Marketing', amount: 25000, date: new Date('2024-11-05'), student: 'Rohit Kumar' },
  { id: 'SL007', member: 'Vikram Singh', course: 'Full Stack Web Dev', amount: 50000, date: new Date('2024-11-01'), student: 'Pooja Sharma' },
]

export const TL_PAYMENTS = [
  { id: 'P001', student: 'Ankit Gupta', course: 'Full Stack Web Dev', amount: 50000, status: 'paid' as const, date: new Date('2024-09-02'), member: 'Catherine Francisco' },
  { id: 'P002', student: 'Meera Joshi', course: 'Data Science & ML', amount: 75000, status: 'paid' as const, date: new Date('2024-09-16'), member: 'Raj Patel' },
  { id: 'P003', student: 'Rohit Kumar', course: 'Digital Marketing', amount: 25000, status: 'pending' as const, date: new Date('2024-10-05'), member: 'Neha Sharma' },
  { id: 'P004', student: 'Sneha Patel', course: 'Mobile App Dev', amount: 60000, status: 'paid' as const, date: new Date('2024-10-12'), member: 'Vikram Singh' },
  { id: 'P005', student: 'Karan Shah', course: 'Full Stack Web Dev', amount: 25000, status: 'partial' as const, date: new Date('2024-10-22'), member: 'Raj Patel' },
  { id: 'P006', student: 'Divya Nair', course: 'Data Science & ML', amount: 75000, status: 'paid' as const, date: new Date('2024-11-02'), member: 'Catherine Francisco' },
  { id: 'P007', student: 'Amit Verma', course: 'Digital Marketing', amount: 25000, status: 'pending' as const, date: new Date('2024-11-12'), member: 'Priya Mehta' },
  { id: 'P008', student: 'Pooja Sharma', course: 'Full Stack Web Dev', amount: 50000, status: 'paid' as const, date: new Date('2024-11-22'), member: 'Vikram Singh' },
]

export const TL_ANALYTICS = {
  revenue: { total: 2850000, monthly: 475000, growth: 12.4, chartData: [{ m: 'Jul', v: 320000 }, { m: 'Aug', v: 380000 }, { m: 'Sep', v: 410000 }, { m: 'Oct', v: 445000 }, { m: 'Nov', v: 475000 }, { m: 'Dec', v: 420000 }] },
  students: { total: 36, monthly: 8, growth: 14.2, chartData: [{ m: 'Jul', v: 4 }, { m: 'Aug', v: 5 }, { m: 'Sep', v: 6 }, { m: 'Oct', v: 7 }, { m: 'Nov', v: 8 }, { m: 'Dec', v: 6 }] },
  sales: { total: 64, monthly: 12, growth: 8.7, daily: 2, weekly: 7, chartData: [{ m: 'Jul', v: 8 }, { m: 'Aug', v: 10 }, { m: 'Sep', v: 11 }, { m: 'Oct', v: 11 }, { m: 'Nov', v: 12 }, { m: 'Dec', v: 9 }] },
  payments: { pending: 75000, pendingCount: 3, collected: 2775000, growth: -3.2, chartData: [{ m: 'Jul', v: 60000 }, { m: 'Aug', v: 50000 }, { m: 'Sep', v: 80000 }, { m: 'Oct', v: 70000 }, { m: 'Nov', v: 75000 }, { m: 'Dec', v: 65000 }] },
}
