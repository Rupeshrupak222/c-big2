'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { GitMerge, Loader2, RefreshCw } from 'lucide-react'
import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  fetchDuplicateLeadGroups,
  mergeDuplicateLeads,
  type DuplicateLeadGroup,
} from '@/lib/lead-governance-api'

export function DuplicateLeadsModal({
  open,
  onClose,
  onMerged,
}: {
  open: boolean
  onClose: () => void
  onMerged?: () => void
}) {
  const [groups, setGroups] = useState<DuplicateLeadGroup[]>([])
  const [loading, setLoading] = useState(false)
  const [mergingKey, setMergingKey] = useState<string | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    if (!open) return
    setLoading(true)
    setError('')
    try {
      setGroups(await fetchDuplicateLeadGroups())
    } catch (err: any) {
      setError(err?.message || 'Failed to scan duplicates')
    } finally {
      setLoading(false)
    }
  }, [open])

  useEffect(() => {
    void load()
  }, [load])

  async function handleMerge(group: DuplicateLeadGroup) {
    if (group.leads.length < 2) return
    const sorted = [...group.leads].sort((a, b) => {
      if (a.assignedToId && !b.assignedToId) return -1
      if (!a.assignedToId && b.assignedToId) return 1
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    })
    const primary = sorted[0]
    const duplicateIds = sorted.slice(1).map(l => l.id)
    setMergingKey(group.key)
    setError('')
    try {
      await mergeDuplicateLeads(primary.id, duplicateIds)
      await load()
      onMerged?.()
    } catch (err: any) {
      setError(err?.message || 'Failed to merge duplicate leads')
    } finally {
      setMergingKey(null)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Duplicate Lead Detector & Merge" size="lg">
      <div className="max-h-[75vh] overflow-y-auto px-5 py-4 space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-xs text-gray-500">
            Groups leads sharing the same normalized phone number or email. Merging keeps the assigned/newest record and moves callbacks & timeline events onto it.
          </p>
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 mr-1 ${loading ? 'animate-spin' : ''}`} />
            Scan
          </Button>
        </div>

        {error && <p className="text-xs text-red-600">{error}</p>}

        {loading ? (
          <div className="flex items-center justify-center py-8 text-xs text-gray-400">
            <Loader2 className="w-4 h-4 animate-spin mr-2" /> Scanning leads for duplicates...
          </div>
        ) : groups.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-8">No duplicate leads detected.</p>
        ) : (
          <div className="space-y-3">
            {groups.map(group => (
              <div key={group.key} className="rounded-xl border border-gray-200 dark:border-gray-800 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge className="bg-purple-100 text-purple-700 border-0 text-xs">{group.count} matches</Badge>
                    <span className="font-semibold text-sm text-gray-900 dark:text-white">{group.matchValue}</span>
                  </div>
                  <Button
                    size="sm"
                    disabled={mergingKey === group.key}
                    onClick={() => void handleMerge(group)}
                    className="bg-orange-500 hover:bg-orange-600 text-white text-xs h-8"
                  >
                    <GitMerge className="w-3.5 h-3.5 mr-1.5" />
                    {mergingKey === group.key ? 'Merging...' : 'Merge Group'}
                  </Button>
                </div>
                <div className="space-y-1">
                  {group.leads.map(l => (
                    <div key={l.id} className="text-xs text-gray-600 dark:text-gray-300 flex flex-wrap justify-between bg-gray-50 dark:bg-gray-800/60 px-3 py-1.5 rounded-lg">
                      <span><strong>{l.name}</strong> · {l.source} · {l.status}</span>
                      <span className="text-gray-400">Owner: {l.assignedTo?.name || 'Unassigned'} · {new Date(l.createdAt).toLocaleDateString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  )
}
