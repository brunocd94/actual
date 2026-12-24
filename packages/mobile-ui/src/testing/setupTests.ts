import '@testing-library/jest-dom/vitest';
import type { ReactNode } from 'react';

import { resetTestProviders } from '#mocks';

global.IS_TESTING = true;
global.MyFinances = {} as typeof global.MyFinances;

// jsdom doesn't implement ResizeObserver. Components that only use it to
// react to layout changes (rather than asserting on it) can run against a
// no-op stub.
global.ResizeObserver = class {
  observe() {
    // no-op
  }
  unobserve() {
    // no-op
  }
  disconnect() {
    // no-op
  }
};

type Size = { height: number; width: number };

type AutoSizerProps = {
  renderProp?: (size: Size) => ReactNode;
  children?: (size: Size) => ReactNode;
};

vi.mock('react-virtualized-auto-sizer', () => {
  const AutoSizer = (props: AutoSizerProps) => {
    const render = props.renderProp ?? props.children;
    return render ? render({ height: 1000, width: 600 }) : null;
  };

  return {
    AutoSizer,
    default: AutoSizer,
  };
});

declare global {
  var __resetWorld: () => void;
}

global.Date.now = () => 123456789;

global.__resetWorld = () => {
  resetTestProviders();
};

process.on('unhandledRejection', (reason: unknown) => {
  console.error('REJECTION', reason);
});

// Tests assert on translation keys; locales.test.ts covers the translations
vi.mock('#locale/pt-BR.json', () => ({ default: {} }));

// Suites are written against English number, date and month formats
vi.mock('#util/regionalDefaults', () => ({
  DEFAULT_LOCALE: 'en-US',
  DEFAULT_NUMBER_FORMAT: 'comma-dot',
  DEFAULT_DATE_FORMAT: 'MM/dd/yyyy',
  DEFAULT_CURRENCY_SYMBOL: '',
}));

afterEach(() => {
  global.__resetWorld();
});
