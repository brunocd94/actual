const ACCOUNT_COLORS = [
  '#26a69a',
  '#8859ce',
  '#2196f3',
  '#66bb6a',
  '#febb05',
  '#ef5350',
];

// The color of an account that has none chosen, always the same for its name.
export function getDefaultAccountColor(name: string) {
  let hash = 0;
  for (let index = 0; index < name.length; index++) {
    hash = (hash * 31 + name.charCodeAt(index)) >>> 0;
  }
  return ACCOUNT_COLORS[hash % ACCOUNT_COLORS.length];
}
