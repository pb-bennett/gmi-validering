import assert from 'node:assert/strict';
import test from 'node:test';
import { unzipSync, strFromU8 } from 'fflate';
import { deliveryFixture, DATE } from './helpers/deliveryFixtures.mjs';
import { DELIVERY_PHOTO_SCOPES, captureDeliverySnapshot, buildDeliveryPlan, buildDeliveryPackage, deliveryPhotoScope, getDeliveryGmiBytes, getDeliveryGml } from '../src/lib/delivery/index.mjs';
import { buildGmiFieldExport, getGmiExportBytes, getGmiSourceBytes } from '../src/lib/gmi-edit/index.mjs';
import { serializePhotoExport } from '../src/lib/photos/export/photoExportXml.mjs';
import { buildPhotoExportPackage } from '../src/lib/photos/export/photoExportPackage.mjs';
import { validateDeliveryGml } from '../src/lib/delivery/deliveryGml.mjs';
import { planAttachmentNames } from '../src/lib/photos/export/attachmentNames.mjs';
import { exportFixture } from './helpers/photoExportFixtures.mjs';
import { deliveryDiagnostics, deliveryReport } from '../src/lib/delivery/deliveryWizard.mjs';
import { saveStagedSource } from './helpers/photoSourceDraft.mjs';
import { buildGmiText, latin1Bytes } from './helpers/gmiHyperlinkRemovalFixtures.mjs';
import { isEstimatedPipePosition } from '../src/lib/photos/photoSpatial.mjs';

const archive = async (plan) => unzipSync(new Uint8Array(await (await buildDeliveryPackage(plan)).arrayBuffer()));
const ready = (plan) => assert.equal(plan.status, 'ready', JSON.stringify(plan.errors));
const blocked = async (plan, code) => {
  assert.equal(plan.status, 'blocked');
  if (code) assert(plan.errors.some((item) => item.code === code), JSON.stringify(plan.errors));
  assert.throws(() => getDeliveryGmiBytes(plan), { code: 'blocked-plan' });
  await assert.rejects(buildDeliveryPackage(plan), { code: 'blocked-plan' });
};

test('A: standalone revised GMI applies Rettinger, never removes references or requires FOTO', async () => {
  const f = await deliveryFixture();
  try {
    f.transfer(); f.stage();
    const snapshot = captureDeliverySnapshot({ mode: 'gmi-only', registry: f.registry, handle: f.handle });
    const p = await buildDeliveryPlan(snapshot, {}, { now: () => DATE }); ready(p);
    const expected = await buildGmiFieldExport(f.registry, f.handle, { date: DATE });
    assert.deepEqual(getDeliveryGmiBytes(p), getGmiExportBytes(expected));
    assert.deepEqual(new Uint8Array(await (await buildDeliveryPackage(p)).arrayBuffer()), getGmiExportBytes(expected));
    assert.equal(getDeliveryGml(p), null); assert.equal(p.attachments.length, 0);
    assert.equal(strFromU8(getDeliveryGmiBytes(p)).match(/shared.png/g).length, 2);
  } finally { f.session.clear(); }
});

test('B: standalone FOTO exports all placed occurrences in the all scope without requiring GMI', async () => {
  const f = await deliveryFixture();
  try {
    f.transfer();
    const p = await f.plan('photos-only', { profile: 'legacy2019' }, { photoScope: DELIVERY_PHOTO_SCOPES.ALL }); ready(p);
    assert.equal(p.counts.features, f.photos().filter((item) => item.spatial.current).length);
    assert.equal(getDeliveryGmiBytes(p), null);
    assert.equal(getDeliveryGml(p), serializePhotoExport(p.photoPlan));
    assert.deepEqual(new Uint8Array(await (await buildDeliveryPackage(p)).arrayBuffer()),
      new Uint8Array(await (await buildPhotoExportPackage(p.photoPlan)).arrayBuffer()));
    const noGmi = captureDeliverySnapshot({ mode: 'photos-only', photoSession: f.session, photoLayerId: f.layerId });
    const selected = await buildDeliveryPlan(noGmi, { profile: 'gemini-legacy2019' }, { now: () => DATE });
    ready(selected);
    assert.deepEqual(selected.photoPlan.occurrences.map(({ occurrenceId }) => occurrenceId), [noGmi.deliveryChoices.transfers[0].photoId]);
    assert.equal(selected.photoPlan.counts.uniqueImages, 1);
    assert.equal(selected.attachments.length, 1, 'one file for the included placement of a shared photograph');
  } finally { f.session.clear(); }
});

test('standalone GML scopes select 2, 3 or 5 placements from captured FOTO choices', async () => {
  const names = ['keep.png', 'transfer.png', 'exclude.png', 'include.png', 'not-selected.png'];
  const f = await deliveryFixture({ names, points: names.slice(0, 3).map((name) => ({ hyperlink: `h:1(link:"Attachments\\${name}") ` })) });
  try {
    const id = (name) => f.photos().find((photo) => photo.originalFilename === name).id;
    const set = (name, intent) => assert(f.session.setDeliveryIntent(f.layerId, [id(name)], intent).ok);
    set('transfer.png', 'transfer');
    set('exclude.png', 'exclude');
    assert(f.session.setCombinedDeliveryInclusion(f.layerId, [id('include.png')], true).ok);
    const before = f.session.getPhotoDeliverySnapshot(f.layerId);
    for (const [photoScope, expected, gmi, excluded] of [
      [undefined, ['transfer.png', 'include.png'], 0, 0],
      [DELIVERY_PHOTO_SCOPES.EXCEPT_EXCLUDED, ['transfer.png', 'include.png', 'keep.png'], 1, 0],
      [DELIVERY_PHOTO_SCOPES.ALL, names, 1, 2],
    ]) {
      const snapshot = f.capture('photos-only', { photoScope });
      assert.equal(snapshot.photoScope, photoScope ?? DELIVERY_PHOTO_SCOPES.GML_ONLY);
      const summary = deliveryPhotoScope(snapshot.deliveryChoices, snapshot.photo, snapshot.photoScope);
      const plan = await f.plan('photos-only', {}, { photoScope });
      ready(plan);
      assert.deepEqual(plan.photoScopeSummary, summary);
      assert.deepEqual(plan.photoPlan.occurrences.map(({ occurrenceId }) => occurrenceId).sort(), expected.map(id).sort());
      assert.deepEqual(summary.placed, { photos: expected.length, placements: expected.length });
      assert.deepEqual(summary.gmiIncluded, { photos: gmi, placements: gmi });
      assert.deepEqual(summary.excludedIncluded, { photos: excluded, placements: excluded });
      assert.equal(plan.photoPlan.counts.uniqueImages, expected.length);
      assert.equal(plan.attachments.length, expected.length);
    }
    assert.equal(f.session.getPhotoDeliverySnapshot(f.layerId).stateKey, before.stateKey);
    assert.equal(f.session.getLayerDelivery(f.layerId).byPhotoId[id('exclude.png')].status, 'exclude');
    assert.equal(f.session.getLayerDelivery(f.layerId).byPhotoId[id('not-selected.png')].status, 'not-selected');
    assert.throws(() => f.capture('photos-only', { photoScope: 'invalid' }), { code: 'invalid-mode' });
    assert.equal(f.capture('combined', { photoScope: 'invalid' }).photoScope, undefined);
    assert.equal((await f.plan('combined', {}, { photoScope: 'invalid' })).photoScope, undefined);

    f.session.reconcileLoadedGmiBindings(() => false);
    for (const photoScope of [DELIVERY_PHOTO_SCOPES.GML_ONLY, DELIVERY_PHOTO_SCOPES.EXCEPT_EXCLUDED]) {
      const plan = await f.plan('photos-only', {}, { photoScope });
      await blocked(plan, 'unresolved-decisions');
      assert(plan.errors.some(({ photoId }) => photoId === id('exclude.png')));
    }
    const all = await f.plan('photos-only', {}, { photoScope: DELIVERY_PHOTO_SCOPES.ALL });
    ready(all);
    assert.equal(all.counts.features, 5);
  } finally { f.session.clear(); }
});

test('standalone layer scopes unplaced occurrences and becomes stale after a FOTO choice changes', async () => {
  const f = await exportFixture({ names: ['placed.png', 'unplaced.png'], unplaced: true });
  try {
    const [placed, unplaced] = f.ids;
    assert(f.session.applyPhotoEdits(f.session.beginPhotoEdits(f.layerId), [{ photoId: placed,
      position: { crs: 'EPSG:4326', latitude: 59.9, longitude: 10.7 } }]).ok);
    assert(f.session.setCombinedDeliveryInclusion(f.layerId, [unplaced], true).ok);
    const snapshot = captureDeliverySnapshot({ mode: 'photos-only', photoSession: f.session, photoLayerId: f.layerId });
    const plan = await buildDeliveryPlan(snapshot);
    ready(plan);
    assert.deepEqual(plan.photoScopeSummary.placed, { photos: 1, placements: 1 });
    assert.equal(plan.photoPlan.counts.uniqueImages, 2);
    assert.deepEqual(plan.photoPlan.excluded, [{ occurrenceId: unplaced, reason: 'unplaced' }]);
    assert.equal(plan.attachments.length, 1);
    assert(f.session.setCombinedDeliveryInclusion(f.layerId, [placed], false).ok);
    assert.equal(snapshot.isLive(), false);
    await assert.rejects(buildDeliveryPackage(plan), { code: 'stale-plan' });
    await blocked(await buildDeliveryPlan(snapshot), 'stale-plan');
  } finally { f.session.clear(); }
});

test('standalone GML fails closed when exported placement IDs do not match the expected set', async () => {
  const f = await exportFixture();
  try {
    const photos = f.session.getLayerPhotos(f.layerId);
    const photoSession = { ...f.session, getLayerPhotos: () => [photos[0], photos[0]] };
    const snapshot = captureDeliverySnapshot({ mode: 'photos-only', photoSession, photoLayerId: f.layerId });
    await blocked(await buildDeliveryPlan(snapshot), 'photo-scope-mismatch');
  } finally { f.session.clear(); }
});

test('GMI retains FOTO adjustments in the workspace and names the affected placement in Kontroll and the report', async () => {
  const f = await deliveryFixture({ direction: 123 });
  try {
    const adjusted = f.transfer(0);
    const excluded = f.transfer(1);
    assert(f.session.setDeliveryIntent(f.layerId, [excluded.id], 'exclude').ok);
    const gmiOnly = await f.plan('gmi-only');
    ready(gmiOnly);
    assert.deepEqual(getDeliveryGmiBytes(gmiOnly), f.bytes);
    assert.equal(getDeliveryGml(gmiOnly), null);
    assert.deepEqual(gmiOnly.photoDelivery.omittedChoices.gml, { photos: 1, placements: 1 });
    assert.equal(gmiOnly.warnings.filter(({ code }) => code === 'adjusted-photo-gmi').length, 2);
    assert.equal((await f.plan()).warnings.some(({ code }) => code === 'adjusted-photo-gmi'), false);

    assert(f.session.setDeliveryIntent(f.layerId, [adjusted.id], 'keep-link').ok);
    const combined = await f.plan();
    ready(combined);
    const warnings = deliveryDiagnostics(combined).warnings.filter(({ code }) => code === 'adjusted-photo-gmi');
    assert.equal(warnings.length, 1);
    assert.equal(warnings[0].photoId, adjusted.id);
    assert.match(warnings[0].objectLabel, /Punkt 1/);
    assert(deliveryReport({ plan: combined }).includes(warnings[0].text));
    assert(f.session.setDeliveryIntent(f.layerId, [adjusted.id], 'transfer').ok);
    const saved = f.session.getPhoto(adjusted.id);
    assert.equal(saved.spatial.current, adjusted.spatial.current);
    assert.equal(saved.direction.current, adjusted.direction.current);
    const gml = await f.plan();
    ready(gml);
    assert.deepEqual(gml.photoPlan.occurrences[0].current.position, adjusted.spatial.current.position);
    assert.equal(gml.photoPlan.occurrences[0].direction.degrees, 123);
  } finally { f.session.clear(); }
});

test('Kun GMI without a selected FOTO layer reviews omissions from every layer bound to the exact input', async (t) => {
  const f = await deliveryFixture();
  t.after(() => { f.session.clear(); f.registry.clear(); });
  const movedToGml = f.transfer(0);
  const review = () => f.plan('gmi-only', {}, { photoLayerId: '' });
  const first = await review();
  ready(first);
  assert.deepEqual(first.photoDelivery.omittedChoices.gml, { photos: 1, placements: 1 });

  const asset = f.session.getAssetFile(movedToGml.assetId);
  f.session.beginImport();
  f.session.importFiles([new File([asset], asset.name, { type: asset.type })]);
  const second = f.session.createLayer();
  // The synthetic EXIF reader can still publish its accepted default direction.
  while (f.session.getLayerPhotos(second.id).some((photo) => photo.spatial.exifRead.state === 'pending')) {
    await new Promise((resolve) => setImmediate(resolve));
  }
  const ticket = f.session.beginSourceWorkflow(second.id), input = f.sources.begin('survey');
  assert(await f.session.stageLayerSource(second.id, { binding: input.binding, read: () => f.sources.read(input),
    isLive: () => f.sources.isLive(input.binding) }, 'gmi'));
  assert(saveStagedSource(f.session, ticket, f.session.getSnapshot().sourceReviews[second.id]).ok);
  f.session.endSourceWorkflow(ticket);
  assert.equal(first.isLive(), false);
  const other = f.session.getLayerPhotos(second.id).find((photo) => photo.occurrence);
  assert(f.session.setDeliveryIntent(second.id, [other.id], 'exclude').ok);
  const both = await review();
  ready(both);
  assert.deepEqual(getDeliveryGmiBytes(both), f.bytes);
  assert.deepEqual(both.photoDelivery.omittedChoices.gml, { photos: 1, placements: 1 });
  assert.deepEqual(both.photoDelivery.omittedChoices.excluded, { photos: 1, placements: 1 });
  assert.match(deliveryReport({ plan: both }), /1 bilde har valget «Ikke med i leveransen»/);
  assert.match(deliveryReport({ plan: both }), /1 bilde er valgt for overføring fra GMI til GML/);
  assert(f.session.setDeliveryIntent(second.id, [other.id], 'keep-link').ok);
  assert.equal(both.isLive(), false);
  assert(f.session.setDeliveryIntent(second.id, [other.id], 'exclude').ok);
  assert.throws(() => getDeliveryGmiBytes(both), { code: 'stale-plan' });
});

test('Kun GML rejects a reviewed package after its omitted Rettinger history changes', async (t) => {
  const f = await deliveryFixture();
  t.after(() => { f.session.clear(); f.registry.clear(); });
  f.transfer(0);
  const reviewed = await f.plan('photos-only');
  ready(reviewed);
  f.stage();
  assert.equal(reviewed.isLive(), false);
  await assert.rejects(buildDeliveryPackage(reviewed), { code: 'stale-plan' });
  assert(f.registry.undo(f.handle).ok);
  assert.equal(reviewed.isLive(), false);
  ready(await f.plan('photos-only'));
});

test('C/D: corrections require explicit split exclusion; combined uses the same correction bytes', async () => {
  const f = await deliveryFixture();
  try {
    f.stage();
    await blocked(await f.plan('split'), 'field-exclusion-required');
    const a = await f.plan('gmi-only'), d = await f.plan(); ready(a); ready(d);
    assert.deepEqual(getDeliveryGmiBytes(a), getDeliveryGmiBytes(d));
    f.transfer();
    const c = await f.plan('split', {}, { includeFieldChanges: false }); ready(c);
    const combined = await f.plan(); ready(combined);
    assert.equal(strFromU8(getDeliveryGmiBytes(c)).includes('Corrected synthetic note'), false);
    assert.equal(strFromU8(getDeliveryGmiBytes(combined)).includes('Corrected synthetic note'), true);
    assert.equal(combined.gmiSummary.fieldEditCount, 1);
    assert.equal(combined.gmiSummary.verification.hyperlink.removedReferences, 1);
    assert.equal(strFromU8(getDeliveryGmiBytes(combined)).match(/shared.png/g).length, 1);
  } finally { f.session.clear(); }
});

test('combined ZIP: one transferred occurrence, sibling retained, one original attachment; reproducible same-plan bytes', async () => {
  const f = await deliveryFixture();
  try {
    const originalSession = f.registry.getSession(f.handle).session, originalPhotos = JSON.stringify(f.photos());
    const transferred = f.transfer(); f.stage();
    const staged = f.registry.getSession(f.handle).session;
    const p = await f.plan(); ready(p);
    const entries = await archive(p);
    assert.deepEqual(Object.keys(entries), [p.naming.gmiFilename, p.naming.gmlFilename, 'Attachments/shared.png']);
    assert.deepEqual(entries[p.naming.gmiFilename], getDeliveryGmiBytes(p));
    assert.equal(strFromU8(entries[p.naming.gmlFilename]), serializePhotoExport(p.photoPlan));
    assert.equal(p.photoPlan.occurrences[0].occurrenceId, transferred.id);
    assert.equal(p.counts.features, 1); assert.equal(p.counts.transferredOccurrences, 1);
    assert.deepEqual(entries['Attachments/shared.png'], new Uint8Array(await f.session.getAssetFile(transferred.assetId).arrayBuffer()));
    assert.deepEqual(await (await buildDeliveryPackage(p)).arrayBuffer(), await (await buildDeliveryPackage(p)).arrayBuffer());
    const copy = getDeliveryGmiBytes(p); copy.fill(0);
    assert.notDeepEqual(getDeliveryGmiBytes(p), copy);
    assert.deepEqual(new Uint8Array(await f.file.arrayBuffer()), f.bytes);
    assert.deepEqual(getGmiSourceBytes(originalSession.document), f.bytes);
    assert.equal(f.registry.getSession(f.handle).session, staged);
    assert.equal(JSON.stringify(f.photos()), originalPhotos, 'delivery intent is separate from photo records; exports do not mutate records');
    const output = strFromU8(getDeliveryGmiBytes(p));
    const original = strFromU8(f.bytes);
    assert.equal(output, original.replace('h:1(link:"Attachments\\shared.png") ', '').replace('Punkt 1', 'Corrected synthetic note'));
  } finally { f.session.clear(); }
});

test('each transfer maps to a separate GML record even for a shared photograph', async () => {
  const f = await deliveryFixture();
  try {
    f.transfer(0); f.transfer(1);
    const p = await f.plan(); ready(p);
    assert.equal(p.counts.features, 2); assert.equal(p.attachments.length, 1);
    assert(!strFromU8(getDeliveryGmiBytes(p)).includes('shared.png'));
    assert.notEqual(p.photoPlan.occurrences[0].guid, p.photoPlan.occurrences[1].guid);
  } finally { f.session.clear(); }
});

test('pipe midpoint transfer exports only the selected line occurrence and patches only its GMI hyperlink', async () => {
  const shared = 'h:1(link:"Attachments\\shared.png") ';
  const other = 'h:1(link:"Attachments\\only.png" sign:"Syntetisk") ';
  const points = [{ hyperlink: shared }];
  const lines = [
    { hyperlink: other + 'h:2(link:"Attachments\\shared.png") ', merknad: 'Rør i grøft' },
    { hyperlink: shared },
  ];
  const f = await deliveryFixture({ points, lines, unplaced: true });
  const configuration = { profile: 'legacy2019' };
  try {
    const pipe = f.photos().find((photo) => photo.originalFilename === 'shared.png'
      && photo.occurrence.object.geometryScope === 'line' && photo.occurrence.object.sourceIndex === 0);
    const siblings = f.photos().filter((photo) => photo.assetId === pipe.assetId && photo.id !== pipe.id);
    assert.deepEqual(siblings.map((photo) => photo.occurrence.object.geometryScope).sort(), ['line', 'point']);
    assert(f.session.setDeliveryIntent(f.layerId, [pipe.id], 'transfer').ok);
    await blocked(await f.plan('combined', configuration), 'selected-photo-not-exported');

    const ticket = f.session.beginSourceWorkflow(f.layerId);
    const positionPlan = f.session.reviewSourceWorkflowPositions(ticket);
    const requests = positionPlan.rows.map((row) => ({ photoId: row.photoId, candidateId: row.options.find((option) => option.kind === 'gmi').id }));
    assert(f.session.commitSourceWorkflow(ticket, { plan: positionPlan, requests }).ok);
    f.session.endSourceWorkflow(ticket);
    assert(isEstimatedPipePosition(f.session.getPhoto(pipe.id).spatial.current));
    assert(f.session.setCaptureMetadata(f.layerId, [pipe.id], 'captureTime', null).ok);
    const missingTime = await f.plan('combined', configuration);
    await blocked(missingTime, 'capture-time-required');
    assert.throws(() => getDeliveryGml(missingTime), { code: 'blocked-plan' });
    assert(f.session.setCaptureMetadata(f.layerId, [pipe.id], 'captureTime', '2026-05-12T14:33:02').ok);

    const standalone = await f.plan('photos-only', configuration, { photoScope: DELIVERY_PHOTO_SCOPES.ALL });
    ready(standalone);
    assert.equal(standalone.counts.features, 4, 'Kun GML uses its independent scope');
    assert.equal(getDeliveryGmiBytes(standalone), null);
    f.stage();
    await blocked(await f.plan('split', configuration), 'field-exclusion-required');
    const split = await f.plan('split', configuration, { includeFieldChanges: false });
    const combined = await f.plan('combined', configuration);
    const revisedLines = [{ ...lines[0], hyperlink: other }, lines[1]];
    const expected = [
      latin1Bytes(buildGmiText({ points, lines: revisedLines })),
      latin1Bytes(buildGmiText({ points: [{ ...points[0], merknad: 'Corrected synthetic note' }], lines: revisedLines })),
    ];
    for (const [index, plan] of [split, combined].entries()) {
      ready(plan);
      const entries = await archive(plan);
      assert.deepEqual(entries[plan.naming.gmiFilename], expected[index], 'all non-target GMI bytes are preserved');
      const xml = strFromU8(entries[plan.naming.gmlFilename]);
      assert(validateDeliveryGml(xml, plan.photoPlan));
      assert.match(xml, /<gml:pos>581943\.500 6566008\.500<\/gml:pos>/);
      assert.match(xml, /2026-05-12T14:33:02/);
      assert.deepEqual(plan.photoPlan.occurrences.map((row) => row.occurrenceId), [pipe.id]);
      assert(plan.warnings.some((row) => row.code === 'estimated-pipe-position'));
      assert.deepEqual(Object.keys(entries).filter((name) => name.startsWith('Attachments/')).sort(), ['Attachments/only.png', 'Attachments/shared.png']);
      assert.deepEqual(entries['Attachments/shared.png'], new Uint8Array(await f.session.getAssetFile(pipe.assetId).arrayBuffer()));
    }
    assert(f.session.setDeliveryIntent(f.layerId, [pipe.id], 'keep-link').ok);
    assert.throws(() => getDeliveryGmiBytes(combined), { code: 'stale-plan' });
    const restored = await f.plan('split', configuration, { includeFieldChanges: false });
    ready(restored);
    assert.equal(getDeliveryGml(restored), null);
    assert.deepEqual(getDeliveryGmiBytes(restored), f.bytes);
    assert.deepEqual(getGmiSourceBytes(f.registry.getSession(f.handle).session.document), f.bytes);
    assert.deepEqual(new Uint8Array(await f.file.arrayBuffer()), f.bytes);
  } finally { f.session.clear(); }
});

test('explicit unlinked inclusion is exported; unrelated photos excluded; no selections omits GML', async () => {
  const f = await deliveryFixture();
  try {
    const empty = await f.plan(); ready(empty);
    assert.equal(getDeliveryGml(empty), null); assert.deepEqual(getDeliveryGmiBytes(empty), f.bytes);
    const unlinked = f.photos().find((item) => !item.occurrence);
    assert(f.session.setCombinedDeliveryInclusion(f.layerId, [unlinked.id], true).ok);
    const p = await f.plan(); ready(p);
    assert.equal(p.counts.features, 1); assert.equal(p.attachments.length, 2);
    assert.equal(p.photoPlan.occurrences[0].occurrenceId, unlinked.id);
  } finally { f.session.clear(); }
});

test('unplaced selections and missing required direction/metadata block removal', async () => {
  for (const options of [{ unplaced: true }, { direction: null }, { time: null }]) {
    const f = await deliveryFixture({ ...options, points: [{ hyperlink: '' }] });
    try {
      const photo = f.photos()[0];
      assert(f.session.setCombinedDeliveryInclusion(f.layerId, [photo.id], true).ok);
      await blocked(await f.plan('combined', { profile: 'legacy2019' }));
      assert.deepEqual(new Uint8Array(await f.file.arrayBuffer()), f.bytes);
    } finally { f.session.clear(); }
  }
});

test('unplaced transfer blocks rather than silently retaining or deleting its reference', async () => {
  const f = await deliveryFixture({ unplaced: true });
  try {
    f.transfer(); const snapshot = f.capture();
    assert.equal(snapshot.intent.transfers.length, 1);
    await blocked(await f.plan(), 'selected-photo-not-exported');
    assert.deepEqual(new Uint8Array(await f.file.arrayBuffer()), f.bytes);
  } finally { f.session.clear(); }
});

test('failed additional GML validation blocks M7 authorization and all downloadable output', async () => {
  const f = await deliveryFixture();
  try {
    f.transfer(); const session = f.registry.getSession(f.handle).session;
    const p = await buildDeliveryPlan(f.capture(), {}, { now: () => DATE, validateGml: () => false });
    await blocked(p, 'invalid-gml');
    assert.equal(p.gmiSummary, null);
    assert.equal(f.registry.getSession(f.handle).session, session);
    assert.deepEqual(new Uint8Array(await f.file.arrayBuffer()), f.bytes);
    assert.deepEqual(getGmiSourceBytes(session.document), f.bytes);
  } finally { f.session.clear(); }
});

test('combined requires a live survey binding, not merely a directly imported FOTO GMI', async () => {
  const f = await exportFixture({ repeated: true });
  const survey = await deliveryFixture();
  try {
    const snapshot = captureDeliverySnapshot({ registry: survey.registry, handle: survey.handle,
      photoSession: f.session, photoLayerId: f.layerId });
    await blocked(await buildDeliveryPlan(snapshot, {}, { now: () => DATE }), 'loaded-gmi-binding-required');
  } finally { f.session.clear(); survey.session.clear(); }
});

test('foreign-source transfer decisions block the one-GMI delivery atomically', async () => {
  const f = await deliveryFixture();
  try {
    f.transfer();
    const foreignFile = new File([strFromU8(f.bytes).replace('Punkt 1', 'Foreign synthetic note')], 'foreign-synthetic.gmi');
    const ticket = f.session.beginSourceWorkflow(f.layerId);
    assert(await f.session.stageLayerSource(f.layerId, foreignFile, 'gmi'));
    assert(saveStagedSource(f.session, ticket, f.session.getSnapshot().sourceReviews[f.layerId]).ok);
    f.session.endSourceWorkflow(ticket);
    const foreign = f.photos().find((photo) => photo.occurrence && photo.occurrence.sourceFingerprint !== f.handle.fingerprint);
    assert(foreign);
    assert(f.session.setDeliveryIntent(f.layerId, [foreign.id], 'transfer').ok);
    await blocked(await f.plan(), 'foreign-transfer-source');
    assert.deepEqual(new Uint8Array(await f.file.arrayBuffer()), f.bytes);
  } finally { f.session.clear(); }
});

test('missing/unreadable attachments, retained unresolved refs and unsafe paths block the entire package', async () => {
  for (const path of ['Attachments/missing.png', '../shared.png', 'C:\\Attachments\\shared.png']) {
    const f = await deliveryFixture({ points: [{ hyperlink: `h:1(link:"${path}") ` }] });
    try { await blocked(await f.plan()); } finally { f.session.clear(); }
  }
  for (const transfer of [false, true]) {
    const f = await deliveryFixture();
    try {
      if (transfer) f.transfer();
      const photo = f.photos()[0], file = f.session.getAssetFile(photo.assetId);
      file.arrayBuffer = async () => { throw new Error('synthetic unreadable'); };
      await blocked(await f.plan());
    } finally { f.session.clear(); }
  }
});

test('a declared file with an empty/partial read cannot enter the delivery', async () => {
  const f = await deliveryFixture();
  try {
    f.transfer();
    f.session.getAssetFile(f.photos()[0].assetId).arrayBuffer = async () => new Uint8Array([1]).buffer;
    await blocked(await f.plan(), 'attachment-size-mismatch');
  } finally { f.session.clear(); }
});

test('Norwegian attachment names survive ZIP UTF-8 entry flags and exact GML paths', async () => {
  const f = await deliveryFixture({ names: ['Grøft æ.png'], points: [{ hyperlink: 'h:1(link:"Attachments\\Grøft æ.png") ' }] });
  try {
    f.transfer(); const p = await f.plan(); ready(p);
    const bytes = new Uint8Array(await (await buildDeliveryPackage(p)).arrayBuffer());
    const entries = unzipSync(bytes);
    assert(entries['Attachments/Grøft æ.png']);
    assert(getDeliveryGml(p).includes('Attachments\\Grøft æ.png'));
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let found = false;
    for (let offset = 0; offset + 46 < bytes.length; offset++) {
      if (view.getUint32(offset, true) !== 0x02014b50) continue;
      const length = view.getUint16(offset + 28, true);
      const name = new TextDecoder().decode(bytes.subarray(offset + 46, offset + 46 + length));
      if (name === 'Attachments/Grøft æ.png') { assert(view.getUint16(offset + 8, true) & 0x800); found = true; }
    }
    assert(found);
  } finally { f.session.clear(); }
});

test('collision with retained name reserves exact GMI path and deterministically renames GML-only original', async () => {
  const f = await deliveryFixture({ names: ['other?.png', 'other_.png'],
    points: [{ hyperlink: 'h:1(link:"Attachments\\other_.png") ' }] });
  try {
    // A safe original can sanitize to the reserved filename.
    const unlinked = f.photos().find((item) => !item.occurrence);
    f.session.setCombinedDeliveryInclusion(f.layerId, [unlinked.id], true);
    const p = await f.plan(); ready(p);
    assert.equal(p.attachments.find((item) => item.retained).path, 'Attachments/other_.png');
    const renamed = p.attachments.find((item) => !item.retained);
    assert.match(renamed.path, /^Attachments\/other_--[a-f0-9]{12}\.png$/);
    const entries = await archive(p);
    assert.equal(Object.keys(entries).length, 4);
    assert(getDeliveryGml(p).includes(renamed.path.replaceAll('/', '\\')));
    const again = await f.plan(); ready(again);
    assert.deepEqual(again.attachments, p.attachments);
  } finally { f.session.clear(); }
});

test('GML-only collisions: case-fold and Unicode normalization resolve deterministically in either input order', async () => {
  const assets = ['same.png', 'SAME.PNG', 'caf\u00e9.png', 'cafe\u0301.png'].map((originalFilename, index) => ({ assetId: `id-${index}`, originalFilename }));
  const forward = await planAttachmentNames(assets, { reserved: ['SAME.png'] });
  const reversed = await planAttachmentNames([...assets].reverse(), { reserved: ['same.PNG'] });
  assert.deepEqual([...reversed].reverse(), forward);
  assert.equal(new Set(forward.map((item) => item.filename.normalize('NFC').toLowerCase())).size, 4);
  assert(forward.every((item) => item.renamed));
});

test('full package resolves collisions between two GML-only files with matching case-folded names', async () => {
  const f = await deliveryFixture({ names: ['shared.png', 'same.png', 'SAME.PNG'] });
  try {
    const ids = f.photos().filter((item) => !item.occurrence).map((item) => item.id);
    assert(f.session.setCombinedDeliveryInclusion(f.layerId, ids, true).ok);
    const p = await f.plan(); ready(p);
    const entries = await archive(p);
    assert.equal(p.counts.features, 2); assert.equal(Object.keys(entries).length, 5);
    assert.equal(p.attachments.filter((item) => item.renamed).length, 2);
    for (const item of p.photoPlan.attachments) assert(getDeliveryGml(p).includes(item.path.replaceAll('/', '\\')));
  } finally { f.session.clear(); }
});

test('reserved aliases with case collisions block; safe deeper paths are preserved', async () => {
  for (const paths of [['Attachments/shared.png', 'Attachments/SHARED.PNG']]) {
    const f = await deliveryFixture({ names: [paths[0].split('/').at(-1)],
      points: paths.map((path) => ({ hyperlink: `h:1(link:"${path}") ` })) });
    try { await blocked(await f.plan(), 'reserved-path-collision'); } finally { f.session.clear(); }
  }
  const f = await deliveryFixture({ points: [{ hyperlink: 'h:1(link:"Photos\\deep\\shared.png") ' }] });
  try {
    const p = await f.plan(); ready(p);
    assert.deepEqual(Object.keys(await archive(p)), [p.naming.gmiFilename, 'Photos/deep/shared.png']);
    assert(p.warnings.some((item) => item.code === 'retained-path-outside-attachments'));
  } finally { f.session.clear(); }
});

test('GML well-formedness, IDs, records, geometry and links are independently checked', async () => {
  const f = await deliveryFixture();
  try {
    f.transfer(); const p = await f.plan(); ready(p);
    const xml = getDeliveryGml(p);
    assert(validateDeliveryGml(xml, p.photoPlan));
    for (const changed of [xml.replace('</app:Skråfoto>', ''), xml.replace('Attachments\\shared.png', 'Attachments\\wrong.png'),
      xml.replace(p.photoPlan.occurrences[0].featureId, 'wrong-id'), xml.replace('<gml:pos srsDimension="3">', '<gml:pos srsDimension="3">0 ')]) {
      assert.equal(validateDeliveryGml(changed, p.photoPlan), false);
    }
  } finally { f.session.clear(); }
});

test('stale intent, metadata, position, Rettinger state, source unload and source bytes refuse download', async () => {
  const changes = [
    (f) => f.session.setDeliveryIntent(f.layerId, [f.photos().find((item) => item.occurrence).id], 'keep-link'),
    (f) => f.session.setCaptureMetadata(f.layerId, [f.photos()[0].id], 'captureTime', '2026-01-01T12:00:00'),
    (f) => f.session.applyPhotoEdits(f.session.beginPhotoEdits(f.layerId), [{ photoId: f.photos()[0].id, position: { crs: 'EPSG:4326', longitude: 11, latitude: 60 } }]),
    (f) => f.stage(),
    (f) => { delete f.layers.survey; },
    (f) => { f.file.arrayBuffer = async () => new Uint8Array([0]).buffer; },
    (f) => { f.session.getAssetFile(f.photos()[0].assetId).arrayBuffer = async () => new Uint8Array([0]).buffer; },
  ];
  for (const change of changes) {
    const f = await deliveryFixture();
    try { f.transfer(); const p = await f.plan(); ready(p); change(f); await assert.rejects(buildDeliveryPackage(p)); }
    finally { f.session.clear(); }
  }
});

test('reset during attachment read refuses late package; forged plans and stale snapshots fail closed', async () => {
  const f = await deliveryFixture();
  try {
    f.transfer(); const p = await f.plan(); ready(p);
    await assert.rejects(buildDeliveryPackage({ ...p }), { code: 'blocked-plan' });
    const file = f.session.getAssetFile(f.photos()[0].assetId), read = file.arrayBuffer.bind(file);
    let release;
    file.arrayBuffer = () => new Promise((resolve) => { release = async () => resolve(await read()); });
    const promise = buildDeliveryPackage(p);
    while (!release) await new Promise((resolve) => setImmediate(resolve));
    f.session.clear(); await release();
    await assert.rejects(promise, { code: 'stale-plan' });
  } finally { f.session.clear(); }
});


test('exclusions remove their references in combined/split packages; restore is byte-identical and standalone modes keep their scope', async () => {
  const f = await deliveryFixture();
  try {
    const before = await f.plan(); ready(before);
    const photo = f.photos().find((item) => item.occurrence);
    const photoBytes = await f.session.getAssetFile(photo.assetId).arrayBuffer();
    assert(f.session.setDeliveryIntent(f.layerId, [photo.id], 'exclude').ok);
    for (const mode of ['combined', 'split']) {
      const excluded = await f.plan(mode); ready(excluded);
      assert.equal(excluded.counts.excludedReferences, 1);
      assert.equal(excluded.counts.partialAssets, 1);
      assert.equal(strFromU8(getDeliveryGmiBytes(excluded)).match(/shared.png/g).length, 1);
      assert.equal(excluded.counts.features, 0);
      assert.equal(excluded.attachments.length, 1);
      assert(await buildDeliveryPackage(excluded));
    }
    ready(await f.plan('gmi-only')); ready(await f.plan('photos-only', {}, { photoScope: DELIVERY_PHOTO_SCOPES.ALL }));
    assert.deepEqual(new Uint8Array(await f.file.arrayBuffer()), f.bytes);
    assert.deepEqual(await f.session.getAssetFile(photo.assetId).arrayBuffer(), photoBytes);
    f.session.setDeliveryIntent(f.layerId, [photo.id], 'keep-link');
    const restored = await f.plan(); ready(restored);
    assert.deepEqual(getDeliveryGmiBytes(restored), f.bytes);
    assert.deepEqual(getDeliveryGmiBytes(restored), getDeliveryGmiBytes(await f.plan()));
  } finally { f.session.clear(); }
});

test('every checkbox combination keeps one basename for GMI, GML, ZIP and the separate report', async () => {
  const f = await deliveryFixture();
  try {
    f.transfer();
    const descriptive = '20261110 Grøft nord, sone 4 (Æ)';
    for (const [filenameTimestamp, revision, basename] of [
      [true, 'rev02', `20261113-1212-${descriptive}_rev02`],
      [true, '', `20261113-1212-${descriptive}`],
      [false, 'rev02', `${descriptive}_rev02`],
      [false, '', descriptive],
    ]) {
      const p = await f.plan('combined', { label: descriptive, filenameTimestamp, revision }); ready(p);
      assert.equal(p.naming.basename, basename);
      assert.equal(p.filename, `${basename}.zip`);
      assert.equal(p.naming.gmiFilename, `${basename}.gmi`);
      assert.equal(p.naming.reportFilename, `${basename}-leveranserapport.txt`);
      assert.equal(p.photoPlan.naming.gmlFilename, `${basename}.gml`);
      assert.equal(p.photoPlan.naming.basename, basename);
      const zip = new Uint8Array(await (await buildDeliveryPackage(p)).arrayBuffer());
      const entries = unzipSync(zip);
      assert(`${basename}.gmi` in entries); assert(`${basename}.gml` in entries);
      assert.deepEqual(entries[`${basename}.gmi`], getDeliveryGmiBytes(p), 'the ZIP carries exactly the planned GMI bytes');
      // Non-ASCII entry names are flagged UTF-8 (general-purpose bit 11) in their local headers.
      const name = new TextEncoder().encode(`${basename}.gmi`);
      const at = zip.findIndex((_, i) => zip[i] === 0x50 && zip[i + 1] === 0x4b && zip[i + 2] === 3 && zip[i + 3] === 4
        && name.every((byte, k) => zip[i + 30 + k] === byte));
      assert(at >= 0, 'local header found');
      assert.equal(zip[at + 7] & 0x08, 0x08, 'UTF-8 flag (bit 11)');
      assert(deliveryReport({ plan: p, fieldCount: 0 }).includes(`${basename}.zip`));
    }
    await assert.rejects(f.plan('combined', { label: '', filenameTimestamp: false, revision: '' }), { code: 'filename-empty' });
    await assert.rejects(f.plan('combined', { label: 'CON', filenameTimestamp: false }), { code: 'filename-reserved' });
    await assert.rejects(f.plan('gmi-only', { label: 'x'.repeat(300) }), { code: 'filename-too-long' });
    await assert.rejects(f.plan('photos-only', { label: '...', filenameTimestamp: false }), { code: 'filename-empty' });
  } finally { f.session.clear(); }
});

test('Kun GMI: the downloaded name and payload share the basename, and a no-op stays byte-identical', async () => {
  const f = await deliveryFixture();
  try {
    for (const [filenameTimestamp, revision, basename] of [[true, 'rev03', '20261113-1212-Ledninger Nord_rev03'], [false, '', 'Ledninger Nord']]) {
      const p = await f.plan('gmi-only', { label: 'Ledninger Nord', filenameTimestamp, revision }); ready(p);
      assert.equal(p.filename, `${basename}.gmi`);
      assert.equal(p.naming.reportFilename, `${basename}-leveranserapport.txt`);
      assert.deepEqual(getDeliveryGmiBytes(p), f.bytes);
    }
    const direct = await buildGmiFieldExport(f.registry, f.handle, { date: DATE, descriptive: 'Ledninger Nord', revision: 'rev03' });
    assert.equal(direct.filename, '20261113-1212-Ledninger Nord_rev03.gmi');
    const refused = await buildGmiFieldExport(f.registry, f.handle, { date: DATE, descriptive: '', timestamp: false });
    assert.equal(refused.ok, false); assert.equal(refused.code, 'filename-empty');
  } finally { f.session.clear(); }
});
