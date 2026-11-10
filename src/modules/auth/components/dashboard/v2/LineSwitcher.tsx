import { useState } from 'react'
import { Smartphone } from 'lucide-react'
import type { SimCard } from '../dashboardTypes'
import { formatMsisdnForDisplay } from '../../../../../utils/phoneFormat'

interface LineSwitcherProps {
  sims: SimCard[]
  currentIndex: number
  onSelect: (index: number) => void
}

export default function LineSwitcher({ sims, currentIndex, onSelect }: LineSwitcherProps) {
  const [open, setOpen] = useState(false)
  const current = sims[currentIndex]

  return (
    <div className="relative">
      <div className="flex items-center justify-between rounded-xl bg-[#2e2d33] px-4 py-3">
        <div className="font-manrope flex items-center gap-2 text-white">
          <Smartphone className="size-4 text-white/80" aria-hidden />
          <span>{current ? formatMsisdnForDisplay(current.phoneNumber) : '—'}</span>
          {current?.name && <span className="text-sm text-neutral-400">· {current.name}</span>}
        </div>
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          disabled={sims.length < 2}
          className="font-manrope rounded-lg bg-white px-4 py-2 text-xs font-bold text-neutral-900 hover:bg-neutral-200 disabled:opacity-60"
        >
          Manage lines
        </button>
      </div>
      {open && (
        <ul
          role="listbox"
          aria-label="Your lines"
          className="absolute right-0 z-10 mt-2 w-full max-w-xs overflow-hidden rounded-xl border border-white/10 bg-[#2e2d33] shadow-lg"
        >
          {sims.map((s, i) => (
            <li key={s.id} role="option" aria-selected={i === currentIndex}>
              <button
                type="button"
                onClick={() => { onSelect(i); setOpen(false) }}
                className={`font-manrope flex w-full items-center justify-between px-4 py-2.5 text-left text-sm hover:bg-white/10 ${
                  i === currentIndex ? 'text-[#ABFF63]' : 'text-white'
                }`}
              >
                <span>{formatMsisdnForDisplay(s.phoneNumber)}</span>
                {s.name && <span className="text-xs text-neutral-400">{s.name}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
