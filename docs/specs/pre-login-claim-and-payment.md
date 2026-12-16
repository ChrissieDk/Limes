# Specification: Pre-login signup claim and post-login payment

## Status
Approved

## Problem
The pre-login flow (plan -> SIM -> cart -> details -> documents -> checkout) collects a complete order, but nothing persists it to the backend and nothing starts payment. The checkout hands guests to a `/register` placeholder, and after sign-up, sign-in or social sign-in the stored selection is ignored. The public plan list is a hardcoded stub whose ids the backend rejects, and the physical-SIM draft is always rejected because it sends no delivery address.

## Desired outcome
A guest who completes the pre-login steps can create an account, have their order claimed on the backend in the same browser tab, and pay on a `/pay` page. Payment is confirmed through the existing verify endpoint, and the user lands on `/order-received`.

## Users and use cases
- Primary user: a visitor who has chosen a plan and wants a Limes SIM.
- Main use case: guest, physical SIM: plan -> SIM -> details -> documents -> checkout -> register -> `/pay` -> pay -> `/order-received`. Variants: has-sim, eSIM, sign-in instead of register.
- Abuse/misuse case: tampering with the stored selection or quote. Prices come only from the server; the client sends plan, SIM and package codes, never amounts. Claim re-checks everything server-side.

## Scope
### In scope
- Real public plan catalogue (`GET /api/public/catalog/plans`) and fees from the response.
- Draft with `deliveryAddress` for physical SIMs, saved after the details step.
- Session-lost handling (`401 SESSION_REQUIRED`, `410 SESSION_EXPIRED`).
- `POST /api/signup/claim` after registration or sign-in, in the same tab.
- `/pay` route: `POST /api/signup/orders/{orderId}/payment`, Paystack popup, `POST /api/payment/paystack/verify`.
- Reset of the local signup state after the order is stored or payment is confirmed.
- Tests: unit, component, and one mocked Playwright journey.

### Non-goals
- "Build your own" plan checkout. It stays visible, but claim is not attempted (message only). A dynamic plan builder comes later.
- Optional package add-on UI. The `packageCode` field is plumbed through, but no screen exposes it.
- Subscriber creation after payment. Assumed to be the frontend's job (see open questions); not built here until confirmed.
- Resuming a claimed but unpaid order on another device. Needs a backend read endpoint (follow-up).
- Changes to the legacy dashboard wizard (`ShippingModal`, `ChoosePackageModal`).

## Requirements
1. The plan list is served from `GET /api/public/catalog/plans`. A failure shows a retryable error; there is no fallback to fixed plan ids.
2. The cart shows fees from the catalogue response (`simPriceCents`, `deliveryFeeCents`), with the server quote replacing local numbers once the draft is saved.
3. The draft is saved with `sim.deliveryAddress` for physical SIMs, built from the details form. It is saved after the details step and refreshed on entering checkout.
4. A guest draft failure is shown as a visible, retryable error, not a silent fallback.
5. `401 SESSION_REQUIRED` and `410 SESSION_EXPIRED` mean the session is lost. Only the draft is rebuilt silently. For details, documents and claim, the user is sent back to `/your-details` with a message.
6. Claim runs right after `registerUser` (sign-up) or after sign-in and social sign-in, using the current Firebase token and the session token, in the same tab. It is idempotent for the same user.
7. Post-auth routing: has SIM -> `/dashboard`; claimed order stored -> `/pay`; selection and session present -> claim -> `/pay`; otherwise `/subscriptions`.
8. Claim errors map to user messages: `SIGNUP_INCOMPLETE` and `DOCUMENTS_UNAVAILABLE` send the user back to the earlier step, `PLAN_UNAVAILABLE` and `ICCID_NOT_AVAILABLE` go back to the plan or SIM step, `SESSION_CLAIMED` and `SESSION_EXPIRED` restart the flow, and `FIREBASE_REQUIRED` and any other failure show a generic message.
9. `/pay` shows the claimed total. If `priceChanged` is true, it shows a banner stating the new total before payment.
10. Payment starts with `POST /api/signup/orders/{orderId}/payment` and `PaystackPop.resumeTransaction(access_code)`. Verify runs on success through `POST /api/payment/paystack/verify`. The webhook is the server-side backstop.
11. Signed-in users use the same steps as guests (draft, details, documents, claim). The signed-in shortcuts are removed.
12. The custom plan does not attempt claim. It shows "not available to check out yet" with a link back to the plan list.
13. After a claimed order is stored and payment is confirmed, the local signup state is cleared. "Start over" clears it and calls `DELETE /api/public/signup-sessions/current`.

## Acceptance criteria
- [ ] Given the catalogue loads, when the user picks a plan, then the configure page uses the server plan id and fees.
- [ ] Given a physical SIM and saved details, when the draft is saved, then the request includes `sim.deliveryAddress` and the quote replaces local prices.
- [ ] Given a draft request fails for a guest, then a retryable error is shown and checkout is not reachable with stale totals.
- [ ] Given `410 SESSION_EXPIRED` on documents, then the user sees the restart message on `/your-details`.
- [ ] Given a successful registration with a stored selection, then claim is called in the same tab and the user lands on `/pay`.
- [ ] Given sign-in of an existing account with no SIM and a stored selection, then claim runs and the user lands on `/pay`.
- [ ] Given `priceChanged: true`, then `/pay` shows the new total before the Pay button is enabled.
- [ ] Given the Paystack popup closes with success, then verify runs and the user lands on `/order-received` with local signup state cleared.
- [ ] Given the Paystack popup is cancelled, then the user stays on `/pay` and may retry.
- [ ] Given the custom plan is selected, then no claim is attempted and the user sees the not-available message.
- [ ] Error and empty states are defined for every new screen and call.
- [ ] Accessibility: the Pay button and the price-change banner are announced to assistive technology; errors use `role="alert"`.

## Interfaces and data

Backend contract (from `limes-api`, branch `origin/staging`, read directly):

| Call | Request | Response used |
|---|---|---|
| `GET /api/public/catalog/plans` | none | `{ currency, simPriceCents, deliveryFeeCents, plans: [{ id, productId, name, priceCents, features, badge?, firstPurchaseDiscountPercent? }] }` |
| `POST /api/public/signup-sessions` | `{ turnstileToken }` | `{ sessionToken, expiresAt }` |
| `PUT /api/public/signup-sessions/current/draft` | `{ planId, sim: { type, iccid?, deliveryAddress? }, packageCode? }` | `SignupDraftQuoteDTO` |
| `PUT /api/public/signup-sessions/current/details` | details payload | 204 |
| `PUT /api/public/signup-sessions/current/documents/{id\|poa}` | multipart `file` | 204 |
| `GET /api/public/signup-sessions/current` | none | `{ expiresAt, detailsSaved, draft, documents: { id, poa } }` |
| `DELETE /api/public/signup-sessions/current` | none | 204 |
| `POST /api/signup/claim` | header `X-Signup-Session`, Firebase bearer | `{ orderId, planId, sim, planPriceCents, simPriceCents, deliveryFeeCents, discountPercent, totalCents, priceChanged, packageCode?, packagePriceCents? }` |
| `POST /api/signup/orders/{orderId}/payment` | `{ channels?: string[] }` | `{ success, message, error, data: { authorization_url, access_code, reference } }` |
| `POST /api/payment/paystack/verify` | `{ reference, saveCard? }` | existing response |

Error shapes differ by surface. Signup endpoints return `{ error, message }`. Public body validation failures return ProblemDetails.

Frontend state:
- `sessionStorage['limes_package_selection']`: existing store, extended only if a field is needed.
- `sessionStorage['limes_signup_order']`: new, `{ orderId, totalCents, priceChanged, ... }`, written after a successful claim. Memory fallback as elsewhere.
- Existing stores are reset by `resetSignupFlow()`.

Routing:
- `/pay`: new, behind `AuthenticatedRoute`. Redirects to `/subscriptions` when there is no stored order.

## Security and privacy
- Assets affected: guest PII (ID number, address), the signup session token, Paystack payment initiation.
- Trust boundaries: all session and selection data is untrusted on read. The backend re-prices everything at draft, claim and payment.
- Authorization: the whole `SignupController` (claim and payment initiation) is `[Authorize(Policy = "EmailRegistered")]`, so the user must have a DB row, which `POST /api/user/register` creates. Claim therefore runs only after registration (or for an existing account), and `/pay` is reached only after a successful claim.
- Validation: the client validates shapes it will send and narrows every response it reads. Amounts are never sent by the client.
- PII/logging impact: `publicApiClient` has no request logging (existing). New calls to `apiClient` must not log bodies that contain PII. ID number stays in memory only; the session token is never logged.
- Abuse cases and controls:
  - Draft and claim spam: rate limits and per-session budgets are enforced by the backend; the client shows 429 messages.
  - Session reuse across users: claim is refused for a session already claimed by another user (`SESSION_CLAIMED`).
  - Price tampering: the server re-quotes; `priceChanged` surfaces differences.

## Testing strategy
- Unit: catalogue narrowing, draft body with delivery address, session-lost classification, claim error mapping, post-auth routing decision.
- Integration: service clients against deterministic fakes (`publicApiClient`, `apiClient` mocked at the boundary).
- Component: `/pay` states (loading, ready, `priceChanged`, error, success, cancelled), `CheckoutPage` and `CartPage` changes, and the SignUp, LoginForm and social handoffs.
- Browser: one Playwright journey with `/api/public/*` and `/api/signup/*` intercepted (no live calls).
- Required verification commands: `npm run verify`, `npm run test:e2e`.

## Rollout and rollback
- Feature flag/staging approach: the new flow is reachable through existing routes. Staging validation first, against the backend `staging` branch.
- Monitoring: the backend logs claim and payment outcomes. Frontend Sentry logs claim and payment failures without PII.
- Rollback trigger and procedure: revert the frontend commit that wires claim and `/pay`; the pre-login pages return to their previous behaviour.

## Open questions
- Who creates the subscriber after payment? Assumed: the frontend calls `POST /api/subscriber/create` after verify, reusing the order. Needs confirmation, including how a physical SIM's delivery address reaches fulfilment.
- Channel mapping for `apple-pay`, `snapscan` and `eft` to Paystack channel names.
- Resuming a claimed but unpaid order on another device needs a backend read endpoint (`GET /api/signup/orders/current`, proposed follow-up on a branch off `staging`).
- Optional package add-on UI.

## Approval
Approved by: user (plan approval in session, 2026-11-30)
Date: 2026-11-30

## Implementation decisions (2026-12-01)
These refine the approved plan where the backend contract or the existing flow forced a choice.
- **Draft timing.** The server draft (with the delivery address) is saved on entering checkout, not at the end of the details step. Checkout re-checks the server session (`GET current`) first and sends the customer to the step they have not finished.
- **Session loss.** A rejected session (`401 SESSION_REQUIRED`, `410 SESSION_EXPIRED`) throws `SignupSessionLostError`. Only the details submit recreates a session, because it re-sends everything. The draft cannot be rebuilt silently: its delivery address comes from the details step.
- **eSIM price.** The local estimate follows the server rule: the SIM fee applies to eSIM and physical SIMs, delivery to physical only, and a SIM already in hand is free. This replaces the earlier "eSIM is FREE" display.
- **Cart.** Shows a local estimate from catalogue fees and does not call the draft endpoint.
- **Post-auth.** `continuePurchaseAfterAuth` runs after sign-up, sign-in and social sign-in. It returns `null` (usual redirect) when there is no purchase or the account already has a SIM. Otherwise it sends the customer to the first unfinished step, or claims the order and goes to `/pay`.
- **Create account from the SIM sheet.** Still goes to `/register`. Registration then routes an incomplete order to `/your-details`, so the steps are finished before payment.
- **Landing plans.** The landing page features the first three catalogue plans in server sort order. The previous fixed ids no longer exist.
- **Start over.** `resetSignupFlow` exists and runs after a confirmed payment. The "start over" action is not built yet.
- **Subscriber creation after payment** and **payment channel mapping** remain open (see Open questions).

## Update 2026-12-01: subscriber creation and the logged-in shortcut
Approved in session on 2026-12-01.

**Product rules.**
- Every plan is a subscription; there is no prepaid.
- eSIM is not offered yet, so the configure page offers only a delivered SIM or a SIM in hand. A stored eSIM choice is not preselected.
- The subscriber product is `CONTRACT_SA` (`7027225P`) for a SIM in hand and `CONTRACT_SOA` (`7023225P`) for a delivered SIM (`simProductIdFor`).
- Apple Pay is not offered at checkout; SnapScan is the default and EFT stays. A saved Apple Pay choice falls back to SnapScan. The Paystack popup itself is unchanged; channels are still not filtered.

**Subscriber creation after payment (`/pay`).**
- After verify succeeds, the frontend calls `POST /api/subscriber/create`. This is the same step, in the same order, as the dashboard flow (`useShippingPayment`).
- The call sends `{ productId, iccid (has-sim only), eSim: false, address: [] }`. The backend uses the account address that claim created, so no address is needed.
- The new number (`detail.msisdn`) is stored on the order as `subscriberMsisdn` before the flow is cleared. A stored number is never created again, and a reload with one goes straight to `/order-received`.
- If creation fails, a full refund is requested (`POST /api/payment/refund`). The customer sees the refund message, and no second payment is offered.
- No `order/create` or link-transaction step follows: the backend rejects those for signup plans. Package items are fulfilled by the backend on activation.
- `SignupOrder` now keeps the ICCID from the selection, because the claim response does not return it.

**Logged-in "Add a SIM" shortcut (refines requirement 11).**
- A signed-in customer goes through the shortcut when `GET /user` reports `ricaComplete` and the account already has at least one line.
- For them, Continue on the configure page goes to `/dashboard` with `state.selectedPackage`, and the existing `ShippingModal` opens with the plan.
- The package is built by `selectedPackageFromPlan`:
  - plan price after the first-purchase discount, plus the SIM fee
  - `deliveryCents` from the catalogue
  - `isSignupPlan: true`
- In `ShippingModal` and `useShippingPayment`:
  - `deliveryCents` replaces the fixed R65 in the display and in the charged amount.
  - `isSignupPlan` stops the flow after subscriber creation: no SIM check, no plan order and no monthly setup.
  - Every other package behaves as before.
- Everyone else, including signed-in customers without RICA or without a line, keeps the guest steps.

**Risks accepted with this approach.**
- `POST /api/subscriber/create` has no server-side payment check. Only the frontend guards against a second call (stored number plus a disabled button); a second call for a delivered SIM would create a second line.
- ~~The logged-in path keeps the legacy client-computed amount.~~ Superseded below: both paths now charge a server-priced order total.
- Monthly recurring billing is not set up for signup plans on either path.
- Plan package items (`packageCode`) are only fulfilled on the pre-login path.

## Update 2026-12-01 (b): server-priced orders for the logged-in path
**Why it changed:** the dashboard modal started payment with `POST /api/payment/paystack/initialize`, which accepts only numeric top-up products. A signup plan's product is the SIM subscription package (for example `7029225P`), so every logged-in purchase failed with "Invalid productId".

**Backend:** a new `POST /api/signup/orders` endpoint (limes-api branch `feature/direct-signup-order`, commit `f61ca71`, not pushed).
- It serves signed-in customers with RICA and a CRM account payload, and needs no guest session.
- The body is the guest draft shape. The order is quoted with the claim's logic and stored with a null session hash (migration `AllowDirectSignupOrders`).
- Errors: `RICA_REQUIRED` and `ACCOUNT_REQUIRED` (409), plus the draft errors.

**Frontend:** when `isSignupPlan` is set, `useShippingPayment` takes this path:
1. Place the order once per modal, with the account address as the delivery address for a physical SIM (`signupAddressFromRica`). If the server total differs from what was shown, display a notice and wait for the next press.
2. Start payment through `POST /api/signup/orders/{orderId}/payment`.
3. After verify, create the line with `createSubscriberForOrder`, as `/pay` does.

`SelectedPackage` gains `signupPlanId`. The shared order parsing and payment start now live in `flow/signupOrders.ts`, used by the claim, `/pay` and the modal.
