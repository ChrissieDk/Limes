import { useEffect, useRef, type ReactNode } from 'react'

type Props = {
  open: boolean
  /** Id of the heading inside `children`, used as the dialog's accessible name. */
  labelledBy: string
  onClose: () => void
  /** Element to focus when the sheet opens. Defaults to the first button or link. */
  initialFocusRef?: React.RefObject<HTMLElement | null>
  children: ReactNode
}

/** Modal bottom sheet: dims the page, traps focus, closes on Escape, restores focus on close. */
export default function BottomSheet({ open, labelledBy, onClose, initialFocusRef, children }: Props) {
  const sheetRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return
    const previouslyFocused = document.activeElement as HTMLElement | null
    const focusable = () => sheetRef.current?.querySelectorAll<HTMLElement>('button, a[href]') ?? []
    ;(initialFocusRef?.current ?? focusable()[0])?.focus()

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current()
        return
      }
      if (e.key !== 'Tab') return
      const items = focusable()
      if (items.length === 0) return
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      previouslyFocused?.focus?.()
    }
  }, [open, initialFocusRef])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70">
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className="w-full max-w-[1280px] rounded-t-xl border-x border-t border-[#ABFF63] bg-[#302F35] px-6 py-6 sm:px-5"
      >
        {children}
      </div>
    </div>
  )
}
