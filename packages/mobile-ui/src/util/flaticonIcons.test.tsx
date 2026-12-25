import { renderToStaticMarkup } from 'react-dom/server';

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

import * as icons from '@myfinances/components/icons/v1';
import { describe, expect, it } from 'vitest';

const sources = import.meta.glob<string>(
  ['../**/*.{ts,tsx}', '../../../component-library/src/**/*.tsx'],
  { query: '?raw', import: 'default', eager: true },
);

const fontCss = readFileSync(
  createRequire(import.meta.url).resolve(
    '@flaticon/flaticon-uicons/css/regular/rounded.css',
  ),
  'utf-8',
);

// Icons are font glyphs: a name the font lacks renders as an empty button.
describe('icons used by the app', () => {
  it('all exist in the icon font', () => {
    const used = new Set(
      Object.values(sources).flatMap(source =>
        [
          ...source.matchAll(
            /import\s*\{([^}]*)\}\s*from\s*'[^']*icons\/v1[^']*'/g,
          ),
        ].flatMap(match => match[1].match(/\bSvg\w+/g) ?? []),
      ),
    );
    const missing = [...used].filter(name => {
      const Icon = (icons as Record<string, typeof icons.SvgCog>)[name];
      if (!Icon) {
        return false;
      }
      const glyph = renderToStaticMarkup(<Icon />).match(/fi-rr-[\w-]+/)?.[0];
      return !glyph || !fontCss.includes(`.${glyph}:before`);
    });

    expect(used.size).toBeGreaterThan(40);
    expect(missing).toEqual([]);
  });
});
