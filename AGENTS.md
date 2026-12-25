# AGENTS.md

MyFinances is an Android-only, local-first personal finance app. TypeScript, React, Capacitor, Yarn 4 workspaces. The app must stay light and responsive.

## Commands (run from the repository root)

- `yarn start`: app in the browser on port 3001 (dev and E2E)
- `yarn start:android`: build and run on a device
- `yarn beta:android`: build the APK to install (`app-beta.apk`)
- `yarn typecheck`, `yarn lint:fix`, `yarn test`
- E2E: `yarn workspace @myfinances/mobile-ui exec playwright test --browser=chromium`

## Packages

- `loot-core`: business logic and SQLite database. `*.electron.ts` files are the Node variants the unit tests run on.
- `mobile-ui`: React UI. E2E specs in `e2e/`.
- `mobile-client`: Capacitor Android project.
- `component-library`: shared components and theme. Icons come from the Flaticon font (`FlaticonIcon.tsx`).
- `crdt`: change log the database is built on.
- `plugins-service`, `vite-plugin-peggy`, `eslint-plugin-myfinances`: build and lint support.

## Conventions

- New files must be type-strict (no `// @ts-strict-ignore`). Prefer `satisfies` over `as`.
- Functions over classes, named React imports, one component per file. React Compiler is on, so no manual memoization.
- User-facing text uses `Trans` / `t`; regenerate with `yarn generate:i18n`.
- Money values use `FinancialText` or `styles.tnum`.
- Colors come from the theme tokens.
- UI design context: `PRODUCT.md`, `DESIGN.md`.
