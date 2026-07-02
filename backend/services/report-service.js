const fs = require('fs')
const path = require('path')
const { PDFDocument, rgb, StandardFonts } = require('pdf-lib')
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
  const words = text.split(' ')
  const lines = []
  let currentLine = []
  let currentWidth = 0
  let styleState = { isBold: false, isYellow: false }

  function pushSegment(text, isBold, isYellow, width) {
    const lastSeg = currentLine[currentLine.length - 1]
    if (lastSeg && lastSeg.isBold === isBold && lastSeg.isYellow === isYellow && lastSeg.text !== ' ') {
      lastSeg.text += text
    } else {
      currentLine.push({ text, isBold, isYellow })
    }
    currentWidth += width
  }

  const spaceWidth = fontRegular.widthOfTextAtSize(' ', size)

  for (let i = 0; i < words.length; i++) {
    const word = words[i]

    if (i > 0) {
      if (currentWidth + spaceWidth < maxWidth) {
        pushSegment(' ', false, false, spaceWidth)
      } else {
        if (currentLine.length > 0) {
          const lastSeg = currentLine[currentLine.length - 1]
          if (lastSeg && lastSeg.text === ' ') {
            currentLine.pop()
          }
          lines.push(currentLine)
        }
        currentLine = []
        currentWidth = 0
      }
    }

    const { segments, nextStyleState } = parseWord(word, styleState)
    styleState = nextStyleState

    if (segments.length === 0) {
      continue
    }

    let wordWidth = 0
    for (const seg of segments) {
      const font = seg.isBold ? fontBold : fontRegular
      wordWidth += font.widthOfTextAtSize(seg.text, size)
    }

    if (currentWidth + wordWidth < maxWidth) {
      for (const seg of segments) {
        const font = seg.isBold ? fontBold : fontRegular
        const segWidth = font.widthOfTextAtSize(seg.text, size)
        pushSegment(seg.text, seg.isBold, seg.isYellow, segWidth)
      }
    } else {
      if (currentLine.length > 0) {
        const lastSeg = currentLine[currentLine.length - 1]
        if (lastSeg && lastSeg.text === ' ') {
          currentLine.pop()
        }
        lines.push(currentLine)
      }
      currentLine = []
      currentWidth = 0
      for (const seg of segments) {
        const font = seg.isBold ? fontBold : fontRegular
        const segWidth = font.widthOfTextAtSize(seg.text, size)
        pushSegment(seg.text, seg.isBold, seg.isYellow, segWidth)
      }
    }
  }

  if (currentLine.length > 0) {
    lines.push(currentLine)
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

  // Hide the template's pre-rendered fixed horizontal line (approx. y=318)
  page.drawRectangle({
    x: 100,
    y: 312,
    width: width - 200,
    height: 12,
    color: rgb(1, 1, 1) // White mask
  })

  // Draw our dynamic light orange line that matches the name size
  const startX = (width - nameWidth) / 2
  const endX = (width + nameWidth) / 2
  const lightOrangeColor = rgb(1, 0.65, 0.2) // Light Orange

  page.drawLine({
    start: { x: startX, y: 310 },
    end: { x: endX, y: 310 },
    thickness: 2.5,
    color: lightOrangeColor
  })

  // 2. Paragraph (Centered and wrapped dynamically)
  // ================= CERTIFICATE CONTENT =================

  const normal = fontRegular
  const bold = fontBold
  const textSize = 12
  const paragraphY = 287
  const lineHeight = 18

  const paragraphText = `This certification confirms that ${studentName} successfully completed the <strong>${courseName} ${dynamicLabel}</strong> Programme at <b><y>ADYAPAN </y></b> from <strong>${startDateStr}</strong> to <strong>${endDateStr}</strong>. During the programme, the participant demonstrated dedication, technical skills, professionalism and commitment. We wish them continued success in all future endeavours.`

  const maxWidth = width - 140 // 70 points margin on both sides
  const lines = wrapRichText(paragraphText, maxWidth, normal, bold, textSize)

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]

    // Calculate total line width to center it
    let lineWidth = 0
    for (const segment of line) {
      const font = segment.isBold ? bold : normal
      lineWidth += font.widthOfTextAtSize(segment.text, textSize)
    }

    // Centered start X
    let segmentX = (width - lineWidth) / 2

    for (const segment of line) {
      const font = segment.isBold ? bold : normal
      const color = segment.isYellow ? rgb(1, 0.65, 0.2) : rgb(0.25, 0.25, 0.25)
      page.drawText(segment.text, {
        x: segmentX,
        y: paragraphY - i * lineHeight,
        size: textSize,
        font,
        color
      })
      segmentX += font.widthOfTextAtSize(segment.text, textSize)
    }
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
