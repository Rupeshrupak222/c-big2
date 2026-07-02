const fs = require('fs')
const path = require('path')
const { PDFDocument, rgb, StandardFonts } = require('pdf-lib')
const { writeAuditLog } = require('./certificate-service')

async function fetchTemplateBytes(filePathOrUrl) {
  if (filePathOrUrl.startsWith('http://') || filePathOrUrl.startsWith('https://')) {
    const response = await fetch(filePathOrUrl)
    if (!response.ok) {
      throw new Error(`Failed to fetch template from URL: ${filePathOrUrl} (status: ${response.status})`)
    }
    const arrayBuffer = await response.arrayBuffer()
    return Buffer.from(arrayBuffer)
  }
  return fs.readFileSync(filePathOrUrl)
}

function wrapText(text, maxWidth, font, size) {
  const words = text.split(' ')
  const lines = []
  let currentLine = words[0]

  for (let i = 1; i < words.length; i++) {
    const word = words[i]
    const w = font.widthOfTextAtSize(currentLine + ' ' + word, size)
    if (w < maxWidth) {
      currentLine += ' ' + word
    } else {
      lines.push(currentLine)
      currentLine = word
    }
  }
  lines.push(currentLine)
  return lines
}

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
  const pdfBytes = await fetchTemplateBytes(templatePath)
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
    y: 570,
    size: 10,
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
  const textSize = 12
  const paragraphY = 287
  const lineHeight = 18

  const paragraphText = `This certification confirms that ${studentName} successfully completed the <b>${courseName}</b> <b>${dynamicLabel}</b> Programme at ADYAPAN from <b>${startDateStr}</b> to <b>${endDateStr}</b>. During the programme, the participant demonstrated dedication, technical skills, professionalism and commitment. We wish them continued success in all future endeavours.`

  const maxWidth = width - 140 // 70 points margin on both sides
  const lines = wrapText(paragraphText, maxWidth, normal, textSize)

  for (let i = 0; i < lines.length; i++) {
    const lineText = lines[i]
    const lineWidth = normal.widthOfTextAtSize(lineText, textSize)
    page.drawText(lineText, {
      x: (width - lineWidth) / 2,
      y: paragraphY - i * lineHeight,
      size: textSize,
      font: normal,
      color: rgb(0.25, 0.25, 0.25)
    })
  }
  // 3. Date of Issue (Centered inside wreath below the "Date of Issue" line)
  const issueW = fontBold.widthOfTextAtSize(issueDateStr, 12)
  page.drawText(issueDateStr, {
    x: (width - issueW) / 2 + 10,
    y: 90,
    size: 15,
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

  const isUrl = row.pdfPath.startsWith('http://') || row.pdfPath.startsWith('https://')
  let localTemplatePath = isUrl ? row.pdfPath : resolveLocalPdfPath(row.pdfPath)
  if (!localTemplatePath || (!isUrl && !fs.existsSync(localTemplatePath))) {
    // Fallback to the currently active template for this certificate type if the original file is missing
    const activeTemplate = await prisma.template.findFirst({
      where: { certificateType: row.certificateType, active: true },
    })
    if (activeTemplate) {
      const activeIsUrl = activeTemplate.filePath.startsWith('http://') || activeTemplate.filePath.startsWith('https://')
      localTemplatePath = activeIsUrl ? activeTemplate.filePath : resolveLocalPdfPath(activeTemplate.filePath)
    }
  }

  const checkPathUrl = localTemplatePath && (localTemplatePath.startsWith('http://') || localTemplatePath.startsWith('https://'))
  if (!localTemplatePath || (!checkPathUrl && !fs.existsSync(localTemplatePath))) {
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
