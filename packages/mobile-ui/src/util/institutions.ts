const logos = import.meta.glob<string>('../assets/institutions/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
});

export type Institution = { id: string; name: string };

export const OTHER_INSTITUTION_ID = 'other';

// Alphabetical. Each id names its logo in assets/institutions.
export const INSTITUTIONS = [
  { id: 'alelo', name: 'Alelo' },
  { id: 'banco-do-brasil', name: 'Banco do Brasil' },
  { id: 'banrisul', name: 'Banrisul' },
  { id: 'bmg', name: 'BMG' },
  { id: 'bradesco', name: 'Bradesco' },
  { id: 'brb', name: 'BRB' },
  { id: 'btg', name: 'BTG Pactual' },
  { id: 'c6', name: 'C6 Bank' },
  { id: 'caixa', name: 'Caixa' },
  { id: 'cora', name: 'Cora' },
  { id: 'efi', name: 'Efí' },
  { id: 'infinitepay', name: 'InfinitePay' },
  { id: 'inter', name: 'Inter' },
  { id: 'itau', name: 'Itaú' },
  { id: 'mercado-pago', name: 'Mercado Pago' },
  { id: 'neon', name: 'Neon' },
  { id: 'nubank', name: 'Nubank' },
  { id: 'original', name: 'Original' },
  { id: 'pagbank', name: 'PagBank' },
  { id: 'pan', name: 'Pan' },
  { id: 'picpay', name: 'PicPay' },
  { id: 'safra', name: 'Safra' },
  { id: 'santander', name: 'Santander' },
  { id: 'sicoob', name: 'Sicoob' },
  { id: 'sicredi', name: 'Sicredi' },
  { id: 'stone', name: 'Stone' },
  { id: 'xp', name: 'XP' },
] satisfies Institution[];

export function getInstitutionLogo(id: string) {
  return (
    logos[`../assets/institutions/${id}.svg`] ??
    logos[`../assets/institutions/${OTHER_INSTITUTION_ID}.svg`]
  );
}

// Logos that are a full tile already. Their own color fills the corners, so no
// white border shows around them.
const TILE_COLORS: Record<string, string> = {
  /* oxlint-disable myfinances/no-color-literals */
  alelo: '#00493a',
  'banco-do-brasil': '#ffef38',
  // The drawing inside this one is cut out and needs white behind it.
  bradesco: '#ffffff',
  infinitepay: '#171527',
  itau: '#33348e',
  nubank: '#820ad1',
  pan: '#0ab2f9',
  xp: '#000000',
  /* oxlint-enable myfinances/no-color-literals */
};

export function getInstitutionTileColor(id: string): string | undefined {
  return TILE_COLORS[id];
}

// The logo for a bank typed as free text, as the card institution is.
export function findInstitutionId(text: string | null | undefined) {
  const words = ` ${normalizeSearch(text ?? '')} `;
  return (
    INSTITUTIONS.find(item => words.includes(` ${normalizeSearch(item.name)} `))
      ?.id ?? OTHER_INSTITUTION_ID
  );
}

// Lets "itau" find "Itaú".
export function normalizeSearch(text: string) {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}
