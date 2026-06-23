import type { Episode, Feed } from '@db/schema';

/** Minimal RSS item shape used when aggregating feeds offline. */
export interface RssItem {
  guid: string;
  title: string;
  enclosureUrl: string;
  durationSec?: number;
  publishedAt: number;
}

export interface ParsedFeed {
  title: string;
  items: RssItem[];
}

/**
 * Parses a simplified RSS/Atom JSON payload (as returned by many podcast CDNs).
 * Real app would use a proper XML parser on device.
 */
export function parseFeedPayload(payload: {
  title: string;
  items: Array<{
    id: string;
    title: string;
    audioUrl: string;
    publishedAt: number;
    durationSec?: number;
  }>;
}): ParsedFeed {
  return {
    title: payload.title,
    items: payload.items.map((item) => ({
      guid: item.id,
      title: item.title,
      enclosureUrl: item.audioUrl,
      publishedAt: item.publishedAt,
      durationSec: item.durationSec ?? 0,
    })),
  };
}

export function mergeFeedEpisodes(
  feed: Feed,
  parsed: ParsedFeed,
  existingIds: Set<string>
): Episode[] {
  return parsed.items
    .filter((item) => !existingIds.has(item.guid))
    .map((item) => ({
      id: item.guid,
      feedId: feed.id,
      title: item.title,
      audioUrl: item.enclosureUrl,
      durationSec: item.durationSec ?? 0,
      publishedAt: item.publishedAt,
      localPath: null,
    }));
}

export function formatDownloadProgress(bytesDownloaded: number, bytesTotal: number): string {
  if (bytesTotal <= 0) return '0%';
  const pct = Math.round((bytesDownloaded / bytesTotal) * 100);
  return `${pct}%`;
}

export function formatPlaybackTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}
