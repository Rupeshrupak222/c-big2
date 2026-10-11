/**
 * Attendance Excel exports (all employees)
 *
 * Two reports:
 *  1. Day-wise  — one row per employee for a single date (status, check-in/out, hours).
 *  2. Monthly   — one row per employee with a column per day of the month plus
 *                 totals (Present / Absent / Half Day / Late / Leave / Week Off).
 *
 * Both return an .xlsx Buffer using the same `xlsx` package already used elsewhere
 * in the codebase (see /api/salary/attendance/template in server.js).
 *
 * NOTE: This file ONLY builds spreadsheets from data passed in. It performs no DB
 * access and no auth — callers (server.js HR routes) are responsible for both.
 */
const XLSX = require('xlsx')

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

// Short codes used in the monthly day-grid cells.
const STATUS_CODE = {
  PRESENT: 'P',
  ABSENT: 'A',
  LATE: 'L',
  HALF_DAY: 'HD',
  WORK_FROM_HOME: 'WFH',
  LEAVE: 'LV',
  WEEK_OFF: 'WO',
  HOLIDAY: 'H',
  CASUAL_LEAVE: 'CL',
  NOT_MARKED: '-',
}

// Human-readable labels used in the day-wise report and summary headers.
const STATUS_LABEL = {
  PRESENT: 'Present',
  ABSENT: 'Absent',
  LATE: 'Late',
  HALF_DAY: 'Half Day',
  WORK_FROM_HOME: 'WFH',
  LEAVE: 'Leave',
  WEEK_OFF: 'Week Off',
  HOLIDAY: 'Holiday',
  CASUAL_LEAVE: 'Casual Leave',
  NOT_MARKED: 'Not Marked',
}

function fmtTime(d) {
  if (!d) return '-'
  const date = new Date(d)
  if (Number.isNaN(date.getTime())) return '-'
  return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' })
}

function hoursLabel(workMinutes) {
  if (!workMinutes) return '-'
  const h = Math.floor(workMinutes / 60)
  const m = workMinutes % 60
  return `${h}h ${m}m`
}

function finalizeWorkbook(ws, sheetName) {
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, sheetName)
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })
}

/**
 * Day-wise attendance for ALL employees on a single date.
 *
 * @param {Object} data
 * @param {string} data.dateLabel   e.g. "11 Oct 2026"
 * @param {Array}  data.rows        [{ employeeName, employeeCode, department, status, checkIn, checkOut, workMinutes }]
 * @returns {Buffer} xlsx
 */
function generateDaywiseAllExcel(data) {
  const { dateLabel = '', rows = [] } = data

  // Count each status for the summary block.
  const summary = {}
  for (const r of rows) summary[r.status] = (summary[r.status] || 0) + 1

  const aoa = []
  aoa.push([`Daily Attendance Report — ${dateLabel}`])
  aoa.push([`Generated: ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}`])
  aoa.push([`Total Employees: ${rows.length}`])
  // Summary line, e.g. Present: 33 | Absent: 59 | ...
  const summaryParts = Object.keys(summary).map(k => `${STATUS_LABEL[k] || k}: ${summary[k]}`)
  aoa.push([summaryParts.join('   |   ')])
  aoa.push([]) // spacer

  aoa.push(['#', 'Employee Name', 'Employee ID', 'Department', 'Status', 'Check In', 'Check Out', 'Hours', 'Notes'])

  rows.forEach((r, i) => {
    aoa.push([
      i + 1,
      r.employeeName || '',
      r.employeeCode || '',
      r.department || '',
      STATUS_LABEL[r.status] || r.status || '-',
      fmtTime(r.checkIn),
      fmtTime(r.checkOut),
      hoursLabel(r.workMinutes),
      r.notes || '',
    ])
  })

  const ws = XLSX.utils.aoa_to_sheet(aoa)
  ws['!cols'] = [
    { wch: 5 }, { wch: 26 }, { wch: 14 }, { wch: 18 }, { wch: 14 },
    { wch: 12 }, { wch: 12 }, { wch: 10 }, { wch: 30 },
  ]
  return finalizeWorkbook(ws, 'Daily Attendance')
}

/**
 * Monthly attendance grid for ALL employees.
 *
 * @param {Object} data
 * @param {number} data.month       1-12
 * @param {number} data.year        e.g. 2026
 * @param {number} data.daysInMonth number of day columns to render
 * @param {Array}  data.employees   [{ employeeName, employeeCode, department, dayStatuses: { [day]: STATUS }, totals: { STATUS: count } }]
 * @returns {Buffer} xlsx
 */
function generateMonthlyAllExcel(data) {
  const { month, year, daysInMonth, employees = [] } = data

  const aoa = []
  aoa.push([`Monthly Attendance Report — ${MONTHS[month - 1]} ${year}`])
  aoa.push([`Generated: ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}`])
  aoa.push([`Total Employees: ${employees.length}`])
  aoa.push(['Legend:', 'P = Present', 'A = Absent', 'L = Late', 'HD = Half Day', 'WFH = Work From Home', 'LV = Leave', 'WO = Week Off', 'H = Holiday', 'CL = Casual Leave'])
  aoa.push([]) // spacer

  // Header: fixed columns + one column per day + total columns.
  const dayHeaders = Array.from({ length: daysInMonth }, (_, i) => String(i + 1))
  const totalHeaders = ['Present', 'Absent', 'Late', 'Half Day', 'Leave', 'Week Off']
  aoa.push(['#', 'Employee Name', 'Employee ID', 'Department', ...dayHeaders, ...totalHeaders])

  employees.forEach((emp, idx) => {
    const dayCells = Array.from({ length: daysInMonth }, (_, i) => {
      const st = emp.dayStatuses[i + 1]
      return st ? (STATUS_CODE[st] || st) : ''
    })
    const t = emp.totals || {}
    const totalCells = [
      t.PRESENT || 0,
      t.ABSENT || 0,
      t.LATE || 0,
      t.HALF_DAY || 0,
      t.LEAVE || 0,
      t.WEEK_OFF || 0,
    ]
    aoa.push([
      idx + 1,
      emp.employeeName || '',
      emp.employeeCode || '',
      emp.department || '',
      ...dayCells,
      ...totalCells,
    ])
  })

  const ws = XLSX.utils.aoa_to_sheet(aoa)
  ws['!cols'] = [
    { wch: 5 }, { wch: 26 }, { wch: 14 }, { wch: 18 },
    ...Array.from({ length: daysInMonth }, () => ({ wch: 4 })),
    { wch: 9 }, { wch: 8 }, { wch: 7 }, { wch: 9 }, { wch: 7 }, { wch: 9 },
  ]
  return finalizeWorkbook(ws, `${MONTHS[month - 1]} ${year}`)
}

module.exports = { generateDaywiseAllExcel, generateMonthlyAllExcel }
