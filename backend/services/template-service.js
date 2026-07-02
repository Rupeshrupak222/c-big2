const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const { createClient } = require('@supabase/supabase-js')

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

let supabaseClient = null
if (supabaseUrl && supabaseServiceKey) {
  supabaseClient = createClient(supabaseUrl, supabaseServiceKey)
}


const CERTIFICATE_TYPES = [
  'Internship Completion',
  'Course Completion',
  'Project Completion',
  'Best Performer',
  'Employee Certificate',
]

function badRequest(message) {
  const error = new Error(message)
  error.statusCode = 400
  throw error
}

function notFound(message) {
  const error = new Error(message)
  error.statusCode = 404
  throw error
}

function required(value, field) {
  if (typeof value !== 'string' || !value.trim()) badRequest(`${field} is required`)
  return value.trim()
}

function certificateTypeValue(value) {
  const normalized = required(value, 'certificateType')
  if (!CERTIFICATE_TYPES.includes(normalized)) {
    badRequest(`certificateType must be one of: ${CERTIFICATE_TYPES.join(', ')}`)
  }
  return normalized
}

function ensurePdfFile(file) {
  if (!file?.buffer?.length) badRequest('PDF file is required')
  const contentType = String(file.contentType || '').toLowerCase()
  const filename = String(file.filename || '').toLowerCase()
  if (contentType !== 'application/pdf' && !filename.endsWith('.pdf')) {
    badRequest('Only PDF template files are allowed')
  }
}

function templateUploadDir() {
  return path.resolve(__dirname, '..', 'uploads', 'certificate-templates')
}

async function saveTemplatePdf(file) {
  ensurePdfFile(file)
  const safeBase = String(file.filename || 'template.pdf')
    .replace(/[^a-zA-Z0-9._-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80)
  const filename = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${safeBase.endsWith('.pdf') ? safeBase : `${safeBase}.pdf`}`

  if (supabaseClient) {
    const bucketName = 'certificate-templates'
    const { data, error } = await supabaseClient.storage
      .from(bucketName)
      .upload(filename, file.buffer, {
        contentType: 'application/pdf',
        upsert: true
      })

    if (error) {
      throw new Error(`Failed to upload to Supabase Storage: ${error.message}`)
    }

    const { data: { publicUrl } } = supabaseClient.storage
      .from(bucketName)
      .getPublicUrl(filename)

    return publicUrl
  }

  // Fallback to local file system
  const uploadDir = templateUploadDir()
  fs.mkdirSync(uploadDir, { recursive: true })
  const absolutePath = path.join(uploadDir, filename)
  fs.writeFileSync(absolutePath, file.buffer)
  return path.relative(path.resolve(__dirname, '..', '..'), absolutePath).replace(/\\/g, '/')
}

function templateShape(row) {
  return {
    id: row.id,
    templateName: row.templateName,
    certificateType: row.certificateType,
    filePath: row.filePath,
    active: row.active,
    createdAt: row.createdAt,
  }
}

async function getActiveTemplate(prisma, certificateType) {
  const row = await prisma.template.findFirst({
    where: { certificateType: required(certificateType, 'certificateType'), active: true },
    orderBy: { createdAt: 'desc' },
  })
  return row ? templateShape(row) : null
}

async function listTemplates(prisma, query = {}) {
  const certificateType = query.certificateType ? String(query.certificateType).trim() : ''
  const rows = await prisma.template.findMany({
    where: {
      ...(certificateType ? { certificateType } : {}),
      ...(query.active === undefined ? {} : { active: String(query.active).toLowerCase() === 'true' }),
    },
    orderBy: [{ active: 'desc' }, { createdAt: 'desc' }],
  })
  return { success: true, templates: rows.map(templateShape) }
}

async function createTemplate(prisma, input) {
  const certificateType = certificateTypeValue(input.certificateType)
  const active = true // Always keep uploaded templates active
  const filePath = input.file?.buffer ? await saveTemplatePdf(input.file) : required(input.filePath, 'filePath')

  const row = await prisma.template.create({
    data: {
      templateName: required(input.templateName, 'templateName'),
      certificateType,
      filePath,
      active,
    },
  })

  return { success: true, template: templateShape(row) }
}

async function activateTemplate(prisma, id) {
  const current = await prisma.template.findUnique({ where: { id } })
  if (!current) notFound('Template not found')

  const row = await prisma.$transaction(async tx => {
    await tx.template.updateMany({
      where: { certificateType: current.certificateType, active: true, id: { not: id } },
      data: { active: false },
    })
    return tx.template.update({
      where: { id },
      data: { active: true },
    })
  })

  return { success: true, template: templateShape(row) }
}

async function deleteTemplate(prisma, id) {
  const current = await prisma.template.findUnique({ where: { id } })
  if (!current) notFound('Template not found')
  await prisma.template.delete({ where: { id } })
  return { success: true, deletedId: id }
}

module.exports = {
  CERTIFICATE_TYPES,
  activateTemplate,
  createTemplate,
  deleteTemplate,
  getActiveTemplate,
  listTemplates,
  saveTemplatePdf,
  templateShape,
}
