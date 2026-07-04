'use client'
import React, { useState, useRef, useEffect, useCallback } from 'react'
import {
  BadgeCheck, UserPlus, Upload, Download, Search,
  CheckCircle2, Clock, XCircle, ChevronDown, ChevronUp,
  Pencil, Trash2, RefreshCw, Mail, Phone, Briefcase,
  Calendar, MapPin, FileText, AlertCircle,
  CheckSquare, X, Building2, Hash,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { createClient } from '@/lib/supabase/client'

type OnboardStatus = 'PENDING' | 'JOINED' | 'COMING_LATER' | 'NOT_JOINING' | 'IN_PROGRESS'

interface OnboardCandidate {
  id: string
  name: string
  email: string
  phone: string
  role: string
  department: string
  joining_date: string
  status: OnboardStatus
  location: string
  employment_type: string
  salary: string
  offer_sent_date: string
  notes: string
  checklist: Record<string, boolean>
  created_at: string
}

const CHECKLIST_ITEMS = [
  'Offer Letter Sent', 'Documents Collected', 'ID Proof Verified',
  'System Access Created', 'Laptop/Equipment Assigned', 'Email ID Created',
  'Team Introduction Done', 'Training Scheduled',
]

const STATUS_CFG: Record<OnboardStatus, { label: string; cls: string; icon: React.ElementType }> = {
  PENDING:      { label: 'Pending',      cls: 'bg-yellow-100 text-yellow-700 border-yellow-200', icon: Clock },
  JOINED:       { label: 'Joined ✓',     cls: 'bg-green-100 text-green-700 border-green-200',    icon: CheckCircle2 },
  COMING_LATER: { label: 'Coming Later', cls: 'bg-blue-100 text-blue-700 border-blue-200',       icon: Calendar },
  NOT_JOINING:  { label: 'Not Joining',  cls: 'bg-red-100 text-red-600 border-red-200',          icon: XCircle },
  IN_PROGRESS:  { label: 'In Progress',  cls: 'bg-orange-100 text-orange-700 border-orange-200', icon: RefreshCw },
}

const DEPT_OPTIONS = ['Sales','HR','Tech','Operations','Finance','Marketing','Support','Other']
const ROLE_OPTIONS = ['Sales Executive','Team Leader','HR Manager','Developer','Designer','Analyst','Manager','Intern','Other']
const EMP_TYPES    = ['FULL_TIME','PART_TIME','CONTRACT','INTERN']

function fmtDate(d: string) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}
function today() { return new Date().toISOString().slice(0, 10) }

const EMPTY_FORM = {
  name: '', email: '', phone: '', role: '', department: '',
  joining_date: '', location: '', employment_type: 'FULL_TIME',
  salary: '', offer_sent_date: today(), notes: '',
}

export default function OnboardingPage() {
  const [candidates, setCandidates] = useState<OnboardCandidate[]>([])
  const [loading, setLoading]       = useState(true)
  const [saving, setSaving]         = useState(false)
  const [error, setError]           = useState<string | null>(null)
  const [search, setSearch]         = useState('')
  const [filterStatus, setFilterStatus] = useState<OnboardStatus | 'ALL'>('ALL')
  const [filterDept, setFilterDept]     = useState('ALL')
  const [showForm, setShowForm]         = useState(false)
  const [editingId, setEditingId]       = useState<string | null>(null)
  const [expandedId, setExpandedId]     = useState<string | null>(null)
  const [form, setForm]                 = useState(EMPTY_FORM)
  const [importMsg, setImportMsg]       = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  // ── Fetch from Supabase ─────────────────────────────────────────────────────
  const fetchCandidates = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const sb = createClient()
      const { data, error: err } = await sb
        .from('onboarding_candidates')
        .select('*')
        .order('created_at', { ascending: false })
      if (err) throw err
      setCandidates((data as OnboardCandidate[]) || [])
    } catch (e: any) {
      setError(e.message?.includes('does not exist')
        ? 'Table not set up yet. Run the SQL migration in Supabase.'
        : (e.message || 'Failed to load'))
    } finally { setLoading(false) }
  }, [])

  useEffect(() => { fetchCandidates() }, [fetchCandidates])

  // ── Realtime updates ────────────────────────────────────────────────────────
  useEffect(() => {
    const sb = createClient()
    const ch = sb.channel('onboarding-rt')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'onboarding_candidates' },
        () => fetchCandidates())
      .subscribe()
    return () => { sb.removeChannel(ch) }
  }, [fetchCandidates])

  // ── Add / Edit ──────────────────────────────────────────────────────────────
  function openAdd()  { setForm(EMPTY_FORM); setEditingId(null); setShowForm(true) }
  function openEdit(c: OnboardCandidate) {
    setForm({ name: c.name, email: c.email, phone: c.phone, role: c.role,
      department: c.department, joining_date: c.joining_date, location: c.location,
      employment_type: c.employment_type, salary: c.salary,
      offer_sent_date: c.offer_sent_date, notes: c.notes })
    setEditingId(c.id); setShowForm(true)
  }

  async function handleSave() {
    if (!form.name.trim()) return
    setSaving(true)
    try {
      const sb = createClient()
      if (editingId) {
        const { error: err } = await sb.from('onboarding_candidates').update({ ...form, updated_at: new Date().toISOString() }).eq('id', editingId)
        if (err) throw err
      } else {
        const { error: err } = await sb.from('onboarding_candidates').insert({
          ...form,
          status: 'PENDING',
          checklist: Object.fromEntries(CHECKLIST_ITEMS.map(k => [k, false])),
        })
        if (err) throw err
      }
      setShowForm(false)
      await fetchCandidates()
    } catch (e: any) { alert('Save failed: ' + e.message) }
    finally { setSaving(false) }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this candidate?')) return
    const sb = createClient()
    await sb.from('onboarding_candidates').delete().eq('id', id)
    await fetchCandidates()
  }

  async function updateStatus(id: string, status: OnboardStatus) {
    const sb = createClient()
    await sb.from('onboarding_candidates').update({ status, updated_at: new Date().toISOString() }).eq('id', id)
    setCandidates(prev => prev.map(c => c.id === id ? { ...c, status } : c))
  }

  async function toggleChecklist(id: string, item: string, current: Record<string, boolean>) {
    const updated = { ...current, [item]: !current[item] }
    const sb = createClient()
    await sb.from('onboarding_candidates').update({ checklist: updated, updated_at: new Date().toISOString() }).eq('id', id)
    setCandidates(prev => prev.map(c => c.id === id ? { ...c, checklist: updated } : c))
  }

  // ── CSV Import ──────────────────────────────────────────────────────────────
  function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]; if (!file) return
    setImportMsg(null)
    const reader = new FileReader()
    reader.onload = async (ev) => {
      try {
        const text = ev.target?.result as string
        const lines = text.split('\n').filter(l => l.trim())
        if (lines.length < 2) { setImportMsg('❌ Need header + data rows.'); return }
        const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/\s+/g,'_'))
        const rows: any[] = []
        for (let i = 1; i < lines.length; i++) {
          const vals = lines[i].split(',').map(v => v.trim().replace(/^"|"$/g,''))
          const row: Record<string,string> = {}
          headers.forEach((h,idx) => { row[h] = vals[idx] || '' })
          if (!row.name) continue
          rows.push({
            name: row.name, email: row.email||'', phone: row.phone||row.mobile||'',
            role: row.role||row.position||'', department: row.department||row.dept||'',
            joining_date: row.joining_date||row.joiningdate||'',
            location: row.location||row.city||'',
            employment_type: row.employment_type||row.type||'FULL_TIME',
            salary: row.salary||row.ctc||'',
            offer_sent_date: row.offer_sent_date||today(),
            notes: row.notes||row.remarks||'',
            status: 'PENDING',
            checklist: Object.fromEntries(CHECKLIST_ITEMS.map(k=>[k,false])),
          })
        }
        if (!rows.length) { setImportMsg('❌ No valid rows found.'); return }
        const sb = createClient()
        const { error: err } = await sb.from('onboarding_candidates').insert(rows)
        if (err) throw err
        setImportMsg(`✅ Imported ${rows.length} candidates.`)
        await fetchCandidates()
      } catch (err: any) { setImportMsg('❌ ' + err.message) }
    }
    reader.readAsText(file); e.target.value = ''
  }

  // ── CSV Export ──────────────────────────────────────────────────────────────
  function handleExport() {
    const hdr = ['Name','Email','Phone','Role','Department','Location','Emp Type','Salary','Joining Date','Offer Sent','Status','Notes']
    const rows = filtered.map(c => [
      c.name,c.email,c.phone,c.role,c.department,c.location,
      c.employment_type,c.salary,c.joining_date,c.offer_sent_date,
      STATUS_CFG[c.status].label,c.notes
    ])
    const csv = [hdr,...rows].map(r=>r.map(v=>`"${v||''}"`).join(',')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv],{type:'text/csv'}))
    a.download='onboarding.csv'; a.click()
  }

  const filtered = candidates.filter(c => {
    const s = search.toLowerCase()
    return (!s || c.name.toLowerCase().includes(s) || c.email.toLowerCase().includes(s) || c.role.toLowerCase().includes(s))
      && (filterStatus === 'ALL' || c.status === filterStatus)
      && (filterDept === 'ALL' || c.department === filterDept)
  })

  const stats = {
    total:       candidates.length,
    joined:      candidates.filter(c=>c.status==='JOINED').length,
    pending:     candidates.filter(c=>c.status==='PENDING').length,
    comingLater: candidates.filter(c=>c.status==='COMING_LATER').length,
    notJoining:  candidates.filter(c=>c.status==='NOT_JOINING').length,
    inProgress:  candidates.filter(c=>c.status==='IN_PROGRESS').length,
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
          <p className="text-sm text-gray-500 dark:text-gray-400 ml-10">Track new joiners — visible to all HR staff in real-time.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={fetchCandidates} disabled={loading} className="gap-2">
            <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
            {loading ? 'Loading…' : 'Refresh'}
          </Button>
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
          { label:'Total',        value:stats.total,       cls:'bg-gray-50 dark:bg-gray-800 border-gray-200',         val:'text-gray-900 dark:text-white' },
          { label:'Joined',       value:stats.joined,      cls:'bg-green-50 dark:bg-green-900/20 border-green-200',   val:'text-green-700' },
          { label:'Pending',      value:stats.pending,     cls:'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200',val:'text-yellow-700' },
          { label:'Coming Later', value:stats.comingLater, cls:'bg-blue-50 dark:bg-blue-900/20 border-blue-200',      val:'text-blue-700' },
          { label:'In Progress',  value:stats.inProgress,  cls:'bg-orange-50 dark:bg-orange-900/20 border-orange-200',val:'text-orange-700' },
          { label:'Not Joining',  value:stats.notJoining,  cls:'bg-red-50 dark:bg-red-900/20 border-red-200',         val:'text-red-600' },
        ].map(s => (
          <div key={s.label} className={cn('rounded-xl border p-3 text-center', s.cls)}>
            <p className={cn('text-2xl font-bold', s.val)}>{s.value}</p>
            <p className="text-[11px] text-gray-500 font-medium mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Error / import msg */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-600 text-sm px-4 py-3 rounded-xl flex items-start gap-2">
          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <div>
            <p className="font-medium">{error}</p>
            {error.includes('SQL migration') && (
              <p className="text-xs mt-1 text-red-500">Run <code className="bg-red-100 px-1 rounded">onboarding-table.sql</code> in Supabase SQL editor.</p>
            )}
          </div>
        </div>
      )}
      {importMsg && (
        <div className={cn('text-sm px-4 py-2 rounded-xl border flex items-center gap-2',
          importMsg.startsWith('✅') ? 'bg-green-50 border-green-200 text-green-700' : 'bg-red-50 border-red-200 text-red-600')}>
          {importMsg}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search name, email, role…" className="pl-9 h-9" />
        </div>
        <select value={filterStatus} onChange={e=>setFilterStatus(e.target.value as any)}
          className="h-9 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg px-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400">
          <option value="ALL">All Status</option>
          {(Object.keys(STATUS_CFG) as OnboardStatus[]).map(k => <option key={k} value={k}>{STATUS_CFG[k].label}</option>)}
        </select>
        <select value={filterDept} onChange={e=>setFilterDept(e.target.value)}
          className="h-9 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg px-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400">
          <option value="ALL">All Departments</option>
          {DEPT_OPTIONS.map(d=><option key={d} value={d}>{d}</option>)}
        </select>
        {(search||filterStatus!=='ALL'||filterDept!=='ALL') && (
          <button onClick={()=>{setSearch('');setFilterStatus('ALL');setFilterDept('ALL')}} className="text-xs text-gray-400 hover:text-red-500 flex items-center gap-1">
            <X className="w-3.5 h-3.5"/>Clear
          </button>
        )}
      </div>

      {/* CSV hint */}
      <p className="text-xs text-gray-400 flex items-center gap-1.5">
        <FileText className="w-3.5 h-3.5"/>
        CSV columns: <span className="font-mono bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded text-gray-600 text-[11px]">name, email, phone, role, department, location, employment_type, salary, joining_date, notes</span>
      </p>

      {/* List */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <RefreshCw className="w-7 h-7 animate-spin text-orange-500" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-gray-900 border border-dashed border-gray-200 dark:border-gray-700 rounded-2xl">
          <BadgeCheck className="w-12 h-12 mx-auto mb-3 text-gray-200"/>
          <p className="text-sm text-gray-500">No candidates found.</p>
          <p className="text-xs text-gray-400 mt-1">Add manually or import from CSV.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(c => {
            const scfg = STATUS_CFG[c.status]
            const SI   = scfg.icon
            const isExp = expandedId === c.id
            const checkDone  = Object.values(c.checklist||{}).filter(Boolean).length
            const checkTotal = CHECKLIST_ITEMS.length
            const checkPct   = Math.round((checkDone/checkTotal)*100)
            return (
              <div key={c.id} className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl shadow-sm overflow-hidden hover:shadow-md transition-shadow">
                <div className="flex items-center gap-3 p-4">
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center flex-shrink-0 shadow-sm">
                    <span className="text-white font-bold text-sm">{c.name.split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase()}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-sm text-gray-900 dark:text-white">{c.name}</p>
                      <Badge className={cn('text-[10px] border px-2 py-0.5',scfg.cls)}>
                        <SI className="w-2.5 h-2.5 mr-1"/>{scfg.label}
                      </Badge>
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5 flex items-center gap-3 flex-wrap">
                      {c.role       && <span className="flex items-center gap-1"><Briefcase className="w-3 h-3"/>{c.role}</span>}
                      {c.department && <span className="flex items-center gap-1"><Building2 className="w-3 h-3"/>{c.department}</span>}
                      {c.joining_date && <span className="flex items-center gap-1"><Calendar className="w-3 h-3"/>Joining: {fmtDate(c.joining_date)}</span>}
                    </p>
                  </div>
                  {/* Circular progress */}
                  <div className="hidden sm:flex flex-col items-center gap-0.5 flex-shrink-0">
                    <div className="w-12 h-12 relative">
                      <svg className="w-12 h-12 -rotate-90" viewBox="0 0 36 36">
                        <circle cx="18" cy="18" r="15" fill="none" stroke="#f3f4f6" strokeWidth="3"/>
                        <circle cx="18" cy="18" r="15" fill="none" stroke={checkPct===100?"#22c55e":"#f97316"} strokeWidth="3"
                          strokeDasharray={`${checkPct*0.942} 94.2`} strokeLinecap="round"/>
                      </svg>
                      <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-gray-700">{checkPct}%</span>
                    </div>
                    <span className="text-[9px] text-gray-400">Checklist</span>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button onClick={()=>openEdit(c)} className="p-1.5 text-gray-400 hover:text-blue-500 rounded-lg hover:bg-blue-50 transition-colors"><Pencil className="w-4 h-4"/></button>
                    <button onClick={()=>handleDelete(c.id)} className="p-1.5 text-gray-400 hover:text-red-500 rounded-lg hover:bg-red-50 transition-colors"><Trash2 className="w-4 h-4"/></button>
                    <button onClick={()=>setExpandedId(isExp?null:c.id)} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition-colors">
                      {isExp?<ChevronUp className="w-4 h-4"/>:<ChevronDown className="w-4 h-4"/>}
                    </button>
                  </div>
                </div>
                {isExp && (
                  <div className="border-t border-gray-100 dark:border-gray-800 p-4 space-y-5">
                    {/* Status buttons */}
                    <div>
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Update Status</p>
                      <div className="flex flex-wrap gap-2">
                        {(Object.keys(STATUS_CFG) as OnboardStatus[]).map(s=>(
                          <button key={s} onClick={()=>updateStatus(c.id,s)}
                            className={cn('px-3 py-1.5 rounded-lg text-xs font-medium border transition-all',
                              c.status===s ? STATUS_CFG[s].cls+' shadow-sm' : 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-500 hover:border-orange-300 hover:text-orange-600')}>
                            {STATUS_CFG[s].label}
                          </button>
                        ))}
                      </div>
                    </div>
                    {/* Info grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                      {[
                        {icon:Mail,     label:'Email',        val:c.email},
                        {icon:Phone,    label:'Phone',        val:c.phone},
                        {icon:MapPin,   label:'Location',     val:c.location},
                        {icon:Hash,     label:'Emp Type',     val:c.employment_type},
                        {icon:Briefcase,label:'Salary / CTC', val:c.salary?`₹${c.salary}`:'—'},
                        {icon:Calendar, label:'Offer Sent',   val:fmtDate(c.offer_sent_date)},
                        {icon:Calendar, label:'Joining Date', val:fmtDate(c.joining_date)},
                        {icon:FileText, label:'Notes',        val:c.notes||'—'},
                      ].map(({icon:Icon,label,val})=>(
                        <div key={label} className="bg-gray-50 dark:bg-gray-800 rounded-xl p-3">
                          <p className="text-[10px] text-gray-400 font-medium uppercase flex items-center gap-1 mb-1"><Icon className="w-3 h-3"/>{label}</p>
                          <p className="text-xs font-semibold text-gray-800 dark:text-gray-200 break-all">{val||'—'}</p>
                        </div>
                      ))}
                    </div>
                    {/* Checklist */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide flex items-center gap-1"><CheckSquare className="w-3.5 h-3.5"/>Onboarding Checklist</p>
                        <span className="text-xs font-bold text-gray-600">{checkDone}/{checkTotal} done</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {CHECKLIST_ITEMS.map(item=>(
                          <button key={item} onClick={()=>toggleChecklist(c.id,item,c.checklist||{})}
                            className={cn('flex items-center gap-2 px-3 py-2 rounded-xl border text-left transition-all text-xs',
                              (c.checklist||{})[item]
                                ? 'bg-green-50 border-green-200 text-green-700 dark:bg-green-900/20 dark:border-green-800'
                                : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-600 hover:border-orange-300')}>
                            <div className={cn('w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0',
                              (c.checklist||{})[item]?'bg-green-500 border-green-500':'border-gray-300')}>
                              {(c.checklist||{})[item] && <CheckCircle2 className="w-3 h-3 text-white"/>}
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

      {/* Add/Edit Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={()=>setShowForm(false)}/>
          <div className="relative bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-orange-500"/>
                {editingId ? 'Edit Candidate' : 'Add New Candidate'}
              </h2>
              <button onClick={()=>setShowForm(false)} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5"/></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {([
                {label:'Full Name *', key:'name',  placeholder:'e.g. Rahul Sharma'},
                {label:'Email',       key:'email', placeholder:'rahul@example.com'},
                {label:'Phone',       key:'phone', placeholder:'+91 9876543210'},
                {label:'Location',    key:'location', placeholder:'Hyderabad'},
                {label:'Salary/CTC',  key:'salary', placeholder:'30000'},
              ] as {label:string;key:string;placeholder:string}[]).map(({label,key,placeholder})=>(
                <div key={key}>
                  <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1.5 block">{label}</label>
                  <Input value={(form as any)[key]} onChange={e=>setForm(f=>({...f,[key]:e.target.value}))} placeholder={placeholder} className="h-9"/>
                </div>
              ))}
              <div>
                <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1.5 block">Role / Position</label>
                <select value={form.role} onChange={e=>setForm(f=>({...f,role:e.target.value}))}
                  className="w-full h-9 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400">
                  <option value="">Select role</option>
                  {ROLE_OPTIONS.map(r=><option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1.5 block">Department</label>
                <select value={form.department} onChange={e=>setForm(f=>({...f,department:e.target.value}))}
                  className="w-full h-9 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400">
                  <option value="">Select dept</option>
                  {DEPT_OPTIONS.map(d=><option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1.5 block">Employment Type</label>
                <select value={form.employment_type} onChange={e=>setForm(f=>({...f,employment_type:e.target.value}))}
                  className="w-full h-9 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400">
                  {EMP_TYPES.map(t=><option key={t} value={t}>{t.replace('_',' ')}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1.5 block">Joining Date</label>
                <Input type="date" value={form.joining_date} onChange={e=>setForm(f=>({...f,joining_date:e.target.value}))} className="h-9"/>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1.5 block">Offer Sent Date</label>
                <Input type="date" value={form.offer_sent_date} onChange={e=>setForm(f=>({...f,offer_sent_date:e.target.value}))} className="h-9"/>
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1.5 block">Notes</label>
                <textarea value={form.notes} onChange={e=>setForm(f=>({...f,notes:e.target.value}))} rows={2} placeholder="Any remarks…"
                  className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 resize-none"/>
              </div>
            </div>
            <div className="flex gap-3 mt-5">
              <Button variant="outline" className="flex-1" onClick={()=>setShowForm(false)}>Cancel</Button>
              <Button className="flex-1 bg-orange-500 hover:bg-orange-600 text-white gap-2" onClick={handleSave} disabled={saving||!form.name.trim()}>
                {saving?<RefreshCw className="w-4 h-4 animate-spin"/>:<CheckCircle2 className="w-4 h-4"/>}
                {editingId?'Save Changes':'Add Candidate'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
