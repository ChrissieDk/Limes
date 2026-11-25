import type { RicaDocumentKind } from '../../rica/stubs/publicRicaUpload'

/**
 * In-memory record of the RICA documents uploaded before login.
 *
 * Identity documents are sensitive, so they are never written to browser storage. Each File is
 * kept in memory only so the documents page can show what was uploaded when the customer comes
 * back to it; a page reload clears it and the customer is asked to upload again.
 */
export type UploadedDocuments = Partial<Record<RicaDocumentKind, File>>

let documents: UploadedDocuments = {}

export function getUploadedDocuments(): UploadedDocuments {
  return { ...documents }
}

export function setUploadedDocument(kind: RicaDocumentKind, file: File): void {
  documents = { ...documents, [kind]: file }
}

export function removeUploadedDocument(kind: RicaDocumentKind): void {
  const next = { ...documents }
  delete next[kind]
  documents = next
}

export function clearUploadedDocuments(): void {
  documents = {}
}
