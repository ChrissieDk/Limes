# AI-Only Engineering Readiness Checklist

## Repository context
- [x] `AGENTS.md`
- [x] Architecture, testing, security, deployment, and agent workflow docs
- [x] Approved specification and ADR
- [x] Spec and ADR templates
- [x] README and contributing guidance

## Enforcement
- [x] Root `verify` and `verify:coverage` commands
- [x] Functions lint/test/build scripts
- [x] Executable agent bootstrap
- [x] GitHub root and Functions quality jobs
- [x] Secret scanning
- [x] Advisory dependency audits
- [x] Dependabot
- [x] PR and issue templates

## Validation
- [x] `npm run verify`
- [x] Workflow and template YAML parsing
- [x] Bootstrap executable check
- [x] Project diagnostics have no blocking errors; remaining editor warnings are non-blocking Tailwind modernization suggestions

## Human-admin follow-up
- [ ] Push the workflow changes and inspect the first Actions run.
- [ ] Protect the repository default branch (`master` currently) and require `Root app`, `Firebase Functions`, `Secret scan`, browser, and emulator checks.
- [ ] Require one approval and conversation resolution.
- [ ] Disable force pushes and branch deletion.
- [ ] Confirm the private security-advisory URL and repository ownership.

## Next engineering wave
- [x] Playwright critical journeys and accessibility checks
- [x] Firebase Emulator callable-handler tests
- [x] Non-forced dependency remediation and high/critical finding triage; React Router exception remains until a compatible fix is validated
- [x] Bundle-size and accessibility budgets
- [ ] Confirm whether `master` remains the protected default branch before applying branch protection

## Pre-login claim and payment (2026-12-01)
- [x] Spec `docs/specs/pre-login-claim-and-payment.md`, ADR `docs/decisions/0002-claim-signup-after-registration.md`
- [x] Real plan catalogue service and hook (replaces the stub)
- [x] Cart, SIM choice and checkout use catalogue fees and the server quote
- [x] Session-lost handling (details recreate only), checkout server-state guard
- [x] Claim after sign-up, sign-in and social sign-in; post-auth routing
- [x] `/pay` page: order payment via Paystack popup, verify, reset
- [x] Unit, component and mocked browser journey (`e2e/pre-login-purchase.spec.ts`)
- [ ] Start-over action
- [x] Subscriber creation after payment on `/pay` (frontend calls `POST /api/subscriber/create`, refund on failure)
- [ ] Paystack channel mapping for apple-pay, snapscan, eft
- [ ] Backend `GET /api/signup/orders/current` for resuming an unpaid claimed order

## Subscriber creation and logged-in shortcut (2026-12-01)
- [x] eSIM removed from the configure page; SnapScan default, Apple Pay removed at checkout
- [x] `/pay` creates the subscriber after verify; number stored on the order; refund on failure
- [x] Logged-in customers with RICA and a line go from the configure page to the dashboard `ShippingModal`
- [x] `ShippingModal`/`useShippingPayment`: catalogue delivery fee; signup plans stop after subscriber creation
- [x] Logged-in path pays a server-priced order (`POST /api/signup/orders`, limes-api `feature/direct-signup-order`)
- [ ] Server-side payment check / idempotency for subscriber creation (backend follow-up)
- [ ] Staging data: test plan `7029225P` is a prepaid package; plan contents are not linked to any bundle
- [ ] Recurring billing for signup plans
