type HomeAccount = { include_in_total?: 0 | 1 };

// What is shown on the home screen also counts in the total, so an account
// outside the total is never shown there. Unset means shown.
export function isShownOnHome(account: HomeAccount, saved: string | undefined) {
  return account.include_in_total !== 0 && saved !== 'false';
}
