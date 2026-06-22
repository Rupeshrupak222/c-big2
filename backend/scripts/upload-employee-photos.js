/**
 * upload-employee-photos.js
 * 
 * 1. Reads photos from PHOTOS_DIR
 * 2. Uploads each image to Supabase Storage (bucket: employee-photos)
 * 3. Fuzzy-matches filename → DB employee name
 * 4. Updates User.avatarUrl in the database
 * 
 * Run: node scripts/upload-employee-photos.js
 */

const path = require('path')
const fs   = require('fs')
require('dotenv').config({ path: path.resolve(__dirname, '../.env') })
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') })

const { createClient } = require('@supabase/supabase-js')
const { prisma }       = require('../db/prisma')

const PHOTOS_DIR = 'E:\\all photoosss adp-20260622T064801Z-3-001\\all photoosss adp'
const BUCKET     = 'employee-photos'

// ── Supabase admin client (service role) ─────────────────────────────────────
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

// ── Supported image extensions (skip PDFs / HEIC) ────────────────────────────
const IMAGE_EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.gif']

// ── Normalize a string for fuzzy matching ────────────────────────────────────
function normalize(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')  // remove special chars
    .replace(/\s+/g, ' ')
    .trim()
}

// ── Extract "clean" name from a filename ─────────────────────────────────────
// Handles patterns like:
//   "NileshPict1 - Nilesh Lagad.jpg"  → "nilesh lagad"
//   "SAIDEEP-IMAGE - sai deep.jpg"    → "sai deep"
//   "pic - Naveen.jpeg"               → "naveen"
//   "sanju.jpeg - Hari___.jpg"        → "hari"   (last segment)
//   "M.Manikanta pic - Lohith Ma..."  → "lohith ma"
//   "Abbu veena .jpg"                 → "abbu veena"
function extractName(filename) {
  const noExt = path.parse(filename).name
  // If there's " - " take the LAST part (it's the real name)
  const parts = noExt.split(/\s*-\s*/)
  const raw = parts[parts.length - 1]
  return normalize(raw)
}

// ── Token-overlap score between two normalized strings ───────────────────────
function matchScore(a, b) {
  const ta = new Set(a.split(' '))
  const tb = new Set(b.split(' '))
  let common = 0
  ta.forEach(t => { if (t.length > 1 && tb.has(t)) common++ })
  return common / Math.max(ta.size, tb.size)
}

// ── Manual overrides for tricky filenames ────────────────────────────────────
// Key = normalized filename extract, Value = DB name fragment to prefer
const MANUAL = {
  'abbu veena':    'abbu veena',
  'hari':          'harimadhav',
  'sai mani':      'manikanta',
  'sai deep':      'saideep',
  'naveen':        'naveen',
  'rupesh rupak':  'rupesh kumar rupak',
  'himabindhu simhadri': 'simhadri hima bindu',
  'vinay rai':     'vinay kumar',
  'dinesh kota':   'kota dinesh',
  'nilesh lagad':  'nilesh arjun lagad',
  'nitesh kumar':  'nitesh kumar',
  'lohith ma':     'manikanta',
  'jagadeesh babu':'jagadeesh babu',
}

async function main() {
  // ── 1. Ensure bucket exists ─────────────────────────────────────────────
  const { data: buckets } = await supabase.storage.listBuckets()
  const exists = buckets?.some(b => b.name === BUCKET)
  if (!exists) {
    const { error } = await supabase.storage.createBucket(BUCKET, { public: true })
    if (error) { console.error('❌ Could not create bucket:', error.message); process.exit(1) }
    console.log(`✅ Created bucket: ${BUCKET}`)
  } else {
    console.log(`ℹ️  Bucket already exists: ${BUCKET}`)
  }

  // ── 2. Load all employees from DB ──────────────────────────────────────
  const employees = await prisma.user.findMany({
    select: { id: true, name: true, email: true },
    orderBy: { name: 'asc' },
  })
  console.log(`\n📋 ${employees.length} employees in DB\n`)

  // ── 3. Process each photo file ─────────────────────────────────────────
  const files = fs.readdirSync(PHOTOS_DIR)
  const imageFiles = files.filter(f => IMAGE_EXTS.includes(path.extname(f).toLowerCase()))
  const skipped    = files.filter(f => !IMAGE_EXTS.includes(path.extname(f).toLowerCase()))

  if (skipped.length) {
    console.log(`⚠️  Skipping non-image files: ${skipped.join(', ')}\n`)
  }

  const results = []

  for (const file of imageFiles) {
    const filePath = path.join(PHOTOS_DIR, file)
    const ext      = path.extname(file).toLowerCase()
    const extracted = extractName(file)

    // Apply manual override if available
    const searchName = MANUAL[extracted] || extracted

    // Find best DB match
    let best = null, bestScore = 0
    for (const emp of employees) {
      const score = matchScore(searchName, normalize(emp.name))
      if (score > bestScore) { bestScore = score; best = emp }
    }

    if (!best || bestScore < 0.25) {
      console.log(`❓ No match  → "${file}" (extracted: "${extracted}")`)
      results.push({ file, status: 'no_match' })
      continue
    }

    console.log(`🔍 Matched   → "${file}"  ⟶  "${best.name}" (score: ${bestScore.toFixed(2)})`)

    // Upload to Supabase Storage
    const storagePath = `${best.id}${ext}`
    const fileBuffer  = fs.readFileSync(filePath)
    const mimeMap     = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif' }
    const contentType = mimeMap[ext] || 'image/jpeg'

    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(storagePath, fileBuffer, { contentType, upsert: true })

    if (uploadError) {
      console.error(`   ❌ Upload failed: ${uploadError.message}`)
      results.push({ file, employee: best.name, status: 'upload_failed' })
      continue
    }

    // Get public URL
    const { data: urlData } = supabase.storage.from(BUCKET).getPublicUrl(storagePath)
    const publicUrl = urlData.publicUrl

    // Update DB
    await prisma.user.update({
      where: { id: best.id },
      data:  { avatarUrl: publicUrl },
    })

    console.log(`   ✅ Updated  → ${best.email}  URL: ${publicUrl}`)
    results.push({ file, employee: best.name, status: 'done', url: publicUrl })
  }

  // ── 4. Summary ─────────────────────────────────────────────────────────
  console.log('\n─────────────────────────────────────────')
  console.log(`✅ Done:      ${results.filter(r => r.status === 'done').length}`)
  console.log(`❓ No match:  ${results.filter(r => r.status === 'no_match').length}`)
  console.log(`❌ Failed:    ${results.filter(r => r.status === 'upload_failed').length}`)
  console.log('─────────────────────────────────────────')

  await prisma.$disconnect()
}

main().catch(err => {
  console.error('Fatal:', err)
  process.exit(1)
})
