import { setNumberFormat } from '@myfinances/core/shared/util';
import { beforeEach, describe, expect, it } from 'vitest';

import { formatTypedCents } from './useMoneyInput';

describe('formatTypedCents', () => {
  beforeEach(() => {
    setNumberFormat({ format: 'dot-comma', hideFraction: false });
  });

  it.each([
    ['1', '0,01'],
    ['12345', '123,45'],
    ['123,456', '1.234,56'],
    ['1.234,5', '123,45'],
    ['-500', '-5,00'],
    ['-', '-'],
    ['0', ''],
    ['', ''],
  ])('reads %j as %j', (typed, expected) => {
    expect(formatTypedCents(typed)).toBe(expected);
  });
});
