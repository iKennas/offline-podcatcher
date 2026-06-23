import type { DownloadItem, DownloadStatus, SqliteDriver } from './schema';

interface DownloadRow {
  id: string;
  episode_id: string;
  status: DownloadStatus;
  progress: number;
  bytes_total: number;
  bytes_downloaded: number;
  error: string | null;
  created_at: number;
  updated_at: number;
}

function mapDownload(row: DownloadRow): DownloadItem {
  return {
    id: row.id,
    episodeId: row.episode_id,
    status: row.status,
    progress: row.progress,
    bytesTotal: row.bytes_total,
    bytesDownloaded: row.bytes_downloaded,
    error: row.error,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function enqueueDownload(
  driver: SqliteDriver,
  item: Omit<DownloadItem, 'createdAt' | 'updatedAt'>
): Promise<void> {
  const now = Date.now();
  await driver.exec(
    `INSERT INTO download_queue
      (id, episode_id, status, progress, bytes_total, bytes_downloaded, error, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(episode_id) DO UPDATE SET
       status = excluded.status,
       progress = excluded.progress,
       bytes_total = excluded.bytes_total,
       bytes_downloaded = excluded.bytes_downloaded,
       error = excluded.error,
       updated_at = excluded.updated_at`,
    [
      item.id,
      item.episodeId,
      item.status,
      item.progress,
      item.bytesTotal,
      item.bytesDownloaded,
      item.error,
      now,
      now,
    ]
  );
}

export async function listQueue(driver: SqliteDriver): Promise<DownloadItem[]> {
  const rows = await driver.query<DownloadRow>(
    `SELECT * FROM download_queue
     ORDER BY
       CASE status
         WHEN 'downloading' THEN 0
         WHEN 'queued' THEN 1
         ELSE 2
       END,
       created_at ASC`
  );
  return rows.map(mapDownload);
}

export async function updateDownloadProgress(
  driver: SqliteDriver,
  episodeId: string,
  bytesDownloaded: number,
  bytesTotal: number
): Promise<void> {
  const progress = bytesTotal > 0 ? bytesDownloaded / bytesTotal : 0;
  await driver.exec(
    `UPDATE download_queue SET
       bytes_downloaded = ?,
       bytes_total = ?,
       progress = ?,
       status = 'downloading',
       updated_at = ?
     WHERE episode_id = ?`,
    [bytesDownloaded, bytesTotal, progress, Date.now(), episodeId]
  );
}

export async function completeDownload(
  driver: SqliteDriver,
  episodeId: string,
  localPath: string
): Promise<void> {
  await driver.exec(
    `UPDATE download_queue SET status = 'completed', progress = 1, updated_at = ? WHERE episode_id = ?`,
    [Date.now(), episodeId]
  );
  await driver.exec('UPDATE episodes SET local_path = ? WHERE id = ?', [
    localPath,
    episodeId,
  ]);
}

export async function failDownload(
  driver: SqliteDriver,
  episodeId: string,
  error: string
): Promise<void> {
  await driver.exec(
    `UPDATE download_queue SET status = 'failed', error = ?, updated_at = ? WHERE episode_id = ?`,
    [error, Date.now(), episodeId]
  );
}

export async function nextQueuedDownload(
  driver: SqliteDriver
): Promise<DownloadItem | null> {
  const row = await driver.queryOne<DownloadRow>(
    `SELECT * FROM download_queue WHERE status = 'queued' ORDER BY created_at ASC LIMIT 1`
  );
  return row ? mapDownload(row) : null;
}
