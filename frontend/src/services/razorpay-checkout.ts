/**
 * Razorpay Checkout Service
 * 
 * Loads Razorpay SDK and opens checkout with payment details.
 * After successful payment, returns razorpay_order_id, razorpay_payment_id, razorpay_signature
 * which are then sent to backend for verification.
 */

type RazorpayCheckoutOptions = {
  orderId: string
  amount?: number // in INR (not paise). Optional/ignored — the amount is bound to the order server-side.
  currency?: string
  name?: string
  description?: string
  prefill?: {
    name?: string
    email?: string
    contact?: string
  }
  notes?: Record<string, string>
  theme?: {
    color?: string
  }
}

type RazorpayResponse = {
  razorpay_order_id: string
  razorpay_payment_id: string
  razorpay_signature: string
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void
      on: (event: string, handler: (response: unknown) => void) => void
    }
  }
}

let razorpayScriptPromise: Promise<void> | null = null

function loadRazorpayScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Razorpay checkout can only run in the browser.'))
  }

  if (window.Razorpay) return Promise.resolve()
  if (razorpayScriptPromise) return razorpayScriptPromise

  razorpayScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.async = true
    script.onload = () => {
      if (process.env.NODE_ENV === 'development') {
        console.log('[Razorpay] SDK loaded successfully')
      }
      resolve()
    }
    script.onerror = () => {
      razorpayScriptPromise = null
      reject(new Error('Unable to load Razorpay checkout SDK. Check your internet connection.'))
    }
    document.head.appendChild(script)
  })

  return razorpayScriptPromise
}

let cachedKeyId: string | null = null

/**
 * Get Razorpay Key ID from environment or backend API fallback
 */
async function getRazorpayKeyId(): Promise<string> {
  if (process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID) {
    return process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID
  }

  if (cachedKeyId) {
    return cachedKeyId
  }

  try {
    const { apiUrl } = await import('@/lib/api-base')
    const res = await fetch(apiUrl('/razorpay/config'))
    if (res.ok) {
      const data = await res.json()
      if (data?.keyId && typeof data.keyId === 'string') {
        cachedKeyId = data.keyId
        return data.keyId
      }
    }
  } catch (err) {
    console.warn('[Razorpay] Could not fetch Razorpay key from backend:', err)
  }

  return ''
}

/**
 * Open Razorpay Checkout and return payment response
 */
export async function openRazorpayCheckout(options: RazorpayCheckoutOptions): Promise<RazorpayResponse> {
  const keyId = await getRazorpayKeyId()
  if (!keyId) {
    throw new Error('Razorpay Key ID is not configured. Set NEXT_PUBLIC_RAZORPAY_KEY_ID.')
  }

  if (!options.orderId) {
    throw new Error('orderId is required to open Razorpay checkout.')
  }

  await loadRazorpayScript()

  if (!window.Razorpay) {
    throw new Error('Razorpay SDK loaded but window.Razorpay is not available.')
  }

  return new Promise((resolve, reject) => {
    // SECURITY: do NOT send a client-controlled `amount`. With an order-based
    // integration Razorpay charges the amount locked into the order (order_id).
    // Passing amount here let a tampered URL change the charged/displayed value.
    const razorpayOptions = {
      key: keyId,
      currency: options.currency || 'INR',
      name: options.name || 'Adyapan Edutech',
      description: options.description || 'Course Fee Payment',
      order_id: options.orderId,
      prefill: {
        name: options.prefill?.name || '',
        email: options.prefill?.email || '',
        contact: options.prefill?.contact || '',
      },
      notes: options.notes || {},
      theme: {
        color: options.theme?.color || '#f97316', // Orange to match Adyapan branding
      },
      handler: (response: RazorpayResponse) => {
        if (process.env.NODE_ENV === 'development') {
          console.log('[Razorpay] Payment successful:', response)
        }
        resolve(response)
      },
      modal: {
        ondismiss: () => {
          reject(new Error('Payment cancelled by user.'))
        },
        escape: true,
        confirm_close: true,
      },
    }

    if (process.env.NODE_ENV === 'development') {
      console.log('[Razorpay] Opening checkout:', { orderId: options.orderId, amount: options.amount })
    }

    const rzp = new window.Razorpay!(razorpayOptions)
    rzp.on('payment.failed', (response: unknown) => {
      const err = response as { error?: { description?: string; reason?: string } }
      const message = err?.error?.description || err?.error?.reason || 'Payment failed'
      reject(new Error(message))
    })
    rzp.open()
  })
}
