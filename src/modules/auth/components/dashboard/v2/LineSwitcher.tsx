import { useMemo, useState } from 'react'
import { Search, Smartphone } from 'lucide-react'
import type { SimCard } from '../dashboardTypes'
import { formatMsisdnForDisplay } from '../../../../../utils/phoneFormat'

interface LineSwitcherProps {
  sims: SimCard[]
  currentIndex: number
  onSelect: (index: number) => void
}

const digitsOnly = (value: string) => value.replace(/\D/g, '')

export default function LineSwitcher({ sims, currentIndex, onSelect }: LineSwitcherProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const current = sims[currentIndex]

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    const queryDigits = /^[\d\s+()-]+$/.test(term) ? digitsOnly(term) : ''
    const indexed = sims.map((sim, index) => ({ sim, index }))
    if (!term) return indexed
    return indexed.filter(
      ({ sim }) =>
        (sim.name ?? '').toLowerCase().includes(term) ||
        (queryDigits.length > 0 &&
          (digitsOnly(sim.phoneNumber).includes(queryDigits) ||
            digitsOnly(formatMsisdnForDisplay(sim.phoneNumber)).includes(queryDigits))),
    )
  }, [sims, query])

  const close = () => {
    setOpen(false)
    setQuery('')
  }

  return (
    <div
      className="relative"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) close()
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl bg-[#2e2d33] px-4 py-3">
        <div className="font-manrope flex min-w-0 items-center gap-2 text-white">
          <Smartphone className="size-4 shrink-0 text-white/80" aria-hidden />
          <span className="shrink-0">{current ? formatMsisdnForDisplay(current.phoneNumber) : '—'}</span>
          {current?.name && <span className="truncate text-sm text-neutral-400">· {current.name}</span>}
        </div>
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => (open ? close() : setOpen(true))}
          disabled={sims.length < 2}
          className="font-manrope shrink-0 rounded-lg bg-white px-4 py-2.5 text-xs font-bold text-neutral-900 hover:bg-neutral-200 disabled:opacity-60 sm:py-2"
        >
          Manage lines
        </button>
      </div>
      {open && (
        <div className="absolute right-0 z-10 mt-2 w-full max-w-xs overflow-hidden rounded-xl border border-white/10 bg-[#2e2d33] shadow-lg">
          <div className="border-b border-white/10 p-2">
            <label className="relative block">
              <span className="sr-only">Search lines</span>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/60"
                aria-hidden
              />
              <input
                type="search"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search number or SIM"
                className="font-manrope h-9 w-full rounded-full border border-white/30 bg-transparent pl-9 pr-3 text-sm text-white placeholder:text-neutral-400 focus:border-[#ABFF63] focus:outline-none"
              />
            </label>
          </div>
          <ul
            role="listbox"
            aria-label="Your lines"
            className="max-h-72 overflow-y-auto overscroll-contain"
          >
            {filtered.map(({ sim, index }) => (
              <li key={sim.id} role="option" aria-selected={index === currentIndex}>
                <button
                  type="button"
                  onClick={() => {
                    onSelect(index)
                    close()
                  }}
                  className={`font-manrope flex w-full items-center justify-between px-4 py-2.5 text-left text-sm hover:bg-white/10 ${
                    index === currentIndex ? 'text-[#ABFF63]' : 'text-white'
                  }`}
                >
                  <span>{formatMsisdnForDisplay(sim.phoneNumber)}</span>
                  {sim.name && <span className="text-xs text-neutral-400">{sim.name}</span>}
                </button>
              </li>
            ))}
          </ul>
          {filtered.length === 0 && (
            <p role="status" className="font-manrope px-4 py-3 text-sm text-neutral-400">
              No lines match
            </p>
          )}
        </div>
      )}
    </div>
  )
}
