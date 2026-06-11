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

function loadCashfreeScript() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Cashfree checkout can only run in the browser.'))
  }

  if (window.Cashfree) return Promise.resolve()
  if (cashfreeScriptPromise) return cashfreeScriptPromise

  cashfreeScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js'
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Unable to load Cashfree checkout SDK.'))
    document.head.appendChild(script)
  })

  return cashfreeScriptPromise
}

export async function openCashfreeCheckout({
  paymentSessionId,
  redirectTarget = '_self',
}: CashfreeCheckoutOptions) {
  if (!paymentSessionId) throw new Error('paymentSessionId is required')
  await loadCashfreeScript()

  const mode = process.env.NEXT_PUBLIC_CASHFREE_ENV === 'production' ? 'production' : 'sandbox'
  const cashfree = window.Cashfree?.({ mode })
  if (!cashfree) throw new Error('Cashfree checkout SDK is not available.')

  return cashfree.checkout({ paymentSessionId, redirectTarget })
}
