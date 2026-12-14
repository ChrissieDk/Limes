import { Check } from 'lucide-react'

/**
 * Where a new line is while something it was paid for still waits: the SIM is being activated at the network,
 * or the API's background job is adding the plan. `overdue` is the plan taking longer than the job should.
 */
export type LineSetupStage = 'activating' | 'adding-plan' | 'overdue'

interface LineSetupCardProps {
  stage: LineSetupStage
  /** A manual delivery is running. */
  retrying: boolean
  onRetry: () => void
}

const STEPS = ['Payment received', 'Activating your SIM', 'Adding your plan'] as const

const MESSAGE: Record<LineSetupStage, string> = {
  activating: 'Your SIM is being activated. This usually takes a few minutes, and this page updates by itself.',
  'adding-plan': "We're adding your plan to your SIM. Your balances will show here as soon as it's done.",
  overdue: 'Your plan is taking longer than usual to reach your SIM. You can try again now.',
}

/** The setup progress of a new line, shown above its balances until everything it was paid for has arrived. */
export default function LineSetupCard({ stage, retrying, onRetry }: LineSetupCardProps) {
  // Payment is always done here; the SIM step is done once it is active.
  const current = stage === 'activating' ? 1 : 2

  return (
    <section aria-labelledby="line-setup-heading" className="font-manrope rounded-xl bg-[#2e2d33] p-4 text-white md:p-5">
      <h2 id="line-setup-heading" className="text-lg font-bold">Setting up your line</h2>

      <ol className="mt-4 flex flex-col gap-3 sm:flex-row sm:gap-6">
        {STEPS.map((label, i) => {
          const done = i < current
          const active = i === current
          return (
            <li key={label} className="flex items-center gap-2" aria-current={active ? 'step' : undefined}>
              <span
                aria-hidden
                className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  done ? 'bg-[#BEFF6B] text-neutral-900' : active ? 'border-2 border-[#BEFF6B]' : 'border border-white/30 text-neutral-400'
                }`}
              >
                {done ? (
                  <Check className="size-4" />
                ) : active ? (
                  <span className="size-2 animate-pulse rounded-full bg-[#BEFF6B] motion-reduce:animate-none" />
                ) : (
                  i + 1
                )}
              </span>
              <span className={`text-sm ${done || active ? 'text-white' : 'text-neutral-400'}`}>
                {label}
                <span className="sr-only">{done ? ' (done)' : active ? ' (in progress)' : ''}</span>
              </span>
            </li>
          )
        })}
      </ol>

      <p role="status" className="mt-4 text-sm text-neutral-300">
        {retrying ? 'Adding your plan to your SIM… this may take up to 30 seconds.' : MESSAGE[stage]}
      </p>

      {(stage === 'overdue' || retrying) && (
        <button
          type="button"
          onClick={onRetry}
          disabled={retrying}
          className="mt-3 rounded-lg bg-[#BEFF6B] px-4 py-2.5 text-xs font-bold text-neutral-900 hover:bg-[#ABFF63] disabled:opacity-60 sm:py-2"
        >
          Try again
        </button>
      )}
    </section>
  )
}
