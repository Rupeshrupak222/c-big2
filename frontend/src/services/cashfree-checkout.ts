type CashfreeMode = 'sandbox' | 'production'

type CashfreeCheckoutOptions = {
  paymentSessionId: string
  redirectTarget?: '_self' | '_blank' | '_modal'
}

declare global {
  interface Window {
    Cashfree?: (config: { mode: CashfreeMode }) => {
      checkout: (options: { paymentSessionId: string; redirectTarget?: string }) => Promise<unknown>
    }
  }
}

let cashfreeScriptPromise: Promise<void> | null = null

function loadCashfreeScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Cashfree checkout can only run in the browser.'))
  }

  if (window.Cashfree) return Promise.resolve()
  if (cashfreeScriptPromise) return cashfreeScriptPromise

  cashfreeScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js'
    script.async = true
    script.onload = () => {
      if (process.env.NODE_ENV === 'development') {
        console.log('[Cashfree] SDK loaded successfully')
      }
      resolve()
    }
    script.onerror = () => {
      cashfreeScriptPromise = null // allow retry
      reject(new Error('Unable to load Cashfree checkout SDK. Check your internet connection.'))
    }
    document.head.appendChild(script)
  })

  return cashfreeScriptPromise
}

export async function openCashfreeCheckout({
  paymentSessionId,
  redirectTarget = '_self',
}: CashfreeCheckoutOptions): Promise<unknown> {
  if (!paymentSessionId) {
    throw new Error('paymentSessionId is missing. Cannot open checkout.')
  }

  const mode: CashfreeMode =
    process.env.NEXT_PUBLIC_CASHFREE_ENV === 'production' ? 'production' : 'sandbox'

  if (process.env.NODE_ENV === 'development') {
    console.log('[Cashfree] Opening checkout', { mode, paymentSessionId, redirectTarget })
  }

  await loadCashfreeScript()

  if (!window.Cashfree) {
    throw new Error('Cashfree SDK loaded but window.Cashfree is not available.')
  }

  const cashfree = window.Cashfree({ mode })

  if (!cashfree?.checkout) {
    throw new Error('Cashfree checkout method is not available.')
  }

  return cashfree.checkout({ paymentSessionId, redirectTarget })
}
