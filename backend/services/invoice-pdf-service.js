/**
 * Invoice PDF Generation Service
 * Generates a professional tax invoice PDF using pdf-lib
 */
const { PDFDocument, rgb, StandardFonts } = require('pdf-lib')
const fs = require('fs')
const path = require('path')

function formatCurrency(amount) {
  return `Rs.${Number(amount).toLocaleString('en-IN')}`
}

function formatDate(dateStr) {
  if (!dateStr) return '-'
  const d = new Date(dateStr)
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

// Load images once at startup
let logoBytes = null
let paidBytes = null
try {
  logoBytes = fs.readFileSync(path.join(__dirname, '..', 'assets', 'newlogo.png'))
} catch (e) { console.warn('[invoice-pdf] Logo not found at assets/newlogo.png') }
try {
  paidBytes = fs.readFileSync(path.join(__dirname, '..', 'assets', 'paid.png'))
} catch (e) { console.warn('[invoice-pdf] Paid stamp not found at assets/paid.png') }

/**
 * Generate invoice PDF buffer
 * @param {Object} data - Invoice data
 * @returns {Buffer} PDF buffer
 */
async function generateInvoicePDF(data) {
  const {
    invoiceNumber,
    studentName,
    studentEmail,
    studentMobile,
    courseName,
    courseDuration,
    totalCourseFee,
    paidAmount,
    discount,
    enrollmentDate,
    channel,
  } = data

  const subtotal = totalCourseFee
  const grandTotal = totalCourseFee - (discount || 0)

  const pdfDoc = await PDFDocument.create()
  const page = pdfDoc.addPage([595, 842]) // A4
  const { width, height } = page.getSize()

  const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)
  const helveticaOblique = await pdfDoc.embedFont(StandardFonts.HelveticaOblique)

  // Embed images
  let logoImage = null
  let paidImage = null
  try {
    if (logoBytes) logoImage = await pdfDoc.embedPng(logoBytes)
  } catch (e) { /* logo embed failed, skip */ }
  try {
    if (paidBytes) paidImage = await pdfDoc.embedPng(paidBytes)
  } catch (e) { /* paid stamp embed failed, skip */ }

  const orange = rgb(0.93, 0.42, 0.07)
  const blue = rgb(0.11, 0.27, 0.53)
  const green = rgb(0.05, 0.6, 0.35)
  const red = rgb(0.8, 0.15, 0.15)
  const gray = rgb(0.4, 0.4, 0.4)
  const lightGray = rgb(0.6, 0.6, 0.6)
  const black = rgb(0, 0, 0)

  let y = height - 50

  // Logo
  if (logoImage) {
    page.drawImage(logoImage, { x: 50, y: y - 25, width: 35, height: 35 })
  }

  // Company Name (offset if logo present)
  const textX = logoImage ? 92 : 50
  page.drawText('ADYAPAN Edutech Pvt Ltd', { x: textX, y, size: 18, font: helveticaBold, color: orange })
  y -= 18
  page.drawText('Sattva Magnus, behind Reliance Bazaar Shaikpet, Sabza Colony,', { x: textX, y, size: 8, font: helvetica, color: gray })
  y -= 12
  page.drawText('Ambedkar Nagar, Toli Chowki, Hyderabad, Telangana 500008', { x: textX, y, size: 8, font: helvetica, color: gray })
  y -= 12
  page.drawText('Phone: +91 81791 24566', { x: textX, y, size: 8, font: helvetica, color: gray })

  // TAX INVOICE title (right side)
  page.drawText('TAX INVOICE', { x: 420, y: height - 50, size: 20, font: helveticaBold, color: blue })
  page.drawText(invoiceNumber || 'INV-2026-00001', { x: 450, y: height - 70, size: 9, font: helvetica, color: gray })
  page.drawText('PAID', { x: 480, y: height - 88, size: 10, font: helveticaBold, color: green })

  // Blue line
  y -= 20
  page.drawRectangle({ x: 50, y, width: width - 100, height: 3, color: rgb(0.2, 0.4, 0.8) })

  // Bill To section
  y -= 35
  page.drawText('BILL TO', { x: 50, y, size: 8, font: helveticaBold, color: lightGray })
  y -= 16
  page.drawText(studentName, { x: 50, y, size: 13, font: helveticaBold, color: black })
  y -= 15
  page.drawText(studentEmail, { x: 50, y, size: 9, font: helvetica, color: gray })
  y -= 13
  page.drawText(studentMobile, { x: 50, y, size: 9, font: helvetica, color: gray })

  // Invoice Details (right side)
  const detailsY = y + 44
  page.drawText('INVOICE DETAILS', { x: 430, y: detailsY, size: 8, font: helveticaBold, color: lightGray })
  page.drawText(`Date: ${formatDate(enrollmentDate)}`, { x: 430, y: detailsY - 16, size: 9, font: helvetica, color: gray })
  page.drawText(`Channel: ${channel || 'Online'}`, { x: 430, y: detailsY - 30, size: 9, font: helvetica, color: gray })

  // Items Table
  y -= 40
  const tableTop = y
  const tableX = 50
  const tableW = width - 100

  // Table header
  page.drawRectangle({ x: tableX, y: tableTop - 20, width: tableW, height: 22, color: orange })
  page.drawText('S.No', { x: tableX + 10, y: tableTop - 15, size: 9, font: helveticaBold, color: rgb(1, 1, 1) })
  page.drawText('Course Name', { x: tableX + 60, y: tableTop - 15, size: 9, font: helveticaBold, color: rgb(1, 1, 1) })
  page.drawText('Duration', { x: tableX + 220, y: tableTop - 15, size: 9, font: helveticaBold, color: rgb(1, 1, 1) })
  page.drawText('Rate', { x: tableX + 340, y: tableTop - 15, size: 9, font: helveticaBold, color: rgb(1, 1, 1) })
  page.drawText('Total', { x: tableX + 430, y: tableTop - 15, size: 9, font: helveticaBold, color: rgb(1, 1, 1) })

  // Table row
  const rowY = tableTop - 42
  page.drawText('1', { x: tableX + 15, y: rowY, size: 9, font: helvetica, color: gray })
  page.drawText(courseName, { x: tableX + 60, y: rowY, size: 9, font: helvetica, color: black })
  page.drawText(courseDuration ? `${courseDuration} days` : '-', { x: tableX + 225, y: rowY, size: 9, font: helvetica, color: gray })
  page.drawText(formatCurrency(subtotal), { x: tableX + 330, y: rowY, size: 9, font: helvetica, color: black })
  page.drawText(formatCurrency(subtotal), { x: tableX + 420, y: rowY, size: 9, font: helveticaBold, color: black })

  // Table border
  page.drawRectangle({ x: tableX, y: rowY - 12, width: tableW, height: 0.5, color: rgb(0.85, 0.85, 0.85) })

  // Summary
  y = rowY - 45
  const summaryX = 350

  page.drawText('Subtotal:', { x: summaryX, y, size: 10, font: helvetica, color: gray })
  page.drawText(formatCurrency(subtotal), { x: summaryX + 120, y, size: 10, font: helvetica, color: black })

  if (discount > 0) {
    y -= 18
    page.drawText('Discount:', { x: summaryX, y, size: 10, font: helvetica, color: gray })
    page.drawText(`- ${formatCurrency(discount)}`, { x: summaryX + 120, y, size: 10, font: helvetica, color: red })
  }

  y -= 18
  page.drawText('Amount Paid:', { x: summaryX, y, size: 10, font: helvetica, color: gray })
  page.drawText(formatCurrency(paidAmount), { x: summaryX + 120, y, size: 10, font: helveticaBold, color: green })

  y -= 22
  page.drawRectangle({ x: summaryX, y: y + 16, width: 180, height: 0.5, color: rgb(0.8, 0.8, 0.8) })
  page.drawText('Grand Total:', { x: summaryX, y, size: 12, font: helveticaBold, color: blue })
  page.drawText(formatCurrency(grandTotal), { x: summaryX + 120, y, size: 14, font: helveticaBold, color: blue })

  // Paid stamp (overlaid on summary area)
  if (paidImage) {
    page.drawImage(paidImage, { x: summaryX - 60, y: y - 20, width: 100, height: 100, opacity: 0.3 })
  }

  // Footer
  y -= 50
  page.drawRectangle({ x: 50, y: y + 10, width: tableW, height: 0.5, color: rgb(0.9, 0.9, 0.9) })

  // Authorized Signature (right)
  page.drawText('Authorized Signature', { x: 410, y: y - 10, size: 9, font: helvetica, color: gray })
  page.drawText('ADYAPAN Edutech Pvt Ltd', { x: 390, y: y - 30, size: 10, font: helveticaBold, color: orange })

  // Thank you (left)
  page.drawText('Thank you for choosing ADYAPAN Edutech!', { x: 50, y: y - 30, size: 9, font: helveticaOblique, color: lightGray })

  // Computer generated note
  y -= 55
  page.drawRectangle({ x: 50, y: y + 5, width: tableW, height: 0.5, color: rgb(0.9, 0.9, 0.9) })
  page.drawText('This is a computer generated receipt and does not require a physical signature.', {
    x: 140, y: y - 10, size: 7, font: helvetica, color: lightGray
  })

  const pdfBytes = await pdfDoc.save()
  return Buffer.from(pdfBytes)
}

module.exports = { generateInvoicePDF }
