import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import DocumentDropzone, { type DropzoneStatus } from '../components/DocumentDropzone'
import { usePackageSelectionStore } from '../flow/packageSelectionStore'
import { getUploadedDocuments, removeUploadedDocument, setUploadedDocument } from '../flow/documentsDraftStore'
import { uploadRicaDocumentPublic, type RicaDocumentKind } from '../../rica/stubs/publicRicaUpload'
import { fetchUploadedDocuments } from '../flow/signupApi'

export const DOCUMENTS_PATH = '/upload-documents'
export const DOCUMENTS_BACK_PATH = '/your-details'
export const DOCUMENTS_NEXT_STEP_PATH = '/checkout'

const base = import.meta.env.BASE_URL

type SlotState = { status: DropzoneStatus; fileName?: string; errorMessage?: string }

const SLOTS: { kind: RicaDocumentKind; label: string; noun: string; icon: string }[] = [
  { kind: 'poa', label: 'Proof of address', noun: 'proof of address', icon: `${base}images/document.png` },
  { kind: 'id', label: 'ID or Passport', noun: 'ID or Passport', icon: `${base}images/document.png` },
]

function initialSlot(kind: RicaDocumentKind): SlotState {
  const file = getUploadedDocuments()[kind]
  return file ? { status: 'success', fileName: file.name } : { status: 'idle' }
}

export default function DocumentsPage() {
  const navigate = useNavigate()
  const { selection } = usePackageSelectionStore()
  const [slots, setSlots] = useState<Record<RicaDocumentKind, SlotState>>(() => ({
    poa: initialSlot('poa'),
    id: initialSlot('id'),
  }))
  // Ignore results of an upload that has since been replaced.
  const latestUpload = useRef<Record<RicaDocumentKind, number>>({ poa: 0, id: 0 })

  // After a reload the server still holds what was uploaded; show it as done instead of empty boxes.
  useEffect(() => {
    let cancelled = false
    void fetchUploadedDocuments().then((held) => {
      if (cancelled || !held) return
      setSlots((prev) => {
        const next = { ...prev }
        for (const { kind } of SLOTS) {
          // Never overwrite an upload the customer has started in the meantime.
          if (held[kind] && prev[kind].status === 'idle') next[kind] = { status: 'success' }
        }
        return next
      })
    })
    return () => {
      cancelled = true
    }
  }, [])

  if (!selection) {
    return <Navigate to="/subscriptions" replace />
  }

  const update = (kind: RicaDocumentKind, next: SlotState) => setSlots((prev) => ({ ...prev, [kind]: next }))

  const handleFile = async (kind: RicaDocumentKind, file: File) => {
    const ticket = ++latestUpload.current[kind]
    update(kind, { status: 'uploading', fileName: file.name })
    const outcome = await uploadRicaDocumentPublic(kind, file)
    if (ticket !== latestUpload.current[kind]) return
    if (outcome.ok) {
      setUploadedDocument(kind, file)
      update(kind, { status: 'success', fileName: file.name })
    } else if (outcome.sessionLost) {
      // The guest session is gone, so the details (and any documents) must be entered again.
      navigate(DOCUMENTS_BACK_PATH, { state: { flowError: outcome.message } })
    } else {
      removeUploadedDocument(kind)
      update(kind, { status: 'error', errorMessage: outcome.message })
    }
  }

  const allUploaded = SLOTS.every(({ kind }) => slots[kind].status === 'success')
  const anyUploading = SLOTS.some(({ kind }) => slots[kind].status === 'uploading')

  return (
    <div className="min-h-screen overflow-x-hidden bg-neutral-900 text-white">
      <Navbar />
      <main className="mx-auto w-full max-w-[666px] px-4 pt-10 pb-16 sm:pt-14">
        <div className="flex items-center justify-center gap-2 font-manrope text-sm text-neutral-400">
          <span className="size-1.5 rounded-full bg-[#ABFF63]" />
          Subscriptions
        </div>
        <h1 className="font-manrope mt-4 text-center text-[32px] font-bold leading-[1.15] text-white sm:text-[40px]">
          Upload your documents
        </h1>
        <p className="font-manrope mt-3 text-center text-base text-white sm:text-lg">
          Please upload clear copies of your documents.
        </p>

        <div className="mt-12 space-y-8">
          {SLOTS.map(({ kind, label, noun, icon }) => (
            <DocumentDropzone
              key={kind}
              label={label}
              noun={noun}
              icon={icon}
              status={slots[kind].status}
              fileName={slots[kind].fileName}
              errorMessage={slots[kind].errorMessage}
              onFileSelect={(file) => void handleFile(kind, file)}
            />
          ))}
        </div>

        <div className="mt-8 flex items-center justify-center gap-3">
          <Link
            to={DOCUMENTS_BACK_PATH}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-[#26252C] px-5 font-manrope text-sm font-bold text-white transition-colors hover:bg-[#302F35] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ABFF63]"
          >
            Back
          </Link>
          <button
            type="button"
            disabled={!allUploaded || anyUploading}
            onClick={() => navigate(DOCUMENTS_NEXT_STEP_PATH)}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-[#ABFF63] px-5 font-manrope text-sm font-bold text-black transition-colors hover:bg-[#99FF4D] focus:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {allUploaded ? 'Complete RICA' : 'Continue'}
          </button>
        </div>
      </main>
      <Footer />
    </div>
  )
}
