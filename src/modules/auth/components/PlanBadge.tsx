import clsx from 'classnames'

type Props = {
  label: string
  tone: 'lime' | 'pink'
  className?: string
}

/**
 * Plan tag. A discount tag ("10% off") is a pill whose label scrolls on an endless marquee loop; every other
 * tag ("Best value", "Trending", "Popular") is a static label with squarer corners that never grows past the
 * card, cutting a long label short. The tone sets the colour only.
 */
export default function PlanBadge({ label, tone, className }: Props) {
  const shared = clsx(
    'shrink-0 items-center font-manrope text-[11px] font-bold tracking-wide whitespace-nowrap text-neutral-900 uppercase',
    tone === 'lime' ? 'bg-[#ABFF63]' : 'bg-pink-300',
  )

  if (!label.includes('%')) {
    return (
      <span title={label} className={clsx(shared, 'inline-block max-w-[50%] truncate rounded-md px-2.5 py-1.5', className)}>
        {label}
      </span>
    )
  }

  const half = (
    <span className="flex shrink-0 items-center gap-2 pr-2">
      <span>{label}</span>
      <span aria-hidden>•</span>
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
        {half}
        {half}
      </span>
    </span>
  )
}
