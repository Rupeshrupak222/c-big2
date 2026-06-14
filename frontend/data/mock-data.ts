import {
  AnalyticsData,
  Course,
  Lead,
  Notification,
  Payment,
  Student,
  TeamLead,
  TeamMember,
  User,
} from '@/types'

export const mockUsers: User[] = []

export const mockStudents: Student[] = []

const courseCategories = [
  {
    category: 'CSE / IT DOMAINS',
    courses: [
      'Full Stack Web Development',
      'Frontend Development',
      'Backend Development',
      'MERN Stack Development',
      'Python Programming',
      'Java Programming',
      'C Programming',
      'C++ Programming',
      'Data Structures & Algorithms',
      'Data Science',
      'Machine Learning',
      'Artificial Intelligence',
      'Generative AI',
      'Cloud Computing',
      'AWS Cloud',
      'DevOps',
      'Cyber Security',
      'Ethical Hacking',
      'UI UX Design',
      'Mobile App Development',
      'Android Development',
      'iOS Development',
      'Data Analytics',
      'SQL & Database Management',
      'Blockchain Development',
      'Internet of Things',
    ],
  },
  {
    category: 'MANAGEMENT & COMMERCE',
    courses: [
      'Digital Marketing',
      'Business Analytics',
      'Human Resource Management',
      'Finance Management',
      'Marketing Management',
      'Operations Management',
      'Entrepreneurship',
      'Accounting & Tally',
      'GST & Taxation',
      'Stock Market & Trading',
      'Banking & Insurance',
      'Business Development',
      'Sales Management',
      'Supply Chain Management',
      'Project Management',
    ],
  },
  {
    category: 'ECE DOMAINS',
    courses: [
      'Embedded Systems',
      'VLSI Design',
      'PCB Design',
      'Robotics',
      'Communication Systems',
    ],
  },
  {
    category: 'ECONOMICS',
    courses: [
      'Applied Economics',
      'Econometrics',
      'Financial Economics',
      'Development Economics',
    ],
  },
  {
    category: 'MECHANICAL ENGINEERING',
    courses: [
      'AutoCAD Mechanical',
      'SolidWorks',
      'CATIA',
      'HVAC Design',
    ],
  },
  {
    category: 'BIO & LIFE SCIENCES',
    courses: [
      'Biotechnology',
      'Bioinformatics',
      'Microbiology',
      'Clinical Research',
      'Pharmaceutical Sciences',
      'Genetics',
      'Food Technology',
      'Medical Coding',
      'Laboratory Techniques',
      'Environmental Science',
    ],
  },
  {
    category: 'CIVIL ENGINEERING',
    courses: ['AutoCAD Civil'],
  },
]

const planCycle = [
  { price: 3000, duration: '30 Days' },
  { price: 3500, duration: '45 Days' },
  { price: 5000, duration: '3 Months' },
  { price: 15000, duration: '4 Months' },
]

function toCourseId(title: string) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
}

export const mockCourses: Course[] = courseCategories.flatMap(({ category, courses }, categoryIndex) =>
  courses.map((title, courseIndex) => {
    const plan = planCycle[(categoryIndex + courseIndex) % planCycle.length]

    return {
      id: toCourseId(title),
      title,
      description: `${title} program with industry training, projects, certification, and placement-focused career support.`,
      price: plan.price,
      studentsEnrolled: 0,
      revenueGenerated: 0,
      category,
      duration: plan.duration,
      instructor: 'Adyapan Mentor',
      status: 'active',
      createdAt: new Date('2026-06-11T00:00:00.000Z'),
    }
  }),
)

export const mockTeamLeads: TeamLead[] = []

export const mockTeamMembers: TeamMember[] = []

export const mockLeads: Lead[] = []

export const mockPayments: Payment[] = []

export const mockNotifications: Notification[] = []

const zeroMonthlyChart = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
]

export const mockAnalyticsData: AnalyticsData = {
  revenue: {
    total: 0,
    monthly: 0,
    growth: 0,
    chartData: zeroMonthlyChart.map(month => ({ month, revenue: 0, sales: 0 })),
  },
  students: {
    total: 0,
    active: 0,
    growth: 0,
    chartData: zeroMonthlyChart.map(month => ({ month, students: 0, active: 0 })),
  },
  sales: {
    total: 0,
    monthly: 0,
    growth: 0,
    chartData: zeroMonthlyChart.map(month => ({ month, sales: 0, revenue: 0 })),
  },
  payments: {
    pending: 0,
    overdue: 0,
    collected: 0,
    chartData: zeroMonthlyChart.map(month => ({ month, collected: 0, pending: 0 })),
  },
}
