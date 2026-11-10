import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import DocumentsPage from './DocumentsPage'
import { clearPackageSelection, savePackageSelection } from '../flow/packageSelectionStore'
import { clearUploadedDocuments, getUploadedDocuments } from '../flow/documentsDraftStore'

vi.mock('../components/Navbar', () => ({ default: () => <nav /> }))
vi.mock('../components/Footer', () => ({ default: () => <footer /> }))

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

  it('shows a server failure and lets the customer retry', async () => {
    const user = userEvent.setup()
    renderPage()
    const input = await screen.findByLabelText('Upload proof of address')
    await user.upload(input, pdf('fail-me.pdf'))
    expect(await screen.findByRole('alert', undefined, SLOW)).toHaveTextContent(/couldn’t upload/)
    await user.upload(screen.getByLabelText('Upload proof of address'), pdf('good.pdf'))
    expect(await screen.findByText('File successfully uploaded', undefined, SLOW)).toBeInTheDocument()
    expect(screen.getByText('good.pdf')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
