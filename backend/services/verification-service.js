const { certificateShape, writeAuditLog } = require('./certificate-service')

function notFound(message) {
  const error = new Error(message)
  error.statusCode = 404
  throw error
}

async function verifyCertificate(prisma, certificateId, actorId = null) {
  const row = await prisma.studentCertificate.findUnique({
    where: { certificateId },
    include: {
      auditLogs: {
        include: { user: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: 'desc' },
      },
    },
  })

  if (!row) notFound('Certificate not found')

  if (actorId) {
    await writeAuditLog(prisma, 'VERIFY', actorId, row.certificateId)
  }

  const now = new Date()
  const expiredByDate = row.endDate && row.endDate < now
  const valid = row.status === 'ISSUED' && !expiredByDate

  return {
    success: true,
    valid,
    reason: valid ? 'Certificate is valid' : expiredByDate ? 'Certificate has expired' : `Certificate status is ${row.status}`,
    certificate: certificateShape(row),
  }
}

module.exports = {
  verifyCertificate,
}
