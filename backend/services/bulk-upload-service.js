const { createCertificate } = require('./certificate-service')

function badRequest(message) {
  const error = new Error(message)
  error.statusCode = 400
  throw error
}

async function bulkCreateCertificates(prisma, input, actorId) {
  const rows = Array.isArray(input) ? input : input.certificates
  if (!Array.isArray(rows) || rows.length === 0) {
    badRequest('certificates must be a non-empty array')
  }

  const created = []
  const failed = []

  for (const [index, row] of rows.entries()) {
    try {
      const result = await createCertificate(prisma, row, actorId)
      created.push(result.certificate)
    } catch (error) {
      failed.push({
        index,
        studentName: row?.studentName || '',
        email: row?.email || '',
        message: error.message || 'Unable to create certificate',
      })
    }
  }

  return {
    success: failed.length === 0,
    created,
    failed,
    counts: {
      requested: rows.length,
      created: created.length,
      failed: failed.length,
    },
  }
}

module.exports = {
  bulkCreateCertificates,
}
