/**
 * Sync Employee Onboarding Documents from CSV
 * 
 * This script reads the onboarding form CSV data and:
 * 1. Matches employees by Employee ID
 * 2. Updates their profile data (address, bank details, DOB, gender, blood group, etc.)
 * 3. Adds/updates documents (10th cert, 12th cert, marksheet, photo, Aadhar, PAN, DL, passport, resume, offer letter)
 * 
 * Usage: node scripts/sync-onboarding-documents.js
 */

const { PrismaClient } = require('@prisma/client')
const fs = require('fs')
const path = require('path')

require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })

const prisma = new PrismaClient()

// CSV parsing — handles quoted fields with commas/newlines
function parseCSV(text) {
  const rows = []
  let row = []
  let field = ''
  let inQuotes = false

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++ }
      else if (ch === '"') { inQuotes = false }
      else { field += ch }
    } else {
      if (ch === '"') { inQuotes = true }
      else if (ch === ',') { row.push(field.trim()); field = '' }
      else if (ch === '\n' || (ch === '\r' && text[i + 1] === '\n')) {
        row.push(field.trim()); field = ''
        if (row.length > 1) rows.push(row)
        row = []
        if (ch === '\r') i++
      } else { field += ch }
    }
  }
  if (field || row.length > 0) { row.push(field.trim()); if (row.length > 1) rows.push(row) }
  return rows
}

// Document type mapping from CSV columns
const DOCUMENT_COLUMNS = [
  { col: '10th Class Certificate', type: '10TH_CERTIFICATE', name: '10th Class Certificate' },
  { col: '12th Class Certificate', type: '12TH_CERTIFICATE', name: '12th Class Certificate' },
  { col: 'Last Semester Mark Sheet', type: 'MARKSHEET', name: 'Last Semester Mark Sheet' },
  { col: 'Passport Size Photo', type: 'PHOTO', name: 'Passport Size Photo' },
  { col: 'Aadhar Card', type: 'AADHAR_CARD', name: 'Aadhar Card' },
  { col: 'PAN Card', type: 'PAN_CARD', name: 'PAN Card' },
  { col: 'Driving License', type: 'DRIVING_LICENSE', name: 'Driving License' },
  { col: 'Passport', type: 'PASSPORT', name: 'Passport' },
  { col: 'Resume', type: 'RESUME', name: 'Resume' },
  { col: 'Offer Letter', type: 'OFFER_LETTER', name: 'Offer Letter' },
  { col: 'LinkedIn Profile(LINK ONLY)', type: 'LINKEDIN', name: 'LinkedIn Profile' },
]

function parseDate(dateStr) {
  if (!dateStr) return null
  // Try DD/MM/YYYY format
  const parts = dateStr.split('/')
  if (parts.length === 3) {
    const [day, month, year] = parts
    const d = new Date(`${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}T00:00:00.000Z`)
    if (!isNaN(d.getTime())) return d
  }
  // Try ISO
  const d2 = new Date(dateStr)
  return isNaN(d2.getTime()) ? null : d2
}

function cleanEmployeeId(id) {
  if (!id) return null
  return id.replace(/\s+/g, '').replace(/^(ADP|ADY|APD)/i, 'ADP').toUpperCase()
}

async function main() {
  const csvPath = path.join(__dirname, '..', 'data', 'onboarding-responses.csv')
  
  if (!fs.existsSync(csvPath)) {
    console.error(`CSV file not found at: ${csvPath}`)
    console.log('Please place the onboarding CSV file at: backend/data/onboarding-responses.csv')
    process.exit(1)
  }

  const csvText = fs.readFileSync(csvPath, 'utf-8')
  const rows = parseCSV(csvText)
  
  if (rows.length < 2) {
    console.error('CSV has no data rows')
    process.exit(1)
  }

  const headers = rows[0]
  const dataRows = rows.slice(1)
  
  console.log(`\n📋 Parsed ${dataRows.length} employees from CSV`)
  console.log(`📑 Headers: ${headers.length} columns\n`)

  // Get column indices
  const colIdx = (name) => headers.findIndex(h => h.toLowerCase().includes(name.toLowerCase()))
  
  const empIdIdx = colIdx('Employee ID')
  const nameIdx = colIdx('Employee Name')
  const mobileIdx = headers.findIndex(h => h === 'Mobile Number')
  const altMobileIdx = colIdx('Alternate Mobile')
  const emailIdx = headers.findIndex(h => h === 'Email ID')
  const companyEmailIdx = colIdx('Company Email')
  const fatherNameIdx = colIdx('Father Name')
  const motherNameIdx = colIdx('Mother Name')
  const permAddressIdx = colIdx('Permanent Address')
  const currAddressIdx = colIdx('Current Address')
  const accountIdx = colIdx('Account Number')
  const accountHolderIdx = colIdx('Account Holder')
  const ifscIdx = colIdx('IFSC')
  const branchIdx = colIdx('Branch')
  const bankNameIdx = colIdx('Bank Name')
  const genderIdx = colIdx('Gender')
  const dobIdx = colIdx('Date of Birth')
  const bloodGroupIdx = colIdx('Blood Group')
  const departmentIdx = colIdx('Department')
  const designationIdx = colIdx('Designation')
  const reportingMgrIdx = colIdx('Reporting Manager')
  const teamLeaderIdx = colIdx('Team Leader')
  const teamNameIdx = colIdx('Team Name')
  const empTypeIdx = colIdx('Employee Type')
  const joiningDateIdx = colIdx('Joining Date')
  const workLocationIdx = colIdx('Work Location')
  const universityIdx = colIdx('University')
  const yearPassIdx = colIdx('Year of Passing')
  const prevExpIdx = colIdx('Previous Company Experience')
  const prevCompanyIdx = colIdx('Previous Company Name')
  const prevDesigIdx = colIdx('Previous Designation')

  // Document column indices
  const docIndices = DOCUMENT_COLUMNS.map(dc => ({
    ...dc,
    idx: headers.findIndex(h => h.toLowerCase().includes(dc.col.toLowerCase()))
  })).filter(d => d.idx >= 0)

  let updated = 0, notFound = 0, docAdded = 0, docSkipped = 0, profileUpdated = 0

  for (const row of dataRows) {
    const rawEmpId = row[empIdIdx] || ''
    const empId = cleanEmployeeId(rawEmpId)
    const name = row[nameIdx] || ''
    
    if (!empId || empId === 'NIL' || empId === 'ADP000') {
      console.log(`⏭️  Skipping "${name}" — no valid Employee ID (${rawEmpId})`)
      notFound++
      continue
    }

    // Find employee in DB
    let user = await prisma.user.findFirst({
      where: { employeeId: empId },
      include: { employeeProfile: true, employeeDocuments: true },
    })

    if (!user) {
      // Try by mobile
      const mobile = (row[mobileIdx] || '').replace(/\D/g, '').slice(-10)
      if (mobile.length === 10) {
        user = await prisma.user.findFirst({
          where: { mobile: { contains: mobile } },
          include: { employeeProfile: true, employeeDocuments: true },
        })
      }
    }

    if (!user) {
      console.log(`❌ Not found in DB: ${empId} — ${name}`)
      notFound++
      continue
    }

    // Update profile data
    const dob = parseDate(row[dobIdx])
    const joiningDate = parseDate(row[joiningDateIdx])
    const gender = row[genderIdx] || null
    const address = row[currAddressIdx] || row[permAddressIdx] || null
    const bankName = row[bankNameIdx] || null
    const bankAccount = row[accountIdx] || null
    const bankIfsc = row[ifscIdx] || null
    const department = row[departmentIdx] || null
    const designation = row[designationIdx] || null
    const empType = (row[empTypeIdx] || '').toLowerCase()
    const employmentType = empType.includes('full') ? 'FULL_TIME' 
      : empType.includes('part') ? 'PART_TIME' : 'INTERN'

    const emergencyContact = row[altMobileIdx] || null
    const fatherName = row[fatherNameIdx] || null
    const notes = [
      fatherName ? `Father: ${fatherName}` : '',
      row[motherNameIdx] ? `Mother: ${row[motherNameIdx]}` : '',
      row[bloodGroupIdx] ? `Blood Group: ${row[bloodGroupIdx]}` : '',
      row[universityIdx] ? `University: ${row[universityIdx]}` : '',
      row[yearPassIdx] ? `Year of Passing: ${row[yearPassIdx]}` : '',
      row[prevExpIdx] && row[prevExpIdx] !== 'NA' && row[prevExpIdx] !== 'No' 
        ? `Prev Experience: ${row[prevExpIdx]}` : '',
      row[prevCompanyIdx] && row[prevCompanyIdx] !== 'NA' && row[prevCompanyIdx] !== 'No'
        ? `Prev Company: ${row[prevCompanyIdx]}` : '',
      row[permAddressIdx] ? `Permanent Address: ${row[permAddressIdx]}` : '',
    ].filter(Boolean).join(' | ')

    try {
      // Update user basic fields
      await prisma.user.update({
        where: { id: user.id },
        data: {
          designation: designation || user.designation,
          joiningDate: joiningDate || user.joiningDate,
        },
      })

      // Upsert employee profile
      await prisma.employeeProfile.upsert({
        where: { userId: user.id },
        create: {
          id: require('crypto').randomUUID(),
          userId: user.id,
          department: department || 'Sales',
          dateOfBirth: dob,
          gender,
          address,
          emergencyContactName: fatherName,
          emergencyContactPhone: emergencyContact,
          employmentType,
          baseSalary: 0,
          bankName,
          bankAccountNumber: bankAccount,
          bankIfsc: bankIfsc,
          notes,
          updatedAt: new Date(),
        },
        update: {
          ...(department && { department }),
          ...(dob && { dateOfBirth: dob }),
          ...(gender && { gender }),
          ...(address && { address }),
          ...(fatherName && { emergencyContactName: fatherName }),
          ...(emergencyContact && { emergencyContactPhone: emergencyContact }),
          employmentType,
          ...(bankName && { bankName }),
          ...(bankAccount && { bankAccountNumber: bankAccount }),
          ...(bankIfsc && { bankIfsc }),
          ...(notes && { notes }),
          updatedAt: new Date(),
        },
      })
      profileUpdated++

      // Add documents
      const existingDocTypes = (user.employeeDocuments || []).map(d => d.documentType)

      for (const doc of docIndices) {
        const url = row[doc.idx] || ''
        if (!url || url === 'NA' || url === 'No' || url === '-----' || url === 'NIL') {
          docSkipped++
          continue
        }

        // Skip if document of this type already exists for this user
        if (existingDocTypes.includes(doc.type)) {
          // Update URL if different
          const existing = user.employeeDocuments.find(d => d.documentType === doc.type)
          if (existing && existing.fileUrl !== url) {
            await prisma.employeeDocument.update({
              where: { id: existing.id },
              data: { fileUrl: url, updatedAt: new Date() },
            })
            docAdded++
          } else {
            docSkipped++
          }
          continue
        }

        // Create new document
        await prisma.employeeDocument.create({
          data: {
            id: require('crypto').randomBytes(12).toString('hex'),
            userId: user.id,
            name: doc.name,
            documentType: doc.type,
            fileUrl: url,
            status: 'ACTIVE',
            updatedAt: new Date(),
          },
        })
        docAdded++
      }

      updated++
      console.log(`✅ ${empId} — ${name} (profile + ${docIndices.length} doc slots checked)`)
    } catch (err) {
      console.error(`⚠️  Error updating ${empId} — ${name}: ${err.message}`)
    }
  }

  console.log(`\n════════════════════════════════════════`)
  console.log(`📊 Sync Complete:`)
  console.log(`   ✅ Employees updated: ${updated}`)
  console.log(`   📄 Profiles updated: ${profileUpdated}`)
  console.log(`   📎 Documents added/updated: ${docAdded}`)
  console.log(`   ⏭️  Documents skipped (exists/empty): ${docSkipped}`)
  console.log(`   ❌ Not found in DB: ${notFound}`)
  console.log(`════════════════════════════════════════\n`)
}

main()
  .catch(err => { console.error('Fatal error:', err); process.exit(1) })
  .finally(() => prisma.$disconnect())
