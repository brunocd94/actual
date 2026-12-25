type HomeAccount = { include_in_total?: 0 | 1 };

// Showing on the home screen and counting in the total are separate choices.
// Accounts saved before the choice existed follow the total.
export function isShownOnHome(account: HomeAccount, saved: string | undefined) {
  return saved === undefined
    ? account.include_in_total !== 0
    : saved !== 'false';
}
