import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { TestProviders } from '#mocks';

import { ConfirmPasswordForm } from './ConfirmPasswordForm';

describe('ConfirmPasswordForm', () => {
  it('shows and hides both passwords using the checkbox', async () => {
    render(<ConfirmPasswordForm onSetPassword={vi.fn()} onError={vi.fn()} />, {
      wrapper: TestProviders,
    });
    const password = screen.getByPlaceholderText('Password');
    const confirmation = screen.getByPlaceholderText('Confirm password');
    const checkbox = screen.getByRole('checkbox', { name: 'Show password' });

    expect(password).toHaveAttribute('type', 'password');
    expect(confirmation).toHaveAttribute('type', 'password');
    await userEvent.click(checkbox);
    expect(password).toHaveAttribute('type', 'text');
    expect(confirmation).toHaveAttribute('type', 'text');
    await userEvent.click(checkbox);
    expect(password).toHaveAttribute('type', 'password');
    expect(confirmation).toHaveAttribute('type', 'password');
  });
});
