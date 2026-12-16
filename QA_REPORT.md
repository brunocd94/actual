# QA Report - Actual Mobile

Date: 2026-12-16

## Scope

This report records the mobile application QA performed in the browser at a
390 x 844 viewport.

## Environment

- App: Actual Budget mobile UI
- Route: `http://localhost:3001`
- Viewport: 390 x 844
- Data: fictional demonstration budget
- Browser: Chromium through the integrated browser and Playwright

## Status Summary

Overall status: partially verified.

The manual mobile review and targeted unit tests passed. The Playwright suites
remain partially blocked by setup, localization and test-fixture issues.

## Screens Reviewed

| Area | Result |
|---|---|
| Principal | Passed |
| Transacoes | Passed |
| Contas | Passed |
| Cartoes | Passed |
| Planejamento | Passed |
| Configuracoes | Passed |
| Categorias | Passed |
| Google Drive | Passed |
| Regras | Passed |
| Agendamentos | Passed |
| Pendencias | Passed |
| Calendario | Passed |
| Despesas por categoria | Passed |
| Diagnosticos | Passed |
| Criacao de despesa | Passed |
| Edicao de despesa | Passed |
| Parcelamento | Passed for calculations and manual review |

No horizontal overflow was found in the reviewed routes.

## Transaction QA

### Expenses

- Creating an expense in a normal account works.
- Decimal amounts are converted between cents and display values correctly.
- Saving now returns to the transaction list instead of an unrelated route.
- The description, account, category, date and tag fields render correctly.
- Uncategorized transactions appear in Diagnostics.

### Credit Card Expenses

- The destination can be an account or credit card.
- The card purchase screen displays the purchase, closing and due dates.
- The installments control appears inside the details section.
- The duplicate installment selector found during QA was removed.
- A purchase of R$ 100.01 split in three created:
  - R$ 33.33
  - R$ 33.33
  - R$ 33.35

### Edit Scope

The edit dialog offers:

- Apenas esta parcela
- Todas as parcelas

The modal is responsive on mobile and wraps its actions when necessary.

## Installment QA

### Unit Tests

- 9 installment tests passed.
- 3 move-transaction tests passed.
- The 12 targeted tests passed in total.

### Verified Behaviors

- Marker parsing for one or all installments.
- Stable group and current/total metadata.
- Integer-cent distribution to the last installment.
- No loss of the remainder cent.
- Invalid total and installment-count rejection.
- Monthly closing dates and month-end adjustment.
- Moving one installment.
- Moving all movable installments.
- Excluding parent, child and reconciled rows from bulk movement.

### Browser QA

Created and found three parcels of `Parcelamento QA 3`:

- (1/3): R$ 33.33
- (2/3): R$ 33.33
- (3/3): R$ 33.35

The transaction list displayed the individual installment markers correctly.

## Confirmed Fixes

1. The last transaction no longer stays behind the bottom navigation or FAB.
2. Saving a transaction from a direct entry route now returns to the transaction list.
3. Decimal values no longer reach `safeNumber` as fractional integer units.
4. The drag FAB supports environments without Pointer Capture.
5. The settings icon remains inside the 390 px mobile viewport.
6. The card expense screen no longer shows duplicate installment selectors.
7. The installment modal is constrained to the mobile viewport.

## Known Risks

### Browser Storage

The integrated browser can evict the local copy of a budget and currently
shows storage warnings. Persistent browser storage is not guaranteed in
private or restricted sessions.

### E2E Setup

The Playwright suite is not fully green. Problems observed include:

- Setup timeouts while waiting for the first budget to finish creation.
- English locators in tests while the app exposes Portuguese labels.
- Tests waiting for accounts such as `Bank of America` that were not present.
- `page.evaluate` calls returning errors outside the tested transaction logic.
- The mobile setup depends on navigation and wait conditions that were too
  specific to the desktop-oriented version of the UI.

### Unit Suite

A complete mobile unit-suite run reported:

- 155 files passed.
- 27 files failed.
- 1884 tests passed.
- 115 tests failed.
- 1 test skipped.
- 2 suite errors.

These broad-suite failures include existing theme, reconciliation, transaction
table, locale and component tests. The focused installment and move suites pass.

## Automated Results

| Check | Result |
|---|---|
| Targeted installment tests | 9 passed |
| Targeted move tests | 3 passed |
| Mobile TypeScript check | Passed |
| Mobile production build | Passed |
| Credit-card E2E suite | 1 passed, 3 failed |
| Transactions E2E suite | 1 passed, 4+ retried failures |
| Accounts E2E suite | Setup/navigation failures |

## Quality Findings

1. Update E2E locators to support Portuguese labels.
2. Create test accounts explicitly before selecting their names.
3. Stabilize setup with the actual test-budget creation flow.
4. Add a dedicated demo-budget reset before mobile suites.
5. Add E2E coverage for create, edit one, edit all, move one and move all.
6. Keep decimal assertions in cents and display assertions in formatted currency.
7. Add persistent browser-storage coverage or exclude it from non-persistent
   browser sessions.

## Recommended Next Step

The next QA session should start with a clean browser context and the
demonstration budget, then execute:

1. Navigation.
2. Accounts and balances.
3. Expense creation.
4. Card purchase and installments.
5. Edit one.
6. Edit all.
7. Move one.
8. Move all.
9. Delete and restore behavior.
10. Final visual and overflow review.
