import type { SqliteDriver } from './schema';

export const MIGRATIONS: { version: number; sql: string }[] = [
  {
    version: 1,
    sql: `
      CREATE TABLE IF NOT EXISTS schema_version (version INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS feeds (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        url TEXT NOT NULL UNIQUE,
        last_fetched_at INTEGER
      );
      CREATE TABLE IF NOT EXISTS episodes (
        id TEXT PRIMARY KEY,
        feed_id TEXT NOT NULL,
        title TEXT NOT NULL,
        audio_url TEXT NOT NULL,
        duration_sec INTEGER NOT NULL DEFAULT 0,
        published_at INTEGER NOT NULL,
        local_path TEXT,
        FOREIGN KEY (feed_id) REFERENCES feeds(id)
      );
      CREATE TABLE IF NOT EXISTS download_queue (
        id TEXT PRIMARY KEY,
        episode_id TEXT NOT NULL UNIQUE,
        status TEXT NOT NULL,
        progress REAL NOT NULL DEFAULT 0,
        bytes_total INTEGER NOT NULL DEFAULT 0,
        bytes_downloaded INTEGER NOT NULL DEFAULT 0,
        error TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        FOREIGN KEY (episode_id) REFERENCES episodes(id)
      );
      CREATE TABLE IF NOT EXISTS playback_state (
        episode_id TEXT PRIMARY KEY,
        position_sec REAL NOT NULL DEFAULT 0,
        duration_sec REAL NOT NULL DEFAULT 0,
        is_playing INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL,
        FOREIGN KEY (episode_id) REFERENCES episodes(id)
      );
    `,
  },
];

export async function runMigrations(driver: SqliteDriver): Promise<void> {
  const row = await driver.queryOne<{ version: number }>(
    'SELECT version FROM schema_version LIMIT 1'
  );
  const current = row?.version ?? 0;

  for (const migration of MIGRATIONS) {
    if (migration.version > current) {
      await driver.exec(migration.sql);
      await driver.exec('DELETE FROM schema_version');
      await driver.exec('INSERT INTO schema_version (version) VALUES (?)', [
        migration.version,
      ]);
    }
  }
}
