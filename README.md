# My Finances

My Finances is a local-first personal finance app for Android. It covers envelope
budgeting, accounts, credit cards with invoices, transactions and reports. Your
data stays on your device, with Google Drive backups and an optional sync server.

## Getting started

Requires Node.js 22.18 or newer and Yarn 4. Android builds also need the Android
SDK and a JDK.

```bash
yarn install
yarn start           # app in the browser, http://localhost:3001
yarn start:android   # app on an Android device or emulator
yarn test
yarn typecheck
yarn lint:fix
```

To set up Google sign-in and Drive backups, see
[GOOGLE_DRIVE_SETUP.md](./packages/mobile-client/docs/GOOGLE_DRIVE_SETUP.md).

## Code structure

| Package                        | Purpose                             |
| ------------------------------ | ----------------------------------- |
| `packages/mobile-ui`           | React interface                     |
| `packages/mobile-client`       | Android app (Capacitor)             |
| `packages/loot-core`           | Business logic and SQLite database  |
| `packages/component-library`   | Shared UI components, icons, themes |
| `packages/crdt`                | Data synchronization                |
| `packages/sync-server`         | Optional sync server                |
| `packages/api`, `packages/cli` | Programmatic and terminal access    |

See [PRODUCT.md](./PRODUCT.md), [DESIGN.md](./DESIGN.md) and
[AGENTS.md](./AGENTS.md) for product, design and development guidelines.

## License

MIT. See [LICENSE.txt](./LICENSE.txt).
