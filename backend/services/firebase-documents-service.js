/**
 * Firebase Documents Service
 *
 * Reads/writes two Firestore collections:
 *   - corporate_files   : company-wide documents managed by HR/Admin
 *   - employee_uploads  : documents uploaded by employees via the mobile app
 */

const crypto = require('crypto')
const admin = require('firebase-admin')
const { getFirestore } = require('firebase-admin/firestore')

function hasFirebaseConfig() {
  return Boolean(
    process.env.FIREBASE_PROJECT_ID &&
    process.env.FIREBASE_CLIENT_EMAIL &&
    process.env.FIREBASE_PRIVATE_KEY,
  )
}

function getDb() {
  if (!hasFirebaseConfig()) {
    const err = new Error('Firebase is not configured on this server.')
    err.statusCode = 503
    throw err
  }
  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
      }),
      databaseURL:
        process.env.FIREBASE_DATABASE_URL ||
        `https://${process.env.FIREBASE_PROJECT_ID}-default-rtdb.firebaseio.com`,
    })
  }
  return getFirestore()
}

function docShape(doc) {
  const d = doc.data() || {}
  return {
    id: doc.id,
    title: d.title || '',
    description: d.description || '',
    fileUrl: d.fileUrl || d.url || '',
    fileType: d.fileType || d.type || '',
    category: d.category || '',
    uploadedBy: d.uploadedBy || d.createdBy || '',
    uploadedByName: d.uploadedByName || d.createdByName || '',
    createdAt: d.createdAt ? new Date(d.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: d.updatedAt ? new Date(d.updatedAt).toISOString() : new Date().toISOString(),
  }
}

function employeeUploadShape(doc) {
  const d = doc.data() || {}
  return {
    id: doc.id,
    employeeId: d.employeeId || d.userId || d.uid || '',
    employeeName: d.employeeName || d.userName || d.name || '',
    documentName: d.documentName || d.name || d.title || '',
    documentType: d.documentType || d.type || d.category || 'OTHER',
    fileUrl: d.fileUrl || d.url || d.downloadUrl || '',
    fileType: d.fileType || '',
    status: d.status || 'PENDING_REVIEW',
    notes: d.notes || d.description || '',
    uploadedAt: d.uploadedAt
      ? new Date(
          typeof d.uploadedAt === 'number' ? d.uploadedAt : d.uploadedAt,
        ).toISOString()
      : d.createdAt
      ? new Date(d.createdAt).toISOString()
      : new Date().toISOString(),
    reviewedAt: d.reviewedAt ? new Date(d.reviewedAt).toISOString() : null,
    reviewNote: d.reviewNote || null,
  }
}

// ── Corporate Files ───────────────────────────────────────────────────────────

async function getCorporateFiles() {
  const db = getDb()
  const snap = await db.collection('corporate_files').orderBy('createdAt', 'desc').get()
  return {
    success: true,
    files: snap.docs.map(docShape),
  }
}

async function createCorporateFile(input, actorId, actorName) {
  const db = getDb()
  if (!input.title || !String(input.title).trim()) {
    const err = new Error('title is required')
    err.statusCode = 400
    throw err
  }
  if (!input.fileUrl || !String(input.fileUrl).trim()) {
    const err = new Error('fileUrl is required')
    err.statusCode = 400
    throw err
  }

  const now = Date.now()
  const id = crypto.randomUUID()
  const data = {
    title: String(input.title).trim(),
    description: String(input.description || '').trim(),
    fileUrl: String(input.fileUrl).trim(),
    fileType: String(input.fileType || '').trim(),
    category: String(input.category || 'General').trim(),
    uploadedBy: actorId,
    uploadedByName: actorName || '',
    createdAt: now,
    updatedAt: now,
  }

  await db.collection('corporate_files').doc(id).set(data)
  return { success: true, file: { id, ...docShape({ id, data: () => data }) } }
}

async function updateCorporateFile(id, input) {
  const db = getDb()
  const ref = db.collection('corporate_files').doc(id)
  const snap = await ref.get()
  if (!snap.exists) {
    const err = new Error('Corporate file not found')
    err.statusCode = 404
    throw err
  }
  const existing = snap.data()
  const updated = {
    title: String(input.title || existing.title || '').trim(),
    description: String(input.description !== undefined ? input.description : existing.description || '').trim(),
    fileUrl: String(input.fileUrl || existing.fileUrl || '').trim(),
    fileType: String(input.fileType !== undefined ? input.fileType : existing.fileType || '').trim(),
    category: String(input.category || existing.category || 'General').trim(),
    updatedAt: Date.now(),
  }
  await ref.update(updated)
  return { success: true, file: docShape({ id, data: () => ({ ...existing, ...updated }) }) }
}

async function deleteCorporateFile(id) {
  const db = getDb()
  await db.collection('corporate_files').doc(id).delete()
  return { success: true, deletedId: id }
}

// ── Employee Uploads ──────────────────────────────────────────────────────────

async function getEmployeeUploads(query = {}) {
  const db = getDb()
  let ref = db.collection('employee_uploads').orderBy('uploadedAt', 'desc')
  const snap = await ref.get()
  let docs = snap.docs.map(employeeUploadShape)

  // Optional filters
  if (query.status) docs = docs.filter(d => d.status === query.status)
  if (query.employeeId) docs = docs.filter(d => d.employeeId === query.employeeId)

  return { success: true, uploads: docs }
}

async function reviewEmployeeUpload(id, input, actorId, actorName) {
  const db = getDb()
  const ref = db.collection('employee_uploads').doc(id)
  const snap = await ref.get()
  if (!snap.exists) {
    const err = new Error('Upload not found')
    err.statusCode = 404
    throw err
  }

  const allowed = ['ACTIVE', 'PENDING_REVIEW', 'REJECTED']
  const status = String(input.status || '').toUpperCase()
  if (!allowed.includes(status)) {
    const err = new Error(`status must be one of: ${allowed.join(', ')}`)
    err.statusCode = 400
    throw err
  }

  const updateData = {
    status,
    reviewNote: input.reviewNote ? String(input.reviewNote).trim() : null,
    reviewedBy: actorId,
    reviewedByName: actorName || '',
    reviewedAt: Date.now(),
    updatedAt: Date.now(),
  }

  await ref.update(updateData)
  const updated = { ...snap.data(), ...updateData }
  return { success: true, upload: employeeUploadShape({ id, data: () => updated }) }
}

async function deleteEmployeeUpload(id) {
  const db = getDb()
  await db.collection('employee_uploads').doc(id).delete()
  return { success: true, deletedId: id }
}

module.exports = {
  getCorporateFiles,
  createCorporateFile,
  updateCorporateFile,
  deleteCorporateFile,
  getEmployeeUploads,
  reviewEmployeeUpload,
  deleteEmployeeUpload,
}
