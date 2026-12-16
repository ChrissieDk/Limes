import { useEffect, useId, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import { Info } from 'lucide-react'

type Props = {
  /** What the icon explains, read out as "More information about <label>". */
  label: string
  text: string
}

/**
 * Info icon with a short explanation. Tap, click, Enter or Space toggles it (so it works on touch screens), a mouse
 * hover shows it, and Escape, moving focus away or a tap elsewhere closes it.
 * The bubble spans its nearest positioned ancestor (e.g. a field's label row), so it fits on narrow screens.
 */
export default function InfoTooltip({ label, text }: Props) {
  const [open, setOpen] = useState(false)
  const tooltipId = useId()
  const wrapperRef = useRef<HTMLSpanElement>(null)
  const hovering = useRef(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    const onPointerDown = (e: globalThis.PointerEvent) => {
      if (!wrapperRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [open])

  // Inside a <label>, a click would otherwise also focus the field. A click while the mouse already opened it
  // keeps it open.
  const toggle = (e: MouseEvent) => {
    e.preventDefault()
    setOpen((v) => (hovering.current ? true : !v))
  }
  // Only a mouse hovers: touch fires pointerenter before click, which would open and then immediately close it.
  // Focus doesn't open it either, because a tap also focuses the button on Android.
  const hover = (next: boolean) => (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    hovering.current = next
    setOpen(next)
  }

  return (
    <span ref={wrapperRef} className="inline-flex align-middle">
      <button
        type="button"
        aria-label={`More information about ${label}`}
        aria-expanded={open}
        aria-describedby={open ? tooltipId : undefined}
        onClick={toggle}
        onPointerEnter={hover(true)}
        onPointerLeave={hover(false)}
        onBlur={() => setOpen(false)}
        className="-m-2 inline-flex p-2 text-neutral-400 transition-colors hover:text-white focus:outline-none focus-visible:text-white"
      >
        <Info className="size-4" aria-hidden />
      </button>
      {open && (
        <span
          id={tooltipId}
          role="tooltip"
          className="font-manrope absolute top-full left-0 z-20 mt-2 w-full max-w-sm rounded-lg bg-neutral-800 px-3 py-2 text-xs leading-relaxed text-white shadow-lg ring-1 ring-white/10"
        >
          {text}
        </span>
      )}
    </span>
  )
}
