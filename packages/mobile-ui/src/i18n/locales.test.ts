import en from '#locale/en.json';
import ptBR from '#locale/pt-BR.json';

vi.unmock('#locale/pt-BR.json');

const english: Record<string, string> = en;
const portuguese: Record<string, string> = ptBR;

function placeholders(text: string) {
  return (text.match(/\{\{\s*[\w.]+\s*\}\}|<\/?\w+\s*\/?>/g) ?? [])
    .map(match => match.replace(/\s/g, ''))
    .sort((left, right) => left.localeCompare(right));
}

describe('locales', () => {
  it('has a Portuguese text for every English key', () => {
    const missing = Object.keys(english).filter(key => !portuguese[key]);

    expect(missing).toEqual([]);
  });

  it('keeps the same placeholders in both languages', () => {
    const different = Object.keys(english).filter(
      key =>
        placeholders(english[key]).join() !==
        placeholders(portuguese[key] ?? '').join(),
    );

    expect(different).toEqual([]);
  });
});
