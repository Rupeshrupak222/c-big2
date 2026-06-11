/**
 * Express backend entry point.
 * Run: ts-node src/backend/server.ts  (or via backend package.json)
 */
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { authRouter } from './routes/auth.routes'
import { leadRouter } from './routes/lead.routes'
import { salesRouter } from './routes/sales.routes'
import { paymentRouter } from './routes/payment.routes'
import { studentRouter } from './routes/student.routes'
import { errorMiddleware } from './middleware/error.middleware'
import { prisma } from './db/prisma'

const app = express()
const PORT = process.env.PORT ?? 4000

// ── Middleware ─────────────────────────────────────────────
app.use(helmet())
app.use(cors({ origin: process.env.FRONTEND_URL ?? 'http://localhost:3000', credentials: true }))
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

// ── Routes ─────────────────────────────────────────────────
app.use('/api/auth',     authRouter)
app.use('/api/students', studentRouter)
app.use('/api/leads',    leadRouter)
app.use('/api/sales',    salesRouter)
app.use('/api/payments', paymentRouter)

// ── Health check ───────────────────────────────────────────
app.get('/health', (_req, res) => res.json({ status: 'ok', timestamp: new Date() }))
app.get('/api/health/db', async (_req, res, next) => {
  try {
    await prisma.$queryRaw`SELECT 1`
    res.json({
      success: true,
      message: 'Supabase PostgreSQL connected successfully',
    })
  } catch (error) {
    next(error)
  }
})

// ── Error handler (must be last) ───────────────────────────
app.use(errorMiddleware)

app.listen(PORT, () => {
  console.log(`✅  Backend running at http://localhost:${PORT}`)
})

export default app
