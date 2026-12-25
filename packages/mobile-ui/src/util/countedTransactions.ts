// What adds up in income and expense totals: confirmed entries the user did not
// leave out, and never an initial balance.
export const COUNTED_IN_TOTALS = {
  cleared: true,
  hide_from_totals: false,
  starting_balance_flag: false,
} as const;
