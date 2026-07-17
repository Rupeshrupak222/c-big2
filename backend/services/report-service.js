const fs = require('fs')
const path = require('path')
const { PDFDocument, rgb, StandardFonts, PDFName, PDFString, PDFArray } = require('pdf-lib')
const QRCode = require('qrcode')
const { writeAuditLog } = require('./certificate-service')

function parseWord(word, styleState) {
  const segments = []
  let currentText = ''
  let currentBold = styleState.isBold
  let currentYellow = styleState.isYellow
  let i = 0

  while (i < word.length) {
    if (word.slice(i, i + 8) === '<strong>') {
      if (currentText) {
        segments.push({ text: currentText, isBold: currentBold, isYellow: currentYellow })
        currentText = ''
      }
      currentBold = true
      i += 8
    } else if (word.slice(i, i + 9) === '</strong>') {
      if (currentText) {
        segments.push({ text: currentText, isBold: currentBold, isYellow: currentYellow })
        currentText = ''
      }
      currentBold = false
      i += 9
    } else if (word.slice(i, i + 3) === '<b>') {
      if (currentText) {
        segments.push({ text: currentText, isBold: currentBold, isYellow: currentYellow })
        currentText = ''
      }
      currentBold = true
      i += 3
    } else if (word.slice(i, i + 4) === '</b>') {
      if (currentText) {
        segments.push({ text: currentText, isBold: currentBold, isYellow: currentYellow })
        currentText = ''
      }
      currentBold = false
      i += 4
    } else if (word.slice(i, i + 3) === '<y>') {
      if (currentText) {
        segments.push({ text: currentText, isBold: currentBold, isYellow: currentYellow })
        currentText = ''
      }
      currentYellow = true
      i += 3
    } else if (word.slice(i, i + 4) === '</y>') {
      if (currentText) {
        segments.push({ text: currentText, isBold: currentBold, isYellow: currentYellow })
        currentText = ''
      }
      currentYellow = false
      i += 4
    } else {
      currentText += word[i]
      i++
    }
  }

  if (currentText) {
    segments.push({ text: currentText, isBold: currentBold, isYellow: currentYellow })
  }

  return { segments, nextStyleState: { isBold: currentBold, isYellow: currentYellow } }
}

function wrapRichText(text, maxWidth, fontRegular, fontBold, size) {
  const paragraphs = text.split('\n')
  const lines = []
  let styleState = { isBold: false, isYellow: false }

  for (const paragraph of paragraphs) {
    const words = paragraph.split(' ')
    let currentLine = []
    let currentWidth = 0

    for (let i = 0; i < words.length; i++) {
      const word = words[i]
      if (word === '' && i > 0 && i < words.length - 1) {
        continue
      }

      const { segments, nextStyleState } = parseWord(word, styleState)
      styleState = nextStyleState

      let wordWidth = 0
      const wordSegments = []

      for (let j = 0; j < segments.length; j++) {
        const seg = segments[j]
        const font = seg.isBold ? fontBold : fontRegular
        const hasTrailingSpace = (j === segments.length - 1 && i < words.length - 1)
        const textToMeasure = hasTrailingSpace ? seg.text + ' ' : seg.text
        wordWidth += font.widthOfTextAtSize(textToMeasure, size)
        wordSegments.push({ text: textToMeasure, isBold: seg.isBold, isYellow: seg.isYellow })
      }

      if (currentWidth + wordWidth < maxWidth) {
        // Add word segments to current line
        for (const seg of wordSegments) {
          const lastSeg = currentLine[currentLine.length - 1]
          if (lastSeg && lastSeg.isBold === seg.isBold && lastSeg.isYellow === seg.isYellow) {
            lastSeg.text += seg.text
          } else {
            currentLine.push(seg)
          }
        }
        currentWidth += wordWidth
      } else {
        // Save current line (strip trailing space from the last segment of the wrapped line)
        if (currentLine.length > 0) {
          const lastSeg = currentLine[currentLine.length - 1]
          if (lastSeg && lastSeg.text.endsWith(' ')) {
            lastSeg.text = lastSeg.text.slice(0, -1)
          }
          lines.push(currentLine)
        }
        // Start new line with the word
        currentLine = []
        currentWidth = 0
        for (let j = 0; j < segments.length; j++) {
          const seg = segments[j]
          const font = seg.isBold ? fontBold : fontRegular
          const hasTrailingSpace = (j === segments.length - 1 && i < words.length - 1)
          const textToMeasure = hasTrailingSpace ? seg.text + ' ' : seg.text
          currentLine.push({ text: textToMeasure, isBold: seg.isBold, isYellow: seg.isYellow })
          currentWidth += font.widthOfTextAtSize(textToMeasure, size)
        }
      }
    }

    if (currentLine.length > 0) {
      lines.push(currentLine)
    }
  }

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
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    const month = months[d.getMonth()]
    const year = d.getFullYear()
    return `${day} ${month} ${year}`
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
  const duration = String(row.duration || '').trim()
  const durationPrefix = duration ? `${duration} ` : ''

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

  // Draw Certificate ID at top right and make it clickable
  if (row.certificateType !== 'Employee Certificate') {
    const idText = `CERTIFICATE ID: ${row.certificateId}`
    const idWidth = fontRegular.widthOfTextAtSize(idText, 9)
    const idX = width - 20 - idWidth
    const idY = 570

    page.drawText(idText, {
      x: idX,
      y: idY,
      size: 8,
      font: fontRegular,
      color: rgb(0.3, 0.3, 0.3)
    })

    // Add clickable URI annotation linking to the certificate verification page
    const appUrl = process.env.FRONTEND_PUBLIC_URL || process.env.NEXT_PUBLIC_APP_URL || 'https://crm.adyapan.com'
    const baseAppUrl = appUrl.endsWith('/') ? appUrl.slice(0, -1) : appUrl
    const verificationUrl = `${baseAppUrl}/verify/${row.certificateId}`

    // Generate QR Code pointing to the verification URL
    const qrPngBuffer = await QRCode.toBuffer(verificationUrl, {
      type: 'png',
      margin: 1,
      width: 120,
      color: {
        dark: '#000000',
        light: '#FFFFFF'
      }
    })
    const qrImage = await pdfDoc.embedPng(qrPngBuffer)
    const qrSize = 55
    const qrX = (idX + idWidth / 2) - qrSize / 2
    const qrY = idY - 8 - qrSize

    page.drawImage(qrImage, {
      x: qrX,
      y: qrY,
      width: qrSize,
      height: qrSize
    })

    const linkAnnotation = pdfDoc.context.register(
      pdfDoc.context.obj({
        Type: 'Annot',
        Subtype: 'Link',
        Rect: [idX, qrY, idX + idWidth, idY + 10],
        Border: [0, 0, 0],
        A: {
          Type: 'Action',
          S: 'URI',
          URI: PDFString.of(verificationUrl)
        }
      })
    )

    let annots = page.node.lookupMaybe(PDFName.of('Annots'), PDFArray)
    if (!annots) {
      annots = pdfDoc.context.obj([])
      page.node.set(PDFName.of('Annots'), annots)
    }
    annots.push(linkAnnotation)
  }

  // 1. Student Name (Centered above the template's line)
  const fontName = await pdfDoc.embedFont(StandardFonts.TimesRoman)
  let nameFontSize = 36
  let nameX = (width - fontName.widthOfTextAtSize(studentName, nameFontSize)) / 2
  let nameY = 330

  if (row.certificateType === 'Employee Certificate') {
    // Custom positioning and sizing for Employee Certificate (keeps other four types undisturbed)
    nameFontSize = 32
    nameX = (width - fontName.widthOfTextAtSize(studentName, nameFontSize)) / 2
    nameY = 305
  }

  page.drawText(studentName, {
    x: nameX,
    y: nameY,
    size: nameFontSize,
    font: fontName,
    color: rgb(0.1, 0.1, 0.1)
  })



  // 2. Paragraph (Centered and wrapped dynamically)
  // ================= CERTIFICATE CONTENT =================

  let normal = fontRegular
  let bold = fontBold
  let textSize = 12
  let paragraphY = 287
  let lineHeight = 18
  let maxWidth = width - 140

  let paragraphText = ''
  switch (row.certificateType) {
    case 'Course Completion':
      paragraphText = `This is to certify that ${studentName} has successfully completed the <strong>${durationPrefix}${courseName}</strong> Course offered by <b><y>ADYAPAN</y></b>\u00A0from <strong>${startDateStr}</strong> to <strong>${endDateStr}</strong>. The participant actively engaged in the course and successfully fulfilled all learning objectives and assessment requirements. We commend their commitment to skill development and wish them every success in their future endeavors.`
      break
    case 'Project Completion':
      paragraphText = `This is to certify that ${studentName} has successfully completed the <strong>${courseName}</strong> Project at <b><y>ADYAPAN</y></b>\u00A0from <strong>${startDateStr}</strong> to <strong>${endDateStr}</strong>. The participant demonstrated commitment, technical skills, and professionalism throughout the project and successfully fulfilled all project requirements. We wish them success in all their future endeavors.`
      break
    case 'Best Performer':
      paragraphText = `This certificate is awarded to ${studentName} for being the Best Performer in the <strong>${courseName}</strong> Program conducted by <b><y>ADYAPAN</y></b>\u00A0from <strong>${startDateStr}</strong> to <strong>${endDateStr}</strong>. In recognition of outstanding dedication, exceptional performance, and commitment to excellence, we proudly acknowledge this achievement and wish them continuous success in their future endeavors.`
      break
    case 'Employee Certificate':
      paragraphText = `This is to certify that ${studentName} has successfully served as a <strong>${courseName}</strong> at <b><y>ADYAPAN</y></b>\u00A0from <strong>${startDateStr}</strong> to <strong>${endDateStr}</strong>. During their tenure, they demonstrated outstanding professionalism, dedication,  and valuable contributions to our organization. We wish them the very best in all their future endeavors.`
      break
    case 'Internship Completion':
    default:
      paragraphText = `This certification confirms that ${studentName} successfully completed the <strong>${durationPrefix}${courseName} ${dynamicLabel}</strong> Programme at <b><y>ADYAPAN</y></b>\u00A0from <strong>${startDateStr}</strong> to <strong>${endDateStr}</strong>. During the programme, the participant demonstrated dedication, technical skills, professionalism and commitment. We wish them continued success in all future endeavours.`
      break
  }

  if (row.certificateType === 'Employee Certificate') {
    // Custom paragraph coordinates and wrapping overrides for Employee Certificate
    textSize = 12
    paragraphY = 275 // Slightly lower/higher if needed to align on employee template
    lineHeight = 18
    maxWidth = width - 140
  }

  const lines = wrapRichText(paragraphText, maxWidth, normal, bold, textSize)

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]

    // Calculate total line width to center it
    let lineWidth = 0
    for (const segment of line) {
      const font = segment.isBold ? bold : normal
      let text = segment.text
      let extraGap = 0
      if (segment.isYellow) {
        if (text.endsWith(' ')) text = text.slice(0, -1)
        extraGap = 3.5 // Force a physical gap (equivalent to space width)
      }
      lineWidth += font.widthOfTextAtSize(text, textSize) + extraGap
    }

    // Centered start X
    let segmentX = (width - lineWidth) / 2

    for (const segment of line) {
      const font = segment.isBold ? bold : normal
      let text = segment.text
      let extraGap = 0
      if (segment.isYellow) {
        if (text.endsWith(' ')) text = text.slice(0, -1)
        extraGap = 3.5 // Force a physical gap (equivalent to space width)
      }
      // segment.isYellow corresponds to the <y> tag (rendered in bold brand orange color)
      const color = segment.isYellow ? rgb(1, 0.42, 0) : rgb(0.25, 0.25, 0.25)
      page.drawText(text, {
        x: segmentX,
        y: paragraphY - i * lineHeight,
        size: textSize,
        font,
        color
      })
      segmentX += font.widthOfTextAtSize(text, textSize) + extraGap
    }
  }
  // 3. Date of Issue (Centered inside wreath below the "Date of Issue" line)
  let issueX = (width - fontBold.widthOfTextAtSize(issueDateStr, 12)) / 2 + 10
  let issueY = 88
  let issueFontSize = 14
  let issueFont = fontRegular

  if (row.certificateType === 'Employee Certificate') {
    // Custom coordinates to align Date of Issue above the right-side line for Employee Certificate (keeps other four types undisturbed)
    const empIssueW = fontRegular.widthOfTextAtSize(issueDateStr, 12)
    issueX = (width - 225) - (empIssueW / 2)
    issueY = 83
    issueFontSize = 12
    issueFont = fontRegular
  }

  page.drawText(issueDateStr, {
    x: issueX,
    y: issueY,
    size: issueFontSize,
    font: issueFont,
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
