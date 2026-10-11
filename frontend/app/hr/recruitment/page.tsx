'use client'

import React, { useState } from 'react'
import { Briefcase, ChevronDown, ChevronUp, Pencil, Trash2, UserPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Modal } from '@/components/ui/modal'
import {
  HRDataState,
  HRField,
  HRPageHeader,
  HRStatus,
  formatDate,
  hrInputClass,
  hrTextareaClass,
} from '@/components/hr/hr-ui'
import { hrApi, jsonBody } from '@/lib/hr-api'
import { useHrData } from '@/lib/use-hr-data'
import type { JobApplication, JobOpening } from '@/types/hr'

type Payload = { success: boolean; openings: JobOpening[] }

const emptyOpening = {
  title: '',
  department: '',
  location: '',
  employmentType: 'FULL_TIME',
  vacancies: '1',
  description: '',
  requirements: '',
  status: 'OPEN',
  closingDate: '',
}

const emptyCandidate = {
  candidateName: '',
  email: '',
  mobile: '',
  resumeUrl: '',
  currentCompany: '',
  experienceYears: '',
  stage: 'APPLIED',
  interviewAt: '',
  notes: '',
}

export default function RecruitmentPage() {
  const { data, loading, error, reload } = useHrData<Payload>('/recruitment', { success: true, openings: [] })
  const [expanded, setExpanded] = useState<string | null>(null)
  const [openingModal, setOpeningModal] = useState(false)
  const [candidateModal, setCandidateModal] = useState(false)
  const [editingOpening, setEditingOpening] = useState<JobOpening | null>(null)
  const [selectedOpening, setSelectedOpening] = useState<JobOpening | null>(null)
  const [openingForm, setOpeningForm] = useState(emptyOpening)
  const [candidateForm, setCandidateForm] = useState(emptyCandidate)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  function createOpening() {
    setEditingOpening(null)
    setOpeningForm(emptyOpening)
    setFormError('')
    setOpeningModal(true)
  }

  function editOpening(opening: JobOpening) {
    setEditingOpening(opening)
    setOpeningForm({
      title: opening.title,
      department: opening.department,
      location: opening.location || '',
      employmentType: opening.employmentType,
      vacancies: String(opening.vacancies),
      description: opening.description || '',
      requirements: opening.requirements || '',
      status: opening.status,
      closingDate: opening.closingDate?.slice(0, 10) || '',
    })
    setFormError('')
    setOpeningModal(true)
  }

  function addCandidate(opening: JobOpening) {
    setSelectedOpening(opening)
    setCandidateForm(emptyCandidate)
    setFormError('')
    setCandidateModal(true)
  }

  async function saveOpening(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setFormError('')
    try {
      await hrApi(editingOpening ? `/recruitment/${editingOpening.id}` : '/recruitment', {
        method: editingOpening ? 'PUT' : 'POST',
        body: jsonBody(openingForm),
      })
      setOpeningModal(false)
      await reload()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save job opening')
    } finally {
      setSaving(false)
    }
  }

  async function saveCandidate(event: React.FormEvent) {
    event.preventDefault()
    if (!selectedOpening) return
    setSaving(true)
    setFormError('')
    try {
      await hrApi(`/recruitment/${selectedOpening.id}/applications`, {
        method: 'POST',
        body: jsonBody(candidateForm),
      })
      setCandidateModal(false)
      setExpanded(selectedOpening.id)
      await reload()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save candidate')
    } finally {
      setSaving(false)
    }
  }

  async function updateCandidate(application: JobApplication, stage: string) {
    await hrApi(`/applications/${application.id}`, { method: 'PATCH', body: jsonBody({ stage, interviewAt: application.interviewAt, notes: application.notes }) })
    await reload()
  }

  async function removeOpening(opening: JobOpening) {
    if (!window.confirm(`Delete ${opening.title} and all linked applications?`)) return
    await hrApi(`/recruitment/${opening.id}`, { method: 'DELETE' })
    await reload()
  }

  async function removeCandidate(application: JobApplication) {
    if (!window.confirm(`Delete application from ${application.candidateName}?`)) return
    await hrApi(`/applications/${application.id}`, { method: 'DELETE' })
    await reload()
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <HRPageHeader title="Recruitment" description="Manage job openings and candidate pipelines with live application stages." actionLabel="Create Job Opening" onAction={createOpening} onRefresh={reload} />

      <HRDataState loading={loading} error={error} empty={data.openings.length === 0} emptyLabel="No job openings exist in the live database." onRetry={reload}>
        <div className="space-y-4">
          {data.openings.map(opening => {
            const isExpanded = expanded === opening.id
            return (
              <Card key={opening.id} className="border-gray-200 bg-white shadow-sm hover:translate-y-0 dark:border-gray-800 dark:bg-gray-900">
                <CardHeader className="gap-4 pb-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 gap-3">
                    <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-950/40 dark:text-orange-300"><Briefcase className="h-5 w-5" /></div>
                    <div className="min-w-0">
                      <CardTitle className="text-lg text-gray-900 dark:text-gray-100">{opening.title}</CardTitle>
                      <p className="mt-1 text-sm text-gray-500">{opening.department} · {opening.location || 'Location not specified'} · {opening.employmentType.replace(/_/g, ' ')}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-2"><HRStatus value={opening.status} /><span className="text-xs text-gray-400">{opening.vacancies} vacancies · {opening.applicationCount} applications · closes {formatDate(opening.closingDate)}</span></div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => addCandidate(opening)}><UserPlus className="mr-2 h-4 w-4" />Candidate</Button>
                    <Button size="icon" variant="ghost" aria-label={`Edit ${opening.title}`} onClick={() => editOpening(opening)}><Pencil className="h-4 w-4" /></Button>
                    <Button size="icon" variant="ghost" aria-label={`Delete ${opening.title}`} className="text-red-500" onClick={() => void removeOpening(opening)}><Trash2 className="h-4 w-4" /></Button>
                    <Button size="icon" variant="ghost" aria-label={isExpanded ? 'Hide candidates' : 'Show candidates'} onClick={() => setExpanded(isExpanded ? null : opening.id)}>{isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</Button>
                  </div>
                </CardHeader>
                {isExpanded && (
                  <CardContent className="border-t border-gray-100 pt-4 dark:border-gray-800">
                    {opening.description && <p className="mb-4 text-sm text-gray-600 dark:text-gray-300">{opening.description}</p>}
                    {opening.applications.length === 0 ? (
                      <p className="rounded-xl bg-gray-50 p-6 text-center text-sm text-gray-400 dark:bg-gray-800">No candidates have been added for this opening.</p>
                    ) : (
                      <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-700">
                        <table className="w-full min-w-[760px]">
                          <thead className="bg-gray-50 dark:bg-gray-800"><tr>{['#', 'Candidate', 'Contact', 'Experience', 'Applied', 'Stage', 'Resume', 'Action'].map(label => <th key={label} className="px-3 py-2 text-left text-xs font-semibold uppercase text-gray-500">{label}</th>)}</tr></thead>
                          <tbody>
                            {opening.applications.map((application, index) => (
                              <tr key={application.id} className="border-t border-gray-100 dark:border-gray-700">
                                <td className="px-3 py-3 text-sm font-semibold tabular-nums text-gray-400">{index + 1}</td>
                                <td className="px-3 py-3 text-sm"><p className="font-semibold text-gray-900 dark:text-gray-100">{application.candidateName}</p><p className="text-xs text-gray-400">{application.currentCompany || 'Company not provided'}</p></td>
                                <td className="px-3 py-3 text-sm text-gray-600 dark:text-gray-300">{application.email}<br /><span className="text-xs text-gray-400">{application.mobile}</span></td>
                                <td className="px-3 py-3 text-sm text-gray-600 dark:text-gray-300">{application.experienceYears === null ? '-' : `${application.experienceYears} years`}</td>
                                <td className="px-3 py-3 text-sm text-gray-500">{formatDate(application.appliedAt)}</td>
                                <td className="px-3 py-3"><select value={application.stage} onChange={event => void updateCandidate(application, event.target.value)} className={`${hrInputClass} h-8 min-w-32 py-0 text-xs`}>{['APPLIED', 'SCREENING', 'INTERVIEW', 'OFFERED', 'HIRED', 'REJECTED'].map(stage => <option key={stage}>{stage}</option>)}</select></td>
                                <td className="px-3 py-3 text-sm">{application.resumeUrl ? <a href={application.resumeUrl} target="_blank" rel="noreferrer" className="font-semibold text-orange-600 hover:underline">Open</a> : '-'}</td>
                                <td className="px-3 py-3"><Button variant="ghost" size="icon" aria-label={`Delete ${application.candidateName}`} className="text-red-500" onClick={() => void removeCandidate(application)}><Trash2 className="h-4 w-4" /></Button></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </CardContent>
                )}
              </Card>
            )
          })}
        </div>
      </HRDataState>

      <Modal open={openingModal} onClose={() => setOpeningModal(false)} title={editingOpening ? 'Edit Job Opening' : 'Create Job Opening'} size="lg">
        <form onSubmit={saveOpening} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <HRField label="Job title"><input required value={openingForm.title} onChange={event => setOpeningForm(current => ({ ...current, title: event.target.value }))} className={hrInputClass} /></HRField>
            <HRField label="Department"><input required value={openingForm.department} onChange={event => setOpeningForm(current => ({ ...current, department: event.target.value }))} className={hrInputClass} /></HRField>
            <HRField label="Location"><input value={openingForm.location} onChange={event => setOpeningForm(current => ({ ...current, location: event.target.value }))} className={hrInputClass} /></HRField>
            <HRField label="Employment type"><select value={openingForm.employmentType} onChange={event => setOpeningForm(current => ({ ...current, employmentType: event.target.value }))} className={hrInputClass}><option value="FULL_TIME">Full time</option><option value="PART_TIME">Part time</option><option value="CONTRACT">Contract</option><option value="INTERN">Intern</option></select></HRField>
            <HRField label="Vacancies"><input type="number" min="1" value={openingForm.vacancies} onChange={event => setOpeningForm(current => ({ ...current, vacancies: event.target.value }))} className={hrInputClass} /></HRField>
            <HRField label="Status"><select value={openingForm.status} onChange={event => setOpeningForm(current => ({ ...current, status: event.target.value }))} className={hrInputClass}><option value="OPEN">Open</option><option value="PAUSED">Paused</option><option value="CLOSED">Closed</option></select></HRField>
            <HRField label="Closing date"><input type="date" value={openingForm.closingDate} onChange={event => setOpeningForm(current => ({ ...current, closingDate: event.target.value }))} className={hrInputClass} /></HRField>
          </div>
          <HRField label="Description"><textarea value={openingForm.description} onChange={event => setOpeningForm(current => ({ ...current, description: event.target.value }))} className={hrTextareaClass} /></HRField>
          <HRField label="Requirements"><textarea value={openingForm.requirements} onChange={event => setOpeningForm(current => ({ ...current, requirements: event.target.value }))} className={hrTextareaClass} /></HRField>
          {formError && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{formError}</p>}
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setOpeningModal(false)}>Cancel</Button><Button disabled={saving} className="bg-orange-500 text-white hover:bg-orange-600">{saving ? 'Saving...' : 'Save Opening'}</Button></div>
        </form>
      </Modal>

      <Modal open={candidateModal} onClose={() => setCandidateModal(false)} title={`Add Candidate${selectedOpening ? ` · ${selectedOpening.title}` : ''}`} size="lg">
        <form onSubmit={saveCandidate} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <HRField label="Candidate name"><input required value={candidateForm.candidateName} onChange={event => setCandidateForm(current => ({ ...current, candidateName: event.target.value }))} className={hrInputClass} /></HRField>
            <HRField label="Email"><input required type="email" value={candidateForm.email} onChange={event => setCandidateForm(current => ({ ...current, email: event.target.value }))} className={hrInputClass} /></HRField>
            <HRField label="Mobile"><input required value={candidateForm.mobile} onChange={event => setCandidateForm(current => ({ ...current, mobile: event.target.value }))} className={hrInputClass} /></HRField>
            <HRField label="Current company"><input value={candidateForm.currentCompany} onChange={event => setCandidateForm(current => ({ ...current, currentCompany: event.target.value }))} className={hrInputClass} /></HRField>
            <HRField label="Experience (years)"><input type="number" min="0" step="0.5" value={candidateForm.experienceYears} onChange={event => setCandidateForm(current => ({ ...current, experienceYears: event.target.value }))} className={hrInputClass} /></HRField>
            <HRField label="Resume URL"><input type="url" value={candidateForm.resumeUrl} onChange={event => setCandidateForm(current => ({ ...current, resumeUrl: event.target.value }))} className={hrInputClass} /></HRField>
            <HRField label="Stage"><select value={candidateForm.stage} onChange={event => setCandidateForm(current => ({ ...current, stage: event.target.value }))} className={hrInputClass}>{['APPLIED', 'SCREENING', 'INTERVIEW', 'OFFERED', 'HIRED', 'REJECTED'].map(stage => <option key={stage}>{stage}</option>)}</select></HRField>
            <HRField label="Interview date/time"><input type="datetime-local" value={candidateForm.interviewAt} onChange={event => setCandidateForm(current => ({ ...current, interviewAt: event.target.value }))} className={hrInputClass} /></HRField>
          </div>
          <HRField label="Notes"><textarea value={candidateForm.notes} onChange={event => setCandidateForm(current => ({ ...current, notes: event.target.value }))} className={hrTextareaClass} /></HRField>
          {formError && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{formError}</p>}
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setCandidateModal(false)}>Cancel</Button><Button disabled={saving} className="bg-orange-500 text-white hover:bg-orange-600">{saving ? 'Saving...' : 'Add Candidate'}</Button></div>
        </form>
      </Modal>
    </div>
  )
}
