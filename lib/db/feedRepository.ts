import type { Feed, Episode, SqliteDriver } from './schema';
import { runMigrations } from './migrations';

export { runMigrations };
export type { SqliteDriver, Feed, Episode };

export async function initDatabase(driver: SqliteDriver): Promise<void> {
  await runMigrations(driver);
}

interface FeedRow {
  id: string;
  title: string;
  url: string;
  last_fetched_at: number | null;
}

interface EpisodeRow {
  id: string;
  feed_id: string;
  title: string;
  audio_url: string;
  duration_sec: number;
  published_at: number;
  local_path: string | null;
}

function mapFeed(row: FeedRow): Feed {
  return {
    id: row.id,
    title: row.title,
    url: row.url,
    lastFetchedAt: row.last_fetched_at,
  };
}

function mapEpisode(row: EpisodeRow): Episode {
  return {
    id: row.id,
    feedId: row.feed_id,
    title: row.title,
    audioUrl: row.audio_url,
    durationSec: row.duration_sec,
    publishedAt: row.published_at,
    localPath: row.local_path,
  };
}

export async function upsertFeed(driver: SqliteDriver, feed: Feed): Promise<void> {
  await driver.exec(
    `INSERT INTO feeds (id, title, url, last_fetched_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       title = excluded.title,
       url = excluded.url,
       last_fetched_at = excluded.last_fetched_at`,
    [feed.id, feed.title, feed.url, feed.lastFetchedAt]
  );
}

export async function listFeeds(driver: SqliteDriver): Promise<Feed[]> {
  const rows = await driver.query<FeedRow>('SELECT * FROM feeds ORDER BY title');
  return rows.map(mapFeed);
}

export async function upsertEpisode(driver: SqliteDriver, episode: Episode): Promise<void> {
  await driver.exec(
    `INSERT INTO episodes (id, feed_id, title, audio_url, duration_sec, published_at, local_path)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       title = excluded.title,
       audio_url = excluded.audio_url,
       duration_sec = excluded.duration_sec,
       published_at = excluded.published_at,
       local_path = excluded.local_path`,
    [
      episode.id,
      episode.feedId,
      episode.title,
      episode.audioUrl,
      episode.durationSec,
      episode.publishedAt,
      episode.localPath,
    ]
  );
}

export async function listEpisodesByFeed(
  driver: SqliteDriver,
  feedId: string
): Promise<Episode[]> {
  const rows = await driver.query<EpisodeRow>(
    'SELECT * FROM episodes WHERE feed_id = ? ORDER BY published_at DESC',
    [feedId]
  );
  return rows.map(mapEpisode);
}

export async function markFeedFetched(
  driver: SqliteDriver,
  feedId: string,
  timestamp: number
): Promise<void> {
  await driver.exec('UPDATE feeds SET last_fetched_at = ? WHERE id = ?', [
    timestamp,
    feedId,
  ]);
}
