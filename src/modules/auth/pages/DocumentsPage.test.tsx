import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import DocumentsPage from './DocumentsPage'
import { clearPackageSelection, savePackageSelection } from '../flow/packageSelectionStore'
import { clearUploadedDocuments, getUploadedDocuments } from '../flow/documentsDraftStore'
import { publicApiClient } from '../../../config/publicApi'
import { getStoredSignupSession } from '../flow/signupSession'

vi.mock('../components/Navbar', () => ({ default: () => <nav /> }))
vi.mock('../components/Footer', () => ({ default: () => <footer /> }))
vi.mock('../../../config/publicApi', () => ({
  publicApiClient: { put: vi.fn(), get: vi.fn() },
  SIGNUP_SESSION_HEADER: 'X-Signup-Session',
}))
vi.mock('../flow/signupSession', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../flow/signupSession')>()),
  withSignupSession: (request: (headers: Record<string, string>) => Promise<unknown>) =>
    request({ 'X-Signup-Session': 'token' }),
  getStoredSignupSession: vi.fn(),
  clearSignupSession: vi.fn(),
}))

const put = vi.mocked(publicApiClient.put)
const get = vi.mocked(publicApiClient.get)
const storedSession = vi.mocked(getStoredSignupSession)
const httpError = (status: number) =>
  Object.assign(new Error(`HTTP ${status}`), { isAxiosError: true, response: { status, data: {} } })

const SLOW = { timeout: 3000 }

function renderPage() {
  const router = createMemoryRouter(
    [
      { path: '/upload-documents', element: <DocumentsPage /> },
      { path: '/subscriptions', element: <div>All subscriptions</div> },
      { path: '/your-details', element: <div>Details page</div> },
      { path: '/checkout', element: <div>Checkout page</div> },
    ],
    { initialEntries: ['/upload-documents'] },
  )
  render(<RouterProvider router={router} />)
}

const pdf = (name = 'bill.pdf') => new File(['%PDF'], name, { type: 'application/pdf' })

describe('DocumentsPage', () => {
  beforeEach(() => {
    sessionStorage.clear()
    clearPackageSelection()
    clearUploadedDocuments()
    put.mockReset().mockResolvedValue({ status: 204 })
    get.mockReset()
    storedSession.mockReset().mockReturnValue(null)
    savePackageSelection({ planId: 'limes130', simOption: 'esim', inCart: true })
  })

  it('redirects when nothing is in the cart', async () => {
    clearPackageSelection()
    renderPage()
    expect(await screen.findByText('All subscriptions')).toBeInTheDocument()
  })

  it('starts empty with Continue disabled', async () => {
    renderPage()
    expect(await screen.findByText('Upload your documents')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()
  })

  it('shows the success state and enables Complete RICA once both are uploaded', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.upload(await screen.findByLabelText('Upload proof of address'), pdf('bill.pdf'))
    expect(await screen.findByText('File successfully uploaded', undefined, SLOW)).toBeInTheDocument()
    expect(screen.getByText('bill.pdf')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()

    await user.upload(screen.getByLabelText('Upload ID or Passport'), pdf('passport.pdf'))
    await waitFor(() => expect(screen.getAllByText('File successfully uploaded')).toHaveLength(2), SLOW)
    expect(screen.getByText('passport.pdf')).toBeInTheDocument()
    const complete = screen.getByRole('button', { name: 'Complete RICA' })
    expect(complete).toBeEnabled()
    expect(getUploadedDocuments().id?.name).toBe('passport.pdf')

    await user.click(complete)
    expect(await screen.findByText('Checkout page')).toBeInTheDocument()
  })

  it('shows an error for an unsupported file type', async () => {
    const user = userEvent.setup({ applyAccept: false })
    renderPage()
    await user.upload(
      await screen.findByLabelText('Upload proof of address'),
      new File(['x'], 'photo.gif', { type: 'image/gif' }),
    )
    expect(await screen.findByRole('alert')).toHaveTextContent(/Unsupported file type/)
    expect(getUploadedDocuments().poa).toBeUndefined()
  })

  it('shows an error for an oversize file', async () => {
    const user = userEvent.setup()
    renderPage()
    const big = new File(['x'], 'big.pdf', { type: 'application/pdf' })
    Object.defineProperty(big, 'size', { value: 11 * 1024 * 1024 })
    await user.upload(await screen.findByLabelText('Upload proof of address'), big)
    expect(await screen.findByRole('alert')).toHaveTextContent(/too large/)
  })

  it('uploads each document to the API under its own slot', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.upload(await screen.findByLabelText('Upload proof of address'), pdf('bill.pdf'))
    await user.upload(screen.getByLabelText('Upload ID or Passport'), pdf('passport.pdf'))
    await waitFor(() => expect(put).toHaveBeenCalledTimes(2), SLOW)
    expect(put.mock.calls.map(([url]) => url).sort()).toEqual([
      '/public/signup-sessions/current/documents/id',
      '/public/signup-sessions/current/documents/poa',
    ])
  })

  it.each([
    [413, /too large/],
    [415, /Unsupported file type/],
    [422, /security scan flagged/],
    [503, /temporarily unavailable/],
  ])('shows the server rejection for HTTP %i and keeps the document out of the draft', async (status, message) => {
    const user = userEvent.setup()
    put.mockRejectedValueOnce(httpError(status))
    renderPage()
    await user.upload(await screen.findByLabelText('Upload proof of address'), pdf('bill.pdf'))
    expect(await screen.findByRole('alert', undefined, SLOW)).toHaveTextContent(message)
    expect(getUploadedDocuments().poa).toBeUndefined()
  })

  it('shows a server failure and lets the customer retry', async () => {
    const user = userEvent.setup()
    put.mockRejectedValueOnce(httpError(500))
    renderPage()
    const input = await screen.findByLabelText('Upload proof of address')
    await user.upload(input, pdf('fail-me.pdf'))
    expect(await screen.findByRole('alert', undefined, SLOW)).toHaveTextContent(/couldn’t upload/)
    await user.upload(screen.getByLabelText('Upload proof of address'), pdf('good.pdf'))
    expect(await screen.findByText('File successfully uploaded', undefined, SLOW)).toBeInTheDocument()
    expect(screen.getByText('good.pdf')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  describe('after a reload', () => {
    const serverHolds = (documents: { id: boolean; poa: boolean }) => {
      storedSession.mockReturnValue('token')
      get.mockResolvedValue({ data: { expiresAt: 'x', detailsSaved: false, draft: null, documents } })
    }

    it('shows documents the server already holds as uploaded, so Complete RICA is available', async () => {
      serverHolds({ id: true, poa: true })
      renderPage()
      expect(await screen.findAllByText('File successfully uploaded', undefined, SLOW)).toHaveLength(2)
      expect(screen.getAllByText('Uploaded earlier')).toHaveLength(2)
      expect(screen.getByRole('button', { name: 'Complete RICA' })).toBeEnabled()
      expect(put).not.toHaveBeenCalled()
    })

    it('marks only the document the server holds', async () => {
      serverHolds({ id: true, poa: false })
      renderPage()
      expect(await screen.findByText('Uploaded earlier', undefined, SLOW)).toBeInTheDocument()
      expect(screen.getAllByText('File successfully uploaded')).toHaveLength(1)
      expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()
    })

    it('lets the customer replace a document that was uploaded earlier', async () => {
      const user = userEvent.setup()
      serverHolds({ id: true, poa: true })
      renderPage()
      await screen.findAllByText('Uploaded earlier', undefined, SLOW)
      await user.upload(screen.getByLabelText('Upload proof of address'), pdf('new-bill.pdf'))
      expect(await screen.findByText('new-bill.pdf', undefined, SLOW)).toBeInTheDocument()
      expect(put).toHaveBeenCalledTimes(1)
    })

    it('does not look anything up, or start a session, when there is no session yet', async () => {
      renderPage()
      expect(await screen.findByLabelText('Upload proof of address')).toBeInTheDocument()
      expect(get).not.toHaveBeenCalled()
      expect(screen.queryByText('Uploaded earlier')).not.toBeInTheDocument()
    })

    it('falls back to empty boxes when the lookup fails', async () => {
      storedSession.mockReturnValue('token')
      get.mockRejectedValue(new Error('offline'))
      renderPage()
      expect(await screen.findByLabelText('Upload proof of address')).toBeInTheDocument()
      expect(screen.queryByText('File successfully uploaded')).not.toBeInTheDocument()
    })
  })
})
