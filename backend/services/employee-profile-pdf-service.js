/**
 * Employee Profile PDF — modern, colourful, branded single-employee report.
 *  - Header band: Adyapan logo + company name/address, employee name/role/ID + status pill
 *  - Sectioned detail cards (Contact, Employment, Team, Personal, Training,
 *    Address, Emergency, Bank, Statutory, Notes)
 *  - Documents & Certificates list with their links
 *  - Footer: Adyapan "accepted" stamp + computer-generated note on the last page
 */
const { PDFDocument, rgb, StandardFonts } = require('pdf-lib')
const fs = require('fs')
const path = require('path')

function tryRead(file) {
  try { return fs.readFileSync(path.join(__dirname, '..', 'assets', file)) } catch { return null }
}
const logoBytes = tryRead('newlogo.png')
const stampBytes = tryRead('acc.png')

const COMPANY = "SR's Adyapan Edutech PVT LTD"
const ADDRESS_1 = 'Sattva Magnus, behind Reliance Bazaar Shaikpet, Sabza Colony,'
const ADDRESS_2 = 'Ambedkar Nagar, Toli Chowki, Hyderabad, Telangana 500008'
const CONTACT = 'Phone: +91 81791 24566   |   Email: support@adyapan.com'

const ROLE_LABEL = {
  SALES_MEMBER: 'Sales Member', TEAM_LEADER: 'Team Leader', TECH: 'Tech Member',
  TECH_LEAD: 'Tech Lead', HR: 'HR', OPERATIONAL_HEAD: 'Operational Head',
  MANAGER: 'Manager', ADMIN: 'Admin',
}

function fmtDate(d) {
  if (!d) return '-'
  try { return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) } catch { return '-' }
}
function fmtCurrency(n) {
  const v = Number(n || 0)
  // Standard PDF fonts (WinAnsi) can't encode the ₹ glyph — use "Rs." instead.
  if (!v) return 'Rs. 0'
  return 'Rs. ' + v.toLocaleString('en-IN')
}
function safe(v) { return (v === null || v === undefined || v === '') ? '-' : String(v) }

async function generateEmployeeProfilePDF(emp) {
  const pdfDoc = await PDFDocument.create()
  const PW = 595, PH = 842, MARGIN = 40
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)
  const oblique = await pdfDoc.embedFont(StandardFonts.HelveticaOblique)

  // Palette
  const orange = rgb(0.93, 0.42, 0.07)
  const orangeSoft = rgb(0.99, 0.93, 0.86)
  const dark = rgb(0.13, 0.13, 0.15)
  const gray = rgb(0.45, 0.45, 0.48)
  const line = rgb(0.90, 0.90, 0.92)
  const white = rgb(1, 1, 1)
  const green = rgb(0.13, 0.6, 0.3)
  const greenSoft = rgb(0.90, 0.97, 0.92)
  const red = rgb(0.82, 0.18, 0.18)
  const redSoft = rgb(0.99, 0.92, 0.92)
  const navy = rgb(0.17, 0.24, 0.44)

  let logoImg = null, stampImg = null
  try { if (logoBytes) logoImg = await pdfDoc.embedPng(logoBytes) } catch { /* skip */ }
  try { if (stampBytes) stampImg = await pdfDoc.embedPng(stampBytes) } catch { /* skip */ }

  let page = pdfDoc.addPage([PW, PH])
  let y = PH

  const text = (p, s, x, yy, size, f = font, color = dark) => p.drawText(String(s), { x, y: yy, size, font: f, color })
  const centerText = (p, s, yy, size, f, color) => p.drawText(String(s), { x: (PW - f.widthOfTextAtSize(String(s), size)) / 2, y: yy, size, font: f, color })

  // ── Top brand band (taller, no overlap with content) ────────────────────
  const BAND_H = 104
  const bandTop = PH
  const bandBottom = PH - BAND_H
  page.drawRectangle({ x: 0, y: bandBottom, width: PW, height: BAND_H, color: orange })
  // subtle darker underline strip for depth
  page.drawRectangle({ x: 0, y: bandBottom - 4, width: PW, height: 4, color: rgb(0.78, 0.34, 0.05) })

  if (logoImg) {
    const lw = 50, lh = (logoImg.height / logoImg.width) * lw
    const chipW = lw + 14, chipH = lh + 14
    const chipY = bandBottom + (BAND_H - chipH) / 2
    page.drawRectangle({ x: MARGIN, y: chipY, width: chipW, height: chipH, color: white })
    page.drawImage(logoImg, { x: MARGIN + 7, y: chipY + 7, width: lw, height: lh })
  }
  const brandX = MARGIN + 78
  text(page, COMPANY, brandX, PH - 40, 16, bold, white)
  text(page, ADDRESS_1, brandX, PH - 58, 8, font, rgb(1, 0.95, 0.9))
  text(page, ADDRESS_2, brandX, PH - 70, 8, font, rgb(1, 0.95, 0.9))
  text(page, CONTACT, brandX, PH - 86, 8, font, rgb(1, 0.95, 0.9))

  // ── Employee header card — sits fully BELOW the band with a clean gap ────
  const cardH = 90
  const cardY = bandBottom - 4 - 20 - cardH   // 20px gap under the band strip
  page.drawRectangle({ x: MARGIN, y: cardY, width: PW - MARGIN * 2, height: cardH, color: orangeSoft, borderColor: rgb(0.95, 0.78, 0.6), borderWidth: 1 })
  // left accent bar on the card
  page.drawRectangle({ x: MARGIN, y: cardY, width: 4, height: cardH, color: orange })

  // avatar circle with initials (vertically centered)
  const initials = String(emp.name || '?').split(/\s+/).filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase()
  const avCx = MARGIN + 46, avCy = cardY + cardH / 2
  page.drawCircle({ x: avCx, y: avCy, size: 28, color: orange })
  text(page, initials, avCx - bold.widthOfTextAtSize(initials, 17) / 2, avCy - 6, 17, bold, white)

  // name + meta (vertically balanced around the card center)
  const infoX = MARGIN + 86
  text(page, emp.name || '-', infoX, cardY + cardH - 30, 18, bold, dark)
  const roleLabel = emp.designation || ROLE_LABEL[emp.role] || emp.role || '-'
  text(page, `${roleLabel}    |    ${emp.employeeId || 'No ID'}`, infoX, cardY + cardH - 50, 10.5, font, gray)
  text(page, `Report generated: ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}`, infoX, cardY + 16, 8, oblique, gray)

  // status pill (top-right, inside card)
  const active = emp.isActive !== false
  const pillText = active ? 'ACTIVE' : 'INACTIVE'
  const pillW = bold.widthOfTextAtSize(pillText, 9) + 20
  page.drawRectangle({ x: PW - MARGIN - pillW - 10, y: cardY + cardH - 32, width: pillW, height: 20, color: active ? greenSoft : redSoft, borderColor: active ? green : red, borderWidth: 0.6 })
  text(page, pillText, PW - MARGIN - pillW, cardY + cardH - 26, 9, bold, active ? green : red)

  y = cardY - 22

  // ── Section renderer (two-column key/value cards) ───────────────────────
  const accentFor = (title) => ({
    'Contact': rgb(0.16, 0.4, 0.75), 'Employment': orange, 'Team': rgb(0.5, 0.3, 0.75),
    'Personal': rgb(0.85, 0.3, 0.55), 'Training & Probation': rgb(0.1, 0.6, 0.55),
    'Address': green, 'Emergency Contact': red, 'Bank Details': rgb(0.1, 0.55, 0.45),
    'Statutory': navy, 'Notes': gray,
  }[title] || orange)

  function ensureSpace(h) {
    if (y - h < 60) {
      page = pdfDoc.addPage([PW, PH])
      y = PH - MARGIN
    }
  }

  function sectionCard(title, rows, { fullWidth = false, body = null } = {}) {
    const pairs = rows ? rows.filter(r => r) : []
    const contentLines = body ? Math.ceil(body.length / 95) : Math.ceil(pairs.length / (fullWidth ? 1 : 2))
    const cardH = 26 + (body ? Math.max(1, contentLines) * 12 + 6 : contentLines * 16 + 6)
    ensureSpace(cardH + 10)
    const x = MARGIN, w = PW - MARGIN * 2
    const accent = accentFor(title)
    // card bg + left accent bar
    page.drawRectangle({ x, y: y - cardH, width: w, height: cardH, color: rgb(0.985, 0.985, 0.99), borderColor: line, borderWidth: 0.5 })
    page.drawRectangle({ x, y: y - cardH, width: 3.5, height: cardH, color: accent })
    // title
    text(page, title.toUpperCase(), x + 14, y - 16, 9.5, bold, accent)
    page.drawLine({ start: { x: x + 14, y: y - 20 }, end: { x: x + w - 14, y: y - 20 }, thickness: 0.5, color: line })

    let ry = y - 34
    if (body) {
      // wrap long text
      const words = String(body).split(/\s+/)
      let lineStr = ''
      for (const word of words) {
        const test = lineStr ? lineStr + ' ' + word : word
        if (font.widthOfTextAtSize(test, 9) > w - 28) {
          text(page, lineStr, x + 14, ry, 9, font, dark); ry -= 12; lineStr = word
        } else lineStr = test
      }
      if (lineStr) text(page, lineStr, x + 14, ry, 9, font, dark)
    } else {
      const colW = fullWidth ? w - 28 : (w - 28) / 2
      pairs.forEach((r, i) => {
        const col = fullWidth ? 0 : i % 2
        const rowIdx = fullWidth ? i : Math.floor(i / 2)
        const cx = x + 14 + col * colW
        const cy = ry - rowIdx * 16
        text(page, r[0], cx, cy, 8, bold, gray)
        const val = safe(r[1])
        const labelW = bold.widthOfTextAtSize(r[0], 8)
        text(page, val, cx + labelW + 8, cy, 9, font, dark)
      })
    }
    y -= cardH + 10
  }

  // ── Sections ────────────────────────────────────────────────────────────
  sectionCard('Contact', [['Email', emp.email], ['Mobile', emp.mobile]])
  sectionCard('Employment', [
    ['Department', emp.department], ['Specialization', emp.specialization],
    ['Type', (emp.employmentType || '').replace(/_/g, ' ')], ['Join Date', fmtDate(emp.joiningDate)],
    ['Onboarding', fmtDate(emp.onboardingDate)],
  ])
  sectionCard('Team', [
    ['Team', emp.teamName || 'Unassigned'], ['Reporting Mgr', emp.reportingManager],
    ['Role', ROLE_LABEL[emp.role] || emp.role],
  ])
  sectionCard('Personal', [
    ['Date of Birth', fmtDate(emp.dateOfBirth)], ['Gender', emp.gender],
    ['Blood Group', (String(emp.notes || '').match(/Blood Group:\s*([^\s|]+)/) || [])[1]],
  ])
  if (emp.ojtStartDate || emp.ojtEndDate || emp.trainingStartDate || emp.trainingEndDate || emp.probationPeriod) {
    sectionCard('Training & Probation', [
      ['OJT Start', fmtDate(emp.ojtStartDate)], ['OJT End', fmtDate(emp.ojtEndDate)],
      ['Training Start', fmtDate(emp.trainingStartDate)], ['Training End', fmtDate(emp.trainingEndDate)],
      ['Probation', emp.probationPeriod],
    ])
  }
  sectionCard('Address', null, { body: emp.address || '-' })
  sectionCard('Emergency Contact', [['Name', emp.emergencyContactName], ['Phone', emp.emergencyContactPhone]])
  sectionCard('Bank Details', [['Bank', emp.bankName], ['Account', emp.bankAccountNumber], ['IFSC', emp.bankIfsc]])
  sectionCard('Statutory', [['PAN', emp.panNumber], ['UAN', emp.uanNumber], ['Base Salary', fmtCurrency(emp.baseSalary)]])
  if (emp.notes) sectionCard('Notes', null, { body: emp.notes })

  // ── Documents & Certificates ────────────────────────────────────────────
  const docs = Array.isArray(emp.documents) ? emp.documents : []
  {
    const headerH = 26
    const rowH = 30
    const cardH = headerH + Math.max(1, docs.length) * rowH + 8
    ensureSpace(44) // at least the header
    const x = MARGIN, w = PW - MARGIN * 2
    const accent = rgb(0.16, 0.4, 0.75)
    // draw header
    page.drawRectangle({ x, y: y - headerH, width: w, height: headerH, color: rgb(0.95, 0.97, 1), borderColor: line, borderWidth: 0.5 })
    page.drawRectangle({ x, y: y - headerH, width: 3.5, height: headerH, color: accent })
    text(page, `DOCUMENTS & CERTIFICATES  (${docs.length})`, x + 14, y - 17, 9.5, bold, accent)
    y -= headerH

    if (docs.length === 0) {
      ensureSpace(24)
      text(page, 'No documents uploaded for this employee.', x + 14, y - 16, 9, oblique, gray)
      y -= 26
    } else {
      for (const d of docs) {
        ensureSpace(rowH + 2)
        page.drawRectangle({ x, y: y - rowH, width: w, height: rowH, color: white, borderColor: line, borderWidth: 0.4 })
        text(page, safe(d.name), x + 14, y - 13, 9.5, bold, dark)
        text(page, safe(d.documentType), x + 14, y - 24, 7.5, font, gray)
        // link (clickable)
        const url = d.fileUrl || ''
        if (url) {
          const lbl = 'Open Document'
          const lw = font.widthOfTextAtSize(lbl, 8.5)
          const lx = x + w - lw - 16
          text(page, lbl, lx, y - 18, 8.5, bold, accent)
          // underline + link annotation
          page.drawLine({ start: { x: lx, y: y - 20 }, end: { x: lx + lw, y: y - 20 }, thickness: 0.4, color: accent })
          const linkAnnot = pdfDoc.context.register(pdfDoc.context.obj({
            Type: 'Annot', Subtype: 'Link',
            Rect: [lx, y - 24, lx + lw, y - 10],
            Border: [0, 0, 0],
            A: { Type: 'Action', S: 'URI', URI: pdfDoc.context.obj(url) },
          }))
          const annots = page.node.Annots()
          if (annots) annots.push(linkAnnot)
          else page.node.set(require('pdf-lib').PDFName.of('Annots'), pdfDoc.context.obj([linkAnnot]))
        }
        y -= rowH
      }
    }
    y -= 10
  }

  // ── Footer: stamp + computer-generated note on the LAST page ─────────────
  const lastPage = pdfDoc.getPages()[pdfDoc.getPageCount() - 1]
  if (stampImg) {
    const sw = 80, sh = (stampImg.height / stampImg.width) * sw
    lastPage.drawImage(stampImg, { x: PW - MARGIN - sw, y: 40, width: sw, height: sh, opacity: 0.95 })
  }
  const note = 'This is a computer-generated document from SR\'s Adyapan Edutech PVT LTD. No signature required.'
  lastPage.drawText(note, { x: MARGIN, y: 36, size: 7.5, font: oblique, color: gray })

  // page numbers on every page
  const pages = pdfDoc.getPages()
  pages.forEach((p, i) => {
    const label = `Page ${i + 1} of ${pages.length}`
    p.drawText(label, { x: (PW - oblique.widthOfTextAtSize(label, 7.5)) / 2, y: 22, size: 7.5, font: oblique, color: gray })
  })

  const bytes = await pdfDoc.save()
  return Buffer.from(bytes)
}

module.exports = { generateEmployeeProfilePDF }
