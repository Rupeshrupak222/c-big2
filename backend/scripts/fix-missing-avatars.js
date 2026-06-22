/**
 * Manually fixes the 2 photos that didn't auto-match
 */
const path = require('path')
const fs   = require('fs')
require('dotenv').config({ path: path.resolve(__dirname, '../.env') })
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') })

const { createClient } = require('@supabase/supabase-js')
const { prisma }       = require('../db/prisma')

const PHOTOS_DIR = 'E:\\all photoosss adp-20260622T064801Z-3-001\\all photoosss adp'
const BUCKET     = 'employee-photos'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

const FIXES = [
  { file: 'Kothapeta Charithareddy.png', email: 'charitha@adyapan.com' },
  { file: 'sanju.jpeg - Hαɾι___.jpg',   email: 'sanjukuzhivila@gmail.com' },
]

async function uploadAndUpdate(file, email) {
  const filePath = path.join(PHOTOS_DIR, file)
  if (!fs.existsSync(filePath)) {
    console.log(`❌ File not found: ${file}`)
    return
  }
  const user = await prisma.user.findUnique({ where: { email } })
  if (!user) { console.log(`❌ No DB user: ${email}`); return }

  const ext = path.extname(file).toLowerCase()
  const mimeMap = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png' }
  const contentType = mimeMap[ext] || 'image/jpeg'
  const storagePath = `${user.id}${ext}`

  const { error } = await supabase.storage.from(BUCKET).upload(storagePath, fs.readFileSync(filePath), { contentType, upsert: true })
  if (error) { console.log(`❌ Upload failed for ${file}: ${error.message}`); return }

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(storagePath)
  await prisma.user.update({ where: { id: user.id }, data: { avatarUrl: data.publicUrl } })
  console.log(`✅ ${user.name} → ${data.publicUrl}`)
}

async function main() {
  for (const fix of FIXES) {
    await uploadAndUpdate(fix.file, fix.email)
  }
  await prisma.$disconnect()
}
main().catch(e => { console.error(e); process.exit(1) })
