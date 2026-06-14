const { PrismaClient } = require('@prisma/client')
require('dotenv').config()

const prisma = new PrismaClient()

const addDays = (date, days) => {
  const result = new Date(date)
  result.setDate(result.getDate() + days)
  return result
}

async function ensureTeam(name, teamLeaderId) {
  const existing = await prisma.team.findFirst({ where: { name } })

  if (existing) {
    return prisma.team.update({
      where: { id: existing.id },
      data: { teamLeaderId },
    })
  }

  return prisma.team.create({
    data: { name, teamLeaderId },
  })
}

async function main() {
  // Ensure a dedicated admin user exists
  await prisma.user.upsert({
    where: { email: 'admin@adyapan.com' },
    update: {
      name: 'Admin User',
      mobile: 'admin',
      role: 'ADMIN',
      isActive: true,
    },
    create: {
      name: 'Admin User',
      email: 'admin@adyapan.com',
      mobile: 'admin',
      role: 'ADMIN',
      isActive: true,
    },
  })

  await prisma.user.upsert({
    where: { email: 'hr@adyapan.com' },
    update: {
      name: 'HR Manager',
      mobile: 'hr',
      designation: 'Human Resources',
      specialization: 'Human Resources',
      role: 'HR',
      isActive: true,
    },
    create: {
      name: 'HR Manager',
      email: 'hr@adyapan.com',
      mobile: 'hr',
      designation: 'Human Resources',
      specialization: 'Human Resources',
      role: 'HR',
      isActive: true,
    },
  })

  // Ensure naveen is not admin (set to TEAM_LEADER if present)
  try {
    await prisma.user.updateMany({
      where: { email: 'naveen@adyapan.com' },
      data: { role: 'TEAM_LEADER' },
    })
  } catch (e) {
    // ignore
  }

  const teamLeaders = []

  for (let index = 1; index <= 10; index += 1) {
    const leader = await prisma.user.upsert({
      where: { email: `teamleader${index}@adyapan.com` },
      update: {
        name: `Team Leader ${index}`,
        mobile: `90000010${String(index).padStart(2, '0')}`,
        role: 'TEAM_LEADER',
        isActive: true,
      },
      create: {
        name: `Team Leader ${index}`,
        email: `teamleader${index}@adyapan.com`,
        mobile: `90000010${String(index).padStart(2, '0')}`,
        role: 'TEAM_LEADER',
        isActive: true,
      },
    })

    teamLeaders.push(leader)
  }

  const teams = []
  for (let index = 1; index <= 10; index += 1) {
    const team = await ensureTeam(`Demo Team ${index}`, teamLeaders[index - 1].id)

    await prisma.user.update({
      where: { id: teamLeaders[index - 1].id },
      data: { teamId: team.id },
    })

    teams.push(team)
  }

  const salesMembers = []
  for (let index = 1; index <= 30; index += 1) {
    const team = teams[(index - 1) % teams.length]
    const member = await prisma.user.upsert({
      where: { email: `sales${index}@adyapan.com` },
      update: {
        name: `Sales Member ${index}`,
        mobile: `90000020${String(index).padStart(2, '0')}`,
        role: 'SALES_MEMBER',
        teamId: team.id,
        isActive: true,
      },
      create: {
        name: `Sales Member ${index}`,
        email: `sales${index}@adyapan.com`,
        mobile: `90000020${String(index).padStart(2, '0')}`,
        role: 'SALES_MEMBER',
        teamId: team.id,
        isActive: true,
      },
    })

    salesMembers.push(member)
  }

  const courseInputs = [
    ['Full Stack Web Development', 'Technology', 49999, 180, 'Aarav Mehta'],
    ['Data Analytics Mastery', 'Analytics', 39999, 120, 'Nisha Rao'],
    ['Digital Marketing Pro', 'Marketing', 24999, 90, 'Kabir Sharma'],
    ['UI UX Design Bootcamp', 'Design', 29999, 100, 'Meera Kapoor'],
    ['Spoken English Accelerator', 'Communication', 14999, 60, 'Rohan Sen'],
  ]

  const courses = []
  for (const [name, category, price, durationDays, instructorName] of courseInputs) {
    const existingCourse = await prisma.course.findFirst({ where: { name } })
    const courseData = {
      name,
      category,
      price,
      durationDays,
      instructorName,
      description: `${name} demo course for Adyapan CRM.`,
      isActive: true,
    }

    const course = existingCourse
      ? await prisma.course.update({ where: { id: existingCourse.id }, data: courseData })
      : await prisma.course.create({ data: courseData })

    courses.push(course)
  }

  const students = []
  for (let index = 1; index <= 20; index += 1) {
    const salesperson = salesMembers[(index - 1) % salesMembers.length]
    const team = teams[(index - 1) % teams.length]
    const course = courses[(index - 1) % courses.length]

    const leadMobile = `910000${String(index).padStart(4, '0')}`
    const existingLead = await prisma.lead.findFirst({ where: { mobile: leadMobile } })
    const leadData = {
      name: `Demo Lead ${index}`,
      email: `lead${index}@example.com`,
      source: index % 2 === 0 ? 'Website' : 'Referral',
      status: 'CONVERTED',
      assignedToId: salesperson.id,
      teamId: team.id,
      courseInterestedId: course.id,
    }

    const lead = existingLead
      ? await prisma.lead.update({
        where: { id: existingLead.id },
        data: leadData,
      })
      : await prisma.lead.create({
        data: {
          ...leadData,
          mobile: leadMobile,
        },
      })

    const student = await prisma.student.upsert({
      where: { email: `student${index}@example.com` },
      update: {
        name: `Demo Student ${index}`,
        mobile: `920000${String(index).padStart(4, '0')}`,
        createdFromLeadId: lead.id,
      },
      create: {
        name: `Demo Student ${index}`,
        email: `student${index}@example.com`,
        mobile: `920000${String(index).padStart(4, '0')}`,
        createdFromLeadId: lead.id,
      },
    })

    students.push({ student, salesperson, team, course })
  }

  for (let index = 0; index < students.length; index += 1) {
    const { student, salesperson, team, course } = students[index]
    const paidAmount = index % 3 === 0 ? Number(course.price) : Math.round(Number(course.price) / 2)
    const pendingAmount = Number(course.price) - paidAmount
    const startDate = addDays(new Date(), index)
    const endDate = addDays(startDate, course.durationDays)

    const enrollmentData = {
      studentId: student.id,
      courseId: course.id,
      salespersonId: salesperson.id,
      teamId: team.id,
      totalCourseFee: course.price,
      paidAmount,
      pendingAmount,
      paymentStatus: pendingAmount === 0 ? 'PAID' : 'PARTIAL',
      courseStartDate: startDate,
      courseEndDate: endDate,
      courseDurationDays: course.durationDays,
      accessValidTill: endDate,
    }
    const existingEnrollment = await prisma.enrollment.findFirst({
      where: {
        studentId: student.id,
        courseId: course.id,
      },
    })
    const enrollment = existingEnrollment
      ? await prisma.enrollment.update({ where: { id: existingEnrollment.id }, data: enrollmentData })
      : await prisma.enrollment.create({ data: enrollmentData })

    const paymentData = {
      enrollmentId: enrollment.id,
      studentId: student.id,
      courseId: course.id,
      salespersonId: salesperson.id,
      teamId: team.id,
      amountPaid: paidAmount,
      paymentMode: index % 2 === 0 ? 'CASHFREE' : 'UPI',
      paymentStatus: 'PAID',
      cashfreeOrderId: index % 2 === 0 ? `order_demo_${index + 1}` : null,
      cashfreePaymentId: index % 2 === 0 ? `pay_demo_${index + 1}` : null,
      cashfreeSignature: index % 2 === 0 ? `signature_demo_${index + 1}` : null,
      dueAmount: pendingAmount,
      dueDate: pendingAmount > 0 ? addDays(new Date(), 30) : null,
      paidAt: new Date(),
    }
    const existingPayment = await prisma.payment.findFirst({
      where: { enrollmentId: enrollment.id },
    })
    const payment = existingPayment
      ? await prisma.payment.update({ where: { id: existingPayment.id }, data: paymentData })
      : await prisma.payment.create({ data: paymentData })

    const saleData = {
      enrollmentId: enrollment.id,
      studentId: student.id,
      courseId: course.id,
      salespersonId: salesperson.id,
      teamId: team.id,
      amount: paidAmount,
      saleStatus: pendingAmount === 0 ? 'SUCCESS' : 'PARTIAL',
      paymentId: payment.id,
    }
    const existingSale = await prisma.sale.findFirst({
      where: { paymentId: payment.id },
    })

    if (existingSale) {
      await prisma.sale.update({ where: { id: existingSale.id }, data: saleData })
    } else {
      await prisma.sale.create({ data: saleData })
    }
  }

  console.log('Seed completed: teams, users, courses, students, enrollments, payments, and sales created.')
}

main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
