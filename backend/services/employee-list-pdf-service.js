/**
 * Employee List PDF
 * Landscape A4, multi-page, branded.
 *  - Top: newlogo.png left + "SR's Adyapan Edutech PVT LTD" + address
 *  - Table: Name, Email, Employee ID, Join Date, Department, Role, Team Leader, Team Name, Status
 *  - Footer on every page: page number
 *  - Computer generated note on the last page
 */
const { PDFDocument, rgb, StandardFonts } = require('pdf-lib')
const fs = require('fs')
const path = require('path')

function tryRead(file) {
  try { return fs.readFileSync(path.join(__dirname, '..', 'assets', file)) } catch { return null }
}
const logoBytes = tryRead('newlogo.png')

const COMPANY = "SR's Adyapan Edutech PVT LTD"
const ADDRESS = 'Sattva Magnus, behind Reliance Bazaar Shaikpet, Sabza Colony, Ambedkar Nagar, Toli Chowki, Hyderabad, Telangana 500008'

const ROLE_LABEL = {
  SALES_MEMBER: 'Sales Member', TEAM_LEADER: 'Team Leader', TECH: 'Tech Member',
  TECH_LEAD: 'Tech Lead', HR: 'HR', OPERATIONAL_HEAD: 'Operational Head',
  MANAGER: 'Manager', ADMIN: 'Admin',
}

function fmtDate(d) {
  if (!d) return '-'
  try { return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) } catch { return '-' }
}

/**
 * @param {Object} data
 * @param {string} data.title  Report title (e.g. "Employee Report – August 2026")
 * @param {Array}  data.employees
 * @returns {Promise<Buffer>}
 */
async function generateEmployeeListPDF({ title, employees }) {
  const pdfDoc = await PDFDocument.create()

  // Landscape A4: swap width/height
  const PW = 842
  const PH = 595
  const MARGIN = 36

  const font = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)
  const oblique = await pdfDoc.embedFont(StandardFonts.HelveticaOblique)

  let logoImg = null
  try { if (logoBytes) logoImg = await pdfDoc.embedPng(logoBytes) } catch { /* skip */ }

  const orange = rgb(0.93, 0.42, 0.07)
  const dark = rgb(0.12, 0.12, 0.12)
  const gray = rgb(0.42, 0.42, 0.42)
  const lightLine = rgb(0.88, 0.88, 0.88)
  const white = rgb(1, 1, 1)
  const green = rgb(0.13, 0.6, 0.3)
  const red = rgb(0.82, 0.18, 0.18)

  // Column definitions (x from MARGIN, w = width)
  const COLS = [
    { label: 'Name',         x: MARGIN,       w: 120 },
    { label: 'Email',        x: MARGIN + 120, w: 130 },
    { label: 'Emp ID',       x: MARGIN + 250, w: 62  },
    { label: 'Join Date',    x: MARGIN + 312, w: 68  },
    { label: 'Department',   x: MARGIN + 380, w: 80  },
    { label: 'Role',         x: MARGIN + 460, w: 75  },
    { label: 'Team Leader',  x: MARGIN + 535, w: 90  },
    { label: 'Team',         x: MARGIN + 625, w: 100 },
    { label: 'Status',       x: MARGIN + 725, w: 55  },
  ]
  const TABLE_WIDTH = PW - 2 * MARGIN
  const ROW_H = 18
  const HEADER_H = 22
  const HEADER_TOP = 110  // y below the branding section
  const FOOTER_H = 24

  // Draw watermark on a page (called after header so it sits behind content)
  async function drawWatermark(pg) {
    if (!logoImg) return
    const wmW = 320
    const wmH = (logoImg.height / logoImg.width) * wmW
    pg.drawImage(logoImg, {
      x: (PW - wmW) / 2,
      y: (PH - wmH) / 2,
      width: wmW,
      height: wmH,
      opacity: 0.05,
    })
  }

  let page = null
  let currentY = 0
  let pageNum = 0

  // Helper: draw the page header (branding + table header bar)
  async function newPage() {
    pageNum++
    page = pdfDoc.addPage([PW, PH])
    let y = PH - MARGIN

    // Logo
    if (logoImg) {
      const lh = 36
      const lw = (logoImg.width / logoImg.height) * lh
      page.drawImage(logoImg, { x: MARGIN, y: y - lh, width: lw, height: lh })
      const tx = MARGIN + lw + 10
      page.drawText(COMPANY, { x: tx, y: y - 14, size: 14, font: bold, color: orange })
      page.drawText(ADDRESS, { x: tx, y: y - 26, size: 7, font, color: gray })
    } else {
      page.drawText(COMPANY, { x: MARGIN, y: y - 14, size: 14, font: bold, color: orange })
      page.drawText(ADDRESS, { x: MARGIN, y: y - 26, size: 7, font, color: gray })
    }

    y -= 46
    page.drawText(title, { x: MARGIN, y: y, size: 11, font: bold, color: dark })
    const countText = `${employees.length} employee${employees.length !== 1 ? 's' : ''}`
    page.drawText(countText, { x: PW - MARGIN - font.widthOfTextAtSize(countText, 9), y, size: 9, font, color: gray })

    y -= 16
    page.drawLine({ start: { x: MARGIN, y }, end: { x: PW - MARGIN, y }, thickness: 0.8, color: orange })

    y -= HEADER_H
    // Table header
    page.drawRectangle({ x: MARGIN, y, width: TABLE_WIDTH, height: HEADER_H, color: rgb(0.15, 0.15, 0.15) })
    for (const c of COLS) {
      page.drawText(c.label, { x: c.x + 4, y: y + 6, size: 8, font: bold, color: white })
    }

    currentY = y - ROW_H + 4 // first data row baseline

    // Watermark behind the table rows
    await drawWatermark(page)

    // Footer
    const footerY = MARGIN / 2
    page.drawText(`Page ${pageNum}`, { x: PW - MARGIN - 40, y: footerY, size: 8, font, color: gray })
    page.drawLine({ start: { x: MARGIN, y: footerY + 12 }, end: { x: PW - MARGIN, y: footerY + 12 }, thickness: 0.4, color: lightLine })
  }

  await newPage()

  const bottomLimit = MARGIN + FOOTER_H + ROW_H

  for (let i = 0; i < employees.length; i++) {
    if (currentY < bottomLimit) await newPage()
    const emp = employees[i]
    const rowY = currentY

    // Zebra stripe
    if (i % 2 === 0) page.drawRectangle({ x: MARGIN, y: rowY - 4, width: TABLE_WIDTH, height: ROW_H, color: rgb(0.97, 0.97, 0.97) })

    const cells = [
      emp.name || '-',
      emp.email || '-',
      emp.employeeId || '-',
      fmtDate(emp.joiningDate || emp.createdAt),
      emp.department || '-',
      emp.designation || ROLE_LABEL[emp.role] || emp.role || '-',
      emp.reportingManager || emp.teamLeader || '-',
      emp.teamName || '-',
      emp.isActive ? 'Active' : 'Inactive',
    ]

    for (let ci = 0; ci < COLS.length; ci++) {
      const c = COLS[ci]
      let color = dark
      let f = font
      let text = cells[ci]
      if (ci === 8) { // Status column
        color = emp.isActive ? green : red
        f = bold
      }
      // Truncate if too wide for the column
      const fs = 8
      while (text.length > 1 && f.widthOfTextAtSize(text, fs) > c.w - 6) text = text.slice(0, -1)
      page.drawText(text, { x: c.x + 4, y: rowY, size: fs, font: f, color })
    }

    page.drawLine({ start: { x: MARGIN, y: rowY - 5 }, end: { x: PW - MARGIN, y: rowY - 5 }, thickness: 0.3, color: lightLine })
    currentY -= ROW_H
  }

  // Computer generated note on last page
  const note = 'This is a computer generated document.'
  page.drawText(note, {
    x: (PW - oblique.widthOfTextAtSize(note, 8)) / 2,
    y: MARGIN / 2 + 14,
    size: 8, font: oblique, color: gray,
  })

  const bytes = await pdfDoc.save()
  return Buffer.from(bytes)
}

module.exports = { generateEmployeeListPDF }
