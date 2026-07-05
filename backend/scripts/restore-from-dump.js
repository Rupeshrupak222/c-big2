const fs = require('fs')
const path = require('path')
const { prisma } = require('../db/prisma')

async function run() {
  console.log('--- Restoring passwords from Supabase SQL Dump ---')
  const dumpPath = path.resolve(__dirname, '..', 'data', 'supabase_dump.sql')
  const tmpDumpPath = '/tmp/supabase_dump.sql'

  // On EC2, check /tmp/supabase_dump.sql first
  const activePath = fs.existsSync(tmpDumpPath) ? tmpDumpPath : dumpPath

  if (!fs.existsSync(activePath)) {
    console.error(`Dump file not found at: ${activePath}`)
    return
  }

  console.log(`Reading dump file from: ${activePath}`)
  const content = fs.readFileSync(activePath, 'utf8')
  const lines = content.split(/\r?\n/)

  let inCopyBlock = false
  let usersRestored = 0
  const credentialMap = new Map()

  for (const line of lines) {
    if (line.startsWith('COPY auth.users ')) {
      inCopyBlock = true
      continue
    }

    if (inCopyBlock) {
      if (line.trim() === '\\.') {
        inCopyBlock = false
        break
      }

      const columns = line.split('\t')
      const email = columns[4]?.trim().toLowerCase()
      const encryptedPassword = columns[5]?.trim()

      if (email && encryptedPassword && encryptedPassword.startsWith('$2')) {
        credentialMap.set(email, encryptedPassword)
      }
    }
  }

  console.log(`Parsed ${credentialMap.size} email-to-hash mappings from the dump file.`)

  try {
    const dbUsers = await prisma.user.findMany()
    console.log(`Found ${dbUsers.length} users in the database.`)

    for (const dbUser of dbUsers) {
      const email = dbUser.email.toLowerCase().trim()
      const hash = credentialMap.get(email)

      if (hash) {
        await prisma.user.update({
          where: { id: dbUser.id },
          data: { passwordHash: hash },
        })
        console.log(`✅ Restored original password hash for ${dbUser.name} (${dbUser.email})`)
        usersRestored++
      } else {
        console.log(`⚠️ No hash found in dump for user ${dbUser.name} (${dbUser.email})`)
      }
    }

    console.log(`Successfully restored ${usersRestored} original credentials.`)
  } catch (err) {
    console.error('Error during restoration:', err)
  } finally {
    await prisma.$disconnect()
  }
}

run()
