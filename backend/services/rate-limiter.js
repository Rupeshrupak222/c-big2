/**
 * Rate Limiter Service
 * 
 * Uses Redis when REDIS_URL is configured (production, multi-process),
 * falls back to in-memory Map for development/single-process.
 * 
 * Drop-in replacement for the previous in-memory rate limiter in server.js.
 */

const RATE_LIMIT_WINDOW_MS = 60 * 1000 // 1 minute
const RATE_LIMIT_MAX_PUBLIC = 120
const RATE_LIMIT_MAX_API = 1000
const FORM_RATE_LIMIT_MAX = 30
const FORM_RATE_LIMIT_WINDOW_MS = 60 * 1000

// ── Redis client (lazy initialization) ───────────────────────────────────────

let _redis = null
let _redisAvailable = false

async function getRedis() {
  if (_redis) return _redisAvailable ? _redis : null

  const redisUrl = process.env.REDIS_URL
  if (!redisUrl) return null

  try {
    const { createClient } = require('redis')
    _redis = createClient({ url: redisUrl })
    _redis.on('error', (err) => {
      if (_redisAvailable) {
        console.warn('[rate-limiter] Redis connection lost, falling back to in-memory:', err.message)
        _redisAvailable = false
      }
    })
    _redis.on('connect', () => {
      _redisAvailable = true
      console.log('[rate-limiter] Redis connected — using persistent rate limiting')
    })
    await _redis.connect()
    _redisAvailable = true
    return _redis
  } catch (err) {
    console.warn('[rate-limiter] Redis not available, using in-memory fallback:', err.message)
    _redis = null
    _redisAvailable = false
    return null
  }
}

// Initialize Redis connection on module load (non-blocking)
getRedis().catch(() => {})

// ── In-memory fallback stores ────────────────────────────────────────────────

const _rateLimitStore = new Map()
const _formRateLimitStore = new Map()

// Cleanup stale in-memory entries every 5 minutes
setInterval(() => {
  const now = Date.now()
  for (const [key, entry] of _rateLimitStore) {
    if (now > entry.resetAt) _rateLimitStore.delete(key)
  }
  for (const [key, entry] of _formRateLimitStore) {
    if (now > entry.resetAt) _formRateLimitStore.delete(key)
  }
}, 5 * 60 * 1000).unref()

// ── Core rate limit check ────────────────────────────────────────────────────

/**
 * Check if a request should be rate limited.
 * @param {string} ip - Client IP address
 * @param {number} maxRequests - Max requests per window
 * @param {string} prefix - Redis key prefix (e.g., 'api', 'form', 'login')
 * @param {number} windowMs - Time window in milliseconds
 * @returns {Promise<boolean>} true if rate limited (should block)
 */
async function isRateLimited(ip, maxRequests, prefix = 'api', windowMs = RATE_LIMIT_WINDOW_MS) {
  // Try Redis first
  if (_redisAvailable && _redis) {
    try {
      const key = `rl:${prefix}:${ip}`
      const windowSec = Math.ceil(windowMs / 1000)

      const count = await _redis.incr(key)
      if (count === 1) {
        // First request in this window — set expiry
        await _redis.expire(key, windowSec)
      }
      return count > maxRequests
    } catch (err) {
      // Redis failed — fall through to in-memory
      console.warn('[rate-limiter] Redis rate check failed, using memory:', err.message)
    }
  }

  // In-memory fallback
  const store = prefix === 'form' ? _formRateLimitStore : _rateLimitStore
  const key = `${prefix}:${ip}`
  const now = Date.now()
  const entry = store.get(key)

  if (!entry || now > entry.resetAt) {
    store.set(key, { count: 1, resetAt: now + windowMs })
    return false
  }
  entry.count += 1
  return entry.count > maxRequests
}

// ── Public API (drop-in compatible with existing server.js usage) ─────────────

function getClientIp(req) {
  return String(
    req.headers['x-forwarded-for']?.split(',')[0] ||
    req.socket?.remoteAddress ||
    'unknown'
  ).trim()
}

/**
 * Check general rate limit. Returns true if request should be blocked.
 * Compatible with existing checkRateLimit(req, maxRequests) signature.
 */
function checkRateLimit(req, maxRequests) {
  const ip = getClientIp(req)
  const limit = maxRequests || RATE_LIMIT_MAX_PUBLIC
  // Use async internally but return sync-compatible result via pre-check
  // For Redis: we do a fire-and-forget async check but use the in-memory as immediate gate
  if (_redisAvailable && _redis) {
    // Async path — increment Redis counter in background, use memory for immediate decision
    const key = `rl:api:${ip}`
    const now = Date.now()
    const memEntry = _rateLimitStore.get(key)

    if (!memEntry || now > memEntry.resetAt) {
      _rateLimitStore.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS })
      // Fire Redis increment (non-blocking)
      _redis.incr(`rl:api:${ip}`).then(count => {
        if (count === 1) _redis.expire(`rl:api:${ip}`, 60).catch(() => {})
      }).catch(() => {})
      return false
    }
    memEntry.count += 1
    // Fire Redis increment (non-blocking)
    _redis.incr(`rl:api:${ip}`).catch(() => {})
    return memEntry.count > limit
  }

  // Pure in-memory path
  const now = Date.now()
  const entry = _rateLimitStore.get(ip)
  if (!entry || now > entry.resetAt) {
    _rateLimitStore.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS })
    return false
  }
  entry.count += 1
  return entry.count > limit
}

/**
 * Check form submission rate limit. Returns true if should be blocked.
 */
function checkFormRateLimit(req) {
  const ip = getClientIp(req)
  const now = Date.now()

  if (_redisAvailable && _redis) {
    const key = `rl:form:${ip}`
    const memEntry = _formRateLimitStore.get(key)

    if (!memEntry || now > memEntry.resetAt) {
      _formRateLimitStore.set(key, { count: 1, resetAt: now + FORM_RATE_LIMIT_WINDOW_MS })
      _redis.incr(`rl:form:${ip}`).then(count => {
        if (count === 1) _redis.expire(`rl:form:${ip}`, 60).catch(() => {})
      }).catch(() => {})
      return false
    }
    memEntry.count += 1
    _redis.incr(`rl:form:${ip}`).catch(() => {})
    return memEntry.count > FORM_RATE_LIMIT_MAX
  }

  // Pure in-memory path
  const entry = _formRateLimitStore.get(ip)
  if (!entry || now > entry.resetAt) {
    _formRateLimitStore.set(ip, { count: 1, resetAt: now + FORM_RATE_LIMIT_WINDOW_MS })
    return false
  }
  entry.count += 1
  return entry.count > FORM_RATE_LIMIT_MAX
}

/**
 * Gracefully shutdown Redis connection (call on process exit)
 */
async function shutdownRateLimiter() {
  if (_redis && _redisAvailable) {
    try {
      await _redis.quit()
    } catch {}
  }
}

module.exports = {
  checkRateLimit,
  checkFormRateLimit,
  getClientIp,
  isRateLimited,
  shutdownRateLimiter,
  RATE_LIMIT_MAX_API,
  RATE_LIMIT_MAX_PUBLIC,
  FORM_RATE_LIMIT_MAX,
}
