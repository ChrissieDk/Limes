import { EllipsisVertical, FileText } from 'lucide-react'
import type { SimCard } from '../dashboardTypes'

interface BalancesPanelProps {
  sim: SimCard
  onBuy: () => void
  onOpenStatement: () => void
}

interface Tile {
  label: string
  value: string
  icon: string
  accent: string
  filled?: boolean
}

const balanceValue = (sim: SimCard, grouping: string, code: string) =>
  sim.balances?.find((b) => b.definitionCode === code || b.grouping === grouping)?.formattedParts?.value || null

export default function BalancesPanel({ sim, onBuy, onOpenStatement }: BalancesPanelProps) {
  const tiles: Tile[] = [
    { label: 'Airtime', icon: 'plan_lime.svg', value: balanceValue(sim, 'gpa', 'GPA_CREDIT') ?? sim.plan.airtime, accent: '#BEFF6B', filled: true },
    { label: 'Mobile data', icon: 'plan_data.svg', value: balanceValue(sim, 'data', 'DATA') ?? sim.plan.mobileData, accent: '#FDDA36' },
    { label: 'SMS', icon: 'plan_sms.svg', value: balanceValue(sim, 'sms', 'SMS') ?? sim.plan.messaging, accent: '#629BFC' },
    { label: 'Voice minutes', icon: 'plan_phone.svg', value: balanceValue(sim, 'voice', 'VOICE') ?? sim.plan.phone, accent: '#F5A3D8' },
    { label: 'WhatsApp', icon: 'whatsapp_icon_small.svg', value: balanceValue(sim, 'whatsapp', 'WHATSAPP') ?? '0GB', accent: '#B79CFF' },
  ]

  return (
    <section aria-labelledby="balances-heading" className="rounded-xl bg-[#2e2d33] p-4 md:p-5">
      <div className="flex items-center justify-between">
        <h2 id="balances-heading" className="font-manrope text-lg font-bold text-white">Balances</h2>
        <button
          type="button"
          onClick={onOpenStatement}
          aria-label="View transactions"
          className="inline-flex size-9 items-center justify-center rounded-lg bg-white text-neutral-900 hover:bg-neutral-200"
        >
          <FileText className="size-5" />
        </button>
      </div>

      <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        {tiles.map((t) => (
          <li
            key={t.label}
            className="rounded-lg border px-3 py-2"
            style={
              t.filled
                ? { backgroundColor: t.accent, borderColor: t.accent, color: '#17171a' }
                : { borderColor: t.accent, color: '#fff' }
            }
          >
            <div className="flex items-start justify-between">
              <span className="font-manrope text-sm">{t.label}</span>
              <EllipsisVertical className="-mr-1 size-4 shrink-0 opacity-80" aria-hidden />
            </div>
            <div className="mt-1 flex items-center gap-2">
              <img src={`${import.meta.env.BASE_URL}images/${t.icon}`} alt="" className="size-7 shrink-0" />
              <span className="font-manrope text-2xl font-bold leading-tight">{t.value}</span>
            </div>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={onBuy}
        className="font-manrope mt-4 rounded-lg bg-white px-5 py-2 text-xs font-bold text-neutral-900 hover:bg-neutral-200"
      >
        Buy
      </button>
    </section>
  )
}
