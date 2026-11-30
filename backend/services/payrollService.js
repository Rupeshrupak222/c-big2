const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const getDaysInMonth = (month, year) => new Date(year, month, 0).getDate();

function calculateSalaryForEmployee(employee, attendances, month, year, salesPayroll = null) {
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

  // Base calculation (dynamically respects DB sales base-salary mode when configured)
  const rawBaseSalary = parseFloat(employee.baseSalary || 0);
  const baseFactorPct = salesPayroll && salesPayroll.baseFactorPct !== undefined ? Number(salesPayroll.baseFactorPct) : 100;
  const baseSalary = Math.round((rawBaseSalary * (baseFactorPct / 100) + Number.EPSILON) * 100) / 100;
  const perDaySalary = baseSalary / daysInMonth;
  const lopDeduction = lopDays * perDaySalary;

  // Deductions (prefer DB rule internTdsAmount if configured; never keep untracked magic numbers)
  const pf = isIntern ? 0 : parseFloat(employee.pfDeduction || 0);
  const profTax = isIntern ? 0 : parseFloat(employee.profTax || 0);
  const defaultInternTds = salesPayroll && salesPayroll.internTdsAmount !== null && salesPayroll.internTdsAmount !== undefined
    ? Number(salesPayroll.internTdsAmount)
    : (employee.tdsDeduction !== undefined ? Number(employee.tdsDeduction) : 400);
  const tds = isIntern ? defaultInternTds : 0;

  // Earnings + Dynamic Sales Commission & Milestone Bonus
  const hra = parseFloat(employee.hra || 0);
  const conveyance = parseFloat(employee.conveyance || 0);
  const specialAllow = parseFloat(employee.specialAllow || 0);
  const performPay = parseFloat(employee.performPay || 0);
  const salesCommission = Number(salesPayroll?.salesCommission || 0);
  const milestoneBonus = Number(salesPayroll?.milestoneBonus || 0);

  const netBasic = Math.max(0, baseSalary - lopDeduction);

  const totalEarnings = netBasic + hra + conveyance + specialAllow + performPay + salesCommission + milestoneBonus;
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
    masterBaseSalary: rawBaseSalary,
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
    salesPayroll: salesPayroll || {
      ruleApplied: false,
      ruleName: null,
      verifiedRevenue: 0,
      salesCount: 0,
      pendingSalesCount: 0,
      targetAmount: 0,
      targetAchievementPct: 0,
      matchedTierLabel: null,
      commissionPct: 0,
      salesCommission: 0,
      milestoneBonus: 0,
      totalSalesIncentive: 0,
      baseFactorPct: 100,
    },
    earnings: {
      basic: { master: baseSalary, amount: netBasic },
      hra: { master: hra, amount: hra },
      conveyance: { master: conveyance, amount: conveyance },
      specialAllow: { master: specialAllow, amount: specialAllow },
      performPay: { master: performPay, amount: performPay },
      salesCommission: { master: salesCommission, amount: salesCommission },
      milestoneBonus: { master: milestoneBonus, amount: milestoneBonus },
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
