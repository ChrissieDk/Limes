import { useEffect, useId, useRef } from 'react'
import type { Balance } from '../../../../../types'
import { formatAmount, formatUsed } from './balanceFormat'

interface BalanceDetailsModalProps {
  open: boolean
  onClose: () => void
  label: string
  icon: string
  accent: string
  /** The value shown on the tile (live balance, or the plan fallback). */
  value: string
  /** Live balance behind the tile; missing when the tile is showing a plan fallback. */
  balance?: Balance
}

const clampPercent = (value: number) => Math.min(100, Math.max(0, value))

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 font-manrope">
      <dt className="text-sm text-neutral-400">{label}</dt>
      <dd className="text-right text-base font-bold text-white">{children}</dd>
    </div>
  )
}

export default function BalanceDetailsModal({ open, onClose, label, icon, accent, value, balance }: BalanceDetailsModalProps) {
  const titleId = useId()
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const opener = document.activeElement
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      if (opener instanceof HTMLElement) opener.focus()
    }
  }, [open, onClose])

  if (!open) return null

  const parts = balance?.formattedParts
  const remainingPercent = parts ? clampPercent(parts.remainingPercent ?? 100 - parts.progressPercent) : 0

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} aria-hidden />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative mx-0 w-full max-w-sm animate-in fade-in zoom-in rounded-3xl bg-[#2e2d33] text-white shadow-2xl duration-200 sm:mx-4"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-5">
          <div className="flex items-center gap-3">
            <img src={`${import.meta.env.BASE_URL}images/${icon}`} alt="" className="size-8 shrink-0" />
            <h2 id={titleId} className="font-grotesque text-[22px] font-semibold leading-[1.1]">
              {label}
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="grid size-10 place-items-center rounded-full text-2xl text-neutral-400 transition-colors hover:bg-white/10 hover:text-neutral-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            ×
          </button>
        </div>

        <div className="px-6 py-5">
          <p className="font-manrope text-4xl font-bold leading-tight" style={{ color: accent }}>
            {parts ? formatAmount(parts.value, parts) : value}
          </p>

          {parts ? (
            <>
              <div
                role="progressbar"
                aria-label={`${label} remaining`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(remainingPercent)}
                className="mt-4 h-2 overflow-hidden rounded-full bg-white/10"
              >
                <div className="h-full rounded-full" style={{ width: `${remainingPercent}%`, backgroundColor: accent }} />
              </div>
              <dl className="mt-5 space-y-3">
                <Row label="Remaining">
                  {formatAmount(parts.value, parts)} of {formatAmount(parts.initialValue, parts)}
                </Row>
                <Row label="Used">
                  {formatUsed(parts)} of {formatAmount(parts.initialValue, parts)}
                </Row>
                <Row label="Left">{Math.round(remainingPercent)}%</Row>
              </dl>
            </>
          ) : (
            <p className="font-manrope mt-4 text-sm text-neutral-400">Detailed balance isn&apos;t available yet.</p>
          )}
        </div>
      </div>
    </div>
  )
}
