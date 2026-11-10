import { useId, useRef } from 'react'
import { CircleCheck, X } from 'lucide-react'
import BottomSheet from './BottomSheet'

type Props = {
  open: boolean
  onContinueWithEsim: () => void
  onGetPhysicalSim: () => void
  onClose: () => void
}

export default function EsimCompatibilitySheet({ open, onContinueWithEsim, onGetPhysicalSim, onClose }: Props) {
  const titleId = useId()
  const primaryRef = useRef<HTMLButtonElement>(null)

  return (
    <BottomSheet open={open} labelledBy={titleId} onClose={onClose} initialFocusRef={primaryRef}>
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <h2 id={titleId} className="font-manrope text-2xl font-bold text-white">
            Dial <span className="text-[#ABFF63]">*#06#</span> to check if your device is eSIM compatible
          </h2>
          <p className="font-manrope mt-4 flex items-center gap-2 text-base text-white">
            <CircleCheck className="size-5 shrink-0 text-[#ABFF63]" aria-hidden />
            <span>
              If you see an <strong className="font-bold">EID number,</strong> your device is eSIM compatible.
            </span>
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-6">
          <div className="flex w-[163px] flex-col gap-3">
            <button
              ref={primaryRef}
              type="button"
              onClick={onContinueWithEsim}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#ABFF63] px-4 font-manrope text-sm font-bold text-black transition-colors hover:bg-[#99FF4D] focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Continue with eSIM
            </button>
            <button
              type="button"
              onClick={onGetPhysicalSim}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-white px-4 font-manrope text-sm font-bold text-black transition-colors hover:bg-neutral-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ABFF63]"
            >
              Get a physical SIM
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex size-10 items-center justify-center rounded-lg text-white hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ABFF63]"
          >
            <X className="size-6" aria-hidden />
          </button>
        </div>
      </div>
    </BottomSheet>
  )
}
