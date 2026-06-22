/**
 * Set a password for a user in BOTH Firebase Auth and Supabase Auth simultaneously.
 * 
 * Usage:
 *   node backend/scripts/set-synced-password.js <email> <new-password>
 * 
 * Example:
 *   node backend/scripts/set-synced-password.js sathyamani@adyapan.com MyNewPass@123
 */

const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })

const { syncPassword } = require('../services/password-sync-service')

async function main() {
  const email = process.argv[2]
  const password = process.argv[3]

  if (!email || !password) {
    console.error('\nUsage: node backend/scripts/set-synced-password.js <email> <new-password>\n')
    console.error('Example: node backend/scripts/set-synced-password.js sathyamani@adyapan.com MyNewPass@123\n')
    process.exitCode = 1
    return
  }

  if (password.length < 6) {
    console.error('\n❌ Password must be at least 6 characters\n')
    process.exitCode = 1
    return
  }

  console.log(`\nSyncing password for: ${email}`)
  console.log('─'.repeat(50))

  const result = await syncPassword(email, password, 'admin-script')

  console.log('')
  console.log(`Firebase:  ${result.firebase.success ? '✅ Updated' : '❌ ' + (result.firebase.reason || 'Failed')}`)
  console.log(`Supabase:  ${result.supabase.success ? '✅ Updated' : '❌ ' + (result.supabase.reason || 'Failed')}`)
  console.log('')

  if (result.success) {
    console.log(`✅ Password set for ${email} — same password works on both mobile app and CRM website.`)
  } else {
    console.error('❌ Password sync failed. Check the errors above.')
    process.exitCode = 1
  }
  console.log('')
}

main().catch(err => {
  console.error('❌', err.message)
  process.exitCode = 1
})
