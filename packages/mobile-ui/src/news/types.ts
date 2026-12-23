export type NewsEntryType = 'release' | 'post';

export type NewsEntry = {
  id: string;
  type: NewsEntryType;
  title: string;
  /** ISO date (YYYY-MM-DD) the entry was published. */
  date: string;
  /** Only present for `release` entries, e.g. `26.8.1`. */
  version?: string;
  /** Absolute link to the full content. */
  url: string;
  /** Markdown body (for releases: the hand-written highlights). */
  body: string;
  /** Releases only: markdown for the full categorized list of changes. */
  details?: string;
};

export type NewsFeed = {
  schemaVersion: number;
  entries: NewsEntry[];
};

/**
 * Version of the feed format. Feeds with any other version are rejected, so
 * bump it only for incompatible changes.
 */
export const NEWS_FEED_SCHEMA_VERSION = 1;
