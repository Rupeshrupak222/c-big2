'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { ShieldCheck, RefreshCw, Search } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { fetchCrmAuditLogs, type CrmAuditLogEntry } from '@/lib/sales-api'

const ACTION_FILTERS = [
  'ALL',
  'CANCEL_SALE',
  'RESTORE_SALE',
  'EDIT_SALE',
  'DELETE_SALE',
  'DISCOUNT_APPROVAL_REQUESTED',
  'DISCOUNT_APPROVED',
  'DISCOUNT_REJECTED',
  'COMPLETE_PAYMENT',
  'ASSIGN_LEAD_TO_TL',
  'ASSIGN_LEAD_TO_MEMBER',
  'UPDATE_LEAD_STATUS',
  'DUPLICATE_LEAD_MERGED',
]

export function AuditLogPanel() {
  const [logs, setLogs] = useState<CrmAuditLogEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [actionFilter, setActionFilter] = useState('ALL')
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const list = await fetchCrmAuditLogs({ action: actionFilter, search })
      setLogs(list)
    } catch (err: any) {
      setError(err?.message || 'Unable to load audit log')
    } finally {
      setLoading(false)
    }
  }, [actionFilter, search])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <Card className="border border-gray-200 dark:border-gray-800">
      <CardHeader className="flex flex-wrap items-center justify-between gap-3">
        <CardTitle className="text-base font-bold flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-orange-500" />
          CRM Activity & Governance Audit Trail
        </CardTitle>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search actor or reason..."
              className="h-8 pl-8 w-48 text-xs"
            />
          </div>
          <select
            value={actionFilter}
            onChange={e => setActionFilter(e.target.value)}
            className="h-8 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-2.5 text-xs"
          >
            {ACTION_FILTERS.map(a => (
              <option key={a} value={a}>{a === 'ALL' ? 'All Actions' : a}</option>
            ))}
          </select>
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading} className="h-8">
            <RefreshCw className={`w-3.5 h-3.5 mr-1 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {error && <p className="text-xs text-red-600 mb-3">{error}</p>}
        {logs.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-6">No audit entries match the current filters.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/60 text-left uppercase text-gray-400">
                  <th className="px-3 py-2.5">Action</th>
                  <th className="px-3 py-2.5">Actor</th>
                  <th className="px-3 py-2.5">Entity</th>
                  <th className="px-3 py-2.5">Reason / Details</th>
                  <th className="px-3 py-2.5">When</th>
                </tr>
              </thead>
              <tbody>
                {logs.slice(0, 50).map(log => (
                  <tr key={log.id} className="border-t border-gray-100 dark:border-gray-800">
                    <td className="px-3 py-2.5">
                      <Badge variant="outline" className="text-[10px] font-semibold">
                        {log.action}
                      </Badge>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="font-medium text-gray-900 dark:text-white">{log.actorName || 'System'}</span>
                      {log.actorRole && <span className="text-[10px] text-gray-400 ml-1">({log.actorRole})</span>}
                    </td>
                    <td className="px-3 py-2.5 text-gray-500">
                      {log.entityType}: <span className="font-mono text-[11px]">{log.entityId.slice(0, 14)}</span>
                    </td>
                    <td className="px-3 py-2.5 text-gray-600 dark:text-gray-300">
                      {log.reason || '—'}
                      {log.metadata?.studentName && (
                        <span className="text-gray-400 ml-1">({log.metadata.studentName})</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-gray-400 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
