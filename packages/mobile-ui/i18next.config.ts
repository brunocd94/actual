import { defineConfig } from 'i18next-cli';

// oxlint-disable-next-line import/no-default-export
export default defineConfig({
  locales: ['en', 'pt-BR'],
  extract: {
    input: ['src/**/*.{js,jsx,ts,tsx}'],
    // Strings in tests are never shown to users, so keep them out of the
    // catalog that translators work on.
    ignore: ['**/*.test.{js,jsx,ts,tsx}', '**/__mocks__/**', '**/__tests__/**'],
    output: 'locale/{{language}}.json',
    primaryLanguage: 'en',
    // Keys that are only looked up through variables
    preservePatterns: [
      'Sort accounts',
      'Subcategory',
      'Custom order',
      'Name: A to Z',
      'Name: Z to A',
      'Balance: high to low',
      'Balance: low to high',
      'Usual Expenses',
      'Investments and Savings',
      'Credit Card',
      'À vista',
      '{{count}} parcelas',
      'All categories',
      'Projected balance',
      'Available to budget',
      'Active filters',
      'Remove account filter',
      'Remove category filter',
      'Remove search filter',
      'Toggle cleared status for selected transactions',
      'Fixed {{count}} splits with the wrong cleared flag.*',
      'Day',
      'Week',
      'Month',
      'Quarter',
      'Year',
      'Category',
      'Group',
      'Payee',
      'Account',
      'account',
      'category',
      'payee',
      'date',
      'notes',
      'amount',
      'cleared',
    ],
    keySeparator: false,
    nsSeparator: false,
    // Must mirror `react.transSupportBasicHtmlNodes: false` in src/i18n/i18n.ts,
    // otherwise <Trans> keys would not match what the app looks up.
    transKeepBasicHtmlNodesFor: [],
  },
});
