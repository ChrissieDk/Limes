# Specification: Pre-login SIM configuration step

## Status
Draft

## Problem
Package selection currently happens after registration and login, and the plan chosen on the public site is discarded. The reworked flow selects the plan first, and offers subscriptions only (prepaid is dropped).

## Desired outcome
A public screen at `/subscriptions/:planId/configure` that shows the chosen plan and captures how the customer will get their SIM, persisting the choice for the later register/login/checkout steps.

## Users and use cases
- Primary user: a visitor who picked a plan on `/` or `/subscriptions`.
- Main use case: choose eSIM, a delivered physical SIM, or enter the ICCID of a SIM they already hold.
- Abuse/misuse case: ICCID enumeration through the public SIM check (the real endpoint must be rate-limited server-side); tampering with the stored selection (it is a UX hint only and must be re-validated server-side at checkout).

## Scope
### In scope
- Route, page, stubbed public plan lookup and ICCID check, session-persisted selection, entry-point CTAs, navbar cart icon.
- Full flow for "I already have a physical Limes SIM". eSIM and physical options are selectable and persisted only.

### Non-goals
- Downstream steps after Continue (placeholder: `/signup`), "Build your own", register/login resume, removal of the legacy dashboard wizard.

## Requirements
1. Unknown `planId` redirects to `/subscriptions`.
2. Continue is disabled until an option is chosen; for has-sim, until the ICCID is 19-20 digits.
3. Has-sim Continue runs the SIM check; failures show the `SimCheckOutcome` message inline and nothing is persisted.
4. Physical SIM price comes from `SHIPPING_COST_RANDS` (not the R94 in the mock).
5. Plan badge comes from plan data.

## Acceptance criteria
- [x] Given a valid plan, the summary, badge and three options render.
- [x] Given has-sim and a valid available ICCID, Continue persists `{ planId, simOption, iccid }` and navigates on.
- [x] Reserved / not-found ICCIDs show an inline alert and do not persist.
- [x] Radio group is keyboard operable; errors use `role="alert"`.

## Interfaces and data
- `PublicPlan` (`src/modules/catalog/stubs/publicPlans.ts`) and `checkSimPublic` (`src/modules/inventory/stubs/publicSimCheck.ts`) are STUBS; the real versions are the unauthenticated catalogue and `GET /resources/inventory/sim/{iccid}`.
- Selection: `sessionStorage['limes_package_selection']` = `{ planId, simOption: 'esim'|'physical'|'has-sim', iccid? }`. Maps to existing `simStatus` / `simPackageProductId` (`CONTRACT_SA` / `CONTRACT_SOA`).

## Security and privacy
- Assets affected: SIM inventory lookups (public).
- Trust boundaries: all stored selection data is untrusted on read (validated in `packageSelectionStore`).
- Validation: ICCID digits only, 19-20 length; server must re-validate.
- PII/logging: ICCID is not logged.

## Testing strategy
- Unit: stub plans, stub SIM check, selection store.
- Component: `SimConfigurationPage.test.tsx`.
- Required verification commands: `npm run verify`.

## Rollout and rollback
- Entry CTAs now link to the new route; rollback by reverting the CTA links.

## Open questions
- Real unauthenticated endpoints and rate limiting.
- eSIM compatibility check and flow; physical SIM flow.
- Next step after Continue.

## Approval
Approved by: pending
Date: pending
