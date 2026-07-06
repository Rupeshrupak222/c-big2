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

  const valid = row.status !== 'REVOKED'

  return {
    success: true,
    valid,
    reason: valid ? 'Certificate is valid' : 'Certificate has been revoked',
    certificate: certificateShape(row),
  }
}

module.exports = {
  verifyCertificate,
}
