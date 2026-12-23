import type * as PlatformModule from '@actual-app/core/shared/platform';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  fetchNewsFeed,
  getNewsFeedUrl,
  UNSUPPORTED_NEWS_FEED_FORMAT,
} from './fetchNewsFeed';
import { newsFeedFixture } from './fixtures';

vi.mock('@actual-app/core/shared/platform', async () => {
  const actual = await vi.importActual<typeof PlatformModule>(
    '@actual-app/core/shared/platform',
  );
  return { ...actual, isPlaywright: false };
});

describe('getNewsFeedUrl', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('has no URL by default', () => {
    vi.stubEnv('REACT_APP_NEWS_FEED_URL', '');
    expect(getNewsFeedUrl()).toBeUndefined();
  });

  it('uses an explicit override', () => {
    vi.stubEnv('REACT_APP_NEWS_FEED_URL', 'http://localhost:3000/news.json');
    expect(getNewsFeedUrl()).toBe('http://localhost:3000/news.json');
  });
});

describe('fetchNewsFeed', () => {
  function stubResponse(body: unknown, ok = true) {
    vi.stubEnv('REACT_APP_NEWS_FEED_URL', 'http://localhost:3000/news.json');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok,
        status: ok ? 200 : 500,
        json: () => Promise.resolve(body),
      }),
    );
  }

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('loads the bundled feed without touching the network', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('REACT_APP_NEWS_FEED_URL', '');
    await expect(fetchNewsFeed()).resolves.toMatchObject({ schemaVersion: 1 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns a well-formed feed', async () => {
    stubResponse(newsFeedFixture);
    await expect(fetchNewsFeed()).resolves.toEqual(newsFeedFixture);
  });

  it('rejects feeds with malformed entries', async () => {
    stubResponse({ schemaVersion: 1, entries: [null] });
    await expect(fetchNewsFeed()).rejects.toThrow(UNSUPPORTED_NEWS_FEED_FORMAT);

    stubResponse({
      ...newsFeedFixture,
      entries: [{ ...newsFeedFixture.entries[0], type: 'other' }],
    });
    await expect(fetchNewsFeed()).rejects.toThrow(UNSUPPORTED_NEWS_FEED_FORMAT);
  });

  it('rejects other schema versions and HTTP errors', async () => {
    stubResponse({ ...newsFeedFixture, schemaVersion: 2 });
    await expect(fetchNewsFeed()).rejects.toThrow(UNSUPPORTED_NEWS_FEED_FORMAT);

    stubResponse(newsFeedFixture, false);
    await expect(fetchNewsFeed()).rejects.toThrow('HTTP 500');
  });
});
