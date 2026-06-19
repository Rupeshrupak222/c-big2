const fs = require('fs')
const path = require('path')
const { PDFDocument, rgb, StandardFonts } = require('pdf-lib')
const { writeAuditLog } = require('./certificate-service')

function notFound(message) {
  const error = new Error(message)
  error.statusCode = 404
  throw error
}

function isHttpUrl(value) {
  return /^https?:\/\//i.test(String(value || ''))
}

function resolveLocalPdfPath(pdfPath) {
  const rawPath = String(pdfPath || '').trim()
  if (!rawPath || isHttpUrl(rawPath)) return null
  return path.isAbsolute(rawPath) ? rawPath : path.resolve(__dirname, '..', '..', rawPath)
}

function formatPdfDate(dateString) {
  if (!dateString) return '-'
  try {
    const date = new Date(dateString)
    if (Number.isNaN(date.getTime())) return '-'
    return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(date)
  } catch {
    return '-'
  }
}

async function generateFilledCertificate(templatePath, row, outputPath) {
  const pdfBytes = fs.readFileSync(templatePath)
  const pdfDoc = await PDFDocument.load(pdfBytes)
  
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica)
  
  const page = pdfDoc.getPages()[0]
  const { width, height } = page.getSize()
  
  // 1. Student Name
  const studentName = String(row.studentName || '').trim()
  const nameSize = 34
  const nameWidth = fontBold.widthOfTextAtSize(studentName, nameSize)
  page.drawText(studentName, {
    x: (width - nameWidth) / 2,
    y: 290,
    size: nameSize,
    font: fontBold,
    color: rgb(0.1, 0.1, 0.1)
  })

  // 2. Course Name
  const courseText = String(row.courseName || '').trim()
  const courseSize = 22
  const courseWidth = fontBold.widthOfTextAtSize(courseText, courseSize)
  page.drawText(courseText, {
    x: (width - courseWidth) / 2,
    y: 215,
    size: courseSize,
    font: fontBold,
    color: rgb(0.15, 0.15, 0.15)
  })

  // 3. Duration Dates
  const startDateStr = formatPdfDate(row.startDate)
  const endDateStr = formatPdfDate(row.endDate)
  const dateText = `from ${startDateStr} to ${endDateStr}`
  const dateSize = 13
  const dateWidth = fontRegular.widthOfTextAtSize(dateText, dateSize)
  page.drawText(dateText, {
    x: (width - dateWidth) / 2,
    y: 180,
    size: dateSize,
    font: fontRegular,
    color: rgb(0.3, 0.3, 0.3)
  })

  // 4. Certificate ID
  const certIdText = `Certificate ID: ${row.certificateId}`
  const certIdSize = 10
  page.drawText(certIdText, {
    x: 75,
    y: 50,
    size: certIdSize,
    font: fontRegular,
    color: rgb(0.45, 0.45, 0.45)
  })

  // 5. Issue Date
  const issueDateText = `Date of Issue: ${formatPdfDate(row.issueDate)}`
  const issueDateSize = 10
  page.drawText(issueDateText, {
    x: 640,
    y: 50,
    size: issueDateSize,
    font: fontRegular,
    color: rgb(0.45, 0.45, 0.45)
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

  if (isHttpUrl(row.pdfPath)) {
    return {
      success: true,
      mode: 'redirect',
      certificateId: row.certificateId,
      fileName: `${row.certificateId}.pdf`,
      downloadUrl: row.pdfPath,
    }
  }

  const localTemplatePath = resolveLocalPdfPath(row.pdfPath)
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
