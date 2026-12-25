import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { withPortuguese } from '#testing/withPortuguese';

import { CloudRestore } from './CloudRestore';

withPortuguese();

const mocks = vi.hoisted(() => ({
  account: null as { provider: string; email: string } | null,
  restore: vi.fn(),
}));

vi.mock('#redux', () => ({ useDispatch: () => vi.fn() }));
vi.mock('#hooks/useCloudAccount', () => ({
  useCloudAccount: () => ({ account: mocks.account }),
}));
vi.mock('#util/cloudSync', () => ({
  disconnectCloudAccount: vi.fn(),
  getCloudName: () => 'OneDrive',
  hasCloudBackup: vi.fn(),
}));
vi.mock('#util/restoreAndOpen', () => ({ restoreAndOpen: mocks.restore }));
vi.mock('#components/cloud/CloudSignInButtons', () => ({
  CloudSignInButtons: () => <button>Entrar</button>,
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  mocks.account = { provider: 'microsoft', email: 'a@b.com' };
});

afterEach(() => vi.restoreAllMocks());

const restoreButton = () =>
  screen.getByRole('button', { name: 'Restaurar do OneDrive' });

it('asks to sign in before offering to restore', () => {
  mocks.account = null;
  render(<CloudRestore />);

  expect(screen.getByRole('button', { name: 'Entrar' })).toBeVisible();
  expect(screen.queryByRole('button', { name: /Restaurar/ })).toBeNull();
});

it('restores from the connected cloud', async () => {
  mocks.restore.mockResolvedValue(undefined);
  render(<CloudRestore />);

  await userEvent.click(restoreButton());

  expect(mocks.restore).toHaveBeenCalledOnce();
});

it('shows an error when the backup cannot be restored', async () => {
  mocks.restore.mockRejectedValue(new Error('offline'));
  render(<CloudRestore />);

  await userEvent.click(restoreButton());

  expect(await screen.findByRole('alert')).toHaveTextContent(
    /não foi possível restaurar/i,
  );
});
