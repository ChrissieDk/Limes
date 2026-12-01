import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import DetailsPage from './DetailsPage'
import { clearPackageSelection, savePackageSelection } from '../flow/packageSelectionStore'
import { clearDetailsDraft, getDetailsDraft } from '../flow/detailsDraftStore'
import { saveSignupDetails } from '../flow/signupApi'

vi.mock('../components/Navbar', () => ({ default: () => <nav /> }))
vi.mock('../components/Footer', () => ({ default: () => <footer /> }))
vi.mock('../flow/signupApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../flow/signupApi')>()),
  saveSignupDetails: vi.fn(),
}))

const saveDetails = vi.mocked(saveSignupDetails)

function renderPage() {
  const router = createMemoryRouter(
    [
      { path: '/your-details', element: <DetailsPage /> },
      { path: '/subscriptions', element: <div>All subscriptions</div> },
      { path: '/cart', element: <div>Cart page</div> },
      { path: '/upload-documents', element: <div>Documents page</div> },
    ],
    { initialEntries: ['/your-details'] },
  )
  render(<RouterProvider router={router} />)
}

describe('DetailsPage', () => {
  beforeEach(() => {
    sessionStorage.clear()
    clearPackageSelection()
    clearDetailsDraft()
    saveDetails.mockReset().mockResolvedValue(undefined)
  })

  it('redirects when there is nothing in the cart', async () => {
    renderPage()
    expect(await screen.findByText('All subscriptions')).toBeInTheDocument()
  })

  it('shows required errors and blocks Continue on an empty form', async () => {
    const user = userEvent.setup()
    savePackageSelection({ planId: 'limes130', simOption: 'esim', inCart: true })
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Continue' }))
    expect((await screen.findAllByText('Required')).length).toBeGreaterThan(3)
    expect(screen.queryByText('Documents page')).not.toBeInTheDocument()
  })

  async function fillValidForm(user: ReturnType<typeof userEvent.setup>) {
    await user.selectOptions(await screen.findByLabelText('Title'), 'Mr')
    await user.type(screen.getByLabelText('First name*'), 'John')
    await user.type(screen.getByLabelText('Last name*'), 'Doe')
    await user.selectOptions(screen.getByLabelText('ID type*'), 'PASSPORT')
    await user.type(screen.getByLabelText('ID number*'), 'A12345678')
    await user.type(screen.getByLabelText('Email for billing*'), 'john@example.com')
    await user.type(screen.getByLabelText(/Street name\*/), '12 Church Street')
    await user.type(screen.getByLabelText('Suburb*'), 'Durbanville')
    await user.type(screen.getByLabelText('City*'), 'Cape Town')
    await user.selectOptions(screen.getByLabelText('Province*'), 'Western Cape')
    await user.type(screen.getByLabelText('Post code*'), '7550')
    await user.selectOptions(screen.getByLabelText('Country*'), 'South Africa')
  }

  it('submits valid details, saves the draft and moves on', async () => {
    const user = userEvent.setup()
    savePackageSelection({ planId: 'limes130', simOption: 'esim', inCart: true })
    renderPage()
    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await screen.findByText('Documents page')).toBeInTheDocument()
    expect(saveDetails).toHaveBeenCalledWith(expect.objectContaining({ firstname: 'John', idNumber: 'A12345678' }))
    expect(getDetailsDraft()).toMatchObject({ firstname: 'John', streetAddress: '12 Church Street', idNumber: 'A12345678' })
    expect(sessionStorage.getItem('limes_details_draft')).not.toContain('A12345678')
  })

  it('stays on the page and shows an error when the server rejects the details', async () => {
    const user = userEvent.setup()
    saveDetails.mockRejectedValue(Object.assign(new Error('400'), { isAxiosError: true, response: { status: 400 } }))
    savePackageSelection({ planId: 'limes130', simOption: 'esim', inCart: true })
    renderPage()
    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/check them and try again/i)
    expect(screen.queryByText('Documents page')).not.toBeInTheDocument()
    expect(getDetailsDraft()).toMatchObject({ firstname: 'John' })
  })
})

describe('DetailsPage sent back by another step', () => {
  beforeEach(() => {
    sessionStorage.clear()
    clearPackageSelection()
    clearDetailsDraft()
  })

  it('explains why the customer is here when the session has expired', async () => {
    savePackageSelection({ planId: 'limes130', simOption: 'esim', inCart: true })
    const router = createMemoryRouter(
      [
        { path: '/your-details', element: <DetailsPage /> },
        { path: '/subscriptions', element: <div>All subscriptions</div> },
      ],
      {
        initialEntries: [
          { pathname: '/your-details', state: { flowError: 'Your session has expired. Please re-enter your details to continue.' } },
        ],
      },
    )
    render(<RouterProvider router={router} />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Your session has expired.')
  })
})
