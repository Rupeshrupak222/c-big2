'use client'

import React, { useEffect, useState } from 'react'
import {
  FileEdit, Save, RotateCcw, Plus, X, ExternalLink, Loader2,
  CheckCircle2, AlertCircle, BookOpen, ShieldCheck, Sliders, Sparkles,
} from 'lucide-react'
import { authFetch } from '@/lib/auth'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { AdyapanLoader } from '@/components/ui/adyapan-loader'
import {
  DEFAULT_LEAD_CAPTURE_OPTIONS,
  DEFAULT_LEAD_FORM_SETTINGS,
  LeadCaptureCategory,
  LeadFormSettings,
} from './lead-capture-form'

type EditorConfig = {
  categories: LeadCaptureCategory[]
  yearOptions: string[]
  languageOptions: string[]
  settings: LeadFormSettings
}

export function LeadFormEditor() {
  const [config, setConfig] = useState<EditorConfig>({
    categories: DEFAULT_LEAD_CAPTURE_OPTIONS.categories.map(c => ({ ...c, courses: [...c.courses] })),
    yearOptions: [...DEFAULT_LEAD_CAPTURE_OPTIONS.yearOptions],
    languageOptions: [...DEFAULT_LEAD_CAPTURE_OPTIONS.languageOptions],
    settings: { ...DEFAULT_LEAD_FORM_SETTINGS },
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [newCategoryLabel, setNewCategoryLabel] = useState('')
  const [newCourseByCat, setNewCourseByCat] = useState<Record<string, string>>({})
  const [newYear, setNewYear] = useState('')
  const [newLanguage, setNewLanguage] = useState('')

  async function loadConfig() {
    setLoading(true)
    setError('')
    try {
      const res = await authFetch('/lead-gen/lead-form-config')
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to load Lead Form configuration')
      }
      if (data.config) {
        setConfig({
          categories: Array.isArray(data.config.categories) ? data.config.categories : DEFAULT_LEAD_CAPTURE_OPTIONS.categories,
          yearOptions: Array.isArray(data.config.yearOptions) ? data.config.yearOptions : DEFAULT_LEAD_CAPTURE_OPTIONS.yearOptions,
          languageOptions: Array.isArray(data.config.languageOptions) ? data.config.languageOptions : DEFAULT_LEAD_CAPTURE_OPTIONS.languageOptions,
          settings: { ...DEFAULT_LEAD_FORM_SETTINGS, ...(data.config.settings || {}) },
        })
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Lead Form configuration')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadConfig()
  }, [])

  function updateSetting<K extends keyof LeadFormSettings>(key: K, value: LeadFormSettings[K]) {
    setSuccess('')
    setConfig(prev => ({
      ...prev,
      settings: { ...prev.settings, [key]: value },
    }))
  }

  function handleAddCategory() {
    const label = newCategoryLabel.trim()
    if (!label) return
    const id = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `cat-${Date.now()}`
    if (config.categories.some(c => c.id === id || c.label.toLowerCase() === label.toLowerCase())) {
      setError(`Category "${label}" already exists.`)
      return
    }
    setError('')
    setSuccess('')
    setConfig(prev => ({
      ...prev,
      categories: [...prev.categories, { id, label, courses: ['Custom Course'] }],
    }))
    setNewCategoryLabel('')
  }

  function handleUpdateCategoryLabel(catId: string, label: string) {
    setSuccess('')
    setConfig(prev => ({
      ...prev,
      categories: prev.categories.map(c => (c.id === catId ? { ...c, label } : c)),
    }))
  }

  function handleRemoveCategory(catId: string) {
    if (config.categories.length <= 1) {
      setError('At least one course category is required.')
      return
    }
    setError('')
    setSuccess('')
    setConfig(prev => ({
      ...prev,
      categories: prev.categories.filter(c => c.id !== catId),
    }))
  }

  function handleAddCourse(catId: string) {
    const raw = (newCourseByCat[catId] || '').trim()
    if (!raw) return
    setError('')
    setSuccess('')
    setConfig(prev => ({
      ...prev,
      categories: prev.categories.map(c => {
        if (c.id !== catId) return c
        if (c.courses.some(x => x.toLowerCase() === raw.toLowerCase())) return c
        const nextCourses = [...c.courses, raw].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }))
        return { ...c, courses: nextCourses }
      }),
    }))
    setNewCourseByCat(prev => ({ ...prev, [catId]: '' }))
  }

  function handleRemoveCourse(catId: string, course: string) {
    setError('')
    setSuccess('')
    setConfig(prev => ({
      ...prev,
      categories: prev.categories.map(c => {
        if (c.id !== catId) return c
        return { ...c, courses: c.courses.filter(item => item !== course) }
      }),
    }))
  }

  function handleAddYear() {
    const clean = newYear.trim()
    if (!clean) return
    if (config.yearOptions.some(y => y.toLowerCase() === clean.toLowerCase())) return
    setSuccess('')
    setConfig(prev => ({ ...prev, yearOptions: [...prev.yearOptions, clean] }))
    setNewYear('')
  }

  function handleRemoveYear(year: string) {
    if (config.yearOptions.length <= 1) {
      setError('At least one Year of Study option is required.')
      return
    }
    setSuccess('')
    setConfig(prev => ({ ...prev, yearOptions: prev.yearOptions.filter(y => y !== year) }))
  }

  function handleAddLanguage() {
    const clean = newLanguage.trim()
    if (!clean) return
    if (config.languageOptions.some(l => l.toLowerCase() === clean.toLowerCase())) return
    setSuccess('')
    setConfig(prev => ({ ...prev, languageOptions: [...prev.languageOptions, clean] }))
    setNewLanguage('')
  }

  function handleRemoveLanguage(lang: string) {
    if (config.languageOptions.length <= 1) {
      setError('At least one Preferred Language option is required.')
      return
    }
    setSuccess('')
    setConfig(prev => ({ ...prev, languageOptions: prev.languageOptions.filter(l => l !== lang) }))
  }

  async function handleSave() {
    setError('')
    setSuccess('')

    if (!config.settings.title.trim()) {
      setError('Form Title is required.')
      return
    }
    const emptyCategory = config.categories.find(c => !c.label.trim() || c.courses.length === 0)
    if (emptyCategory) {
      setError(`Category "${emptyCategory.label || emptyCategory.id}" must have a name and at least one course.`)
      return
    }

    setSaving(true)
    try {
      const res = await authFetch('/lead-gen/lead-form-config', {
        method: 'PUT',
        body: JSON.stringify({
          settings: config.settings,
          categories: config.categories,
          yearOptions: config.yearOptions,
          languageOptions: config.languageOptions,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to save Lead Form configuration')
      }
      if (data.config) {
        setConfig({
          categories: data.config.categories,
          yearOptions: data.config.yearOptions,
          languageOptions: data.config.languageOptions,
          settings: { ...DEFAULT_LEAD_FORM_SETTINGS, ...(data.config.settings || {}) },
        })
      }
      setSuccess('Changes saved! Public /lead-form pages now reflect this live configuration immediately.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save configuration')
    } finally {
      setSaving(false)
    }
  }

  async function handleReset() {
    setError('')
    setSuccess('')
    setResetting(true)
    try {
      const res = await authFetch('/lead-gen/lead-form-config/reset', { method: 'POST' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to reset Lead Form configuration')
      }
      if (data.config) {
        setConfig({
          categories: data.config.categories,
          yearOptions: data.config.yearOptions,
          languageOptions: data.config.languageOptions,
          settings: { ...DEFAULT_LEAD_FORM_SETTINGS, ...(data.config.settings || {}) },
        })
      }
      setSuccess('Restored default Lead Form configuration.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset configuration')
    } finally {
      setResetting(false)
    }
  }

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[50vh]">
        <AdyapanLoader message="Loading Lead Form configuration" />
      </div>
    )
  }

  const totalCourses = config.categories.reduce((acc, c) => acc + c.courses.length, 0)

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center text-white shadow-md flex-shrink-0">
            <FileEdit className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Lead Form Editor</h1>
              <Badge className="border-0 bg-purple-100 text-purple-700 text-xs">
                Live Without Redeploy
              </Badge>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Edit form headings, mandatory fields (such as Class Representative details), courses, years, and languages. Changes apply immediately to <code className="font-mono text-purple-600">/lead-form</code>.
            </p>
            {config.settings.updatedByName && (
              <p className="text-[11px] text-gray-400 mt-1">
                Last updated by <strong className="text-gray-600 dark:text-gray-300">{config.settings.updatedByName}</strong>
                {config.settings.updatedAt ? ` on ${new Date(config.settings.updatedAt).toLocaleString('en-IN')}` : ''}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm" className="rounded-xl">
            <a href="/lead-form" target="_blank" rel="noopener noreferrer">
              <ExternalLink className="w-4 h-4 mr-1.5" />
              Preview Form
            </a>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleReset}
            disabled={resetting || saving}
            className="rounded-xl text-gray-700"
          >
            {resetting ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <RotateCcw className="w-4 h-4 mr-1.5" />}
            Reset Defaults
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleSave}
            disabled={saving || resetting}
            className="rounded-xl bg-purple-600 hover:bg-purple-700 text-white"
          >
            {saving ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Save className="w-4 h-4 mr-1.5" />}
            Save Live Form
          </Button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* 1. Required Field Rules */}
      <Card className="border border-gray-200 dark:border-gray-800">
        <CardHeader className="pb-3 border-b border-gray-100 dark:border-gray-800">
          <CardTitle className="flex items-center gap-2 text-base font-bold">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            Mandatory Field Controls
          </CardTitle>
        </CardHeader>
        <CardContent className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="flex items-start gap-3 p-3.5 rounded-xl border border-gray-200 dark:border-gray-800 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/40">
            <input
              type="checkbox"
              checked={Boolean(config.settings.crMandatory)}
              onChange={e => updateSetting('crMandatory', e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-gray-300 text-purple-600 focus:ring-purple-500"
            />
            <div>
              <p className="text-sm font-semibold text-gray-900 dark:text-white">
                Class Representative (CR) Name & Number Mandatory
              </p>
              <p className="text-xs text-gray-500 mt-0.5">
                Requires students to enter CR full name and a valid 10-digit CR mobile number before submitting.
              </p>
            </div>
          </label>

          <label className={`flex items-start gap-3 p-3.5 rounded-xl border border-gray-200 dark:border-gray-800 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/40 ${!config.settings.crMandatory ? 'opacity-50 pointer-events-none' : ''}`}>
            <input
              type="checkbox"
              checked={Boolean(config.settings.crOptionalForGrad)}
              disabled={!config.settings.crMandatory}
              onChange={e => updateSetting('crOptionalForGrad', e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-gray-300 text-purple-600 focus:ring-purple-500"
            />
            <div>
              <p className="text-sm font-semibold text-gray-900 dark:text-white">
                Skip CR Requirement for Pass-out / Graduated
              </p>
              <p className="text-xs text-gray-500 mt-0.5">
                When enabled, only current college students (1st–4th Year) must enter CR details.
              </p>
            </div>
          </label>

          <label className="flex items-start gap-3 p-3.5 rounded-xl border border-gray-200 dark:border-gray-800 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/40">
            <input
              type="checkbox"
              checked={Boolean(config.settings.counselorCodeMandatory)}
              onChange={e => updateSetting('counselorCodeMandatory', e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-gray-300 text-purple-600 focus:ring-purple-500"
            />
            <div>
              <p className="text-sm font-semibold text-gray-900 dark:text-white">
                Require Counselor Code (Emp ID) on Open Link
              </p>
              <p className="text-xs text-gray-500 mt-0.5">
                Makes Counselor Code mandatory even when a student visits /lead-form without an employee code URL.
              </p>
            </div>
          </label>

          <label className="flex items-start gap-3 p-3.5 rounded-xl border border-gray-200 dark:border-gray-800 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/40">
            <input
              type="checkbox"
              checked={Boolean(config.settings.referFriendsMandatory)}
              onChange={e => updateSetting('referFriendsMandatory', e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-gray-300 text-purple-600 focus:ring-purple-500"
            />
            <div>
              <p className="text-sm font-semibold text-gray-900 dark:text-white">
                Require "Refer to Friends" Input
              </p>
              <p className="text-xs text-gray-500 mt-0.5">
                Makes the friends referral box mandatory prior to registration submission.
              </p>
            </div>
          </label>
        </CardContent>
      </Card>

      {/* 2. Header & Confirmation Copy */}
      <Card className="border border-gray-200 dark:border-gray-800">
        <CardHeader className="pb-3 border-b border-gray-100 dark:border-gray-800">
          <CardTitle className="flex items-center gap-2 text-base font-bold">
            <Sparkles className="w-4 h-4 text-purple-600" />
            Header & Confirmation Text
          </CardTitle>
        </CardHeader>
        <CardContent className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">
              Top Badge Text
            </label>
            <Input
              value={config.settings.badgeText}
              onChange={e => updateSetting('badgeText', e.target.value)}
              placeholder="Official Adyapan Program Registration"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">
              Program Heading <span className="text-red-500">*</span>
            </label>
            <Input
              value={config.settings.title}
              onChange={e => updateSetting('title', e.target.value)}
              placeholder="Internship Certification Program — Guaranteed Stipend 2027"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">
              Form Subtitle
            </label>
            <Input
              value={config.settings.subtitle}
              onChange={e => updateSetting('subtitle', e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">
              Confirmation Headline
            </label>
            <Input
              value={config.settings.successHeadline}
              onChange={e => updateSetting('successHeadline', e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">
              Confirmation Message
            </label>
            <Input
              value={config.settings.successMessage}
              onChange={e => updateSetting('successMessage', e.target.value)}
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">
              Submit Bar Footer Note
            </label>
            <Input
              value={config.settings.footerNote}
              onChange={e => updateSetting('footerNote', e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* 3. Year of Study & Preferred Languages */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card className="border border-gray-200 dark:border-gray-800">
          <CardHeader className="pb-3 border-b border-gray-100 dark:border-gray-800">
            <CardTitle className="flex items-center gap-2 text-base font-bold">
              <Sliders className="w-4 h-4 text-blue-600" />
              Year of Study Options ({config.yearOptions.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 space-y-3">
            <div className="flex gap-2">
              <Input
                value={newYear}
                onChange={e => setNewYear(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddYear() } }}
                placeholder="Add year option (e.g. 5th Year)"
                className="h-9"
              />
              <Button type="button" size="sm" onClick={handleAddYear} className="bg-blue-600 hover:bg-blue-700 text-white">
                <Plus className="w-4 h-4 mr-1" /> Add
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {config.yearOptions.map(yr => (
                <span key={yr} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
                  {yr}
                  <button type="button" onClick={() => handleRemoveYear(yr)} className="hover:text-red-600" title="Remove">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="border border-gray-200 dark:border-gray-800">
          <CardHeader className="pb-3 border-b border-gray-100 dark:border-gray-800">
            <CardTitle className="flex items-center gap-2 text-base font-bold">
              <Sliders className="w-4 h-4 text-indigo-600" />
              Preferred Languages ({config.languageOptions.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 space-y-3">
            <div className="flex gap-2">
              <Input
                value={newLanguage}
                onChange={e => setNewLanguage(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddLanguage() } }}
                placeholder="Add language option"
                className="h-9"
              />
              <Button type="button" size="sm" onClick={handleAddLanguage} className="bg-indigo-600 hover:bg-indigo-700 text-white">
                <Plus className="w-4 h-4 mr-1" /> Add
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {config.languageOptions.map(lang => (
                <span key={lang} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
                  {lang}
                  <button type="button" onClick={() => handleRemoveLanguage(lang)} className="hover:text-red-600" title="Remove">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 4. Interested Domains / Courses by Category */}
      <Card className="border border-gray-200 dark:border-gray-800">
        <CardHeader className="pb-3 border-b border-gray-100 dark:border-gray-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <CardTitle className="flex items-center gap-2 text-base font-bold">
            <BookOpen className="w-4 h-4 text-orange-500" />
            Courses & Interested Domains ({totalCourses} courses across {config.categories.length} categories)
          </CardTitle>
          <div className="flex gap-2">
            <Input
              value={newCategoryLabel}
              onChange={e => setNewCategoryLabel(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddCategory() } }}
              placeholder="New category name"
              className="h-9 w-48"
            />
            <Button type="button" size="sm" variant="outline" onClick={handleAddCategory}>
              <Plus className="w-4 h-4 mr-1" /> Category
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-5 space-y-5">
          {config.categories.map(cat => (
            <div key={cat.id} className="rounded-2xl border border-gray-200 dark:border-gray-800 p-4 space-y-3 bg-gray-50/40 dark:bg-gray-900/40">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-1">
                  <Input
                    value={cat.label}
                    onChange={e => handleUpdateCategoryLabel(cat.id, e.target.value)}
                    className="h-8 max-w-xs font-semibold text-sm bg-white dark:bg-gray-900"
                  />
                  <Badge className="border-0 bg-orange-100 text-orange-700 text-xs">
                    {cat.courses.length}
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    value={newCourseByCat[cat.id] || ''}
                    onChange={e => setNewCourseByCat(prev => ({ ...prev, [cat.id]: e.target.value }))}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddCourse(cat.id) } }}
                    placeholder={`Add course to ${cat.label}`}
                    className="h-8 w-56 bg-white dark:bg-gray-900"
                  />
                  <Button type="button" size="sm" variant="outline" onClick={() => handleAddCourse(cat.id)} className="h-8">
                    <Plus className="w-3.5 h-3.5 mr-1" /> Add
                  </Button>
                  {config.categories.length > 1 && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => handleRemoveCategory(cat.id)}
                      className="h-8 text-red-500 hover:text-red-700 hover:bg-red-50"
                      title="Delete category"
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {cat.courses.map(course => (
                  <span
                    key={course}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 border border-gray-200 dark:border-gray-700"
                  >
                    {course}
                    <button
                      type="button"
                      onClick={() => handleRemoveCourse(cat.id, course)}
                      className="text-gray-400 hover:text-red-600"
                      title={`Remove ${course}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
