/**
 * resync-auth-users.js
 *
 * Creates or updates Supabase Auth accounts for ALL active users in the DB.
 * Safe to run multiple times — existing users get their password reset to
 * whatever is in the credentials CSV (or a new auto-generated one).
 *
 * Usage:
 *   node scripts/resync-auth-users.js
 *   node scripts/resync-auth-users.js --dry-run     (shows what would happen)
 *
 * After running, check the printed table for each user's login email + password.
 */

const crypto = require('crypto')
const fs = require('fs')
const path = require('path')

require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') })

const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

const DRY_RUN = process.argv.includes('--dry-run')

const credentialsPath = path.resolve(__dirname, '..', 'data', 'employee-login-credentials.credentials.local.csv')

// Role map: DB role → readable label → Supabase app_metadata role
const ROLE_CONFIG = {
  ADMIN:       { label: 'Admin',       authRole: 'admin'        },
  HR:          { label: 'HR',          authRole: 'hr'           },
  TEAM_LEADER: { label: 'Team Leader', authRole: 'teamlead'     },
  SALES_MEMBER:{ label: 'Employee',    authRole: 'sales_member' },
}

// ── Credentials CSV helpers ──────────────────────────────────────────────────

function parseCsvLine(line) {
  const cells = []
  let cell = '', inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"' && line[i + 1] === '"') { cell += '"'; i++ }
    else if (ch === '"') inQuotes = !inQuotes
    else if (ch === ',' && !inQuotes) { cells.push(cell); cell = '' }
    else cell += ch
  }
  cells.push(cell)
  return cells
}

function csvCell(v) {
  return `"${String(v || '').replace(/"/g, '""')}"`
}

function readExistingCredentials() {
  if (!fs.existsSync(credentialsPath)) return new Map()
  const lines = fs.readFileSync(credentialsPath, 'utf8').split(/\r?\n/).filter(Boolean)
  const headers = parseCsvLine(lines[0] || '').map(h => h.trim())
  const map = new Map()
  for (const line of lines.slice(1)) {
    const vals = parseCsvLine(line)
    const rec = Object.fromEntries(headers.map((h, i) => [h, vals[i] || '']))
    if (rec.email) map.set(rec.email.toLowerCase().trim(), rec)
  }
  return map
}

function saveCredentials(map) {
  const headers = ['email', 'password', 'role', 'employeeId', 'name', 'teamName']
  const records = [...map.values()].sort((a, b) => a.name.localeCompare(b.name))
  const lines = [
    headers.map(csvCell).join(','),
    ...records.map(r => headers.map(h => csvCell(r[h])).join(',')),
  ]
  fs.mkdirSync(path.dirname(credentialsPath), { recursive: true })
  fs.writeFileSync(credentialsPath, lines.join('\n') + '\n')
}

// ── Supabase Auth helpers ────────────────────────────────────────────────────

function authHeaders(serviceRoleKey) {
  return {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    'Content-Type': 'application/json',
  }
}

async function listAllAuthUsers(supabaseUrl, serviceRoleKey) {
  const users = []
  let page = 1
  while (true) {
    const res = await fetch(`${supabaseUrl}/auth/v1/admin/users?page=${page}&per_page=1000`, {
      headers: authHeaders(serviceRoleKey),
    })
    if (!res.ok) throw new Error(`Failed to list Supabase Auth users: HTTP ${res.status}`)
    const payload = await res.json()
    const batch = Array.isArray(payload) ? payload : payload.users || []
    users.push(...batch)
    if (batch.length < 1000) break
    page++
  }
  return users
}

async function upsertAuthUser({ supabaseUrl, serviceRoleKey, existing, email, password, name, authRole }) {
  const body = {
    email,
    password,
    email_confirm: true,
    user_metadata: { ...(existing?.user_metadata || {}), name },
    app_metadata: { ...(existing?.app_metadata || {}), role: authRole },
  }

  const url = existing
    ? `${supabaseUrl}/auth/v1/admin/users/${existing.id}`
    : `${supabaseUrl}/auth/v1/admin/users`

  const res = await fetch(url, {
    method: existing ? 'PUT' : 'POST',
    headers: authHeaders(serviceRoleKey),
    body: JSON.stringify(body),
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.msg || err.message || `HTTP ${res.status}`)
  }

  return existing ? 'updated' : 'created'
}

// ── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !serviceRoleKey) {
    console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY')
    process.exit(1)
  }

  // Load all active DB users
  const dbUsers = await prisma.user.findMany({
    where: { isActive: true },
    include: { team: true, leadingTeam: true },
    orderBy: [{ role: 'asc' }, { name: 'asc' }],
  })

  console.log(`Found ${dbUsers.length} active users in DB.`)
  if (DRY_RUN) console.log('DRY RUN — no changes will be made.\n')

  // Load existing credentials CSV
  const credMap = readExistingCredentials()

  // Load all Supabase Auth users once
  console.log('Fetching Supabase Auth users...')
  const authUsers = await listAllAuthUsers(supabaseUrl, serviceRoleKey)
  const authByEmail = new Map(authUsers.map(u => [u.email?.toLowerCase().trim(), u]))
  console.log(`Found ${authUsers.length} Supabase Auth users.\n`)

  const results = []
  let created = 0, updated = 0, failed = 0

  for (const user of dbUsers) {
    const email = user.email.toLowerCase().trim()
    const roleConfig = ROLE_CONFIG[user.role]
    if (!roleConfig) {
      results.push({ email, name: user.name, role: user.role, status: 'SKIPPED (unknown role)', password: '-' })
      continue
    }

    // Determine password — reuse existing or generate new
    const existingCred = credMap.get(email)
    let password = existingCred?.password
    if (!password || password.length < 8) {
      password = `Ady@${crypto.randomBytes(5).toString('hex')}!`
    }

    const teamName = user.leadingTeam?.name || user.team?.name || ''

    // Save/update credentials CSV entry
    credMap.set(email, {
      email,
      password,
      role: user.role,
      employeeId: user.employeeId || '',
      name: user.name,
      teamName,
    })

    if (DRY_RUN) {
      const authExists = authByEmail.has(email)
      results.push({
        email,
        name: user.name,
        role: roleConfig.label,
        status: authExists ? 'would update' : 'would create',
        password,
      })
      continue
    }

    // Upsert in Supabase Auth
    try {
      const existing = authByEmail.get(email) || null
      const status = await upsertAuthUser({
        supabaseUrl,
        serviceRoleKey,
        existing,
        email,
        password,
        name: user.name,
        authRole: roleConfig.authRole,
      })
      if (status === 'created') created++
      else updated++
      results.push({ email, name: user.name, role: roleConfig.label, status: status.toUpperCase(), password })
    } catch (err) {
      failed++
      results.push({ email, name: user.name, role: roleConfig.label, status: `FAILED: ${err.message}`, password })
    }
  }

  // Save credentials CSV
  if (!DRY_RUN) {
    saveCredentials(credMap)
    console.log(`Credentials saved to: ${credentialsPath}\n`)
  }

  // Print results table
  console.log('─'.repeat(100))
  console.log(
    'NAME'.padEnd(28) +
    'EMAIL'.padEnd(36) +
    'ROLE'.padEnd(14) +
    'STATUS'.padEnd(12) +
    'PASSWORD'
  )
  console.log('─'.repeat(100))
  for (const r of results) {
    console.log(
      r.name.slice(0, 26).padEnd(28) +
      r.email.slice(0, 34).padEnd(36) +
      r.role.slice(0, 12).padEnd(14) +
      r.status.slice(0, 10).padEnd(12) +
      r.password
    )
  }
  console.log('─'.repeat(100))

  if (!DRY_RUN) {
    console.log(`\nDone: ${created} created, ${updated} updated, ${failed} failed.`)
    if (failed > 0) {
      console.error('\nSome users failed to sync. Check errors above.')
      process.exitCode = 1
    }
  }
}

main()
  .catch(err => {
    console.error(err.message || err)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
