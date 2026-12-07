/**
 * CRM Built-in Public Lead Capture Service (/lead-form & /lead-form/[empCode])
 *
 * Replaces external Google Form dependency with a fast, single-page native CRM form.
 * Preserves the exact fields and domain catalog from the Google Form + Course Brochure
 * (including Bioinformatics and Pharmacovigilance), while keeping Student Referral Code
 * strictly separate from Employee/Counselor Code attribution.
 */

const { isLeadGenUser, getLeadGenDirectory, resolveLeadGen } = require('./lead-gen-directory')
const { recordLeadActivity, handleDuplicateInquiryOnLead, normalizePhone10 } = require('./lead-governance-service')
const {
  normalizePhone,
  normalizeEmail,
  normalizeName,
  validatePhone,
} = require('./google-forms-service')

const SOURCE_CRM_LEAD_FORM = 'crm_lead_form'

const YEAR_OF_STUDY_OPTIONS = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
  'Pass out/Graduated',
]

const PREFERRED_LANGUAGE_OPTIONS = [
  'HINDI/English',
  'MARATHI/ENGLISH',
  'TELUGU/ENGLISH',
  'TAMIL/ENGLISH',
  'KANNADA/ENGLISH',
  'Others',
]

const LEAD_CAPTURE_COURSE_CATEGORIES = [
  {
    id: 'cse',
    label: 'Computer Science & IT',
    courses: [
      '.NET',
      'Agentic AI',
      'AI',
      'AI (Generative & Agentic)',
      'AI with ML',
      'AI/ML',
      'Android App Development',
      'App Development',
      'AR/VR',
      'AWS',
      'Azure',
      'Blockchain',
      'Blockchain & Bitcoin',
      'Business Analytics',
      'CCNA 200-301',
      'Cloud Computing',
      'Cybersecurity',
      'Data Analytics',
      'Data Engineering',
      'Data Science',
      'Data Structures',
      'Deep Learning',
      'Devops',
      'Docker',
      'DSA & System Design',
      'DSA with Python',
      'Ethical Hacking with Linux',
      'Full Stack Development',
      'Full Stack Web Development',
      'Gen AI & Agentic AI',
      'Generative AI & LLM',
      'Java',
      'Java Full Stack',
      'Java Interviews',
      'Machine Learning (ML)',
      'Manual Testing',
      'Metaverse',
      'ML with Python',
      'Mobile App Development',
      'Programming in Java',
      'Programming in Python',
      'Python',
      'Python Full Stack Development',
      'Quantum Computing',
      'SAS Programming',
      'Selenium Testing',
      'ServiceNow',
      'Snowflake Zero to Hero',
      'Spring Boot',
      'Unix / Linux',
      'Web Development',
      'Web3',
    ].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })),
  },
  {
    id: 'ece',
    label: 'ECE / EEE & Core Tech',
    courses: [
      'Drone Engineering',
      'Electrical CAD',
      'Embedded System',
      'Industrial Robotics',
      'IOT',
      'MATLAB-A',
      'Robotics',
      'VLSI',
    ].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })),
  },
  {
    id: 'mech',
    label: 'Mechanical & Civil',
    courses: [
      'AutoCAD',
      'Car Designing',
      'CATIA',
      'Construction Planning',
      'HEV - Hybrid Electric Vehicle',
      'IC Engine Design',
      'Machine Design',
      'Product Management',
      'Project Management',
    ].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })),
  },
  {
    id: 'chemical',
    label: 'Chemical & Petroleum',
    courses: [
      'Aspen HYSYS',
      'Aspen Plus',
      'Aspen Plus 2',
      'Chemistry',
      'Petroleum Engineering',
    ].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })),
  },
  {
    id: 'management',
    label: 'Management & Finance',
    courses: [
      'ACCA F4 Business',
      'Advanced Product Management',
      'Digital Marketing',
      'Digital Marketing & Growth Strategy',
      'Finance',
      'HRM – Human Resource & Management',
      'Investment banking & Finance',
      'Microsoft Excel',
      'Operation & Supply Chain',
      'Placement Preparation',
      'Placement Preparation & Aptitude',
      'Power BI',
      'Product & Project Management',
      'Salesforce',
      'SAP',
      'SAP ABAP Basic / Advance',
      'SAP FICO',
      'SAP GRC ARM',
      'SAP MM',
      'SAP Security',
      'SAP SuccessFactors',
      'SAP UI5 Fiori',
      'Startup & Entrepreneurship',
      'Stock Market',
      'Supply Chain Management',
    ].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })),
  },
  {
    id: 'pharma',
    label: 'Medical, Pharma & Bio',
    courses: [
      'Bioinformatics',
      'Biostatistics',
      'Clinical SaaS',
      'Clinical SAS',
      'Clinical Trail & Research (Pharma)',
      'Genetic Engineering',
      'Medical Coding (Pharma)',
      'Medical New',
      'Microbiology',
      'Molecular Biology',
      'Nanotechnology (Pharma/ECE)',
      'Nutrition & Health Management',
      'Pediatrics',
      'Pharmacovigilance',
      'Psychology (Health Science)',
    ].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })),
  },
  {
    id: 'agriculture',
    label: 'Agriculture',
    courses: [
      'Agriculture',
    ],
  },
  {
    id: 'design',
    label: 'Design & Creative',
    courses: [
      'Graphic Design',
      'UI/UX (Design)',
    ].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })),
  },
  {
    id: 'other',
    label: 'Other',
    courses: [
      'Other',
    ],
  },
]

const LEAD_CAPTURE_COURSES = Array.from(
  new Set(LEAD_CAPTURE_COURSE_CATEGORIES.flatMap(cat => cat.courses))
).sort((a, b) => {
  if (a === 'Other') return 1
  if (b === 'Other') return -1
  return a.localeCompare(b, 'en', { sensitivity: 'base' })
})

let leadCounselorSchemaReadyPromise = null

function hasLeadField(prismaClient, fieldName) {
  try {
    if (prismaClient?.lead?.fields && Object.prototype.hasOwnProperty.call(prismaClient.lead.fields, fieldName)) {
      return true
    }
  } catch {
    // ignore
  }
  try {
    const { Prisma } = require('@prisma/client')
    const leadModel = Prisma?.dmmf?.datamodel?.models?.find(m => m.name === 'Lead')
    if (leadModel && Array.isArray(leadModel.fields)) {
      return leadModel.fields.some(f => f.name === fieldName)
    }
  } catch {
    // ignore
  }
  return false
}

function hasLeadCounselorField(prismaClient) {
  return hasLeadField(prismaClient, 'counselorCode')
}

function ensureLeadCounselorColumn(prismaClient) {
  if (!prismaClient || typeof prismaClient.$executeRawUnsafe !== 'function') {
    return Promise.resolve()
  }
  if (leadCounselorSchemaReadyPromise) return leadCounselorSchemaReadyPromise
  leadCounselorSchemaReadyPromise = Promise.all([
    prismaClient.$executeRawUnsafe(`ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "counselorCode" TEXT`),
    prismaClient.$executeRawUnsafe(`ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "referFriends" TEXT`),
    prismaClient.$executeRawUnsafe(`ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "callResponse" TEXT`),
    prismaClient.$executeRawUnsafe(`ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "lastCallAt" TIMESTAMP(3)`),
    prismaClient.$executeRawUnsafe(`ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "callAttempts" INTEGER NOT NULL DEFAULT 0`),
    prismaClient.$executeRawUnsafe(`ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "lastCallNote" TEXT`),
    prismaClient.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "Lead_counselorCode_idx" ON "Lead"("counselorCode")`),
    prismaClient.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "Lead_callResponse_idx" ON "Lead"("callResponse")`),
  ]).catch(err => {
    leadCounselorSchemaReadyPromise = null
    console.warn('[lead-capture] Could not ensure lead extra columns:', err?.message || err)
  })
  return leadCounselorSchemaReadyPromise
}

/**
 * Determine the employee attribution code for a Lead:
 * - For native CRM Lead Form submissions (`crm_lead_form`), ONLY use `counselorCode`
 *   (because `referralCode` on that form is the student's separate referral code).
 * - For legacy Google Form submissions, use `counselorCode || referralCode`.
 */
function getLeadAttributionCode(lead) {
  if (!lead) return null
  if (lead.counselorCode) return String(lead.counselorCode).trim()
  if (lead.source === SOURCE_CRM_LEAD_FORM) return null
  return lead.referralCode ? String(lead.referralCode).trim() : null
}

/**
 * When running locally before `prisma generate` includes `counselorCode` / `callResponse`,
 * backfill extra scalar Lead fields onto Lead rows from PostgreSQL if possible.
 */
async function attachCounselorCodesIfUnmapped(prismaClient, leads) {
  if (!Array.isArray(leads) || leads.length === 0) return leads
  const hasAll = hasLeadField(prismaClient, 'counselorCode') && hasLeadField(prismaClient, 'callResponse')
  if (hasAll) return leads
  if (!prismaClient || typeof prismaClient.$queryRawUnsafe !== 'function') return leads
  const ids = leads.map(l => l && l.id).filter(Boolean)
  if (ids.length === 0) return leads
  try {
    await ensureLeadCounselorColumn(prismaClient)
    const placeholders = ids.map((_, idx) => `$${idx + 1}`).join(', ')
    const rows = await prismaClient.$queryRawUnsafe(
      `SELECT "id", "counselorCode", "referFriends", "callResponse", "lastCallAt", "callAttempts", "lastCallNote" FROM "Lead" WHERE "id" IN (${placeholders})`,
      ...ids
    )
    const map = new Map((rows || []).map(r => [r.id, r]))
    return leads.map(l => {
      const extra = l && map.get(l.id)
      if (!extra) return l
      return {
        ...l,
        counselorCode: l.counselorCode ?? extra.counselorCode ?? null,
        referFriends: l.referFriends ?? extra.referFriends ?? null,
        callResponse: l.callResponse ?? extra.callResponse ?? null,
        lastCallAt: l.lastCallAt ?? extra.lastCallAt ?? null,
        callAttempts: l.callAttempts ?? extra.callAttempts ?? 0,
        lastCallNote: l.lastCallNote ?? extra.lastCallNote ?? null,
      }
    })
  } catch {
    return leads
  }
}

function getLeadCaptureOptions() {
  return {
    categories: LEAD_CAPTURE_COURSE_CATEGORIES,
    courses: LEAD_CAPTURE_COURSES,
    yearOptions: YEAR_OF_STUDY_OPTIONS,
    languageOptions: PREFERRED_LANGUAGE_OPTIONS,
  }
}

function parseCrDetails({ crDetails, crName, crNumber }) {
  const explicitName = typeof crName === 'string' ? crName.trim() : ''
  const explicitNum = normalizePhone(crNumber)
  if (explicitName || explicitNum) {
    return {
      crName: explicitName || null,
      crNumber: explicitNum || null,
    }
  }

  const combined = typeof crDetails === 'string' ? crDetails.trim() : ''
  if (!combined) return { crName: null, crNumber: null }

  const phoneMatch = combined.match(/(?:\+?91[\s-]?)?([6-9]\d{9}|\d{10,12})/)
  const extractedNum = phoneMatch ? normalizePhone(phoneMatch[0]) : null
  const cleanedName = phoneMatch
    ? combined.replace(phoneMatch[0], '').replace(/[-|:,/()]+/g, ' ').replace(/\s+/g, ' ').trim()
    : combined

  return {
    crName: cleanedName || null,
    crNumber: extractedNum || null,
  }
}

function isDbConnectionError(err) {
  const code = String(err?.code || '').toUpperCase()
  if (['P1000', 'P1001', 'P1002', 'P1010', 'ECONNREFUSED', 'ETIMEDOUT'].includes(code)) return true
  const msg = String(err?.message || '').toLowerCase()
  return (
    msg.includes("can't reach database server") ||
    msg.includes('denied access') ||
    msg.includes('authentication failed') ||
    msg.includes('permission denied') ||
    msg.includes('etimedout') ||
    msg.includes('econnrefused') ||
    msg.includes('connect')
  )
}

/**
 * Resolve an employee/intern counselor code (e.g. ADP1499 or INT-01) from DB or Lead Gen directory.
 */
async function resolveEmployeeByCode(prisma, rawCode) {
  const cleaned = String(rawCode || '').trim()
  if (!cleaned) {
    return { valid: false, message: 'Counselor code is empty' }
  }
  const normalizedCode = cleaned.toUpperCase().replace(/\s+/g, '')

  // Reject scholarship / promo codes mistakenly typed into counselor code
  if (/^(ADY|SCHOLAR|DISCOUNT|COUPON|OFFER)/i.test(normalizedCode) || /%\d*/.test(normalizedCode)) {
    return { valid: false, message: 'Scholarship/discount codes cannot be used as counselor code' }
  }

  // 1. Query live DB users first
  if (prisma && typeof prisma.user?.findFirst === 'function') {
    try {
      const dbUser = await prisma.user.findFirst({
        where: {
          isActive: true,
          OR: [
            { employeeId: { equals: normalizedCode, mode: 'insensitive' } },
            { internCode: { equals: normalizedCode, mode: 'insensitive' } },
            { id: cleaned },
            { email: { equals: cleaned, mode: 'insensitive' } },
          ],
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          employeeId: true,
          internCode: true,
          isTemporary: true,
          isLeadGen: true,
          designation: true,
          specialization: true,
          teamId: true,
          team: { select: { id: true, name: true, teamLeader: { select: { name: true, employeeId: true } } } },
          leadingTeam: { select: { id: true, name: true } },
        },
      })

      if (dbUser) {
        const canonicalCode = String(dbUser.employeeId || dbUser.internCode || normalizedCode).trim().toUpperCase()
        return {
          valid: true,
          empCode: canonicalCode,
          employeeName: dbUser.name,
          email: dbUser.email,
          role: dbUser.role,
          isLeadGen: isLeadGenUser(dbUser),
          isTeamLeader: dbUser.role === 'TEAM_LEADER' || dbUser.role === 'LEAD_GEN_TEAM_LEADER',
          isTemporary: Boolean(dbUser.isTemporary),
          internCode: dbUser.internCode || null,
          teamLeader: dbUser.team?.teamLeader?.name || null,
          teamLeaderCode: dbUser.team?.teamLeader?.employeeId || null,
          userId: dbUser.id,
        }
      }

      // Check active Lead Gen directory entries
      const directory = await getLeadGenDirectory(prisma)
      const dirMatch = resolveLeadGen(cleaned, directory)
      if (dirMatch && !dirMatch.isUnregistered) {
        return {
          valid: true,
          empCode: dirMatch.code,
          employeeName: dirMatch.name,
          email: dirMatch.email,
          isLeadGen: true,
          isTeamLeader: Boolean(dirMatch.isTeamLeader),
          isTemporary: Boolean(dirMatch.isTemporary),
          internCode: dirMatch.internCode || null,
          teamLeader: dirMatch.teamLeader || null,
          teamLeaderCode: dirMatch.teamLeaderCode || null,
          userId: dirMatch.id || null,
        }
      }
    } catch (err) {
      if (!isDbConnectionError(err)) {
        throw err
      }
      // Fall through to mock fallback in dev mode
    }
  }

  if (process.env.NODE_ENV !== 'production') {
    try {
      const mockStore = require('./mock-store')
      const mockUsers = Array.isArray(mockStore.MOCK_USERS) ? mockStore.MOCK_USERS : []
      const mockMatch = mockUsers.find(u =>
        u.isActive !== false && (
          String(u.employeeId || '').toUpperCase() === normalizedCode ||
          String(u.internCode || '').toUpperCase() === normalizedCode ||
          u.id === cleaned ||
          String(u.email || '').toLowerCase() === cleaned.toLowerCase()
        )
      )
      if (mockMatch) {
        const canonicalCode = String(mockMatch.employeeId || mockMatch.internCode || normalizedCode).trim().toUpperCase()
        return {
          valid: true,
          empCode: canonicalCode,
          employeeName: mockMatch.name,
          email: mockMatch.email,
          isLeadGen: isLeadGenUser(mockMatch),
          isTeamLeader: mockMatch.role === 'TEAM_LEADER' || mockMatch.role === 'LEAD_GEN_TEAM_LEADER',
          isTemporary: Boolean(mockMatch.isTemporary),
          internCode: mockMatch.internCode || null,
          userId: mockMatch.id,
        }
      }
      const mockDir = typeof mockStore.getMockLeadGenDirectory === 'function' ? mockStore.getMockLeadGenDirectory() : []
      const resolvedMock = resolveLeadGen(cleaned, mockDir)
      if (resolvedMock && !resolvedMock.isUnregistered) {
        return {
          valid: true,
          empCode: resolvedMock.code,
          employeeName: resolvedMock.name,
          email: resolvedMock.email,
          isLeadGen: true,
          isTeamLeader: Boolean(resolvedMock.isTeamLeader),
          isTemporary: Boolean(resolvedMock.isTemporary),
          internCode: resolvedMock.internCode || null,
        }
      }
    } catch {
      // ignore
    }
  }

  return { valid: false, empCode: normalizedCode, message: 'Counselor / Employee code not found' }
}

/**
 * Process a public single-page Lead Capture form submission.
 */
async function processPublicLeadCapture(prisma, body = {}, options = {}) {
  if (!body || typeof body !== 'object') {
    return { statusCode: 400, body: { success: false, message: 'Request body is required' } }
  }

  // Extract & normalize inputs (accept both camelCase UI payload & Google Form-style aliases)
  const rawName = body.studentName || body.name || ''
  const name = normalizeName(rawName)
  if (!name || name.length < 2) {
    return { statusCode: 400, body: { success: false, message: 'Student full name is required (at least 2 characters)' } }
  }
  if (typeof options.isGibberishName === 'function' && options.isGibberishName(name)) {
    return { statusCode: 400, body: { success: false, message: 'Please enter a valid student name' } }
  }

  const email = normalizeEmail(body.collegeEmail || body.studentEmail || body.email)
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { statusCode: 400, body: { success: false, message: 'Valid College Mail ID is required' } }
  }

  const personalEmail = normalizeEmail(body.personalEmail)
  if (!personalEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(personalEmail)) {
    return { statusCode: 400, body: { success: false, message: 'Valid Personal Email ID is required' } }
  }

  const rawPhone = body.phoneNumber || body.phone || body.mobile || ''
  const phone = normalizePhone(rawPhone)
  const phoneCheck = validatePhone(phone)
  if (!phoneCheck.valid) {
    return { statusCode: 400, body: { success: false, message: `Phone Number: ${phoneCheck.message}` } }
  }
  const cleanPhone10 = normalizePhone10(phone)
  if (!cleanPhone10 || cleanPhone10.length !== 10) {
    return { statusCode: 400, body: { success: false, message: 'Phone Number must be a valid 10-digit mobile number' } }
  }

  const rawWhatsapp = body.whatsappNumber || body.whatsapp || ''
  const whatsappNormalized = normalizePhone(rawWhatsapp)
  const whatsappCheck = validatePhone(whatsappNormalized)
  if (!whatsappCheck.valid) {
    return { statusCode: 400, body: { success: false, message: `WhatsApp Number: ${whatsappCheck.message}` } }
  }
  const whatsappNumber = normalizePhone10(whatsappNormalized) || whatsappNormalized

  const collegeName = String(body.collegeName || '').trim()
  if (!collegeName) {
    return { statusCode: 400, body: { success: false, message: 'College Name is required' } }
  }

  const branchDepartment = String(body.branchDepartment || body.branch || '').trim()
  if (!branchDepartment) {
    return { statusCode: 400, body: { success: false, message: 'Branch / Department is required' } }
  }

  const yearOfStudy = String(body.yearOfStudy || '').trim()
  if (!yearOfStudy) {
    return { statusCode: 400, body: { success: false, message: 'Year of Study is required' } }
  }

  const otherDomain = String(body.otherDomain || '').trim()
  const rawDomains = Array.isArray(body.interestedDomains)
    ? body.interestedDomains.map(d => String(d || '').trim()).filter(Boolean)
    : String(body.interestedDomains || '').split(',').map(d => d.trim()).filter(Boolean)
  if (rawDomains.length === 0) {
    return { statusCode: 400, body: { success: false, message: 'Please select at least one Interested Domain' } }
  }
  const normalizedDomains = rawDomains.map(d =>
    d.toLowerCase() === 'other' && otherDomain ? `Other (${otherDomain})` : d
  )
  const interestedDomains = Array.from(new Set(normalizedDomains)).join(', ')
  const primaryCourse = normalizedDomains[0]

  const otherLanguage = String(body.otherLanguage || '').trim()
  let preferredLanguages = Array.isArray(body.preferredLanguage || body.preferredLanguages)
    ? (body.preferredLanguage || body.preferredLanguages).map(l => String(l || '').trim()).filter(Boolean).join(', ')
    : String(body.preferredLanguage || body.preferredLanguages || '').trim()
  if (!preferredLanguages) {
    return { statusCode: 400, body: { success: false, message: 'Preferred Language is required' } }
  }
  if (preferredLanguages.toLowerCase() === 'others' && otherLanguage) {
    preferredLanguages = `Others (${otherLanguage})`
  }

  const referFriends = String(body.referFriends || '').trim() || null

  // Distinct codes:
  //   1. referralCode = Student referral code (required input)
  //   2. counselorCode = Employee ID / Intern code (auto-filled from /lead-form/[empCode], or optional input on /lead-form)
  const referralCode = String(body.referralCode || '').trim()
  if (!referralCode) {
    return { statusCode: 400, body: { success: false, message: 'Referral Code is required' } }
  }

  const rawCounselorCode = String(body.counselorCode || body.empCode || '').trim()
  let counselorCode = rawCounselorCode ? rawCounselorCode.toUpperCase().replace(/\s+/g, '') : null
  let counselorInfo = null

  if (counselorCode) {
    const resolvedEmp = await resolveEmployeeByCode(prisma, counselorCode)
    if (resolvedEmp.valid) {
      counselorCode = resolvedEmp.empCode
      counselorInfo = {
        id: resolvedEmp.userId || null,
        code: resolvedEmp.empCode,
        name: resolvedEmp.employeeName,
        email: resolvedEmp.email || null,
        isTeamLeader: Boolean(resolvedEmp.isTeamLeader),
        isTemporary: Boolean(resolvedEmp.isTemporary),
        internCode: resolvedEmp.internCode || null,
        teamLeader: resolvedEmp.teamLeader || null,
        teamLeaderCode: resolvedEmp.teamLeaderCode || null,
      }
    }
  }

  const { crName, crNumber } = parseCrDetails({
    crDetails: body.crDetails,
    crName: body.crName,
    crNumber: body.crNumber,
  })

  // Guard schema column & execute DB workflow
  try {
    await ensureLeadCounselorColumn(prisma)

    // Duplicate phone / email check (30-day rolling window)
    const duplicateWindowDays = Math.max(1, Number(process.env.GOOGLE_FORMS_DUPLICATE_DAYS) || 30)
    const duplicateCutoff = new Date(Date.now() - duplicateWindowDays * 24 * 60 * 60 * 1000)

    const dupOrMatchers = [
      { mobile: cleanPhone10 },
      { mobile: { endsWith: cleanPhone10 } },
      { email: { equals: email, mode: 'insensitive' } },
    ]
    const existingLead = await prisma.lead.findFirst({
      where: {
        createdAt: { gte: duplicateCutoff },
        OR: dupOrMatchers,
      },
      orderBy: { createdAt: 'desc' },
    })

    if (existingLead) {
      const mergedLead = await handleDuplicateInquiryOnLead(prisma, null, existingLead, {
        name,
        email,
        mobile: cleanPhone10,
        collegeName,
        branchDepartment,
        yearOfStudy,
        courseName: primaryCourse,
        source: SOURCE_CRM_LEAD_FORM,
      })

      return {
        statusCode: 200,
        body: {
          success: true,
          duplicate: true,
          duplicateType: 'phone',
          message: 'A registration with this phone number or email already exists — your enquiry details have been updated.',
          leadId: existingLead.id,
          lead: {
            ...(mergedLead || existingLead),
            leadGen: counselorInfo || (counselorCode ? { code: counselorCode, name: counselorCode } : null),
          },
        },
      }
    }

    // Match Course record for primary interested domain
    let courseInterestedId = null
    const courseMatch = await prisma.course.findFirst({
      where: {
        OR: [
          { name: { equals: primaryCourse, mode: 'insensitive' } },
          { name: { contains: primaryCourse, mode: 'insensitive' } },
        ],
      },
      select: { id: true },
    }).catch(() => null)
    if (courseMatch) courseInterestedId = courseMatch.id

    // Isolate temp intern leads per active InternAssignment slot
    let internAssignmentId = null
    if ((counselorInfo?.isTemporary || (counselorCode && /^INT-\d+$/i.test(counselorCode))) && prisma.internAssignment?.findFirst) {
      const targetInternCode = String(counselorInfo?.internCode || counselorCode).trim().toUpperCase()
      const activeAsgn = await prisma.internAssignment.findFirst({
        where: {
          internCode: targetInternCode,
          status: 'ACTIVE',
          expiresAt: { gt: new Date() },
        },
        orderBy: { allocatedAt: 'desc' },
        select: { id: true },
      }).catch(() => null)
      if (activeAsgn) internAssignmentId = activeAsgn.id
    }

    const useNativeCounselorField = hasLeadCounselorField(prisma)
    const useNativeReferFriendsField = hasLeadField(prisma, 'referFriends')
    const leadCreateData = {
      name,
      email,
      mobile: cleanPhone10,
      source: SOURCE_CRM_LEAD_FORM,
      status: 'NEW',
      formSubmittedAt: new Date(),
      personalEmail,
      whatsappNumber,
      collegeName,
      branchDepartment,
      yearOfStudy,
      interestedDomains,
      preferredLanguages,
      crName,
      crNumber,
      referralCode,
      ...(useNativeCounselorField ? { counselorCode } : {}),
      ...(useNativeReferFriendsField ? { referFriends } : {}),
    }

    if (courseInterestedId) {
      leadCreateData.courseInterested = { connect: { id: courseInterestedId } }
    }
    if (internAssignmentId) {
      leadCreateData.internAssignment = { connect: { id: internAssignmentId } }
    }

    const createdLead = await prisma.lead.create({
      data: leadCreateData,
    })

    // If local Prisma client DMMF wasn't regenerated yet, persist columns via parameterized SQL
    if (!useNativeCounselorField && counselorCode && typeof prisma.$executeRawUnsafe === 'function') {
      await prisma.$executeRawUnsafe(
        `UPDATE "Lead" SET "counselorCode" = $1 WHERE "id" = $2`,
        counselorCode,
        createdLead.id
      ).catch(() => {})
    }
    if (!useNativeReferFriendsField && referFriends && typeof prisma.$executeRawUnsafe === 'function') {
      await prisma.$executeRawUnsafe(
        `UPDATE "Lead" SET "referFriends" = $1 WHERE "id" = $2`,
        referFriends,
        createdLead.id
      ).catch(() => {})
    }

    await recordLeadActivity(prisma, {
      leadId: createdLead.id,
      type: 'CREATED',
      title: 'CRM Lead Form Submitted',
      description: [
        counselorInfo
          ? `Attributed to ${counselorInfo.name} (${counselorInfo.code})`
          : 'Direct CRM Lead Form submission',
        `Referral Code: ${referralCode}`,
        referFriends ? `Refer to Friends: ${referFriends}` : null,
      ].filter(Boolean).join(' • '),
      metadata: {
        source: SOURCE_CRM_LEAD_FORM,
        counselorCode: counselorCode || null,
        referralCode,
        referFriends: referFriends || null,
      },
    })

    const enrichedLead = {
      ...createdLead,
      counselorCode: counselorCode || createdLead.counselorCode || null,
      referFriends: referFriends || createdLead.referFriends || null,
      leadGen: counselorInfo || (counselorCode ? { code: counselorCode, name: counselorCode } : null),
    }

    return {
      statusCode: 201,
      body: {
        success: true,
        duplicate: false,
        message: 'Registration submitted successfully!',
        leadId: createdLead.id,
        lead: enrichedLead,
      },
    }
  } catch (err) {
    if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
      const { addMockLead } = require('./mock-store')
      const mockLead = addMockLead({
        name,
        email,
        mobile: cleanPhone10,
        whatsappNumber,
        personalEmail,
        collegeName,
        branchDepartment,
        yearOfStudy,
        interestedDomains,
        preferredLanguages,
        crName,
        crNumber,
        referFriends,
        referralCode,
        counselorCode,
        source: SOURCE_CRM_LEAD_FORM,
        status: 'NEW',
      })
      return {
        statusCode: 201,
        body: {
          success: true,
          duplicate: false,
          message: 'Registration submitted successfully!',
          leadId: mockLead.id,
          lead: {
            ...mockLead,
            counselorCode,
            leadGen: counselorInfo || mockLead.leadGen || null,
          },
        },
      }
    }

    console.error('[lead-capture] Failed to create lead:', err.message)
    return {
      statusCode: 500,
      body: { success: false, message: 'Failed to submit registration. Please try again.' },
    }
  }
}

module.exports = {
  SOURCE_CRM_LEAD_FORM,
  YEAR_OF_STUDY_OPTIONS,
  PREFERRED_LANGUAGE_OPTIONS,
  LEAD_CAPTURE_COURSE_CATEGORIES,
  LEAD_CAPTURE_COURSES,
  hasLeadField,
  hasLeadCounselorField,
  ensureLeadCounselorColumn,
  getLeadAttributionCode,
  attachCounselorCodesIfUnmapped,
  parseCrDetails,
  resolveEmployeeByCode,
  getLeadCaptureOptions,
  processPublicLeadCapture,
}
