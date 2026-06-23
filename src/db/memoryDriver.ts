import type { SqliteDriver } from '@db/schema';
import { MIGRATIONS } from '@db/migrations';

type TableStore = Record<string, Record<string, unknown>[]>;

/**
 * In-memory SQLite driver for tests and Expo dev without native modules.
 */
export function createMemoryDriver(): SqliteDriver {
  const tables: TableStore = {
    schema_version: [],
    feeds: [],
    episodes: [],
    download_queue: [],
    playback_state: [],
  };

  for (const migration of MIGRATIONS) {
    // tables initialized empty; migrations run via runMigrations in tests
  }

  return {
    async exec(sql: string, params: unknown[] = []): Promise<void> {
      const normalized = sql.trim().replace(/\s+/g, ' ');

      if (normalized.startsWith('CREATE TABLE')) return;

      if (normalized.startsWith('DELETE FROM schema_version')) {
        tables.schema_version = [];
        return;
      }

      if (normalized.startsWith('INSERT INTO schema_version')) {
        tables.schema_version.push({ version: params[0] });
        return;
      }

      if (normalized.startsWith('INSERT INTO feeds') || normalized.includes('ON CONFLICT(id)')) {
        const [id, title, url, lastFetchedAt] = params as [
          string,
          string,
          string,
          number | null,
        ];
        const idx = tables.feeds.findIndex((r) => r.id === id);
        const row = { id, title, url, last_fetched_at: lastFetchedAt };
        if (idx >= 0) tables.feeds[idx] = row;
        else tables.feeds.push(row);
        return;
      }

      if (normalized.startsWith('INSERT INTO episodes')) {
        const [id, feed_id, title, audio_url, duration_sec, published_at, local_path] =
          params as [string, string, string, string, number, number, string | null];
        const idx = tables.episodes.findIndex((r) => r.id === id);
        const row = {
          id,
          feed_id,
          title,
          audio_url,
          duration_sec,
          published_at,
          local_path,
        };
        if (idx >= 0) tables.episodes[idx] = row;
        else tables.episodes.push(row);
        return;
      }

      if (normalized.startsWith('INSERT INTO download_queue')) {
        const [
          id,
          episode_id,
          status,
          progress,
          bytes_total,
          bytes_downloaded,
          error,
          created_at,
          updated_at,
        ] = params as [
          string,
          string,
          string,
          number,
          number,
          number,
          string | null,
          number,
          number,
        ];
        const idx = tables.download_queue.findIndex((r) => r.episode_id === episode_id);
        const row = {
          id,
          episode_id,
          status,
          progress,
          bytes_total,
          bytes_downloaded,
          error,
          created_at,
          updated_at,
        };
        if (idx >= 0) tables.download_queue[idx] = row;
        else tables.download_queue.push(row);
        return;
      }

      if (normalized.startsWith('INSERT INTO playback_state')) {
        const [episode_id, position_sec, duration_sec, is_playing, updated_at] = params as [
          string,
          number,
          number,
          number,
          number,
        ];
        const idx = tables.playback_state.findIndex((r) => r.episode_id === episode_id);
        const row = { episode_id, position_sec, duration_sec, is_playing, updated_at };
        if (idx >= 0) tables.playback_state[idx] = row;
        else tables.playback_state.push(row);
        return;
      }

      if (normalized.startsWith('UPDATE feeds SET last_fetched_at')) {
        const [ts, id] = params as [number, string];
        const row = tables.feeds.find((r) => r.id === id);
        if (row) row.last_fetched_at = ts;
        return;
      }

      if (normalized.startsWith('UPDATE download_queue SET') && normalized.includes('downloading')) {
        const [bytesDownloaded, bytesTotal, progress, updatedAt, episodeId] = params as [
          number,
          number,
          number,
          number,
          string,
        ];
        const row = tables.download_queue.find((r) => r.episode_id === episodeId);
        if (row) {
          row.bytes_downloaded = bytesDownloaded;
          row.bytes_total = bytesTotal;
          row.progress = progress;
          row.status = 'downloading';
          row.updated_at = updatedAt;
        }
        return;
      }

      if (normalized.includes("status = 'completed'")) {
        const [updatedAt, episodeId] = params as [number, string];
        const row = tables.download_queue.find((r) => r.episode_id === episodeId);
        if (row) {
          row.status = 'completed';
          row.progress = 1;
          row.updated_at = updatedAt;
        }
        return;
      }

      if (normalized.includes("status = 'failed'")) {
        const [error, updatedAt, episodeId] = params as [string, number, string];
        const row = tables.download_queue.find((r) => r.episode_id === episodeId);
        if (row) {
          row.status = 'failed';
          row.error = error;
          row.updated_at = updatedAt;
        }
        return;
      }

      if (normalized.startsWith('UPDATE episodes SET local_path')) {
        const [localPath, id] = params as [string, string];
        const row = tables.episodes.find((r) => r.id === id);
        if (row) row.local_path = localPath;
      }
    },

    async query<T>(sql: string, params: unknown[] = []): Promise<T[]> {
      const normalized = sql.trim().replace(/\s+/g, ' ');

      if (normalized === 'SELECT * FROM feeds ORDER BY title') {
        return [...tables.feeds].sort((a, b) =>
          String(a.title).localeCompare(String(b.title))
        ) as T[];
      }

      if (normalized.startsWith('SELECT * FROM episodes WHERE feed_id')) {
        const [feedId] = params as [string];
        return tables.episodes
          .filter((r) => r.feed_id === feedId)
          .sort((a, b) => Number(b.published_at) - Number(a.published_at)) as T[];
      }

      if (normalized.includes('FROM download_queue')) {
        if (normalized.includes("status = 'queued'")) {
          const queued = tables.download_queue
            .filter((r) => r.status === 'queued')
            .sort((a, b) => Number(a.created_at) - Number(b.created_at));
          return (queued.length ? [queued[0]] : []) as T[];
        }
        const sorted = [...tables.download_queue].sort((a, b) => {
          const order = { downloading: 0, queued: 1, completed: 2, failed: 3 };
          const ao = order[a.status as keyof typeof order] ?? 4;
          const bo = order[b.status as keyof typeof order] ?? 4;
          if (ao !== bo) return ao - bo;
          return Number(a.created_at) - Number(b.created_at);
        });
        return sorted as T[];
      }

      if (normalized.startsWith('SELECT * FROM playback_state WHERE episode_id')) {
        const [episodeId] = params as [string];
        return tables.playback_state.filter((r) => r.episode_id === episodeId) as T[];
      }

      return [];
    },

    async queryOne<T>(sql: string, params?: unknown[]): Promise<T | null> {
      const rows = await this.query<T>(sql, params);
      return rows[0] ?? null;
    },
  };
}
