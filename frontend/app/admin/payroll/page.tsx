'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  Plus, Search, Download, Upload, Edit, Trash2, Loader2, X,
  ChevronLeft, ChevronRight, Users, Calculator, Calendar,
  FileText, CheckCircle2, IndianRupee, TrendingUp,
  AlertTriangle, Printer, Eye, RefreshCw, Pencil, CalendarDays,
  FileSpreadsheet, AlertCircle, Mail, Settings2,
} from 'lucide-react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { ConfirmDeleteModal } from '@/components/ui/confirm-delete-modal';
import { SalesPayrollRulesModal } from '@/components/payroll/sales-payroll-rules-modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatCurrency } from '@/lib/utils';
import * as salaryApi from '@/lib/salary-api';
import { AdyapanLoader } from '@/components/ui/adyapan-loader';
import { hrApi } from '@/lib/hr-api';
import { useToast } from '@/hooks/use-toast';

interface Employee {
  id: string; name: string; email?: string; phone?: string;
  employeeNo?: string; designation?: string; department?: string;
  gender?: string; employeeType?: string;
  joiningDate?: string; location?: string;
  bankName?: string; bankAccount?: string; ifsc?: string;
  panNo?: string; pfNo?: string; uan?: string;
  baseSalary: number; hra: number; conveyance: number;
  specialAllow: number; performPay: number;
  pfDeduction: number; profTax: number;
  weekOff: string; isActive: boolean;
}
interface EarningsBreakdown {
  basic: { master: number; amount: number };
  hra: { master: number; amount: number };
  conveyance: { master: number; amount: number };
  specialAllow: { master: number; amount: number };
  performPay: { master: number; amount: number };
  salesCommission?: { master: number; amount: number };
  milestoneBonus?: { master: number; amount: number };
  total: number;
}
interface DeductionsBreakdown { pf: number; profTax: number; tds: number; lopDeduction: number; total: number; }
interface SalesPayrollBreakdown {
  ruleApplied: boolean;
  ruleName: string | null;
  verifiedRevenue: number;
  targetAmount: number;
  targetAchievementPct: number;
  matchedTierLabel: string | null;
  commissionPct: number;
  salesCommission: number;
  milestoneBonus: number;
  totalSalesIncentive: number;
  baseFactorPct: number;
  salesCount: number;
}
interface SalaryData {
  employeeId: string; employeeName: string; employeeNo: string;
  designation: string; department: string; joiningDate: string;
  location: string; bankName: string; bankAccount: string;
  panNo: string; pfNo: string; uan: string;
  baseSalary: number; totalDays: number; effectiveDays: number;
  presentDays: number; absentDays: number; halfDays: number; lateDays: number; weekOffs: number;
  lopDays: number; perDaySalary: number; lopDeduction: number;
  earnings: EarningsBreakdown; deductions: DeductionsBreakdown;
  salesPayroll?: SalesPayrollBreakdown;
  netSalary: number;
}
interface AttendanceEntry { id: string; userId: string; employeeId?: string; date: string; status: string; checkIn?: string | null; checkOut?: string | null; workMinutes?: number; notes?: string | null; employeeName?: string; employeeCode?: string; }

const WEEKDAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
type TabType = 'dashboard' | 'attendance' | 'monthly' | 'payslips' | 'employees';

// ── Employee Modal ────────────────────────────────────────────
function EmployeeModal({ employee, onClose, onSaved, currentMonth, currentYear }: {
  employee?: Employee | null; onClose: () => void; onSaved: () => void;
  currentMonth: number; currentYear: number;
}) {
  const { toast } = useToast();
  const [form, setForm] = useState({
    name: employee?.name ?? '', email: employee?.email ?? '', phone: employee?.phone ?? '',
    employeeNo: employee?.employeeNo ?? '', designation: employee?.designation ?? '',
    department: employee?.department ?? '', joiningDate: employee?.joiningDate?.slice(0, 10) ?? '',
    location: employee?.location ?? 'Hyderabad',
    gender: employee?.gender ?? 'Male', employeeType: employee?.employeeType ?? 'Employee',
    bankName: employee?.bankName ?? '', bankAccount: employee?.bankAccount ?? '', ifsc: employee?.ifsc ?? '',
    panNo: employee?.panNo ?? '', pfNo: employee?.pfNo ?? '', uan: employee?.uan ?? '',
    baseSalary: employee?.baseSalary?.toString() ?? '', hra: employee?.hra?.toString() ?? '0',
    conveyance: employee?.conveyance?.toString() ?? '0', specialAllow: employee?.specialAllow?.toString() ?? '0',
    performPay: employee?.performPay?.toString() ?? '0', pfDeduction: employee?.pfDeduction?.toString() ?? '1800',
    profTax: employee?.profTax?.toString() ?? '200', weekOff: employee?.weekOff ?? 'TUESDAY',
  });

  // Attendance quick-fill for new employees
  const [attMonth, setAttMonth] = useState(currentMonth);
  const [attYear, setAttYear] = useState(currentYear);
  const [attMode, setAttMode] = useState<'none' | 'all_present' | 'all_absent' | 'custom'>('none');
  const daysInAttMonth = new Date(attYear, attMonth, 0).getDate();
  const [customDays, setCustomDays] = useState<Record<number, string>>({});

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const set = (key: string, val: string) => setForm(f => ({ ...f, [key]: val }));
  const isIntern = form.employeeType === 'Intern';

  const handleBaseSalaryChange = (val: string) => {
    set('baseSalary', val);
    if (!isIntern) { set('pfDeduction', '1800'); set('profTax', '200'); }
  };
  const handleTypeChange = (val: string) => {
    set('employeeType', val);
    if (val === 'Intern') { set('pfDeduction', '0'); set('profTax', '0'); }
    else { set('pfDeduction', '1800'); set('profTax', '200'); }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setError('');
    if (!form.name.trim()) { setError('Name is required'); return; }
    if (!form.baseSalary || parseFloat(form.baseSalary) <= 0) { setError('Valid base salary is required'); return; }
    const payload: any = {
      ...form, baseSalary: parseFloat(form.baseSalary), hra: parseFloat(form.hra) || 0,
      conveyance: parseFloat(form.conveyance) || 0, specialAllow: parseFloat(form.specialAllow) || 0,
      performPay: parseFloat(form.performPay) || 0,
      pfDeduction: isIntern ? 0 : (parseFloat(form.pfDeduction) || 0),
      profTax: isIntern ? 0 : (parseFloat(form.profTax) || 0)
    };
    try {
      setSubmitting(true);
      let empId: string;
      if (employee) {
        await salaryApi.updateEmployee(employee.id, payload);
        empId = employee.id;
      } else {
        const res = await salaryApi.createEmployee(payload);
        empId = res.data?.data?.id;
      }

      // Mark attendance if selected (new employee only)
      if (!employee && empId && attMode !== 'none') {
        const records = [];
        for (let d = 1; d <= daysInAttMonth; d++) {
          let status: string;
          if (attMode === 'all_present') status = 'PRESENT';
          else if (attMode === 'all_absent') status = 'ABSENT';
          else status = customDays[d] || 'PRESENT';

          const date = new Date(attYear, attMonth - 1, d);
          date.setHours(0, 0, 0, 0);
          records.push({ userId: empId, date: date.toISOString().slice(0, 10), status });
        }
        // Save attendance one by one via HR API (upsert per record)
        await Promise.all(records.map(r =>
          hrApi('/attendance', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(r),
          })
        ));
        toast({ title: '✅ Attendance marked', description: `${daysInAttMonth} records saved for ${MONTHS[attMonth - 1]} ${attYear}` });
      }

      onSaved(); onClose();
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Failed to save');
    } finally { setSubmitting(false); }
  };

  const STATUS_COLORS: Record<string, string> = {
    PRESENT: 'bg-green-100 text-green-700 border-green-300',
    ABSENT: 'bg-red-100 text-red-700 border-red-300',
    HALF_DAY: 'bg-yellow-100 text-yellow-700 border-yellow-300',
    LATE: 'bg-orange-100 text-orange-700 border-orange-300',
    HOLIDAY: 'bg-blue-100 text-blue-700 border-blue-300',
    WEEK_OFF: 'bg-gray-100 text-gray-700 border-gray-300',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-2xl rounded-lg bg-white dark:bg-gray-900 shadow-xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b shrink-0">
          <h2 className="text-lg font-semibold">{employee ? 'Edit Employee' : 'Add Employee'}</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-900 dark:text-white"><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit} className="overflow-y-auto flex-1 px-6 py-4 space-y-4">
          <p className="text-xs font-semibold text-gray-500 uppercase">Basic Info</p>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1"><Label className="text-xs">Name *</Label><Input value={form.name} onChange={e => set('name', e.target.value)} placeholder="Full Name" /></div>
            <div className="space-y-1"><Label className="text-xs">Employee No</Label><Input value={form.employeeNo} onChange={e => set('employeeNo', e.target.value)} placeholder="ADY0001 (auto-generated)" /></div>
            <div className="space-y-1"><Label className="text-xs">Designation</Label><Input value={form.designation} onChange={e => set('designation', e.target.value)} placeholder="Developer" /></div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1"><Label className="text-xs">Email</Label><Input value={form.email} onChange={e => set('email', e.target.value)} /></div>
            <div className="space-y-1"><Label className="text-xs">Phone</Label><Input value={form.phone} onChange={e => set('phone', e.target.value)} /></div>
            <div className="space-y-1"><Label className="text-xs">Joining Date</Label><Input type="date" value={form.joiningDate} onChange={e => set('joiningDate', e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1"><Label className="text-xs">Department</Label><Input value={form.department} onChange={e => set('department', e.target.value)} /></div>
            <div className="space-y-1"><Label className="text-xs">Location</Label><Input value={form.location} onChange={e => set('location', e.target.value)} /></div>
            <div className="space-y-1"><Label className="text-xs">Week Off</Label>
              <select value={form.weekOff} onChange={e => set('weekOff', e.target.value)} className="flex h-9 w-full rounded-md border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-1 text-sm">
                {WEEKDAYS.map(d => <option key={d} value={d}>{d.charAt(0) + d.slice(1).toLowerCase()}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1"><Label className="text-xs">Gender</Label>
              <select value={form.gender} onChange={e => set('gender', e.target.value)} className="flex h-9 w-full rounded-md border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-1 text-sm">
                <option value="Male">Male</option><option value="Female">Female</option>
              </select>
            </div>
            <div className="space-y-1"><Label className="text-xs">Employee Type</Label>
              <select value={form.employeeType} onChange={e => handleTypeChange(e.target.value)} className="flex h-9 w-full rounded-md border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-1 text-sm">
                <option value="Employee">Employee</option><option value="Intern">Intern</option>
              </select>
            </div>
            {isIntern && <div className="space-y-1 flex items-end pb-1"><p className="text-xs text-orange-600 bg-orange-50 border border-orange-200 rounded px-2 py-1.5">TDS ₹400/month auto-deducted</p></div>}
          </div>

          <p className="text-xs font-semibold text-gray-500 uppercase pt-2">Bank & Statutory</p>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1"><Label className="text-xs">Bank Name</Label><Input value={form.bankName} onChange={e => set('bankName', e.target.value)} /></div>
            <div className="space-y-1"><Label className="text-xs">Account No</Label><Input value={form.bankAccount} onChange={e => set('bankAccount', e.target.value)} /></div>
            <div className="space-y-1"><Label className="text-xs">IFSC</Label><Input value={form.ifsc} onChange={e => set('ifsc', e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1"><Label className="text-xs">PAN No</Label><Input value={form.panNo} onChange={e => set('panNo', e.target.value)} placeholder="ABCDE1234F" /></div>
            <div className="space-y-1"><Label className="text-xs">PF No</Label><Input value={form.pfNo} onChange={e => set('pfNo', e.target.value)} /></div>
            <div className="space-y-1"><Label className="text-xs">UAN</Label><Input value={form.uan} onChange={e => set('uan', e.target.value)} /></div>
          </div>

          <p className="text-xs font-semibold text-gray-500 uppercase pt-2">Salary Structure (₹/month)</p>
          <div className="grid grid-cols-4 gap-3">
            <div className="space-y-1"><Label className="text-xs">Basic *</Label><Input type="number" value={form.baseSalary} onChange={e => handleBaseSalaryChange(e.target.value)} /></div>
            <div className="space-y-1"><Label className="text-xs">HRA</Label><Input type="number" value={form.hra} onChange={e => set('hra', e.target.value)} /></div>
            <div className="space-y-1"><Label className="text-xs">Conveyance</Label><Input type="number" value={form.conveyance} onChange={e => set('conveyance', e.target.value)} /></div>
            <div className="space-y-1"><Label className="text-xs">Special Allow</Label><Input type="number" value={form.specialAllow} onChange={e => set('specialAllow', e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-4 gap-3">
            <div className="space-y-1"><Label className="text-xs">Performance Pay</Label><Input type="number" value={form.performPay} onChange={e => set('performPay', e.target.value)} /></div>
            <div className="space-y-1">
              <Label className="text-xs">PF Deduction {!isIntern && <span className="text-gray-500">(12% auto)</span>}</Label>
              <Input type="number" value={isIntern ? '0' : form.pfDeduction} onChange={e => set('pfDeduction', e.target.value)} disabled={isIntern} className={isIntern ? 'opacity-50' : ''} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Prof Tax {isIntern && <span className="text-gray-500">(N/A)</span>}</Label>
              <Input type="number" value={isIntern ? '0' : form.profTax} onChange={e => set('profTax', e.target.value)} disabled={isIntern} className={isIntern ? 'opacity-50' : ''} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">TDS</Label>
              <Input type="number" value={isIntern ? '400' : '0'} disabled className="opacity-50" />
            </div>
          </div>
          {error && <p className="text-sm text-red-500 bg-red-50 rounded-md px-3 py-2">{error}</p>}

          {/* Attendance quick-fill — only for new employees */}
          {!employee && (
            <>
              <p className="text-xs font-semibold text-gray-500 uppercase pt-2 flex items-center gap-2">
                <Calendar size={12} /> Attendance for Month
              </p>
              <div className="rounded-lg border p-3 space-y-3 bg-gray-50 dark:bg-gray-800/20">
                <div className="flex items-center gap-3 flex-wrap">
                  <div className="flex items-center gap-2">
                    <Label className="text-xs">Month:</Label>
                    <select value={attMonth} onChange={e => setAttMonth(Number(e.target.value))}
                      className="h-8 rounded-md border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-2 py-0 text-xs">
                      {MONTHS.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
                    </select>
                  </div>
                  <div className="flex items-center gap-2">
                    <Label className="text-xs">Year:</Label>
                    <select value={attYear} onChange={e => setAttYear(Number(e.target.value))}
                      className="h-8 rounded-md border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-2 py-0 text-xs">
                      {[currentYear - 1, currentYear, currentYear + 1].map(y => <option key={y} value={y}>{y}</option>)}
                    </select>
                  </div>
                </div>
                <div className="flex gap-2 flex-wrap">
                  {[
                    { val: 'none', label: 'Skip', cls: 'border-gray-300 text-gray-600' },
                    { val: 'all_present', label: `All ${daysInAttMonth} Present`, cls: 'border-green-400 text-green-700 bg-green-50' },
                    { val: 'all_absent', label: `All ${daysInAttMonth} Absent`, cls: 'border-red-400 text-red-700 bg-red-50' },
                    { val: 'custom', label: 'Custom per day', cls: 'border-blue-400 text-blue-700 bg-blue-50' },
                  ].map(opt => (
                    <button key={opt.val} type="button"
                      onClick={() => setAttMode(opt.val as any)}
                      className={`px-3 py-1 text-xs rounded-full border font-medium transition-all ${opt.cls} ${attMode === opt.val ? 'ring-2 ring-offset-1 ring-adyapan' : 'opacity-70 hover:opacity-100'}`}>
                      {opt.label}
                    </button>
                  ))}
                </div>

                {attMode === 'custom' && (
                  <div className="grid grid-cols-7 gap-1 pt-1">
                    {Array.from({ length: daysInAttMonth }, (_, i) => {
                      const d = i + 1;
                      const st = customDays[d] || 'PRESENT';
                      const statusCycle = ['PRESENT', 'ABSENT', 'HALF_DAY', 'HOLIDAY', 'WEEK_OFF'];
                      const next = statusCycle[(statusCycle.indexOf(st) + 1) % statusCycle.length];
                      return (
                        <button key={d} type="button"
                          onClick={() => setCustomDays(prev => ({ ...prev, [d]: next }))}
                          className={`rounded text-[10px] font-bold py-1 border ${STATUS_COLORS[st] || 'bg-gray-100'}`}
                          title={`Day ${d}: ${st} → click to change`}>
                          {d}<br /><span className="text-[8px]">{st[0]}{st === 'HALF_DAY' ? 'D' : st === 'WEEK_OFF' ? 'W' : ''}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
                {attMode !== 'none' && attMode !== 'custom' && (
                  <p className="text-[11px] text-gray-500">
                    {attMode === 'all_present' ? `✅ ${daysInAttMonth} PRESENT records will be saved` : `❌ ${daysInAttMonth} ABSENT records will be saved`} for {MONTHS[attMonth - 1]} {attYear}
                  </p>
                )}
              </div>
            </>
          )}

          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1">Cancel</Button>
            <Button type="submit" className="flex-1 bg-orange-500 hover:bg-orange-500-600" disabled={submitting}>
              {submitting ? <><Loader2 size={14} className="mr-2 animate-spin" />Saving…</> : employee ? 'Update' : 'Add Employee'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────
export default function SalaryPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<TabType>('dashboard');
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [attendance, setAttendance] = useState<AttendanceEntry[]>([]);
  const [salaryData, setSalaryData] = useState<SalaryData[]>([]);
  const [loading, setLoading] = useState(true);
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year, setYear] = useState(new Date().getFullYear());
  const [showEmpModal, setShowEmpModal] = useState(false);
  const [editEmp, setEditEmp] = useState<Employee | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [payslipEmp, setPayslipEmp] = useState<SalaryData | null>(null);
  const [sendEmailEmp, setSendEmailEmp] = useState<SalaryData | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);

  const fetchEmployees = useCallback(async () => {
    try {
      // Fetch from HR Employees tab (same User table used by Attendance tab)
      const res = await hrApi<{ success: boolean; employees: any[] }>('/employees');
      const hrEmps = res.employees ?? [];
      // Map HR employee shape → payroll Employee shape
      const mapped: Employee[] = hrEmps.map((e: any) => ({
        id: e.id,
        name: e.name,
        email: e.email ?? '',
        phone: e.mobile ?? '',
        employeeNo: e.employeeId ?? '',
        designation: e.designation ?? '',
        department: e.department ?? '',
        gender: e.gender ?? 'Male',
        employeeType: e.employmentType === 'INTERN' ? 'Intern' : 'Employee',
        joiningDate: e.joiningDate ?? '',
        location: e.address ?? 'Hyderabad',
        bankName: e.bankName ?? '',
        bankAccount: e.bankAccountNumber ?? '',
        ifsc: e.bankIfsc ?? '',
        panNo: e.panNumber ?? '',
        pfNo: '',
        uan: e.uanNumber ?? '',
        baseSalary: e.baseSalary ?? 0,
        hra: 0,
        conveyance: 0,
        specialAllow: 0,
        performPay: 0,
        pfDeduction: e.employmentType === 'INTERN' ? 0 : 1800,
        profTax: e.employmentType === 'INTERN' ? 0 : 200,
        weekOff: 'SUNDAY',
        isActive: e.isActive ?? true,
      }));
      setEmployees(mapped);
    } catch { }
  }, []);

  const fetchAttendance = useCallback(async () => {
    try {
      // Fetch from HR Attendance tab — same AttendanceRecord table, full month range
      const from = `${year}-${String(month).padStart(2, '0')}-01`;
      const daysInMonth = new Date(year, month, 0).getDate();
      const to = `${year}-${String(month).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`;
      const res = await hrApi<{ success: boolean; attendance: AttendanceEntry[] }>(`/attendance?from=${from}&to=${to}`);
      setAttendance(res.attendance ?? []);
    } catch { }
  }, [month, year]);
  const fetchSalary = useCallback(async () => {
    try { const res = await salaryApi.calculateSalary({ month: String(month), year: String(year) }); setSalaryData(res.data?.data ?? []); } catch (err) { console.error('fetchSalary error:', err); }
  }, [month, year]);

  useEffect(() => { setLoading(true); Promise.all([fetchEmployees(), fetchAttendance(), fetchSalary()]).finally(() => setLoading(false)); }, [fetchEmployees, fetchAttendance, fetchSalary]);

  const prevMonth = () => { if (month === 1) { setMonth(12); setYear(y => y - 1); } else setMonth(m => m - 1); };
  const nextMonth = () => { if (month === 12) { setMonth(1); setYear(y => y + 1); } else setMonth(m => m + 1); };
  const getDaysInMonth = () => new Date(year, month, 0).getDate();
  const getAttendanceStatus = (empId: string, day: number) => {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    // HR attendance uses userId field
    return attendance.find(a => a.userId === empId && a.date.slice(0, 10) === dateStr)?.status || '';
  };
  const isWeekOff = (emp: Employee, day: number) => { const date = new Date(year, month - 1, day); return date.getDay() === WEEKDAYS.indexOf(emp.weekOff); };
  const toggleAttendance = async (empId: string, day: number) => {
    if (!empId) { await fetchAttendance(); await fetchSalary(); return; }
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const current = getAttendanceStatus(empId, day);
    const cycle = ['PRESENT', 'ABSENT', 'HOLIDAY', ''];
    const nextStatus = cycle[(cycle.indexOf(current) + 1) % cycle.length];
    if (!nextStatus) {
      // Remove the record via HR API
      const existing = attendance.find(a => a.userId === empId && a.date.slice(0, 10) === dateStr);
      if (existing) {
        try { await hrApi(`/attendance/${existing.id}`, { method: 'DELETE' }); } catch { }
      }
      setAttendance(prev => prev.filter(a => !(a.userId === empId && a.date.slice(0, 10) === dateStr)));
      return;
    }
    try {
      // Save via HR API (same endpoint as Attendance tab)
      await hrApi('/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: empId, date: dateStr, status: nextStatus }),
      });
      await fetchAttendance();
    }
    catch (err: any) { toast({ title: 'Error', description: err?.message ?? 'Failed', variant: 'destructive' }); }
  };
  const handleDeleteEmployee = async () => {
    if (!deleteId) return;
    try { await salaryApi.deleteEmployee(deleteId); setEmployees(prev => prev.filter(e => e.id !== deleteId)); setDeleteId(null); toast({ title: 'Deleted' }); }
    catch (err: any) { toast({ title: 'Error', description: err?.message ?? 'Failed', variant: 'destructive' }); setDeleteId(null); }
  };

  // CSV Export
  const exportCSV = () => {
    if (activeTab === 'payslips' || activeTab === 'dashboard') {
      const headers = ['Employee', 'Base Salary', 'Verified Sales', 'Target %', 'Sales Incentive', 'Present Days', 'Absent Days', 'Week Offs', 'LOP Days', 'Per Day', 'LOP Deduction', 'Net Salary', 'Status'];
      const rows = salaryData.map(s => [
        s.employeeName,
        s.baseSalary,
        s.salesPayroll?.verifiedRevenue ?? 0,
        s.salesPayroll?.targetAmount ? `${s.salesPayroll.targetAchievementPct.toFixed(1)}%` : '0%',
        s.salesPayroll?.totalSalesIncentive ?? 0,
        s.presentDays,
        s.absentDays,
        s.weekOffs,
        s.lopDays,
        s.perDaySalary,
        s.lopDeduction,
        s.netSalary,
        'Calculated',
      ]);
      downloadCSV(headers, rows, `payroll-${MONTHS[month - 1]}-${year}.csv`);
    } else if (activeTab === 'employees') {
      const headers = ['Name', 'Email', 'Phone', 'Base Salary', 'Week Off', 'Active'];
      const rows = employees.map(e => [e.name, e.email || '', e.phone || '', e.baseSalary, e.weekOff, e.isActive ? 'Yes' : 'No']);
      downloadCSV(headers, rows, `employees.csv`);
    } else {
      const days = getDaysInMonth();
      const headers = ['Employee', ...Array.from({ length: days }, (_, i) => String(i + 1))];
      const rows = employees.map(emp => { const row: (string | number)[] = [emp.name]; for (let d = 1; d <= days; d++) { const st = getAttendanceStatus(emp.id, d); row.push(st ? st[0] : (isWeekOff(emp, d) ? 'W' : '-')); } return row; });
      downloadCSV(headers, rows, `attendance-${MONTHS[month - 1]}-${year}.csv`);
    }
  };
  const downloadCSV = (headers: (string | number)[], rows: (string | number)[][], filename: string) => {
    const csv = [headers, ...rows].map(row => row.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob); const link = document.createElement('a');
    link.href = url; link.download = filename; link.click(); URL.revokeObjectURL(url);
  };
  const filteredEmployees = employees.filter(e => e.name.toLowerCase().includes(searchQuery.toLowerCase()) || (e.email ?? '').toLowerCase().includes(searchQuery.toLowerCase()));

  // Payroll stats
  const totalPayroll = salaryData.reduce((s, d) => s + d.netSalary, 0);
  const totalDeductions = salaryData.reduce((s, d) => s + d.lopDeduction, 0);
  const totalBaseSalary = salaryData.reduce((s, d) => s + d.baseSalary, 0);
  const avgAttendance = salaryData.length ? Math.round(salaryData.reduce((s, d) => s + (d.presentDays / d.totalDays) * 100, 0) / salaryData.length) : 0;

  return (
    <div className="p-4 sm:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <IndianRupee size={22} className="text-orange-500" /> Payroll Management
          </h1>
          <p className="text-sm text-gray-500">Employee attendance, salary calculation &amp; payslip generation</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={() => setShowRulesModal(true)}>
            <Settings2 size={16} className="mr-2 text-orange-500" /> Sales Payroll Rules
          </Button>
          <Button variant="outline" size="sm" onClick={() => setShowImportModal(true)}>
            <FileSpreadsheet size={16} className="mr-2" /> Import Excel/CSV
          </Button>
          <Button variant="outline" size="sm" onClick={exportCSV}>
            <Download size={16} className="mr-2" /> Export
          </Button>
          {activeTab === 'employees' && (
            <Button size="sm" className="bg-orange-500 hover:bg-orange-600 text-white" onClick={() => { setEditEmp(null); setShowEmpModal(true); }}>
              <Plus size={16} className="mr-2" /> Add Employee
            </Button>
          )}
        </div>
      </div>

      {/* Tabs — horizontally scrollable, scrollbar hidden */}
      <div className="flex gap-1 bg-gray-100 dark:bg-gray-800 p-1 rounded-lg overflow-x-auto w-full"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
        {([['dashboard', 'Dashboard', TrendingUp], ['attendance', 'Attendance', Calendar], ['monthly', 'Monthly', CalendarDays], ['payslips', 'Payslips', FileText], ['employees', 'Employees', Users]] as [TabType, string, any][]).map(([key, label, Icon]) => (
          <button key={key} onClick={() => setActiveTab(key)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-md text-xs sm:text-sm font-medium transition-all whitespace-nowrap flex-shrink-0 ${activeTab === key ? 'bg-white dark:bg-gray-900 shadow text-gray-900 dark:text-white' : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'}`}>
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>

      {/* Month Selector */}
      {activeTab !== 'employees' && (
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" onClick={prevMonth}><ChevronLeft size={16} /></Button>
          <span className="text-sm font-semibold min-w-[140px] text-center text-gray-800 dark:text-gray-200">{MONTHS[month - 1]} {year}</span>
          <Button variant="outline" size="icon" onClick={nextMonth}><ChevronRight size={16} /></Button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-16"><AdyapanLoader message="Loading payroll data" /></div>
      ) : activeTab === 'dashboard' ? (
        <PayrollDashboard employees={employees} salaryData={salaryData} totalPayroll={totalPayroll} totalDeductions={totalDeductions} totalBaseSalary={totalBaseSalary} avgAttendance={avgAttendance} month={month} year={year} onAddEmployee={() => { setActiveTab('employees'); setShowEmpModal(true); }} onImport={() => setShowImportModal(true)} />
      ) : activeTab === 'attendance' ? (
        <AttendanceView employees={filteredEmployees} month={month} year={year} getStatus={getAttendanceStatus} isWeekOff={isWeekOff} onToggle={toggleAttendance} />
      ) : activeTab === 'monthly' ? (
        <MonthlyAttendanceView employees={filteredEmployees} year={year} />
      ) : activeTab === 'payslips' ? (
        <PayslipsView data={salaryData} month={month} year={year} onViewPayslip={(s) => setPayslipEmp(s)} onSendEmail={(s) => setSendEmailEmp(s)} />
      ) : (
        <EmployeesView employees={filteredEmployees} searchQuery={searchQuery} setSearchQuery={setSearchQuery} onEdit={(e) => { setEditEmp(e); setShowEmpModal(true); }} onDelete={(id) => setDeleteId(id)} />
      )}

      {showEmpModal && <EmployeeModal employee={editEmp} onClose={() => setShowEmpModal(false)} onSaved={() => { fetchEmployees(); fetchSalary(); }} currentMonth={month} currentYear={year} />}
      {showImportModal && <AttendanceImportModal month={month} year={year} onClose={() => setShowImportModal(false)} onImported={async (importedMonth, importedYear) => {
        // Switch to the imported month so data is visible immediately
        setMonth(importedMonth);
        setYear(importedYear);
        await fetchEmployees();
        // fetchAttendance and fetchSalary will auto-fire via useEffect when month/year change
      }} />}
      {payslipEmp && <PayslipModal data={payslipEmp} month={month} year={year} onClose={() => setPayslipEmp(null)} onSendEmail={(s) => { setPayslipEmp(null); setSendEmailEmp(s); }} />}
      {sendEmailEmp && <SendPayslipEmailModal data={sendEmailEmp} month={month} year={year} onClose={() => setSendEmailEmp(null)} employeeEmail={employees.find(e => e.id === sendEmailEmp.employeeId)?.email || ''} />}
      <SalesPayrollRulesModal open={showRulesModal} onClose={() => setShowRulesModal(false)} onUpdated={() => { void fetchSalary(); }} />
      <ConfirmDeleteModal isOpen={!!deleteId} title="Delete Employee" message="This will permanently delete the employee and all their attendance records." onConfirm={handleDeleteEmployee} onCancel={() => setDeleteId(null)} />
    </div>
  );
}

// ── Payroll Dashboard ─────────────────────────────────────────
function PayrollDashboard({ employees, salaryData, totalPayroll, totalDeductions, totalBaseSalary, avgAttendance, month, year, onAddEmployee, onImport }: {
  employees: Employee[]; salaryData: SalaryData[]; totalPayroll: number; totalDeductions: number; totalBaseSalary: number; avgAttendance: number; month: number; year: number;
  onAddEmployee: () => void; onImport: () => void;
}) {
  const lopEmployees = salaryData.filter(s => s.lopDays > 0);

  // Empty state — no employees added yet
  if (employees.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-6">
        <div className="w-20 h-20 rounded-full bg-orange-50 flex items-center justify-center">
          <IndianRupee size={36} className="text-orange-400" />
        </div>
        <div className="text-center">
          <h3 className="text-lg font-bold text-gray-800 dark:text-white">No Payroll Data Yet</h3>
          <p className="text-sm text-gray-500 mt-1 max-w-sm">Add employees manually or import an Excel/CSV file to get started. Attendance and salary will be calculated automatically.</p>
        </div>
        <div className="flex gap-3 flex-wrap justify-center">
          <Button className="bg-orange-500 hover:bg-orange-600 text-white" onClick={onAddEmployee}>
            <Plus size={16} className="mr-2" /> Add Employee
          </Button>
          <Button variant="outline" onClick={onImport}>
            <FileSpreadsheet size={16} className="mr-2" /> Import Excel/CSV
          </Button>
        </div>
      </div>
    );
  }

  // Setup hint — employees exist but no salaries configured yet
  const noSalarySet = employees.length > 0 && employees.every(e => e.baseSalary === 0);

  return (
    <div className="space-y-6">
      {/* Setup hint banner */}
      {noSalarySet && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
          <AlertTriangle size={16} className="text-amber-500 mt-0.5 shrink-0" />
          <div className="flex-1">
            <p className="text-sm font-semibold text-amber-800">{employees.length} employees found — salary not configured yet</p>
            <p className="text-xs text-amber-600 mt-0.5">Go to the <strong>Employees</strong> tab, edit each employee and set their Base Salary to start calculating payroll.</p>
          </div>
          <Button size="sm" className="bg-orange-500 hover:bg-orange-600 text-white shrink-0" onClick={onAddEmployee}>
            Setup Salaries
          </Button>
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-l-4 border-l-green-500">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wider">Net Payroll</p>
                <p className="text-2xl font-bold text-green-600 mt-1">{formatCurrency(totalPayroll)}</p>
              </div>
              <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center">
                <IndianRupee size={20} className="text-green-600" />
              </div>
            </div>
            <p className="text-xs text-gray-500 mt-2">{MONTHS[month - 1]} {year}</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-red-500">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wider">Total Deductions</p>
                <p className="text-2xl font-bold text-red-500 mt-1">{formatCurrency(totalDeductions)}</p>
              </div>
              <div className="h-10 w-10 rounded-full bg-red-100 flex items-center justify-center">
                <AlertTriangle size={20} className="text-red-500" />
              </div>
            </div>
            <p className="text-xs text-gray-500 mt-2">LOP deductions this month</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-blue-500">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wider">Employees</p>
                <p className="text-2xl font-bold text-blue-600 mt-1">{employees.filter(e => e.isActive).length}</p>
              </div>
              <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center">
                <Users size={20} className="text-blue-600" />
              </div>
            </div>
            <p className="text-xs text-gray-500 mt-2">Active employees</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-orange-500">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wider">Avg Attendance</p>
                <p className="text-2xl font-bold text-orange-600 mt-1">{avgAttendance}%</p>
              </div>
              <div className="h-10 w-10 rounded-full bg-orange-100 flex items-center justify-center">
                <TrendingUp size={20} className="text-orange-600" />
              </div>
            </div>
            <p className="text-xs text-gray-500 mt-2">This month's average</p>
          </CardContent>
        </Card>
      </div>

      {/* Payroll Summary Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Payroll Summary — {MONTHS[month - 1]} {year}</CardTitle>
            <div className="flex gap-2 text-xs">
              <span className="px-2 py-1 rounded bg-green-100 text-green-700 font-medium">Gross: {formatCurrency(totalBaseSalary)}</span>
              <span className="px-2 py-1 rounded bg-red-100 text-red-700 font-medium">-{formatCurrency(totalDeductions)}</span>
              <span className="px-2 py-1 rounded bg-blue-100 text-blue-700 font-medium">Net: {formatCurrency(totalPayroll)}</span>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {salaryData.length === 0 ? (
            <div className="py-12 text-center text-gray-500">
              <Calculator size={36} className="mx-auto opacity-30 mb-3" />
              <p className="text-sm">No payroll data. Add employees and mark attendance to generate payroll.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="pb-3 text-xs font-medium text-gray-500">#</th>
                    <th className="pb-3 text-xs font-medium text-gray-500">Employee</th>
                    <th className="pb-3 text-xs font-medium text-gray-500">Base</th>
                    <th className="pb-3 text-xs font-medium text-gray-500">Sales Rev</th>
                    <th className="pb-3 text-xs font-medium text-gray-500">Target %</th>
                    <th className="pb-3 text-xs font-medium text-gray-500">Incentive</th>
                    <th className="pb-3 text-xs font-medium text-gray-500">Days Worked</th>
                    <th className="pb-3 text-xs font-medium text-gray-500">LOP</th>
                    <th className="pb-3 text-xs font-medium text-gray-500">Deduction</th>
                    <th className="pb-3 text-xs font-medium text-gray-500">Net Pay</th>
                    <th className="pb-3 text-xs font-medium text-gray-500">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {salaryData.map((s, idx) => (
                    <motion.tr key={s.employeeId} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: idx * 0.04 }} className="border-b last:border-0 hover:bg-gray-50 dark:bg-gray-800/50">
                      <td className="py-3 text-gray-500">{idx + 1}</td>
                      <td className="py-3 font-medium">{s.employeeName}</td>
                      <td className="py-3">{formatCurrency(s.baseSalary)}</td>
                      <td className="py-3">{formatCurrency(s.salesPayroll?.verifiedRevenue ?? 0)}</td>
                      <td className="py-3 text-xs font-semibold text-orange-600">{s.salesPayroll?.targetAmount ? `${s.salesPayroll.targetAchievementPct.toFixed(0)}%` : '—'}</td>
                      <td className="py-3 font-medium text-emerald-600">{(s.salesPayroll?.totalSalesIncentive ?? 0) > 0 ? `+${formatCurrency(s.salesPayroll!.totalSalesIncentive)}` : '—'}</td>
                      <td className="py-3"><span className="text-green-600 font-medium">{s.presentDays}</span>/{s.totalDays}</td>
                      <td className="py-3">{s.lopDays > 0 ? <span className="text-red-500 font-medium">{s.lopDays} days</span> : <span className="text-green-600">0</span>}</td>
                      <td className="py-3 text-red-500">{s.lopDeduction > 0 ? `-${formatCurrency(s.lopDeduction)}` : '—'}</td>
                      <td className="py-3 font-bold text-green-600">{formatCurrency(s.netSalary)}</td>
                      <td className="py-3">
                        <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium bg-green-100 text-green-700">
                          <CheckCircle2 size={12} /> Calculated
                        </span>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* LOP Alerts */}
      {lopEmployees.length > 0 && (
        <Card className="border-orange-200 bg-orange-50/50">
          <CardHeader><CardTitle className="text-sm text-orange-800 flex items-center gap-2"><AlertTriangle size={16} /> LOP Alerts ({lopEmployees.length})</CardTitle></CardHeader>
          <CardContent>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {lopEmployees.map(s => (
                <div key={s.employeeId} className="flex items-center justify-between bg-white rounded-lg p-3 border border-orange-200">
                  <div>
                    <p className="text-sm font-medium">{s.employeeName}</p>
                    <p className="text-xs text-gray-500">{s.lopDays} LOP days • -{formatCurrency(s.lopDeduction)}</p>
                  </div>
                  <span className="text-xs font-bold text-red-500">{s.absentDays}A</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Rules */}
      <Card className="bg-gradient-to-r from-orange-50 to-orange-50 border-orange-200">
        <CardContent className="p-4">
          <p className="text-sm font-semibold text-orange-700 mb-2">📋 Payroll Rules</p>
          <div className="grid sm:grid-cols-2 gap-2 text-xs text-gray-700">
            <div className="flex items-start gap-2"><CheckCircle2 size={14} className="text-green-500 mt-0.5 shrink-0" /> Per day salary = Base Salary ÷ Total days in month</div>
            <div className="flex items-start gap-2"><CheckCircle2 size={14} className="text-green-500 mt-0.5 shrink-0" /> Week Off (default Tuesday) = Paid day</div>
            <div className="flex items-start gap-2"><AlertTriangle size={14} className="text-orange-500 mt-0.5 shrink-0" /> Absent before + after Week Off = 2 LOP days</div>
            <div className="flex items-start gap-2"><CheckCircle2 size={14} className="text-green-500 mt-0.5 shrink-0" /> Net Salary = Base - (LOP days × per day salary)</div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ── Attendance Calendar View ──────────────────────────────────
function AttendanceView({ employees, month, year, getStatus: _getStatus, isWeekOff: _isWeekOff, onToggle }: {
  employees: Employee[]; month: number; year: number;
  getStatus: (empId: string, day: number) => string;
  isWeekOff: (emp: Employee, day: number) => boolean;
  onToggle: (empId: string, day: number) => void;
}) {
  const { toast } = useToast();
  const [selectedDate, setSelectedDate] = useState(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  });
  const [dailyAttendance, setDailyAttendance] = useState<AttendanceEntry[]>([]);
  const [loadingDaily, setLoadingDaily] = useState(false);
  const [showMarkModal, setShowMarkModal] = useState(false);
  const [editRecord, setEditRecord] = useState<AttendanceEntry | null>(null);

  const fetchDailyAttendance = useCallback(async () => {
    setLoadingDaily(true);
    try {
      // Use HR Attendance API — same table as Attendance tab
      const res = await hrApi<{ success: boolean; attendance: AttendanceEntry[] }>(`/attendance?date=${selectedDate}`);
      setDailyAttendance(res.attendance ?? []);
    } catch { }
    finally { setLoadingDaily(false); }
  }, [selectedDate]);

  useEffect(() => { fetchDailyAttendance(); }, [fetchDailyAttendance]);

  const handleDelete = async (id: string) => {
    try {
      await hrApi(`/attendance/${id}`, { method: 'DELETE' });
      setDailyAttendance(prev => prev.filter(a => a.id !== id));
      toast({ title: 'Deleted', description: 'Attendance record removed' });
    } catch (err: any) {
      toast({ title: 'Error', description: err?.message ?? 'Failed to delete', variant: 'destructive' });
    }
  };

  // Summary counts — matching HR Attendance tab logic exactly
  const presentCount = dailyAttendance.filter(a => a.status === 'PRESENT' || a.status === 'WORK_FROM_HOME').length;
  const lateCount = dailyAttendance.filter(a => a.status === 'LATE').length;
  const halfDayCount = dailyAttendance.filter(a => a.status === 'HALF_DAY').length;
  const absentLeaveCount = dailyAttendance.filter(a => a.status === 'ABSENT' || a.status === 'LEAVE').length +
    (employees.filter(e => e.isActive).length - dailyAttendance.length < 0 ? 0 : employees.filter(e => e.isActive).length - dailyAttendance.length);

  const [statusFilter, setStatusFilter] = useState<string | null>(null);

  const formatDateDisplay = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  if (employees.length === 0) return (
    <Card><CardContent className="py-16 text-center text-gray-500">
      <Users size={40} className="mx-auto opacity-30 mb-3" />
      <p>No employees found. Add employees from the Employees tab.</p>
    </CardContent></Card>
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold">Attendance</h2>
          <p className="text-sm text-gray-500">Record and review daily employee attendance directly from the live database.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={fetchDailyAttendance}>
            <RefreshCw size={14} className="mr-2" /> Refresh
          </Button>
          <Button size="sm" className="bg-orange-500 hover:bg-orange-500-600" onClick={() => { setEditRecord(null); setShowMarkModal(true); }}>
            <Plus size={14} className="mr-2" /> Mark Attendance
          </Button>
        </div>
      </div>

      {/* Date Picker + Summary Cards */}
      <div className="flex flex-wrap items-center gap-4 p-4 border rounded-lg bg-gray-50 dark:bg-gray-800/30">
        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-gray-500 uppercase">Attendance Date</label>
          <Input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className="w-[160px] h-9" />
        </div>
        <div className="flex gap-3 ml-auto flex-wrap">
          {([
            ['Present', presentCount, 'PRESENT', 'border-l-green-500', 'text-green-600', 'bg-green-50 ring-green-400'],
            ['Late', lateCount, 'LATE', 'border-l-orange-500', 'text-orange-600', 'bg-orange-50 ring-orange-400'],
            ['Half day', halfDayCount, 'HALF_DAY', 'border-l-yellow-500', 'text-yellow-600', 'bg-yellow-50 ring-yellow-400'],
            ['Absent / Leave', absentLeaveCount < 0 ? 0 : absentLeaveCount, 'ABSENT_LEAVE', 'border-l-red-500', 'text-red-600', 'bg-red-50 ring-red-400'],
          ] as [string, number, string, string, string, string][]).map(([label, count, filter, border, textCls, activeCls]) => (
            <button
              key={filter}
              type="button"
              onClick={() => setStatusFilter(statusFilter === filter ? null : filter)}
              className={`text-center px-4 py-1 border-l-2 rounded transition-all ${border} ${statusFilter === filter ? `${activeCls} ring-2 ring-offset-1` : 'hover:bg-gray-100 dark:hover:bg-gray-700'}`}
            >
              <p className={`text-xs ${statusFilter === filter ? textCls : 'text-gray-500'}`}>{label}</p>
              <p className={`text-xl font-bold ${statusFilter === filter ? textCls : 'text-gray-900 dark:text-gray-100'}`}>{count}</p>
              {statusFilter === filter && <p className={`text-[10px] font-semibold ${textCls}`}>Showing ▼</p>}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {loadingDaily ? (
            <div className="flex items-center justify-center py-12">
              <AdyapanLoader message="Loading attendance" size="sm" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              {statusFilter && (
                <div className="flex items-center gap-2 px-4 py-2 border-b bg-orange-50 dark:bg-orange-900/10">
                  <p className="text-sm text-gray-500">
                    Showing: <span className="font-semibold text-orange-600">{
                      statusFilter === 'PRESENT' ? 'Present' :
                      statusFilter === 'LATE' ? 'Late' :
                      statusFilter === 'HALF_DAY' ? 'Half Day' :
                      'Absent / Leave'
                    }</span>
                  </p>
                  <button type="button" onClick={() => setStatusFilter(null)} className="text-xs text-gray-400 hover:text-red-500 underline ml-1">Clear</button>
                </div>
              )}
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-gray-50 dark:bg-gray-800/50">
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Employee</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Check In</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Check Out</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Hours</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Notes</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {(() => {
                    // Merge: show ALL active employees — if attendance exists show it, otherwise show unmarked row
                    const activeEmployees = employees.filter(e => e.isActive);
                    const attendanceMap = new Map(dailyAttendance.map(a => [a.userId, a]));
                    let rows = activeEmployees.map(emp => {
                      const record = attendanceMap.get(emp.id);
                      return { emp, record };
                    });

                    // Apply status filter
                    if (statusFilter) {
                      rows = rows.filter(({ record }) => {
                        if (!record) return statusFilter === 'ABSENT_LEAVE'; // not-marked = absent
                        if (statusFilter === 'PRESENT') return record.status === 'PRESENT' || record.status === 'WORK_FROM_HOME';
                        if (statusFilter === 'ABSENT_LEAVE') return record.status === 'ABSENT' || record.status === 'LEAVE';
                        return record.status === statusFilter;
                      });
                    }

                    if (rows.length === 0) return (
                      <tr><td colSpan={8} className="px-4 py-10 text-center text-gray-400 text-sm">
                        No employees match the selected filter.{' '}
                        <button type="button" className="text-orange-500 underline" onClick={() => setStatusFilter(null)}>Clear filter</button>
                      </td></tr>
                    );

                    return rows.map(({ emp, record }) => (
                      <tr key={emp.id} className="border-b last:border-0 hover:bg-gray-50 dark:bg-gray-800/30">
                        <td className="px-4 py-3">
                          <p className="font-medium">{emp.name}</p>
                          <p className="text-xs text-gray-500">{emp.employeeNo ?? ''}</p>
                        </td>
                        <td className="px-4 py-3 text-sm">{formatDateDisplay(selectedDate)}</td>
                        <td className="px-4 py-3 text-sm">{record?.checkIn || '—'}</td>
                        <td className="px-4 py-3 text-sm">{record?.checkOut || '—'}</td>
                        <td className="px-4 py-3 text-sm">{record?.workMinutes != null ? `${Math.floor(record.workMinutes / 60)}h ${record.workMinutes % 60}m` : '—'}</td>
                        <td className="px-4 py-3">
                          {record ? (
                            <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${record.status === 'PRESENT' ? 'bg-green-100 text-green-700' :
                              record.status === 'LATE' ? 'bg-orange-100 text-orange-700' :
                                record.status === 'HALF_DAY' ? 'bg-yellow-100 text-yellow-700' :
                                  record.status === 'ABSENT' ? 'bg-red-100 text-red-700' :
                                    record.status === 'HOLIDAY' ? 'bg-blue-100 text-blue-700' :
                                      'bg-gray-100 text-gray-700'
                              }`}>
                              {record.status}
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold bg-gray-100 text-gray-500">
                              NOT MARKED
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-500">
                          {record?.notes ? (
                            <span className="inline-flex items-center gap-1"><FileText size={12} /> {record.notes}</span>
                          ) : '—'}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-center gap-1">
                            <Button variant="ghost" size="icon" className="h-7 w-7" title={record ? 'Edit' : 'Mark'}
                              onClick={() => {
                                if (record) { setEditRecord(record); }
                                else { setEditRecord({ id: '', userId: emp.id, date: selectedDate, status: 'PRESENT', employeeName: emp.name, employeeCode: emp.employeeNo } as AttendanceEntry); }
                                setShowMarkModal(true);
                              }}>
                              <Pencil size={14} />
                            </Button>
                            {record && (
                              <Button variant="ghost" size="icon" className="h-7 w-7 text-red-500 hover:text-red-500" title="Delete"
                                onClick={() => handleDelete(record.id)}>
                                <Trash2 size={14} />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ));
                  })()}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Mark Attendance Modal */}
      {showMarkModal && (
        <MarkAttendanceModal
          employees={employees}
          date={selectedDate}
          editRecord={editRecord}
          onClose={() => { setShowMarkModal(false); setEditRecord(null); }}
          onSaved={() => { fetchDailyAttendance(); onToggle('', 0); /* trigger parent refresh */ }}
        />
      )}
    </div>
  );
}

// ── Mark Attendance Modal ─────────────────────────────────────
function MarkAttendanceModal({ employees, date, editRecord, onClose, onSaved }: {
  employees: Employee[]; date: string; editRecord: AttendanceEntry | null;
  onClose: () => void; onSaved: () => void;
}) {
  const { toast } = useToast();
  const [form, setForm] = useState({
    userId: editRecord?.userId ?? '',
    date: editRecord?.date?.slice(0, 10) ?? date,
    status: editRecord?.status ?? 'PRESENT',
    checkIn: editRecord?.checkIn ?? '',
    checkOut: editRecord?.checkOut ?? '',
    notes: editRecord?.notes ?? '',
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.userId) { toast({ title: 'Error', description: 'Select an employee', variant: 'destructive' }); return; }
    try {
      setSubmitting(true);
      // Use HR Attendance API — same as Attendance tab
      await hrApi('/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: form.userId,
          date: form.date,
          status: form.status,
          checkIn: form.checkIn || undefined,
          checkOut: form.checkOut || undefined,
          notes: form.notes || undefined,
        }),
      });
      toast({ title: editRecord ? 'Updated' : 'Marked', description: 'Attendance saved successfully' });
      onSaved();
      onClose();
    } catch (err: any) {
      toast({ title: 'Error', description: err?.message ?? 'Failed to save', variant: 'destructive' });
    } finally { setSubmitting(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-lg bg-white dark:bg-gray-900 shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="text-lg font-semibold">{editRecord ? 'Edit Attendance' : 'Mark Attendance'}</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-900 dark:text-white"><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit} className="px-6 py-4 space-y-4">
          <div className="space-y-1">
            <Label className="text-xs">Employee *</Label>
            <select value={form.userId} onChange={(e) => setForm(f => ({ ...f, userId: e.target.value }))}
              className="flex h-9 w-full rounded-md border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-1 text-sm"
              disabled={!!editRecord}>
              <option value="">Select employee</option>
              {employees.filter(emp => emp.isActive).map(emp => (
                <option key={emp.id} value={emp.id}>{emp.name} {emp.employeeNo ? `(${emp.employeeNo})` : ''}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Date</Label>
              <Input type="date" value={form.date} onChange={(e) => setForm(f => ({ ...f, date: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Status *</Label>
              <select value={form.status} onChange={(e) => setForm(f => ({ ...f, status: e.target.value }))}
                className="flex h-9 w-full rounded-md border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-1 text-sm">
                <option value="PRESENT">Present</option>
                <option value="ABSENT">Absent</option>
                <option value="HALF_DAY">Half Day</option>
                <option value="LATE">Late</option>
                <option value="WORK_FROM_HOME">Work From Home</option>
                <option value="LEAVE">Leave</option>
                <option value="HOLIDAY">Holiday</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Check In</Label>
              <Input type="time" value={form.checkIn} onChange={(e) => setForm(f => ({ ...f, checkIn: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Check Out</Label>
              <Input type="time" value={form.checkOut} onChange={(e) => setForm(f => ({ ...f, checkOut: e.target.value }))} />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Notes</Label>
            <Input value={form.notes} onChange={(e) => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="e.g. Login, Early leave..." />
          </div>
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1">Cancel</Button>
            <Button type="submit" className="flex-1 bg-orange-500 hover:bg-orange-500-600" disabled={submitting}>
              {submitting ? <><Loader2 size={14} className="mr-2 animate-spin" />Saving…</> : editRecord ? 'Update' : 'Mark'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Monthly Attendance View ───────────────────────────────────
function MonthlyAttendanceView({ employees, year }: { employees: Employee[]; year: number }) {
  const [monthlyData, setMonthlyData] = useState<Record<string, AttendanceEntry[]>>({});
  const [loading, setLoading] = useState(true);
  const [selectedYear, setSelectedYear] = useState(year);

  // Sync selectedYear when parent year prop changes
  useEffect(() => { setSelectedYear(year); }, [year]);

  const activeEmployees = employees.filter(e => e.isActive);

  useEffect(() => {
    const fetchAllMonths = async () => {
      setLoading(true);
      const allData: Record<string, AttendanceEntry[]> = {};
      try {
        // Fetch attendance for all 12 months of the selected year via HR Attendance API
        const promises = Array.from({ length: 12 }, (_, i) => {
          const m = i + 1;
          const daysInMon = new Date(selectedYear, m, 0).getDate();
          const from = `${selectedYear}-${String(m).padStart(2, '0')}-01`;
          const to = `${selectedYear}-${String(m).padStart(2, '0')}-${String(daysInMon).padStart(2, '0')}`;
          return hrApi<{ success: boolean; attendance: AttendanceEntry[] }>(`/attendance?from=${from}&to=${to}`);
        });
        const results = await Promise.all(promises);
        results.forEach((res, i) => {
          allData[String(i + 1)] = res.attendance ?? [];
        });
      } catch { }
      setMonthlyData(allData);
      setLoading(false);
    };
    fetchAllMonths();
  }, [selectedYear]);

  const getMonthSummary = (emp: Employee, monthNum: number) => {
    const records = monthlyData[String(monthNum)] ?? [];
    const empRecords = records.filter(r => r.userId === emp.id);
    if (empRecords.length === 0) return { present: 0, absent: 0, halfDay: 0, late: 0, holiday: 0, weekOffs: 0, cl: 0, totalPresent: 0, total: 0 };

    const daysInMonth = new Date(selectedYear, monthNum, 0).getDate();
    const isIntern = emp.employeeType?.toLowerCase() === 'intern';
    const isFemale = emp.gender?.toLowerCase() === 'female';

    // Build attendance map: day number → status
    // Use UTC to avoid timezone shifts
    const attendanceMap: Record<number, string> = {};
    for (const r of empRecords) {
      const dateStr = r.date.slice(0, 10); // "YYYY-MM-DD"
      const day = parseInt(dateStr.split('-')[2]);
      attendanceMap[day] = r.status;
    }

    let present = 0, absent = 0, halfDay = 0, late = 0, holiday = 0, weekOffs = 0, cl = 0;
    let clUsed = 0;

    for (let d = 1; d <= daysInMonth; d++) {
      const status = attendanceMap[d];

      if (!status) {
        // No record — skip entirely, do NOT auto-inject weekoffs
        continue;
      }

      if (status === 'PRESENT') {
        present++;
      } else if (status === 'LATE') {
        present++; late++;
      } else if (status === 'HALF_DAY') {
        if (isIntern) {
          absent++;
        } else {
          halfDay++;
          present += 0.5;
          absent += 0.5;
        }
      } else if (status === 'ABSENT') {
        absent++;
      } else if (status === 'HOLIDAY') {
        present++; holiday++;
      } else if (status === 'WEEK_OFF') {
        // Only count explicit WEEK_OFF records with sandwich rule
        const prevAbsent = attendanceMap[d - 1] === 'ABSENT';
        const nextAbsent = attendanceMap[d + 1] === 'ABSENT';
        if (prevAbsent && nextAbsent) {
          absent += 2;
        } else {
          present++; weekOffs++;
        }
      } else if (status === 'CASUAL_LEAVE') {
        cl++;
        if (isFemale && !isIntern && clUsed < 1) {
          present++; clUsed++;
        } else {
          absent++;
        }
      }
    }

    return { present, absent, halfDay, late, holiday, weekOffs, cl, totalPresent: present, total: empRecords.length };
  };

  const getTotalSummary = (emp: Employee) => {
    let present = 0, absent = 0, halfDay = 0, late = 0, holiday = 0, weekOffs = 0, cl = 0;
    for (let m = 1; m <= 12; m++) {
      const s = getMonthSummary(emp, m);
      if (s.total > 0) {
        present += s.present; absent += s.absent; halfDay += s.halfDay;
        late += s.late; holiday += s.holiday; weekOffs += s.weekOffs; cl += s.cl;
      }
    }
    return { present, absent, halfDay, late, holiday, weekOffs, cl, totalPresent: present };
  };

  const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  if (loading) return (
    <div className="flex items-center justify-center py-16">
      <AdyapanLoader message="Loading monthly attendance data" />
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold">Monthly Attendance Report</h2>
          <p className="text-sm text-gray-500">Complete attendance summary for all employees — month by month.</p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-gray-500">Year:</label>
          <select value={selectedYear} onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="flex h-9 rounded-md border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-1 text-sm">
            {[year - 1, year, year + 1].map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b bg-gray-50 dark:bg-gray-800/50">
                  <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase sticky left-0 bg-gray-50 dark:bg-gray-800/50 z-10 min-w-[150px]">Employee</th>
                  {SHORT_MONTHS.map((m, i) => (
                    <th key={i} className="px-2 py-3 text-center text-xs font-medium text-gray-500 uppercase min-w-[80px]">{m}</th>
                  ))}
                  <th className="px-3 py-3 text-center text-xs font-medium text-gray-500 uppercase min-w-[60px] bg-green-50">Total P</th>
                  <th className="px-3 py-3 text-center text-xs font-medium text-gray-500 uppercase min-w-[60px] bg-red-50">Total A</th>
                  <th className="px-3 py-3 text-center text-xs font-medium text-gray-500 uppercase min-w-[60px] bg-yellow-50">Total HD</th>
                  <th className="px-3 py-3 text-center text-xs font-medium text-gray-500 uppercase min-w-[60px] bg-blue-50">WO</th>
                  <th className="px-3 py-3 text-center text-xs font-medium text-gray-500 uppercase min-w-[60px] bg-purple-50">HL</th>
                </tr>
              </thead>
              <tbody>
                {activeEmployees.map((emp) => {
                  const totals = getTotalSummary(emp);
                  return (
                    <tr key={emp.id} className="border-b last:border-0 hover:bg-gray-50 dark:bg-gray-800/30">
                      <td className="px-3 py-2 sticky left-0 bg-white dark:bg-gray-900 z-10">
                        <p className="font-medium text-sm">{emp.name}</p>
                        <p className="text-[10px] text-gray-500">{emp.employeeNo ?? ''}</p>
                      </td>
                      {SHORT_MONTHS.map((_, i) => {
                        const s = getMonthSummary(emp, i + 1);
                        return (
                          <td key={i} className="px-2 py-2 text-center">
                            {s.total > 0 ? (
                              <div className="space-y-0.5">
                                <div className="flex items-center justify-center gap-0.5">
                                  <span className="text-green-600 font-semibold">{s.totalPresent % 1 === 0 ? s.totalPresent : s.totalPresent.toFixed(1)}P</span>
                                </div>
                                <div className="flex items-center justify-center gap-1">
                                  {s.absent > 0 && <span className="text-red-500 font-medium">{s.absent}A</span>}
                                  {s.halfDay > 0 && <span className="text-yellow-600 font-medium">{s.halfDay}H</span>}
                                </div>
                                <div className="flex items-center justify-center gap-1">
                                  {s.weekOffs > 0 && <span className="text-blue-500 text-[9px]">{s.weekOffs}WO</span>}
                                  {s.holiday > 0 && <span className="text-purple-500 text-[9px]">{s.holiday}HL</span>}
                                </div>
                                {s.late > 0 && <div className="text-orange-500 text-[9px]">{s.late}L</div>}
                              </div>
                            ) : (
                              <span className="text-gray-500">—</span>
                            )}
                          </td>
                        );
                      })}
                      <td className="px-3 py-2 text-center font-bold text-green-600 bg-green-50/50">
                        {totals.totalPresent % 1 === 0 ? totals.totalPresent : totals.totalPresent.toFixed(1)}
                      </td>
                      <td className="px-3 py-2 text-center font-bold text-red-500 bg-red-50/50">{totals.absent}</td>
                      <td className="px-3 py-2 text-center font-bold text-yellow-600 bg-yellow-50/50">{totals.halfDay}</td>
                      <td className="px-3 py-2 text-center font-bold text-blue-500 bg-blue-50/50">{totals.weekOffs}</td>
                      <td className="px-3 py-2 text-center font-bold text-purple-500 bg-purple-50/50">{totals.holiday}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Legend */}
      <div className="flex flex-wrap gap-4 text-xs text-gray-500 px-1">
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-green-500"></span> P = Present (incl. WO & Holiday)</span>
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-red-500"></span> A = Absent / LOP</span>
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-yellow-500"></span> H = Half Day</span>
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-orange-500"></span> L = Late</span>
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span> WO = Week Off</span>
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-purple-500"></span> HL = Holiday</span>
      </div>
    </div>
  );
}

// ── Attendance Import Modal ───────────────────────────────────
function AttendanceImportModal({ month, year, onClose, onImported }: {
  month: number; year: number; onClose: () => void; onImported: (importedMonth: number, importedYear: number) => void;
}) {
  const { toast } = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleDownloadTemplate = async () => {
    setDownloadingTemplate(true);
    try {
      const res = await salaryApi.downloadTemplate();
      const url = URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'Attendance_Template.xlsx';
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      toast({ title: 'Error', description: 'Failed to download template', variant: 'destructive' });
    } finally { setDownloadingTemplate(false); }
  };

  const handleImport = async () => {
    if (!file) { toast({ title: 'Error', description: 'Please select a file', variant: 'destructive' }); return; }
    setImporting(true);
    try {
      const res = await salaryApi.importAttendance(file, String(month), String(year));
      if (res.data?.success) {
        setResult(res.data.data);
        toast({ title: 'Import Complete', description: res.data.message });
        onImported(res.data.data?.month ?? month, res.data.data?.year ?? year);
      }
    } catch (err: any) {
      toast({ title: 'Import Failed', description: err?.response?.data?.message ?? 'Something went wrong', variant: 'destructive' });
    } finally { setImporting(false); }
  };

  const MONTHS_LIST = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-2xl rounded-lg bg-white dark:bg-gray-900 shadow-xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b shrink-0">
          <div className="flex items-center gap-2">
            <FileSpreadsheet size={20} className="text-orange-500" />
            <h2 className="text-lg font-semibold">Import Attendance</h2>
            <span className="text-sm text-gray-500">— {MONTHS_LIST[month - 1]} {year}</span>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-900 dark:text-white"><X size={20} /></button>
        </div>

        <div className="overflow-y-auto flex-1 px-6 py-4 space-y-4">
          {!result ? (
            <>
              {/* Instructions */}
              <div className="rounded-lg bg-blue-50 border border-blue-200 p-4 space-y-2 text-sm text-blue-800">
                <p className="font-semibold flex items-center gap-2"><FileSpreadsheet size={15} /> Excel/CSV Format Required</p>
                <p>Columns: <code className="bg-blue-100 px-1 rounded text-xs">Employee ID | Employee Name | Gender | Employee Type | Department | Designation | Joining Date | Base Salary | 1 | 2 | ... | 31</code></p>
                <p>Accepted values: <strong>P</strong>=Present, <strong>A</strong>=Absent, <strong>L</strong>=Late, <strong>HD</strong>=Half Day, <strong>WO</strong>=Week Off, <strong>H</strong>=Holiday, <strong>CL</strong>=Casual Leave</p>
              </div>

              {/* Policy Info */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg border p-3 space-y-1">
                  <p className="font-semibold text-sm">👨 Male Employee</p>
                  <p className="text-gray-500">Half Day: ✅ Allowed</p>
                  <p className="text-gray-500">Casual Leave: ❌ → LOP</p>
                  <p className="text-gray-500">PF & Prof Tax: ✅ Applicable</p>
                </div>
                <div className="rounded-lg border p-3 space-y-1">
                  <p className="font-semibold text-sm">👩 Female Employee</p>
                  <p className="text-gray-500">Half Day: ✅ Allowed</p>
                  <p className="text-gray-500">1st CL: ✅ Paid, 2nd+ CL → LOP</p>
                  <p className="text-gray-500">PF & Prof Tax: ✅ Applicable</p>
                </div>
                <div className="rounded-lg border p-3 space-y-1">
                  <p className="font-semibold text-sm">🧑‍💻 Male Intern</p>
                  <p className="text-gray-500">Half Day: ❌ → ABSENT</p>
                  <p className="text-gray-500">Casual Leave: ❌ → ABSENT</p>
                  <p className="text-gray-500">PF & Prof Tax: ❌ Not applicable</p>
                </div>
                <div className="rounded-lg border p-3 space-y-1">
                  <p className="font-semibold text-sm">👩‍💻 Female Intern</p>
                  <p className="text-gray-500">Half Day: ❌ → ABSENT</p>
                  <p className="text-gray-500">Casual Leave: ❌ → ABSENT</p>
                  <p className="text-gray-500">PF & Prof Tax: ❌ Not applicable</p>
                </div>
              </div>

              {/* Download Template */}
              <div className="flex items-center gap-3">
                <Button variant="outline" size="sm" onClick={handleDownloadTemplate} disabled={downloadingTemplate}>
                  {downloadingTemplate ? <Loader2 size={14} className="mr-2 animate-spin" /> : <Download size={14} className="mr-2" />}
                  Download Template
                </Button>
                <span className="text-xs text-gray-500">Download the exact Excel template to fill attendance</span>
              </div>

              {/* File Upload */}
              <div
                className="border-2 border-dashed border-muted-foreground/30 rounded-lg p-8 text-center cursor-pointer hover:border-adyapan/50 hover:bg-orange-50/50 transition"
                onClick={() => fileRef.current?.click()}
              >
                <input
                  ref={fileRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
                <FileSpreadsheet size={36} className="mx-auto mb-3 text-gray-500 opacity-50" />
                {file ? (
                  <div>
                    <p className="font-semibold text-sm text-orange-500">{file.name}</p>
                    <p className="text-xs text-gray-500 mt-1">{(file.size / 1024).toFixed(1)} KB — Click to change</p>
                  </div>
                ) : (
                  <div>
                    <p className="text-sm font-medium">Click to select or drag & drop</p>
                    <p className="text-xs text-gray-500 mt-1">Supports .xlsx, .xls, .csv — Max 10MB</p>
                  </div>
                )}
              </div>

              <div className="flex gap-3">
                <Button variant="outline" onClick={onClose} className="flex-1">Cancel</Button>
                <Button onClick={handleImport} disabled={!file || importing} className="flex-1 bg-orange-500 hover:bg-orange-500-600">
                  {importing ? <><Loader2 size={14} className="mr-2 animate-spin" /> Importing…</> : <><Upload size={14} className="mr-2" /> Import Attendance</>}
                </Button>
              </div>
            </>
          ) : (
            /* Import Result */
            <>
              <div className="rounded-lg bg-green-50 border border-green-200 p-4">
                <p className="font-semibold text-green-800 flex items-center gap-2"><CheckCircle2 size={16} /> Import Successful</p>
                <p className="text-sm text-green-700 mt-1">Batch: <code className="text-xs bg-green-100 px-1 rounded">{result.importBatch}</code></p>
              </div>

              {/* Stats Grid */}
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: 'Total Rows', val: result.totalRows, color: 'text-gray-700' },
                  { label: 'Imported', val: result.importedRows, color: 'text-green-600' },
                  { label: 'Updated', val: result.updatedRecords, color: 'text-blue-600' },
                  { label: 'Skipped', val: result.skippedRows, color: 'text-yellow-600' },
                  { label: 'Failed', val: result.failedRows, color: 'text-red-600' },
                  { label: 'Total Records', val: result.totalAttendanceRecords, color: 'text-orange-500' },
                ].map(s => (
                  <div key={s.label} className="border rounded-lg p-3 text-center">
                    <p className={`text-2xl font-bold ${s.color}`}>{s.val ?? 0}</p>
                    <p className="text-xs text-gray-500 mt-1">{s.label}</p>
                  </div>
                ))}
              </div>

              {/* Validation Errors */}
              {result.errors?.length > 0 && (
                <div className="space-y-2 mt-4">
                  <p className="text-sm font-semibold flex items-center gap-2 text-red-600">
                    <AlertCircle size={14} /> Import Errors ({result.errors.length})
                  </p>
                  <div className="max-h-40 overflow-y-auto rounded-lg border border-red-200 bg-red-50 p-3 space-y-1">
                    {result.errors.map((e: any, i: number) => (
                      <p key={i} className="text-xs text-red-700">
                        <span className="font-semibold">Row {e.row}</span>
                        {e.col && ` [Col ${e.col}]`}
                        {e.employeeId && ` (${e.employeeId})`} — {e.reason}
                      </p>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-4">
                <Button className="w-full bg-orange-500 hover:bg-orange-600 text-white" onClick={onClose}>Done</Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// Helper: generate PDF base64 from payslip HTML (used for email attachment)
async function generatePayslipPdfBase64(html: string): Promise<{ pdfBase64: string }> {
  const container = document.createElement('div');
  container.innerHTML = html;
  container.style.cssText = 'position:absolute;left:-9999px;top:0;width:700px';
  document.body.appendChild(container);
  await new Promise(r => setTimeout(r, 150));
  const el = container.querySelector('.payslip-container') as HTMLElement || container;
  const canvas = await html2canvas(el, { scale: 2, backgroundColor: '#ffffff', width: 700 });
  const imgData = canvas.toDataURL('image/png');
  const pdf = new jsPDF('p', 'mm', 'a4');
  const pdfWidth = pdf.internal.pageSize.getWidth() - 20;
  const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
  pdf.addImage(imgData, 'PNG', 10, 10, pdfWidth, pdfHeight);
  document.body.removeChild(container);
  return { pdfBase64: pdf.output('datauristring').split(',')[1] };
}
function PayslipsView({ data, month, year, onViewPayslip, onSendEmail }: { data: SalaryData[]; month: number; year: number; onViewPayslip: (s: SalaryData) => void; onSendEmail: (s: SalaryData) => void }) {
  const handleDownloadDirect = async (s: SalaryData) => {
    onViewPayslip(s);
    // Small delay to let modal render, then auto-trigger download
    setTimeout(async () => {
      const el = document.getElementById('payslip-print');
      if (!el) return;
      const canvas = await html2canvas(el, { scale: 2, backgroundColor: '#ffffff' });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
      pdf.addImage(imgData, 'PNG', 0, 10, pdfWidth, pdfHeight);
      pdf.save(`Payslip-${s.employeeName}-${MONTHS[month - 1]}-${year}.pdf`);
    }, 500);
  };
  const handlePrintDirect = (s: SalaryData) => {
    // Trigger view which auto-opens print
    onViewPayslip(s);
  };

  if (data.length === 0) return (
    <Card><CardContent className="py-16 text-center text-gray-500">
      <FileText size={40} className="mx-auto opacity-30 mb-3" />
      <p>No payslips available. Mark attendance to generate payslips.</p>
    </CardContent></Card>
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">Payslips — {MONTHS[month - 1]} {year}</CardTitle>
          <span className="text-xs text-gray-500">{data.length} employee(s)</span>
        </div>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto -mx-4 sm:mx-0" style={{ scrollbarWidth: 'thin' }}>
          <div className="min-w-[800px] sm:min-w-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left">
                  <th className="pb-3 text-xs font-medium text-gray-500">#</th>
                  <th className="pb-3 text-xs font-medium text-gray-500">Employee</th>
                  <th className="pb-3 text-xs font-medium text-gray-500">Base Salary</th>
                  <th className="pb-3 text-xs font-medium text-gray-500">Verified Sales</th>
                  <th className="pb-3 text-xs font-medium text-gray-500 text-center">Target %</th>
                  <th className="pb-3 text-xs font-medium text-gray-500">Incentive</th>
                  <th className="pb-3 text-xs font-medium text-gray-500 text-center">Total Days</th>
                  <th className="pb-3 text-xs font-medium text-gray-500 text-center">Working</th>
                  <th className="pb-3 text-xs font-medium text-gray-500 text-center">Present</th>
                  <th className="pb-3 text-xs font-medium text-gray-500 text-center">Half Day</th>
                  <th className="pb-3 text-xs font-medium text-gray-500 text-center">Late</th>
                  <th className="pb-3 text-xs font-medium text-gray-500 text-center">Leave/Absent</th>
                  <th className="pb-3 text-xs font-medium text-gray-500 text-center">LOP</th>
                  <th className="pb-3 text-xs font-medium text-gray-500">Deduction</th>
                  <th className="pb-3 text-xs font-medium text-gray-500">Net Salary</th>
                  <th className="pb-3 text-xs font-medium text-gray-500 text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.map((s, idx) => (
                  <motion.tr key={s.employeeId} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: idx * 0.04 }} className="border-b last:border-0 hover:bg-gray-50 dark:bg-gray-800/50">
                    <td className="py-3 text-gray-500">{idx + 1}</td>
                    <td className="py-3">
                      <p className="font-medium">{s.employeeName}</p>
                      {s.employeeNo && <p className="text-[10px] text-gray-500">{s.employeeNo}</p>}
                    </td>
                    <td className="py-3 font-medium">{formatCurrency(s.baseSalary)}</td>
                    <td className="py-3">{formatCurrency(s.salesPayroll?.verifiedRevenue ?? 0)}</td>
                    <td className="py-3 text-center text-xs font-semibold text-orange-600">
                      {s.salesPayroll?.targetAmount ? `${s.salesPayroll.targetAchievementPct.toFixed(0)}%` : '—'}
                    </td>
                    <td className="py-3 font-medium text-emerald-600">
                      {(s.salesPayroll?.totalSalesIncentive ?? 0) > 0 ? `+${formatCurrency(s.salesPayroll!.totalSalesIncentive)}` : '—'}
                    </td>
                    <td className="py-3 text-center text-gray-500">{s.totalDays}</td>
                    <td className="py-3 text-center font-medium">{s.effectiveDays}</td>
                    <td className="py-3 text-center">
                      <span className="text-green-600 font-semibold">{s.presentDays}</span>
                    </td>
                    <td className="py-3 text-center">
                      {(s.halfDays || 0) > 0 ? <span className="text-yellow-600 font-semibold">{s.halfDays}</span> : <span className="text-gray-500">0</span>}
                    </td>
                    <td className="py-3 text-center">
                      {(s.lateDays || 0) > 0 ? <span className="text-orange-600 font-semibold">{s.lateDays}</span> : <span className="text-gray-500">0</span>}
                    </td>
                    <td className="py-3 text-center">
                      {s.absentDays > 0 ? <span className="text-red-500 font-semibold">{s.absentDays}</span> : <span className="text-green-600">0</span>}
                    </td>
                    <td className="py-3 text-center">
                      {s.lopDays > 0 ? <span className="bg-red-100 text-red-700 px-2 py-0.5 rounded-full text-xs font-bold">{s.lopDays}</span> : <span className="text-green-600">0</span>}
                    </td>
                    <td className="py-3 text-red-500 font-medium">{s.lopDeduction > 0 ? `-${formatCurrency(s.lopDeduction)}` : '—'}</td>
                    <td className="py-3 font-bold text-green-600">{formatCurrency(s.netSalary)}</td>
                    <td className="py-3">
                      <div className="flex items-center justify-center gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8" title="View Payslip" onClick={() => onViewPayslip(s)}>
                          <Eye size={16} />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8" title="Download PDF" onClick={() => handleDownloadDirect(s)}>
                          <Download size={16} />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8" title="Print Payslip" onClick={() => handlePrintDirect(s)}>
                          <Printer size={16} />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-blue-600 hover:text-blue-700" title="Send via Email" onClick={() => onSendEmail(s)}>
                          <Mail size={16} />
                        </Button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function buildSalaryEarningsRows(e: EarningsBreakdown) {
  const rows = [
    { label: 'BASIC SALARY', master: e.basic.master, amount: e.basic.amount },
    { label: 'PERFORMANCE PAY', master: e.performPay.master, amount: e.performPay.amount },
    { label: 'HOUSE RENT ALLOW.', master: e.hra.master, amount: e.hra.amount },
    { label: 'CONVEYANCE ALLOW.', master: e.conveyance.master, amount: e.conveyance.amount },
    { label: 'SPECIAL ALLOWANCE', master: e.specialAllow.master, amount: e.specialAllow.amount },
  ];
  if ((e.salesCommission?.amount ?? 0) > 0) {
    rows.push({ label: 'SALES COMMISSION', master: e.salesCommission!.master, amount: e.salesCommission!.amount });
  }
  if ((e.milestoneBonus?.amount ?? 0) > 0) {
    rows.push({ label: 'MILESTONE BONUS', master: e.milestoneBonus!.master, amount: e.milestoneBonus!.amount });
  }
  return rows;
}

function PayslipModal({ data, month, year, onClose, onSendEmail }: { data: SalaryData; month: number; year: number; onClose: () => void; onSendEmail?: (s: SalaryData) => void }) {
  const numberToWords = (n: number): string => {
    if (n === 0) return 'Zero Only';
    const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    const convert = (num: number): string => {
      if (num < 20) return ones[num];
      if (num < 100) return tens[Math.floor(num / 10)] + (num % 10 ? ' ' + ones[num % 10] : '');
      if (num < 1000) return ones[Math.floor(num / 100)] + ' Hundred' + (num % 100 ? ' ' + convert(num % 100) : '');
      if (num < 100000) return convert(Math.floor(num / 1000)) + ' Thousand' + (num % 1000 ? ' ' + convert(num % 1000) : '');
      if (num < 10000000) return convert(Math.floor(num / 100000)) + ' Lakh' + (num % 100000 ? ' ' + convert(num % 100000) : '');
      return convert(Math.floor(num / 10000000)) + ' Crore' + (num % 10000000 ? ' ' + convert(num % 10000000) : '');
    };
    return '(Rupees ' + convert(Math.round(n)) + ' Only)';
  };

  const handlePrint = () => {
    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(generatePayslipHTML());
    win.document.close();
    setTimeout(() => win.print(), 300);
  };

  const handleDownloadPDF = async () => {
    // Create a hidden div with inline styles for PDF
    const container = document.createElement('div');
    container.innerHTML = generatePayslipHTML();
    container.style.position = 'absolute';
    container.style.left = '-9999px';
    container.style.top = '0';
    document.body.appendChild(container);

    // Wait for content to render
    await new Promise(resolve => setTimeout(resolve, 100));

    const el = container.querySelector('.payslip-container') as HTMLElement;
    if (!el) { document.body.removeChild(container); return; }

    const canvas = await html2canvas(el, { scale: 2, backgroundColor: '#ffffff', width: 700 });
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF('p', 'mm', 'a4');
    const pdfWidth = pdf.internal.pageSize.getWidth() - 20;
    const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
    pdf.addImage(imgData, 'PNG', 10, 10, pdfWidth, pdfHeight);
    pdf.save(`Payslip-${data.employeeName}-${MONTHS[month - 1]}-${year}.pdf`);

    document.body.removeChild(container);
  };

  const generatePayslipHTML = () => {
    const eRows = paddedEarnings.map((row, idx) => `
      <tr>
        <td style="border:1px solid #333;padding:4px 8px;font-size:11px">${row.label}</td>
        <td style="border:1px solid #333;padding:4px 8px;font-size:11px;text-align:right">${row.master !== null && row.master !== undefined ? row.master : ''}</td>
        <td style="border:1px solid #333;padding:4px 8px;font-size:11px;text-align:right">${row.amount !== null && row.amount !== undefined ? row.amount : ''}</td>
        <td style="border:1px solid #333;padding:4px 8px;font-size:11px">${paddedDeductions[idx]?.label || ''}</td>
        <td style="border:1px solid #333;padding:4px 8px;font-size:11px;text-align:right">${paddedDeductions[idx]?.amount !== null && paddedDeductions[idx]?.amount !== undefined ? paddedDeductions[idx].amount : ''}</td>
      </tr>
    `).join('');

    return `<html><head><title>Payslip - ${data.employeeName} - ${MONTHS[month - 1]} ${year}</title>
    <style>
      *{margin:0;padding:0;box-sizing:border-box}
      body{font-family:'Segoe UI',system-ui,sans-serif;padding:20px;background:#fff}
      @media print{body{padding:10px}}
    </style></head><body>
    <div class="payslip-container" style="max-width:680px;margin:0 auto;border:2px solid #333;font-size:11px;font-family:'Segoe UI',sans-serif">
      <!-- Header -->
      <div style="display:flex;align-items:center;border-bottom:2px solid #333;padding:12px 16px;gap:12px">
        <img src="/mascot/assets/ball_logo.png.png" alt="Logo" style="height:45px;width:45px;border-radius:50%;object-fit:cover" crossorigin="anonymous" />
        <div style="flex:1;text-align:center">
          <h1 style="font-size:14px;font-weight:bold;text-transform:uppercase;margin:0">SR'S ADYAPAN EDUTECH PVT LTD</h1>
          <p style="font-size:9px;color:#555;margin:2px 0">Satva MagnusA, 201, Tolichowki, behind reliance smart bazar, Sabza Colony,</p>
          <p style="font-size:9px;color:#555;margin:1px 0">Ambedkar Nagar, Shaikpet, Hyderabad, Telangana, 500008</p>
          <p style="font-size:11px;font-weight:bold;font-style:italic;margin-top:4px">Pay slip for the month of ${MONTHS[month - 1]} ${year}</p>
        </div>
      </div>

      <!-- Employee Info -->
      <div style="display:grid;grid-template-columns:1fr 1fr;border-bottom:2px solid #333">
        <div style="padding:8px 16px">
          <div style="display:flex;margin:3px 0"><span style="font-weight:600;min-width:95px">Name:</span><span>${data.employeeName}</span></div>
          <div style="display:flex;margin:3px 0"><span style="font-weight:600;min-width:95px">Joining Date:</span><span>${data.joiningDate || '—'}</span></div>
          <div style="display:flex;margin:3px 0"><span style="font-weight:600;min-width:95px">Designation:</span><span>${data.designation || '—'}</span></div>
          <div style="display:flex;margin:3px 0"><span style="font-weight:600;min-width:95px">Location:</span><span>${data.location || 'Hyderabad'}</span></div>
          <div style="display:flex;margin:3px 0"><span style="font-weight:600;min-width:95px">Effective Work:</span><span>${data.effectiveDays}</span></div>
          <div style="display:flex;margin:3px 0"><span style="font-weight:600;min-width:95px">Days: LOP:</span><span>${data.lopDays}</span></div>
        </div>
        <div style="padding:8px 16px;border-left:2px solid #333">
          <div style="display:flex;margin:3px 0"><span style="font-weight:600;min-width:105px">Employee No:</span><span>${data.employeeNo || '—'}</span></div>
          <div style="display:flex;margin:3px 0"><span style="font-weight:600;min-width:105px">Bank Name:</span><span>${data.bankName || '—'}</span></div>
          <div style="display:flex;margin:3px 0"><span style="font-weight:600;min-width:105px">Bank Account No:</span><span>${data.bankAccount || '—'}</span></div>
          <div style="display:flex;margin:3px 0"><span style="font-weight:600;min-width:105px">PAN No:</span><span>${data.panNo || '—'}</span></div>
          <div style="display:flex;margin:3px 0"><span style="font-weight:600;min-width:105px">PF No:</span><span>${data.pfNo || '—'}</span></div>
          <div style="display:flex;margin:3px 0"><span style="font-weight:600;min-width:105px">PF UAN:</span><span>${data.uan || '—'}</span></div>
        </div>
      </div>

      <!-- Earnings & Deductions Table -->
      <table style="width:100%;border-collapse:collapse">
        <thead>
          <tr style="background:#f5f5f5">
            <th style="border:1px solid #333;padding:5px 8px;text-align:left;font-size:10px;font-weight:bold;width:35%">Earnings</th>
            <th style="border:1px solid #333;padding:5px 8px;text-align:right;font-size:10px;font-weight:bold;width:12%">Master</th>
            <th style="border:1px solid #333;padding:5px 8px;text-align:right;font-size:10px;font-weight:bold;width:12%">Amount</th>
            <th style="border:1px solid #333;padding:5px 8px;text-align:left;font-size:10px;font-weight:bold;width:27%">Deductions</th>
            <th style="border:1px solid #333;padding:5px 8px;text-align:right;font-size:10px;font-weight:bold;width:14%">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${eRows}
          <tr style="background:#f5f5f5;font-weight:bold">
            <td style="border:1px solid #333;padding:5px 8px">Total Earnings</td>
            <td style="border:1px solid #333;padding:5px 8px"></td>
            <td style="border:1px solid #333;padding:5px 8px;text-align:right">${e.total}</td>
            <td style="border:1px solid #333;padding:5px 8px">Total Deductions</td>
            <td style="border:1px solid #333;padding:5px 8px;text-align:right">${d.total}</td>
          </tr>
        </tbody>
      </table>

      <!-- Net Pay -->
      <div style="border-top:2px solid #333;background:#e8f5e9;padding:12px 16px;display:flex;align-items:center;justify-content:space-between">
        <div>
          <p style="font-weight:bold;font-size:12px">Net Pay for the Month</p>
          <p style="font-size:10px;font-style:italic;color:#666">${numberToWords(data.netSalary)}</p>
        </div>
        <p style="font-weight:bold;font-size:16px;color:#2e7d32">₹${data.netSalary.toLocaleString('en-IN')}</p>
      </div>

      <!-- Footer -->
      <div style="text-align:center;padding:8px;font-size:9px;font-style:italic;color:#666;border-top:1px solid #ddd">
        This is a system generated pay slip and does not require signature.
      </div>
    </div>
    </body></html>`;
  };

  const e = data.earnings;
  const d = data.deductions;
  const isIntern = (d.tds || 0) > 0;

  // Earnings rows — no arrears clutter, clean layout
  const earningsRows = buildSalaryEarningsRows(e);

  // Deduction rows — show all applicable deductions
  const deductionRows = isIntern
    ? [
      { label: 'TDS', amount: d.tds || 0 },
      { label: 'LOP DEDUCTION', amount: d.lopDeduction },
    ]
    : [
      { label: 'PF', amount: d.pf },
      { label: 'PROFESSIONAL TAX', amount: d.profTax },
      { label: 'LOP DEDUCTION', amount: d.lopDeduction },
    ];

  // Pad shorter array so rows align
  const maxRows = Math.max(earningsRows.length, deductionRows.length);
  const paddedDeductions = [...deductionRows, ...Array(Math.max(0, maxRows - deductionRows.length)).fill({ label: '', amount: null })];
  const paddedEarnings = [...earningsRows, ...Array(Math.max(0, maxRows - earningsRows.length)).fill({ label: '', master: null, amount: null })];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-[750px] rounded-lg bg-white shadow-xl max-h-[95vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-3 border-b shrink-0">
          <h2 className="text-base font-semibold">Payslip — {data.employeeName}</h2>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleDownloadPDF}><Download size={14} className="mr-1" /> Download</Button>
            <Button variant="outline" size="sm" onClick={handlePrint}><Printer size={14} className="mr-1" /> Print</Button>
            {onSendEmail && <Button variant="outline" size="sm" className="text-blue-600 border-blue-300 hover:bg-blue-50" onClick={() => onSendEmail(data)}><Mail size={14} className="mr-1" /> Send Email</Button>}
            <button onClick={onClose} className="text-gray-500 hover:text-gray-900 dark:text-white"><X size={20} /></button>
          </div>
        </div>
        <div className="overflow-y-auto flex-1 p-4">
          <div id="payslip-print">
            <div className="slip border-2 border-gray-800 max-w-[700px] mx-auto text-[11px]">
              {/* Header */}
              <div className="flex items-center border-b-2 border-gray-800 px-4 py-3 gap-4">
                <img src="/mascot/assets/ball_logo.png.png" alt="Logo" className="h-12 w-12 rounded-full object-cover" />
                <div className="flex-1 text-center">
                  <h1 className="text-sm font-bold uppercase">SR'S ADYAPAN EDUTECH PVT LTD</h1>
                  <p className="text-[9px] text-gray-600">Satva MagnusA, 201, Tolichowki, behind reliance smart bazar, Sabza Colony,</p>
                  <p className="text-[9px] text-gray-600">Ambedkar Nagar, Shaikpet, Hyderabad, Telangana, 500008</p>
                  <p className="text-[11px] font-bold italic mt-1">Pay slip for the month of {MONTHS[month - 1]} {year}</p>
                </div>
              </div>

              {/* Employee Info */}
              <div className="grid grid-cols-2 border-b-2 border-gray-800">
                <div className="px-4 py-2 space-y-1">
                  <div className="flex"><span className="font-semibold min-w-[90px]">Name:</span><span>{data.employeeName}</span></div>
                  <div className="flex"><span className="font-semibold min-w-[90px]">Joining Date:</span><span>{data.joiningDate || '—'}</span></div>
                  <div className="flex"><span className="font-semibold min-w-[90px]">Designation:</span><span>{data.designation || '—'}</span></div>
                  <div className="flex"><span className="font-semibold min-w-[90px]">Location:</span><span>{data.location || 'Hyderabad'}</span></div>
                  <div className="flex"><span className="font-semibold min-w-[90px]">Effective Work:</span><span>{data.effectiveDays}</span></div>
                  <div className="flex"><span className="font-semibold min-w-[90px]">Days: LOP:</span><span>{data.lopDays}</span></div>
                </div>
                <div className="px-4 py-2 space-y-1 border-l-2 border-gray-800">
                  <div className="flex"><span className="font-semibold min-w-[100px]">Employee No:</span><span>{data.employeeNo || '—'}</span></div>
                  <div className="flex"><span className="font-semibold min-w-[100px]">Bank Name:</span><span>{data.bankName || '—'}</span></div>
                  <div className="flex"><span className="font-semibold min-w-[100px]">Bank Account No:</span><span>{data.bankAccount || '—'}</span></div>
                  <div className="flex"><span className="font-semibold min-w-[100px]">PAN No:</span><span>{data.panNo || '—'}</span></div>
                  <div className="flex"><span className="font-semibold min-w-[100px]">PF No:</span><span>{data.pfNo || '—'}</span></div>
                  <div className="flex"><span className="font-semibold min-w-[100px]">PF UAN:</span><span>{data.uan || '—'}</span></div>
                </div>
              </div>

              {/* Earnings & Deductions Table */}
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="border border-gray-800 px-2 py-1.5 text-left text-[10px] font-bold w-[35%]">Earnings</th>
                    <th className="border border-gray-800 px-2 py-1.5 text-right text-[10px] font-bold w-[12%]">Master</th>
                    <th className="border border-gray-800 px-2 py-1.5 text-right text-[10px] font-bold w-[12%]">Amount</th>
                    <th className="border border-gray-800 px-2 py-1.5 text-left text-[10px] font-bold w-[27%]">Deductions</th>
                    <th className="border border-gray-800 px-2 py-1.5 text-right text-[10px] font-bold w-[14%]">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {paddedEarnings.map((row, idx) => (
                    <tr key={idx}>
                      <td className="border border-gray-800 px-2 py-1">{row.label}</td>
                      <td className="border border-gray-800 px-2 py-1 text-right">{row.master !== null && row.master !== undefined ? row.master : ''}</td>
                      <td className="border border-gray-800 px-2 py-1 text-right">{row.amount !== null && row.amount !== undefined ? row.amount : ''}</td>
                      <td className="border border-gray-800 px-2 py-1">{paddedDeductions[idx]?.label || ''}</td>
                      <td className="border border-gray-800 px-2 py-1 text-right">{paddedDeductions[idx]?.amount !== null && paddedDeductions[idx]?.amount !== undefined ? paddedDeductions[idx].amount : ''}</td>
                    </tr>
                  ))}
                  {/* Total Row */}
                  <tr className="bg-gray-100 font-bold">
                    <td className="border border-gray-800 px-2 py-1.5">Total Earnings</td>
                    <td className="border border-gray-800 px-2 py-1.5 text-right"></td>
                    <td className="border border-gray-800 px-2 py-1.5 text-right">{e.total}</td>
                    <td className="border border-gray-800 px-2 py-1.5">Total Deductions</td>
                    <td className="border border-gray-800 px-2 py-1.5 text-right">{d.total}</td>
                  </tr>
                </tbody>
              </table>

              {/* Net Pay */}
              <div className="border-t-2 border-gray-800 bg-green-50 px-4 py-3 flex items-center justify-between">
                <div>
                  <p className="font-bold text-[12px]">Net Pay for the Month</p>
                  <p className="text-[10px] italic text-gray-600">{numberToWords(data.netSalary)}</p>
                </div>
                <p className="font-bold text-[14px] text-green-700">{data.netSalary.toLocaleString('en-IN')}</p>
              </div>

              {/* Footer */}
              <div className="text-center py-2 border-t border-gray-300 text-[9px] text-gray-500 italic">
                This is a system generated pay slip and does not require signature.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Employees View ────────────────────────────────────────────
function EmployeesView({ employees, searchQuery, setSearchQuery, onEdit, onDelete }: {
  employees: Employee[]; searchQuery: string; setSearchQuery: (q: string) => void;
  onEdit: (e: Employee) => void; onDelete: (id: string) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <CardTitle className="text-base">Employees ({employees.length})</CardTitle>
          <div className="relative w-full sm:w-64">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
            <Input placeholder="Search employees..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-9" />
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {employees.length === 0 ? (
          <div className="py-16 text-center text-gray-500">
            <Users size={40} className="mx-auto opacity-30 mb-3" />
            <p className="text-sm">No employees yet. Click "Add Employee" to get started.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left">
                  <th className="pb-3 text-xs font-medium text-gray-500">#</th>
                  <th className="pb-3 text-xs font-medium text-gray-500">Name</th>
                  <th className="pb-3 text-xs font-medium text-gray-500">Contact</th>
                  <th className="pb-3 text-xs font-medium text-gray-500">Base Salary</th>
                  <th className="pb-3 text-xs font-medium text-gray-500">Week Off</th>
                  <th className="pb-3 text-xs font-medium text-gray-500">Status</th>
                  <th className="pb-3 text-xs font-medium text-gray-500">Actions</th>
                </tr>
              </thead>
              <tbody>
                {employees.map((emp, idx) => (
                  <motion.tr key={emp.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: idx * 0.03 }} className="border-b last:border-0 hover:bg-gray-50 dark:bg-gray-800/50">
                    <td className="py-3 text-gray-500 text-xs">{idx + 1}</td>
                    <td className="py-3">
                      <p className="font-medium">{emp.name}</p>
                    </td>
                    <td className="py-3 text-xs text-gray-500">
                      {emp.email && <p>{emp.email}</p>}
                      {emp.phone && <p>{emp.phone}</p>}
                      {!emp.email && !emp.phone && '—'}
                    </td>
                    <td className="py-3 font-semibold">{formatCurrency(emp.baseSalary)}</td>
                    <td className="py-3">
                      <span className="inline-flex rounded-full bg-orange-100/60 px-2 py-0.5 text-xs font-medium text-orange-500">
                        {emp.weekOff.charAt(0) + emp.weekOff.slice(1).toLowerCase()}
                      </span>
                    </td>
                    <td className="py-3">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${emp.isActive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                        {emp.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-3">
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onEdit(emp)}><Edit size={14} /></Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500 hover:text-red-500" onClick={() => onDelete(emp.id)}><Trash2 size={14} /></Button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ── Send Payslip Email Modal ──────────────────────────────────
function SendPayslipEmailModal({ data, month, year, onClose, employeeEmail }: {
  data: SalaryData; month: number; year: number; onClose: () => void; employeeEmail?: string;
}) {
  const { toast } = useToast();
  const [email, setEmail] = useState(employeeEmail || '');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  // Pre-generate PDF in background as soon as modal opens
  const [pdfReady, setPdfReady] = useState<{ pdfBase64: string; filename: string } | null>(null);
  const [pdfGenerating, setPdfGenerating] = useState(true);

  // Start generating PDF immediately when modal mounts
  useEffect(() => {
    const generate = async () => {
      try {
        const html = buildPayslipHtmlForEmail();
        const { pdfBase64 } = await generatePayslipPdfBase64(html);
        const filename = `Payslip-${data.employeeName.replace(/\s+/g, '-')}-${MONTHS[month - 1]}-${year}.pdf`;
        setPdfReady({ pdfBase64, filename });
      } catch {
        // PDF generation failed — will retry on send
      } finally {
        setPdfGenerating(false);
      }
    };
    generate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // We need the payslip HTML to generate PDF — reconstruct it using same logic as PayslipModal
  const buildPayslipHtmlForEmail = (): string => {
    const e = data.earnings;
    const d = data.deductions;
    const isIntern = (d.tds || 0) > 0;

    const earningsRows = buildSalaryEarningsRows(e);
    const deductionRows = isIntern
      ? [{ label: 'TDS', amount: d.tds || 0 }, { label: 'LOP DEDUCTION', amount: d.lopDeduction }]
      : [{ label: 'PF', amount: d.pf }, { label: 'PROFESSIONAL TAX', amount: d.profTax }, { label: 'LOP DEDUCTION', amount: d.lopDeduction }];

    const maxRows = Math.max(earningsRows.length, deductionRows.length);
    const pe = [...earningsRows, ...Array(Math.max(0, maxRows - earningsRows.length)).fill({ label: '', master: null, amount: null })];
    const pd = [...deductionRows, ...Array(Math.max(0, maxRows - deductionRows.length)).fill({ label: '', amount: null })];

    const eRows = pe.map((row, idx) => `
      <tr>
        <td style="border:1px solid #333;padding:4px 8px;font-size:11px">${row.label}</td>
        <td style="border:1px solid #333;padding:4px 8px;font-size:11px;text-align:right">${row.master != null ? row.master : ''}</td>
        <td style="border:1px solid #333;padding:4px 8px;font-size:11px;text-align:right">${row.amount != null ? row.amount : ''}</td>
        <td style="border:1px solid #333;padding:4px 8px;font-size:11px">${pd[idx]?.label || ''}</td>
        <td style="border:1px solid #333;padding:4px 8px;font-size:11px;text-align:right">${pd[idx]?.amount != null ? pd[idx].amount : ''}</td>
      </tr>`).join('');

    return `<html><head><title>Payslip</title>
    <style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:'Segoe UI',sans-serif;padding:20px;background:#fff}</style>
    </head><body>
    <div class="payslip-container" style="max-width:680px;margin:0 auto;border:2px solid #333;font-size:11px">
      <div style="display:flex;align-items:center;border-bottom:2px solid #333;padding:12px 16px;gap:12px">
        <img src="${window.location.origin}/mascot/assets/ball_logo.png.png" alt="Logo" style="height:45px;width:45px;border-radius:50%;object-fit:cover" crossorigin="anonymous" />
        <div style="flex:1;text-align:center">
          <h1 style="font-size:14px;font-weight:bold;text-transform:uppercase;margin:0">SR'S ADYAPAN EDUTECH PVT LTD</h1>
          <p style="font-size:9px;color:#555;margin:2px 0">Satva MagnusA, 201, Tolichowki, Sabza Colony, Shaikpet, Hyderabad - 500008</p>
          <p style="font-size:11px;font-weight:bold;font-style:italic;margin-top:4px">Pay slip for the month of ${MONTHS[month - 1]} ${year}</p>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;border-bottom:2px solid #333">
        <div style="padding:8px 16px">
          <div style="display:flex;margin:3px 0"><span style="font-weight:600;min-width:95px">Name:</span><span>${data.employeeName}</span></div>
          <div style="display:flex;margin:3px 0"><span style="font-weight:600;min-width:95px">Joining Date:</span><span>${data.joiningDate || '—'}</span></div>
          <div style="display:flex;margin:3px 0"><span style="font-weight:600;min-width:95px">Designation:</span><span>${data.designation || '—'}</span></div>
          <div style="display:flex;margin:3px 0"><span style="font-weight:600;min-width:95px">Location:</span><span>${data.location || 'Hyderabad'}</span></div>
          <div style="display:flex;margin:3px 0"><span style="font-weight:600;min-width:95px">Effective Days:</span><span>${data.effectiveDays} / ${data.totalDays}</span></div>
          <div style="display:flex;margin:3px 0"><span style="font-weight:600;min-width:95px">LOP Days:</span><span>${data.lopDays}</span></div>
        </div>
        <div style="padding:8px 16px;border-left:2px solid #333">
          <div style="display:flex;margin:3px 0"><span style="font-weight:600;min-width:105px">Employee No:</span><span>${data.employeeNo || '—'}</span></div>
          <div style="display:flex;margin:3px 0"><span style="font-weight:600;min-width:105px">Bank Name:</span><span>${data.bankName || '—'}</span></div>
          <div style="display:flex;margin:3px 0"><span style="font-weight:600;min-width:105px">Account No:</span><span>${data.bankAccount || '—'}</span></div>
          <div style="display:flex;margin:3px 0"><span style="font-weight:600;min-width:105px">PAN No:</span><span>${data.panNo || '—'}</span></div>
          <div style="display:flex;margin:3px 0"><span style="font-weight:600;min-width:105px">PF No:</span><span>${data.pfNo || '—'}</span></div>
          <div style="display:flex;margin:3px 0"><span style="font-weight:600;min-width:105px">PF UAN:</span><span>${data.uan || '—'}</span></div>
        </div>
      </div>
      <table style="width:100%;border-collapse:collapse">
        <thead><tr style="background:#f5f5f5">
          <th style="border:1px solid #333;padding:5px 8px;text-align:left;font-size:10px;width:35%">Earnings</th>
          <th style="border:1px solid #333;padding:5px 8px;text-align:right;font-size:10px;width:12%">Master</th>
          <th style="border:1px solid #333;padding:5px 8px;text-align:right;font-size:10px;width:12%">Amount</th>
          <th style="border:1px solid #333;padding:5px 8px;text-align:left;font-size:10px;width:27%">Deductions</th>
          <th style="border:1px solid #333;padding:5px 8px;text-align:right;font-size:10px;width:14%">Amount</th>
        </tr></thead>
        <tbody>${eRows}
          <tr style="background:#f5f5f5;font-weight:bold">
            <td style="border:1px solid #333;padding:5px 8px">Total Earnings</td>
            <td style="border:1px solid #333;padding:5px 8px"></td>
            <td style="border:1px solid #333;padding:5px 8px;text-align:right">${e.total}</td>
            <td style="border:1px solid #333;padding:5px 8px">Total Deductions</td>
            <td style="border:1px solid #333;padding:5px 8px;text-align:right">${d.total}</td>
          </tr>
        </tbody>
      </table>
      <div style="border-top:2px solid #333;background:#e8f5e9;padding:12px 16px;display:flex;align-items:center;justify-content:space-between">
        <div>
          <p style="font-weight:bold;font-size:12px">Net Pay for the Month</p>
        </div>
        <p style="font-weight:bold;font-size:16px;color:#2e7d32">₹${data.netSalary.toLocaleString('en-IN')}</p>
      </div>
      <div style="text-align:center;padding:8px;font-size:9px;font-style:italic;color:#666;border-top:1px solid #ddd">
        This is a system generated pay slip and does not require signature.
      </div>
    </div></body></html>`;
  };

  const handleSend = async () => {
    const target = email.trim();
    if (!target) { toast({ title: 'Email required', description: 'Enter a valid email address', variant: 'destructive' }); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) { toast({ title: 'Invalid email', variant: 'destructive' }); return; }
    setSending(true);
    try {
      // Use pre-generated PDF if ready, otherwise generate now
      let pdfBase64: string;
      let filename: string;
      if (pdfReady) {
        pdfBase64 = pdfReady.pdfBase64;
        filename = pdfReady.filename;
      } else {
        const html = buildPayslipHtmlForEmail();
        const result = await generatePayslipPdfBase64(html);
        pdfBase64 = result.pdfBase64;
        filename = `Payslip-${data.employeeName.replace(/\s+/g, '-')}-${MONTHS[month - 1]}-${year}.pdf`;
      }
      await salaryApi.sendPayslip({
        employeeId: data.employeeId, month, year,
        email: target, salaryData: data,
        pdfBase64, filename,
      });
      setSent(true);
      toast({ title: '✅ Payslip Sent!', description: `Payslip emailed to ${target}` });
    } catch (err: any) {
      toast({ title: 'Failed to send', description: err?.response?.data?.message ?? 'Something went wrong', variant: 'destructive' });
    } finally { setSending(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-lg bg-white dark:bg-gray-900 shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <div className="flex items-center gap-2">
            <Mail size={18} className="text-blue-600" />
            <h2 className="text-base font-semibold">Send Payslip via Email</h2>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-900 dark:text-white"><X size={20} /></button>
        </div>
        <div className="px-6 py-5 space-y-4">
          <div className="rounded-lg bg-gray-50 dark:bg-gray-800/40 border p-3 space-y-1 text-sm">
            <div className="flex justify-between"><span className="text-gray-500">Employee</span><span className="font-medium">{data.employeeName} ({data.employeeNo})</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Period</span><span className="font-medium">{MONTHS[month - 1]} {year}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Net Salary</span><span className="font-bold text-green-600">₹{data.netSalary.toLocaleString('en-IN')}</span></div>
          </div>
          {sent ? (
            <div className="text-center py-4 space-y-2">
              <CheckCircle2 size={40} className="mx-auto text-green-500" />
              <p className="font-semibold text-green-700">Payslip sent successfully!</p>
              <p className="text-sm text-gray-500">PDF delivered to <strong>{email}</strong></p>
              <Button className="w-full mt-2 bg-orange-500 hover:bg-orange-500-600" onClick={onClose}>Close</Button>
            </div>
          ) : (
            <>
              <div className="space-y-1">
                <Label className="text-xs font-medium">Recipient Email *</Label>
                <Input type="email" value={email} onChange={e => setEmail(e.target.value)}
                  placeholder="employee@example.com" onKeyDown={e => e.key === 'Enter' && !pdfGenerating && !sending && handleSend()} autoFocus />
                {pdfGenerating ? (
                  <p className="text-[11px] text-orange-500 flex items-center gap-1">
                    <Loader2 size={10} className="animate-spin" /> Preparing payslip PDF...
                  </p>
                ) : (
                  <p className="text-[11px] text-green-600">✓ PDF ready — payslip will be sent as attachment.</p>
                )}
              </div>
              <div className="flex gap-3 pt-1">
                <Button variant="outline" onClick={onClose} className="flex-1">Cancel</Button>
                <Button onClick={handleSend} disabled={sending || pdfGenerating} className="flex-1 bg-blue-600 hover:bg-blue-700 text-white">
                  {sending ? <><Loader2 size={14} className="mr-2 animate-spin" />Sending…</> :
                    pdfGenerating ? <><Loader2 size={14} className="mr-2 animate-spin" />Preparing PDF…</> :
                      <><Mail size={14} className="mr-2" />Send Payslip</>}
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
