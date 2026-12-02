export class ApiError extends Error {
  status?: number
  field?: string
  fieldErrors?: Record<string, string>
  code?: string
  response?: { data?: any }

  constructor(
    message: string,
    options: {
      status?: number
      field?: string
      fieldErrors?: Record<string, string>
      code?: string
      data?: any
    } = {}
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = options.status
    this.field = options.field
    this.fieldErrors = options.fieldErrors
    this.code = options.code
    if (options.data !== undefined) {
      this.response = { data: options.data }
    }
  }
}

/**
 * Translates any raw backend, Prisma, PostgreSQL, or network error into a clear user-friendly message.
 */
export function sanitizeErrorMessage(
  raw: unknown,
  fallback = 'Something went wrong. Please check your entries and try again.'
): string {
  const msg = String(
    raw instanceof Error ? raw.message : typeof raw === 'string' ? raw : (raw as any)?.message || ''
  ).trim()

  if (!msg) return fallback

  // Unique constraint / duplicate checks
  if (/Unique constraint failed on the fields:/i.test(msg)) {
    const targetMatch = msg.match(/Unique constraint failed on the fields:\s*\(([^)]+)\)/i)
    const target = (targetMatch?.[1] || '').replace(/[`'"]/g, '').toLowerCase()
    if (target.includes('email')) {
      return 'An account with this email address already exists. Please use a different email.'
    }
    if (target.includes('mobile') || target.includes('phone')) {
      return 'An account with this mobile number already exists. Please use a different mobile number.'
    }
    if (target.includes('employeeid') || target.includes('employeecode')) {
      return 'An employee with this Employee ID already exists. Please use a unique Employee ID.'
    }
    if (target.includes('interncode')) {
      return 'This intern slot code already exists.'
    }
    return 'A record with these details already exists. Please check for duplicates and try again.'
  }

  // Raw Prisma / DB / stack trace scrubbing
  if (
    /Invalid `[^`]+` invocation|PrismaClient|ConnectorError|PostgresError|Unknown field `|Unknown argument `|column .* does not exist/i.test(
      msg
    )
  ) {
    return 'Unable to process your request due to a server or data validation issue. Please review your details and try again.'
  }

  if (/Record to update not found|depends on one or more records/i.test(msg)) {
    return 'The requested record could not be found.'
  }

  if (/Foreign key constraint/i.test(msg)) {
    return 'This action cannot be completed because a referenced record does not exist or is still linked.'
  }

  if (/value too long/i.test(msg)) {
    return 'One of the entered fields exceeds the maximum allowed length.'
  }

  if (/Can't reach database server|ECONNREFUSED|ETIMEDOUT/i.test(msg)) {
    return 'Service is temporarily unable to reach the database. Please try again in a moment.'
  }

  if (/Failed to fetch|NetworkError|Load failed|fetch failed/i.test(msg)) {
    return 'Unable to connect to the server. Please check your internet connection and try again.'
  }

  if (/^Request failed( with HTTP)?\s*(5\d\d)$/i.test(msg) || /^Internal server error$/i.test(msg)) {
    return 'Something went wrong on the server. Please try again shortly.'
  }

  // Scrub accidental file paths or stack traces if any slipped through
  if (/(?:\/var\/www\/|[A-Z]:\\[^:\n]+|at\s+\w+\s+\()/i.test(msg)) {
    return fallback
  }

  return msg
}

/**
 * Extracts structured fieldErrors from an ApiError, payload, or infers the field from duplicate/validation messages.
 */
export function extractFieldErrors(err: unknown): Record<string, string> {
  if (!err || typeof err !== 'object') return {}
  const anyErr = err as any
  const out: Record<string, string> = {}

  if (anyErr.fieldErrors && typeof anyErr.fieldErrors === 'object') {
    for (const [k, v] of Object.entries(anyErr.fieldErrors)) {
      if (v) out[k] = sanitizeErrorMessage(String(v))
    }
  }

  if (anyErr.field && typeof anyErr.field === 'string' && !out[anyErr.field]) {
    out[anyErr.field] = sanitizeErrorMessage(anyErr.message || 'Invalid value')
  }

  if (Object.keys(out).length > 0) return out

  // Fallback inference from message content
  const rawMsg = String(anyErr.message || '')
  const cleanMsg = sanitizeErrorMessage(rawMsg)
  const lower = `${rawMsg} ${cleanMsg}`.toLowerCase()

  if (lower.includes('email')) {
    out.email = cleanMsg
  } else if (lower.includes('mobile') || lower.includes('phone')) {
    out.mobile = cleanMsg
  } else if (lower.includes('employee id') || lower.includes('employeeid')) {
    out.employeeId = cleanMsg
  } else if (lower.includes('password')) {
    out.password = cleanMsg
  } else if (lower.includes('team name') || lower.includes('teamname')) {
    out.teamName = cleanMsg
  } else if (lower.includes('base salary') || lower.includes('basesalary')) {
    out.baseSalary = cleanMsg
  } else if (lower.includes('department')) {
    out.department = cleanMsg
  } else if (lower.includes('name is required')) {
    out.name = cleanMsg
  }

  return out
}

export function toApiError(
  payload: any,
  status?: number,
  fallbackMessage = 'Request could not be completed. Please try again.'
): ApiError {
  const friendlyMessage = sanitizeErrorMessage(payload?.message, fallbackMessage)
  const field = typeof payload?.field === 'string' ? payload.field : undefined
  const rawFieldErrors =
    payload?.fieldErrors && typeof payload.fieldErrors === 'object' ? payload.fieldErrors : undefined

  const fieldErrors = rawFieldErrors
    ? Object.fromEntries(
        Object.entries(rawFieldErrors).map(([k, v]) => [k, sanitizeErrorMessage(String(v), friendlyMessage)])
      )
    : field
      ? { [field]: friendlyMessage }
      : undefined

  return new ApiError(friendlyMessage, {
    status,
    field,
    fieldErrors,
    code: payload?.code,
    data: payload,
  })
}
