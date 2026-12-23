import * as defaults from './regionalDefaults';

vi.unmock('#util/regionalDefaults');

describe('regional defaults', () => {
  it('are Brazilian', () => {
    expect(defaults).toMatchObject({
      DEFAULT_LOCALE: 'pt-BR',
      DEFAULT_NUMBER_FORMAT: 'dot-comma',
      DEFAULT_DATE_FORMAT: 'dd/MM/yyyy HH:mm',
    });
  });
});
