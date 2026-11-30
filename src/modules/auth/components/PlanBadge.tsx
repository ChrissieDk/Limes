import clsx from 'classnames'

type Props = {
  label: string
  tone: 'lime' | 'pink'
  className?: string
}

/** Pill-shaped plan tag whose label scrolls through on an endless marquee loop. */
export default function PlanBadge({ label, tone, className }: Props) {
  const half = (
    <span className="flex shrink-0 items-center gap-2 pr-2">
      <span>{label}</span>
      <span aria-hidden>•</span>
    </span>
  )

  return (
    <span
      title={label}
      className={clsx(
        'inline-flex w-[132px] max-w-[55%] shrink-0 items-center overflow-hidden rounded-full px-3 py-1.5 font-manrope text-[11px] font-bold tracking-wide whitespace-nowrap text-neutral-900 uppercase',
        tone === 'lime' ? 'bg-[#ABFF63]' : 'bg-pink-300',
        className,
      )}
    >
      <span className="sr-only">{label}</span>
      <span
        aria-hidden
        className="animate-marquee-left flex w-max motion-reduce:animate-none"
        style={{ animationDuration: `${Math.max(6, label.length * 0.5)}s` }}
      >
        {half}
        {half}
      </span>
    </span>
  )
}
