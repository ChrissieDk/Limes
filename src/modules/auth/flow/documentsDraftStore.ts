import type { RicaDocumentKind } from '../../rica/stubs/publicRicaUpload'

/**
 * In-memory holder for the RICA documents chosen before login.
 *
 * Identity documents are sensitive, so they are never written to browser storage. The File is
 * kept in memory so the real upload can run once the customer is authenticated; a page reload
 * clears it and the customer is asked to upload again.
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
