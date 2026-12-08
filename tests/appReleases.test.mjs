import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import {
  APP_RELEASES,
  CURRENT_APP_RELEASE,
  CURRENT_APP_VERSION,
  LATEST_ANNOUNCED_RELEASE,
} from '../src/data/appReleases.mjs';

const SEMVER_PATTERN =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;

const compareVersions = (left, right) => {
  const leftParts = left.split('.').map(Number);
  const rightParts = right.split('.').map(Number);
  for (let index = 0; index < 3; index++) {
    if (leftParts[index] !== rightParts[index]) {
      return leftParts[index] - rightParts[index];
    }
  }
  return 0;
};

const isValidIsoDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return date.toISOString().slice(0, 10) === value;
};

const loadPackageMetadata = async () => {
  const [packageJson, packageLock] = await Promise.all([
    readFile(new URL('../package.json', import.meta.url), 'utf8'),
    readFile(new URL('../package-lock.json', import.meta.url), 'utf8'),
  ]);
  return { packageJson: JSON.parse(packageJson), packageLock: JSON.parse(packageLock) };
};

test('release catalog is valid, complete, and newest first', () => {
  assert.deepEqual(
    APP_RELEASES.map((release) => release.version),
    ['2.0.0', '1.2.0', '1.1.0', '1.0.2', '1.0.1', '1.0.0'],
  );
  assert.equal(new Set(APP_RELEASES.map((release) => release.version)).size, APP_RELEASES.length);

  for (const release of APP_RELEASES) {
    assert.match(release.version, SEMVER_PATTERN);
    assert.ok(release.releasedOn === null || isValidIsoDate(release.releasedOn));
    assert.ok(compareVersions(release.version, '1.0.0') >= 0);
    assert.ok(release.title.length > 0);
    assert.ok(release.summary.length > 0);
    assert.ok(Array.isArray(release.changes) && release.changes.length > 0);
    assert.ok(Array.isArray(release.highlights));
    assert.equal(typeof release.announce, 'boolean');
  }

  for (let index = 1; index < APP_RELEASES.length; index++) {
    assert.ok(
      compareVersions(APP_RELEASES[index - 1].version, APP_RELEASES[index].version) > 0,
    );
  }
  assert.equal(CURRENT_APP_RELEASE, APP_RELEASES[0]);
  assert.equal(CURRENT_APP_VERSION, APP_RELEASES[0].version);
  assert.equal(LATEST_ANNOUNCED_RELEASE, APP_RELEASES.find((release) => release.announce));
  assert.equal(CURRENT_APP_VERSION, '2.0.0');
  assert.equal(CURRENT_APP_RELEASE.announce, true);
  assert.equal(APP_RELEASES.length, 6);
  assert.equal(APP_RELEASES[1].type, 'minor');
  assert.equal(APP_RELEASES[1].releasedOn, '2026-10-09');
  assert.equal(APP_RELEASES[1].title, 'Visuelt løft, Validator V2 og bedre SOSI-støtte');
  assert.equal(APP_RELEASES[1].announce, true);
  assert.equal(APP_RELEASES[1].summary, 'GMI Validator har fått et omfattende visuelt løft, en helt ny Validator V2 for kontroll av GMI-filer og betydelig bedre støtte for SOSI-data. I tillegg er det gjort en rekke mindre forbedringer og feilrettinger gjennom hele løsningen.');
  assert.equal(APP_RELEASES[1].changes.length, 4);
  assert.match(APP_RELEASES[1].changes[0], /helhetlig grensesnitt i hele appen/);
  assert.match(APP_RELEASES[1].changes[1], /Validator V2 for kontroll av GMI-filer/);
  assert.match(APP_RELEASES[1].changes[2], /SOSI-støtte.*Gemini VA.*referansegrunnlag.*lagmarkering/);
  assert.match(APP_RELEASES[1].changes[3], /Mindre forbedringer og feilrettinger/);
  assert.match(APP_RELEASES[1].changes.join(' '), /FEIL og SJEKK/);
  assert.doesNotMatch([APP_RELEASES[1].summary, ...APP_RELEASES[1].changes, ...APP_RELEASES[1].news].join(' '), /bilder|bildefiler|GML|feltverdier|produksjon/i);
  assert.equal(APP_RELEASES[2].title, 'Informasjon, nyheter og versjonshistorikk');
  assert.equal(APP_RELEASES[2].announce, true);
  assert.equal(APP_RELEASES[3].type, 'patch');
  assert.equal(APP_RELEASES[3].releasedOn, '2026-08-24');
  assert.equal(APP_RELEASES[3].title, 'Profilanalyse, stabilitetsretting');
  assert.equal(APP_RELEASES[3].announce, false);
  assert.equal(APP_RELEASES[4].type, 'patch');
  assert.equal(APP_RELEASES[4].releasedOn, '2026-08-19');
  assert.equal(APP_RELEASES[4].title, 'SOSI, stabilitetsretting');
  assert.equal(APP_RELEASES[4].announce, false);
  assert.equal(APP_RELEASES[5].title, 'Ny statistikkvisning');
  assert.match(APP_RELEASES[5].highlights[0].description, /filopplastinger/);
  assert.equal(APP_RELEASES[5].announce, false);
  assert.equal(LATEST_ANNOUNCED_RELEASE.version, '2.0.0');
});

test('catalog and package metadata agree on the application version', async () => {
  const { packageJson, packageLock } = await loadPackageMetadata();
  assert.equal(packageJson.version, CURRENT_APP_VERSION);
  assert.equal(packageLock.version, CURRENT_APP_VERSION);
  assert.equal(packageLock.packages[''].version, CURRENT_APP_VERSION);
});

test('the complete 2.0 history entry is current and announced', () => {
  const release = CURRENT_APP_RELEASE;
  assert.equal(release.version, '2.0.0');
  assert.equal(release.type, 'major');
  assert.equal(release.releasedOn, '2026-12-07');
  assert.equal(release.announce, true);
  assert.deepEqual(release.highlights, []);
  // M04 (2026-12-08): approved final 2.0.0 history text; the release date is set separately before production.
  assert.equal(release.title, 'FOTO, Rettinger og nye leveransemuligheter');
  assert.equal(release.summary, 'GMI Validator 2.0 utvider verktøyet fra visualisering og kontroll til også å omfatte retting av GMI-data, bearbeiding av bildedokumentasjon og klargjøring av leveranser.');
  assert.equal(release.changes.length, 10);
  assert.match(release.changes[3], /Omfattende forbedringer av valideringsreglene/);
  assert.match(release.changes[5], /Kun GMI, Kun GML med bilder, Delt levering og Samlet levering/);
  // A (2026-12-03): verification is stated for revised GMI only; corrections apply to GMI data, not files in place.
  assert.match(release.changes[5], /kontroll av revidert GMI før nedlasting/);
  assert.doesNotMatch(release.changes[5], /Eksporten kontrolleres/);
  assert.match(release.changes[4], /kontrollere både opprinnelige og foreslåtte GMI-data/);
  assert.doesNotMatch(`${release.summary} ${release.changes.join(' ')}`, /GMI-filer|Gemini-kompatibel|sertifisert/);
  assert.match(release.changes[6], /Gemini WFS/);
  assert.equal(LATEST_ANNOUNCED_RELEASE, CURRENT_APP_RELEASE);
});
