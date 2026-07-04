'use client'
import React, { useState, useRef } from 'react'
import {
  BadgeCheck, UserPlus, Upload, Download, Search, Filter,
  CheckCircle2, Clock, XCircle, ChevronDown, ChevronUp,
  Pencil, Trash2, RefreshCw, Mail, Phone, Briefcase,
  Calendar, MapPin, FileText, Users, AlertCircle, Plus,
  CheckSquare, X, Building2, Hash,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

// ─── Types ────────────────────────────────────────────────────────────────────
type OnboardStatus = 'PENDING' | 'JOINED' | 'COMING_LATER' | 'NOT_JOINING' | 'IN_PROGRESS'

interface OnboardCandidate {
  id: string
  name: string
  email: string
  phone: string
  role: string
  department: string
  joiningDate: string
  status: OnboardStatus
  location: string
  employmentType: string
  salary: string
  offerSentDate: string
  notes: string
  checklist: Record<string, boolean>
  createdAt: string
}

const CHECKLIST_ITEMS = [
  'Offer Letter Sent',
  'Documents Collected',
  'ID Proof Verified',
  'System Access Created',
  'Laptop/Equipment Assigned',
  'Email ID Created',
  'Team Introduction Done',
  'Training Scheduled',
]

const STATUS_CFG: Record<OnboardStatus, { label: string; cls: string; icon: React.ElementType; dot: string }> = {
  PENDING:      { label: 'Pending',       cls: 'bg-yellow-100 text-yellow-700 border-yellow-200',  icon: Clock,         dot: 'bg-yellow-400' },
  JOINED:       { label: 'Joined ✓',      cls: 'bg-green-100 text-green-700 border-green-200',     icon: CheckCircle2,  dot: 'bg-green-500'  },
  COMING_LATER: { label: 'Coming Later',  cls: 'bg-blue-100 text-blue-700 border-blue-200',        icon: Calendar,      dot: 'bg-blue-400'   },
  NOT_JOINING:  { label: 'Not Joining',   cls: 'bg-red-100 text-red-600 border-red-200',           icon: XCircle,       dot: 'bg-red-400'    },
  IN_PROGRESS:  { label: 'In Progress',   cls: 'bg-orange-100 text-orange-700 border-orange-200',  icon: RefreshCw,     dot: 'bg-orange-400' },
}

const DEPT_OPTIONS = ['Sales', 'HR', 'Tech', 'Operations', 'Finance', 'Marketing', 'Support', 'Other']
const ROLE_OPTIONS = ['Sales Executive', 'Team Leader', 'HR Manager', 'Developer', 'Designer', 'Analyst', 'Manager', 'Intern', 'Other']
const EMP_TYPES = ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN']

function today() { return new Date().toISOString().slice(0, 10) }
function fmtDate(d: string) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

const EMPTY_FORM = {
  name: '', email: '', phone: '', role: '', department: '',
  joiningDate: '', location: '', employmentType: 'FULL_TIME',
  salary: '', offerSentDate: today(), notes: '',
}

export default function OnboardingPage() {
  const [candidates, setCandidates] = useState<OnboardCandidate[]>(() => {
    try { return JSON.parse(localStorage.getItem('hr_onboarding_candidates') || '[]') } catch { return [] }
  })
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState<OnboardStatus | 'ALL'>('ALL')
  const [filterDept, setFilterDept] = useState('ALL')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [importError, setImportError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  function save(data: OnboardCandidate[]) {
    setCandidates(data)
    localStorage.setItem('hr_onboarding_candidates', JSON.stringify(data))
  }

  function openAdd() {
    setForm(EMPTY_FORM)
    setEditingId(null)
    setShowForm(true)
  }

  function openEdit(c: OnboardCandidate) {
    setForm({ name: c.name, email: c.email, phone: c.phone, role: c.role,
      department: c.department, joiningDate: c.joiningDate, location: c.location,
      employmentType: c.employmentType, salary: c.salary, offerSentDate: c.offerSentDate, notes: c.notes })
    setEditingId(c.id)
    setShowForm(true)
  }

  function handleSave() {
    if (!form.name.trim()) return
    setSaving(true)
    setTimeout(() => {
      if (editingId) {
        save(candidates.map(c => c.id === editingId
          ? { ...c, ...form } : c))
      } else {
        const newC: OnboardCandidate = {
          id: Date.now().toString(),
          ...form,
          status: 'PENDING',
          checklist: Object.fromEntries(CHECKLIST_ITEMS.map(k => [k, false])),
          createdAt: new Date().toISOString(),
        }
        save([newC, ...candidates])
      }
      setShowForm(false)
      setSaving(false)
    }, 300)
  }

  function handleDelete(id: string) {
    if (!confirm('Delete this candidate?')) return
    save(candidates.filter(c => c.id !== id))
  }

  function updateStatus(id: string, status: OnboardStatus) {
    save(candidates.map(c => c.id === id ? { ...c, status } : c))
  }

  function toggleChecklist(id: string, item: string) {
    save(candidates.map(c => c.id === id
      ? { ...c, checklist: { ...c.checklist, [item]: !c.checklist[item] } } : c))
  }

  // Excel/CSV import
  function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setImportError(null)
    const reader = new FileReader()
    reader.onload = (ev) => {
      try {
        const text = ev.target?.result as string
        const lines = text.split('\n').filter(l => l.trim())
        if (lines.length < 2) { setImportError('File must have header + at least 1 data row.'); return }
        const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/\s+/g, '_'))
        const imported: OnboardCandidate[] = []
        for (let i = 1; i < lines.length; i++) {
          const vals = lines[i].split(',').map(v => v.trim().replace(/^"|"$/g, ''))
          const row: Record<string, string> = {}
          headers.forEach((h, idx) => { row[h] = vals[idx] || '' })
          if (!row.name) continue
          imported.push({
            id: Date.now().toString() + i,
            name: row.name || '', email: row.email || '', phone: row.phone || row.mobile || '',
            role: row.role || row.position || '', department: row.department || row.dept || '',
            joiningDate: row.joining_date || row.joiningdate || '',
            location: row.location || row.city || '',
            employmentType: row.employment_type || row.type || 'FULL_TIME',
            salary: row.salary || row.ctc || '',
            offerSentDate: row.offer_sent_date || today(),
            notes: row.notes || row.remarks || '',
            status: 'PENDING',
            checklist: Object.fromEntries(CHECKLIST_ITEMS.map(k => [k, false])),
            createdAt: new Date().toISOString(),
          })
        }
        save([...imported, ...candidates])
        setImportError(`✅ Imported ${imported.length} candidates.`)
      } catch { setImportError('Failed to parse file. Use CSV format.') }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  // Excel export
  function handleExport() {
    const headers = ['Name','Email','Phone','Role','Department','Location','Employment Type','Salary','Joining Date','Offer Sent','Status','Notes']
    const rows = filtered.map(c => [
      c.name, c.email, c.phone, c.role, c.department, c.location,
      c.employmentType, c.salary, c.joiningDate, c.offerSentDate,
      STATUS_CFG[c.status].label, c.notes
    ])
    const csv = [headers, ...rows].map(r => r.map(v => `"${v}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url; a.download = 'onboarding.csv'; a.click()
    URL.revokeObjectURL(url)
  }

  const filtered = candidates.filter(c => {
    const matchSearch = !search || c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.email.toLowerCase().includes(search.toLowerCase()) || c.role.toLowerCase().includes(search.toLowerCase())
    const matchStatus = filterStatus === 'ALL' || c.status === filterStatus
    const matchDept = filterDept === 'ALL' || c.department === filterDept
    return matchSearch && matchStatus && matchDept
  })

  const stats = {
    total: candidates.length,
    joined: candidates.filter(c => c.status === 'JOINED').length,
    pending: candidates.filter(c => c.status === 'PENDING').length,
    comingLater: candidates.filter(c => c.status === 'COMING_LATER').length,
    notJoining: candidates.filter(c => c.status === 'NOT_JOINING').length,
    inProgress: candidates.filter(c => c.status === 'IN_PROGRESS').length,
  }

  return (
    <div className="space-y-6 p-4 sm:p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-lg bg-orange-500/10 flex items-center justify-center">
              <BadgeCheck className="w-5 h-5 text-orange-500" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">Onboarding</h1>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400 ml-10">Track new joiners — status, checklist, documents & more.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()} className="gap-2">
            <Upload className="w-4 h-4" /> Import CSV
          </Button>
          <input ref={fileRef} type="file" accept=".csv,.txt" className="hidden" onChange={handleImport} />
          <Button variant="outline" size="sm" onClick={handleExport} className="gap-2">
            <Download className="w-4 h-4" /> Export
          </Button>
          <Button size="sm" onClick={openAdd} className="bg-orange-500 hover:bg-orange-600 text-white gap-2">
            <UserPlus className="w-4 h-4" /> Add Candidate
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total', value: stats.total, cls: 'bg-gray-50 dark:bg-gray-800 border-gray-200', val: 'text-gray-900 dark:text-white' },
          { label: 'Joined', value: stats.joined, cls: 'bg-green-50 dark:bg-green-900/20 border-green-200', val: 'text-green-700' },
          { label: 'Pending', value: stats.pending, cls: 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200', val: 'text-yellow-700' },
          { label: 'Coming Later', value: stats.comingLater, cls: 'bg-blue-50 dark:bg-blue-900/20 border-blue-200', val: 'text-blue-700' },
          { label: 'In Progress', value: stats.inProgress, cls: 'bg-orange-50 dark:bg-orange-900/20 border-orange-200', val: 'text-orange-700' },
          { label: 'Not Joining', value: stats.notJoining, cls: 'bg-red-50 dark:bg-red-900/20 border-red-200', val: 'text-red-600' },
        ].map(s => (
          <div key={s.label} className={cn('rounded-xl border p-3 text-center', s.cls)}>
            <p className={cn('text-2xl font-bold', s.val)}>{s.value}</p>
            <p className="text-[11px] text-gray-500 font-medium mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Import feedback */}
      {importError && (
        <div className={cn('text-sm px-4 py-2 rounded-xl border flex items-center gap-2',
          importError.startsWith('✅') ? 'bg-green-50 border-green-200 text-green-700' : 'bg-red-50 border-red-200 text-red-600')}>
          {importError.startsWith('✅') ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          {importError}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name, email, role…" className="pl-9 h-9" />
        </div>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value as any)}
          className="h-9 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg px-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400">
          <option value="ALL">All Status</option>
          {Object.entries(STATUS_CFG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <select value={filterDept} onChange={e => setFilterDept(e.target.value)}
          className="h-9 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg px-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400">
          <option value="ALL">All Departments</option>
          {DEPT_OPTIONS.map(d => <option key={d} value={d}>{d}</option>)}
        </select>
        {(search || filterStatus !== 'ALL' || filterDept !== 'ALL') && (
          <button onClick={() => { setSearch(''); setFilterStatus('ALL'); setFilterDept('ALL') }}
            className="text-xs text-gray-400 hover:text-red-500 flex items-center gap-1">
            <X className="w-3.5 h-3.5" /> Clear
          </button>
        )}
      </div>

      {/* CSV Template hint */}
      <div className="text-xs text-gray-400 flex items-center gap-1.5">
        <FileText className="w-3.5 h-3.5" />
        CSV columns: <span className="font-mono bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded text-gray-600">name, email, phone, role, department, location, employment_type, salary, joining_date, notes</span>
      </div>

      {/* Candidate List */}
      {filtered.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-gray-900 border border-dashed border-gray-200 dark:border-gray-700 rounded-2xl">
          <BadgeCheck className="w-12 h-12 mx-auto mb-3 text-gray-200" />
          <p className="text-sm text-gray-500">No candidates found.</p>
          <p className="text-xs text-gray-400 mt-1">Add a candidate or import from CSV.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(c => {
            const scfg = STATUS_CFG[c.status]
            const SI = scfg.icon
            const isExp = expandedId === c.id
            const checkDone = Object.values(c.checklist).filter(Boolean).length
            const checkTotal = CHECKLIST_ITEMS.length
            const checkPct = Math.round((checkDone / checkTotal) * 100)
            return (
              <div key={c.id} className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl shadow-sm overflow-hidden hover:shadow-md transition-shadow">
                {/* Card Header */}
                <div className="flex items-center gap-3 p-4">
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center flex-shrink-0 shadow-sm">
                    <span className="text-white font-bold text-sm">{c.name.split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase()}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-sm text-gray-900 dark:text-white">{c.name}</p>
                      <Badge className={cn('text-[10px] border px-2 py-0.5', scfg.cls)}>
                        <SI className="w-2.5 h-2.5 mr-1" />{scfg.label}
                      </Badge>
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5 flex items-center gap-3 flex-wrap">
                      {c.role && <span className="flex items-center gap-1"><Briefcase className="w-3 h-3" />{c.role}</span>}
                      {c.department && <span className="flex items-center gap-1"><Building2 className="w-3 h-3" />{c.department}</span>}
                      {c.joiningDate && <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />Joining: {fmtDate(c.joiningDate)}</span>}
                    </p>
                  </div>
                  {/* Checklist progress pill */}
                  <div className="hidden sm:flex flex-col items-center gap-1 flex-shrink-0">
                    <div className="w-12 h-12 relative">
                      <svg className="w-12 h-12 -rotate-90" viewBox="0 0 36 36">
                        <circle cx="18" cy="18" r="15" fill="none" stroke="#f3f4f6" strokeWidth="3" />
                        <circle cx="18" cy="18" r="15" fill="none" stroke={checkPct===100?"#22c55e":"#f97316"} strokeWidth="3"
                          strokeDasharray={`${checkPct * 0.942} 94.2`} strokeLinecap="round" />
                      </svg>
                      <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-gray-700">{checkPct}%</span>
                    </div>
                    <span className="text-[9px] text-gray-400">Checklist</span>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button onClick={() => openEdit(c)} className="p-1.5 text-gray-400 hover:text-blue-500 rounded-lg hover:bg-blue-50 transition-colors">
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDelete(c.id)} className="p-1.5 text-gray-400 hover:text-red-500 rounded-lg hover:bg-red-50 transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <button onClick={() => setExpandedId(isExp ? null : c.id)} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition-colors">
                      {isExp ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Expanded Detail */}
                {isExp && (
                  <div className="border-t border-gray-100 dark:border-gray-800 p-4 space-y-5">
                    {/* Status Quick Actions */}
                    <div>
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Update Status</p>
                      <div className="flex flex-wrap gap-2">
                        {(Object.keys(STATUS_CFG) as OnboardStatus[]).map(s => (
                          <button key={s} onClick={() => updateStatus(c.id, s)}
                            className={cn('px-3 py-1.5 rounded-lg text-xs font-medium border transition-all',
                              c.status === s ? STATUS_CFG[s].cls + ' shadow-sm' : 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-500 hover:border-orange-300 hover:text-orange-600')}>
                            {STATUS_CFG[s].label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Info Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                      {[
                        { icon: Mail,     label: 'Email',           val: c.email },
                        { icon: Phone,    label: 'Phone',           val: c.phone },
                        { icon: MapPin,   label: 'Location',        val: c.location },
                        { icon: Hash,     label: 'Employment Type', val: c.employmentType },
                        { icon: Briefcase,label: 'Salary / CTC',    val: c.salary ? `₹${c.salary}` : '—' },
                        { icon: Calendar, label: 'Offer Sent',      val: fmtDate(c.offerSentDate) },
                        { icon: Calendar, label: 'Joining Date',    val: fmtDate(c.joiningDate) },
                        { icon: FileText, label: 'Notes',           val: c.notes || '—' },
                      ].map(({ icon: Icon, label, val }) => (
                        <div key={label} className="bg-gray-50 dark:bg-gray-800 rounded-xl p-3">
                          <p className="text-[10px] text-gray-400 font-medium uppercase flex items-center gap-1 mb-1">
                            <Icon className="w-3 h-3" />{label}
                          </p>
                          <p className="text-xs font-semibold text-gray-800 dark:text-gray-200 break-all">{val || '—'}</p>
                        </div>
                      ))}
                    </div>

                    {/* Onboarding Checklist */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide flex items-center gap-1">
                          <CheckSquare className="w-3.5 h-3.5" /> Onboarding Checklist
                        </p>
                        <span className="text-xs font-bold text-gray-600">{checkDone}/{checkTotal} done</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {CHECKLIST_ITEMS.map(item => (
                          <button key={item} onClick={() => toggleChecklist(c.id, item)}
                            className={cn('flex items-center gap-2 px-3 py-2 rounded-xl border text-left transition-all text-xs',
                              c.checklist[item]
                                ? 'bg-green-50 border-green-200 text-green-700 dark:bg-green-900/20 dark:border-green-800'
                                : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-600 hover:border-orange-300')}>
                            <div className={cn('w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0',
                              c.checklist[item] ? 'bg-green-500 border-green-500' : 'border-gray-300')}>
                              {c.checklist[item] && <CheckCircle2 className="w-3 h-3 text-white" />}
                            </div>
                            {item}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Add / Edit Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowForm(false)} />
          <div className="relative bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-orange-500" />
                {editingId ? 'Edit Candidate' : 'Add New Candidate'}
              </h2>
              <button onClick={() => setShowForm(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { label: 'Full Name *', key: 'name', placeholder: 'e.g. Rahul Sharma' },
                { label: 'Email',       key: 'email', placeholder: 'rahul@example.com' },
                { label: 'Phone',       key: 'phone', placeholder: '+91 9876543210' },
                { label: 'Location',    key: 'location', placeholder: 'Hyderabad' },
                { label: 'Salary / CTC', key: 'salary', placeholder: '30000' },
              ].map(({ label, key, placeholder }) => (
                <div key={key}>
                  <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1.5 block">{label}</label>
                  <Input value={(form as any)[key]} onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
                    placeholder={placeholder} className="h-9" />
                </div>
              ))}
              <div>
                <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1.5 block">Role / Position</label>
                <select value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))}
                  className="w-full h-9 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400">
                  <option value="">Select role</option>
                  {ROLE_OPTIONS.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1.5 block">Department</label>
                <select value={form.department} onChange={e => setForm(f => ({ ...f, department: e.target.value }))}
                  className="w-full h-9 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400">
                  <option value="">Select department</option>
                  {DEPT_OPTIONS.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1.5 block">Employment Type</label>
                <select value={form.employmentType} onChange={e => setForm(f => ({ ...f, employmentType: e.target.value }))}
                  className="w-full h-9 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400">
                  {EMP_TYPES.map(t => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1.5 block">Joining Date</label>
                <Input type="date" value={form.joiningDate} onChange={e => setForm(f => ({ ...f, joiningDate: e.target.value }))} className="h-9" />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1.5 block">Offer Sent Date</label>
                <Input type="date" value={form.offerSentDate} onChange={e => setForm(f => ({ ...f, offerSentDate: e.target.value }))} className="h-9" />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1.5 block">Notes / Remarks</label>
                <textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                  rows={2} placeholder="Any additional info…"
                  className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 resize-none" />
              </div>
            </div>
            <div className="flex gap-3 mt-5">
              <Button variant="outline" className="flex-1" onClick={() => setShowForm(false)}>Cancel</Button>
              <Button className="flex-1 bg-orange-500 hover:bg-orange-600 text-white gap-2" onClick={handleSave} disabled={saving || !form.name.trim()}>
                {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                {editingId ? 'Save Changes' : 'Add Candidate'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
