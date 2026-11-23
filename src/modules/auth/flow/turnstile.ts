/**
 * Cloudflare Turnstile (Managed mode), rendered on demand.
 *
 * The widget stays hidden unless Cloudflare needs an interaction, in which case it is
 * shown centred over the page until solved. Callers only ever see a one-shot token.
 */

const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
const TOKEN_TIMEOUT_MS = 60_000

interface TurnstileRenderOptions {
  sitekey: string
  callback: (token: string) => void
  'error-callback': () => void
  'expired-callback': () => void
  'before-interactive-callback': () => void
  'after-interactive-callback': () => void
}

interface TurnstileApi {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => string
  remove: (widgetId: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

export class TurnstileError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'TurnstileError'
  }
}

let scriptPromise: Promise<TurnstileApi> | null = null

function loadScript(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile)
  scriptPromise ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT_SRC
    script.async = true
    script.onload = () =>
      window.turnstile ? resolve(window.turnstile) : reject(new TurnstileError('Turnstile did not initialise'))
    script.onerror = () => {
      scriptPromise = null
      script.remove()
      reject(new TurnstileError('Turnstile failed to load'))
    }
    document.head.appendChild(script)
  })
  return scriptPromise
}

export async function getTurnstileToken(): Promise<string> {
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY
  if (!siteKey) throw new TurnstileError('VITE_TURNSTILE_SITE_KEY is not set')

  const turnstile = await loadScript()

  return new Promise<string>((resolve, reject) => {
    const container = document.createElement('div')
    container.style.display = 'none'
    document.body.appendChild(container)

    const widget: { id?: string } = {}
    const timer = window.setTimeout(() => finish(new TurnstileError('Turnstile timed out')), TOKEN_TIMEOUT_MS)

    function finish(result: string | TurnstileError) {
      window.clearTimeout(timer)
      if (widget.id !== undefined) turnstile.remove(widget.id)
      container.remove()
      if (typeof result === 'string') resolve(result)
      else reject(result)
    }

    widget.id = turnstile.render(container, {
      sitekey: siteKey,
      callback: (token) => finish(token),
      'error-callback': () => finish(new TurnstileError('Turnstile verification failed')),
      'expired-callback': () => finish(new TurnstileError('Turnstile token expired')),
      'before-interactive-callback': () => {
        container.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);z-index:2147483647'
      },
      'after-interactive-callback': () => {
        container.style.display = 'none'
      },
    })
  })
}
