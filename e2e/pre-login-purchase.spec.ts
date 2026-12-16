import { expect, test, type Page } from '@playwright/test'

/**
 * Pre-login purchase, from plan choice up to the registration screen. The signup API is mocked at
 * the browser boundary and the Turnstile widget is stubbed, so nothing reaches a real backend or
 * Firebase. Claim and payment are covered by unit tests; this journey stops before sign-up.
 */

const PLAN_ID = '6f1d2c3a-0000-4000-8000-000000000130'

const catalogue = {
  currency: 'ZAR',
  simPriceCents: 2900,
  deliveryFeeCents: 6500,
  plans: [
    {
      id: PLAN_ID,
      productId: '40002',
      name: 'Limes130',
      priceCents: 9900,
      features: [{ label: 'R130 airtime', duration: '30 days' }],
      badge: { label: '30% MORE AIRTIME • 30%', tone: 'info' },
    },
  ],
}

const quote = {
  planId: PLAN_ID,
  sim: { type: 'physical', iccid: null, deliveryAddress: null },
  planPriceCents: 9900,
  simPriceCents: 2900,
  deliveryFeeCents: 6500,
  discountPercent: 0,
  totalCents: 19300,
}

async function mockSignupApi(page: Page) {
  // The guest session's progress lives here, so later reads reflect earlier writes.
  let detailsSaved = false
  let documentsUploaded = false
  const expiresAt = () => new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString()

  await page.route('**/api/public/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    const method = request.method()

    if (method === 'GET' && path.endsWith('/catalog/plans')) return route.fulfill({ json: catalogue })
    if (method === 'POST' && path.endsWith('/signup-sessions')) {
      return route.fulfill({ status: 201, json: { sessionToken: 'session-token', expiresAt: expiresAt() } })
    }
    if (method === 'PUT' && path.endsWith('/draft')) return route.fulfill({ json: quote })
    if (method === 'PUT' && path.endsWith('/details')) {
      detailsSaved = true
      return route.fulfill({ status: 204 })
    }
    if (method === 'PUT' && path.includes('/documents/')) {
      documentsUploaded = true
      return route.fulfill({ status: 204 })
    }
    if (method === 'GET' && path.endsWith('/signup-sessions/current')) {
      return route.fulfill({
        json: {
          expiresAt: expiresAt(),
          detailsSaved,
          draft: null,
          documents: { id: documentsUploaded, poa: documentsUploaded },
        },
      })
    }
    return route.fulfill({ status: 404, json: { error: 'NOT_MOCKED', message: path } })
  })

  // Stand in for the Cloudflare widget: it hands back a token straight away.
  await page.addInitScript(() => {
    ;(window as unknown as Record<string, unknown>).turnstile = {
      render: (_container: unknown, options: { callback: (token: string) => void }) => {
        setTimeout(() => options.callback('turnstile-test-token'), 0)
        return 'widget-1'
      },
      remove: () => {},
    }
  })
}

test('guest goes from plan choice to registration with the order saved on the server', async ({ page }) => {
  await mockSignupApi(page)

  await page.goto('/subscriptions')
  await page.getByRole('link', { name: 'Buy for R99' }).click()
  await expect(page).toHaveURL(/\/subscriptions\/.+\/configure/)

  // The radio is visually hidden, so the customer's click lands on its label.
  await page.locator('label', { hasText: 'I want a physical Limes SIM' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Create an account later' }).click()

  await expect(page).toHaveURL(/\/cart$/)
  await expect(page.getByTestId('due-today')).toHaveText('R193')
  await page.getByRole('button', { name: 'Continue' }).click()

  await expect(page).toHaveURL(/\/your-details$/)
  await page.getByLabel('Title').selectOption('Mr')
  await page.getByLabel('First name*').fill('Thandi')
  await page.getByLabel('Last name*').fill('Mokoena')
  await page.getByLabel('ID type*').selectOption('ID')
  await page.getByLabel('ID number*').fill('8001015009087')
  await page.getByLabel('Email for billing*').fill('thandi@example.co.za')
  await page.getByLabel('Street name*').fill('12 Protea Street')
  await page.getByLabel('Suburb*').fill('Pearly Beach')
  await page.getByLabel('City*').fill('Gansbaai')
  await page.getByLabel('Province*').selectOption('Western Cape')
  await page.getByLabel('Post code*').fill('7220')
  await page.getByLabel('Country*').selectOption('South Africa')
  await page.getByRole('button', { name: 'Continue' }).click()

  await expect(page).toHaveURL(/\/upload-documents$/)
  await page.getByLabel('Upload proof of address').setInputFiles({
    name: 'proof-of-address.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4 test'),
  })
  await page.getByLabel('Upload ID or Passport').setInputFiles({
    name: 'id.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4 test'),
  })
  await page.getByRole('button', { name: 'Complete RICA' }).click()

  await expect(page).toHaveURL(/\/checkout$/)
  await expect(page.getByTestId('order-total')).toHaveText('R193')
  await expect(page.getByText('12 Protea Street, Pearly Beach, 7220, South Africa')).toBeVisible()
  await page.getByRole('button', { name: 'Pay', exact: true }).click()

  // Registration is the auth step. Payment starts after the account is created and the order claimed.
  await expect(page).toHaveURL(/\/register$/)
})
