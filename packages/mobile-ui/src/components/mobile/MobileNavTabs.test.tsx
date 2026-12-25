import { MemoryRouter, useLocation } from 'react-router';

import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createTestAppStore, TestProviders } from '#mocks';

import { MOBILE_NAV_HEIGHT, MobileNavTabs } from './MobileNavTabs';

let mockIsNarrowWidth = true;
vi.mock('@myfinances/components/hooks/useResponsive', () => ({
  useResponsive: () => ({ isNarrowWidth: mockIsNarrowWidth }),
}));

function CurrentLocation() {
  const { pathname, search } = useLocation();
  return <div data-testid="location">{`${pathname}${search}`}</div>;
}

describe('MobileNavTabs', () => {
  beforeEach(() => {
    mockIsNarrowWidth = true;
    window.localStorage.removeItem('myfinances-mobile-fab-position');
  });

  it('sets notification bottom inset above the navbar on narrow screens and clears on unmount', () => {
    const store = createTestAppStore();

    const { unmount } = render(
      <TestProviders store={store}>
        <MemoryRouter initialEntries={['/budget']}>
          <MobileNavTabs />
        </MemoryRouter>
      </TestProviders>,
    );

    expect(store.getState().notifications.inset?.bottom).toBeGreaterThan(
      MOBILE_NAV_HEIGHT,
    );

    unmount();

    expect(store.getState().notifications.inset).toEqual({});
  });

  it('does not set notification inset on wide screens', () => {
    mockIsNarrowWidth = false;
    const store = createTestAppStore();

    render(
      <TestProviders store={store}>
        <MemoryRouter initialEntries={['/budget']}>
          <MobileNavTabs />
        </MemoryRouter>
      </TestProviders>,
    );

    expect(store.getState().notifications.inset).toEqual({});
  });

  it('routes to the selected transaction action', async () => {
    const user = userEvent.setup();

    render(
      <TestProviders>
        <MemoryRouter initialEntries={['/budget']}>
          <MobileNavTabs />
          <CurrentLocation />
        </MemoryRouter>
      </TestProviders>,
    );

    await user.click(
      screen.getByRole('button', {
        name: /(?:Add transaction|Adicionar transação)/,
      }),
    );
    await user.click(
      screen.getByRole('button', { name: /(?:Income|Receita)/ }),
    );

    expect(screen.getByTestId('location')).toHaveTextContent(
      '/transactions/new?type=income',
    );
  });

  it('does not open transaction actions after a gradual FAB drag', async () => {
    const user = userEvent.setup();

    render(
      <TestProviders>
        <MemoryRouter initialEntries={['/budget']}>
          <MobileNavTabs />
        </MemoryRouter>
      </TestProviders>,
    );

    const fab = screen.getByRole('button', {
      name: /(?:Add transaction|Adicionar transação)/,
    });
    const startX = Number.parseFloat(fab.style.left) + 28;
    const startY = Number.parseFloat(fab.style.top) + 28;

    await user.pointer([
      {
        keys: '[MouseLeft>]',
        target: fab,
        coords: { clientX: startX, clientY: startY },
      },
      ...[5, 10, 15, 20, 25].map(offset => ({
        target: fab,
        coords: { clientX: startX + offset, clientY: startY },
      })),
      { keys: '[/MouseLeft]' },
    ]);

    expect(fab).toHaveAttribute('aria-expanded', 'false');
  });

  it('moves the button only after a hold, without opening the actions', async () => {
    const user = userEvent.setup();

    render(
      <TestProviders>
        <MemoryRouter initialEntries={['/budget']}>
          <MobileNavTabs />
        </MemoryRouter>
      </TestProviders>,
    );

    const fab = screen.getByRole('button', {
      name: /(?:Add transaction|Adicionar transação)/,
    });
    const startLeft = fab.style.left;
    const x = Number.parseFloat(fab.style.left) + 28;
    const y = Number.parseFloat(fab.style.top) + 28;

    // Sliding right away does not move it.
    await user.pointer([
      { keys: '[MouseLeft>]', target: fab, coords: { clientX: x, clientY: y } },
      { target: fab, coords: { clientX: x - 100, clientY: y - 100 } },
      { keys: '[/MouseLeft]' },
    ]);
    expect(fab.style.left).toBe(startLeft);
    expect(fab).toHaveAttribute('aria-expanded', 'false');

    await user.pointer({
      keys: '[MouseLeft>]',
      target: fab,
      coords: { clientX: x, clientY: y },
    });
    await act(() => new Promise(resolve => setTimeout(resolve, 2100)));
    await user.pointer([
      { target: fab, coords: { clientX: x - 100, clientY: y - 100 } },
      { keys: '[/MouseLeft]' },
    ]);

    expect(fab.style.left).not.toBe(startLeft);
    expect(fab).toHaveAttribute('aria-expanded', 'false');

    await act(() => new Promise(resolve => setTimeout(resolve, 150)));
    await user.click(fab);
    expect(fab).toHaveAttribute('aria-expanded', 'true');
  }, 10000);
});
