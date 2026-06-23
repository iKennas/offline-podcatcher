/**
 * Root screen composition for the podcatcher app.
 * Wire up navigation (Expo Router / React Navigation) in a full build.
 */
export interface PodcatcherScreens {
  feeds: 'Feeds';
  episodes: 'Episodes';
  downloads: 'Downloads';
  player: 'Player';
}

export const SCREENS: PodcatcherScreens = {
  feeds: 'Feeds',
  episodes: 'Episodes',
  downloads: 'Downloads',
  player: 'Player',
};

export function episodeListKey(feedId: string): string {
  return `episodes-${feedId}`;
}
