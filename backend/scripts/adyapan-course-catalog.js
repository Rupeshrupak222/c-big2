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
  { price: 3000, durationDays: 30 },
  { price: 3500, durationDays: 45 },
  { price: 5000, durationDays: 90 },
  { price: 15000, durationDays: 120 },
]

function buildAdyapanCourseCatalog() {
  return courseCategories.flatMap(({ category, courses }, categoryIndex) =>
    courses.map((name, courseIndex) => {
      const plan = planCycle[(categoryIndex + courseIndex) % planCycle.length]

      return {
        name,
        category,
        price: plan.price,
        durationDays: plan.durationDays,
        instructorName: 'Adyapan Mentor',
        description: `${name} program with industry training, projects, certification, and placement-focused career support.`,
        isActive: true,
      }
    }),
  )
}

module.exports = {
  buildAdyapanCourseCatalog,
}
