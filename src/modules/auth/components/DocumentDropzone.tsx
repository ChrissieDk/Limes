import { useId, useRef, useState, type DragEvent } from 'react'
import { CircleAlert } from 'lucide-react'
import clsx from 'classnames'

export type DropzoneStatus = 'idle' | 'uploading' | 'success' | 'error'

type Props = {
  label: string
  /** What the customer is being asked for, e.g. "proof of address". */
  noun: string
  icon: string
  status: DropzoneStatus
  /** Shown on success; without it the file was uploaded earlier and its name isn't known. */
  fileName?: string
  errorMessage?: string
  onFileSelect: (file: File) => void
}

const base = import.meta.env.BASE_URL
const successIcon = `${base}images/doc_success.png`

export default function DocumentDropzone({ label, noun, icon, status, fileName, errorMessage, onFileSelect }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const errorId = useId()
  const busy = status === 'uploading'

  const pick = (files: FileList | null) => {
    if (busy || !files || files.length === 0) return
    onFileSelect(files[0])
    if (inputRef.current) inputRef.current.value = ''
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    pick(e.dataTransfer.files)
  }

  return (
    <div className="grid gap-2">
      <span className="font-manrope text-sm text-white">{label}</span>
      <label
        onDragEnter={(e) => {
          e.preventDefault()
          if (!busy) setDragging(true)
        }}
        onDragOver={(e) => e.preventDefault()}
        onDragLeave={(e) => {
          e.preventDefault()
          setDragging(false)
        }}
        onDrop={onDrop}
        className={clsx(
          'relative flex min-h-[198px] cursor-pointer flex-col items-center justify-center rounded-xl px-6 py-8 text-center transition-colors focus-within:ring-2 focus-within:ring-[#ABFF63]',
          busy && 'cursor-progress',
          status === 'success' && 'border border-[#ABFF63] bg-[#302F35]',
          status === 'error' && 'border border-dashed border-red-400 bg-[#1F1E24]',
          (status === 'idle' || status === 'uploading') &&
            clsx('border border-dashed bg-[#1F1E24]', dragging ? 'border-[#ABFF63] bg-[#26252C]' : 'border-neutral-500 hover:border-neutral-300'),
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png"
          aria-label={`Upload ${noun}`}
          aria-describedby={status === 'error' ? errorId : undefined}
          disabled={busy}
          onChange={(e) => pick(e.target.files)}
          className="sr-only"
        />

        {status === 'uploading' ? (
          <div role="status" className="flex flex-col items-center">
            <div className="size-8 animate-spin rounded-full border-2 border-white/20 border-t-[#ABFF63]" aria-hidden />
            <p className="font-manrope mt-4 text-xl font-semibold text-white">Uploading…</p>
            {fileName && <p className="font-manrope mt-1 text-sm break-all text-neutral-300">{fileName}</p>}
          </div>
        ) : status === 'success' ? (
          <div className="flex flex-col items-center">
            <img src={successIcon} alt="" aria-hidden="true" className="size-11 select-none object-contain" />
            <p className="font-manrope mt-4 text-xl font-semibold text-white">File successfully uploaded</p>
            <p className="font-manrope mt-1 text-sm break-all text-white">{fileName ?? 'Uploaded earlier'}</p>
            <p className="font-manrope mt-3 text-xs text-neutral-400">Click to replace this file</p>
          </div>
        ) : (
          <div className="flex flex-col items-center">
            <img src={icon} alt="" aria-hidden="true" className="size-11 select-none object-contain" />
            <p className="font-manrope mt-4 text-xl font-semibold text-white">
              {dragging ? `Drop your ${noun} here` : `Click to upload or drag and drop your ${noun}`}
            </p>
            <p className="font-manrope mt-1.5 text-xs text-white">PDF, JPG, PNG (Max 5MB)</p>
            {status === 'error' && errorMessage && (
              <p
                id={errorId}
                role="alert"
                className="font-manrope mt-4 flex items-center gap-1.5 text-sm text-red-400"
              >
                <CircleAlert className="size-4 shrink-0" aria-hidden />
                {errorMessage} Click to try again.
              </p>
            )}
          </div>
        )}
      </label>
    </div>
  )
}
