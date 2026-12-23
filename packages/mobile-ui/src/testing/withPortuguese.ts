import i18n from 'i18next';

// For suites that find elements by their Portuguese text. Pass the keys to
// translate when the suite also looks for untranslated ones.
export function withPortuguese(keys?: string[]) {
  beforeAll(async () => {
    const { default: all } = await vi.importActual<{
      default: Record<string, string>;
    }>('#locale/pt-BR.json');
    const translation = keys
      ? Object.fromEntries(keys.map(key => [key, all[key]]))
      : all;
    i18n.addResourceBundle('pt-BR', 'translation', translation, true, true);
  });
}
