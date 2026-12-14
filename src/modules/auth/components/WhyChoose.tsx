import { useState } from 'react'
import { useNavigate } from 'react-router'
import { configurePathForPlan } from '../../catalog/services/publicPlans'
import { CUSTOM_PLAN_ID, getCustomPlan, saveCustomPlan } from '../flow/customPlanStore'
import {
  formatUnits,
  inferDataUnit,
  parseServiceInput,
  preferredDataUnit,
  randsForServiceUnits,
  unitsForRands,
  type DataUnit,
} from '../utils/planBuilderInput'
import { isServiceAvailable } from '../../payment/utils/dynamicPricing'
import type { ServiceType } from '../../payment/config/ratingTable'
import type { PackageType } from '../../payment/config/ratingTable'

const base = import.meta.env.BASE_URL

type Props = {
  sectionId?: string
  title?: string
}

export default function WhyChoose({ sectionId = 'why', title = 'Build out your plan' }: Props) {
  const navigate = useNavigate()
  const packageType: PackageType = 'prepaid'

  const serviceEnabled: Readonly<Record<ServiceType, boolean>> = {
    DATA: true,
    AIRTIME: true,
    SMS: true,
    WHATSAPP: true,
    VOICE: true,
    MMS: false,
  }

  type AllocationKey = 'data' | 'airtime' | 'sms' | 'voice' | 'whatsapp'
  type Allocation = Record<AllocationKey, number>

  const [allocation, setAllocation] = useState<Allocation>(
    () =>
      getCustomPlan() ?? {
        data: 100,
        airtime: 30,
        sms: 10,
        voice: 10,
        whatsapp: 10,
      },
  )

  const clampRands = (value: number) => Math.max(0, Math.min(1000, Math.round(value)))

  const setRands = (key: AllocationKey, value: number) => {
    setAllocation((prev) => ({ ...prev, [key]: clampRands(value) }))
  }

  const adjustRands = (key: AllocationKey, delta: number) => {
    setRands(key, allocation[key] + delta)
  }

  // Typed edits ("2", "500", "1.5gb") are kept as a draft while typing and applied on blur/Enter.
  const [drafts, setDrafts] = useState<Partial<Record<AllocationKey, string>>>({})
  const [dataUnits, setDataUnits] = useState<Record<'data' | 'whatsapp', DataUnit>>(() => ({
    data: preferredDataUnit(unitsForRands('DATA', allocation.data)),
    whatsapp: preferredDataUnit(unitsForRands('WHATSAPP', allocation.whatsapp)),
  }))

  const isDataKey = (key: AllocationKey): key is 'data' | 'whatsapp' => key === 'data' || key === 'whatsapp'

  const commitDraft = (key: AllocationKey, serviceType: ServiceType) => {
    const draft = drafts[key]
    setDrafts((prev) => ({ ...prev, [key]: undefined }))
    if (draft === undefined) return
    const units = parseServiceInput(serviceType, draft)
    if (units === null) return // Not understood: keep the previous value.
    if (isDataKey(key)) {
      const unit = inferDataUnit(draft)
      if (unit) setDataUnits((prev) => ({ ...prev, [key]: unit }))
    }
    setRands(key, randsForServiceUnits(serviceType, units))
  }

  const fieldValue = (key: AllocationKey, serviceType: ServiceType, rands: number): string => {
    if (serviceType === 'AIRTIME') return `R${rands}`
    return formatUnits(serviceType, unitsForRands(serviceType, rands), isDataKey(key) ? dataUnits[key] : undefined)
  }

  const lineItems = [
    {
      key: 'airtime' as const,
      serviceType: 'AIRTIME' as const,
      label: 'Airtime',
      summaryLabel: 'Airtime',
      iconSrc: `${base}images/lime_icon_small.svg`,
      bgClass: 'bg-[#ABFF63]',
      step: 5,
      wide: true,
      unitLabel: null,
    },
    {
      key: 'data' as const,
      serviceType: 'DATA' as const,
      label: 'Mobile data',
      summaryLabel: 'Mobile Data',
      iconSrc: `${base}images/data_icon.svg`,
      bgClass: 'bg-[#FDDA36]',
      step: 5,
      wide: false,
      unitLabel: null,
    },
    {
      key: 'sms' as const,
      serviceType: 'SMS' as const,
      label: 'SMS',
      summaryLabel: 'SMSs',
      iconSrc: `${base}images/sms_icon_small.svg`,
      bgClass: 'bg-[#629BFC]',
      step: 5,
      wide: false,
      unitLabel: 'SMS',
    },
    {
      key: 'voice' as const,
      serviceType: 'VOICE' as const,
      label: 'Voice min',
      summaryLabel: 'Voice Minutes',
      iconSrc: `${base}images/plan_phone.svg`,
      bgClass: 'bg-pink-300',
      step: 5,
      wide: false,
      unitLabel: 'min',
    },
    {
      key: 'whatsapp' as const,
      serviceType: 'WHATSAPP' as const,
      label: 'WhatsApp',
      summaryLabel: 'WhatsApp',
      iconSrc: `${base}images/whatsapp_icon_small.svg`,
      bgClass: 'bg-[#CDA7FC]',
      step: 5,
      wide: false,
      unitLabel: null,
    },
  ]

  const totalRands = lineItems.reduce((sum, item) => sum + allocation[item.key], 0)

  return (
    <section id={sectionId} className="scroll-mt-24 px-6 py-16 md:py-20">
      <div className="mx-auto max-w-[1280px]">
        <div className="flex items-center justify-center gap-2 font-manrope text-sm text-neutral-400">
          <span className="size-1.5 rounded-full bg-pink-300" />
          Squeeze it your way
        </div>

        <h2 className="font-manrope mt-4 text-center text-[24px] font-semibold leading-[1.2] md:text-[36px] tracking-normal text-white">
          {title}
        </h2>
        <p className="font-manrope mt-3 text-center text-sm text-neutral-400 md:text-base">
          Get only what you need every month. Cancel anytime.
        </p>

        {/* The design's 786px builder, 48px gap and 446px summary, in proportion below 1280px. */}
        <div className="mt-10 grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,786fr)_minmax(0,446fr)] xl:gap-12">
          <div className="grid grid-cols-1 content-start gap-2.5 sm:grid-cols-2">
            {lineItems.map((item) => {
              const enabled = serviceEnabled[item.serviceType] && isServiceAvailable(item.serviceType, packageType)
              const rands = allocation[item.key]
              const isAirtime = item.key === 'airtime'
              // Only data shows its unit (GB/MB) beside the number; SMS and voice show the bare count.
              const unitText = isDataKey(item.key) ? dataUnits[item.key] : null

              return (
                <div
                  key={item.key}
                  className={`@container overflow-hidden rounded-lg px-[14px] py-[18px] ${item.bgClass} ${
                    item.wide ? 'sm:col-span-2' : ''
                  }`}
                >
                  {/* Every stepper is the same width, whatever its label. A row too narrow for both side by side
                      (a small phone, or a half-width column) stacks them, with a full-width stepper on every row. */}
                  <div className="flex flex-col items-stretch gap-3 @[21rem]:flex-row @[21rem]:items-center @[21rem]:justify-between">
                  <div className="min-w-0 flex-1 overflow-hidden">
                    <div className="flex items-center gap-2">
                      <img src={item.iconSrc} alt="" className="size-5 shrink-0 object-contain" />
                      <div className="font-manrope text-[18px] font-bold! leading-[1.1] whitespace-nowrap text-neutral-900">{item.label}</div>
                    </div>
                    <div className="font-manrope mt-0.5 truncate text-[14px] leading-[1.2] font-normal text-neutral-900">You pay R{rands}</div>
                  </div>

                  <div
                    className={`flex h-14 w-full shrink-0 items-center rounded-lg bg-white/70 @[21rem]:w-[min(55%,240px)] ${enabled ? '' : 'opacity-70'} ${
                      item.wide ? 'sm:@[21rem]:w-[min(52%,416px)]' : ''
                    }`}
                  >
                    <button
                      type="button"
                      aria-label={`Decrease ${item.label}`}
                      disabled={!enabled}
                      onClick={() => adjustRands(item.key, -item.step)}
                      className="grid size-11 shrink-0 place-items-center p-[14px] text-neutral-900 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
                        <path d="M3 12h18" />
                      </svg>
                    </button>
                    <div className="flex min-w-0 flex-1 items-baseline justify-center">
                      <label className="sr-only" htmlFor={`plan-${item.key}`}>
                        {isAirtime
                          ? `${item.label} amount in rands`
                          : isDataKey(item.key)
                            ? `${item.label} amount in ${dataUnits[item.key]}`
                            : `${item.label} amount in ${item.unitLabel}`}
                      </label>
                      <input
                        id={`plan-${item.key}`}
                        type="text"
                        inputMode={isAirtime ? 'numeric' : 'decimal'}
                        value={drafts[item.key] ?? fieldValue(item.key, item.serviceType, rands)}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => setDrafts((prev) => ({ ...prev, [item.key]: e.target.value }))}
                        onBlur={() => commitDraft(item.key, item.serviceType)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') e.currentTarget.blur()
                          if (e.key === 'Escape') {
                            setDrafts((prev) => ({ ...prev, [item.key]: undefined }))
                          }
                        }}
                        disabled={!enabled}
                        // Sized to its value so the fixed unit sits right beside the number.
                        style={{ width: `${Math.max(1, (drafts[item.key] ?? fieldValue(item.key, item.serviceType, rands)).length) + 0.5}ch` }}
                        className={`min-w-0 border-0 bg-transparent p-0 font-manrope text-[24px] font-bold! leading-none sm:text-[28px] text-neutral-900 outline-none focus:rounded focus:bg-white/60 disabled:opacity-60 ${
                          unitText ? 'text-right' : 'max-w-full text-center'
                        }`}
                      />
                      {unitText && (
                        <span className="shrink-0 font-manrope text-[24px] font-bold leading-none sm:text-[28px] text-neutral-900" aria-hidden>
                          {unitText}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      aria-label={`Increase ${item.label}`}
                      disabled={!enabled}
                      onClick={() => adjustRands(item.key, item.step)}
                      className="grid size-11 shrink-0 place-items-center p-[14px] text-neutral-900 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
                        <path d="M3 12h18M12 3v18" />
                      </svg>
                    </button>
                  </div>
                  </div>
                </div>
              )
            })}
          </div>

          <aside className="flex flex-col xl:pt-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-manrope text-[20px] leading-[1.2] font-bold! text-white">Your plan total</h3>
                <p className="font-manrope mt-1 text-sm font-normal text-neutral-300">Review your selections and continue.</p>
              </div>
              <div className="text-right">
                <div className="font-manrope text-xs font-normal text-neutral-400">Total</div>
                <div className="font-manrope mt-0.5 text-2xl font-bold! text-[#ABFF63]">R{totalRands}</div>
              </div>
            </div>

            <div className="mt-6 rounded-lg px-5 py-4" style={{ backgroundColor: '#302F35' }}>
              <dl className="flex flex-col gap-2">
                {(['airtime', 'data', 'voice', 'sms', 'whatsapp'] as const).map((key) => {
                  const item = lineItems.find((line) => line.key === key)
                  if (!item) return null
                  return (
                    <div key={item.key} className="flex items-center justify-between gap-3">
                      <dt className="font-manrope text-sm font-normal text-white">{item.summaryLabel}</dt>
                      <dd className="font-manrope text-xl leading-6 font-bold! text-white">R{allocation[item.key]}</dd>
                    </div>
                  )
                })}
              </dl>
            </div>

            <div className="mt-6 flex justify-center">
              <button
                type="button"
                disabled={totalRands === 0}
                onClick={() => {
                  saveCustomPlan(allocation)
                  navigate(configurePathForPlan(CUSTOM_PLAN_ID))
                }}
                className="inline-flex h-10 items-center justify-center rounded-lg bg-[#ABFF63] px-5 font-manrope text-sm font-bold text-neutral-900 transition-colors hover:bg-[#99FF4D] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Buy now
              </button>
            </div>
          </aside>
        </div>
      </div>
    </section>
  )
}
