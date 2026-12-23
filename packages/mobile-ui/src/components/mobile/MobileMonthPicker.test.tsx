import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { TestProviders } from '#mocks';
import { withPortuguese } from '#testing/withPortuguese';

import { MobileMonthPicker } from './MobileMonthPicker';

withPortuguese();

it('limits selectable months and reports the selected month', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();

  render(
    <TestProviders>
      <MobileMonthPicker
        month="2026-02"
        minDate="2026-02"
        maxDate="2026-03"
        onChange={onChange}
      />
    </TestProviders>,
  );

  await user.click(
    screen.getByRole('button', { name: /Select month|Selecionar mês/i }),
  );

  expect(
    screen.getByRole('button', { name: /January 2026|janeiro de 2026/i }),
  ).toBeDisabled();
  expect(
    screen.getByRole('button', { name: /April 2026|abril de 2026/i }),
  ).toBeDisabled();
  await user.click(
    screen.getByRole('button', { name: /March 2026|março de 2026/i }),
  );
  expect(onChange).toHaveBeenCalledWith('2026-03');
});

it('offers an unfiltered option only when enabled and can return to a month', async () => {
  const user = userEvent.setup();
  const onClear = vi.fn();
  const onChange = vi.fn();

  render(
    <TestProviders>
      <MobileMonthPicker
        month="2026-02"
        isUnfiltered
        onClear={onClear}
        onChange={onChange}
      />
    </TestProviders>,
  );
  await user.click(
    screen.getByRole('button', { name: /Selecionar mês: Sem filtro/i }),
  );
  await user.click(screen.getByRole('button', { name: /^Sem filtro$/ }));
  expect(onClear).toHaveBeenCalledOnce();
  await user.click(
    screen.getByRole('button', { name: /Selecionar mês: Sem filtro/i }),
  );
  await user.click(
    screen.getByRole('button', { name: /March 2026|março de 2026/i }),
  );
  expect(onChange).toHaveBeenCalledWith('2026-03');
});
