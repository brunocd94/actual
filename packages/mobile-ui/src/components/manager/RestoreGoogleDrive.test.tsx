import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { withPortuguese } from '#testing/withPortuguese';

import { RestoreGoogleDrive } from './RestoreGoogleDrive';

withPortuguese();

const mocks = vi.hoisted(() => ({
  dispatch: vi.fn(() => ({ unwrap: () => Promise.resolve() })),
  account: vi.fn(),
  signIn: vi.fn(),
  restore: vi.fn(),
  loadBudget: vi.fn(() => ({ type: 'loadBudget' })),
}));

vi.mock('#redux', () => ({ useDispatch: () => mocks.dispatch }));
vi.mock('#budgetfiles/budgetfilesSlice', () => ({
  loadAllFiles: () => ({ type: 'loadAllFiles' }),
  loadBudget: mocks.loadBudget,
}));
vi.mock('#prefs/prefsSlice', () => ({
  loadGlobalPrefs: () => ({ type: 'loadGlobalPrefs' }),
}));
vi.mock('#util/googleDriveBackup', () => ({
  getGoogleAccount: mocks.account,
  signInWithGoogle: mocks.signIn,
  restoreGoogleDriveBackup: mocks.restore,
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  mocks.account.mockReturnValue(null);
  mocks.signIn.mockResolvedValue({});
});

afterEach(() => vi.restoreAllMocks());

it('signs in, restores, and opens the restored budget', async () => {
  mocks.restore.mockResolvedValue({ budgetId: 'restored', budgetCount: 2 });
  render(<RestoreGoogleDrive />);
  await userEvent.click(
    screen.getByRole('button', { name: 'Restaurar do Google Drive' }),
  );
  expect(mocks.signIn).toHaveBeenCalledOnce();
  expect(mocks.loadBudget).toHaveBeenCalledWith({ id: 'restored' });
});

it('shows an error when the backup cannot be restored', async () => {
  mocks.restore.mockRejectedValue(new Error('offline'));
  render(<RestoreGoogleDrive />);
  await userEvent.click(
    screen.getByRole('button', { name: 'Restaurar do Google Drive' }),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    /não foi possível restaurar/i,
  );
  expect(mocks.loadBudget).not.toHaveBeenCalled();
});
