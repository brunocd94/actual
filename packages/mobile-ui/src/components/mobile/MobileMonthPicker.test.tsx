import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { TestProviders } from '#mocks';

import { MobileMonthPicker } from './MobileMonthPicker';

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
