export interface Feed {
  id: string;
  title: string;
  url: string;
  lastFetchedAt: number | null;
}

export interface Episode {
  id: string;
  feedId: string;
  title: string;
  audioUrl: string;
  durationSec: number;
  publishedAt: number;
  localPath: string | null;
}

export type DownloadStatus = 'queued' | 'downloading' | 'completed' | 'failed';

export interface DownloadItem {
  id: string;
  episodeId: string;
  status: DownloadStatus;
  progress: number;
  bytesTotal: number;
  bytesDownloaded: number;
  error: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface PlaybackState {
  episodeId: string;
  positionSec: number;
  durationSec: number;
  isPlaying: boolean;
  updatedAt: number;
}

export interface SqliteDriver {
  exec(sql: string, params?: unknown[]): Promise<void>;
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  queryOne<T>(sql: string, params?: unknown[]): Promise<T | null>;
}
