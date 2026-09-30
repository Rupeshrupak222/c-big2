/**
 * Monthly Attendance Report PDF (single A4 page)
 *  - Top: centered logo + "SR's Adyapan Edutech PVT LTD" + address / phone / email
 *  - Middle: faint Adyapan logo watermark behind the table
 *  - Body: employee (name, code, role, department) + full month day-by-day table
 *  - Bottom: mailbanner.jpeg + "computer generated" note
 */
const { PDFDocument, rgb, StandardFonts, degrees } = require('pdf-lib')
const fs = require('fs')
const path = require('path')

// Load brand images once.
function tryRead(file) {
  try { return fs.readFileSync(path.join(__dirname, '..', 'assets', file)) } catch { return null }
}
const logoBytes = tryRead('newlogo.png')
const accBytes = tryRead('acc.png')

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

const COMPANY = "SR's Adyapan Edutech PVT LTD"
const ADDRESS_1 = 'Sattva Magnus, behind Reliance Bazaar Shaikpet, Sabza Colony,'
const ADDRESS_2 = 'Ambedkar Nagar, Toli Chowki, Hyderabad, Telangana 500008'
const CONTACT = 'Phone: +91 81791 24566   |   Email: support@adyapan.com'

function fmtTime(d) {
  if (!d) return '-'
  const date = new Date(d)
  if (Number.isNaN(date.getTime())) return '-'
  return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' })
}

function statusLabel(s) {
  const map = {
    PRESENT: 'Present', ABSENT: 'Absent', LATE: 'Late', HALF_DAY: 'Half Day',
    LEAVE: 'Leave', WEEK_OFF: 'Week Off', HOLIDAY: 'Holiday', WORK_FROM_HOME: 'WFH',
  }
  return map[s] || s || '-'
}

async function generateAttendancePDF(data) {
  const { employeeName, employeeCode, role, department, month, year, records = [], summary = {} } = data

  const pdfDoc = await PDFDocument.create()
  const width = 595
  const height = 842
  const page = pdfDoc.addPage([width, height]) // A4

  const font = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)
  const oblique = await pdfDoc.embedFont(StandardFonts.HelveticaOblique)

  const orange = rgb(0.93, 0.42, 0.07)
  const dark = rgb(0.12, 0.12, 0.12)
  const gray = rgb(0.42, 0.42, 0.42)
  const lightLine = rgb(0.85, 0.85, 0.85)
  const headerBg = rgb(0.96, 0.94, 0.9)

  // Status colours: Present=green, Absent=red, Half Day=blue, Late=orange, Leave/Week Off=black.
  const green = rgb(0.13, 0.6, 0.3)
  const red = rgb(0.82, 0.18, 0.18)
  const blue = rgb(0.16, 0.4, 0.75)
  const black = rgb(0, 0, 0)
  const statusColor = (s) => {
    switch (s) {
      case 'PRESENT':
      case 'WORK_FROM_HOME':
        return green
      case 'ABSENT':
        return red
      case 'HALF_DAY':
        return blue
      case 'LATE':
        return orange
      case 'LEAVE':
      case 'WEEK_OFF':
      case 'HOLIDAY':
        return black
      default:
        return dark
    }
  }

  let logoImg = null
  let accImg = null
  try { if (logoBytes) logoImg = await pdfDoc.embedPng(logoBytes) } catch { /* skip */ }
  try { if (accBytes) accImg = await pdfDoc.embedPng(accBytes) } catch { /* skip */ }

  // Helper to center text.
  const centerText = (text, y, size, f, color) =>
    page.drawText(text, { x: (width - f.widthOfTextAtSize(text, size)) / 2, y, size, font: f, color })

  // ── Watermark: logo behind the table, positioned a little below centre ──
  if (logoImg) {
    const wmW = 300
    const wmH = (logoImg.height / logoImg.width) * wmW
    page.drawImage(logoImg, {
      x: (width - wmW) / 2,
      y: (height - wmH) / 2 - 90, // shifted lower on the page
      width: wmW,
      height: wmH,
      opacity: 0.16,
    })
  }

  // ── Header: centered logo + company name + address ──
  let y = height - 48
  if (logoImg) {
    const lw = 40
    const lh = (logoImg.height / logoImg.width) * lw
    page.drawImage(logoImg, { x: (width - lw) / 2, y: y - lh, width: lw, height: lh })
    y -= lh + 14
  }
  centerText(COMPANY, y, 17, bold, orange)
  y -= 16
  centerText(ADDRESS_1, y, 8, font, gray)
  y -= 11
  centerText(ADDRESS_2, y, 8, font, gray)
  y -= 11
  centerText(CONTACT, y, 8, font, gray)
  y -= 16
  centerText('Monthly Attendance Report', y, 11, bold, dark)

  y -= 14
  page.drawLine({ start: { x: 45, y }, end: { x: width - 45, y }, thickness: 1, color: orange })

  // ── Employee + period ──
  y -= 22
  page.drawText('Employee:', { x: 45, y, size: 9, font: bold, color: dark })
  page.drawText(`${employeeName}${employeeCode ? ` (${employeeCode})` : ''}`, { x: 110, y, size: 9, font, color: dark })
  page.drawText('Period:', { x: 360, y, size: 9, font: bold, color: dark })
  page.drawText(`${MONTHS[month - 1]} ${year}`, { x: 405, y, size: 9, font, color: dark })

  y -= 14
  page.drawText('Role:', { x: 45, y, size: 9, font: bold, color: dark })
  page.drawText(role || '-', { x: 110, y, size: 9, font, color: dark })
  page.drawText('Generated:', { x: 360, y, size: 9, font: bold, color: dark })
  page.drawText(new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }), { x: 420, y, size: 9, font, color: dark })

  y -= 14
  page.drawText('Department:', { x: 45, y, size: 9, font: bold, color: dark })
  page.drawText(department || '-', { x: 110, y, size: 9, font, color: dark })

  // ── Summary chips ──
  y -= 26
  const chips = [
    ['Present', summary.PRESENT || 0],
    ['Absent', summary.ABSENT || 0],
    ['Late', summary.LATE || 0],
    ['Half Day', summary.HALF_DAY || 0],
    ['Week Off', summary.WEEK_OFF || 0],
  ]
  const chipStatusKey = { Present: 'PRESENT', Absent: 'ABSENT', Late: 'LATE', 'Half Day': 'HALF_DAY', 'Week Off': 'WEEK_OFF' }
  let chipX = 45
  const chipW = 100
  for (const [label, val] of chips) {
    const col = statusColor(chipStatusKey[label])
    page.drawRectangle({ x: chipX, y: y - 6, width: chipW - 6, height: 26, color: headerBg })
    page.drawText(String(val), { x: chipX + 8, y: y + 4, size: 12, font: bold, color: col })
    page.drawText(label, { x: chipX + 30, y: y + 6, size: 8, font: bold, color: col })
    chipX += chipW
  }

  // ── Table (sized to fit one page) ──
  const cols = [
    { label: 'Date', x: 50 },
    { label: 'Status', x: 150 },
    { label: 'Check In', x: 250 },
    { label: 'Check Out', x: 360 },
    { label: 'Hours', x: 470 },
  ]

  y -= 28
  page.drawRectangle({ x: 45, y: y - 5, width: width - 90, height: 20, color: rgb(0.15, 0.15, 0.15) })
  for (const c of cols) page.drawText(c.label, { x: c.x, y, size: 9, font: bold, color: rgb(1, 1, 1) })

  const sorted = [...records].sort((a, b) => new Date(a.date) - new Date(b.date))

  // Stretch the table to fill the page: distribute all rows evenly across the
  // available height between the table header and the footer (leaving room for
  // the accepted stamp + computer-generated note at the bottom).
  const footerY = 34
  const stampH = accImg ? 88 : 0
  const tableTop = y - 6                    // just below the header bar
  const available = tableTop - (footerY + stampH + 20)
  const rowHeight = sorted.length > 0 ? Math.max(14, available / sorted.length) : 18
  const fontSize = 9

  y = tableTop
  if (sorted.length === 0) {
    page.drawText('No attendance records for this month.', { x: 50, y: y - 20, size: 10, font: oblique, color: gray })
  }
  for (const r of sorted) {
    // Vertically centre the text within its (possibly tall) row band.
    const textY = y - rowHeight / 2 - fontSize / 2 + 2
    const dateStr = new Date(r.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
    const hours = r.workMinutes ? (r.workMinutes / 60).toFixed(1) + ' h' : '-'
    page.drawText(dateStr, { x: cols[0].x, y: textY, size: fontSize, font, color: dark })
    page.drawText(statusLabel(r.status), { x: cols[1].x, y: textY, size: fontSize, font: bold, color: statusColor(r.status) })
    page.drawText(fmtTime(r.checkIn), { x: cols[2].x, y: textY, size: fontSize, font, color: dark })
    page.drawText(fmtTime(r.checkOut), { x: cols[3].x, y: textY, size: fontSize, font, color: dark })
    page.drawText(hours, { x: cols[4].x, y: textY, size: fontSize, font, color: dark })
    y -= rowHeight
    page.drawLine({ start: { x: 45, y: y }, end: { x: width - 45, y: y }, thickness: 0.4, color: lightLine })
  }

  // ── Footer: accepted stamp + computer-generated note ──
  if (accImg) {
    const aw = 85
    const ah = (accImg.height / accImg.width) * aw
    page.drawImage(accImg, { x: (width - aw) / 2, y: footerY + 12, width: aw, height: ah })
  }
  const footerText = 'This is a computer generated document. No signature needed.'
  page.drawText(footerText, {
    x: (width - oblique.widthOfTextAtSize(footerText, 9)) / 2,
    y: footerY - 8,
    size: 9,
    font: oblique,
    color: gray,
  })

  const bytes = await pdfDoc.save()
  return Buffer.from(bytes)
}

module.exports = { generateAttendancePDF }
