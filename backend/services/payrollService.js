const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const getDaysInMonth = (month, year) => new Date(year, month, 0).getDate();

function calculateSalaryForEmployee(employee, attendances, month, year) {
  const daysInMonth = getDaysInMonth(month, year);
  
  // Attendance rules matching prompt:
  let presentDays = 0;
  let absentDays = 0;
  let halfDays = 0;
  let lateDays = 0;
  let weekOffs = 0;
  let casualLeaves = 0;
  let holidays = 0;

  attendances.forEach(att => {
    switch (att.status) {
      case 'PRESENT': presentDays++; break;
      case 'LATE': lateDays++; break;
      case 'HALF_DAY': halfDays++; break;
      case 'ABSENT': absentDays++; break;
      case 'HOLIDAY': holidays++; break;
      case 'WEEK_OFF': weekOffs++; break;
      case 'CASUAL_LEAVE': casualLeaves++; break;
    }
  });

  let lopDays = 0;
  let effectivePresent = 0;

  const isMale = employee.gender === 'Male';
  const isIntern = employee.employmentType === 'INTERN';

  // 1. PRESENT
  effectivePresent += presentDays;
  
  // 2. LATE (Late is +1 present, +1 late - usually 3 lates = 1 LOP, but rules say just track it or +1 Present, +1 Late. Let's assume +1 present)
  effectivePresent += lateDays;

  // 3. HALF_DAY
  if (isIntern) {
    // Interns: Half Day becomes ABSENT
    lopDays += halfDays;
  } else {
    // Employee: +0.5 Present, +0.5 LOP
    effectivePresent += (halfDays * 0.5);
    lopDays += (halfDays * 0.5);
  }

  // 4. ABSENT
  lopDays += absentDays;

  // 5. HOLIDAY
  effectivePresent += holidays;

  // 6. WEEK_OFF
  effectivePresent += weekOffs;

  // 7. CASUAL_LEAVE (Only Female, 1 max)
  if (casualLeaves > 0) {
    if (isMale || isIntern) {
      // Not allowed -> ABSENT
      lopDays += casualLeaves;
    } else {
      // Female employee
      effectivePresent += 1; // 1 Paid CL
      if (casualLeaves > 1) {
        lopDays += (casualLeaves - 1);
      }
    }
  }

  // Handle default week offs for days without attendance imported
  // The rule says: "Tuesday should be marked as WO only if the imported Excel/CSV file contains WO for that date... Do not automatically mark every Tuesday as Week Off."
  // Wait, if no attendance is provided, does it count?
  // I will only calculate based on the provided attendances.

  // Base calculation
  const baseSalary = parseFloat(employee.baseSalary || 0);
  const perDaySalary = baseSalary / daysInMonth;
  const lopDeduction = lopDays * perDaySalary;

  // Deductions
  const pf = isIntern ? 0 : parseFloat(employee.pfDeduction || 0);
  const profTax = isIntern ? 0 : parseFloat(employee.profTax || 0);
  const tds = isIntern ? 400 : 0;
  
  // Earnings
  const hra = parseFloat(employee.hra || 0);
  const conveyance = parseFloat(employee.conveyance || 0);
  const specialAllow = parseFloat(employee.specialAllow || 0);
  const performPay = parseFloat(employee.performPay || 0);

  // We proportionally reduce base by LOP? "Net Salary = Base - (LOP days × per day salary)"
  // Does LOP apply to allowances? Usually no, but the prompt says Net Salary = Base - (LOP * per day).
  const netBasic = Math.max(0, baseSalary - lopDeduction);
  
  const totalEarnings = netBasic + hra + conveyance + specialAllow + performPay;
  const totalDeductions = pf + profTax + tds;
  const netSalary = Math.max(0, totalEarnings - totalDeductions);

  return {
    employeeId: employee.userId,
    employeeName: employee.User?.name || 'Unknown',
    employeeNo: employee.User?.employeeId || 'N/A',
    designation: employee.User?.designation || '',
    department: employee.department || '',
    joiningDate: employee.User?.joiningDate || new Date(),
    location: employee.address || 'Unknown',
    bankName: employee.bankName || '',
    bankAccount: employee.bankAccountNumber || '',
    panNo: employee.panNumber || '',
    pfNo: employee.User?.employeeId || '', // Placeholder
    uan: employee.uanNumber || '',
    baseSalary,
    totalDays: daysInMonth,
    effectiveDays: effectivePresent,
    presentDays,
    absentDays,
    halfDays,
    lateDays,
    weekOffs,
    lopDays,
    perDaySalary,
    lopDeduction,
    earnings: {
      basic: { master: baseSalary, amount: netBasic },
      hra: { master: hra, amount: hra },
      conveyance: { master: conveyance, amount: conveyance },
      specialAllow: { master: specialAllow, amount: specialAllow },
      performPay: { master: performPay, amount: performPay },
      total: totalEarnings
    },
    deductions: {
      pf,
      profTax,
      tds,
      lopDeduction,
      total: totalDeductions + lopDeduction // Or keeping lopDeduction separate
    },
    netSalary
  };
}

module.exports = {
  calculateSalaryForEmployee
};
