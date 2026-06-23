import { createMemoryDriver } from '../src/db/memoryDriver';
import {
  initDatabase,
  upsertFeed,
  listFeeds,
  upsertEpisode,
  listEpisodesByFeed,
  enqueueDownload,
  listQueue,
  nextQueuedDownload,
  updateDownloadProgress,
  completeDownload,
  savePlaybackState,
  getResumePosition,
} from '../lib/db';
import {
  parseFeedPayload,
  mergeFeedEpisodes,
  formatDownloadProgress,
  formatPlaybackTime,
} from '../src/services/feedAggregator';

describe('feed repository', () => {
  const driver = createMemoryDriver();

  beforeAll(async () => {
    await initDatabase(driver);
  });

  it('stores and lists feeds', async () => {
    await upsertFeed(driver, {
      id: 'feed-1',
      title: 'Dev Podcast',
      url: 'https://example.com/feed.xml',
      lastFetchedAt: null,
    });
    const feeds = await listFeeds(driver);
    expect(feeds).toHaveLength(1);
    expect(feeds[0].title).toBe('Dev Podcast');
  });

  it('aggregates new episodes from parsed feed', async () => {
    const feed = (await listFeeds(driver))[0];
    const parsed = parseFeedPayload({
      title: 'Dev Podcast',
      items: [
        {
          id: 'ep-1',
          title: 'SQLite on mobile',
          audioUrl: 'https://cdn.example.com/ep1.mp3',
          publishedAt: 1_700_000_000_000,
          durationSec: 3600,
        },
      ],
    });
    const episodes = mergeFeedEpisodes(feed, parsed, new Set());
    expect(episodes).toHaveLength(1);
    await upsertEpisode(driver, episodes[0]);
    const stored = await listEpisodesByFeed(driver, feed.id);
    expect(stored[0].title).toBe('SQLite on mobile');
  });
});

describe('download queue', () => {
  const driver = createMemoryDriver();

  beforeAll(async () => {
    await initDatabase(driver);
    await upsertEpisode(driver, {
      id: 'ep-dl',
      feedId: 'f',
      title: 'DL test',
      audioUrl: 'https://x/y.mp3',
      durationSec: 100,
      publishedAt: 1,
      localPath: null,
    });
  });

  it('enqueues and processes downloads in order', async () => {
    await enqueueDownload(driver, {
      id: 'dl-1',
      episodeId: 'ep-dl',
      status: 'queued',
      progress: 0,
      bytesTotal: 1000,
      bytesDownloaded: 0,
      error: null,
    });
    const next = await nextQueuedDownload(driver);
    expect(next?.episodeId).toBe('ep-dl');
    await updateDownloadProgress(driver, 'ep-dl', 500, 1000);
    expect(formatDownloadProgress(500, 1000)).toBe('50%');
    await completeDownload(driver, 'ep-dl', '/data/ep-dl.mp3');
    const queue = await listQueue(driver);
    expect(queue[0].status).toBe('completed');
  });
});

describe('playback state', () => {
  const driver = createMemoryDriver();

  beforeAll(async () => {
    await initDatabase(driver);
  });

  it('resumes mid-episode and resets near the end', async () => {
    await savePlaybackState(driver, {
      episodeId: 'ep-play',
      positionSec: 120,
      durationSec: 3600,
      isPlaying: false,
      updatedAt: Date.now(),
    });
    const resume = await getResumePosition(driver, 'ep-play');
    expect(resume).toBe(120);
    expect(formatPlaybackTime(125)).toBe('2:05');

    await savePlaybackState(driver, {
      episodeId: 'ep-play',
      positionSec: 3500,
      durationSec: 3600,
      isPlaying: false,
      updatedAt: Date.now(),
    });
    expect(await getResumePosition(driver, 'ep-play')).toBe(0);
  });
});
