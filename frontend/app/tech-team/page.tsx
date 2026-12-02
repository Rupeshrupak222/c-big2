"use client"

import React, { useState, useEffect, useCallback } from 'react'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import {
  Search, Monitor, Mail, Phone, Code, Database, Palette,
  Server, Shield, Globe, CheckCircle2, Clock, AlertCircle,
  ExternalLink, Users, Zap, GitBranch, Layout, Smartphone,
  Lock, FileText, TrendingUp, Send, Trash2, ChevronDown,
  ChevronUp, CalendarDays, RefreshCw, MessageSquare, Plus,
  Camera, ImagePlus, X, Image, Pencil, Flag, Edit2, Eye,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { getAuthRole } from '@/lib/auth'
import { getProfile } from '@/lib/profile-store'
import { createClient } from '@/lib/supabase/client'
import { apiUrl } from '@/lib/api-base'
import { io as socketIO } from 'socket.io-client'
import { Modal } from '@/components/ui/modal'
import { AdyapanLoader } from '@/components/ui/adyapan-loader'
import { toast } from '@/components/ui/toast'
import { sanitizeErrorMessage } from '@/lib/api-error'

// ─── Types ───────────────────────────────────────────────────────────────────
interface Reply { by: string; text: string; at: string }
type TechTab = 'updates' | 'assign' | 'projects' | 'team' | 'messages'
interface WorkUpdate {
  id: string; email: string; name: string; update_text: string
  project: string; status: string; work_date: string; created_at: string
  progress?: number; replies?: Reply[]
  // photo_url: legacy single photo (string). photo_urls: new multi-photo (string[]).
  photo_url?: string | null
  photo_urls?: string[] | null
  progress_photo_url?: string | null
  submitted_for_review?: boolean | null
}
/** Returns all photo URLs for a WorkUpdate, merging legacy + new array fields */
function getPhotoUrls(u: WorkUpdate): string[] {
  const urls: string[] = []

  // photo_urls: proper jsonb array column (if it exists)
  if (u.photo_urls && Array.isArray(u.photo_urls)) {
    urls.push(...u.photo_urls.filter(Boolean))
  }

  // photo_url: may be a plain URL string OR a JSON array string we encoded as fallback
  if (u.photo_url) {
    if (u.photo_url.startsWith('[')) {
      // JSON-encoded array stored in the text column (no-migration fallback)
      try {
        const arr = JSON.parse(u.photo_url) as string[]
        if (Array.isArray(arr)) {
          arr.filter(Boolean).forEach(url => { if (!urls.includes(url)) urls.push(url) })
        }
      } catch { /* ignore malformed */ }
    } else {
      // Plain URL — add if not already present
      if (!urls.includes(u.photo_url)) urls.push(u.photo_url)
    }
  }

  return urls
}

/** Inline photo grid for update cards (avoids IIFE in JSX) */
function PhotoGrid({ u, label }: { u: WorkUpdate; label?: string }) {
  const photos = getPhotoUrls(u)
  if (photos.length === 0) return null
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {photos.map((photoUrl, idx) => (
        <a key={idx} href={photoUrl} target="_blank" rel="noopener noreferrer" className="group relative inline-block">
          <img src={photoUrl} alt="Work photo" className="h-24 w-auto max-w-[160px] rounded-lg border border-gray-200 dark:border-gray-700 object-cover shadow-sm group-hover:opacity-90 transition-opacity" />
          {photos.length > 1 && <span className="absolute bottom-1 left-1 bg-black/50 text-white text-[9px] px-1 rounded">{idx + 1}</span>}
        </a>
      ))}
      <p className="w-full text-[10px] text-gray-400 flex items-center gap-1 mt-0.5">
        <span>🖼</span> {label || 'Work proof'}{photos.length > 1 ? ` · ${photos.length} photos` : ''}
      </p>
    </div>
  )
}

/** Photo grid for assign tab (orange border for leader reference) */
function AssignPhotoGrid({ u }: { u: WorkUpdate }) {
  const photos = getPhotoUrls(u)
  if (photos.length === 0) return null
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {photos.map((photoUrl, idx) => (
        <a key={idx} href={photoUrl} target="_blank" rel="noopener noreferrer" className="inline-block">
          <img src={photoUrl} alt="Reference" className="h-24 w-auto max-w-[160px] rounded-lg border border-orange-200 object-cover shadow-sm hover:opacity-90 transition-opacity" />
        </a>
      ))}
      <p className="w-full text-[10px] text-orange-600 flex items-center gap-1 mt-0.5">
        <span>🖼</span> Reference image{photos.length > 1 ? `s (${photos.length})` : ''} (by leader)
      </p>
    </div>
  )
}
interface TechMember {
  id: string; name: string; role: string; email: string
  phone: string; skills: string[]; status: 'active'|'on-leave'; joinedAt: string
}
interface Project {
  id: string; name: string; description: string
  status: 'live'|'in-progress'|'planning'; url?: string; tech: string[]; progress: number
}

// ─── Static Data ─────────────────────────────────────────────────────────────
const TECH_TEAM: TechMember[] = [
  { id:'tl-1', name:'Rupesh Kumar Rupak', role:'Tech Team Leader', email:'rupeshrupak@adyapan.com', phone:'8292244709', skills:['React','Node.js','Firebase','Supabase','Flutter'], status:'active', joinedAt:'2026-03-09' },
  { id:'tm-1', name:'Vinay Kumar',        role:'Software Developer Intern', email:'vinaykumar@adyapan.com',    phone:'', skills:['Adyapan.com','AdyapanSchool.com','Adyapan CRM'], status:'active', joinedAt:'2026-03-25' },
  { id:'tm-2', name:'Gulshan Kumar',      role:'App Developer',       email:'gushan76542@gmail.com',     phone:'', skills:['Adyapan App (Android)','Adyapan School App (Android)'], status:'active', joinedAt:'2026-03-25' },
  { id:'tm-3', name:'Kapish Bagde',       role:'Java Developer',       email:'kapish@adyapan.com',        phone:'', skills:['Adyapan App (iOS)','Adyapan School App (iOS)'],         status:'active', joinedAt:'2026-02-15' },
  { id:'tm-5', name:'Saimani',            role:'Cyber Security',      email:'sathyamani@adyapan.com',    phone:'', skills:['Security Features for All Projects'],                    status:'active', joinedAt:'2024-03-01' },

  { id:'tm-6', name:'Chello Sailesh Sai', role:'Software Developer',  email:'saileshsai@adyapan.com',    phone:'', skills:['Adyapan CRM','Certificates'],                        status:'active', joinedAt:'2026-03-25' },

  { id:'tm-7', name:'Jagadeesh Babu',     role:'Full Stack Developer',email:'jagadeeshbabu@adyapan.com', phone:'', skills:['Adyapan.com','AdyapanSchool.com','Adyapan CRM'],         status:'active', joinedAt:'2026-03-25' },
  { id:'tm-8', name:'Poojitha Kunchala',  role:'Data Analyst Intern',   email:'poojitha@adyapan.com',      phone:'', skills:['Data Analysis','Tech'],                                  status:'active', joinedAt:'2026-01-19' },
  { id:'tm-9', name:'Meet Patle',         role:'UI Designer',           email:'meetpatle@adyapan.com',     phone:'', skills:['Adyapan.com','CRM'],                                     status:'active', joinedAt:'2026-03-30' },
  { id:'tm-10',name:'Shweta Yadav',       role:'AI Engineer Intern',    email:'shwetayadav@adyapan.com',   phone:'', skills:['Tech','AI'],                                             status:'active', joinedAt:'2026-06-18' },
  { id:'tm-11',name:'Ritesh Kumar',       role:'Full Stack Intern',     email:'riteshkumar@adyapan.com',   phone:'', skills:['Full Stack','Web Development'],                          status:'active', joinedAt:'2026-06-25' },
  { id:'tm-12',name:'Rishu Kumar',        role:'Full Stack Intern',     email:'rishukumar@adyapan.com',    phone:'', skills:['Full Stack','Web Development'],                          status:'active', joinedAt:'2026-06-25' },
]

const PROJECTS: Project[] = [
  { id:'p-1', name:'Adyapan CRM',                description:'Internal CRM for leads, sales, HR.', status:'in-progress', tech:['Next.js','Node.js','Supabase','Prisma'], progress:75  },
  { id:'p-2', name:'Adyapan.com',                description:'Main marketing and course platform.',  status:'live', url:'https://adyapan.com', tech:['Next.js','Tailwind CSS'], progress:100 },
  { id:'p-3', name:'AdyapanSchool.com',           description:'School management platform.',          status:'live', url:'https://adyapanschool.com', tech:['Next.js','Node.js','PostgreSQL'], progress:100 },
  { id:'p-4', name:'Adyapan App (Android)',       description:'Employee/Student app for Android.',    status:'live', tech:['Flutter','Firebase'], progress:100 },
  { id:'p-5', name:'Adyapan School App (Android)',description:'School app for Android.',              status:'in-progress', tech:['Flutter','Firebase'], progress:80 },
  { id:'p-6', name:'Adyapan App (iOS)',           description:'Employee/Student app for iOS.',        status:'in-progress', tech:['Flutter','Firebase'], progress:65 },
  { id:'p-7', name:'Adyapan School App (iOS)',    description:'School app for iOS.',                  status:'in-progress', tech:['Flutter','Firebase'], progress:75 },
]
const PROJECT_NAMES = [...PROJECTS.map(p => p.name), 'General', 'Other']
const LEADER_EMAIL = 'rupeshrupak@adyapan.com'

// ─── Config ──────────────────────────────────────────────────────────────────
const ROLE_ICONS: Record<string, React.ElementType> = {
  'Tech Team Leader': Shield, 'Software Developer (Team Leader)': Shield, 'Full Stack Developer': Code,
  'Frontend Developer': Layout, 'App Developer': Smartphone,
  'Cyber Security': Lock, 'Documentation': FileText, 'Backend Developer': Server,
  'Database Admin': Database, 'UI/UX Designer': Palette,
}
const STATUS_CFG: Record<string,{label:string;cls:string;icon:React.ElementType}> = {
  live:          { label:'Live',        cls:'bg-green-100 text-green-700',  icon:CheckCircle2 },
  'in-progress': { label:'In Progress', cls:'bg-blue-100 text-blue-700',    icon:Clock },
  planning:      { label:'Planning',    cls:'bg-yellow-100 text-yellow-700', icon:AlertCircle },
}
const UPDATE_STATUS: Record<string,{label:string;cls:string}> = {
  completed:     { label:'Completed',   cls:'bg-green-100 text-green-700' },
  'in-progress': { label:'In Progress', cls:'bg-blue-100 text-blue-700' },
  blocked:       { label:'Blocked',     cls:'bg-red-100 text-red-700' },
}
const PROJECT_ICONS: Record<string, React.ElementType> = {
  'Adyapan CRM': TrendingUp, 'Adyapan.com': Globe, 'AdyapanSchool.com': Database,
  'Adyapan App (Android)': Smartphone, 'Adyapan School App (Android)': Smartphone,
  'Adyapan App (iOS)': Smartphone, 'Adyapan School App (iOS)': Smartphone,
}
function today() { return new Date().toISOString().slice(0, 10) }
function fmtDate(d: string) { return new Date(d).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}) }
function fmtTime(d: string) { return new Date(d).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'}) }

/** Extract clean task text from assigned update (strips the [ASSIGNED BY LEADER...] prefix) */
function getTaskText(text: string): string {
  return text.replace(/^\[ASSIGNED BY LEADER[^\]]*\]\s*/, '')
}
/** Extract assigner name from update_text prefix, returns null if not assigned */
function getAssignedBy(text: string): string | null {
  const match = text.match(/^\[ASSIGNED BY LEADER:([^\]]+)\]/)
  if (match) return match[1]
  if (text.startsWith('[ASSIGNED BY LEADER]')) return 'Leader'
  return null
}

// ─── Component ───────────────────────────────────────────────────────────────
export default function TechTeamPage() {
  const role = getAuthRole() as any
  const [profile, setProfile] = useState<{ name: string; email: string } | null>(null)
  const [greeting, setGreeting] = useState('Good day')
  const [activeTab, setActiveTab] = useState<TechTab>(() => {
    const t = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('tab') : null
    if (t === 'assign' || t === 'projects' || t === 'team' || t === 'messages') return t
    return 'updates'
  })
  const [selectedDate, setSelectedDate] = useState(today())

  // Update form
  const [updateText, setUpdateText] = useState('')
  const [updateProject, setUpdateProject] = useState('Adyapan CRM')
  const [updateStatus, setUpdateStatus] = useState('in-progress')
  const [submitting, setSubmitting] = useState(false)
  // Photo upload — member submit (mandatory, supports multiple)
  const [updatePhotos, setUpdatePhotos] = useState<File[]>([])
  const [updatePhotoPreviews, setUpdatePhotoPreviews] = useState<string[]>([])
  const [uploadingPhoto, setUploadingPhoto] = useState(false)

  // Assign work form (leader only)
  const [assignTo, setAssignTo] = useState('')
  const [assignText, setAssignText] = useState('')
  const [assignProject, setAssignProject] = useState('Adyapan CRM')
  const [assigning, setAssigning] = useState(false)
  const [customAssignTo, setCustomAssignTo] = useState('')
  // Photo upload — leader assign (optional, supports multiple)
  const [assignPhotos, setAssignPhotos] = useState<File[]>([])
  const [assignPhotoPreviews, setAssignPhotoPreviews] = useState<string[]>([])

  // Error/success feedback
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null)
  const [assignError, setAssignError] = useState<string | null>(null)
  const [assignSuccess, setAssignSuccess] = useState<string | null>(null)

  // Direct messages state
  const [msgTo, setMsgTo] = useState('')
  const [msgText, setMsgText] = useState('')
  const [sendingMsg, setSendingMsg] = useState(false)
  const [msgError, setMsgError] = useState<string | null>(null)
  const [msgSuccess, setMsgSuccess] = useState<string | null>(null)
  const [myMessages, setMyMessages] = useState<any[]>([])
  const [sentMessages, setSentMessages] = useState<any[]>([])
  const [loadingMsgs, setLoadingMsgs] = useState(false)

  // Private Messaging Module enhancements
  const [dbTeamMembers, setDbTeamMembers] = useState<any[]>([])
  const [memberSearchQuery, setMemberSearchQuery] = useState('')
  const [chatOpen, setChatOpen] = useState(false)
  const [openChatPartner, setOpenChatPartner] = useState<{ id: string; name: string; email: string } | null>(null)
  const [activeConversation, setActiveConversation] = useState<any[]>([])
  const [loadingChat, setLoadingChat] = useState(false)
  const [chatInputText, setChatInputText] = useState('')
  const [sendingChatMsg, setSendingChatMsg] = useState(false)
  const messagesEndRef = React.useRef<HTMLDivElement>(null)
  const socketRef = React.useRef<any>(null)

  function getSocketUrl() {
    if (typeof window === 'undefined') return ''
    const apiBase = process.env.NEXT_PUBLIC_API_URL
    if (apiBase) {
      return apiBase.replace(/\/+$/, '')
    }
    return `${window.location.protocol}//${window.location.hostname}:4000`
  }


  // Data
  const [updates, setUpdates] = useState<WorkUpdate[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedMember, setExpandedMember] = useState<string|null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedMember, setSelectedMember] = useState<TechMember|null>(null)
  const [rolePopup, setRolePopup] = useState<string|null>(null)
  const [addProjectOpen, setAddProjectOpen] = useState(false)
  const [newProject, setNewProject] = useState({ name: '', description: '', status: 'in-progress', progress: '0', tech: '', url: '' })
  const [customProjects, setCustomProjects] = useState<Project[]>([])
  // Edit project modal
  const [editProjectOpen, setEditProjectOpen] = useState(false)
  const [editingProject, setEditingProject] = useState<Project | null>(null)
  const [editProjectData, setEditProjectData] = useState({ progress: '0', status: 'in-progress', note: '' })
  const [savingProject, setSavingProject] = useState(false)

  // Delete project modals
  const [deleteProjectOpen, setDeleteProjectOpen] = useState(false)
  const [deleteVerifyOpen, setDeleteVerifyOpen] = useState(false)
  const [deletingProject, setDeletingProject] = useState<Project | null>(null)
  const [deleteConfirmText, setDeleteConfirmText] = useState('')
  const [deletingInProgress, setDeletingInProgress] = useState(false)

  // Team member management (tech lead only)
  const [teamMembers, setTeamMembers] = useState<TechMember[]>(TECH_TEAM)
  const [addMemberOpen, setAddMemberOpen] = useState(false)
  const [editMemberOpen, setEditMemberOpen] = useState(false)
  const [deleteMemberOpen, setDeleteMemberOpen] = useState(false)
  const [memberForm, setMemberForm] = useState({ name: '', role: '', email: '', phone: '', skills: '', joinedAt: '' })
  const [editingMember, setEditingMember] = useState<TechMember | null>(null)
  const [projectSaveMsg, setProjectSaveMsg] = useState<string | null>(null)

  const [projectOverrides, setProjectOverrides] = useState<Record<string, { progress: number; status: string }>>(() => {
    try {
      if (typeof window !== 'undefined') {
        return JSON.parse(localStorage.getItem('tech_project_overrides') || '{}')
      }
    } catch {}
    return {}
  })

  // Merge static PROJECTS with customProjects and apply local storage overrides
  const mergedProjects = (() => {
    // Filter out custom projects that have the same name as a static project to prevent duplicates
    const filteredCustom = customProjects.filter(cp => 
      !PROJECTS.some(sp => sp.name.toLowerCase() === cp.name.toLowerCase())
    )
    
    // Merge and apply overrides
    return [...PROJECTS, ...filteredCustom]
      .map(p => {
        const override = projectOverrides[p.id]
        return override
          ? { ...p, progress: override.progress, status: override.status as typeof p.status }
          : p
      })
      .filter(p => (p.status as string) !== 'deleted')
  })()

  const projectNames = React.useMemo(() => {
    return [...PROJECTS.map(p => p.name), ...customProjects.map(p => p.name), 'General', 'Other']
  }, [customProjects])

  useEffect(() => {
    const p = getProfile()
    let name = p.name || ''
    let email = p.email || ''

    // For non-tech roles (admin/HR viewing the page), use their own profile directly
    if (role === 'admin' || role === 'superadmin' || role === 'hr') {
      const adminProfile = localStorage.getItem('crm_profile_admin')
      if (adminProfile) {
        try {
          const parsed = JSON.parse(adminProfile)
          if (parsed.name) name = parsed.name
          if (parsed.email) email = parsed.email
        } catch {}
      }
      if (!name) name = role === 'hr' ? 'HR Manager' : 'Admin'
      setProfile({ name, email })
      const h = new Date().getHours()
      setGreeting(h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening')
      return
    }

    // Tech role — read tech-specific profile
    const savedName = localStorage.getItem('crm_profile_tech')
    if (savedName) {
      try {
        const parsed = JSON.parse(savedName)
        if (parsed.name) name = parsed.name
        if (parsed.email) email = parsed.email
      } catch {}
    }
    if (!name) name = 'Tech Member'
    setProfile({ name, email })
    const h = new Date().getHours()
    setGreeting(h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening')
  }, [])

  // Role detection — support the legacy TECH response for the lead account without
  // allowing an Admin who shares that email to receive the leader-only controls.
  const isLeader = role === 'tech_lead' || (role === 'tech' && profile?.email === LEADER_EMAIL)
  const isAdmin = role === 'admin' || role === 'hr' || role === 'superadmin'
  const isTech = role === 'tech' && !isLeader
  const canSeeAll = isLeader || isAdmin

  // Stable refs so fetchUpdates / realtime useEffects don't re-run on every render
  const profileEmailRef = React.useRef(profile?.email ?? '')
  const isTechRef = React.useRef(isTech)
  const canSeeAllRef = React.useRef(canSeeAll)
  React.useEffect(() => { profileEmailRef.current = profile?.email ?? '' }, [profile?.email])
  React.useEffect(() => { isTechRef.current = isTech }, [isTech])
  React.useEffect(() => { canSeeAllRef.current = canSeeAll }, [canSeeAll])

  const fetchCustomProjects = useCallback(async () => {
    try {
      const token = localStorage.getItem('crm_access_token')
      const sessionId = localStorage.getItem('crm_session_id')
      const queryParams = sessionId ? `?sessionId=${sessionId}` : ''
      const headers: Record<string, string> = {}
      if (token) headers['Authorization'] = `Bearer ${token}`

      const res = await fetch(apiUrl(`/messages/custom-projects${queryParams}`), { headers })
      const data = await res.json()
      if (res.ok && data.success && data.data) {
        const dbProjects = data.data.map((row: any) => {
          let parsedTech: string[] = []
          try {
            parsedTech = Array.isArray(row.tech) ? row.tech : JSON.parse(row.tech || '[]')
          } catch {
            parsedTech = []
          }
          return {
            id: row.id,
            name: row.name,
            description: row.description || '',
            status: row.status as 'live' | 'in-progress' | 'planning',
            progress: Number(row.progress) || 0,
            tech: parsedTech,
            url: row.url || undefined
          }
        })
        setCustomProjects(dbProjects)
        localStorage.setItem('tech_custom_projects', JSON.stringify(dbProjects))
      }
    } catch (e) {
      console.error('fetchCustomProjects exception:', e)
    }
  }, [])

  const fetchProjectOverrides = useCallback(async () => {
    try {
      const token = localStorage.getItem('crm_access_token')
      const sessionId = localStorage.getItem('crm_session_id')
      const queryParams = sessionId ? `?sessionId=${sessionId}` : ''
      const headers: Record<string, string> = {}
      if (token) headers['Authorization'] = `Bearer ${token}`

      const res = await fetch(apiUrl(`/messages/project-overrides${queryParams}`), { headers })
      const data = await res.json()
      
      if (res.ok && data.success && data.data) {
        const overrides: Record<string, { progress: number; status: string }> = {}
        data.data.forEach((row: any) => {
          if (row.project) {
            const project = PROJECTS.find(p => p.name.toLowerCase() === row.project.toLowerCase())
            const projectId = project ? project.id : `custom-${row.project.replace(/[^a-z0-9]/gi, '-').toLowerCase()}`
            overrides[projectId] = { progress: row.progress, status: row.status }
          }
        })

        setProjectOverrides(overrides)
        localStorage.setItem('tech_project_overrides', JSON.stringify(overrides))
      }
    } catch (e) {
      console.error('fetchProjectOverrides exception:', e)
    }
  }, [])

  const fetchUpdates = useCallback(async () => {
    if (!profileEmailRef.current && !canSeeAllRef.current) return
    setLoading(true)
    try {
      const token = localStorage.getItem('crm_access_token')
      const sessionId = localStorage.getItem('crm_session_id')
      const queryParams = sessionId ? `?sessionId=${sessionId}` : ''
      const headers: Record<string, string> = {}
      if (token) headers['Authorization'] = `Bearer ${token}`

      const res = await fetch(apiUrl(`/messages/tech-updates?date=${selectedDate}${queryParams}`), { headers })
      const data = await res.json()
      if (res.ok && data.success && data.data) {
        setUpdates(data.data as WorkUpdate[])
      } else {
        console.error('fetchUpdates error:', data.message)
      }
    } catch (e) {
      console.error('fetchUpdates exception:', e)
    } finally {
      setLoading(false)
    }
  }, [selectedDate]) // only re-create when date changes

  // Trigger fetch when profile first loads or date changes
  useEffect(() => {
    if (profile && (profile.email || canSeeAll)) {
      fetchUpdates()
      fetchProjectOverrides()
      fetchCustomProjects()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchUpdates, fetchProjectOverrides, fetchCustomProjects, profile?.email, canSeeAll])


  // Load custom projects from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('tech_custom_projects')
      if (saved) setCustomProjects(JSON.parse(saved))
    } catch {}
  }, [])

  // Fetch inbox + sent messages
  const fetchMessages = useCallback(async () => {
    if (!profile?.email) return
    setLoadingMsgs(true)
    try {
      const token = localStorage.getItem('crm_access_token')
      const sessionId = localStorage.getItem('crm_session_id')
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      }
      if (token) headers['Authorization'] = `Bearer ${token}`

      const queryParams = sessionId ? `?sessionId=${sessionId}` : ''
      const [inboxRes, sentRes] = await Promise.all([
        fetch(apiUrl(`/messages/inbox${queryParams}`), { headers }),
        fetch(apiUrl(`/messages/sent${queryParams}`), { headers })
      ])

      const inboxData = await inboxRes.json()
      const sentData = await sentRes.json()

      setMyMessages(Array.isArray(inboxData) ? inboxData : [])
      setSentMessages(Array.isArray(sentData) ? sentData : [])
    } catch (e) {
      console.error('[fetchMessages] error:', e)
    } finally {
      setLoadingMsgs(false)
    }
  }, [profile?.email])

  // Load team members
  const loadMembers = useCallback(async () => {
    if (!profile?.email) return
    try {
      const token = localStorage.getItem('crm_access_token')
      const sessionId = localStorage.getItem('crm_session_id')
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (token) headers['Authorization'] = `Bearer ${token}`

      const queryParams = sessionId ? `?sessionId=${sessionId}` : ''
      const res = await fetch(apiUrl(`/team/members${queryParams}`), { headers })
      const data = await res.json()
      if (res.ok && Array.isArray(data)) {
        setDbTeamMembers(data)
      }
    } catch (err) {
      console.error('Failed to load team members:', err)
    }
  }, [profile?.email])

  // Load team members on mount
  useEffect(() => {
    loadMembers()
  }, [loadMembers])

  // Connect to Socket.io and handle real-time events
  useEffect(() => {
    if (!profile?.email || dbTeamMembers.length === 0) return

    const user = dbTeamMembers.find(m => m.email.toLowerCase() === profile.email.toLowerCase())
    const userId = user?.id || profile.email

    const socketUrl = getSocketUrl()
    const socket = socketIO(socketUrl, {
      transports: ['websocket', 'polling'],
      auth: {
        token: localStorage.getItem('crm_access_token') || ''
      }
    })
    socketRef.current = socket

    socket.on('connect', () => {
      console.log('[Socket.IO] Connected to messaging server')
      if (userId) socket.emit('join', userId)
    })

    socket.on('tech_update_changed', () => {
      fetchUpdates()
      fetchProjectOverrides()
      fetchCustomProjects()
    })

    socket.on('connect_error', (err: any) => {
      console.warn('[Socket.IO] Connection error, falling back to polling:', err.message)
    })

    socket.on('receive_message', (newMsg: any) => {
      fetchMessages()

      setOpenChatPartner(currentPartner => {
        if (currentPartner && currentPartner.id === newMsg.senderId) {
          setActiveConversation(prev => {
            if (prev.some(m => m.id === newMsg.id)) return prev
            return [...prev, newMsg]
          })
           // Mark single message as read
          const token = localStorage.getItem('crm_access_token')
          const sessionId = localStorage.getItem('crm_session_id')
          const queryParams = sessionId ? `?sessionId=${sessionId}` : ''
          fetch(apiUrl(`/messages/read/${newMsg.id}${queryParams}`), {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`
            }
          })
            .then(() => {
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('messages-read'))
              }
            })
            .catch(console.error)
        }
        return currentPartner
      })
    })

    socket.on('message_read', (updatedMsg: any) => {
      setActiveConversation(prev => prev.map(m => m.id === updatedMsg.id ? { ...m, isRead: true } : m))
    })

    // Fallback: poll for new messages every 5 seconds when chat is open
    const pollInterval = setInterval(() => {
      setOpenChatPartner(currentPartner => {
        if (currentPartner) {
          const token = localStorage.getItem('crm_access_token')
          const sessionId = localStorage.getItem('crm_session_id')
          const headers: Record<string, string> = { 'Content-Type': 'application/json' }
          if (token) headers['Authorization'] = `Bearer ${token}`
          const queryParams = sessionId ? `?sessionId=${sessionId}` : ''
          fetch(apiUrl(`/messages/conversation/${currentPartner.id}${queryParams}`), { headers })
            .then(r => r.json())
            .then(data => {
              if (Array.isArray(data)) {
                setActiveConversation(prev => {
                  if (data.length !== prev.length) return data
                  return prev
                })
              }
            })
            .catch(() => {})
        }
        return currentPartner
      })
    }, 5000)

    return () => {
      socket.disconnect()
      clearInterval(pollInterval)
    }
  }, [profile?.email, dbTeamMembers])

  // Open conversation modal
  const openChat = async (partnerId: string, partnerName: string, partnerEmail: string) => {
    const partner = { id: partnerId, name: partnerName, email: partnerEmail }
    setOpenChatPartner(partner)
    setChatOpen(true)
    
    setLoadingChat(true)
    try {
      const token = localStorage.getItem('crm_access_token')
      const sessionId = localStorage.getItem('crm_session_id')
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (token) headers['Authorization'] = `Bearer ${token}`

      const queryParams = sessionId ? `?sessionId=${sessionId}` : ''
      const res = await fetch(apiUrl(`/messages/conversation/${partnerId}${queryParams}`), { headers })
      const data = await res.json()
      if (res.ok) {
        setActiveConversation(data)
      }

      // Mark all as read from this partner
      await fetch(apiUrl(`/messages/read-all/${partnerId}${queryParams}`), { method: 'PATCH', headers })
      fetchMessages()
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('messages-read'))
      }
    } catch (e) {
      console.error('Failed to load conversation:', e)
    } finally {
      setLoadingChat(false)
    }
  }

  // Send message inside conversation
  const sendChatMessage = async () => {
    if (!openChatPartner || !chatInputText.trim() || !profile) return
    setSendingChatMsg(true)
    try {
      const token = localStorage.getItem('crm_access_token')
      const sessionId = localStorage.getItem('crm_session_id')
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (token) headers['Authorization'] = `Bearer ${token}`

      const queryParams = sessionId ? `?sessionId=${sessionId}` : ''
      const res = await fetch(apiUrl(`/messages/send${queryParams}`), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          receiverId: openChatPartner.id,
          message: chatInputText.trim()
        })
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.message || 'Failed to send')

      setActiveConversation(prev => [...prev, data.message])
      setChatInputText('')
      fetchMessages()
    } catch (e: any) {
      console.error('Failed to send chat message:', e)
    } finally {
      setSendingChatMsg(false)
    }
  }

  // Auto scroll to bottom of chat
  useEffect(() => {
    if (messagesEndRef.current) {
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
      }, 100)
    }
  }, [activeConversation, chatOpen, loadingChat])

  // Open chat automatically if query parameter is present
  useEffect(() => {
    if (activeTab === 'messages' && dbTeamMembers.length > 0) {
      const searchParams = new URLSearchParams(window.location.search)
      const userIdParam = searchParams.get('userId')
      if (userIdParam) {
        const partner = dbTeamMembers.find(m => m.id === userIdParam)
        if (partner) {
          openChat(partner.id, partner.name, partner.email)
          const url = new URL(window.location.href)
          url.searchParams.delete('userId')
          window.history.replaceState({}, '', url.toString())
        }
      }
    }
  }, [activeTab, dbTeamMembers])

  // Auto-load messages and team members when switching to messages tab
  useEffect(() => {
    if (activeTab === 'messages') {
      fetchMessages()
      loadMembers()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, profile?.email])

  // Auto-refresh inbox every 8 seconds when on messages tab
  useEffect(() => {
    if (activeTab !== 'messages') return
    const interval = setInterval(() => {
      fetchMessages()
    }, 8000)
    return () => clearInterval(interval)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, profile?.email])


  // ─── Photo helpers ────────────────────────────────────────────────────────
  function handlePhotoSelect(file: File, forAssign: boolean) {
    const preview = URL.createObjectURL(file)
    if (forAssign) {
      if (assignPhotos.length >= 5) return
      setAssignPhotos(prev => [...prev, file])
      setAssignPhotoPreviews(prev => [...prev, preview])
    } else {
      // Add to multi-photo list (max 5)
      if (updatePhotos.length >= 5) return
      setUpdatePhotos(prev => [...prev, file])
      setUpdatePhotoPreviews(prev => [...prev, preview])
    }
  }

  function removeAssignPhoto(index: number) {
    URL.revokeObjectURL(assignPhotoPreviews[index])
    setAssignPhotos(prev => prev.filter((_, i) => i !== index))
    setAssignPhotoPreviews(prev => prev.filter((_, i) => i !== index))
  }

  function removeUpdatePhoto(index: number) {
    URL.revokeObjectURL(updatePhotoPreviews[index])
    setUpdatePhotos(prev => prev.filter((_, i) => i !== index))
    setUpdatePhotoPreviews(prev => prev.filter((_, i) => i !== index))
  }

  function clearPhoto(forAssign: boolean) {
    if (forAssign) {
      assignPhotoPreviews.forEach(p => URL.revokeObjectURL(p))
      setAssignPhotos([])
      setAssignPhotoPreviews([])
    } else {
      updatePhotoPreviews.forEach(p => URL.revokeObjectURL(p))
      setUpdatePhotos([])
      setUpdatePhotoPreviews([])
    }
  }

  async function uploadPhotoToStorage(file: File, prefix: string): Promise<{ url: string | null; error: string | null }> {
    try {
      const supabase = createClient()
      const ext = file.name.split('.').pop() || 'jpg'
      const path = `${prefix}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
      const { data, error } = await supabase.storage
        .from('tech-work-photos')
        .upload(path, file, { cacheControl: '3600', upsert: false })
      if (error) {
        console.error('Photo upload error:', error)
        // Bucket doesn't exist — give actionable message
        if (error.message?.includes('Bucket not found') || error.message?.includes('bucket') || error.statusCode === 404 || (error as any)?.error === 'Bucket not found') {
          return { url: null, error: 'Storage bucket not set up. Ask admin to run the SQL migration: add-photo-url-to-tech-updates.sql' }
        }
        return { url: null, error: error.message || 'Upload failed' }
      }
      const { data: urlData } = supabase.storage.from('tech-work-photos').getPublicUrl(data.path)
      return { url: urlData.publicUrl, error: null }
    } catch (e: any) {
      console.error('Photo upload exception:', e)
      return { url: null, error: e?.message || 'Unexpected upload error' }
    }
  }

  async function submitUpdate() {
    if (!updateText.trim() || !profile?.email) return
    setSubmitting(true)
    setSubmitError(null)
    setSubmitSuccess(null)
    try {
      // Upload all photos (mandatory for tech members — at least 1, optional for leader)
      let photoUrls: string[] = []
      if (updatePhotos.length > 0) {
        setUploadingPhoto(true)
        const results = await Promise.all(
          updatePhotos.map(file => uploadPhotoToStorage(file, `updates/${profile.email}`))
        )
        setUploadingPhoto(false)
        const failed = results.find(r => !r.url)
        if (failed) {
          setSubmitError(failed.error || 'Photo upload failed. Please try again.')
          setSubmitting(false)
          return
        }
        photoUrls = results.map(r => r.url as string)
      }

      const token = localStorage.getItem('crm_access_token')
      const sessionId = localStorage.getItem('crm_session_id')
      const queryParams = sessionId ? `?sessionId=${sessionId}` : ''
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (token) headers['Authorization'] = `Bearer ${token}`

      const res = await fetch(apiUrl(`/messages/tech-updates${queryParams}`), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          email: profile.email,
          name: profile.name,
          update_text: updateText.trim(),
          project: updateProject,
          status: updateStatus,
          work_date: today(),
          progress: 0,
          replies: [],
          photo_urls: photoUrls.length > 0 ? photoUrls : null,
          photo_url: photoUrls.length > 1 ? JSON.stringify(photoUrls) : (photoUrls[0] || null),
        })
      })

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData.message || 'Failed to post update to backend')
      }

      setUpdateText('')
      setUpdateStatus('in-progress')
      clearPhoto(false)
      setSubmitSuccess('Update posted!')
      setTimeout(() => setSubmitSuccess(null), 3000)
      await fetchUpdates()
    } catch (e: any) {
      console.error(e)
      setSubmitError(e?.message || 'Unexpected error. Please try again.')
    }
    finally { setSubmitting(false) }
  }

  async function assignWork() {
    if (!assignText.trim()) return
    const targetEmail = assignTo === '__custom__' ? customAssignTo.trim() : assignTo
    if (!targetEmail) return
    setAssigning(true)
    setAssignError(null)
    setAssignSuccess(null)
    try {
      const member = teamMembers.find(m => m.email === targetEmail)
      const assignedByName = profile?.name || 'Leader'

      // Upload photos if provided (optional for leader — if it fails, proceed without them)
      let assignPhotoUrls: string[] = []
      if (assignPhotos.length > 0) {
        const results = await Promise.all(
          assignPhotos.map(file => uploadPhotoToStorage(file, `assign/${targetEmail}`))
        )
        const failed = results.find(r => !r.url)
        if (failed) {
          setAssignError(`Note: Reference images could not be uploaded (${failed.error}). Task will be assigned without them.`)
          // Non-blocking for leader — continue assigning without photos
        } else {
          assignPhotoUrls = results.map(r => r.url as string)
        }
      }

      const photoUrlValue = assignPhotoUrls.length > 1
        ? JSON.stringify(assignPhotoUrls)
        : (assignPhotoUrls[0] || null)

      const token = localStorage.getItem('crm_access_token')
      const sessionId = localStorage.getItem('crm_session_id')
      const queryParams = sessionId ? `?sessionId=${sessionId}` : ''
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (token) headers['Authorization'] = `Bearer ${token}`

      const res = await fetch(apiUrl(`/messages/tech-updates${queryParams}`), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          email: targetEmail,
          name: member?.name || targetEmail,
          update_text: `[ASSIGNED BY LEADER:${assignedByName}] ${assignText.trim()}`,
          project: assignProject,
          status: 'in-progress',
          work_date: today(),
          progress: 0,
          replies: [],
          photo_urls: assignPhotoUrls.length > 0 ? assignPhotoUrls : null,
          photo_url: photoUrlValue,
        })
      })

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData.message || 'Failed to assign work to backend')
      }

      setAssignText('')
      setAssignTo('')
      setCustomAssignTo('')
      clearPhoto(true)
      setAssignSuccess(`Task assigned to ${member?.name || targetEmail}!`)
      setTimeout(() => setAssignSuccess(null), 4000)
      await fetchUpdates()
    } catch (e: any) {
      console.error(e)
      setAssignError(e?.message || 'Unexpected error. Please try again.')
    }
    finally { setAssigning(false) }
  }

  async function deleteUpdate(id: string) {
    try {
      const token = localStorage.getItem('crm_access_token')
      const sessionId = localStorage.getItem('crm_session_id')
      const queryParams = sessionId ? `?sessionId=${sessionId}` : ''
      const headers: Record<string, string> = {}
      if (token) headers['Authorization'] = `Bearer ${token}`

      const res = await fetch(apiUrl(`/messages/tech-updates/${id}${queryParams}`), {
        method: 'DELETE',
        headers
      })
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData.message || 'Failed to delete update from backend')
      }
      await fetchUpdates()
    } catch (err: any) {
      console.error('Error deleting update:', err)
    }
  }

  // Access check
  if (!profile) {
    return <div className="flex items-center justify-center min-h-screen"><AdyapanLoader message="Loading" size="lg" /></div>
  }
  if (role !== 'admin' && role !== 'superadmin' && role !== 'hr' && role !== 'tech' && role !== 'tech_lead') {
    return (
      <div className="p-8 text-center min-h-screen flex items-center justify-center">
        <div><Shield className="h-16 w-16 text-gray-300 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Access Restricted</h2>
          <p className="text-sm text-gray-500">Only Tech Team, Admin and HR can view this page.</p></div>
      </div>
    )
  }

  async function handleAddProject() {
    if (!newProject.name.trim()) return
    const projectId = `custom-${newProject.name.trim().replace(/[^a-z0-9]/gi, '-').toLowerCase()}`
    const project: Project = {
      id: projectId,
      name: newProject.name.trim(),
      description: newProject.description.trim(),
      status: newProject.status as 'live' | 'in-progress' | 'planning',
      progress: Math.min(100, Math.max(0, Number(newProject.progress) || 0)),
      tech: newProject.tech.split(',').map(t => t.trim()).filter(Boolean),
      url: newProject.url.trim() || undefined,
    }

    try {
      const token = localStorage.getItem('crm_access_token')
      const sessionId = localStorage.getItem('crm_session_id')
      const queryParams = sessionId ? `?sessionId=${sessionId}` : ''
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (token) headers['Authorization'] = `Bearer ${token}`

      // Save to backend database
      const res = await fetch(apiUrl(`/messages/custom-projects${queryParams}`), {
        method: 'POST',
        headers,
        body: JSON.stringify(project)
      })

      if (!res.ok) {
        throw new Error('Failed to save project to backend database')
      }

      // Insert an update entry in tech_work_updates so it syncs via realtime
      const updateTextForCreate = `[PROJECT CREATED] ${project.name} — Status: ${project.status}`
      const supabase = createClient()
      await supabase.from('tech_work_updates').insert({
        email: profile?.email || LEADER_EMAIL,
        name: profile?.name || 'Leader',
        update_text: updateTextForCreate,
        project: project.name,
        status: project.status,
        work_date: today(),
        progress: project.progress,
      })

      await fetchCustomProjects()
      setNewProject({ name: '', description: '', status: 'in-progress', progress: '0', tech: '', url: '' })
      setAddProjectOpen(false)
    } catch (err) {
      console.error('Error adding custom project:', err)
    }
  }

  function openEditProject(project: Project) {
    setEditingProject(project)
    setEditProjectData({ progress: String(project.progress), status: project.status, note: '' })
    setProjectSaveMsg(null)
    setEditProjectOpen(true)
  }

  async function saveProjectEdit() {
    if (!editingProject || !profile || !isLeader) return
    setSavingProject(true)
    setProjectSaveMsg(null)
    const newProgress = Math.min(100, Math.max(0, Number(editProjectData.progress) || 0))
    const newStatus = editProjectData.status as 'live' | 'in-progress' | 'planning'
    try {
      // Update customProjects in localStorage if it's a custom project
      const isCustom = editingProject.id.startsWith('custom-')
      if (isCustom) {
        const updated = customProjects.map(p =>
          p.id === editingProject.id ? { ...p, progress: newProgress, status: newStatus } : p
        )
        setCustomProjects(updated)
        localStorage.setItem('tech_custom_projects', JSON.stringify(updated))
      } else {
        // For built-in PROJECTS, save override in localStorage and update state
        const overrides = { ...projectOverrides, [editingProject.id]: { progress: newProgress, status: newStatus } }
        setProjectOverrides(overrides)
        localStorage.setItem('tech_project_overrides', JSON.stringify(overrides))
      }

      // Save project update to Express Backend (bypasses Supabase restrictions)
      const token = localStorage.getItem('crm_access_token')
      const sessionId = localStorage.getItem('crm_session_id')
      const queryParams = sessionId ? `?sessionId=${sessionId}` : ''
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (token) headers['Authorization'] = `Bearer ${token}`

      const note = editProjectData.note.trim()
      const isComplete = newProgress >= 100

      const res = await fetch(apiUrl(`/messages/save-project-edit${queryParams}`), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          projectName: editingProject.name,
          progress: newProgress,
          status: newStatus,
          note: note
        })
      })

      if (!res.ok) {
        const errData = await res.json()
        throw new Error(errData.message || 'Failed to save progress on backend server')
      }

      // Sync project overrides state dynamically from backend data
      await fetchProjectOverrides()

      // Show appropriate success message based on status
      let successMsg = '✅ Project updated successfully!'
      if (newStatus === 'live') {
        successMsg = `🎉 Congratulations! ${editingProject.name} is now LIVE!`
      } else if (newStatus === 'in-progress') {
        successMsg = `🔵 ${editingProject.name} status updated to In Progress`
      } else if (newStatus === 'planning') {
        successMsg = `⚪ ${editingProject.name} status updated to Planning`
      }
      
      setProjectSaveMsg(successMsg)
      setTimeout(() => { setEditProjectOpen(false); setProjectSaveMsg(null) }, 2500)
      // Refresh updates so leader/admin sees the new entry
      fetchUpdates()
    } catch (e: any) {
      setProjectSaveMsg('Error: ' + (e?.message || 'Could not save. Try again.'))
    } finally {
      setSavingProject(false)
    }
  }

  // Delete project handlers
  function openDeleteProject(project: Project) {
    setDeletingProject(project)
    setDeleteConfirmText('')
    setDeleteProjectOpen(true)
  }

  function proceedToVerification() {
    setDeleteProjectOpen(false)
    setDeleteVerifyOpen(true)
  }

  function cancelDelete() {
    setDeleteProjectOpen(false)
    setDeleteVerifyOpen(false)
    setDeletingProject(null)
    setDeleteConfirmText('')
  }

  async function confirmDeleteProject() {
    if (!deletingProject || !profile || deletingInProgress) return
    
    // Final validation: Check if input matches project name in uppercase
    const expectedText = deletingProject.name.toUpperCase()
    if (deleteConfirmText !== expectedText) {
      return // Button should be disabled, but double-check
    }

    setDeletingInProgress(true)

    try {
      const token = localStorage.getItem('crm_access_token')
      const sessionId = localStorage.getItem('crm_session_id')
      const queryParams = sessionId ? `?sessionId=${sessionId}` : ''
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (token) headers['Authorization'] = `Bearer ${token}`

      const res = await fetch(apiUrl(`/messages/custom-projects/${deletingProject.id}${queryParams}`), {
        method: 'DELETE',
        headers
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.message || 'Failed to delete project')
      }

      // Remove from local state
      if (deletingProject.id.startsWith('custom-')) {
        const updated = customProjects.filter(p => p.id !== deletingProject.id)
        setCustomProjects(updated)
        localStorage.setItem('tech_custom_projects', JSON.stringify(updated))
      } else {
        // For built-in projects, mark as deleted in overrides
        const overrides = { ...projectOverrides, [deletingProject.id]: { progress: 0, status: 'deleted' } }
        setProjectOverrides(overrides)
        localStorage.setItem('tech_project_overrides', JSON.stringify(overrides))
      }

      // Show success message
      toast.success(`Project "${deletingProject.name}" has been deleted successfully.`)

      // Close modals and reset state
      cancelDelete()
      
      // Refresh data
      await fetchProjectOverrides()
      await fetchCustomProjects()
      fetchUpdates()

    } catch (e: any) {
      toast.error(sanitizeErrorMessage(e, 'Could not delete project. Try again.'))
    } finally {
      setDeletingInProgress(false)
    }
  }

  // Computed property for delete verification
  const deleteVerificationValid = deletingProject 
    ? deleteConfirmText === deletingProject.name.toUpperCase()
    : false

  // ─── Reply & Progress handlers ─────────────────────────────────────────────
  async function handleReply(updateId: string, replyText: string) {
    if (!replyText.trim() || !profile) return
    try {
      const token = localStorage.getItem('crm_access_token')
      const sessionId = localStorage.getItem('crm_session_id')
      const queryParams = sessionId ? `?sessionId=${sessionId}` : ''
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (token) headers['Authorization'] = `Bearer ${token}`

      const res = await fetch(apiUrl(`/messages/tech-updates/reply${queryParams}`), {
        method: 'POST',
        headers,
        body: JSON.stringify({ updateId, replyText })
      })
      if (!res.ok) {
        throw new Error('Failed to post reply')
      }
      await fetchUpdates()
    } catch (err) {
      console.error('Error replying to update:', err)
    }
  }

  async function handleProgress(updateId: string, progress: number, newStatus: string, photoUrl?: string, submitForReview?: boolean) {
    try {
      const token = localStorage.getItem('crm_access_token')
      const sessionId = localStorage.getItem('crm_session_id')
      const queryParams = sessionId ? `?sessionId=${sessionId}` : ''
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (token) headers['Authorization'] = `Bearer ${token}`

      const res = await fetch(apiUrl(`/messages/tech-updates/progress${queryParams}`), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          updateId,
          progress,
          status: newStatus,
          progress_photo_url: photoUrl || undefined,
          submitted_for_review: submitForReview
        })
      })
      if (!res.ok) {
        throw new Error('Failed to update progress')
      }
      await fetchUpdates()
    } catch (err) {
      console.error('Error saving progress:', err)
    }
  }

  // Group updates
  const memberUpdates = updates.filter(u => u.email !== LEADER_EMAIL)
  const leaderUpdates = updates.filter(u => u.email === LEADER_EMAIL)
  const updatesByMember: Record<string,WorkUpdate[]> = {}
  memberUpdates.forEach(u => { updatesByMember[u.email] = updatesByMember[u.email] || []; updatesByMember[u.email].push(u) })
  const membersSubmitted = teamMembers.filter(m => m.email && m.email !== LEADER_EMAIL && updatesByMember[m.email])
  const membersPending = teamMembers.filter(m => m.email && m.email !== LEADER_EMAIL && !updatesByMember[m.email])
  const filteredMembers = teamMembers.filter(m =>
    m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    m.role.toLowerCase().includes(searchQuery.toLowerCase()) ||
    m.skills.some(s => s.toLowerCase().includes(searchQuery.toLowerCase()))
  )

  const totalUnreadMessages = myMessages.reduce((sum, msg) => sum + (msg.unreadCount || 0), 0)

  const tabs: { key: TechTab; label: string; icon: React.ElementType }[] = [
    { key: 'updates' as const, label: isAdmin ? 'Leader Updates' : 'Daily Updates', icon: FileText },
    ...(isLeader ? [{ key: 'assign' as const, label: 'Assign Work', icon: MessageSquare }] : []),
    { key: 'messages' as const, label: totalUnreadMessages > 0 ? `Messages (${totalUnreadMessages})` : 'Messages', icon: Mail },
    { key: 'projects' as const, label: 'Projects', icon: GitBranch },
    { key: 'team' as const, label: 'Team', icon: Users },
  ]


  return (
    <div className="p-4 sm:p-5 md:p-8 space-y-6 min-h-screen max-w-[1400px] mx-auto">
      {/* Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-gray-900 via-blue-950 to-indigo-900 p-4 sm:p-6 shadow-xl">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/10 rounded-full -translate-y-1/2 translate-x-1/2" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className={cn("w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center shadow-lg flex-shrink-0",
            isLeader ? "bg-gradient-to-br from-orange-500 to-red-500 shadow-orange-500/30" : "bg-gradient-to-br from-blue-500 to-indigo-600 shadow-blue-500/30")}>
            <Code className="w-6 h-6 sm:w-7 sm:h-7 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-blue-300 text-sm font-medium">{greeting},</p>
            <h1 className="text-xl sm:text-2xl font-bold text-white mt-0.5">{profile.name.split(' ')[0]} 👋</h1>
            <p className="text-gray-400 text-xs sm:text-sm mt-0.5">
              {isLeader ? 'Tech Team Leader — manage team, assign work, review updates.' :
               isAdmin ? 'View tech team progress and leader updates.' :
               'Post your daily work update. Your leader will review it.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 sm:gap-3 flex-shrink-0">
            {isLeader && <div className="text-center bg-white/10 rounded-xl px-3 py-1.5 sm:px-4 sm:py-2">
              <p className="text-lg sm:text-2xl font-bold text-green-400">{membersSubmitted.length}</p>
              <p className="text-[10px] sm:text-[11px] text-gray-400 uppercase">Submitted</p>
            </div>}
            {isLeader && <div className="text-center bg-white/10 rounded-xl px-3 py-1.5 sm:px-4 sm:py-2">
              <p className="text-lg sm:text-2xl font-bold text-red-400">{membersPending.length}</p>
              <p className="text-[10px] sm:text-[11px] text-gray-400 uppercase">Pending</p>
            </div>}
            <div className="text-center bg-white/10 rounded-xl px-3 py-1.5 sm:px-4 sm:py-2">
              <p className="text-lg sm:text-2xl font-bold text-white">{teamMembers.length}</p>
              <p className="text-[10px] sm:text-[11px] text-gray-400 uppercase">Team</p>
            </div>
            <div className="text-center bg-white/10 rounded-xl px-3 py-1.5 sm:px-4 sm:py-2">
              <p className="text-lg sm:text-2xl font-bold text-white">{mergedProjects.length}</p>
              <p className="text-[10px] sm:text-[11px] text-gray-400 uppercase">Projects</p>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-0.5 sm:gap-1 border-b border-gray-200 dark:border-gray-800 overflow-x-auto scrollbar-hide -mx-5 px-5 sm:mx-0 sm:px-0">
        {tabs.map(tab => {
          const Icon = tab.icon
          return (
            <button key={tab.key} onClick={() => setActiveTab(tab.key)}
              className={cn('flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2.5 text-xs sm:text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap flex-shrink-0',
                activeTab === tab.key ? 'border-orange-500 text-orange-600' : 'border-transparent text-gray-500 hover:text-gray-900')}>
              <Icon className="w-4 h-4" />{tab.label}
            </button>
          )
        })}
      </div>

      {/* ═══ UPDATES TAB ═══ */}
      {activeTab === 'updates' && (
        <div className="space-y-5">
          {/* Charts — shown for leader and admin */}
          {(isLeader || isAdmin) && <DashboardCharts updates={updates} mergedProjects={mergedProjects} />}
          {/* Post form — tech members + tech leader both post updates */}
          {(isTech || isLeader) && (
            <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
              <h2 className="text-base font-bold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                <Send className="w-4 h-4 text-orange-500" /> Post Today's Update
              </h2>
              <textarea value={updateText} onChange={e => setUpdateText(e.target.value)}
                placeholder="What did you work on today? Be specific..."
                rows={3} className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 resize-none placeholder:text-gray-400" />

              {/* ── Photo upload — multiple supported ── */}
              <div className="mt-3">
                <p className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-2 flex items-center gap-1">
                  <Camera className="w-3.5 h-3.5" />
                  {isTech ? (
                    <><span>Work Screenshots / Photos</span><span className="text-red-500 font-bold ml-1">* At least 1 required</span></>
                  ) : (
                    <span>Work Screenshots / Photos <span className="text-gray-400 font-normal">(optional, up to 5)</span></span>
                  )}
                </p>

                {/* Previews grid */}
                {updatePhotoPreviews.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-2">
                    {updatePhotoPreviews.map((preview, idx) => (
                      <div key={idx} className="relative group">
                        <img src={preview} alt={`Photo ${idx + 1}`}
                          className="h-24 w-24 rounded-xl border border-gray-200 dark:border-gray-700 object-cover shadow-sm" />
                        <button onClick={() => removeUpdatePhoto(idx)}
                          className="absolute -top-2 -right-2 w-5 h-5 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center shadow-md transition-colors">
                          <X className="w-3 h-3" />
                        </button>
                        <span className="absolute bottom-1 left-1 bg-black/50 text-white text-[9px] px-1.5 rounded">
                          {idx + 1}
                        </span>
                      </div>
                    ))}
                    {/* Add more button (up to 5) */}
                    {updatePhotoPreviews.length < 5 && (
                      <label className={cn(
                        "h-24 w-24 border-2 border-dashed rounded-xl cursor-pointer flex flex-col items-center justify-center transition-colors",
                        isTech ? "border-orange-300 bg-orange-50/50 hover:bg-orange-50" : "border-gray-300 bg-gray-50 hover:bg-gray-100"
                      )}>
                        <input type="file" className="hidden" accept="image/*" multiple
                          onChange={e => {
                            const files = Array.from(e.target.files || [])
                            files.slice(0, 5 - updatePhotos.length).forEach(f => handlePhotoSelect(f, false))
                            e.target.value = ''
                          }} />
                        <ImagePlus className={cn("w-5 h-5", isTech ? "text-orange-400" : "text-gray-400")} />
                        <span className="text-[10px] text-gray-400 mt-1">Add more</span>
                      </label>
                    )}
                  </div>
                )}

                {/* Initial upload area — shown when no photos yet */}
                {updatePhotoPreviews.length === 0 && (
                  <label className={cn(
                    "flex flex-col items-center justify-center w-full h-24 border-2 border-dashed rounded-xl cursor-pointer transition-colors",
                    isTech
                      ? "border-orange-300 bg-orange-50/50 hover:bg-orange-50 dark:border-orange-700 dark:bg-orange-900/10"
                      : "border-gray-300 bg-gray-50 hover:bg-gray-100 dark:border-gray-600 dark:bg-gray-800"
                  )}>
                    <input type="file" className="hidden" accept="image/*" multiple
                      onChange={e => {
                        const files = Array.from(e.target.files || [])
                        files.slice(0, 5).forEach(f => handlePhotoSelect(f, false))
                        e.target.value = ''
                      }} />
                    <ImagePlus className={cn("w-6 h-6 mb-1", isTech ? "text-orange-400" : "text-gray-400")} />
                    <p className={cn("text-xs font-medium", isTech ? "text-orange-600" : "text-gray-500")}>
                      {isTech ? 'Click to upload proof of work (up to 5 photos)' : 'Click to attach photos (up to 5)'}
                    </p>
                    <p className="text-[10px] text-gray-400 mt-0.5">PNG, JPG, WEBP up to 10MB each</p>
                  </label>
                )}

                {updatePhotoPreviews.length > 0 && (
                  <p className="text-[11px] text-green-600 mt-1 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> {updatePhotoPreviews.length} photo{updatePhotoPreviews.length > 1 ? 's' : ''} ready
                  </p>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-3 mt-3">
                <select value={updateProject} onChange={e => setUpdateProject(e.target.value)}
                  className="flex-1 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400">
                  {projectNames.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
                <select value={updateStatus} onChange={e => setUpdateStatus(e.target.value)}
                  className="flex-1 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400">
                  <option value="in-progress">In Progress</option>
                  <option value="completed">Completed</option>
                  <option value="blocked">Blocked</option>
                </select>
                <Button
                  onClick={submitUpdate}
                  disabled={submitting || uploadingPhoto || !updateText.trim() || (isTech && updatePhotos.length === 0)}
                  className={cn(
                    "gap-2 px-5 text-white",
                    isTech && updatePhotos.length === 0
                      ? "bg-gray-300 dark:bg-gray-700 cursor-not-allowed"
                      : "bg-orange-500 hover:bg-orange-600"
                  )}
                  title={isTech && updatePhotos.length === 0 ? 'Please upload at least one photo to submit' : undefined}
                >
                  {(submitting || uploadingPhoto) ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  {uploadingPhoto ? 'Uploading…' : 'Post'}
                </Button>
              </div>
              {isTech && updatePhotos.length === 0 && updateText.trim() && (
                <p className="mt-2 text-xs text-orange-600 flex items-center gap-1">
                  <Camera className="w-3.5 h-3.5" /> Upload at least one photo to enable the Post button
                </p>
              )}
              {submitError && (
                <div className="mt-3 flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{submitError}</span>
                </div>
              )}
              {submitSuccess && (
                <div className="mt-3 flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-200 rounded-xl px-4 py-2">
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                  <span>{submitSuccess}</span>
                </div>
              )}
            </div>
          )}

          {/* Date picker */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex items-center gap-2 flex-1">
              <CalendarDays className="w-4 h-4 text-gray-400" />
              <input type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} max={today()}
                className="bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
            </div>
            <button onClick={() => { fetchUpdates(); fetchProjectOverrides(); }} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-orange-500 transition-colors">
              <RefreshCw className="w-4 h-4" /> Refresh
            </button>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12"><AdyapanLoader message="Loading updates" size="sm" /></div>
          ) : (
            <>
              {/* ─ Leader view: member updates + own updates ─ */}
              {isLeader && (
                <div className="space-y-5">
                  {/* Leader's own today updates */}
                  {leaderUpdates.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-sm font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wide">My Updates Today</h3>
                      {leaderUpdates.map(u => (
                        <div key={u.id} className="bg-white dark:bg-gray-900 border border-blue-200 dark:border-blue-800 rounded-2xl p-4 shadow-sm">
                          <div className="flex flex-wrap items-center gap-2 mb-2">
                            <span className="text-xs font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">{u.project}</span>
                            <Badge className={cn('text-[10px] border-0', UPDATE_STATUS[u.status]?.cls || '')}>{UPDATE_STATUS[u.status]?.label || u.status}</Badge>
                            <span className="text-[10px] text-gray-400">{fmtTime(u.created_at)}</span>
                          </div>
                          <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">{u.update_text}</p>
                          <PhotoGrid u={u} label="Work proof" />
                          {u.progress === 100 && (
                            <div className="mt-3 bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-950/20 dark:to-emerald-950/20 border border-green-100 dark:border-green-900/40 rounded-xl p-2.5 text-center text-xs text-green-700 dark:text-green-400 font-semibold animate-pulse">
                              🎉 Congratulations! Project {u.project} has got live!
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  {/* Team member updates */}
                  <div className="space-y-3">
                    <h3 className="text-sm font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wide">Team Member Updates</h3>
                  {membersSubmitted.map(member => {
                    const mUpdates = updatesByMember[member.email]
                    const isExp = expandedMember === member.id
                    const RI = ROLE_ICONS[member.role] || Code
                    return (
                      <div key={member.id} className="bg-white dark:bg-gray-900 border border-green-200 dark:border-green-900 rounded-2xl shadow-sm overflow-hidden">
                        <button onClick={() => setExpandedMember(isExp ? null : member.id)}
                          className="w-full flex items-center gap-3 p-4 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors text-left">
                          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center flex-shrink-0">
                            <span className="text-white text-sm font-bold">{member.name.split(' ').map(n=>n[0]).join('').slice(0,2)}</span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-bold text-sm text-gray-900 dark:text-white">{member.name}</p>
                            <p className="text-xs text-gray-500 flex items-center gap-1"><RI className="w-3 h-3" />{member.role}</p>
                          </div>
                          <Badge className="bg-green-100 text-green-700 border-0 text-[10px]"><CheckCircle2 className="w-3 h-3 mr-1" />{mUpdates.length}</Badge>
                          {isExp ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                        </button>
                        {isExp && (
                          <div className="border-t border-gray-100 dark:border-gray-800 divide-y divide-gray-100 dark:divide-gray-800">
                            {mUpdates.map(u => {
                              const isAssigned = u.update_text.startsWith('[ASSIGNED')
                              const replies = u.replies || []
                              return (
                              <div key={u.id} className="px-4 py-3">
                                <div className="flex flex-wrap items-center gap-2 mb-1">
                                  <span className="text-xs font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">{u.project}</span>
                                  <Badge className={cn('text-[10px] border-0', UPDATE_STATUS[u.status]?.cls || '')}>{UPDATE_STATUS[u.status]?.label || u.status}</Badge>
                                  {isAssigned && <Badge className="text-[10px] border-0 bg-orange-100 text-orange-700">📋 Assigned</Badge>}
                                  {u.submitted_for_review && (
                                    <Badge className="text-[10px] border-0 bg-green-100 text-green-700 flex items-center gap-1">
                                      <Flag className="w-2.5 h-2.5" /> Submitted for Review
                                    </Badge>
                                  )}
                                  <span className="text-[10px] text-gray-400">{fmtTime(u.created_at)}</span>
                                </div>
                                <p className={cn("text-sm leading-relaxed", isAssigned ? "text-orange-600 font-medium" : "text-gray-700 dark:text-gray-300")}>
                                  {isAssigned ? getTaskText(u.update_text) : u.update_text}
                                </p>
                                {/* Photo proof / reference */}
                                <PhotoGrid u={u} label={isAssigned ? 'Reference (by leader)' : 'Work proof'} />
                                {u.progress_photo_url && (
                                  <a href={u.progress_photo_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block group ml-2">
                                    <img src={u.progress_photo_url} alt="Progress proof" className="h-24 w-auto rounded-lg border border-green-200 object-cover shadow-sm group-hover:opacity-90 transition-opacity" />
                                    <p className="text-[10px] text-green-600 mt-1 flex items-center gap-0.5"><Image className="w-3 h-3" /> Progress proof</p>
                                  </a>
                                )}
                                {/* Progress bar for assigned tasks */}
                                {isAssigned && (u.progress || 0) > 0 && (
                                  <div className="mt-2">
                                    <div className="flex items-center justify-between mb-1">
                                      <span className="text-[10px] text-gray-500 font-medium">Progress</span>
                                      <span className="text-[11px] font-bold text-gray-700">{u.progress}%</span>
                                    </div>
                                    <div className="h-1.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                                      <div className={cn("h-full rounded-full", (u.progress||0)>=100?"bg-green-500":(u.progress||0)>=50?"bg-blue-500":"bg-orange-400")}
                                        style={{width:`${u.progress}%`}} />
                                    </div>
                                  </div>
                                )}
                                {/* Replies */}
                                {replies.length > 0 && (
                                  <div className="mt-2 space-y-1.5 pl-3 border-l-2 border-blue-200 dark:border-blue-800">
                                    {replies.map((r: Reply, i: number) => (
                                      <div key={i} className="text-xs">
                                        <span className="font-bold text-blue-700 dark:text-blue-400">{r.by}</span>
                                        <span className="text-gray-400 ml-2">{new Date(r.at).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'})}</span>
                                        <p className="text-gray-600 dark:text-gray-400 mt-0.5">{r.text}</p>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    )
                  })}
                  {membersPending.map(member => (
                    <div key={member.id} className="bg-white dark:bg-gray-900 border border-red-100 dark:border-red-900/30 rounded-2xl p-4 flex items-center gap-3 shadow-sm opacity-70">
                      <div className="w-10 h-10 rounded-xl bg-gray-200 dark:bg-gray-700 flex items-center justify-center">
                        <span className="text-gray-500 text-sm font-bold">{member.name.split(' ').map(n=>n[0]).join('').slice(0,2)}</span>
                      </div>
                      <div className="flex-1"><p className="font-bold text-sm text-gray-600">{member.name}</p><p className="text-xs text-gray-400">{member.role}</p></div>
                      <Badge className="bg-red-100 text-red-600 border-0 text-[10px]"><AlertCircle className="w-3 h-3 mr-1" />No update</Badge>
                    </div>
                  ))}
                  {membersSubmitted.length === 0 && membersPending.length === 0 && (
                    <p className="text-center py-8 text-gray-400 text-sm">No team data for {fmtDate(selectedDate)}</p>
                  )}
                  </div>
                </div>
              )}

              {/* ─ Admin view: see tech leader's updates only ─ */}
              {isAdmin && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wide">Tech Leader Updates</h3>
                  {leaderUpdates.length > 0 ? leaderUpdates.map(u => {
                    const photos = getPhotoUrls(u)
                    const isCongratsMessage = u.update_text.includes('🎉 Congratulations!')
                    
                    // Special styling for congratulatory messages
                    if (isCongratsMessage) {
                      return (
                        <div key={u.id} className="relative overflow-hidden bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50 dark:from-green-950/30 dark:via-emerald-950/30 dark:to-teal-950/30 border-2 border-green-300 dark:border-green-700 rounded-2xl p-5 shadow-lg">
                          <div className="absolute top-0 right-0 w-32 h-32 bg-green-200/30 dark:bg-green-800/20 rounded-full -mr-16 -mt-16"></div>
                          <div className="absolute bottom-0 left-0 w-24 h-24 bg-emerald-200/30 dark:bg-emerald-800/20 rounded-full -ml-12 -mb-12"></div>
                          <div className="relative z-10">
                            <div className="flex flex-wrap items-center gap-2 mb-3">
                              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center shadow-md">
                                <span className="text-white text-sm font-bold">🎉</span>
                              </div>
                              <div className="flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-sm font-bold text-gray-900 dark:text-white">{u.name}</span>
                                  <span className="text-xs font-semibold text-green-700 dark:text-green-400 bg-green-100 dark:bg-green-900/40 px-2 py-0.5 rounded">{u.project}</span>
                                  <Badge className="text-[10px] border-0 bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400">Live 🚀</Badge>
                                </div>
                                <span className="text-[10px] text-gray-500 dark:text-gray-400">{fmtTime(u.created_at)}</span>
                              </div>
                            </div>
                            <div className="bg-white/60 dark:bg-gray-900/60 backdrop-blur-sm rounded-xl p-4 border border-green-200 dark:border-green-800">
                              <p className="text-base font-semibold text-green-800 dark:text-green-300 leading-relaxed text-center animate-pulse">
                                {u.update_text}
                              </p>
                            </div>
                          </div>
                        </div>
                      )
                    }
                    
                    // Regular update styling
                    return (
                    <div key={u.id} className="bg-white dark:bg-gray-900 border border-orange-200 dark:border-orange-800 rounded-2xl p-4 shadow-sm">
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-500 to-red-500 flex items-center justify-center">
                          <span className="text-white text-xs font-bold">{u.name.split(' ').map((n:string)=>n[0]).join('').slice(0,2)}</span>
                        </div>
                        <span className="text-sm font-bold text-gray-900 dark:text-white">{u.name}</span>
                        <span className="text-xs font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">{u.project}</span>
                        <Badge className={cn('text-[10px] border-0', UPDATE_STATUS[u.status]?.cls || '')}>{UPDATE_STATUS[u.status]?.label || u.status}</Badge>
                        <span className="text-[10px] text-gray-400">{fmtTime(u.created_at)}</span>
                      </div>
                      <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">{u.update_text}</p>
                      {/* ── Photos submitted by the leader ── */}
                      {photos.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {photos.map((photoUrl, idx) => (
                            <a key={idx} href={photoUrl} target="_blank" rel="noopener noreferrer" className="group relative block">
                              <img
                                src={photoUrl}
                                alt={`Work photo ${idx + 1}`}
                                className="h-32 w-auto max-w-[200px] rounded-xl border border-gray-200 dark:border-gray-700 object-cover shadow-sm group-hover:opacity-90 transition-opacity"
                                onError={e => { (e.target as HTMLImageElement).style.display = 'none' }}
                              />
                              {photos.length > 1 && (
                                <span className="absolute bottom-1 left-1 bg-black/50 text-white text-[9px] px-1.5 rounded">
                                  {idx + 1}/{photos.length}
                                </span>
                              )}
                              <span className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded-xl">
                                <span className="bg-black/50 text-white text-[10px] px-2 py-1 rounded-lg">View full</span>
                              </span>
                            </a>
                          ))}
                        </div>
                      )}
                      {photos.length > 0 && (
                        <p className="text-[10px] text-gray-400 mt-1.5 flex items-center gap-1">
                          <Image className="w-3 h-3" /> {photos.length} photo{photos.length > 1 ? 's' : ''} attached
                        </p>
                      )}
                    </div>
                    )
                  }) : (
                    <div className="text-center py-8 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl">
                      <FileText className="w-10 h-10 mx-auto mb-3 text-gray-300" />
                      <p className="text-sm text-gray-500">No leader updates for {fmtDate(selectedDate)}</p>
                    </div>
                  )}
                </div>
              )}

              {/* ─ Tech member view: own updates ─ */}
              {isTech && (
                <div className="space-y-3">
                  {updates.length === 0 ? (
                    <div className="text-center py-12 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl">
                      <FileText className="w-10 h-10 mx-auto mb-3 text-gray-300" />
                      <p className="text-sm text-gray-500">No updates for {fmtDate(selectedDate)}.</p>
                      <p className="text-xs text-gray-400 mt-1">Post your update above.</p>
                    </div>
                  ) : updates.map(u => (
                    <TaskCard key={u.id} u={u} profile={profile!} isLeader={false}
                      onDelete={deleteUpdate} onReply={handleReply} onProgress={handleProgress} />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ═══ ASSIGN WORK TAB (Leader Only) ═══ */}
      {activeTab === 'assign' && isLeader && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
            <h2 className="text-base font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-orange-500" /> Assign Work to Team Member
            </h2>
            <div className="space-y-3">
              <select value={assignTo} onChange={e => setAssignTo(e.target.value)}
                className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400">
                <option value="">Select team member...</option>
                {teamMembers.filter(m => m.email !== LEADER_EMAIL).map(m => (
                  <option key={m.id} value={m.email}>{m.name} — {m.role}</option>
                ))}
                <option value="__custom__">Other (type manually)</option>
              </select>
              {assignTo === '__custom__' && (
                <input type="text" placeholder="Enter member name or email..."
                  onChange={e => setCustomAssignTo(e.target.value)} value={customAssignTo}
                  className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
              )}
              <textarea value={assignText} onChange={e => setAssignText(e.target.value)}
                placeholder="Describe the task or message for the team member..."
                rows={3} className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 resize-none placeholder:text-gray-400" />

              {/* ── Multiple reference photos for leader ── */}
              <div>
                <p className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-2 flex items-center gap-1">
                  <Camera className="w-3.5 h-3.5" />
                  Reference Images / Screenshots <span className="text-gray-400 font-normal ml-1">(optional, up to 5)</span>
                </p>

                {/* Previews grid */}
                {assignPhotoPreviews.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-2">
                    {assignPhotoPreviews.map((preview, idx) => (
                      <div key={idx} className="relative group">
                        <img src={preview} alt={`Ref ${idx + 1}`}
                          className="h-24 w-24 rounded-xl border border-orange-200 object-cover shadow-sm" />
                        <button onClick={() => removeAssignPhoto(idx)}
                          className="absolute -top-2 -right-2 w-5 h-5 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center shadow-md transition-colors">
                          <X className="w-3 h-3" />
                        </button>
                        <span className="absolute bottom-1 left-1 bg-black/50 text-white text-[9px] px-1.5 rounded">
                          {idx + 1}
                        </span>
                      </div>
                    ))}
                    {/* Add more tile */}
                    {assignPhotoPreviews.length < 5 && (
                      <label className="h-24 w-24 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-xl cursor-pointer flex flex-col items-center justify-center bg-gray-50 hover:bg-gray-100 dark:bg-gray-800 transition-colors">
                        <input type="file" className="hidden" accept="image/*" multiple
                          onChange={e => {
                            const files = Array.from(e.target.files || [])
                            files.slice(0, 5 - assignPhotos.length).forEach(f => handlePhotoSelect(f, true))
                            e.target.value = ''
                          }} />
                        <ImagePlus className="w-5 h-5 text-gray-400" />
                        <span className="text-[10px] text-gray-400 mt-1">Add more</span>
                      </label>
                    )}
                  </div>
                )}

                {/* Initial upload area */}
                {assignPhotoPreviews.length === 0 && (
                  <label className="flex items-center gap-3 px-4 py-3 border border-dashed border-gray-300 dark:border-gray-600 rounded-xl bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer transition-colors w-fit">
                    <input type="file" className="hidden" accept="image/*" multiple
                      onChange={e => {
                        const files = Array.from(e.target.files || [])
                        files.slice(0, 5).forEach(f => handlePhotoSelect(f, true))
                        e.target.value = ''
                      }} />
                    <ImagePlus className="w-5 h-5 text-gray-400" />
                    <span className="text-sm text-gray-500">Attach reference images (up to 5)</span>
                  </label>
                )}

                {assignPhotoPreviews.length > 0 && (
                  <p className="text-[11px] text-green-600 mt-1.5 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> {assignPhotoPreviews.length} image{assignPhotoPreviews.length > 1 ? 's' : ''} attached
                  </p>
                )}
              </div>

              <div className="flex gap-3">
                <select value={assignProject} onChange={e => setAssignProject(e.target.value)}
                  className="flex-1 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400">
                  {projectNames.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
                <Button onClick={assignWork} disabled={assigning || !assignText.trim() || (!assignTo || (assignTo === '__custom__' && !customAssignTo.trim()))}
                  className="bg-orange-500 hover:bg-orange-600 text-white gap-2 px-5">
                  {assigning ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  Assign
                </Button>
              </div>
              {assignError && (
                <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{assignError}</span>
                </div>
              )}
              {assignSuccess && (
                <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-200 rounded-xl px-4 py-2">
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                  <span>{assignSuccess}</span>
                </div>
              )}
            </div>
          </div>

          {/* Recently assigned */}
          <div>
            <h3 className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-3">Recently Assigned (Today)</h3>
            {updates.filter(u => u.update_text.startsWith('[ASSIGNED')).length === 0 ? (
              <p className="text-sm text-gray-400 py-4">No tasks assigned today.</p>
            ) : (
              <div className="space-y-2">
                {updates.filter(u => u.update_text.startsWith('[ASSIGNED')).map(u => (
                  <div key={u.id} className="bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-xl p-4 flex items-start gap-3">
                    <MessageSquare className="w-4 h-4 text-orange-500 mt-0.5 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-bold text-orange-700">→ {u.name}</span>
                        <span className="text-xs text-blue-600 bg-blue-50 px-2 py-0.5 rounded">{u.project}</span>
                        <Badge className={cn('text-[10px] border-0', UPDATE_STATUS[u.status]?.cls || '')}>{UPDATE_STATUS[u.status]?.label || u.status}</Badge>
                        {u.submitted_for_review && (
                          <Badge className="text-[10px] border-0 bg-green-100 text-green-700 flex items-center gap-1">
                            <Flag className="w-2.5 h-2.5" /> Submitted for Review
                          </Badge>
                        )}
                        <span className="text-[10px] text-gray-400">{fmtTime(u.created_at)}</span>
                      </div>
                      <p className="text-sm text-gray-700 dark:text-gray-300">{getTaskText(u.update_text)}</p>
                      {/* Reference photo from leader */}
                      <AssignPhotoGrid u={u} />
                      {/* Progress proof uploaded by member */}
                      {u.progress_photo_url && (
                        <a href={u.progress_photo_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block ml-2">
                          <img src={u.progress_photo_url} alt="Progress proof" className="h-24 w-auto rounded-lg border border-green-200 object-cover shadow-sm hover:opacity-90 transition-opacity" />
                          <p className="text-[10px] text-green-600 mt-1 flex items-center gap-0.5"><Image className="w-3 h-3" /> Progress proof (member)</p>
                        </a>
                      )}
                      {/* Show progress if member updated it */}
                      {(u.progress || 0) > 0 && (
                        <div className="mt-2">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[10px] text-gray-500">Member progress</span>
                            <span className="text-[10px] font-bold text-gray-700">{u.progress}%</span>
                          </div>
                          <div className="h-1.5 bg-orange-100 rounded-full overflow-hidden">
                            <div className={cn("h-full rounded-full", (u.progress||0)>=100?"bg-green-500":(u.progress||0)>=50?"bg-blue-500":"bg-orange-400")}
                              style={{width:`${u.progress}%`}} />
                          </div>
                        </div>
                      )}
                      {/* Replies from member */}
                      {(u.replies || []).length > 0 && (
                        <div className="mt-2 space-y-1 pl-3 border-l-2 border-orange-200">
                          {(u.replies || []).map((r: Reply, i: number) => (
                            <div key={i} className="text-xs">
                              <span className="font-bold text-gray-700">{r.by}</span>
                              <span className="text-gray-400 ml-1">{fmtTime(r.at)}</span>
                              <p className="text-gray-600 mt-0.5">{r.text}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <button onClick={() => deleteUpdate(u.id)} className="text-gray-300 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═══ MESSAGES TAB ═══ */}
      {activeTab === 'messages' && (
        <div className="space-y-5">
          {/* Send Message */}
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
            <h2 className="text-base font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
              <Mail className="w-4 h-4 text-blue-500" /> Send Direct Message
            </h2>
            <div className="space-y-3">
              <select value={msgTo} onChange={e => setMsgTo(e.target.value)}
                className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400">
                <option value="">Select recipient...</option>
                {(() => {
                  let list = dbTeamMembers.filter(m => {
                    const email = m.email.toLowerCase()
                    const name = m.name.toLowerCase()
                    if (name.includes('gushan') || email.includes('gushan76542')) return false
                    if (name.includes('manikanta') || email.includes('manikantalohith')) return false
                    return true
                  })

                  const hasRupesh = list.some(m => m.email.toLowerCase() === 'rupeshrupak@adyapan.com')
                  if (!hasRupesh) {
                    list.push({
                      id: 'cmqi07ux20001r9fh708qkihr',
                      name: 'Rupesh Kumar Rupak',
                      email: 'rupeshrupak@adyapan.com',
                      role: 'TECH_LEAD'
                    })
                  }

                  list.sort((a, b) => a.name.localeCompare(b.name))

                  return list.map(m => {
                    const email = m.email.toLowerCase()
                    let roleName = m.role

                    if (email.includes('gulshan') || m.name.toLowerCase().includes('gulshan')) {
                      roleName = 'App Developer'
                    } else if (email === 'rupeshrupak@adyapan.com') {
                      roleName = 'Tech Team Leader'
                    } else {
                      const staticMember = teamMembers.find(t => t.email.toLowerCase() === email)
                      if (staticMember) {
                        roleName = staticMember.role
                      }
                    }

                    return (
                      <option key={m.id} value={m.email}>{m.name} — {roleName}</option>
                    )
                  })
                })()}
              </select>
              <textarea value={msgText} onChange={e => setMsgText(e.target.value)}
                placeholder="Type your message..."
                rows={3}
                className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 resize-none placeholder:text-gray-400" />
              <div className="flex items-center justify-between">
                <p className="text-xs text-gray-400">Messages are stored and visible to the recipient on their dashboard.</p>
                <Button
                  onClick={async () => {
                    if (!msgTo || !msgText.trim() || !profile) return
                    setSendingMsg(true); setMsgError(null); setMsgSuccess(null)
                    try {
                      const token = localStorage.getItem('crm_access_token')
                      const sessionId = localStorage.getItem('crm_session_id')
                      const headers: Record<string, string> = {
                        'Content-Type': 'application/json',
                      }
                      if (token) headers['Authorization'] = `Bearer ${token}`

                      const queryParams = sessionId ? `?sessionId=${sessionId}` : ''
                      const res = await fetch(apiUrl(`/messages/send${queryParams}`), {
                        method: 'POST',
                        headers,
                        body: JSON.stringify({
                          receiverEmail: msgTo,
                          message: msgText.trim()
                        })
                      })

                      const data = await res.json()
                      if (!res.ok) throw new Error(data.message || 'Failed to send')

                      setMsgText(''); setMsgTo('')
                      setMsgSuccess('Message sent successfully!')
                      setTimeout(() => setMsgSuccess(null), 3000)
                      fetchMessages()
                    } catch (e: any) {
                      setMsgError(e?.message || 'Failed to send')
                    } finally { setSendingMsg(false) }
                  }}
                  disabled={sendingMsg || !msgTo || !msgText.trim()}
                  className="bg-blue-500 hover:bg-blue-600 text-white gap-2 px-5">
                  {sendingMsg ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  Send
                </Button>
              </div>
              {msgError && <p className="text-xs text-red-600 flex items-center gap-1"><AlertCircle className="w-3.5 h-3.5" />{msgError}</p>}
              {msgSuccess && <p className="text-xs text-green-600 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" />{msgSuccess}</p>}
            </div>
          </div>

          {/* Inbox + Sent History */}
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-orange-500" /> Message History
              </h2>
              <button onClick={fetchMessages} className="flex items-center gap-1 text-xs text-gray-500 hover:text-orange-500 transition-colors">
                <RefreshCw className={cn("w-3.5 h-3.5", loadingMsgs && "animate-spin")} /> Refresh
              </button>
            </div>

            {loadingMsgs ? (
              <div className="flex justify-center py-8"><RefreshCw className="w-5 h-5 animate-spin text-orange-400" /></div>
            ) : (
              <div className="space-y-6">

                {/* ── Inbox ── */}
                <div>
                  <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5" /> Inbox
                    {myMessages.filter(m => !m.read).length > 0 && (
                      <span className="bg-blue-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full">
                        {myMessages.filter(m => !m.read).length} new
                      </span>
                    )}
                  </h3>
                  {myMessages.length === 0 ? (
                    <div className="text-center py-6 text-gray-400">
                      <Mail className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      <p className="text-sm">No messages received yet</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {myMessages.map((msg: any) => (
                        <div
                          key={msg.id}
                          onClick={() => openChat(msg.partnerId, msg.from_name, msg.partnerEmail)}
                          className={cn(
                            "rounded-xl p-3.5 border cursor-pointer transition-all",
                            msg.read 
                              ? "bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700 hover:bg-gray-100/70" 
                              : "bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 hover:bg-blue-100/50"
                          )}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-gray-900 dark:text-white">{msg.from_name}</span>
                              {!msg.read && (
                                <span className="text-[9px] bg-blue-500 text-white font-bold px-1.5 py-0.5 rounded-full uppercase">
                                  {msg.unreadCount > 1 ? `${msg.unreadCount} new` : 'Unread'}
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-gray-400">{fmtTime(msg.created_at)}</span>
                          </div>
                          <p className="text-xs text-gray-400 italic">Tap to view conversation</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="border-t border-gray-100 dark:border-gray-800" />

                {/* ── Sent ── */}
                <div>
                  <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3 flex items-center gap-1.5">
                    <Send className="w-3.5 h-3.5" /> Sent
                    {sentMessages.length > 0 && (
                      <span className="text-[10px] text-gray-400 font-normal normal-case">{sentMessages.length} message{sentMessages.length !== 1 ? 's' : ''}</span>
                    )}
                  </h3>
                  {sentMessages.length === 0 ? (
                    <div className="text-center py-6 text-gray-400">
                      <Send className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      <p className="text-sm">No messages sent yet</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {sentMessages.map((msg: any) => {
                        const recipient = dbTeamMembers.find(m => m.email.toLowerCase() === msg.to_email.toLowerCase())
                        const partnerId = recipient?.id || ''
                        return (
                          <div
                            key={msg.id}
                            onClick={() => {
                              if (partnerId) {
                                openChat(partnerId, msg.to_name, msg.to_email)
                              }
                            }}
                            className="rounded-xl p-3.5 border bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700 cursor-pointer hover:bg-gray-100/70 transition-all"
                          >
                            <div className="flex items-center justify-between mb-1">
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] text-gray-400">To:</span>
                                <span className="text-sm font-bold text-gray-900 dark:text-white">
                                  {msg.to_name}
                                </span>
                                {msg.read
                                  ? <span className="text-[9px] text-green-600 flex items-center gap-0.5"><CheckCircle2 className="w-3 h-3" /> Read</span>
                                  : <span className="text-[9px] text-gray-400">Delivered</span>
                                }
                              </div>
                              <span className="text-[10px] text-gray-400">{fmtTime(msg.created_at)}</span>
                            </div>
                            <p className="text-xs text-gray-400 italic">Tap to view conversation</p>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>

              </div>
            )}
          </div>

          {/* Conversation Chat Modal */}
          <Modal 
            open={chatOpen} 
            onClose={() => { setChatOpen(false); setOpenChatPartner(null) }} 
            title={openChatPartner ? `${openChatPartner.name}` : 'Conversation'}
            size="lg"
          >
            <div className="flex flex-col h-[60dvh]">
              {/* Messages area */}
              <div className="flex-1 overflow-y-auto pr-1 space-y-4 mb-4 flex flex-col p-4 bg-gray-50 dark:bg-gray-900/50 rounded-2xl border border-gray-100 dark:border-gray-800">
                {loadingChat ? (
                  <div className="flex-1 flex items-center justify-center">
                    <RefreshCw className="w-6 h-6 animate-spin text-orange-500" />
                  </div>
                ) : activeConversation.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-gray-400">
                    <Mail className="w-12 h-12 mb-2 opacity-30" />
                    <p className="text-sm">No messages yet. Start the conversation!</p>
                  </div>
                ) : (
                  activeConversation.map((msg: any) => {
                    const myId = typeof window !== 'undefined' ? localStorage.getItem('crm_user_id') : null
                    const isMe = msg.senderId === myId
                    const senderName = isMe ? 'You' : (openChatPartner?.name || 'Partner')
                    return (
                      <div key={msg.id} className={cn("flex flex-col max-w-[80%]", isMe ? "self-end items-end" : "self-start items-start")}>
                        <span className="text-[10px] text-gray-400 dark:text-gray-500 mb-0.5 px-1.5 font-medium">
                          {senderName}
                        </span>
                        <div className={cn(
                          "px-4 py-2.5 rounded-2xl text-sm shadow-sm",
                          isMe 
                            ? "bg-orange-500 text-white rounded-tr-none" 
                            : "bg-white dark:bg-gray-800 text-gray-950 dark:text-gray-50 border border-gray-100 dark:border-gray-700 rounded-tl-none"
                        )}>
                          <p className="whitespace-pre-wrap break-words">{msg.message}</p>
                        </div>
                        <div className="flex items-center gap-1.5 mt-1 px-1 text-[10px] text-gray-400">
                          <span>{fmtTime(msg.createdAt)}</span>
                          {isMe && (
                            <span>
                              {msg.isRead 
                                ? <span className="text-green-600 font-medium">Seen</span> 
                                : <span>Delivered</span>
                              }
                            </span>
                          )}
                        </div>
                      </div>
                    )
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Input Area — WhatsApp style with full emoji & attachments */}
              <div className="pt-2 border-t border-gray-100 dark:border-gray-800 space-y-2">
                {/* Emoji Picker - Full categories */}
                <div id="emoji-panel-tech" className="hidden bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg p-3 max-h-48 overflow-y-auto">
                  {[
                    { label: '😊 Smileys', emojis: ['😀','😃','😄','😁','😆','😅','🤣','😂','🙂','😊','😇','🥰','😍','🤩','😘','😗','😚','😙','🥲','😋','😛','😜','🤪','😝','🤑','🤗','🤭','🤫','🤔','🫡'] },
                    { label: '👋 Gestures', emojis: ['👋','🤚','✋','🖖','👌','🤌','🤏','✌️','🤞','🤟','🤘','🤙','👈','👉','👆','👇','☝️','👍','👎','✊','👊','🤛','🤜','👏','🙌','🫶','🤝','🙏'] },
                    { label: '❤️ Hearts', emojis: ['❤️','🧡','💛','💚','💙','💜','🖤','🤍','🤎','💔','💕','💞','💓','💗','💖','💘','💝'] },
                    { label: '🎉 Celebrate', emojis: ['🎉','🎊','🎈','🎁','🎀','🎆','🎇','✨','🎯','🏆','🥇','🥈','🥉','🏅','💯','🔥','⭐','💪','🫡'] },
                    { label: '💼 Work', emojis: ['💼','📱','💻','🖥️','📞','📧','📝','📋','📎','🔗','✅','❌','⚠️','💡','🔔','🕐','📌','🗂️','📊','📈'] },
                  ].map(cat => (
                    <div key={cat.label} className="mb-2">
                      <p className="text-[10px] text-gray-400 font-bold mb-1">{cat.label}</p>
                      <div className="flex flex-wrap gap-0.5">
                        {cat.emojis.map((emoji, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => {
                              setChatInputText(prev => prev + emoji)
                            }}
                            className="w-7 h-7 flex items-center justify-center text-base hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  {/* Emoji toggle */}
                  <button
                    type="button"
                    onClick={() => document.getElementById('emoji-panel-tech')?.classList.toggle('hidden')}
                    className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-gray-100 dark:hover:bg-gray-800 text-xl transition-colors"
                  >
                    😊
                  </button>

                  {/* Photo/Video attachment */}
                  <label className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 cursor-pointer transition-colors">
                    <input
                      type="file"
                      accept="image/*,video/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0]
                        if (!file) return
                        // Send as text message with file info for now
                        const isImage = file.type.startsWith('image/')
                        const emoji = isImage ? '📷' : '🎬'
                        setChatInputText(prev => prev + `${emoji} [${file.name}]`)
                        e.target.value = ''
                      }}
                    />
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48"/></svg>
                  </label>

                  {/* Text input */}
                  <input
                    type="text"
                    value={chatInputText}
                    onChange={e => setChatInputText(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault()
                        sendChatMessage()
                        document.getElementById('emoji-panel-tech')?.classList.add('hidden')
                      }
                    }}
                    onFocus={() => document.getElementById('emoji-panel-tech')?.classList.add('hidden')}
                    placeholder="Type a message..."
                    disabled={sendingChatMsg}
                    autoComplete="off"
                    className="flex-1 bg-gray-100 dark:bg-gray-800 border-0 rounded-full px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 focus:bg-white dark:focus:bg-gray-700"
                  />

                  {/* Send button */}
                  <button
                    type="button"
                    onClick={() => {
                      sendChatMessage()
                      document.getElementById('emoji-panel-tech')?.classList.add('hidden')
                    }}
                    disabled={sendingChatMsg || !chatInputText.trim()}
                    className="w-9 h-9 rounded-full bg-orange-500 hover:bg-orange-600 text-white flex items-center justify-center disabled:opacity-40 transition-colors"
                  >
                    {sendingChatMsg ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>
          </Modal>
        </div>
      )}

      {/* ═══ PROJECTS TAB ═══ */}
      {activeTab === 'projects' && (
        <div className="space-y-5">
          {/* Assigned Tasks for tech members */}
          {isTech && (
            <div>
              <h3 className="text-sm font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wide mb-3">📋 Tasks Assigned to Me</h3>
              {updates.filter(u => u.update_text?.startsWith('[ASSIGNED BY LEADER')).length === 0 ? (
                <div className="text-center py-8 bg-white dark:bg-gray-900 border border-dashed border-gray-200 dark:border-gray-700 rounded-2xl">
                  <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                  <p className="text-sm text-gray-500">No tasks assigned for {selectedDate}</p>
                  <p className="text-xs text-gray-400 mt-1">Use the date picker below to check other days</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {updates.filter(u => u.update_text?.startsWith('[ASSIGNED BY LEADER')).map(u => (
                    <div key={u.id} className="bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-800/40 rounded-2xl p-4">
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-orange-500 flex items-center justify-center flex-shrink-0">
                            <Zap className="w-3.5 h-3.5 text-white" />
                          </div>
                          <div>
                            <span className="text-xs font-bold text-orange-600 dark:text-orange-400">Assigned by Leader</span>
                            <span className="ml-2 text-xs text-gray-400">{u.work_date}</span>
                          </div>
                        </div>
                        <Badge className={cn('text-[10px] border-0', u.status === 'completed' ? 'bg-green-100 text-green-700' : u.status === 'in-progress' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600')}>
                          {u.status}
                        </Badge>
                      </div>
                      <p className="text-sm text-gray-800 dark:text-gray-200 leading-relaxed pl-9">
                        {u.update_text.replace(/^\[ASSIGNED BY LEADER:[^\]]*\]\s*/, '')}
                      </p>
                      <div className="flex items-center gap-3 mt-2 pl-9">
                        <span className="text-xs text-gray-400 bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded">{u.project}</span>
                        {typeof u.progress === 'number' && (
                          <span className="text-xs text-gray-400">{u.progress}% done</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {/* Date picker for tasks */}
              <div className="flex items-center gap-2 mt-3">
                <CalendarDays className="w-4 h-4 text-gray-400" />
                <input type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)}
                  className="text-xs border border-gray-200 dark:border-gray-700 rounded-lg px-2 py-1 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300" />
                <Button variant="ghost" size="sm" onClick={() => { fetchUpdates(); fetchProjectOverrides(); }} className="h-7 text-xs gap-1">
                  <RefreshCw className="w-3 h-3" /> Refresh
                </Button>
              </div>
            </div>
          )}

          {/* Header with Add Project button (leader only) */}
          {isLeader && (
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wide">All Projects</h3>
              <Button className="bg-orange-500 hover:bg-orange-600 text-white gap-2" size="sm" onClick={() => setAddProjectOpen(true)}>
                <Plus className="w-4 h-4" /> Add Project
              </Button>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {mergedProjects.map(displayProject => {
            const cfg = STATUS_CFG[displayProject.status] || STATUS_CFG['in-progress']
            const SI = cfg.icon; const PI = PROJECT_ICONS[displayProject.name] || Code
            return (
              <div key={displayProject.id} className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-md flex-shrink-0"><PI className="w-5 h-5 text-white" /></div>
                    <div>
                      <h3 className="font-bold text-sm text-gray-900 dark:text-white">{displayProject.name}</h3>
                      <Badge className={cn('text-[10px] border-0 mt-0.5', cfg.cls)}><SI className="w-2.5 h-2.5 mr-1" />{cfg.label}</Badge>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {displayProject.url && <a href={displayProject.url} target="_blank" rel="noopener noreferrer" className="text-gray-400 hover:text-blue-500"><ExternalLink className="w-4 h-4" /></a>}
                    {/* Edit button — only Tech Team Leader can edit projects */}
                    {isLeader && (
                      <>
                        <button onClick={() => openEditProject(displayProject)}
                          className="text-gray-300 hover:text-orange-500 transition-colors" title="Update project progress">
                          <Pencil className="w-4 h-4" />
                        </button>
                        {/* Delete button — only Rupesh can delete projects */}
                        {profile?.email === LEADER_EMAIL && (
                          <button onClick={() => openDeleteProject(displayProject)}
                            className="text-gray-300 hover:text-red-500 transition-colors" title="Delete project">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
                <p className="text-xs text-gray-500 mb-4 leading-relaxed">{displayProject.description}</p>
                <div className="mb-3">
                  <div className="flex justify-between mb-1.5">
                    <span className="text-[10px] text-gray-400 uppercase font-medium">Progress</span>
                    <span className="text-[11px] font-bold text-gray-700 dark:text-gray-300">{displayProject.progress}%</span>
                  </div>
                  <div className="h-1.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                    <div className={cn('h-full rounded-full', displayProject.progress===100?'bg-green-500':displayProject.progress>=60?'bg-blue-500':displayProject.progress>=30?'bg-orange-400':'bg-yellow-400')} style={{width:`${displayProject.progress}%`}} />
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {displayProject.tech.map(t => <span key={t} className="px-2 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-[10px] font-medium text-gray-600">{t}</span>)}
                </div>
                {displayProject.progress >= 100 && (
                  <div className="mt-3">
                    <div className="flex items-center gap-1.5 text-green-600 text-xs font-medium mb-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Project Complete
                    </div>
                    <div className="bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-950/20 dark:to-emerald-950/20 border border-green-100 dark:border-green-900/40 rounded-xl p-2.5 text-center text-xs text-green-700 dark:text-green-400 font-semibold animate-pulse">
                      🎉 Congratulations! {displayProject.name} has got live!
                    </div>
                  </div>
                )}
              </div>
            )
          })}
          </div>

          {/* Add Project Modal */}
          {addProjectOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <button className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setAddProjectOpen(false)} />
              <div className="relative bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md p-6">
                <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-4">Add New Project</h2>
                <div className="space-y-3">
                  <div><label className="text-xs font-medium text-gray-600 mb-1 block">Project Name *</label><Input value={newProject.name} onChange={e => setNewProject({...newProject, name: e.target.value})} placeholder="e.g. Adyapan LMS" /></div>
                  <div><label className="text-xs font-medium text-gray-600 mb-1 block">Description</label><Input value={newProject.description} onChange={e => setNewProject({...newProject, description: e.target.value})} placeholder="Short description" /></div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><label className="text-xs font-medium text-gray-600 mb-1 block">Status</label>
                      <select value={newProject.status} onChange={e => setNewProject({...newProject, status: e.target.value})} className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm">
                        <option value="planning">Planning</option><option value="in-progress">In Progress</option><option value="live">Live</option>
                      </select>
                    </div>
                    <div><label className="text-xs font-medium text-gray-600 mb-1 block">Progress %</label><Input type="number" min="0" max="100" value={newProject.progress} onChange={e => setNewProject({...newProject, progress: e.target.value})} placeholder="0-100" /></div>
                  </div>
                  <div><label className="text-xs font-medium text-gray-600 mb-1 block">Tech Stack (comma separated)</label><Input value={newProject.tech} onChange={e => setNewProject({...newProject, tech: e.target.value})} placeholder="Next.js, Flutter, Firebase" /></div>
                  <div><label className="text-xs font-medium text-gray-600 mb-1 block">URL (optional)</label><Input value={newProject.url} onChange={e => setNewProject({...newProject, url: e.target.value})} placeholder="https://..." /></div>
                </div>
                <div className="flex gap-3 mt-5">
                  <Button variant="outline" className="flex-1" onClick={() => setAddProjectOpen(false)}>Cancel</Button>
                  <Button className="flex-1 bg-orange-500 hover:bg-orange-600 text-white" onClick={handleAddProject} disabled={!newProject.name.trim()}>Add Project</Button>
                </div>
              </div>
            </div>
          )}

          {/* ── Edit Project Modal ── */}
          {editProjectOpen && editingProject && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <button className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setEditProjectOpen(false)} />
              <div className="relative bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md p-6">
                {/* Header */}
                <div className="flex items-center gap-3 mb-5">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center flex-shrink-0">
                    {React.createElement(PROJECT_ICONS[editingProject.name] || Code, { className: 'w-5 h-5 text-white' })}
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-gray-900 dark:text-white">{editingProject.name}</h2>
                    <p className="text-xs text-gray-500">Update project progress</p>
                  </div>
                  <button onClick={() => setEditProjectOpen(false)} className="ml-auto text-gray-400 hover:text-gray-600">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-4">
                  {/* Progress slider */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">Progress</label>
                      <span className={cn("text-sm font-bold px-2 py-0.5 rounded-full",
                        Number(editProjectData.progress) >= 100 ? "bg-green-100 text-green-700" :
                        Number(editProjectData.progress) >= 50 ? "bg-blue-100 text-blue-700" : "bg-orange-100 text-orange-700"
                      )}>{editProjectData.progress}%</span>
                    </div>
                    <input type="range" min={0} max={100} step={5}
                      value={editProjectData.progress}
                      onChange={e => setEditProjectData(d => ({ ...d, progress: e.target.value }))}
                      className="w-full h-2.5 rounded-lg appearance-none cursor-pointer accent-orange-500 mb-2" />
                    {/* Quick % buttons */}
                    <div className="flex flex-wrap gap-1.5">
                      {[25, 50, 75, 90, 100].map(v => (
                        <button key={v} onClick={() => setEditProjectData(d => ({ ...d, progress: String(v) }))}
                          className={cn("px-2.5 py-1 rounded-lg text-xs font-bold transition-colors",
                            Number(editProjectData.progress) === v
                              ? "bg-orange-500 text-white"
                              : "bg-gray-100 dark:bg-gray-800 text-gray-600 hover:border-orange-300 hover:text-orange-600")}>
                          {v}%
                        </button>
                      ))}
                    </div>
                    <div className="mt-2 h-2 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                      <div className={cn("h-full rounded-full transition-all",
                        Number(editProjectData.progress) >= 100 ? "bg-green-500" :
                        Number(editProjectData.progress) >= 50 ? "bg-blue-500" : "bg-orange-400")}
                        style={{ width: `${editProjectData.progress}%` }} />
                    </div>
                  </div>

                  {/* Status */}
                  <div>
                    <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5 block">Status</label>
                    <select value={editProjectData.status}
                      onChange={e => setEditProjectData(d => ({ ...d, status: e.target.value }))}
                      className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400">
                      <option value="planning">Planning</option>
                      <option value="in-progress">In Progress</option>
                      <option value="live">Live</option>
                    </select>
                  </div>

                  {/* Note to admin */}
                  <div>
                    <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5 block flex items-center gap-1">
                      <MessageSquare className="w-3.5 h-3.5" /> Note for Admin <span className="font-normal text-gray-400">(optional)</span>
                    </label>
                    <textarea value={editProjectData.note}
                      onChange={e => setEditProjectData(d => ({ ...d, note: e.target.value }))}
                      placeholder="e.g. All features done, ready for review..."
                      rows={2}
                      className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 resize-none placeholder:text-gray-400" />
                  </div>

                  {/* 100% complete callout */}
                  {Number(editProjectData.progress) >= 100 && (
                    <div className="flex items-center gap-2 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl px-4 py-3">
                      <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0" />
                      <p className="text-xs text-green-700 dark:text-green-400 font-medium">
                        Marking 100% will notify Admin that this project is complete and ready for review.
                      </p>
                    </div>
                  )}

                  {/* Save msg */}
                  {projectSaveMsg && (
                    <p className={cn("text-xs flex items-center gap-1 font-medium",
                      projectSaveMsg.startsWith('Error') ? "text-red-600" : "text-green-600")}>
                      {projectSaveMsg.startsWith('Error') ? <AlertCircle className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                      {projectSaveMsg}
                    </p>
                  )}
                </div>

                <div className="flex gap-3 mt-5">
                  <Button variant="outline" className="flex-1" onClick={() => setEditProjectOpen(false)}>Cancel</Button>
                  <Button
                    className={cn("flex-1 text-white gap-2", Number(editProjectData.progress) >= 100 ? "bg-green-500 hover:bg-green-600" : "bg-orange-500 hover:bg-orange-600")}
                    onClick={saveProjectEdit} disabled={savingProject}>
                    {savingProject ? <RefreshCw className="w-4 h-4 animate-spin" /> : Number(editProjectData.progress) >= 100 ? <Flag className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                    {Number(editProjectData.progress) >= 100 ? 'Mark Complete & Notify Admin' : 'Save Progress'}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* ── Delete Project Confirmation Modal (Step 1) ── */}
          {deleteProjectOpen && deletingProject && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <button className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={cancelDelete} />
              <div className="relative bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 rounded-xl bg-red-100 dark:bg-red-900/20 flex items-center justify-center">
                    <Trash2 className="w-6 h-6 text-red-600" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-gray-900 dark:text-white">Delete Project</h2>
                    <p className="text-xs text-gray-500">This action requires confirmation</p>
                  </div>
                  <button onClick={cancelDelete} className="ml-auto text-gray-400 hover:text-gray-600">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-800 rounded-xl p-4 mb-4">
                  <p className="text-sm text-red-800 dark:text-red-200 font-medium mb-2">
                    Are you sure you want to permanently delete this project?
                  </p>
                  <p className="text-xs text-red-700 dark:text-red-300">
                    <strong>Project: {deletingProject.name}</strong>
                  </p>
                  <p className="text-xs text-red-600 dark:text-red-400 mt-2">
                    ⚠️ This action cannot be undone.
                  </p>
                </div>

                <div className="flex gap-3">
                  <Button variant="outline" className="flex-1" onClick={cancelDelete}>
                    Cancel
                  </Button>
                  <Button 
                    className="flex-1 bg-red-500 hover:bg-red-600 text-white"
                    onClick={proceedToVerification}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* ── Delete Project Verification Modal (Step 2) ── */}
          {deleteVerifyOpen && deletingProject && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <button className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={cancelDelete} />
              <div className="relative bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 rounded-xl bg-red-100 dark:bg-red-900/20 flex items-center justify-center">
                    <AlertCircle className="w-6 h-6 text-red-600" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-gray-900 dark:text-white">Final Verification</h2>
                    <p className="text-xs text-gray-500">Type project name to confirm</p>
                  </div>
                  <button onClick={cancelDelete} className="ml-auto text-gray-400 hover:text-gray-600">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="mb-4">
                  <p className="text-sm text-gray-700 dark:text-gray-300 mb-3">
                    To confirm deletion, please type the project name exactly in <strong>CAPITAL LETTERS</strong>:
                  </p>
                  
                  <div className="bg-gray-100 dark:bg-gray-800 rounded-lg p-3 mb-3">
                    <p className="text-sm font-mono font-bold text-gray-900 dark:text-white">
                      {deletingProject.name.toUpperCase()}
                    </p>
                  </div>

                  <input
                    type="text"
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    placeholder="Type project name in CAPITALS"
                    className="w-full bg-white dark:bg-gray-800 border-2 border-gray-300 dark:border-gray-700 rounded-xl px-4 py-3 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-red-400 focus:border-transparent"
                    disabled={deletingInProgress}
                  />

                  {deleteConfirmText && !deleteVerificationValid && (
                    <p className="text-xs text-red-600 mt-2">
                      ❌ Text does not match. Please type exactly: <strong>{deletingProject.name.toUpperCase()}</strong>
                    </p>
                  )}

                  {deleteVerificationValid && (
                    <p className="text-xs text-green-600 mt-2">
                      ✅ Verification successful
                    </p>
                  )}
                </div>

                <div className="flex gap-3">
                  <Button 
                    variant="outline" 
                    className="flex-1" 
                    onClick={cancelDelete}
                    disabled={deletingInProgress}
                  >
                    Cancel
                  </Button>
                  <Button 
                    className="flex-1 bg-red-500 hover:bg-red-600 text-white disabled:opacity-50 disabled:cursor-not-allowed"
                    onClick={confirmDeleteProject}
                    disabled={!deleteVerificationValid || deletingInProgress}
                  >
                    {deletingInProgress ? 'Deleting...' : 'Delete Project'}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ═══ TEAM TAB ═══ */}
      {activeTab === 'team' && (
        <div className="space-y-6">
          {/* Charts Section */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Project Progress Chart */}
            <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-blue-500" /> Project Progress
              </h3>
              <div className="space-y-3">
                {mergedProjects.map(p => (
                  <div key={p.id}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-medium text-gray-700 dark:text-gray-300">{p.name}</span>
                      <span className="text-[11px] font-bold text-gray-600">{p.progress}%</span>
                    </div>
                    <div className="h-3 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                      <div className={cn("h-full rounded-full transition-all",
                        p.progress===100?"bg-green-500":p.progress>=60?"bg-blue-500":p.progress>=30?"bg-orange-400":"bg-yellow-400")}
                        style={{width:`${p.progress}%`}} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Team Skills Distribution */}
            <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                <Users className="w-4 h-4 text-orange-500" /> Team by Role
              </h3>
              <div className="space-y-3">
                {Object.entries(teamMembers.reduce<Record<string,number>>((acc, m) => { acc[m.role] = (acc[m.role]||0) + 1; return acc }, {})).map(([r, count]) => (
                  <div key={r} className="flex items-center gap-3 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg p-1.5 -m-1.5 transition-colors" onClick={() => setRolePopup(r)}>
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-medium text-gray-700 dark:text-gray-300 hover:text-blue-600">{r}</span>
                        <span className="text-[11px] font-bold text-gray-600">{count}</span>
                      </div>
                      <div className="h-2.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                        <div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500"
                          style={{width:`${(count/teamMembers.length)*100}%`}} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Project Status Summary */}
            <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                <Zap className="w-4 h-4 text-green-500" /> Project Status Summary
              </h3>
              <div className="grid grid-cols-3 gap-3">
                <div className="text-center bg-green-50 dark:bg-green-900/20 rounded-xl p-4">
                  <CheckCircle2 className="w-6 h-6 text-green-500 mx-auto mb-1" />
                  <p className="text-2xl font-bold text-green-700">{mergedProjects.filter(p=>p.status==='live').length}</p>
                  <p className="text-[10px] text-green-600 font-medium uppercase">Live</p>
                </div>
                <div className="text-center bg-blue-50 dark:bg-blue-900/20 rounded-xl p-4">
                  <Clock className="w-6 h-6 text-blue-500 mx-auto mb-1" />
                  <p className="text-2xl font-bold text-blue-700">{mergedProjects.filter(p=>p.status==='in-progress').length}</p>
                  <p className="text-[10px] text-blue-600 font-medium uppercase">In Progress</p>
                </div>
                <div className="text-center bg-yellow-50 dark:bg-yellow-900/20 rounded-xl p-4">
                  <AlertCircle className="w-6 h-6 text-yellow-500 mx-auto mb-1" />
                  <p className="text-2xl font-bold text-yellow-700">{mergedProjects.filter(p=>p.status==='planning').length}</p>
                  <p className="text-[10px] text-yellow-600 font-medium uppercase">Planning</p>
                </div>
              </div>
              <div className="mt-4">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs text-gray-500 font-medium">Overall Completion</span>
                  <span className="text-xs font-bold text-gray-700">{Math.round(mergedProjects.reduce((s,p)=>s+p.progress,0)/mergedProjects.length)}%</span>
                </div>
                <div className="h-3 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                  <div className="h-full rounded-full bg-gradient-to-r from-green-500 via-blue-500 to-indigo-500"
                    style={{width:`${Math.round(mergedProjects.reduce((s,p)=>s+p.progress,0)/mergedProjects.length)}%`}} />
                </div>
              </div>
            </div>

            {/* Team Stats */}
            <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-purple-500" /> Team Statistics
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-3 text-center">
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">{teamMembers.length}</p>
                  <p className="text-[10px] text-gray-500 font-medium uppercase mt-1">Total Members</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-3 text-center">
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">{teamMembers.filter(m=>m.status==='active').length}</p>
                  <p className="text-[10px] text-gray-500 font-medium uppercase mt-1">Active</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-3 text-center">
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">{teamMembers.filter(m=>m.role.includes('Developer')).length}</p>
                  <p className="text-[10px] text-gray-500 font-medium uppercase mt-1">Developers</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-3 text-center">
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">{new Set(teamMembers.flatMap(m=>m.skills)).size}</p>
                  <p className="text-[10px] text-gray-500 font-medium uppercase mt-1">Unique Skills</p>
                </div>
              </div>
            </div>
          </div>

          {/* Team Members Grid */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wide">Team Members</h3>
              <div className="flex items-center gap-3">
                {isLeader && (
                  <Button className="bg-orange-500 hover:bg-orange-600 text-white text-xs h-9 px-3 rounded-xl" onClick={() => { setMemberForm({ name: '', role: '', email: '', phone: '', skills: '', joinedAt: new Date().toISOString().slice(0,10) }); setAddMemberOpen(true) }}>
                    <Plus className="h-3.5 w-3.5 mr-1.5" />Add Member
                  </Button>
                )}
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <Input placeholder="Search..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                    className="pl-9 h-9 bg-gray-50 border-gray-200 rounded-xl text-sm" />
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredMembers.map(member => {
                const RI = ROLE_ICONS[member.role] || Code
                const isL = member.role.includes('Team Leader')
                return (
                  <div key={member.id}
                    className={cn('bg-white dark:bg-gray-900 border rounded-2xl p-5 shadow-sm hover:shadow-md transition-all',
                    isL ? 'border-orange-300 ring-1 ring-orange-200' : 'border-gray-200 hover:border-blue-200')}>
                    {isL && <Badge className="bg-orange-100 text-orange-700 border-0 text-[10px] font-bold uppercase mb-3">★ Team Leader</Badge>}
                    <div className="flex items-center gap-3 mb-3 cursor-pointer" onClick={() => setSelectedMember(member)}>
                      <div className={cn('w-12 h-12 rounded-xl flex items-center justify-center shadow-md', isL ? 'bg-gradient-to-br from-orange-500 to-red-500' : 'bg-gradient-to-br from-blue-500 to-indigo-600')}>
                        <span className="text-white text-base font-bold">{member.name.split(' ').map(n=>n[0]).join('').slice(0,2)}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-bold text-gray-900 dark:text-white truncate">{member.name}</h3>
                        <p className="text-[11px] text-gray-500 flex items-center gap-1"><RI className="h-3 w-3" />{member.role}</p>
                      </div>
                    </div>
                    {member.email && <p className="flex items-center gap-1.5 text-[11px] text-gray-500 mb-2"><Mail className="h-3 w-3 text-gray-400" /><span className="truncate">{member.email}</span></p>}
                    <div className="flex flex-wrap gap-1 mb-3">
                      {member.skills.slice(0,3).map(s => <span key={s} className="px-1.5 py-0.5 rounded bg-gray-100 text-[10px] font-medium text-gray-600">{s}</span>)}
                      {member.skills.length > 3 && <span className="px-1.5 py-0.5 rounded bg-gray-100 text-[10px] font-medium text-gray-500">+{member.skills.length-3}</span>}
                    </div>
                    <div className="pt-3 border-t border-gray-100 flex items-center justify-between">
                      <span className="text-[10px] text-gray-400">Joined {new Date(member.joinedAt).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</span>
                      {isLeader && !isL ? (
                        <div className="flex items-center gap-1.5">
                          <button onClick={(e) => { e.stopPropagation(); setSelectedMember(member) }} className="p-1.5 rounded-lg text-blue-500 hover:bg-blue-50 transition-colors" title="View"><Eye className="w-3.5 h-3.5" /></button>
                          <button onClick={(e) => { e.stopPropagation(); setEditingMember(member); setMemberForm({ name: member.name, role: member.role, email: member.email, phone: member.phone, skills: member.skills.join(', '), joinedAt: member.joinedAt }); setEditMemberOpen(true) }} className="p-1.5 rounded-lg text-orange-500 hover:bg-orange-50 transition-colors" title="Edit"><Edit2 className="w-3.5 h-3.5" /></button>
                          <button onClick={(e) => { e.stopPropagation(); setEditingMember(member); setDeleteMemberOpen(true) }} className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 transition-colors" title="Delete"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      ) : (
                        <span className="text-[10px] text-blue-500 font-medium cursor-pointer" onClick={() => setSelectedMember(member)}>View Details →</span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* ═══ ROLE MEMBERS POPUP ═══ */}
      {rolePopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setRolePopup(null)} />
          <div className="relative bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl shadow-2xl w-full max-w-md max-h-[80vh] overflow-hidden flex flex-col">
            <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between flex-shrink-0">
              <div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white">{rolePopup}</h3>
                <p className="text-xs text-gray-500 mt-0.5">{teamMembers.filter(m => m.role === rolePopup).length} member{teamMembers.filter(m => m.role === rolePopup).length !== 1 ? 's' : ''}</p>
              </div>
              <button onClick={() => setRolePopup(null)} className="text-gray-400 hover:text-gray-600 text-xl leading-none p-1">×</button>
            </div>
            <div className="overflow-y-auto flex-1 p-4 space-y-3">
              {teamMembers.filter(m => m.role === rolePopup).map(member => (
                <div key={member.id} className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors cursor-pointer" onClick={() => { setRolePopup(null); setSelectedMember(member) }}>
                  <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0',
                    member.role.includes('Leader') ? 'bg-gradient-to-br from-orange-500 to-red-500' : 'bg-gradient-to-br from-blue-500 to-indigo-600')}>
                    <span className="text-white text-sm font-bold">{member.name.split(' ').map(n => n[0]).join('').slice(0, 2)}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">{member.name}</p>
                    <p className="text-xs text-gray-500 truncate">{member.email}</p>
                  </div>
                  <div className="flex flex-wrap gap-1 max-w-[120px]">
                    {member.skills.slice(0, 2).map(s => (
                      <span key={s} className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-900/30 text-[9px] font-medium text-blue-600 dark:text-blue-400">{s}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ═══ ADD MEMBER MODAL (Tech Lead Only) ═══ */}
      <Modal open={addMemberOpen} onClose={() => setAddMemberOpen(false)} title="Add Team Member">
        <div className="space-y-4">
          {[['Full Name','name','text'],['Role / Designation','role','text'],['Email','email','email'],['Phone','phone','tel'],['Skills (comma-separated)','skills','text'],['Joining Date','joinedAt','date']].map(([l,f,t]) => (
            <div key={f}><label className="text-sm font-semibold text-gray-700 block mb-1">{l}</label><Input type={t} value={(memberForm as any)[f]} onChange={e => setMemberForm(p => ({ ...p, [f]: e.target.value }))} placeholder={l} /></div>
          ))}
          <div className="flex gap-3 pt-2">
            <Button className="flex-1 bg-orange-500 hover:bg-orange-600 text-white" onClick={() => {
              if (!memberForm.name || !memberForm.email) return
              const newMember: TechMember = {
                id: `tm-${Date.now()}`,
                name: memberForm.name.trim(),
                role: memberForm.role.trim() || 'Software Developer',
                email: memberForm.email.trim().toLowerCase(),
                phone: memberForm.phone.trim(),
                skills: memberForm.skills.split(',').map(s => s.trim()).filter(Boolean),
                status: 'active',
                joinedAt: memberForm.joinedAt || new Date().toISOString().slice(0,10),
              }
              setTeamMembers(prev => [...prev, newMember])
              setAddMemberOpen(false)
              setMemberForm({ name: '', role: '', email: '', phone: '', skills: '', joinedAt: '' })
            }}>Add Member</Button>
            <Button variant="outline" className="flex-1" onClick={() => setAddMemberOpen(false)}>Cancel</Button>
          </div>
        </div>
      </Modal>

      {/* ═══ EDIT MEMBER MODAL (Tech Lead Only) ═══ */}
      <Modal open={editMemberOpen} onClose={() => setEditMemberOpen(false)} title="Edit Team Member">
        <div className="space-y-4">
          {[['Full Name','name','text'],['Role / Designation','role','text'],['Email','email','email'],['Phone','phone','tel'],['Skills (comma-separated)','skills','text'],['Joining Date','joinedAt','date']].map(([l,f,t]) => (
            <div key={f}><label className="text-sm font-semibold text-gray-700 block mb-1">{l}</label><Input type={t} value={(memberForm as any)[f]} onChange={e => setMemberForm(p => ({ ...p, [f]: e.target.value }))} placeholder={l} /></div>
          ))}
          <div className="flex gap-3 pt-2">
            <Button className="flex-1 bg-orange-500 hover:bg-orange-600 text-white" onClick={() => {
              if (!editingMember || !memberForm.name) return
              setTeamMembers(prev => prev.map(m => m.id === editingMember.id ? {
                ...m,
                name: memberForm.name.trim(),
                role: memberForm.role.trim() || m.role,
                email: memberForm.email.trim().toLowerCase() || m.email,
                phone: memberForm.phone.trim(),
                skills: memberForm.skills.split(',').map(s => s.trim()).filter(Boolean),
                joinedAt: memberForm.joinedAt || m.joinedAt,
              } : m))
              setEditMemberOpen(false)
              setEditingMember(null)
            }}>Save Changes</Button>
            <Button variant="outline" className="flex-1" onClick={() => setEditMemberOpen(false)}>Cancel</Button>
          </div>
        </div>
      </Modal>

      {/* ═══ DELETE MEMBER MODAL (Tech Lead Only) ═══ */}
      <Modal open={deleteMemberOpen} onClose={() => setDeleteMemberOpen(false)} title="Remove Team Member">
        <div className="space-y-4">
          <p className="text-gray-600">Are you sure you want to remove <strong>{editingMember?.name}</strong> from the tech team?</p>
          <p className="text-xs text-gray-400">This will remove the member from the team list.</p>
          <div className="flex gap-3 pt-2">
            <Button className="flex-1 bg-red-500 hover:bg-red-600 text-white" onClick={() => {
              if (!editingMember) return
              setTeamMembers(prev => prev.filter(m => m.id !== editingMember.id))
              setDeleteMemberOpen(false)
              setEditingMember(null)
            }}>Yes, Remove</Button>
            <Button variant="outline" className="flex-1" onClick={() => setDeleteMemberOpen(false)}>Cancel</Button>
          </div>
        </div>
      </Modal>

      {/* ═══ EMPLOYEE DETAIL MODAL ═══ */}
      {selectedMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setSelectedMember(null)} />
          <div className="relative bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl shadow-2xl w-full max-w-lg max-h-[85vh] overflow-y-auto">
            <div className="p-6">
              {/* Header */}
              <div className="flex items-start gap-4 mb-5">
                <div className={cn('w-16 h-16 rounded-xl flex items-center justify-center shadow-lg flex-shrink-0',
                  selectedMember.role.includes('Team Leader') ? 'bg-gradient-to-br from-orange-500 to-red-500' : 'bg-gradient-to-br from-blue-500 to-indigo-600')}>
                  <span className="text-white text-xl font-bold">{selectedMember.name.split(' ').map(n=>n[0]).join('').slice(0,2)}</span>
                </div>
                <div className="flex-1">
                  <h2 className="text-xl font-bold text-gray-900 dark:text-white">{selectedMember.name}</h2>
                  <p className="text-sm text-gray-500 mt-0.5">{selectedMember.role}</p>
                  <Badge className={cn('mt-2 text-[10px] border-0',
                    selectedMember.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700')}>
                    {selectedMember.status === 'active' ? '● Active' : '● On Leave'}
                  </Badge>
                </div>
                <button onClick={() => setSelectedMember(null)} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">×</button>
              </div>

              {/* Contact */}
              <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-4 mb-4 space-y-2">
                <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Contact Information</h4>
                {selectedMember.email && (
                  <div className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                    <Mail className="w-4 h-4 text-gray-400" />{selectedMember.email}
                  </div>
                )}
                {selectedMember.phone && (
                  <div className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                    <Phone className="w-4 h-4 text-gray-400" />{selectedMember.phone}
                  </div>
                )}
                <div className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                  <CalendarDays className="w-4 h-4 text-gray-400" />Joined {new Date(selectedMember.joinedAt).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}
                </div>
              </div>

              {/* Skills */}
              <div className="mb-4">
                <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Skills & Technologies</h4>
                <div className="flex flex-wrap gap-2">
                  {selectedMember.skills.map(s => (
                    <span key={s} className="px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-900/20 text-xs font-medium text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">{s}</span>
                  ))}
                </div>
              </div>

              {/* Projects this member works on */}
              <div>
                <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Assigned Projects</h4>
                {(() => {
                  const assigned = mergedProjects
                    .filter(p => p.status !== 'planning')
                    .filter(p => {
                      if (!selectedMember) return false
                      return selectedMember.skills.some(skill => 
                        skill.toLowerCase().includes(p.name.toLowerCase()) || 
                        skill.toLowerCase().includes('all projects')
                      )
                    })

                  if (assigned.length === 0) {
                    return (
                      <p className="text-xs text-gray-400 italic py-2">No active projects assigned.</p>
                    )
                  }

                  return (
                    <div className="space-y-2">
                      {assigned.map(p => (
                        <div key={p.id} className="flex items-center gap-3 bg-gray-50 dark:bg-gray-800 rounded-lg p-3">
                          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center flex-shrink-0">
                            {React.createElement(PROJECT_ICONS[p.name] || Code, { className: "w-4 h-4 text-white" })}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold text-gray-700 dark:text-gray-300">{p.name}</p>
                            <div className="h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden mt-1">
                              <div className={cn("h-full rounded-full", p.progress===100?"bg-green-500":"bg-blue-500")} style={{width:`${p.progress}%`}} />
                            </div>
                          </div>
                          <span className="text-[11px] font-bold text-gray-500">{p.progress}%</span>
                        </div>
                      ))}
                    </div>
                  )
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}

// ─── TaskCard Component (with reply & progress) ──────────────────────────────
function TaskCard({ u, profile, isLeader, onDelete, onReply, onProgress }: {
  u: WorkUpdate; profile: { name: string; email: string }; isLeader: boolean
  onDelete: (id: string) => void
  onReply: (id: string, text: string) => void
  onProgress: (id: string, progress: number, status: string, photoUrl?: string, submitForReview?: boolean) => void
}) {
  const [showReply, setShowReply] = useState(false)
  const [showProgress, setShowProgress] = useState(false)
  const [replyText, setReplyText] = useState('')
  const [prog, setProg] = useState(u.progress || 0)
  const [lightbox, setLightbox] = useState<number | false>(false)
  // Edit task text
  const [editMode, setEditMode] = useState(false)
  const [editText, setEditText] = useState('')
  const [savingEdit, setSavingEdit] = useState(false)
  // Submit for review
  const [submittingReview, setSubmittingReview] = useState(false)

  // Progress photos — multiple, mandatory
  const [progressPhotos, setProgressPhotos] = useState<File[]>([])
  const [progressPhotoPreviews, setProgressPhotoPreviews] = useState<string[]>([])
  const [uploadingProgressPhoto, setUploadingProgressPhoto] = useState(false)
  const [progressPhotoError, setProgressPhotoError] = useState<string | null>(null)

  const isAssigned = u.update_text.startsWith('[ASSIGNED')
  const assignedBy = getAssignedBy(u.update_text)
  const replies = u.replies || []
  const photos = getPhotoUrls(u)

  function addProgressPhotos(files: File[]) {
    const toAdd = files.slice(0, 5 - progressPhotos.length)
    const previews = toAdd.map(f => URL.createObjectURL(f))
    setProgressPhotos(prev => [...prev, ...toAdd])
    setProgressPhotoPreviews(prev => [...prev, ...previews])
    setProgressPhotoError(null)
  }

  function removeProgressPhoto(idx: number) {
    URL.revokeObjectURL(progressPhotoPreviews[idx])
    setProgressPhotos(prev => prev.filter((_, i) => i !== idx))
    setProgressPhotoPreviews(prev => prev.filter((_, i) => i !== idx))
  }

  function clearProgressPhotos() {
    progressPhotoPreviews.forEach(p => URL.revokeObjectURL(p))
    setProgressPhotos([])
    setProgressPhotoPreviews([])
  }

  function submitReply() {
    if (!replyText.trim()) return
    onReply(u.id, replyText)
    setReplyText('')
    setShowReply(false)
  }

  async function submitProgress() {
    if (progressPhotos.length === 0) {
      setProgressPhotoError('Upload at least one proof photo to save progress.')
      return
    }
    setProgressPhotoError(null)
    setUploadingProgressPhoto(true)
    try {
      const supabase = createClient()
      const uploadResults = await Promise.all(
        progressPhotos.map(async (file) => {
          const ext = file.name.split('.').pop() || 'jpg'
          const path = `progress/${u.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
          const { data, error } = await supabase.storage
            .from('tech-work-photos')
            .upload(path, file, { cacheControl: '3600', upsert: true })
          if (error) throw error
          return supabase.storage.from('tech-work-photos').getPublicUrl(data.path).data.publicUrl
        })
      )
      const photoUrlValue = uploadResults.length > 1 ? JSON.stringify(uploadResults) : uploadResults[0]
      const status = prog >= 100 ? 'completed' : prog > 0 ? 'in-progress' : u.status
      onProgress(u.id, prog, status, photoUrlValue)
      // Also send reply message if the user typed one
      if (replyText.trim()) {
        onReply(u.id, replyText.trim())
      }
      setShowProgress(false)
      clearProgressPhotos()
      setReplyText('')
    } catch (err: any) {
      const msg = err?.message?.includes('Bucket not found') || err?.message?.includes('bucket')
        ? 'Storage bucket not set up. Ask admin to run the SQL migration.'
        : (err?.message || 'Photo upload failed. Try again.')
      setProgressPhotoError(msg)
    } finally {
      setUploadingProgressPhoto(false)
    }
  }

  function openProgressPanel(defaultProg?: number) {
    if (defaultProg !== undefined) setProg(defaultProg)
    setShowProgress(true)
    setShowReply(false)
  }

  async function saveEdit() {
    if (!editText.trim()) return
    setSavingEdit(true)
    try {
      const supabase = createClient()
      // Preserve [ASSIGNED BY LEADER:...] prefix if it exists
      const prefix = isAssigned
        ? u.update_text.match(/^\[ASSIGNED BY LEADER[^\]]*\]\s*/)?.[0] || ''
        : ''
      await supabase.from('tech_work_updates').update({ update_text: prefix + editText.trim() }).eq('id', u.id)
      setEditMode(false)
    } catch (e: any) {
      console.error('Edit save error:', e)
    } finally {
      setSavingEdit(false)
    }
  }

  async function handleSubmitForReview() {
    if ((u.progress || 0) < 100) return
    setSubmittingReview(true)
    try {
      const supabase = createClient()
      await supabase.from('tech_work_updates').update({ submitted_for_review: true, status: 'completed' }).eq('id', u.id)
      // Also send a reply as notification
      const { data: replyData } = await supabase.from('tech_work_updates').select('replies').eq('id', u.id).single()
      const existing: Reply[] = (replyData?.replies as Reply[]) || []
      const note: Reply = { by: profile.name, text: '✅ Task completed and submitted for review.', at: new Date().toISOString() }
      await supabase.from('tech_work_updates').update({ replies: [...existing, note] }).eq('id', u.id)
    } catch (e: any) {
      console.error('Submit for review error:', e)
    } finally {
      setSubmittingReview(false)
    }
  }

  return (
    <div className={cn("bg-white dark:bg-gray-900 border rounded-2xl p-4 shadow-sm",
      isAssigned ? "border-orange-200 dark:border-orange-800" : "border-gray-200 dark:border-gray-800")}>

      {/* ── Header ── */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="text-xs font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">{u.project}</span>
            <Badge className={cn('text-[10px] border-0', UPDATE_STATUS[u.status]?.cls || '')}>{UPDATE_STATUS[u.status]?.label || u.status}</Badge>
            {isAssigned && <Badge className="text-[10px] border-0 bg-orange-100 text-orange-700">📋 Assigned by {assignedBy}</Badge>}
            {u.submitted_for_review && (
              <Badge className="text-[10px] border-0 bg-green-100 text-green-700 flex items-center gap-1">
                <Flag className="w-2.5 h-2.5" /> Submitted for Review
              </Badge>
            )}
            <span className="text-[10px] text-gray-400">{fmtTime(u.created_at)}</span>
          </div>
          {/* Task text — editable mode */}
          {editMode ? (
            <div className="space-y-2">
              <textarea value={editText} onChange={e => setEditText(e.target.value)} rows={3}
                className="w-full bg-gray-50 dark:bg-gray-800 border border-blue-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 resize-none" />
              <div className="flex items-center gap-2">
                <Button size="sm" onClick={saveEdit} disabled={savingEdit || !editText.trim()}
                  className="bg-blue-500 hover:bg-blue-600 text-white gap-1.5 text-xs h-8">
                  {savingEdit ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                  Save
                </Button>
                <button onClick={() => setEditMode(false)} className="text-xs text-gray-400 hover:text-gray-600 px-2">Cancel</button>
              </div>
            </div>
          ) : (
            <p className={cn("text-sm leading-relaxed",
              isAssigned ? "text-orange-700 dark:text-orange-400 font-medium" : "text-gray-700 dark:text-gray-300")}>
              {isAssigned ? getTaskText(u.update_text) : u.update_text}
            </p>
          )}
        </div>
        <div className="flex items-center gap-1 flex-shrink-0 mt-1">
          {/* Edit button — always available for own tasks */}
          {!editMode && (
            <button onClick={() => { setEditText(isAssigned ? getTaskText(u.update_text) : u.update_text); setEditMode(true) }}
              className="text-gray-300 hover:text-blue-500 transition-colors" title="Edit task">
              <Pencil className="w-4 h-4" />
            </button>
          )}
          {!isAssigned && (
            <button onClick={() => onDelete(u.id)} className="text-gray-300 hover:text-red-500 transition-colors">
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* ── Reference / work photos ── */}
      {photos.length > 0 && (
        <div className="mt-3">
          <p className="text-[10px] text-gray-400 mb-1.5 flex items-center gap-1">
            <span>🖼</span> {isAssigned ? 'Reference images (by leader)' : 'Work proof'} · {photos.length} photo{photos.length > 1 ? 's' : ''}
          </p>
          <div className="flex flex-wrap gap-2">
            {photos.map((photoUrl, idx) => (
              <button key={idx} onClick={() => setLightbox(idx)} className="relative group flex-shrink-0">
                <img src={photoUrl} alt={`Photo ${idx + 1}`}
                  className="h-28 w-28 rounded-xl border border-gray-200 dark:border-gray-700 object-cover shadow-sm group-hover:opacity-90 transition-opacity" />
                {photos.length > 1 && (
                  <span className="absolute bottom-1 left-1 bg-black/50 text-white text-[9px] px-1.5 rounded">
                    {idx + 1}/{photos.length}
                  </span>
                )}
                <span className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded-xl">
                  <span className="bg-black/50 text-white text-[10px] px-2 py-1 rounded-lg">View</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Progress proof by member ── */}
      {u.progress_photo_url && (
        <div className="mt-3">
          <p className="text-[10px] text-green-600 mb-1.5 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" /> Progress proof submitted
          </p>
          <div className="flex flex-wrap gap-2">
            {(u.progress_photo_url.startsWith('[')
              ? (() => { try { return JSON.parse(u.progress_photo_url) as string[] } catch { return [u.progress_photo_url] } })()
              : [u.progress_photo_url]
            ).map((url: string, idx: number) => (
              <a key={idx} href={url} target="_blank" rel="noopener noreferrer" className="flex-shrink-0">
                <img src={url} alt="Progress proof"
                  className="h-28 w-28 rounded-xl border-2 border-green-300 dark:border-green-700 object-cover shadow-sm hover:opacity-90 transition-opacity" />
              </a>
            ))}
          </div>
        </div>
      )}

      {/* ── Progress bar ── */}
      {isAssigned && (
        <div className="mt-3">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] text-gray-500 font-bold uppercase tracking-wide">Progress</span>
            <span className={cn("text-xs font-bold px-2 py-0.5 rounded-full",
              (u.progress || 0) >= 100 ? "bg-green-100 text-green-700" :
              (u.progress || 0) >= 50  ? "bg-blue-100 text-blue-700" :
              "bg-orange-100 text-orange-700"
            )}>{u.progress || 0}%</span>
          </div>
          <div className="h-2.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
            <div className={cn("h-full rounded-full transition-all",
              (u.progress || 0) >= 100 ? "bg-green-500" :
              (u.progress || 0) >= 50  ? "bg-blue-500" : "bg-orange-400")}
              style={{ width: `${u.progress || 0}%` }} />
          </div>
        </div>
      )}

      {/* ── Replies ── */}
      {replies.length > 0 && (
        <div className="mt-3 space-y-2 pl-3 border-l-2 border-blue-200 dark:border-blue-800">
          {replies.map((r, i) => (
            <div key={i} className="text-xs">
              <span className="font-bold text-gray-700 dark:text-gray-300">{r.by}</span>
              <span className="text-gray-400 ml-2">{new Date(r.at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
              <p className="text-gray-600 dark:text-gray-400 mt-0.5">{r.text}</p>
            </div>
          ))}
        </div>
      )}

      {/* ── Action buttons — only Update Progress and Mark Done ── */}
      {isAssigned && (
        <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-gray-100 dark:border-gray-800">
          <button onClick={() => { setShowProgress(v => !v) }}
            className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors",
              showProgress ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600 hover:bg-green-50 hover:text-green-600")}>
            <CheckCircle2 className="w-3.5 h-3.5" /> Update Progress
          </button>
          {(u.progress || 0) < 100 && (
            <button onClick={() => openProgressPanel(100)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-gray-100 text-gray-600 hover:bg-green-100 hover:text-green-700 transition-colors">
              <Zap className="w-3.5 h-3.5" /> Mark Done
            </button>
          )}
          {/* Submit for Review — shown when 100% and not yet submitted */}
          {(u.progress || 0) >= 100 && !u.submitted_for_review && (
            <button onClick={handleSubmitForReview} disabled={submittingReview}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold bg-green-500 hover:bg-green-600 text-white transition-colors shadow-sm disabled:opacity-60">
              {submittingReview ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Flag className="w-3.5 h-3.5" />}
              Submit for Review
            </button>
          )}
          {u.submitted_for_review && (
            <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-green-50 text-green-700 border border-green-200">
              <Flag className="w-3.5 h-3.5" /> Submitted for Review ✓
            </span>
          )}
        </div>
      )}

      {/* ── Progress update panel ── */}
      {showProgress && (
        <div className="mt-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl p-4 space-y-4">
          <p className="text-xs font-semibold text-green-700 dark:text-green-400 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" /> Update Progress
          </p>
          {/* Slider + number input */}
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <input type="range" min={0} max={100} step={5} value={prog}
                onChange={e => setProg(Number(e.target.value))}
                className="flex-1 h-2.5 rounded-lg appearance-none cursor-pointer accent-orange-500" />
              <div className="flex items-center gap-1 flex-shrink-0">
                <input type="number" min={0} max={100} value={prog}
                  onChange={e => setProg(Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
                  className="w-14 bg-white dark:bg-gray-800 border border-green-200 dark:border-green-700 rounded-lg px-2 py-1 text-sm font-bold text-center focus:outline-none focus:ring-2 focus:ring-green-400" />
                <span className="text-sm font-bold text-gray-600 dark:text-gray-400">%</span>
              </div>
            </div>
            {/* Quick % buttons */}
            <div className="flex flex-wrap gap-1.5">
              {[10, 25, 50, 75, 90, 100].map(v => (
                <button key={v} onClick={() => setProg(v)}
                  className={cn("px-2.5 py-1 rounded-lg text-xs font-bold transition-colors",
                    prog === v ? "bg-orange-500 text-white" : "bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 hover:border-orange-300 hover:text-orange-600")}>
                  {v}%
                </button>
              ))}
            </div>
            <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
              <div className={cn("h-full rounded-full transition-all duration-300",
                prog >= 100 ? "bg-green-500" : prog >= 50 ? "bg-blue-500" : "bg-orange-400")}
                style={{ width: `${prog}%` }} />
            </div>
          </div>
          {/* Multiple progress photos */}
          <div>
            <p className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-1">
              <Camera className="w-3.5 h-3.5" />
              Progress Screenshots <span className="text-red-500 font-bold ml-1">* At least 1 required</span>
              <span className="text-gray-400 font-normal">(up to 5)</span>
            </p>
            {progressPhotoPreviews.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-2">
                {progressPhotoPreviews.map((preview, idx) => (
                  <div key={idx} className="relative flex-shrink-0">
                    <img src={preview} alt={`Proof ${idx + 1}`}
                      className="h-20 w-20 rounded-lg border-2 border-orange-200 object-cover shadow-sm" />
                    <button onClick={() => removeProgressPhoto(idx)}
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center shadow transition-colors">
                      <X className="w-3 h-3" />
                    </button>
                    <span className="absolute bottom-1 left-1 bg-black/50 text-white text-[9px] px-1 rounded">{idx + 1}</span>
                  </div>
                ))}
                {progressPhotoPreviews.length < 5 && (
                  <label className="h-20 w-20 border-2 border-dashed border-orange-300 dark:border-orange-700 rounded-lg cursor-pointer flex flex-col items-center justify-center bg-orange-50/50 hover:bg-orange-50 transition-colors flex-shrink-0">
                    <input type="file" className="hidden" accept="image/*" multiple
                      onChange={e => { addProgressPhotos(Array.from(e.target.files || [])); e.target.value = '' }} />
                    <ImagePlus className="w-4 h-4 text-orange-400" />
                    <span className="text-[9px] text-orange-500 mt-0.5">Add</span>
                  </label>
                )}
              </div>
            )}
            {progressPhotoPreviews.length === 0 && (
              <label className="flex items-center gap-3 px-4 py-3 border-2 border-dashed border-orange-300 dark:border-orange-700 rounded-xl bg-orange-50/50 dark:bg-orange-900/10 hover:bg-orange-50 cursor-pointer transition-colors w-fit">
                <input type="file" className="hidden" accept="image/*" multiple
                  onChange={e => { addProgressPhotos(Array.from(e.target.files || [])); e.target.value = '' }} />
                <ImagePlus className="w-5 h-5 text-orange-400" />
                <span className="text-sm text-orange-600 font-medium">Upload proof of progress</span>
              </label>
            )}
            {progressPhotoPreviews.length > 0 && (
              <p className="text-[11px] text-green-600 mt-1 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> {progressPhotoPreviews.length} photo{progressPhotoPreviews.length > 1 ? 's' : ''} ready
              </p>
            )}
            {progressPhotoError && (
              <p className="mt-1.5 text-xs text-red-600 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" /> {progressPhotoError}
              </p>
            )}
          </div>
          {/* Save / Cancel + optional message — shown once at least 1 photo is attached */}
          {progressPhotos.length > 0 && (
          <div className="space-y-3 pt-1">
            {/* Optional message to leader */}
            <div>
              <p className="text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1.5 flex items-center gap-1">
                <MessageSquare className="w-3.5 h-3.5" /> Message to leader <span className="font-normal text-gray-400">(optional)</span>
              </p>
              <input type="text" value={replyText} onChange={e => setReplyText(e.target.value)}
                placeholder="Add a note with your update..."
                onKeyDown={e => { if (e.key === 'Enter' && !uploadingProgressPhoto) submitProgress() }}
                className="w-full bg-white dark:bg-gray-800 border border-green-200 dark:border-green-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400" />
            </div>
            <div className="flex items-center gap-2">
              <Button onClick={submitProgress} disabled={uploadingProgressPhoto} size="sm"
                className="gap-1.5 text-white bg-green-500 hover:bg-green-600">
                {uploadingProgressPhoto
                  ? <><RefreshCw className="w-3.5 h-3.5 animate-spin" /> Uploading…</>
                  : <><CheckCircle2 className="w-3.5 h-3.5" /> Save Progress</>}
              </Button>
              <button onClick={() => { setShowProgress(false); clearProgressPhotos(); setProgressPhotoError(null); setReplyText('') }}
                className="text-xs text-gray-400 hover:text-gray-600 transition-colors px-2 py-1">
                Cancel
              </button>
            </div>
          </div>
          )}
        </div>
      )}

      {/* ── Lightbox ── */}
      {lightbox !== false && photos.length > 0 && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setLightbox(false)}>
          <div className="relative max-w-4xl w-full" onClick={e => e.stopPropagation()}>
            <button onClick={() => setLightbox(false)}
              className="absolute -top-3 -right-3 w-8 h-8 bg-white rounded-full flex items-center justify-center shadow-lg hover:bg-gray-100 z-10">
              <X className="w-4 h-4 text-gray-700" />
            </button>
            {photos.length > 1 && (
              <>
                <button onClick={e => { e.stopPropagation(); setLightbox(prev => typeof prev === 'number' ? (prev - 1 + photos.length) % photos.length : 0) }}
                  className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 bg-white/80 rounded-full flex items-center justify-center shadow hover:bg-white z-10 text-gray-800 font-bold text-xl">‹</button>
                <button onClick={e => { e.stopPropagation(); setLightbox(prev => typeof prev === 'number' ? (prev + 1) % photos.length : 0) }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 bg-white/80 rounded-full flex items-center justify-center shadow hover:bg-white z-10 text-gray-800 font-bold text-xl">›</button>
                <p className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-black/60 text-white text-xs px-3 py-1 rounded-full">
                  {(typeof lightbox === 'number' ? lightbox : 0) + 1} / {photos.length}
                </p>
              </>
            )}
            <img src={photos[typeof lightbox === 'number' ? lightbox : 0]} alt="Work proof"
              className="w-full h-auto rounded-xl shadow-2xl max-h-[85vh] object-contain" />
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Dashboard Charts Component ──────────────────────────────────────────────
function DashboardCharts({ updates, mergedProjects }: { updates: WorkUpdate[]; mergedProjects: any[] }) {
  const [Chart, setChart] = useState<any>(null)

  useEffect(() => {
    import('recharts').then(m => setChart(m)).catch(() => {})
  }, [])

  // Data preparation
  const byProject: Record<string,number> = {}
  const byStatus: Record<string,number> = { completed: 0, 'in-progress': 0, blocked: 0 }
  const byMember: Record<string,number> = {}

  updates.forEach(u => {
    byProject[u.project] = (byProject[u.project] || 0) + 1
    byStatus[u.status] = (byStatus[u.status] || 0) + 1
    byMember[u.name] = (byMember[u.name] || 0) + 1
  })

  const projectData = Object.entries(byProject).map(([name, count]) => ({ name: name.length > 12 ? name.slice(0,12)+'…' : name, tasks: count }))
  const statusData = [
    { name: 'Completed', value: byStatus.completed || 0, fill: '#22c55e' },
    { name: 'In Progress', value: byStatus['in-progress'] || 0, fill: '#3b82f6' },
    { name: 'Blocked', value: byStatus.blocked || 0, fill: '#ef4444' },
  ]
  const memberData = Object.entries(byMember).map(([name, count]) => ({ name: name.split(' ')[0], updates: count }))

  // Project progress for bar chart
  const progressData = mergedProjects.map(p => ({ name: p.name.length > 10 ? p.name.slice(0,10)+'…' : p.name, progress: p.progress }))

  if (!Chart) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {[1,2,3,4].map(i => (
          <div key={i} className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 h-52 animate-pulse" />
        ))}
      </div>
    )
  }

  const { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } = Chart

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Project Progress Bar Chart */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
        <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
          <GitBranch className="w-4 h-4 text-blue-500" /> Project Progress
        </h3>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={progressData} layout="vertical" margin={{left:10,right:20,top:5,bottom:5}}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e5e7eb" opacity={0.5} />
            <XAxis type="number" domain={[0,100]} tick={{fontSize:11}} axisLine={false} tickLine={false} />
            <YAxis type="category" dataKey="name" tick={{fontSize:11}} axisLine={false} tickLine={false} width={80} />
            <Tooltip formatter={(v: number) => `${v}%`} />
            <Bar dataKey="progress" radius={[0,6,6,0]} maxBarSize={18}>
              {progressData.map((entry, i) => (
                <Cell key={i} fill={entry.progress===100?'#22c55e':entry.progress>=60?'#3b82f6':entry.progress>=30?'#f59e0b':'#eab308'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Task Status Pie Chart */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
        <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
          <Zap className="w-4 h-4 text-green-500" /> Today's Task Status
        </h3>
        {updates.length === 0 ? (
          <div className="flex items-center justify-center h-[180px] text-gray-400 text-sm">No data today</div>
        ) : (
          <ResponsiveContainer width="100%" height={180}>
            <PieChart>
              <Pie data={statusData} cx="50%" cy="50%" innerRadius={45} outerRadius={70} paddingAngle={3} dataKey="value">
                {statusData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
              </Pie>
              <Legend iconType="circle" iconSize={8} wrapperStyle={{fontSize:'11px'}} />
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Tasks by Project Bar Chart */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
        <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
          <Code className="w-4 h-4 text-orange-500" /> Tasks by Project (Today)
        </h3>
        {projectData.length === 0 ? (
          <div className="flex items-center justify-center h-[180px] text-gray-400 text-sm">No data today</div>
        ) : (
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={projectData} margin={{left:0,right:10,top:5,bottom:5}}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" opacity={0.5} />
              <XAxis dataKey="name" tick={{fontSize:10}} axisLine={false} tickLine={false} />
              <YAxis tick={{fontSize:11}} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="tasks" fill="#f97316" radius={[6,6,0,0]} maxBarSize={32} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Updates by Member Bar Chart */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
        <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
          <Users className="w-4 h-4 text-purple-500" /> Updates by Member (Today)
        </h3>
        {memberData.length === 0 ? (
          <div className="flex items-center justify-center h-[180px] text-gray-400 text-sm">No data today</div>
        ) : (
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={memberData} margin={{left:0,right:10,top:5,bottom:5}}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" opacity={0.5} />
              <XAxis dataKey="name" tick={{fontSize:11}} axisLine={false} tickLine={false} />
              <YAxis tick={{fontSize:11}} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="updates" fill="#8b5cf6" radius={[6,6,0,0]} maxBarSize={32} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  )
}
