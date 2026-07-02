const fs = require('fs')
const path = require('path')
const { PDFDocument, rgb, StandardFonts } = require('pdf-lib')
const { writeAuditLog } = require('./certificate-service')

function notFound(message) {
  const error = new Error(message)
  error.statusCode = 404
  throw error
}

function resolveLocalPdfPath(pdfPath) {
  const rawPath = String(pdfPath || '').trim().replace(/\\/g, '/')
  const templateRoot = path.resolve(__dirname, '..', 'uploads', 'certificate-templates')
  const candidate = path.resolve(__dirname, '..', '..', rawPath)
  const relativePath = path.relative(templateRoot, candidate)

  if (
    !rawPath.startsWith('backend/uploads/certificate-templates/') ||
    !relativePath ||
    relativePath.startsWith('..') ||
    path.isAbsolute(relativePath) ||
    !candidate.toLowerCase().endsWith('.pdf')
  ) {
    return null
  }

  return candidate
}

function formatPdfDate(dateString) {
  if (!dateString) return '-'
  try {
    const date = new Date(dateString)
    if (Number.isNaN(date.getTime())) return '-'
    const day = date.getDate()
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    const month = months[date.getMonth()]
    const year = date.getFullYear()
    return `${day} ${month} ${year}`
  } catch {
    return '-'
  }
}

function formatWreathDate(dateString) {
  if (!dateString) return ''
  try {
    const d = new Date(dateString)
    if (Number.isNaN(d.getTime())) return ''
    const day = String(d.getDate()).padStart(2, '0')
    const month = String(d.getMonth() + 1).padStart(2, '0')
    const year = d.getFullYear()
    return `${day}.${month}.${year}`
  } catch {
    return ''
  }
}

async function generateFilledCertificate(templatePath, row, outputPath) {
  const pdfBytes = fs.readFileSync(templatePath)
  const pdfDoc = await PDFDocument.load(pdfBytes)

  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica)

  const page = pdfDoc.getPages()[0]
  const { width, height } = page.getSize()

  const studentName = String(row.studentName || '').trim()
  const startDateStr = formatPdfDate(row.startDate)
  const endDateStr = formatPdfDate(row.endDate)
  const issueDateStr = formatWreathDate(row.issueDate)
  const courseName = String(row.courseName || '').trim()

  let typeName = 'project'
  let dynamicLabel = 'Project'

  switch (row.certificateType) {
    case 'Internship Completion':
      typeName = 'internship'
      dynamicLabel = 'Internship'
      break
    case 'Course Completion':
      typeName = 'course'
      dynamicLabel = 'Course'
      break
    case 'Project Completion':
      typeName = 'project'
      dynamicLabel = 'Project'
      break
    case 'Best Performer':
      typeName = 'program'
      dynamicLabel = 'Program'
      break
    case 'Employee Certificate':
      typeName = 'employee'
      dynamicLabel = 'Employee'
      break
    default:
      typeName = 'program'
      dynamicLabel = 'Program'
  }

  // Draw Certificate ID at top right
  const idText = `CERTIFICATE ID: ${row.certificateId}`
  const idWidth = fontRegular.widthOfTextAtSize(idText, 9)
  page.drawText(idText, {
    x: width - 50 - idWidth,
    y: 580,
    size: 9,
    font: fontRegular,
    color: rgb(0.3, 0.3, 0.3)
  })

  // 1. Student Name (Centered above the template's line)
  const fontName = await pdfDoc.embedFont(StandardFonts.TimesRoman)
  const nameSize = 36
  const nameWidth = fontName.widthOfTextAtSize(studentName, nameSize)
  page.drawText(studentName, {
    x: (width - nameWidth) / 2,
    y: 330,
    size: nameSize,
    font: fontName,
    color: rgb(0.1, 0.1, 0.1)
  })

  // 2. Paragraph (Centered and wrapped dynamically)
  // ================= CERTIFICATE CONTENT =================

  const normal = fontRegular
  const bold = fontBold
  const textSize = 12

  let x = 70
  let y = 287

  function drawPart(text, font, color) {
    page.drawText(text, {
      x,
      y,
      size: textSize,
      font,
      color
    })

    x += font.widthOfTextAtSize(text, textSize)
  }

  // Line 1
  drawPart(
    `This certification confirms that ${studentName} successfully completed the `,
    normal,
    rgb(0.25, 0.25, 0.25)
  )

  drawPart(
    courseName,
    fontBold,
    rgb(0, 0, 0)
  )

  drawPart(
    ` ${dynamicLabel} Programme at `,
    normal,
    rgb(0.25, 0.25, 0.25)
  )

  drawPart(
    'ADYAPAN',
    fontBold,
    rgb(1, 0.75, 0)
  )

  drawPart(
    ' from ',
    normal,
    rgb(0.25, 0.25, 0.25)
  )

  drawPart(
    startDateStr,
    fontBold,
    rgb(0, 0, 0)
  )

  drawPart(
    ' to ',
    normal,
    rgb(0.25, 0.25, 0.25)
  )

  drawPart(
    endDateStr,
    fontBold,
    rgb(0, 0, 0)
  )

  // Line 2
  x = 130
  y -= 20

  page.drawText(
    'During the programme, the participant demonstrated dedication,',
    {
      x,
      y,
      size: textSize,
      font: normal,
      color: rgb(0.25, 0.25, 0.25)
    }
  )

  // Line 3
  y -= 18

  page.drawText(
    'technical skills, professionalism and commitment.',
    {
      x: 170,
      y,
      size: textSize,
      font: normal,
      color: rgb(0.25, 0.25, 0.25)
    }
  )

  // Line 4
  y -= 18

  page.drawText(
    'We wish them continued success in all future endeavours.',
    {
      x: 160,
      y,
      size: textSize,
      font: normal,
      color: rgb(0.25, 0.25, 0.25)
    }
  )
  // 3. Date of Issue (Centered inside wreath below the "Date of Issue" line, shifted slightly right)
  const issueW = fontBold.widthOfTextAtSize(issueDateStr, 10)
  page.drawText(issueDateStr, {
    x: (width - issueW) / 2,
    y: 97,
    size: 12,
    font: fontBold,
    color: rgb(0.15, 0.15, 0.15)
  })

  const outputBytes = await pdfDoc.save()
  const outputDir = path.dirname(outputPath)
  fs.mkdirSync(outputDir, { recursive: true })
  fs.writeFileSync(outputPath, outputBytes)
}

async function getCertificateDownload(prisma, certificateId, actorId = null) {
  const row = await prisma.studentCertificate.findUnique({ where: { certificateId } })
  if (!row) notFound('Certificate not found')

  if (actorId) {
    await writeAuditLog(prisma, 'DOWNLOAD', actorId, row.certificateId)
  }

  let localTemplatePath = resolveLocalPdfPath(row.pdfPath)
  if (!localTemplatePath || !fs.existsSync(localTemplatePath)) {
    // Fallback to the currently active template for this certificate type if the original file is missing
    const activeTemplate = await prisma.template.findFirst({
      where: { certificateType: row.certificateType, active: true },
    })
    if (activeTemplate) {
      localTemplatePath = resolveLocalPdfPath(activeTemplate.filePath)
    }
  }

  if (!localTemplatePath || !fs.existsSync(localTemplatePath)) {
    notFound('Certificate template file not found')
  }

  // Generate the filled certificate dynamically in a separate generated folder
  const generatedFileName = `${row.certificateId}.pdf`
  const generatedFilePath = path.resolve(__dirname, '..', 'uploads', 'generated-certificates', generatedFileName)

  await generateFilledCertificate(localTemplatePath, row, generatedFilePath)

  return {
    success: true,
    mode: 'file',
    certificateId: row.certificateId,
    fileName: generatedFileName,
    filePath: generatedFilePath,
  }
}

module.exports = {
  getCertificateDownload,
  resolveLocalPdfPath,
}
