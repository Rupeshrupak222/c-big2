const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const { PrismaClient } = require('@prisma/client')

require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', 'frontend', '.env.local') })

const prisma = new PrismaClient()
const credentialsPath = path.resolve(__dirname, '..', 'data', 'employee-login-credentials.credentials.local.csv')
const monthMap = new Map([
  ['january', 0],
  ['february', 1],
  ['march', 2],
  ['april', 3],
  ['may', 4],
  ['june', 5],
  ['july', 6],
  ['august', 7],
  ['september', 8],
  ['october', 9],
  ['november', 10],
  ['december', 11],
])

const rows = [
  ['Team Renu_reddy', 'Renuka Reddy', 'ADP0020', 'Renuka Reddy', 'Sales', '9281849055', 'renuka@adyapan.com', 'jan 19th 2026', 'sales'],
  ['Team Renu_reddy', 'Renuka Reddy', 'ADP0428', 'Dinesh Kumar sharma', 'Sales', '9281849072', 'dks241655@gmail.com', '25-May-26', 'sales'],
  ['Team Renu_reddy', 'Renuka Reddy', 'ADP0191', 'M.Manikanta Lohith', 'Sales', '9121677329', 'manikantalohith@adyapan.com', '30th March', 'sales'],
  ['Team Poojitha', 'Poojitha', 'ADP0080', 'Poojitha', 'Sales', '9281849086', 'poojitha@adyapan.com', 'Jan 19th 2026', 'sales'],
  ['Team Poojitha', 'Poojitha', 'ADP0137', 'Sneha Kasu', 'Sales', '9281849107', 'snehakasu@adyapan.com', '30-03-2026', 'sales'],
  ['Team Poojitha', 'Poojitha', 'ADP0183', 'G Raviteja Reddy', 'Sales', '9281856906', 'raviteja@adyapan.com', 'March 25th 2026', 'sales'],
  ['Team Punjab', 'Manpreet Kaur', 'ADP0105', 'Manpreet Kaur', 'Sales', '8427364900', 'manpreet@adyapan.com', '16-Feb-26', 'sales'],
  ['Team Punjab', 'Harry Trikha', 'ADP0104', 'Harry Trikha', 'Sales', '8968732744', 'harry@adyapan.com', '16th February 2026', 'Sales'],
  ['Team Punjab', 'Prabhjot kaur', 'ADP0103', 'Prabhjot kaur', 'Sales', '8360725898', 'prabhjot@adyapan.com', '16-Feb-26', 'Sales'],
  ['Team Emmanuel', 'Emmanuel Francis', 'ADP0164', 'Emmanuel Francis', 'Sales', '9281849076', 'francisemmanuel@adyapan.com', '30th March', 'Sales'],
  ['Team Emmanuel', 'Emmanuel Francis', 'ADP0167', 'Raksha', 'Sales', '9281849084', 'rakshashinde2020@gmail.com', '30-Mar', 'Sales'],
  ['Team Emmanuel', 'Emmanuel Francis', '', 'Anshikha Paul', 'Sales', '7980462904', 'anshikhapaulofficial@gmail.com', '06-01-2026', 'Sales'],
  ['Team Emmanuel', 'Emmanuel Francis', 'ADP0093', 'Komal Jangapalli', 'Sales', '9281849096', 'komal@adyapan.com', '02-05-2026', 'Sales'],
  ['Team Naveen', 'Naveen', 'ADP0165', 'Naveen', 'Sales', '7425851343', 'naveen@adyapan.com', '30-Mar-26', 'Sales'],
  ['Team Naveen', 'Naveen', 'ADP0142', 'Spoorthi Anumapuram', 'Sales', '9515766505', 'spoorthi@adyapan.com', '30-Mar-26', 'Sales'],
  ['Team Naveen', 'Naveen', 'ADP0202', 'Vijay Raj', 'Sales', '8194976726', 'vijayraj@adyapan.com', '25-Mar-26', 'Sales'],
  ['Team Naveen', 'Naveen', 'ADP0177', 'Ashish Kumar', 'Sales', '6350208004', 'ashish@adyapan.com', '30-Mar-26', 'Sales'],
  ['Team Pranathi', 'Pranathi.K', 'ADP0069', 'Pranathi.K', 'Sales', '9281849109', 'pranathi@adyapan.com', 'January 19th', 'Sales'],
  ['Team Pranathi', 'Pranathi.K', 'ADP0091', 'P Sainithin', 'Sales', '9281849106', 'sainithin@adyapan.com', 'January 25th', 'Sales'],
  ['Team Pranathi', 'Pranathi.K', '', 'Venkata Naga Saideep Koutarapu', 'Sales', '9100526820', 'sai.deep22aug@gmail.com', '01-Jun', 'Sales'],
  ['Team Sakshi', 'Sakshi', 'ADP0282', 'Anuj yogi', 'Lead gen', '9079002921', 'anujyogi893@gmail.com', '29-Apr-26', 'Lead gen'],
  ['Team Sakshi', 'Sakshi', 'ADP0293', 'Nitesh kumar', 'Lead gen', '9376696947', 'nitesh042005@gmail.com', '29-04-2026', 'Lead gen'],
  ['Team Sakshi', 'Sakshi', 'ADP0190', 'Nilesh', 'Lead gen', '9281849095', 'nileshlagad@adyapan.com', '05-Apr-26', 'Lead gen'],
  ['Team Sakshi', 'Sakshi', 'ADP0241', 'Chaitanya Darekar', 'Lead gen', '9281849090', 'darekarchaitanya50@gmail.com', '05-May-26', 'Lead gen'],
  ['Team Sakshi', 'Sakshi', 'ADP0409', 'S.Hima bindu', 'Sales', '9392973566', 'himabindhusimhadri074@gmail.com', '05-May-26', 'sales'],
  ['Team Sakshi', 'Sakshi', 'ADP0076', 'Sakshi', 'Lead gen', '9281849065', 'sakshimor@adyapan.com', '', 'Lead gen'],
]

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase()
}

function normalizePhone(phone) {
  return String(phone || '').replace(/\D/g, '')
}

function normalizeText(value) {
  return String(value || '').trim().replace(/\s+/g, ' ')
}

function teamKey(teamName, teamLeaderName) {
  return `${normalizeText(teamName).toLowerCase()}::${normalizeText(teamLeaderName).toLowerCase()}`
}

function isTeamLeader(row) {
  return normalizeText(row.employeeName).toLowerCase() === normalizeText(row.teamLeaderName).toLowerCase()
}

function displayTeamName(teamName, teamLeaderName, teamsWithDuplicateNames) {
  const normalizedTeamName = normalizeText(teamName)
  if (!teamsWithDuplicateNames.has(normalizedTeamName.toLowerCase())) return normalizedTeamName
  return `${normalizedTeamName} - ${normalizeText(teamLeaderName)}`
}

function parseJoiningDate(raw) {
  const value = normalizeText(raw)
  if (!value) return null

  const numericDate = value.match(/^(\d{1,2})-(\d{1,2})-(\d{2,4})$/)
  if (numericDate) {
    const [, day, month, year] = numericDate
    const fullYear = Number(year.length === 2 ? `20${year}` : year)
    return new Date(Date.UTC(fullYear, Number(month) - 1, Number(day)))
  }

  const cleaned = value
    .replace(/(\d+)(st|nd|rd|th)/gi, '$1')
    .replace(/\bjan\b/gi, 'January')
    .replace(/\bfeb\b/gi, 'February')
    .replace(/\bmar\b/gi, 'March')
    .replace(/\bapr\b/gi, 'April')
    .replace(/\bjun\b/gi, 'June')

  const dayMonthYear = cleaned.match(/^(\d{1,2})[- ]([A-Za-z]+)(?:[- ](\d{2,4}))?$/)
  if (dayMonthYear) {
    const [, day, monthName, year = '2026'] = dayMonthYear
    const month = monthMap.get(monthName.toLowerCase())
    if (month !== undefined) {
      const fullYear = Number(year.length === 2 ? `20${year}` : year)
      return new Date(Date.UTC(fullYear, month, Number(day)))
    }
  }

  const monthDayYear = cleaned.match(/^([A-Za-z]+)[- ](\d{1,2})(?:[- ](\d{2,4}))?$/)
  if (monthDayYear) {
    const [, monthName, day, year = '2026'] = monthDayYear
    const month = monthMap.get(monthName.toLowerCase())
    if (month !== undefined) {
      const fullYear = Number(year.length === 2 ? `20${year}` : year)
      return new Date(Date.UTC(fullYear, month, Number(day)))
    }
  }

  const withYear = /\b20\d{2}\b/.test(cleaned) ? cleaned : `${cleaned} 2026`
  const parsed = new Date(withYear)
  if (Number.isNaN(parsed.getTime())) {
    console.warn(`Could not parse joining date: ${raw}`)
    return null
  }
  if (parsed.getFullYear() < 2000) parsed.setFullYear(2026)
  return parsed
}

function readExistingCredentials() {
  if (!fs.existsSync(credentialsPath)) return new Map()
  const lines = fs.readFileSync(credentialsPath, 'utf8').split(/\r?\n/).filter(Boolean).slice(1)
  return new Map(lines.map(line => {
    const [email, password] = parseCsvLine(line)
    return [email, password]
  }))
}

function parseCsvLine(line) {
  const cells = []
  let cell = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i]
    const next = line[i + 1]
    if (char === '"' && next === '"') {
      cell += '"'
      i += 1
    } else if (char === '"') {
      inQuotes = !inQuotes
    } else if (char === ',' && !inQuotes) {
      cells.push(cell)
      cell = ''
    } else {
      cell += char
    }
  }

  cells.push(cell)
  return cells
}

function makePassword(existing, email) {
  if (existing.has(email)) return existing.get(email)
  return `Ady@${crypto.randomBytes(5).toString('hex')}!`
}

async function createSupabaseAuthUser({ email, password, name, role }) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceRoleKey) return { skipped: true }

  const response = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
    method: 'POST',
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email,
      password,
      email_confirm: true,
      user_metadata: { name },
      app_metadata: { role },
    }),
  })

  if (response.ok) return { created: true }
  const payload = await response.json().catch(() => ({}))
  const message = payload.msg || payload.message || ''
  if (response.status === 422 || message.toLowerCase().includes('already')) return { exists: true }
  return { error: message || `HTTP ${response.status}` }
}

async function main() {
  const normalizedRows = rows.map(row => ({
    teamName: normalizeText(row[0]),
    teamLeaderName: normalizeText(row[1]),
    employeeId: normalizeText(row[2]) || null,
    employeeName: normalizeText(row[3]),
    designation: normalizeText(row[4]),
    mobile: normalizePhone(row[5]),
    email: normalizeEmail(row[6]),
    joiningDate: parseJoiningDate(row[7]),
    specialization: normalizeText(row[8]),
  }))

  const teamNameCounts = normalizedRows.reduce((map, row) => {
    const key = row.teamName.toLowerCase()
    map.set(key, (map.get(key) || 0) + (isTeamLeader(row) ? 1 : 0))
    return map
  }, new Map())
  const duplicateTeamNames = new Set([...teamNameCounts.entries()].filter(([, count]) => count > 1).map(([name]) => name))

  const leaderRows = normalizedRows.filter(isTeamLeader)
  const teams = new Map()
  const existingCredentials = readExistingCredentials()
  const credentialRows = [['email', 'password', 'role', 'employeeId', 'name', 'teamName']]

  for (const leaderRow of leaderRows) {
    const password = makePassword(existingCredentials, leaderRow.email)
    const leader = await prisma.user.upsert({
      where: { email: leaderRow.email },
      update: {
        name: leaderRow.employeeName,
        mobile: leaderRow.mobile,
        employeeId: leaderRow.employeeId,
        designation: leaderRow.designation,
        specialization: leaderRow.specialization,
        joiningDate: leaderRow.joiningDate,
        role: 'TEAM_LEADER',
        isActive: true,
      },
      create: {
        name: leaderRow.employeeName,
        email: leaderRow.email,
        mobile: leaderRow.mobile,
        employeeId: leaderRow.employeeId,
        designation: leaderRow.designation,
        specialization: leaderRow.specialization,
        joiningDate: leaderRow.joiningDate,
        role: 'TEAM_LEADER',
        isActive: true,
      },
    })

    const finalTeamName = displayTeamName(leaderRow.teamName, leaderRow.teamLeaderName, duplicateTeamNames)
    const existingTeam = await prisma.team.findFirst({ where: { teamLeaderId: leader.id } })
    const team = existingTeam
      ? await prisma.team.update({ where: { id: existingTeam.id }, data: { name: finalTeamName } })
      : await prisma.team.create({ data: { name: finalTeamName, teamLeaderId: leader.id } })

    await prisma.user.update({ where: { id: leader.id }, data: { teamId: team.id } })
    teams.set(teamKey(leaderRow.teamName, leaderRow.teamLeaderName), team)

    credentialRows.push([leader.email, password, 'TEAM_LEADER', leaderRow.employeeId || '', leader.name, team.name])
    const authResult = await createSupabaseAuthUser({ email: leader.email, password, name: leader.name, role: 'teamlead' })
    if (authResult.error) console.warn(`Supabase Auth user failed for ${leader.email}: ${authResult.error}`)
  }

  for (const employeeRow of normalizedRows.filter(row => !isTeamLeader(row))) {
    const team = teams.get(teamKey(employeeRow.teamName, employeeRow.teamLeaderName))
    if (!team) {
      console.warn(`Skipping ${employeeRow.email}; no team found for ${employeeRow.teamName}/${employeeRow.teamLeaderName}`)
      continue
    }

    const password = makePassword(existingCredentials, employeeRow.email)
    const member = await prisma.user.upsert({
      where: { email: employeeRow.email },
      update: {
        name: employeeRow.employeeName,
        mobile: employeeRow.mobile,
        employeeId: employeeRow.employeeId,
        designation: employeeRow.designation,
        specialization: employeeRow.specialization,
        joiningDate: employeeRow.joiningDate,
        role: 'SALES_MEMBER',
        teamId: team.id,
        isActive: true,
      },
      create: {
        name: employeeRow.employeeName,
        email: employeeRow.email,
        mobile: employeeRow.mobile,
        employeeId: employeeRow.employeeId,
        designation: employeeRow.designation,
        specialization: employeeRow.specialization,
        joiningDate: employeeRow.joiningDate,
        role: 'SALES_MEMBER',
        teamId: team.id,
        isActive: true,
      },
    })

    credentialRows.push([member.email, password, 'SALES_MEMBER', employeeRow.employeeId || '', member.name, team.name])
    const authResult = await createSupabaseAuthUser({ email: member.email, password, name: member.name, role: 'sales_member' })
    if (authResult.error) console.warn(`Supabase Auth user failed for ${member.email}: ${authResult.error}`)
  }

  fs.mkdirSync(path.dirname(credentialsPath), { recursive: true })
  fs.writeFileSync(credentialsPath, credentialRows.map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\n'))

  const [teamCount, leaderCount, salesCount] = await Promise.all([
    prisma.team.count(),
    prisma.user.count({ where: { role: 'TEAM_LEADER' } }),
    prisma.user.count({ where: { role: 'SALES_MEMBER' } }),
  ])

  console.log(`Seeded real employee data: ${teamCount} teams, ${leaderCount} team leaders, ${salesCount} sales members.`)
  console.log(`Login credentials written to ${credentialsPath}`)
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.log('Supabase Auth users were not created because SUPABASE_SERVICE_ROLE_KEY is not set.')
  }
}

main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
