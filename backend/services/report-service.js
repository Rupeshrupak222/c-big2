const fs = require('fs')
const path = require('path')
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

  const localPath = resolveLocalPdfPath(row.pdfPath)
  if (!localPath || !fs.existsSync(localPath)) {
    notFound('Certificate PDF file not found')
  }

  return {
    success: true,
    mode: 'file',
    certificateId: row.certificateId,
    fileName: `${row.certificateId}.pdf`,
    filePath: localPath,
  }
}

module.exports = {
  getCertificateDownload,
  resolveLocalPdfPath,
}
