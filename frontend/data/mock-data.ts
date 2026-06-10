import { 
  Student, 
  Course, 
  Sale, 
  Payment, 
  TeamLead, 
  TeamMember, 
  Lead, 
  Notification, 
  AnalyticsData,
  User
} from '@/types'

// Mock Users
export const mockUsers: User[] = [
  {
    id: '1',
    name: 'Admin User',
    email: 'admin@adyapan.com',
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&h=150&fit=crop&crop=face',
    role: 'admin',
    joinedAt: new Date('2024-01-01')
  }
]

// Mock Students
export const mockStudents: Student[] = [
  {
    id: 'STU001',
    name: 'Arjun Sharma',
    email: 'arjun.sharma@email.com',
    phone: '+91 9876543210',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop&crop=face',
    coursesEnrolled: [],
    totalPaid: 45000,
    pendingAmount: 5000,
    dueDate: new Date('2024-12-25'),
    status: 'active',
    joinedAt: new Date('2024-01-15'),
    lastActivity: new Date('2024-12-01')
  },
  {
    id: 'STU002',
    name: 'Priya Patel',
    email: 'priya.patel@email.com',
    phone: '+91 9876543211',
    avatar: 'https://images.unsplash.com/photo-1494790108755-2616b332c2c2?w=150&h=150&fit=crop&crop=face',
    coursesEnrolled: [],
    totalPaid: 75000,
    pendingAmount: 0,
    status: 'active',
    joinedAt: new Date('2024-02-10'),
    lastActivity: new Date('2024-11-30')
  },
  {
    id: 'STU003',
    name: 'Rahul Kumar',
    email: 'rahul.kumar@email.com',
    phone: '+91 9876543212',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&h=150&fit=crop&crop=face',
    coursesEnrolled: [],
    totalPaid: 30000,
    pendingAmount: 15000,
    dueDate: new Date('2024-12-20'),
    status: 'pending',
    joinedAt: new Date('2024-03-05'),
    lastActivity: new Date('2024-11-28')
  },
  {
    id: 'STU004',
    name: 'Sneha Gupta',
    email: 'sneha.gupta@email.com',
    phone: '+91 9876543213',
    avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150&h=150&fit=crop&crop=face',
    coursesEnrolled: [],
    totalPaid: 60000,
    pendingAmount: 10000,
    dueDate: new Date('2024-12-30'),
    status: 'active',
    joinedAt: new Date('2024-04-12'),
    lastActivity: new Date('2024-12-02')
  }
]

// Mock Courses
export const mockCourses: Course[] = [
  {
    id: 'CRS001',
    title: 'Full Stack Web Development',
    description: 'Complete MERN stack course with React, Node.js, Express, and MongoDB',
    price: 50000,
    thumbnail: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=300&h=200&fit=crop',
    studentsEnrolled: 156,
    revenueGenerated: 7800000,
    category: 'Programming',
    duration: '6 months',
    instructor: 'Vikram Singh',
    status: 'active',
    createdAt: new Date('2024-01-01')
  },
  {
    id: 'CRS002',
    title: 'Data Science & Machine Learning',
    description: 'Python-based data science course with ML algorithms and real projects',
    price: 75000,
    thumbnail: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=300&h=200&fit=crop',
    studentsEnrolled: 89,
    revenueGenerated: 6675000,
    category: 'Data Science',
    duration: '8 months',
    instructor: 'Dr. Anita Rao',
    status: 'active',
    createdAt: new Date('2024-02-01')
  },
  {
    id: 'CRS003',
    title: 'Digital Marketing Mastery',
    description: 'Complete digital marketing course covering SEO, SEM, Social Media',
    price: 25000,
    thumbnail: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=300&h=200&fit=crop',
    studentsEnrolled: 234,
    revenueGenerated: 5850000,
    category: 'Marketing',
    duration: '4 months',
    instructor: 'Rohit Sharma',
    status: 'active',
    createdAt: new Date('2024-01-15')
  },
  {
    id: 'CRS004',
    title: 'Mobile App Development',
    description: 'React Native and Flutter course for cross-platform mobile development',
    price: 60000,
    thumbnail: 'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?w=300&h=200&fit=crop',
    studentsEnrolled: 67,
    revenueGenerated: 4020000,
    category: 'Mobile Development',
    duration: '5 months',
    instructor: 'Kavya Nair',
    status: 'active',
    createdAt: new Date('2024-03-01')
  }
]

// Mock Team Leads
export const mockTeamLeads: TeamLead[] = [
  {
    id: 'TL001',
    name: 'Misha Verma',
    email: 'misha.verma@adyapan.com',
    avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&h=150&fit=crop&crop=face',
    teamSize: 8,
    revenue: 2850000,
    conversionRate: 24.5,
    performance: {
      salesThisMonth: 34,
      targetsAchieved: 112,
      leadsConverted: 28
    }
  },
  {
    id: 'TL002',
    name: 'Donilton Harrington',
    email: 'donilton.h@adyapan.com',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop&crop=face',
    teamSize: 6,
    revenue: 2240000,
    conversionRate: 19.8,
    performance: {
      salesThisMonth: 28,
      targetsAchieved: 98,
      leadsConverted: 22
    }
  },
  {
    id: 'TL003',
    name: 'Grace Ruby',
    email: 'grace.ruby@adyapan.com',
    avatar: 'https://images.unsplash.com/photo-1494790108755-2616b332c2c2?w=150&h=150&fit=crop&crop=face',
    teamSize: 5,
    revenue: 3250000,
    conversionRate: 31.2,
    performance: {
      salesThisMonth: 42,
      targetsAchieved: 134,
      leadsConverted: 38
    }
  },
  {
    id: 'TL004',
    name: 'Jessira Lopez',
    email: 'jessira.lopez@adyapan.com',
    avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150&h=150&fit=crop&crop=face',
    teamSize: 7,
    revenue: 1950000,
    conversionRate: 22.1,
    performance: {
      salesThisMonth: 31,
      targetsAchieved: 87,
      leadsConverted: 25
    }
  }
]

// Mock Team Members
export const mockTeamMembers: TeamMember[] = [
  {
    id: 'TM001',
    name: 'Catherine Francisco',
    email: 'catherine.f@adyapan.com',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&h=150&fit=crop&crop=face',
    role: 'Sales Executive',
    teamLead: 'TL001',
    performance: {
      revenue: 425000,
      salesCount: 12,
      conversionRate: 18.5,
      leadsAssigned: 45,
      leadsConverted: 8
    },
    joinedAt: new Date('2024-02-01')
  },
  {
    id: 'TM002',
    name: 'Raj Patel',
    email: 'raj.patel@adyapan.com',
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&h=150&fit=crop&crop=face',
    role: 'Senior Sales Executive',
    teamLead: 'TL001',
    performance: {
      revenue: 675000,
      salesCount: 18,
      conversionRate: 25.2,
      leadsAssigned: 52,
      leadsConverted: 13
    },
    joinedAt: new Date('2024-01-15')
  }
]

// Mock Leads
export const mockLeads: Lead[] = [
  {
    id: 'LD001',
    name: 'Ananya Singh',
    email: 'ananya.singh@email.com',
    phone: '+91 9876543220',
    source: 'Website',
    status: 'new',
    value: 75000,
    course: 'Data Science & ML',
    notes: 'Interested in weekend batches',
    createdAt: new Date('2024-12-01'),
  },
  {
    id: 'LD002',
    name: 'Karan Mehta',
    email: 'karan.mehta@email.com',
    phone: '+91 9876543221',
    source: 'Social Media',
    status: 'contacted',
    value: 50000,
    course: 'Full Stack Development',
    notes: 'Previous programming experience',
    createdAt: new Date('2024-11-28'),
    lastContact: new Date('2024-12-01')
  },
  {
    id: 'LD003',
    name: 'Shreya Joshi',
    email: 'shreya.joshi@email.com',
    phone: '+91 9876543222',
    source: 'Referral',
    status: 'interested',
    value: 25000,
    course: 'Digital Marketing',
    notes: 'Wants to start own business',
    createdAt: new Date('2024-11-25'),
    lastContact: new Date('2024-11-30')
  },
  {
    id: 'LD004',
    name: 'Amit Kumar',
    email: 'amit.kumar@email.com',
    phone: '+91 9876543223',
    source: 'Google Ads',
    status: 'demo_scheduled',
    value: 60000,
    course: 'Mobile App Development',
    notes: 'Demo scheduled for Dec 5th',
    createdAt: new Date('2024-11-20'),
    lastContact: new Date('2024-12-02')
  },
  {
    id: 'LD005',
    name: 'Pooja Reddy',
    email: 'pooja.reddy@email.com',
    phone: '+91 9876543224',
    source: 'Website',
    status: 'negotiation',
    value: 50000,
    course: 'Full Stack Development',
    notes: 'Asking for discount',
    createdAt: new Date('2024-11-15'),
    lastContact: new Date('2024-12-01')
  }
]

// Mock Payments
export const mockPayments: Payment[] = [
  {
    id: 'PAY001',
    transactionId: 'TXN20241201001',
    student: mockStudents[0],
    course: mockCourses[0],
    amount: 50000,
    status: 'paid',
    dueDate: new Date('2024-11-30'),
    paidDate: new Date('2024-11-28'),
    paymentMethod: 'UPI'
  },
  {
    id: 'PAY002',
    transactionId: 'TXN20241201002',
    student: mockStudents[1],
    course: mockCourses[1],
    amount: 75000,
    status: 'pending',
    dueDate: new Date('2024-12-15'),
    paymentMethod: 'Bank Transfer'
  },
  {
    id: 'PAY003',
    transactionId: 'TXN20241201003',
    student: mockStudents[2],
    course: mockCourses[2],
    amount: 25000,
    status: 'overdue',
    dueDate: new Date('2024-11-25'),
    paymentMethod: 'Credit Card'
  }
]

// Mock Notifications
export const mockNotifications: Notification[] = [
  {
    id: 'NOT001',
    type: 'sales',
    title: 'New Sale Completed',
    message: 'Arjun Sharma purchased Full Stack Web Development course',
    isRead: false,
    createdAt: new Date('2024-12-02T10:30:00'),
    link: '/sales'
  },
  {
    id: 'NOT002',
    type: 'payment',
    title: 'Payment Overdue',
    message: 'Rahul Kumar has an overdue payment of ₹15,000',
    isRead: false,
    createdAt: new Date('2024-12-02T09:15:00'),
    link: '/payments'
  },
  {
    id: 'NOT003',
    type: 'lead',
    title: 'New Lead Assigned',
    message: 'Ananya Singh has been assigned to your team',
    isRead: true,
    createdAt: new Date('2024-12-01T16:45:00'),
    link: '/leads'
  }
]

// Mock Analytics Data
export const mockAnalyticsData: AnalyticsData = {
  revenue: {
    total: 28150625,
    monthly: 6525000,
    growth: 6.4,
    chartData: [
      { month: 'Jan', revenue: 4200000, sales: 84 },
      { month: 'Feb', revenue: 4800000, sales: 96 },
      { month: 'Mar', revenue: 5200000, sales: 104 },
      { month: 'Apr', revenue: 4900000, sales: 98 },
      { month: 'May', revenue: 5800000, sales: 116 },
      { month: 'Jun', revenue: 6100000, sales: 122 },
      { month: 'Jul', revenue: 5700000, sales: 114 },
      { month: 'Aug', revenue: 6300000, sales: 126 },
      { month: 'Sep', revenue: 5900000, sales: 118 },
      { month: 'Oct', revenue: 6200000, sales: 124 },
      { month: 'Nov', revenue: 6525000, sales: 130 },
      { month: 'Dec', revenue: 4350000, sales: 87 }
    ]
  },
  students: {
    total: 3286,
    active: 2847,
    growth: 3.6,
    chartData: [
      { month: 'Jan', students: 2456, active: 2123 },
      { month: 'Feb', students: 2578, active: 2234 },
      { month: 'Mar', students: 2698, active: 2345 },
      { month: 'Apr', students: 2789, active: 2423 },
      { month: 'May', students: 2887, active: 2501 },
      { month: 'Jun', students: 2965, active: 2578 },
      { month: 'Jul', students: 3021, active: 2623 },
      { month: 'Aug', students: 3098, active: 2689 },
      { month: 'Sep', students: 3156, active: 2734 },
      { month: 'Oct', students: 3214, active: 2789 },
      { month: 'Nov', students: 3286, active: 2847 },
      { month: 'Dec', students: 3298, active: 2856 }
    ]
  },
  sales: {
    total: 547,
    monthly: 130,
    growth: 2.7,
    chartData: [
      { month: 'Jan', sales: 84, revenue: 4200000 },
      { month: 'Feb', sales: 96, revenue: 4800000 },
      { month: 'Mar', sales: 104, revenue: 5200000 },
      { month: 'Apr', sales: 98, revenue: 4900000 },
      { month: 'May', sales: 116, revenue: 5800000 },
      { month: 'Jun', sales: 122, revenue: 6100000 },
      { month: 'Jul', sales: 114, revenue: 5700000 },
      { month: 'Aug', sales: 126, revenue: 6300000 },
      { month: 'Sep', sales: 118, revenue: 5900000 },
      { month: 'Oct', sales: 124, revenue: 6200000 },
      { month: 'Nov', sales: 130, revenue: 6525000 },
      { month: 'Dec', sales: 87, revenue: 4350000 }
    ]
  },
  payments: {
    pending: 10125000,
    overdue: 2340000,
    collected: 15685625,
    chartData: [
      { month: 'Jan', collected: 4200000, pending: 850000 },
      { month: 'Feb', collected: 4800000, pending: 920000 },
      { month: 'Mar', collected: 5200000, pending: 1100000 },
      { month: 'Apr', collected: 4900000, pending: 980000 },
      { month: 'May', collected: 5800000, pending: 1200000 },
      { month: 'Jun', collected: 6100000, pending: 1250000 },
      { month: 'Jul', collected: 5700000, pending: 1150000 },
      { month: 'Aug', collected: 6300000, pending: 1300000 },
      { month: 'Sep', collected: 5900000, pending: 1180000 },
      { month: 'Oct', collected: 6200000, pending: 1240000 },
      { month: 'Nov', collected: 6525000, pending: 1305000 },
      { month: 'Dec', collected: 4350000, pending: 870000 }
    ]
  }
}