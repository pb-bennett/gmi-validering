import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { LATEST_ANNOUNCED_RELEASE } from '../src/data/appReleases.mjs';

import {
  APP_INFO_SCHEMA,
  APP_INFO_STORAGE_KEY,
  LEGACY_STORAGE_KEY,
  decideAutomaticAppInfo,
  parseAppInfoState,
  readAppInfoState,
  readLegacyStoragePresence,
  writeAppInfoState,
} from '../src/lib/appInfoState.mjs';

const latestRelease = LATEST_ANNOUNCED_RELEASE;

const makeStorage = (entries = {}) => {
  const values = new Map(Object.entries(entries));
  let writes = 0;
  return {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      writes += 1;
      values.set(key, value);
    },
    get writes() {
      return writes;
    },
    value(key) {
      return values.get(key);
    },
  };
};

const stateJson = (introSeen, lastSeenAnnouncement) =>
  JSON.stringify({
    schema: APP_INFO_SCHEMA,
    introSeen,
    lastSeenAnnouncement,
  });

test('brand-new users open Om and claim the introduction and announcement', () => {
  const storage = makeStorage();
  const decision = decideAutomaticAppInfo({
    storage,
    latestAnnouncedRelease: latestRelease,
  });

  assert.deepEqual(
    { open: decision.open, tab: decision.tab, release: decision.release },
    { open: true, tab: 'about', release: null },
  );
  assert.deepEqual(JSON.parse(storage.value(APP_INFO_STORAGE_KEY)), {
    schema: 1,
    introSeen: true,
    lastSeenAnnouncement: '1.2.0',
  });
  assert.equal(
    decideAutomaticAppInfo({
      storage,
      latestAnnouncedRelease: latestRelease,
    }).open,
    false,
  );
});

test('pre-feature users open Nytt once using only legacy-key existence', () => {
  const storage = makeStorage({ [LEGACY_STORAGE_KEY]: '{not parsed}' });
  const decision = decideAutomaticAppInfo({
    storage,
    latestAnnouncedRelease: latestRelease,
  });

  assert.equal(decision.tab, 'news');
  assert.equal(decision.release, latestRelease);
  assert.equal(
    decideAutomaticAppInfo({
      storage,
      latestAnnouncedRelease: latestRelease,
    }).open,
    false,
  );
});

test('v1.2.0 acknowledgement does not repeat for an unannounced patch', () => {
  const storage = makeStorage({
    [APP_INFO_STORAGE_KEY]: stateJson(true, '1.2.0'),
  });
  const before = storage.value(APP_INFO_STORAGE_KEY);
  const decision = decideAutomaticAppInfo({
    storage,
    latestAnnouncedRelease: latestRelease,
  });

  assert.equal(decision.open, false);
  assert.equal(storage.writes, 0);
  assert.equal(storage.value(APP_INFO_STORAGE_KEY), before);
  writeAppInfoState(storage, {
    schema: 1,
    introSeen: true,
    lastSeenAnnouncement: '1.2.0',
  });
  assert.equal(storage.value(APP_INFO_STORAGE_KEY), before);
});

test('returning v1.1.0 users open 1.2.0 Nytt once', () => {
  const storage = makeStorage({
    [APP_INFO_STORAGE_KEY]: stateJson(true, '1.1.0'),
  });
  const decision = decideAutomaticAppInfo({
    storage,
    latestAnnouncedRelease: latestRelease,
  });

  assert.equal(decision.tab, 'news');
  assert.equal(decision.release, latestRelease);
  assert.equal(
    decideAutomaticAppInfo({
      storage,
      latestAnnouncedRelease: latestRelease,
    }).open,
    false,
  );

  assert.equal(JSON.parse(storage.value(APP_INFO_STORAGE_KEY)).lastSeenAnnouncement, '1.2.0');
});

test('introSeen false is claimed as Om and current announcement is acknowledged', () => {
  const storage = makeStorage({
    [APP_INFO_STORAGE_KEY]: stateJson(false, null),
  });
  const decision = decideAutomaticAppInfo({
    storage,
    latestAnnouncedRelease: latestRelease,
  });

  assert.equal(decision.tab, 'about');
  assert.deepEqual(JSON.parse(storage.value(APP_INFO_STORAGE_KEY)), {
    schema: 1,
    introSeen: true,
    lastSeenAnnouncement: '1.2.0',
  });
});

test('malformed state is treated as absent and replaced safely', () => {
  for (const raw of [
    '{',
    '[]',
     JSON.stringify({ schema: 2, introSeen: true, lastSeenAnnouncement: '1.1.0' }),
     JSON.stringify({ schema: 1, introSeen: 'yes', lastSeenAnnouncement: '1.1.0' }),
    JSON.stringify({ schema: 1, introSeen: true, lastSeenAnnouncement: 'latest' }),
  ]) {
    assert.equal(parseAppInfoState(raw), null);
    const storage = makeStorage({ [APP_INFO_STORAGE_KEY]: raw });
    assert.doesNotThrow(() =>
      decideAutomaticAppInfo({
        storage,
        latestAnnouncedRelease: latestRelease,
      }),
    );
    assert.deepEqual(JSON.parse(storage.value(APP_INFO_STORAGE_KEY)), {
      schema: 1,
      introSeen: true,
    lastSeenAnnouncement: '1.2.0',
    });
  }
});

test('storage access and persistence failures never escape the decision helper', () => {
  const throwingStorage = {
    getItem() {
      throw new Error('denied');
    },
    setItem() {
      throw new Error('denied');
    },
  };
  assert.doesNotThrow(() =>
    decideAutomaticAppInfo({
      storage: throwingStorage,
      latestAnnouncedRelease: latestRelease,
    }),
  );
  assert.doesNotThrow(() =>
    decideAutomaticAppInfo({
      storage: null,
      latestAnnouncedRelease: latestRelease,
    }),
  );
  assert.equal(readAppInfoState(null), null);
  assert.equal(writeAppInfoState(null, {}), false);
  assert.doesNotThrow(() =>
    decideAutomaticAppInfo({
      storage: new Proxy({}, { get: () => { throw new Error('denied'); } }),
      latestAnnouncedRelease: latestRelease,
    }),
  );
});

// D3 (2026-12-03): the store writes LEGACY_STORAGE_KEY while its module loads, before the page decides.
// The decision must use the snapshot taken before that write.
test('a first visit opens Om even when the store has already written its key', () => {
  const storage = makeStorage({ [LEGACY_STORAGE_KEY]: '{"state":{},"version":3}' });
  const decision = decideAutomaticAppInfo({
    storage,
    latestAnnouncedRelease: latestRelease,
    legacyStoragePresent: false,
  });

  assert.deepEqual(
    { open: decision.open, tab: decision.tab, release: decision.release },
    { open: true, tab: 'about', release: null },
  );
  assert.deepEqual(JSON.parse(storage.value(APP_INFO_STORAGE_KEY)), {
    schema: 1,
    introSeen: true,
    lastSeenAnnouncement: latestRelease.version,
  });
  assert.equal(storage.value(LEGACY_STORAGE_KEY), '{"state":{},"version":3}');
});

test('a returning visitor without AppInfo state opens Nytt from the snapshot', () => {
  const storage = makeStorage();
  const decision = decideAutomaticAppInfo({
    storage,
    latestAnnouncedRelease: latestRelease,
    legacyStoragePresent: true,
  });

  assert.deepEqual(
    { open: decision.open, tab: decision.tab, release: decision.release?.version },
    { open: true, tab: 'news', release: latestRelease.version },
  );
});

test('the snapshot does not override stored AppInfo state', () => {
  for (const legacyStoragePresent of [true, false]) {
    const acknowledged = makeStorage({ [APP_INFO_STORAGE_KEY]: stateJson(true, latestRelease.version) });
    assert.equal(decideAutomaticAppInfo({ storage: acknowledged, latestAnnouncedRelease: latestRelease, legacyStoragePresent }).open, false);
    assert.equal(acknowledged.writes, 0);

    const older = makeStorage({ [APP_INFO_STORAGE_KEY]: stateJson(true, '1.1.0') });
    assert.equal(decideAutomaticAppInfo({ storage: older, latestAnnouncedRelease: latestRelease, legacyStoragePresent }).tab, 'news');

    const introPending = makeStorage({ [APP_INFO_STORAGE_KEY]: stateJson(false, null) });
    assert.equal(decideAutomaticAppInfo({ storage: introPending, latestAnnouncedRelease: latestRelease, legacyStoragePresent }).tab, 'about');
  }
});

test('the legacy snapshot reads browser storage safely', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'window');
  try {
    assert.equal(readLegacyStoragePresence(), false);
    globalThis.window = { localStorage: makeStorage({ [LEGACY_STORAGE_KEY]: '{}' }) };
    assert.equal(readLegacyStoragePresence(), true);
    globalThis.window = { localStorage: makeStorage() };
    assert.equal(readLegacyStoragePresence(), false);
    globalThis.window = Object.defineProperty({}, 'localStorage', { get() { throw new Error('denied'); } });
    assert.equal(readLegacyStoragePresence(), false);
  } finally {
    if (original) Object.defineProperty(globalThis, 'window', original);
    else delete globalThis.window;
  }
});

test('the store snapshots its persisted key before creating the store, and the page passes it on', async () => {
  const [store, page] = await Promise.all([
    readFile(new URL('../src/lib/store.js', import.meta.url), 'utf8'),
    readFile(new URL('../src/app/page.js', import.meta.url), 'utf8'),
  ]);
  const snapshot = store.indexOf('export const persistedStorageAtLoad = readLegacyStoragePresence();');
  assert.ok(snapshot > 0);
  assert.ok(snapshot < store.indexOf('const useStore = create('));
  assert.match(store, new RegExp(`name: '${LEGACY_STORAGE_KEY}'`));
  assert.match(page, /import useStore, \{ persistedStorageAtLoad \} from '@\/lib\/store';/);
  assert.match(page, /legacyStoragePresent: persistedStorageAtLoad,/);
});
