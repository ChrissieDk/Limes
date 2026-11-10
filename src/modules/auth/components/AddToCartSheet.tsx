import { useEffect, useId, useRef } from 'react'
import { Link } from 'react-router'
import { ArrowRight, CircleCheck } from 'lucide-react'

type Props = {
  open: boolean
  planName: string
  onCreateAccount: () => void
  onLogin: () => void
  onCreateLater: () => void
  onCancel: () => void
}

export default function AddToCartSheet({ open, planName, onCreateAccount, onLogin, onCreateLater, onCancel }: Props) {
  const titleId = useId()
  const sheetRef = useRef<HTMLDivElement>(null)
  const primaryRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const previouslyFocused = document.activeElement as HTMLElement | null
    primaryRef.current?.focus()

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancel()
        return
      }
      if (e.key !== 'Tab' || !sheetRef.current) return
      const focusable = sheetRef.current.querySelectorAll<HTMLElement>('button, a[href]')
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      previouslyFocused?.focus?.()
    }
  }, [open, onCancel])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70">
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-6xl rounded-t-xl border-x border-t border-[#ABFF63] bg-[#302F35] px-6 py-6 sm:px-5"
      >
        <div className="flex flex-col gap-6 md:flex-row md:justify-between">
          <div className="min-w-0">
            <h2 id={titleId} className="font-manrope text-2xl font-bold text-white">
              Add to cart?
            </h2>
            <p className="font-manrope mt-4 flex items-center gap-2 text-lg font-semibold text-white">
              <CircleCheck className="size-5 text-[#ABFF63]" aria-hidden />
              {planName}
            </p>
            <p className="font-manrope mt-1 text-base text-white">Monthly subscription</p>
            <p className="font-manrope mt-6 max-w-[52ch] text-base text-white">
              Create an account and add this plan to your cart to track your purchase or create an account later.
            </p>
            <p className="font-manrope mt-4 text-base text-white">
              Already have an account?{' '}
              <button type="button" onClick={onLogin} className="font-semibold underline underline-offset-2">
                Log in
              </button>
            </p>
          </div>

          <div className="flex shrink-0 flex-col gap-3 md:w-[163px] md:items-stretch md:justify-end">
            <Link
              to="/subscriptions"
              className="font-manrope text-base font-semibold text-white underline underline-offset-2 md:self-end"
            >
              Change plan
            </Link>
            <div className="flex flex-col gap-3 md:mt-6">
              <button
                ref={primaryRef}
                type="button"
                onClick={onCreateAccount}
                className="inline-flex h-10 items-center justify-center rounded-lg bg-[#ABFF63] px-4 font-manrope text-sm font-bold text-black transition-colors hover:bg-[#99FF4D] focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                Create an account
              </button>
              <button
                type="button"
                onClick={onCreateLater}
                className="inline-flex h-10 items-center justify-center rounded-lg bg-white px-4 font-manrope text-sm font-bold text-black transition-colors hover:bg-neutral-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ABFF63]"
              >
                Create an account later
              </button>
              <button
                type="button"
                onClick={onCancel}
                className="inline-flex h-8 items-center justify-center gap-1.5 font-manrope text-sm font-semibold text-white hover:text-neutral-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ABFF63]"
              >
                Cancel <ArrowRight className="size-4" aria-hidden />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
