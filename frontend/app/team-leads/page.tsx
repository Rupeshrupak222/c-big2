"use client"

import React, { useState } from 'react'
import { motion } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Progress } from '@/components/ui/progress'
import { TrendingUp, TrendingDown, DollarSign, Users, ShoppingCart, CreditCard, Trophy, Search, Target } from 'lucide-react'
import { TL_PROFILE, TL_MEMBERS, TL_ANALYTICS } from '@/data/team-lead-data'
import { formatCurrency } from '@/lib/utils'

function Spark({ data, color }: { data: { m: string; v: number }[]; color: string }) {
  const W = 180; const H = 44
  const vals = data.map(d => d.v)
  const min = Math.min(...vals); const max = Math.max(...vals); const r = max - min || 1
  const pts = vals.map((v, i) => ({ x: (i / (vals.length - 1)) * W, y: H - ((v - min) / r) * H * 0.8 - H * 0.1 }))
  const path = pts.reduce((a, p, i) => i === 0 ? `M${p.x},${p.y}` : `${a} C${(pts[i-1].x+p.x)/2},${pts[i-1].y} ${(pts[i-1].x+p.x)/2},${p.y} ${p.x},${p.y}`, '')
  const area = `${path} L${W},${H} L0,${H} Z`
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-11">
      <defs><linearGradient id={`s-${color.slice(1)}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity="0.3"/><stop offset="100%" stopColor={color} stopOpacity="0.02"/></linearGradient></defs>
      <path d={area} fill={`url(#s-${color.slice(1)})`}/>
      <path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round"/>
      {pts.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="2.5" fill={color} stroke="white" strokeWidth="1"/>)}
    </svg>
  )
}

export default function TeamLeadDashboard() {
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<'revenue' | 'salesCount' | 'conversionRate'>('revenue')
  const { revenue, students, sales, payments } = TL_ANALYTICS
  const targetPct = TL_PROFILE.target > 0 ? Math.round((revenue.total / TL_PROFILE.target) * 100) : 0

  const stats = [
    { title: 'Team Revenue', value: formatCurrency(revenue.total), change: revenue.growth, icon: DollarSign, color: '#f97316', light: 'bg-orange-50 text-orange-500', data: revenue.chartData },
    { title: 'Team Students', value: students.total.toString(), change: students.growth, icon: Users, color: '#3b82f6', light: 'bg-blue-50 text-blue-500', data: students.chartData },
    { title: 'Team Sales', value: sales.total.toString(), change: sales.growth, icon: ShoppingCart, color: '#10b981', light: 'bg-emerald-50 text-emerald-500', data: sales.chartData },
    { title: 'Pending Payments', value: formatCurrency(payments.pending), change: payments.growth, icon: CreditCard, color: '#a855f7', light: 'bg-violet-50 text-violet-500', data: payments.chartData },
  ]

  const activeMembers = TL_MEMBERS.filter(m => m.status === 'active')
  const leaderboard = [...activeMembers]
    .filter(m => m.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => b.performance[sortBy] - a.performance[sortBy])

  return (
    <div className="p-6 space-y-6 min-h-screen bg-gray-50">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Team Dashboard</h1>
          <p className="text-sm text-gray-500 mt-0.5">Welcome back, {TL_PROFILE.name}! Here's your team performance.</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-xs text-gray-400">Revenue Target</p>
            <p className="text-sm font-bold text-gray-900">{formatCurrency(revenue.total)} / {formatCurrency(TL_PROFILE.target)}</p>
          </div>
          <div className="w-24"><Progress value={targetPct} className="h-2" /></div>
          <Badge className={targetPct >= 80 ? 'bg-emerald-50 text-emerald-700 border-0' : 'bg-orange-50 text-orange-700 border-0'}>{targetPct}%</Badge>
        </div>
      </div>

      {/* Stats 2x2 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {stats.map((stat, i) => (
          <motion.div key={stat.title} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
            <Card className="border border-gray-100 shadow-sm hover:shadow-md transition-shadow bg-white">
              <CardContent className="p-5">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <p className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">{stat.title}</p>
                    <p className="text-2xl font-bold text-gray-900 mt-1" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>{stat.value}</p>
                  </div>
                  <div className={`${stat.light} p-2 rounded-xl`}><stat.icon className="h-4 w-4" /></div>
                </div>
                <div className="flex items-center gap-2 mb-3">
                  <span className={`inline-flex items-center gap-1 text-xs font-semibold px-1.5 py-0.5 rounded-full ${stat.change > 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-500'}`}>
                    {stat.change > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                    {stat.change > 0 ? '+' : ''}{stat.change.toFixed(1)}%
                  </span>
                  <span className="text-xs text-gray-400">vs last month</span>
                </div>
                <Spark data={stat.data} color={stat.color} />
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Team Performance Leaderboard */}
      <Card className="border border-gray-100 shadow-sm bg-white">
        <CardHeader className="pb-3 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-bold flex items-center gap-2"><Trophy className="h-5 w-5 text-yellow-500" />Team Performance</CardTitle>
            <div className="flex items-center gap-3">
              <div className="relative w-48">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
                <Input placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-8 text-xs" />
              </div>
              <div className="flex gap-1">
                {([['revenue', 'Revenue'], ['salesCount', 'Sales'], ['conversionRate', 'Conv.']] as const).map(([key, label]) => (
                  <button key={key} onClick={() => setSortBy(key)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${sortBy === key ? 'bg-orange-500 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50"><tr>
                {['Rank', 'Member', 'Sales', 'Revenue', 'Students', 'Conv. Rate', 'Score'].map(h => (
                  <th key={h} className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider text-left">{h}</th>
                ))}
              </tr></thead>
              <tbody className="divide-y divide-gray-50">
                {leaderboard.map((m, i) => {
                  const score = Math.round(m.performance.revenue / 10000 + m.performance.salesCount * 5 + m.performance.conversionRate * 2)
                  return (
                    <tr key={m.id} className="hover:bg-gray-50/50 transition-colors">
                      <td className="py-3 px-4">
                        <span className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold ${i === 0 ? 'bg-yellow-100 text-yellow-700' : i === 1 ? 'bg-gray-100 text-gray-600' : i === 2 ? 'bg-orange-50 text-orange-600' : 'bg-gray-50 text-gray-400'}`}>#{i + 1}</span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8"><AvatarImage src={m.avatar} /><AvatarFallback className="bg-orange-100 text-orange-700 text-xs font-bold">{m.name.split(' ').map(n => n[0]).join('')}</AvatarFallback></Avatar>
                          <div><p className="text-sm font-semibold text-gray-900">{m.name}</p><p className="text-xs text-gray-400">{m.role}</p></div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-sm font-semibold text-gray-900">{m.performance.salesCount}</td>
                      <td className="py-3 px-4 text-sm font-semibold text-emerald-600">{formatCurrency(m.performance.revenue)}</td>
                      <td className="py-3 px-4 text-sm text-gray-700">{m.performance.studentsAdded}</td>
                      <td className="py-3 px-4"><span className={`text-xs font-semibold ${m.performance.conversionRate > 20 ? 'text-emerald-600' : 'text-orange-500'}`}>{m.performance.conversionRate}%</span></td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <div className="w-14"><Progress value={Math.min(score / 2, 100)} className="h-1.5" /></div>
                          <span className="text-xs font-bold text-gray-700">{score}</span>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {leaderboard.length === 0 && <div className="text-center py-12 text-gray-400">No members found</div>}
        </CardContent>
      </Card>
    </div>
  )
}
