import { describe, expect, it } from 'vitest';

import { createAppConfigPayload, getAppConfigKeyValues } from './app-config';

describe('app config backup', () => {
  it('exports selected global preferences without credentials', () => {
    const payload = createAppConfigPayload({
      language: 'pt-BR',
      theme: 'dark',
      'preferred-dark-theme': 'midnight',
      notifyWhenUpdateIsAvailable: 'true',
      lastSeenNewsDate: '2026-12-07',
      showNewsFeed: 'true',
      'floating-sidebar': 'true',
      'category-expanded-state': '1',
      'max-months': '12',
    });

    expect(payload).toMatchObject({
      version: 1,
      preferences: {
        language: 'pt-BR',
        theme: 'dark',
        'preferred-dark-theme': 'midnight',
      },
    });
    expect(JSON.stringify(payload)).not.toContain('server-url');
    expect(JSON.stringify(payload)).not.toContain('user-token');
  });

  it('imports only the supported preference keys', () => {
    const keyValues = getAppConfigKeyValues({
      version: 1,
      preferences: {
        language: 'en',
        theme: 'midnight',
        'server-url': 'https://example.invalid',
        'user-token': 'secret',
      },
    });

    expect(keyValues).toEqual([
      ['language', 'en'],
      ['theme', 'midnight'],
    ]);
  });

  it('round-trips custom theme and plugin preferences', () => {
    const preferences = {
      'installed-custom-theme': '{"name":"Light"}',
      'installed-custom-dark-theme': '{"name":"Dark"}',
      'custom-css-override': 'body { font-size: 16px; }',
      'plugin-theme': '{"id":"theme"}',
      plugins: 'true',
    };

    expect(
      Object.fromEntries(
        getAppConfigKeyValues(createAppConfigPayload(preferences)),
      ),
    ).toEqual(preferences);
  });
});
