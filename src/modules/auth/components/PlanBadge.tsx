import clsx from 'classnames'

type Props = {
  label: string
  tone: 'lime' | 'pink'
  className?: string
}

/**
 * Pill-shaped plan tag ("Hot deal", "Best value", "10% off") whose label scrolls through on an endless
 * marquee loop. The tone sets the colour only.
 */
export default function PlanBadge({ label, tone, className }: Props) {
  const shared = clsx(
    'shrink-0 items-center font-manrope text-[11px] font-bold tracking-wide whitespace-nowrap text-neutral-900 uppercase',
    tone === 'lime' ? 'bg-[#ABFF63]' : 'bg-pink-300',
  )

  const item = (
    <span className="flex shrink-0 items-center gap-2 pr-2">
      <span>{label}</span>
      <span aria-hidden>•</span>
    </span>
  )
  // The marquee moves by one group, so a group must be wider than the pill or a gap shows when it loops;
  // two items do that even for a short label.
  const group = (
    <span className="flex shrink-0">
      {item}
      {item}
    </span>
  )

  return (
    <span title={label} className={clsx(shared, 'inline-flex w-[132px] max-w-[50%] overflow-hidden rounded-full px-3 py-1.5', className)}>
      <span className="sr-only">{label}</span>
      <span
        aria-hidden
        className="animate-marquee-left flex w-max motion-reduce:animate-none"
        style={{ animationDuration: `${Math.max(6, label.length * 0.5)}s` }}
      >
        {group}
        {group}
      </span>
    </span>
  )
}
