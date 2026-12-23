import { render, screen } from '@testing-library/react';

import { TestProviders } from '#mocks';
import { withPortuguese } from '#testing/withPortuguese';

import { Backups } from './Backups';

withPortuguese();

it('shows only the backup frequency', () => {
  render(<Backups />, { wrapper: TestProviders });

  expect(
    screen.getByText('Backups são feitos a cada 15 minutos.', { exact: true }),
  ).toBeInTheDocument();
  expect(
    screen.queryByText(/My Finances retains a maximum/),
  ).not.toBeInTheDocument();
});
