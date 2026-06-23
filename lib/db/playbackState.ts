import type { PlaybackState, SqliteDriver } from './schema';

interface PlaybackRow {
  episode_id: string;
  position_sec: number;
  duration_sec: number;
  is_playing: number;
  updated_at: number;
}

function mapPlayback(row: PlaybackRow): PlaybackState {
  return {
    episodeId: row.episode_id,
    positionSec: row.position_sec,
    durationSec: row.duration_sec,
    isPlaying: row.is_playing === 1,
    updatedAt: row.updated_at,
  };
}

export async function savePlaybackState(
  driver: SqliteDriver,
  state: PlaybackState
): Promise<void> {
  await driver.exec(
    `INSERT INTO playback_state (episode_id, position_sec, duration_sec, is_playing, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(episode_id) DO UPDATE SET
       position_sec = excluded.position_sec,
       duration_sec = excluded.duration_sec,
       is_playing = excluded.is_playing,
       updated_at = excluded.updated_at`,
    [
      state.episodeId,
      state.positionSec,
      state.durationSec,
      state.isPlaying ? 1 : 0,
      state.updatedAt,
    ]
  );
}

export async function getPlaybackState(
  driver: SqliteDriver,
  episodeId: string
): Promise<PlaybackState | null> {
  const row = await driver.queryOne<PlaybackRow>(
    'SELECT * FROM playback_state WHERE episode_id = ?',
    [episodeId]
  );
  return row ? mapPlayback(row) : null;
}

export async function getResumePosition(
  driver: SqliteDriver,
  episodeId: string
): Promise<number> {
  const state = await getPlaybackState(driver, episodeId);
  if (!state) return 0;
  const nearEnd = state.durationSec > 0 && state.positionSec >= state.durationSec * 0.95;
  return nearEnd ? 0 : state.positionSec;
}
