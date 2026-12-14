import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { APP_INFO_STORAGE_KEY } from '../src/lib/appInfoState.mjs';
import { APP_RELEASES, CURRENT_APP_VERSION } from '../src/data/appReleases.mjs';
import { chromePath, openTestChrome } from './helpers/chromeHarness.mjs';

const app = process.env.PHOTO_UI_URL;
const tabs = ['about', 'news', 'history', 'future', 'contact'];
const viewports = [[1280, 720], [1366, 768], [1920, 1080], [2560, 1440], [2560, 1305], [2048, 1050], [1707, 860]];
const scroll = 'document.querySelector(".app-info-scroll")';
const close = 'document.querySelector(\'button[aria-label="Lukk Om appen"]\')';
const open = `document.querySelector('button[aria-label="Om appen, versjon ${CURRENT_APP_VERSION}"]')`;
const selected = (tab) => `document.querySelector('#app-info-tab-${tab}[aria-selected="true"]')`;

test('AppInfo presents the release before publication and restores scroll per tab until closed', {
  skip: !app || !chromePath,
  timeout: 120000,
}, async () => {
  const browser = await openTestChrome();
  const switchTab = async (tab) => {
    await browser.evaluate(`document.getElementById('app-info-tab-${tab}').click()`);
    await browser.waitFor(selected(tab));
  };
  const resize = (width, height) => browser.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  const navigate = () => browser.send('Page.navigate', { url: app });
  const scrollTop = () => browser.evaluate(`${scroll}.scrollTop`);
  const screenshot = async (name) => {
    const directory = process.env.PHOTO_SCREENSHOT_DIR;
    if (!directory) return;
    await mkdir(directory, { recursive: true });
    const { data } = await browser.send('Page.captureScreenshot', { format: 'png' });
    await writeFile(path.join(directory, `app-info-${name}.png`), Buffer.from(data, 'base64'));
  };

  try {
    await resize(1280, 720);
    await navigate();
    await browser.waitFor(selected('about'));
    assert.equal(await scrollTop(), 0);
    assert.match(await browser.evaluate('document.querySelector(".app-info-header").innerText'), /v2\.0\.0/);
    assert.equal(await browser.evaluate(`${scroll}.querySelector('a[href$="/blob/main/docs/privacy.md"]').href`),
      'https://github.com/pb-bennett/gmi-validering/blob/main/docs/privacy.md');

    const positions = new Map();
    for (const [index, tab] of tabs.entries()) {
      await switchTab(tab);
      assert.equal(await scrollTop(), 0, `${tab} opens at the top`);
      await browser.evaluate(`${scroll}.scrollTop = ${100 + index * 130}`);
      positions.set(tab, await scrollTop());
    }
    assert(positions.get('about') > 0 && positions.get('news') > positions.get('about'));
    for (const tab of tabs) {
      await switchTab(tab);
      assert.equal(await scrollTop(), positions.get(tab), `${tab} restores its own position`);
    }
    await browser.waitFor('document.activeElement.id === "app-info-tab-contact"');
    await browser.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Home', code: 'Home', windowsVirtualKeyCode: 36 });
    await browser.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Home', code: 'Home', windowsVirtualKeyCode: 36 });
    await browser.waitFor(selected('about'));
    assert.equal(await scrollTop(), positions.get('about'), 'keyboard navigation restores scroll');

    await browser.evaluate(`${close}.click()`);
    await browser.waitFor(`!${close}`);
    await browser.evaluate(`${open}.click()`);
    await browser.waitFor(selected('about'));
    for (const tab of tabs) {
      await switchTab(tab);
      assert.equal(await scrollTop(), 0, `${tab} resets after closing`);
    }

    await switchTab('history');
    assert.deepEqual(await browser.evaluate(`[...${scroll}.querySelectorAll('ol > li > article > button')].map((button) => button.innerText.match(/v[\\d.]+/)[0])`),
      APP_RELEASES.map((release) => `v${release.version}`));
    assert.match(await browser.evaluate(`${scroll}.innerText`), /14\. desember 2026/);
    assert.equal(await browser.evaluate('document.querySelectorAll("#release-2-0-0-changes ul li").length'), APP_RELEASES[0].changes.length);
    await screenshot('2.0-history-1280x720');

    for (const [width, height] of viewports) {
      await resize(width, height);
      await browser.waitFor(`innerWidth === ${width} && innerHeight === ${height}`);
      for (const tab of tabs) {
        await switchTab(tab);
        const fit = await browser.evaluate(`(() => {
          const scroll = ${scroll};
          const dialog = scroll.closest('[role="dialog"]');
          const frame = dialog.getBoundingClientRect();
          const header = dialog.querySelector('header').getBoundingClientRect();
          const tabBar = dialog.querySelector('[role="tablist"]').getBoundingClientRect();
          const body = scroll.getBoundingClientRect();
          scroll.scrollTop = scroll.scrollHeight;
          return {
            margin: Math.min(frame.top, frame.left, innerWidth - frame.right, innerHeight - frame.bottom),
            overlap: Math.max(header.bottom - tabBar.top, tabBar.bottom - body.top),
            horizontalOverflow: Math.max(tabBar.scrollWidth - tabBar.clientWidth, scroll.scrollWidth - scroll.clientWidth),
            remainingScroll: scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight,
          };
        })()`);
        assert(fit.margin > 0 && fit.overlap <= 1 && fit.horizontalOverflow <= 1 && fit.remainingScroll <= 1,
          `${tab} at ${width}×${height} fits and can scroll to the end ${JSON.stringify(fit)}`);
        if ((width === 1280 && tab === 'history') || (width === 2560 && height === 1305 && tab === 'news')) {
          await screenshot(`${tab}-${width}x${height}`);
        }
      }
    }

    // Confirm the one-time migration in the same profile, with the prior production acknowledgement.
    await browser.evaluate(`localStorage.setItem(${JSON.stringify(APP_INFO_STORAGE_KEY)}, JSON.stringify({ schema: 1, introSeen: true, lastSeenAnnouncement: '1.2.0' }))`);
    await navigate();
    await browser.waitFor(selected('news'));
    assert.equal(await scrollTop(), 0);
    assert.match(await browser.evaluate(`${scroll}.innerText`), /Gemini WFS/);
    await screenshot('2.0-announcement-1707x860');
    assert.equal(await browser.evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(APP_INFO_STORAGE_KEY)})).lastSeenAnnouncement`), '2.0.0');
    await navigate();
    await browser.waitFor(open);
    await browser.evaluate('new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
    assert.equal(await browser.evaluate(`Boolean(${close})`), false);
    await browser.evaluate(`${open}.click()`);
    await browser.waitFor(selected('about'));
    assert.equal(await scrollTop(), 0);
  } finally {
    await browser.close();
  }
});
