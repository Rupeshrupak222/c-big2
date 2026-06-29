'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'

type Phase = 'intro' | 'move' | 'fading' | 'landed'

const MOVE_MS = 900
const FADE_MS = 400

export function SplashScreen() {
  const [phase, setPhase] = useState<Phase>('intro')
  const [shift, setShift]   = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)
  const pathname = usePathname()

  // Only show on /login route
  const isLogin = pathname === '/login'

  useEffect(() => {
    if (!isLogin) return
    // Reset and replay animation every time we land on /login
    setPhase('intro')
    setShift(window.innerWidth * -0.30)

    const t1 = setTimeout(() => setPhase('move'),   700)
    const t2 = setTimeout(() => setPhase('fading'), 700 + MOVE_MS)
    const t3 = setTimeout(() => setPhase('landed'), 700 + MOVE_MS + FADE_MS)
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3) }
  }, [isLogin])

  const moving  = phase === 'move'
  const fading  = phase === 'fading'
  const landed  = phase === 'landed'
  const hasMoved = moving || fading || landed

  // Don't render on any page except /login
  if (!isLogin) return null

  // Transform: center → shift left. Only translateX changes (GPU layer)
  const tx = hasMoved ? shift : 0

  return (
    <>
      {/* Solid orange overlay — blocks login page entirely during move */}
      {!landed && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 9990,
          background: 'linear-gradient(135deg, #f97316 0%, #ea580c 50%, #c2410c 100%)',
          opacity: fading ? 0 : 1,
          transition: fading ? `opacity ${FADE_MS}ms ease` : 'none',
          pointerEvents: landed ? 'none' : 'all',
        }}>
          <div style={{ position:'absolute', top:'-8%', right:'-4%', width:'42vw', height:'42vw', borderRadius:'50%', background:'rgba(255,255,255,0.07)' }} />
          <div style={{ position:'absolute', bottom:'-12%', left:'-8%', width:'52vw', height:'52vw', borderRadius:'50%', background:'rgba(255,255,255,0.05)' }} />
        </div>
      )}

      {/* Container — centered, only translateX changes for GPU-smooth movement */}
      <div
        ref={containerRef}
        style={{
          position: 'fixed',
          zIndex: landed ? 10 : 9999,  // drop z-index after landing so login card is on top
          pointerEvents: 'none',
          left: '50%',
          top: '50%',
          transform: `translate(calc(-50% + ${tx}px), -50%)`,
          transition: moving
            ? `transform ${MOVE_MS}ms cubic-bezier(0.25, 0.46, 0.45, 0.94)`
            : 'none',
          willChange: 'transform',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          width: 'max-content',
          textAlign: 'center',
        }}
      >
        {/* Welcome to */}
        <p style={{
          color: 'rgba(255,255,255,0.92)',
          fontSize: '1.15rem',
          fontWeight: 500,
          letterSpacing: '0.05em',
          fontFamily: 'Inter, sans-serif',
          margin: '0 0 1rem 0',
          whiteSpace: 'nowrap',
          animation: 'sp-rise 0.5s ease-out both',
        }}>
          Welcome to
        </p>

        {/* Logo — real newlogo.png, fixed size */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/newlogo.png"
          alt="Adyapan"
          style={{
            width: 200, height: 200,
            objectFit: 'contain',
            display: 'block',
            margin: '0 0 1.2rem 0',
            animation: 'sp-pop 0.8s cubic-bezier(0.34,1.4,0.64,1) 0.05s both',
          }}
        />

        {/* ADYAPAN */}
        <h1 style={{
          fontSize: '2.6rem',
          fontWeight: 900,
          letterSpacing: '0.22em',
          color: '#fff',
          textShadow: '0 2px 20px rgba(0,0,0,0.15)',
          fontFamily: 'Inter, sans-serif',
          margin: '0 0 0.4rem 0',
          lineHeight: 1,
          whiteSpace: 'nowrap',
          animation: 'sp-rise 0.6s ease-out 0.18s both',
        }}>
          ADYAPAN
        </h1>

        <div style={{
          width: 56, height: 2,
          background: 'linear-gradient(to right, transparent, rgba(255,255,255,0.65), transparent)',
          margin: '0 0 0.55rem 0',
        }} />

        {/* Tagline */}
        <p style={{
          fontSize: '0.87rem',
          color: 'rgba(255,255,255,0.82)',
          fontFamily: 'Inter, sans-serif',
          margin: 0,
          lineHeight: 1.65,
          whiteSpace: 'nowrap',
          animation: 'sp-rise 0.6s ease-out 0.32s both',
        }}>
          Hub for Smarter Connections,<br />
          Stronger Relationships, Better Results.
        </p>
      </div>

      <style>{`
        @keyframes sp-rise {
          from { opacity: 0; transform: translateY(18px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes sp-pop {
          from { opacity: 0; transform: scale(0.3); }
          to   { opacity: 1; transform: scale(1); }
        }
      `}</style>
    </>
  )
}
