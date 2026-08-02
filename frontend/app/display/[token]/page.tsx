'use client'

import React, { useState, useEffect, useRef } from 'react'
import { io, Socket } from 'socket.io-client'

// ── Types ────────────────────────────────────────────────────────────────────
type LeaderboardEntry = { name: string; teamName: string; salesCount: number; totalAmount: number; avatarUrl?: string | null }
type AnnouncementEntry = { id: string; title: string; content: string; priority: string; createdAt: string }
type RecentSale = { id: string; studentName: string; executiveName: string; tlName: string; course: string; amount: number; teamName: string; paymentTime: string }
type DashboardData = { todaySalesCount: number; todayRevenue: number; leaderboard: LeaderboardEntry[]; announcements: AnnouncementEntry[]; recentSales: RecentSale[]; lastUpdated: string }
// DisplayInfo kept for reference (used in DB-driven mode)
// type DisplayInfo = { id: string; name: string; theme: string }
type SaleEvent = { studentName: string; executiveName: string; tlName: string; course: string; amount: number; paymentTime: string; teamName?: string }

// ── Fun Messages ─────────────────────────────────────────────────────────────
const HYPE_MESSAGES = [
  "Who's closing the next deal? 🔥",
  "The leaderboard is LIVE! Keep pushing! 💪",
  "Every sale counts — make it happen! 🚀",
  "Competition is ON! Show what you've got! ⚡",
  "Targets don't hit themselves! 🎯",
  "Today's champion is being decided RIGHT NOW! 🏆",
  "The floor is watching — make your mark! 👀",
  "Rise and grind! Sales don't sleep! ☀️",
]

const TAUNT_MESSAGES = [
  "Still warming up? ☕",
  "Your rivals are way ahead! 🏃‍♂️💨",
  "Time to HUSTLE! 💨",
  "The phone isn't going to dial itself! 📞",
  "Wake up champs! 😴 → 🔥",
  "Closing time is approaching! ⏰",
]

const MASCOT_EMOJIS = ['🏃‍♀️', '💃', '🕺', '🎯', '🚀', '💪']

// ── Empty data defaults — display starts blank, populates only from TL pings ──
const EMPTY_DASHBOARD: DashboardData = {
  todaySalesCount: 0,
  todayRevenue: 0,
  leaderboard: [],
  announcements: [],
  recentSales: [],
  lastUpdated: new Date().toISOString(),
}

// ── Resolve socket base URL ───────────────────────────────────────────────────
// NEXT_PUBLIC_SOCKET_URL is set at build time:
//   Local:  http://localhost:4000
//   Prod:   https://adyapancrm.in  (same origin — nginx proxies /socket.io/)
// NOTE: DB fetches use a relative /api/ path — never call this for HTTP requests.
function getSocketBase(): string {
  if (typeof window === 'undefined') return ''
  const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL
  if (socketUrl) return socketUrl.replace(/\/+$/, '')
  // Fallback for local dev when env var is missing
  return `${window.location.protocol}//${window.location.hostname}:4000`
}

// ── Build DashboardData from a list of ping records ───────────────────────────
type PingRecord = { id: string; executiveName: string; tlName: string; teamName: string; course: string; createdAt: string }

function buildDataFromPings(pings: PingRecord[]): DashboardData {
  const executiveMap = new Map<string, LeaderboardEntry>()
  const recentSales: RecentSale[] = []

  // Process in chronological order (asc) so recent-sales slice is correct
  pings.forEach(p => {
    const existing = executiveMap.get(p.executiveName)
    if (existing) {
      existing.salesCount += 1
    } else {
      executiveMap.set(p.executiveName, {
        name: p.executiveName,
        teamName: p.teamName,
        salesCount: 1,
        totalAmount: 0,
        avatarUrl: null,
      })
    }
    recentSales.push({
      id: p.id,
      studentName: '—',
      executiveName: p.executiveName,
      tlName: p.tlName,
      course: p.course,
      amount: 0,
      teamName: p.teamName,
      paymentTime: p.createdAt,
    })
  })

  const leaderboard = Array.from(executiveMap.values()).sort((a, b) => b.salesCount - a.salesCount)

  return {
    todaySalesCount: pings.length,
    todayRevenue: 0,
    leaderboard,
    announcements: [],
    recentSales: recentSales.slice(-10).reverse(), // last 10, newest first
    lastUpdated: new Date().toISOString(),
  }
}

// ── Main Display Page ────────────────────────────────────────────────────────
export default function DisplayPage({ params }: { params: { token: string } }) {
  const { token } = params
  const [data, setData] = useState<DashboardData>(EMPTY_DASHBOARD)
  const [socketReady, setSocketReady] = useState(false)
  const [celebration, setCelebration] = useState<SaleEvent | null>(null)
  const [dayEndWinner, setDayEndWinner] = useState<{ winner: { team: string; sales: number }; loser: { team: string | null; sales: number }; totalSales: number } | null>(null)
  const [currentTime, setCurrentTime] = useState<Date | null>(null)
  const [hypeIndex, setHypeIndex] = useState(0)
  const socketRef = useRef<Socket | null>(null)
  const celebrationTimerRef = useRef<NodeJS.Timeout | null>(null)

  // ── Audio unlock ─────────────────────────────────────────────────────────
  // Browsers block audio until a user gesture. We show a "Tap to enable sound"
  // banner. Once tapped, we resume the AudioContext and hide the banner.
  // The AudioContext stays unlocked for the whole session — all subsequent
  // celebration sounds play without restriction.
  const [audioUnlocked, setAudioUnlocked] = useState(false)
  const audioCtxRef = useRef<AudioContext | null>(null)

  function unlockAudio() {
    if (audioUnlocked) return
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)()
      // Play a silent buffer to fully unlock the context
      const buf = ctx.createBuffer(1, 1, 22050)
      const src = ctx.createBufferSource()
      src.buffer = buf
      src.connect(ctx.destination)
      src.start(0)
      ctx.resume().then(() => {
        audioCtxRef.current = ctx
        setAudioUnlocked(true)
      })
    } catch {
      setAudioUnlocked(true) // best effort
    }
  }

  // Hydration-safe: only set time on client
  useEffect(() => {
    setCurrentTime(new Date())
    const t = setInterval(() => setCurrentTime(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  useEffect(() => { const t = setInterval(() => setHypeIndex(i => (i + 1) % HYPE_MESSAGES.length), 7000); return () => clearInterval(t) }, [])

  // ── Hydrate from DB on load — fetch today's persisted pings ──────────────
  useEffect(() => {
    async function loadTodayPings() {
      try {
        // Use relative URL — Next.js rewrites /api/* → backend internally.
        // This avoids all CORS issues on production.
        const res = await fetch(`/api/display/${token}/pings`)
        const json = await res.json()
        if (json.success && json.pings?.length > 0) {
          setData(buildDataFromPings(json.pings))
          console.log(`[Display] Loaded ${json.pings.length} pings from DB`)
        }
      } catch (err) {
        console.warn('[Display] Could not load pings from DB:', err)
      }
    }
    loadTodayPings()
  }, [token])

  // ── Socket connection (on mount — no DB gate) ────────────────────────────
  useEffect(() => {
    const socket = io(`${getSocketBase()}/display`, { auth: { displayToken: token }, transports: ['websocket', 'polling'] })
    socket.on('connect', () => { console.log('[Display] Connected'); setSocketReady(true) })
    socket.on('connect_error', (err) => console.error('[Display] Error:', err.message))

    socket.on('SALE_CREATED', (payload: SaleEvent) => {
      setCelebration(payload)
      if (celebrationTimerRef.current) clearTimeout(celebrationTimerRef.current)

      // Optimistically update all display counters from the ping payload
      setData(prev => {
        const teamName = payload.teamName || 'N/A'

        // Increment total count
        const todaySalesCount = prev.todaySalesCount + 1

        // Update leaderboard — find or create entry for this executive
        const existingIdx = prev.leaderboard.findIndex(e => e.name === payload.executiveName)
        let leaderboard: LeaderboardEntry[]
        if (existingIdx >= 0) {
          leaderboard = prev.leaderboard.map((e, i) =>
            i === existingIdx
              ? { ...e, salesCount: e.salesCount + 1, totalAmount: e.totalAmount + payload.amount }
              : e
          )
        } else {
          leaderboard = [
            ...prev.leaderboard,
            { name: payload.executiveName, teamName, salesCount: 1, totalAmount: payload.amount, avatarUrl: null },
          ]
        }
        leaderboard = [...leaderboard].sort((a, b) => b.salesCount - a.salesCount)

        // Prepend to recent sales feed (keep last 10)
        const newSaleEntry: RecentSale = {
          id: `ping-${Date.now()}`,
          studentName: payload.studentName,
          executiveName: payload.executiveName,
          tlName: payload.tlName,
          course: payload.course,
          amount: payload.amount,
          teamName,
          paymentTime: payload.paymentTime,
        }
        const recentSales = [newSaleEntry, ...prev.recentSales].slice(0, 10)

        return { ...prev, todaySalesCount, leaderboard, recentSales, lastUpdated: new Date().toISOString() }
      })

      // Dismiss celebration after 12s
      celebrationTimerRef.current = setTimeout(() => setCelebration(null), 12000)
    })

    socket.on('DAY_END_WINNER', (payload: { winner: { team: string; sales: number }; loser: { team: string | null; sales: number }; totalSales: number }) => {
      setDayEndWinner(payload)
      setTimeout(() => setDayEndWinner(null), 20000)
    })

    socketRef.current = socket
    return () => { socket.disconnect(); if (celebrationTimerRef.current) clearTimeout(celebrationTimerRef.current) }
  }, [token])

  // Notify backend when display goes offline (non-critical)
  useEffect(() => {
    const h = () => navigator.sendBeacon(`/api/display/${token}/offline`, '')
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [token])

  // ── OLD AUTO-FETCH FLOW (kept for reference — not active) ────────────────
  // When switching back to DB-driven mode, uncomment this block and remove
  // the EMPTY_DASHBOARD initializer above.
  //
  // const fetchData = useCallback(async () => {
  //   const res = await fetch(`/api/display/${token}/data`)
  //   const json = await res.json()
  //   if (json.success) { setDisplayInfo(json.display); setData(json.data) }
  // }, [token])
  //
  // useEffect(() => {
  //   fetchData()
  //   const t = setInterval(fetchData, 60000)
  //   return () => clearInterval(t)
  // }, [fetchData])

  const top3 = data.leaderboard.slice(0, 3)
  const restLeaderboard = data.leaderboard.slice(3)
  const teamMap = new Map<string, number>()
  data.recentSales.forEach(s => teamMap.set(s.teamName, (teamMap.get(s.teamName) || 0) + 1))
  const teams = Array.from(teamMap.entries()).sort((a, b) => b[1] - a[1])

  return (
    <div className="min-h-screen relative overflow-hidden bg-gradient-to-br from-orange-50 via-white to-amber-50 text-gray-900">
      {/* Celebration */}
      {celebration && <CelebrationOverlay sale={celebration} audioUnlocked={audioUnlocked} />}
      {dayEndWinner && <DayEndWinnerOverlay data={dayEndWinner} />}

      {/* Mascot removed from main display — only in DayEndWinner overlay */}

      {/* Tap to enable sound — shown on load, required for celebration music */}
      {!audioUnlocked && (
        <div onClick={unlockAudio} className="fixed inset-0 z-50 flex items-center justify-center cursor-pointer bg-black/50 backdrop-blur-sm">
          <div className="bg-gray-900/90 rounded-2xl px-10 py-7 flex flex-col items-center gap-3 shadow-2xl border border-white/10">
            <span className="text-5xl animate-bounce">&#x1F50A;</span>
            <p className="text-white text-2xl font-black">Tap to enable sound</p>
            <p className="text-white/50 text-sm">Required for celebration music</p>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="relative z-10 flex items-center justify-between px-6 py-3 bg-white/80 backdrop-blur-md border-b border-orange-100 shadow-sm">
        <div className="flex items-center gap-3">
          <img src="/newlogo.png" alt="Adyapan" className="w-10 h-10 rounded-full ring-2 ring-orange-400/50 shadow" />
          <div>
            <h1 className="text-lg font-black text-gray-900 tracking-tight">ADYAPAN</h1>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-orange-500">Live Sales Board</p>
          </div>
        </div>
        <div className="flex items-center gap-5">
          <p className="text-xs font-bold text-orange-500 animate-pulse hidden md:block">{HYPE_MESSAGES[hypeIndex]}</p>
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-green-50 border border-green-200">
            <span className="relative flex h-2 w-2"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" /><span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" /></span>
            <span className="text-[10px] font-bold text-green-600">LIVE</span>
          </div>
          <div className="text-right">
            <p className="text-xl font-black text-gray-900 tabular-nums">{currentTime ? currentTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '--:--'}</p>
            <p className="text-[10px] text-gray-400">{currentTime ? currentTime.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) : '...'}</p>
          </div>
        </div>
      </header>

      {/* Main Layout */}
      <main className="relative z-10 p-3 grid grid-cols-12 gap-3" style={{ height: 'calc(100vh - 90px)' }}>

        {/* LEFT — Stats + Podium */}
        <div className="col-span-7 flex flex-col gap-3 h-full overflow-hidden">
          {/* Stats */}
          <div className="grid grid-cols-2 gap-3 flex-shrink-0">
            <div className="bg-white rounded-2xl border border-orange-100 shadow-sm p-3 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-orange-100 flex items-center justify-center text-xl">🎯</div>
              <div><p className="text-[10px] font-bold uppercase text-gray-400 tracking-wider">Today&apos;s Sales</p><p className="text-3xl font-black text-gray-900">{data?.todaySalesCount ?? 0}</p></div>
            </div>
            <div className="bg-white rounded-2xl border border-orange-100 shadow-sm p-3 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center text-xl">📚</div>
              <div><p className="text-[10px] font-bold uppercase text-gray-400 tracking-wider">Courses Sold</p><p className="text-3xl font-black text-gray-900">{data?.recentSales ? Array.from(new Set(data.recentSales.map(s => s.course))).length : 0}</p></div>
            </div>
          </div>

          {/* Champions Podium */}
          <div className="flex-1 bg-gradient-to-b from-white to-orange-50/50 rounded-2xl border border-orange-100 shadow-sm p-4 overflow-hidden relative flex flex-col">
            <h2 className="text-xs font-black uppercase tracking-[0.15em] text-gray-400 mb-2 flex items-center gap-2 flex-shrink-0">Champions Podium <span className="text-lg animate-bounce">🏆</span></h2>
            {top3.length > 0 ? (
              <>
                <div className="flex items-end justify-center gap-6 flex-shrink-0 relative">
                  {top3[1] && <PodiumCard entry={top3[1]} rank={2} />}
                  {top3[0] && <PodiumCard entry={top3[0]} rank={1} />}
                  {top3[2] && <PodiumCard entry={top3[2]} rank={3} />}
                </div>
                {restLeaderboard.length > 0 && (
                  <div className="mt-3 border-t border-orange-50 pt-2 space-y-1 flex-1 overflow-y-auto">
                    {restLeaderboard.map((e, i) => (
                      <div key={e.name} className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-orange-50/50 text-sm">
                        <span className="w-5 h-5 rounded-full bg-gray-200 text-[10px] font-bold flex items-center justify-center text-gray-500">{i+4}</span>
                        <span className="font-semibold text-gray-700 flex-1 truncate">{e.name}</span>
                        <span className="text-xs text-gray-400">{e.teamName}</span>
                        <span className="text-xs font-bold text-orange-500">{e.salesCount}</span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="flex flex-col items-center justify-center flex-1">
                <div className="text-5xl mb-3 animate-bounce">⏳</div>
                <p className="text-gray-400 font-medium">Waiting for today&apos;s first sale...</p>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT — Team Battle (BIG) + Sales Feed */}
        <div className="col-span-5 flex flex-col gap-3 h-full overflow-hidden">

          {/* Team Battle — takes ~55% of sidebar */}
          <div className="bg-white rounded-2xl border border-orange-100 shadow-sm p-4 flex-[1.3] overflow-y-auto">
            <h2 className="text-xs font-black uppercase tracking-[0.15em] text-gray-400 mb-3 flex items-center gap-2">Team Battle <span className="text-lg">⚔️</span></h2>
            {teams.length > 0 ? (
              <div className="space-y-4">
                {teams.map(([team, count], i) => {
                  const maxCount = teams[0][1]
                  const pct = Math.round((count / maxCount) * 100)
                  const colors = ['from-orange-500 to-amber-400', 'from-blue-500 to-indigo-400', 'from-emerald-500 to-teal-400', 'from-violet-500 to-purple-400', 'from-pink-500 to-rose-400']
                  return (
                    <div key={team} className="relative">
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-2">
                          {i === 0 && <span className="text-lg">👑</span>}
                          <span className="text-sm font-bold text-gray-800">{team}</span>
                        </div>
                        <span className="text-lg font-black text-orange-500">{count}</span>
                      </div>
                      <div className="h-5 bg-gray-100 rounded-full overflow-hidden relative">
                        <div className={`h-full rounded-full bg-gradient-to-r ${colors[i % colors.length]} transition-all duration-1000 flex items-center justify-end pr-2`} style={{ width: `${Math.max(pct, 8)}%` }}>
                          {pct > 20 && <span className="text-[10px] font-bold text-white">{pct}%</span>}
                        </div>
                      </div>
                      {i === teams.length - 1 && teams.length > 1 && count < teams[0][1] && (
                        <p className="text-[10px] text-gray-400 mt-1 italic pl-1">💬 {TAUNT_MESSAGES[Math.floor(Date.now() / 10000) % TAUNT_MESSAGES.length]}</p>
                      )}
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-20"><span className="text-3xl">😴</span><p className="text-xs text-gray-400 mt-2">No team activity yet</p></div>
            )}
          </div>

          {/* Sales Feed */}
          <div className="bg-white rounded-2xl border border-orange-100 shadow-sm p-3 flex-1 overflow-hidden flex flex-col">
            <h2 className="text-xs font-black uppercase tracking-[0.15em] text-gray-400 mb-2 flex items-center gap-2 flex-shrink-0">Sales Feed <span className="text-base">⚡</span></h2>
            {data?.recentSales && data.recentSales.length > 0 ? (
              <div className="space-y-2 overflow-y-auto max-h-[calc(100%-2rem)] pr-1">
                {data.recentSales.map((sale) => (
                  <div key={sale.id} className="flex items-center gap-3 p-2.5 rounded-xl bg-orange-50/50 border border-orange-100/50">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-400 to-red-400 flex items-center justify-center text-xs font-bold text-white flex-shrink-0 shadow-sm">{sale.executiveName.charAt(0)}</div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-gray-800 truncate">{sale.executiveName}</p>
                      <p className="text-[10px] text-gray-400 truncate">{sale.course}</p>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-100 text-orange-600 flex-shrink-0">{sale.teamName}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-20"><span className="text-2xl">😴</span><p className="text-xs text-gray-400 mt-1">Waiting for sales...</p></div>
            )}
          </div>
        </div>
      </main>

      {/* Bottom hype bar */}
      <div className="fixed bottom-0 left-0 right-0 z-20 bg-gradient-to-r from-orange-500 via-amber-500 to-orange-500 py-2 px-6 shadow-lg">
        <p className="text-center text-sm font-bold text-white">{HYPE_MESSAGES[hypeIndex]}</p>
      </div>
    </div>
  )
}

// ── Running Mascot (throughout dashboard) ────────────────────────────────────
function RunningMascot({ emoji }: { emoji: string }) {
  const [key, setKey] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setKey(k => k + 1), 12000) // restart every 12s
    return () => clearInterval(t)
  }, [])
  return (
    <div key={key} className="fixed bottom-12 z-10 pointer-events-none animate-run-across">
      <div className="text-4xl">{emoji}<span className="text-2xl ml-1">💨</span></div>
    </div>
  )
}

// ── Podium Card — Interactive with avatar, sparkles, glow ─────────────────────
function PodiumCard({ entry, rank }: { entry: LeaderboardEntry; rank: 1 | 2 | 3 }) {
  const c = {
    1: {
      h: 'h-[240px]', w: 'w-40',
      ring: 'ring-amber-400 ring-4',
      bg: 'bg-gradient-to-br from-amber-400 to-orange-500',
      glow: 'shadow-[0_0_30px_rgba(245,158,11,0.4)]',
      text: 'text-amber-600',
      base: 'bg-gradient-to-t from-amber-300 to-amber-100 border-amber-400',
      baseH: 'h-16',
      label: '🥇 GOLD',
      sz: 'w-20 h-20 text-3xl',
      crown: true,
      sparkle: true,
      pulse: true,
    },
    2: {
      h: 'h-[200px]', w: 'w-36',
      ring: 'ring-gray-300 ring-[3px]',
      bg: 'bg-gradient-to-br from-gray-300 to-gray-500',
      glow: 'shadow-lg',
      text: 'text-gray-600',
      base: 'bg-gradient-to-t from-gray-300 to-gray-100 border-gray-400',
      baseH: 'h-12',
      label: '🥈 SILVER',
      sz: 'w-16 h-16 text-2xl',
      crown: false,
      sparkle: false,
      pulse: false,
    },
    3: {
      h: 'h-[180px]', w: 'w-34',
      ring: 'ring-orange-600 ring-[3px]',
      bg: 'bg-gradient-to-br from-orange-600 to-orange-800',
      glow: 'shadow-lg',
      text: 'text-orange-700',
      base: 'bg-gradient-to-t from-orange-200 to-orange-100 border-orange-300',
      baseH: 'h-10',
      label: '🥉 BRONZE',
      sz: 'w-14 h-14 text-xl',
      crown: false,
      sparkle: false,
      pulse: false,
    },
  }[rank]

  return (
    <div className={`flex flex-col items-center justify-end ${c.h} ${c.w} relative`}>
      {/* Sparkles for #1 */}
      {c.sparkle && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {['✨', '⭐', '✨', '💫'].map((s, i) => (
            <span key={i} className="absolute text-sm animate-pulse" style={{ top: `${10 + i * 20}%`, left: `${i % 2 === 0 ? 5 : 80}%`, animationDelay: `${i * 0.5}s` }}>{s}</span>
          ))}
        </div>
      )}

      {/* Crown for #1 */}
      {c.crown && <div className="text-2xl mb-1 animate-bounce drop-shadow-lg">👑</div>}

      {/* Avatar circle with glow */}
      <div className={`relative ${c.pulse ? 'animate-pulse' : ''}`}>
        {rank === 1 && <div className="absolute inset-0 rounded-full bg-amber-400/30 animate-ping" style={{ animationDuration: '2s' }} />}
        {entry.avatarUrl ? (
          <img src={entry.avatarUrl} alt={entry.name} className={`${c.sz} rounded-full ${c.ring} object-cover ${c.glow} relative z-10`} />
        ) : (
          <div className={`${c.sz} rounded-full ${c.ring} ${c.bg} flex items-center justify-center font-black text-white ${c.glow} relative z-10`}>
            {entry.name.charAt(0).toUpperCase()}
          </div>
        )}
      </div>

      {/* Name + Team */}
      <div className="mt-2 text-center w-full px-1">
        <p className="text-sm font-black text-gray-900 truncate">{entry.name}</p>
        <p className="text-[10px] text-gray-400 font-medium mt-0.5">{entry.teamName}</p>
      </div>

      {/* Sales count badge */}
      <div className={`mt-1.5 flex items-center gap-1 px-3 py-1 rounded-full ${rank === 1 ? 'bg-amber-100' : rank === 2 ? 'bg-gray-100' : 'bg-orange-50'}`}>
        <span className="text-xs">🔥</span>
        <span className={`text-xs font-black ${c.text}`}>{entry.salesCount} sale{entry.salesCount !== 1 ? 's' : ''}</span>
      </div>

      {/* Podium base — taller, more visual */}
      <div className={`mt-2 w-full rounded-t-2xl border-2 ${c.base} ${c.baseH} flex flex-col items-center justify-center relative overflow-hidden`}>
        {/* Shine animation on base */}
        {rank === 1 && <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer" />}
        <span className={`text-xs font-black tracking-wider ${c.text} relative z-10`}>{c.label}</span>
        {rank === 1 && <span className="text-[10px] text-amber-500 font-bold relative z-10">⭐ Champion ⭐</span>}
      </div>
    </div>
  )
}

// ── CELEBRATION OVERLAY — Full screen, packed, girl running ──────────────────

// ── CELEBRATION OVERLAY — Full screen, packed, girl running ──────────────────
function CelebrationOverlay({ sale, audioUnlocked }: { sale: SaleEvent; audioUnlocked: boolean }) {
  useEffect(() => {
    if (!audioUnlocked) return // browser would block it — skip silently
    const audio = new Audio('/celebration.mp3')
    audio.volume = 0.8
    audio.play().catch(() => {})
    return () => {
      audio.pause()
      audio.currentTime = 0
    }
  }, [])

  return (
    <div className="fixed inset-0 z-50 overflow-hidden animate-fade-in bg-gradient-to-br from-orange-400 via-amber-300 to-yellow-200">

      {/* Dense confetti filling entire screen */}
      <div className="absolute inset-0 pointer-events-none">
        {Array.from({ length: 100 }).map((_, i) => (
          <div key={i} className="absolute animate-confetti" style={{ left: `${Math.random() * 100}%`, top: '-3%', animationDelay: `${Math.random() * 4}s`, animationDuration: `${2 + Math.random() * 3}s` }}>
            <div className="rounded-sm" style={{ width: `${10 + Math.random() * 10}px`, height: `${10 + Math.random() * 10}px`, backgroundColor: ['#fff', '#f97316', '#10b981', '#6366f1', '#f59e0b', '#ec4899', '#06b6d4', '#a855f7', '#ef4444', '#84cc16'][i % 10], transform: `rotate(${Math.random() * 360}deg)`, opacity: 0.8 }} />
          </div>
        ))}
      </div>

      {/* Big emojis scattered all over — filling the space */}
      <div className="absolute inset-0 pointer-events-none">
        {['🎉', '🔥', '💥', '⭐', '🏆', '💪', '🚀', '✨', '🎊', '👏', '🎯', '🥇', '🍾', '🎆', '�', '🌟', '🎇', '�', '�', '🥂'].map((e, i) => (
          <div key={i} className="absolute animate-float-celebration" style={{ left: `${(i * 5) % 100}%`, top: `${(i * 13) % 80}%`, animationDelay: `${i * 0.15}s`, fontSize: `${28 + (i % 4) * 10}px` }}>{e}</div>
        ))}
      </div>

      {/* Girl running from far left to center — BIG */}
      <div className="absolute bottom-8 left-0 right-0 pointer-events-none z-20">
        <div className="animate-girl-run text-center">
          <span className="text-8xl">🏃‍♀️</span>
          <span className="text-5xl">💨💨💨</span>
        </div>
      </div>

      {/* Speech bubble overlapping */}
      <div className="absolute bottom-32 left-1/2 -translate-x-1/2 z-30 animate-speech-bubble pointer-events-none">
        <div className="bg-white rounded-2xl shadow-2xl border-3 border-orange-500 px-6 py-3">
          <p className="text-xl font-black text-orange-600">🎉 NEW SALE!! 🎉</p>
          <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-5 h-5 bg-white border-b-[3px] border-r-[3px] border-orange-500 rotate-45" />
        </div>
      </div>

      {/* Main content — tightly packed, no gaps */}
      <div className="relative z-10 flex flex-col items-center justify-center h-full px-4 py-6">
        {/* Star */}
        <div className="w-16 h-16 rounded-full bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center shadow-2xl ring-4 ring-white/50 mb-2 animate-pulse">
          <span className="text-3xl">⭐</span>
        </div>

        <h1 className="text-5xl font-black text-white drop-shadow-lg mb-0">NEW SALE!</h1>
        <p className="text-base text-white/80 font-bold mb-4 drop-shadow">Someone just crushed it! 💥</p>

        {/* Executive HERO card — overlapping, big */}
        <div className="bg-white/95 backdrop-blur rounded-3xl shadow-2xl border-2 border-orange-400 p-6 max-w-sm w-full mb-3">
          <div className="w-20 h-20 mx-auto mb-3 rounded-full bg-gradient-to-br from-orange-400 to-red-500 flex items-center justify-center ring-4 ring-orange-300 shadow-xl">
            <span className="text-4xl font-black text-white">{sale.executiveName.charAt(0).toUpperCase()}</span>
          </div>
          <p className="text-2xl font-black text-gray-900 text-center">{sale.executiveName}</p>
          <p className="text-xs font-bold text-orange-500 text-center mt-1 uppercase tracking-[0.2em]">🌟 Sales Champion 🌟</p>
        </div>

        {/* Team — compact */}
        <div className="bg-white/90 border-2 border-blue-300 rounded-xl px-5 py-2 shadow-lg mb-2">
          <p className="text-lg font-black text-blue-600 text-center">⚡ {sale.tlName}&apos;s Team ⚡</p>
        </div>

        {/* Course */}
        <p className="text-sm text-white/90 font-bold drop-shadow">📚 {sale.course}</p>

        {/* Timer */}
        <div className="mt-4 w-40 h-1.5 bg-white/30 rounded-full overflow-hidden">
          <div className="h-full bg-white rounded-full animate-shrink-width" />
        </div>
      </div>
    </div>
  )
}

// ── DAY END WINNER OVERLAY — Phased: Both → Boy kicks loser away → Winner declared ──
function DayEndWinnerOverlay({ data }: { data: { winner: { team: string; sales: number }; loser: { team: string | null; sales: number }; totalSales: number } }) {
  const hasTwoTeams = !!data.loser.team
  const [phase, setPhase] = useState(hasTwoTeams ? 1 : 3) // skip battle if only 1 team

  useEffect(() => {
    if (!hasTwoTeams) return // already on phase 3
    const t1 = setTimeout(() => setPhase(2), 5000)  // After 5s: kick
    const t2 = setTimeout(() => setPhase(3), 9000)  // After 9s: winner only
    return () => { clearTimeout(t1); clearTimeout(t2) }
  }, [hasTwoTeams])

  return (
    <div className="fixed inset-0 z-50 overflow-hidden animate-fade-in bg-gradient-to-br from-amber-500 via-orange-500 to-red-500">

      {/* Confetti — always */}
      <div className="absolute inset-0 pointer-events-none">
        {Array.from({ length: 70 }).map((_, i) => (
          <div key={i} className="absolute animate-confetti" style={{ left: `${Math.random() * 100}%`, top: '-5%', animationDelay: `${Math.random() * 4}s`, animationDuration: `${2.5 + Math.random() * 3}s` }}>
            <div style={{ width: '12px', height: '12px', backgroundColor: ['#fff', '#fde047', '#86efac', '#c4b5fd', '#fca5a5', '#67e8f9'][i % 6], transform: `rotate(${Math.random() * 360}deg)`, borderRadius: '2px' }} />
          </div>
        ))}
      </div>

      {/* Floating emojis — always */}
      <div className="absolute inset-0 pointer-events-none">
        {['🏆', '🥇', '👑', '⭐', '🎉', '🏅', '💪', '🔥', '✨', '🎊'].map((e, i) => (
          <div key={i} className="absolute animate-float-celebration" style={{ left: `${i * 10}%`, top: `${(i * 17) % 70}%`, animationDelay: `${i * 0.3}s`, fontSize: '36px' }}>{e}</div>
        ))}
      </div>

      {/* Main content */}
      <div className="relative z-10 flex flex-col items-center justify-center h-full px-8">

        {/* Title */}
        <div className="mb-6 text-center">
          <p className="text-lg font-bold text-white/80 uppercase tracking-widest">End of Day Results</p>
          <h1 className="text-5xl font-black text-white drop-shadow-lg">🏆 TODAY&apos;S CHAMPION 🏆</h1>
        </div>

        {/* PHASE 1 & 2: Both teams + mascot */}
        {phase < 3 && (
          <div className="flex items-center gap-8 mb-6">
            {/* Winner */}
            <div className="bg-white/95 rounded-3xl shadow-2xl border-4 border-amber-400 p-6 text-center min-w-[200px] transition-all duration-1000">
              <div className="text-3xl mb-2 animate-bounce">👑</div>
              <p className="text-2xl font-black text-gray-900">{data.winner.team}</p>
              <p className="text-4xl font-black text-amber-500 mt-2">{data.winner.sales}</p>
              <p className="text-xs font-bold text-amber-600 uppercase">Sales Today</p>
              <div className="mt-2 bg-amber-100 rounded-full px-4 py-1">
                <p className="text-sm font-black text-amber-700">🥇 WINNER</p>
              </div>
            </div>

            {/* Boy mascot — kicks in phase 2, white bg removed via canvas */}
            {phase === 2 && (
              <div className="relative flex items-center animate-scale-in">
                <TransparentMascot src="/mascot/assets/mascot_kick.png" className="w-44 h-44 animate-kick-action" />
                <TransparentMascot src="/mascot/assets/ball_logo.png.png" className="w-14 h-14 absolute -right-8 top-1/2 -translate-y-1/2 animate-ball-fly" />
              </div>
            )}

            {/* Loser — gets kicked out in phase 2 */}
            <div className={`bg-white/70 rounded-3xl shadow-lg border-2 border-gray-300 p-6 text-center min-w-[200px] transition-all duration-1000 ${phase === 2 ? 'translate-x-[200%] opacity-0 rotate-12 scale-75' : ''}`}>
              <div className="text-3xl mb-2">😢</div>
              <p className="text-2xl font-black text-gray-700">{data.loser.team}</p>
              <p className="text-4xl font-black text-gray-500 mt-2">{data.loser.sales}</p>
              <p className="text-xs font-bold text-gray-500 uppercase">Sales Today</p>
              <div className="mt-2 bg-gray-200 rounded-full px-4 py-1">
                <p className="text-sm font-black text-gray-600">Better luck tomorrow!</p>
              </div>
            </div>
          </div>
        )}

        {/* PHASE 3: Winner declared — centered big */}
        {phase === 3 && (
          <div className="animate-scale-in text-center">
            <div className="bg-white/95 rounded-3xl shadow-2xl border-4 border-amber-400 p-10 min-w-[320px]">
              <div className="text-6xl mb-4 animate-bounce">🏆</div>
              <p className="text-sm font-bold text-amber-600 uppercase tracking-widest">Declared Winner</p>
              <p className="text-4xl font-black text-gray-900 mt-2">{data.winner.team}</p>
              <p className="text-6xl font-black text-amber-500 mt-3">{data.winner.sales}</p>
              <p className="text-sm font-bold text-amber-600 uppercase mt-1">Sales Today</p>
              <div className="mt-4 bg-gradient-to-r from-amber-400 to-orange-500 rounded-full px-6 py-2 inline-block">
                <p className="text-lg font-black text-white">👑 CHAMPION 👑</p>
              </div>
            </div>
            <p className="mt-4 text-white font-bold text-lg drop-shadow">Total Sales Today: {data.totalSales} 🎯</p>
          </div>
        )}

        {/* Timer */}
        <div className="mt-6 w-56 h-1.5 bg-white/20 rounded-full overflow-hidden">
          <div className="h-full bg-white rounded-full" style={{ animation: 'shrink-width 20s linear forwards' }} />
        </div>
      </div>
    </div>
  )
}

// ── Transparent Mascot — removes white bg via canvas chroma-key ──────────────
function TransparentMascot({ src, className }: { src: string; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return

    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      canvas.width = img.width
      canvas.height = img.height
      ctx.drawImage(img, 0, 0)

      // Remove white background
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
      const data = imageData.data
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i]
        const g = data[i + 1]
        const b = data[i + 2]
        // If pixel is white/near-white, make transparent
        if (r > 220 && g > 220 && b > 220) {
          data[i + 3] = 0 // fully transparent
        } else if (r > 200 && g > 200 && b > 200) {
          // Smooth edge — gradually reduce opacity for near-white
          const whiteness = (r + g + b) / 3
          data[i + 3] = Math.max(0, 255 - (whiteness - 200) * 4.6)
        }
      }
      ctx.putImageData(imageData, 0, 0)
    }
    img.src = src
  }, [src])

  return <canvas ref={canvasRef} className={className} style={{ objectFit: 'contain' }} />
}
