# offline-podcatcher

A React Native podcatcher built around offline-first listening. Subscriptions live in SQLite, episodes download through a small queue, and playback resumes where you left off — even after the app restarts.

## Features

- **Feed aggregation** — parse podcast feeds and merge new episodes into SQLite
- **Download queue** — FIFO queue with progress tracking and failure handling
- **Playback state** — resume position persisted per episode (auto-resets near the end)
- **Offline-first** — all subscription and queue data stored locally via `lib/db/`

## Project structure

```
lib/db/           SQLite schema, migrations, repositories
src/              App entry, services, in-memory driver for tests
__tests__/        Jest integration tests against the memory driver
```

## Getting started

```bash
npm install
npm test
npm run typecheck
```

For a full Expo/React Native build, add `expo`, `expo-sqlite`, and navigation packages — the data layer is ready to plug in.

## Architecture notes

The database layer exposes a thin `SqliteDriver` interface so you can swap the in-memory test driver for `expo-sqlite` in production. Feed parsing is intentionally minimal here; swap in `fast-xml-parser` or similar for real RSS XML on device.

## License

MIT
