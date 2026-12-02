export function validateRequired(value: unknown, label: string): string {
  const str = String(value ?? '').trim()
  if (!str) return `${label} is required.`
  return ''
}

export function validateEmail(value: unknown, { required = true } = {}): string {
  const str = String(value ?? '').trim()
  if (!str) return required ? 'Email address is required.' : ''
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str)) {
    return 'Please enter a valid email address (e.g. name@company.com).'
  }
  return ''
}

export function normalizeMobile10(value: unknown): string {
  let digits = String(value ?? '').replace(/\D/g, '')
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1)
  } else if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2)
  }
  return digits
}

export function validateMobile(value: unknown, { required = true, label = 'Mobile number' } = {}): string {
  const raw = String(value ?? '').trim()
  if (!raw) return required ? `${label} is mandatory.` : ''
  const digits = normalizeMobile10(raw)
  if (digits.length !== 10 || !/^\d{10}$/.test(digits)) {
    const count = raw.replace(/\D/g, '').length
    return `Please enter a valid 10-digit ${label.toLowerCase()} (${count}/10 digits).`
  }
  return ''
}

export function validatePassword(
  value: unknown,
  { required = true, minLength = 8, requireComplexity = false }: { required?: boolean; minLength?: number; requireComplexity?: boolean } = {}
): string {
  const str = String(value ?? '')
  if (!str) return required ? 'Password is required.' : ''
  if (str.length < minLength) {
    return `Password must be at least ${minLength} characters long.`
  }
  if (requireComplexity) {
    if (
      !/[A-Z]/.test(str) ||
      !/[a-z]/.test(str) ||
      !/[0-9]/.test(str) ||
      !/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(str)
    ) {
      return 'Password must include uppercase, lowercase, a number, and a special character.'
    }
  }
  return ''
}

export function validateNumber(
  value: unknown,
  { label, required = false, min, max }: { label: string; required?: boolean; min?: number; max?: number }
): string {
  const str = String(value ?? '').trim()
  if (!str) return required ? `${label} is required.` : ''
  const num = Number(str)
  if (!Number.isFinite(num)) return `${label} must be a valid number.`
  if (min !== undefined && num < min) return `${label} cannot be less than ${min}.`
  if (max !== undefined && num > max) return `${label} cannot exceed ${max}.`
  return ''
}

export function hasFieldErrors(errors: Record<string, string | undefined>): boolean {
  return Object.values(errors).some(Boolean)
}

export function inputErrorClass(hasError: boolean): string {
  return hasError
    ? 'border-red-400 bg-red-50/30 focus:border-red-500 focus:ring-2 focus:ring-red-100 dark:border-red-500/70 dark:bg-red-950/20 dark:focus:ring-red-950'
    : ''
}

/**
 * Smoothly scrolls to and focuses the first invalid field within a form or modal container.
 */
export function focusFirstInvalidField(
  errors: Record<string, string | undefined>,
  container?: HTMLElement | null
): void {
  if (typeof document === 'undefined') return
  const root: ParentNode = container || document
  const firstKey = Object.keys(errors).find((k) => Boolean(errors[k]))
  if (!firstKey) return

  const selectors = [
    `[data-field="${firstKey}"]`,
    `[name="${firstKey}"]`,
    `#${firstKey}`,
    `[aria-invalid="true"]`,
  ]

  let target: HTMLElement | null = null
  for (const sel of selectors) {
    const el = root.querySelector<HTMLElement>(sel)
    if (el) {
      target = el
      break
    }
  }

  if (!target) return

  // If the matched element is a wrapper, find the actual focusable input/select/textarea inside
  const focusable = ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(target.tagName)
    ? target
    : target.querySelector<HTMLElement>('input, select, textarea, button')

  const scrollTarget = focusable || target
  try {
    scrollTarget.scrollIntoView({ behavior: 'smooth', block: 'center' })
  } catch {
    scrollTarget.scrollIntoView()
  }

  window.setTimeout(() => {
    try {
      scrollTarget.focus({ preventScroll: true })
    } catch {
      scrollTarget.focus()
    }
  }, 60)
}
