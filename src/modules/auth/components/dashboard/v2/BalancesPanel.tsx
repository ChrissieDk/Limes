import { useState } from 'react'
import { EllipsisVertical } from 'lucide-react'
import BalanceDetailsModal from './BalanceDetailsModal'
import type { Balance } from '../../../../../types'
import type { SimCard } from '../dashboardTypes'

interface BalancesPanelProps {
  sim: SimCard
  onBuy: () => void
  /** The line is still being set up: its balances are on their way, so no value (a misleading zero) is shown. */
  settingUp?: boolean
}

interface Tile {
  label: string
  value: string
  icon: string
  accent: string
  filled?: boolean
  balance?: Balance
}

const findBalance = (sim: SimCard, grouping: string, code: string) =>
  sim.balances?.find((b) => b.definitionCode === code || b.grouping === grouping)

const balanceValue = (balance?: Balance) => balance?.formattedParts?.value || null

export default function BalancesPanel({ sim, onBuy, settingUp = false }: BalancesPanelProps) {
  const [openLabel, setOpenLabel] = useState<string | null>(null)
  const airtime = findBalance(sim, 'gpa', 'GPA_CREDIT')
  const data = findBalance(sim, 'data', 'DATA')
  const sms = findBalance(sim, 'sms', 'SMS')
  const voice = findBalance(sim, 'voice', 'VOICE')
  const whatsapp = findBalance(sim, 'whatsapp', 'WHATSAPP')
  const tiles: Tile[] = [
    { label: 'Airtime', icon: 'plan_lime.svg', value: balanceValue(airtime) ?? sim.plan.airtime, accent: '#BEFF6B', filled: true, balance: airtime },
    { label: 'Mobile data', icon: 'plan_data.svg', value: balanceValue(data) ?? sim.plan.mobileData, accent: '#FDDA36', balance: data },
    { label: 'SMS', icon: 'plan_sms.svg', value: balanceValue(sms) ?? sim.plan.messaging, accent: '#629BFC', balance: sms },
    { label: 'Voice minutes', icon: 'plan_phone.svg', value: balanceValue(voice) ?? sim.plan.phone, accent: '#F5A3D8', balance: voice },
    { label: 'WhatsApp', icon: 'whatsapp_icon_small.svg', value: balanceValue(whatsapp) ?? '0GB', accent: '#B79CFF', balance: whatsapp },
  ]
  const openTile = tiles.find((t) => t.label === openLabel)

  return (
    <section aria-labelledby="balances-heading" className="rounded-xl bg-[#2e2d33] p-4 md:p-5">
      <h2 id="balances-heading" className="font-manrope text-lg font-bold text-white">Balances</h2>
      {settingUp && (
        <p className="font-manrope mt-1 text-sm text-neutral-400">Your plan's balances will show here once it's on your SIM.</p>
      )}

      <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        {tiles.map((t) => (
          <li
            key={t.label}
            className="min-w-0 rounded-lg border px-3 py-2 last:col-span-2 md:last:col-span-1"
            style={
              t.filled
                ? { backgroundColor: t.accent, borderColor: t.accent, color: '#17171a' }
                : { borderColor: t.accent, color: '#fff' }
            }
          >
            <div className="flex items-start justify-between">
              <span className="font-manrope text-sm">{t.label}</span>
              <button
                type="button"
                aria-label={`${t.label} details`}
                aria-haspopup="dialog"
                onClick={() => setOpenLabel(t.label)}
                className="-mr-2 -mt-1.5 rounded p-1.5 opacity-80 transition-opacity hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-current"
              >
                <EllipsisVertical className="size-4 shrink-0" aria-hidden />
              </button>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
              <img src={`${import.meta.env.BASE_URL}images/${t.icon}`} alt="" className="size-6 shrink-0 sm:size-7" />
              {settingUp ? (
                // A faint tint of the tile's own accent, so the placeholder sits in the tile rather than on it.
                <span
                  className="h-6 w-16 animate-pulse rounded [animation-duration:2.5s] motion-reduce:animate-none sm:h-7"
                  style={{ backgroundColor: t.filled ? 'rgba(0, 0, 0, 0.08)' : `${t.accent}1F` }}
                >
                  <span className="sr-only">On its way</span>
                </span>
              ) : (
                <span className="font-manrope min-w-0 break-words text-xl font-bold leading-tight sm:text-2xl">{t.value}</span>
              )}
            </div>
          </li>
        ))}
      </ul>

      {openTile && (
        <BalanceDetailsModal
          open
          onClose={() => setOpenLabel(null)}
          label={openTile.label}
          icon={openTile.icon}
          accent={openTile.accent}
          value={openTile.value}
          balance={openTile.balance}
        />
      )}

      <button
        type="button"
        onClick={onBuy}
        className="font-manrope mt-4 w-full rounded-lg bg-white px-5 py-2.5 text-xs font-bold text-neutral-900 hover:bg-neutral-200 sm:w-auto sm:py-2"
      >
        Buy
      </button>
    </section>
  )
}
