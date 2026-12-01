import assert from 'node:assert/strict';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { DATE, cell, transferFixture, w } from './helpers/photoHyperlinkTransferFixtures.mjs';
import { syntheticContext } from './helpers/photoExportFixtures.mjs';
import { buildDeliveryGmiProposal, captureDeliverySnapshot } from '../src/lib/delivery/index.mjs';
import { effectiveGmiProposalOptions, resolveEffectiveGmiDataset, syncEffectiveGmiProposalConfigs,
  watchEffectiveGmiProposal } from '../src/lib/delivery/effectiveGmiProposal.mjs';
import { createGmiObjectCorrection, validateGmiDataset } from '../src/lib/gmi-edit/index.mjs';
import { bindPhotoGmiCorrectionView } from '../src/lib/photos/photoGmiCorrectionView.mjs';
import { bindPhotoHyperlinkTransferGuard } from '../src/lib/photos/photoHyperlinkTransferScope.mjs';
import { validatorInspectionLayer } from '../src/lib/gmiValidatorEditing.mjs';
import { getDatasetRevision } from '../src/lib/validation-v2/datasetRevision.js';

const names = ['synt-a.png', 'synt-b.png', 'synt-c.png'];
const config = { profile: 'gemini-legacy2019', crs: 'EPSG:25832', context: syntheticContext };
const fixture = (tema, options) => transferFixture([
  { number: 91, fcode: tema, hyperlink: cell(...names.map((name, index) => w(index + 1, name))) },
  { number: 92, fcode: 'KUM', hyperlink: '' },
], { names, ...options });
const linkFails = (dataset) => validateGmiDataset(dataset, { layerId: 'survey', referenceDate: '2026-11-30' }).ruleResults
  .find(({ rule }) => rule.ruleId === 'innmaling.point.attachment-link.policy').findings
  .some(({ state, objectRef }) => state === 'FAIL' && objectRef.sourceIndex === 0);
const photo = (f, name) => f.photos().find(({ originalFilename }) => originalFilename === name);
const choice = (f, names, value) => assert(f.session.setDeliveryIntent(f.layerId, names.map((name) => photo(f, name).id), value).ok);
const watch = (f, options = { configFor: () => config }) => {
  const states = [];
  const stop = watchEffectiveGmiProposal({ ...f.owners, session: f.history(),
    ...options, onChange: (state) => states.push(state) });
  const wait = async (status) => {
    for (let retry = 0; retry < 160 && states.at(-1)?.status !== status; retry++) await delay(10);
    const state = states.at(-1);
    assert.equal(state?.status, status, JSON.stringify(state?.errors));
    return state;
  };
  return { states, stop, wait };
};

test('simultaneous consumers and a later remount share the same proof and attachment reads', async (t) => {
  const f = await fixture('LOK', { placeAtGmi: true });
  const file = f.session.getAssetFile(photo(f, names[2]).assetId);
  const read = file.arrayBuffer.bind(file);
  let entered, release, reads = 0;
  const reading = new Promise((resolve) => { entered = resolve; });
  const paused = new Promise((resolve) => { release = resolve; });
  file.arrayBuffer = async () => { reads++; entered(); await paused; return read(); };
  choice(f, [names[0]], 'exclude');
  const first = watch(f);
  t.after(() => { release(); first.stop(); f.registry.clear(); f.session.clear(); });
  await reading;
  const second = watch(f);
  t.after(second.stop);
  assert.equal(first.states[0], second.states[0]);
  first.stop();
  second.stop();
  const third = watch(f);
  t.after(third.stop);
  assert.equal(third.states[0], second.states[0]);
  release();
  const proof = await third.wait('verified');
  third.stop();
  const remounted = watch(f);
  t.after(remounted.stop);
  assert.deepEqual(remounted.states, [proof]);
  assert.equal(reads, 1);
  const session = f.history();
  assert.equal(resolveEffectiveGmiDataset(proof.basis, f.registry, f.handle, session), proof.dataset);
  delete f.layers.survey;
  f.registry.reconcile();
  assert.equal(remounted.states.at(-1), null);
  assert.equal(resolveEffectiveGmiDataset(proof.basis, f.registry, f.handle, session), null);
});

test('committed configuration invalidates only when the selected delivery consumes the changed settings', async (t) => {
  const f = await fixture('LOK', { placeAtGmi: true });
  t.after(() => { f.registry.clear(); f.session.clear(); });
  const surveyId = f.handle.layerId;
  const configs = (settings) => new Map([[f.layerId, { ...config, deliverySurveyId: surveyId, ...settings }]]);
  const observation = watch(f, effectiveGmiProposalOptions(configs(), surveyId));
  t.after(observation.stop);
  choice(f, [names[0]], 'exclude');
  const exclusion = await observation.wait('verified');
  syncEffectiveGmiProposalConfigs(f.registry, configs({ profile: 'asbuilt52', context: {} }));
  assert.equal(observation.states.at(-1), exclusion);
  assert(f.session.applyPhotoEdits(f.session.beginPhotoEdits(f.layerId), [{ photoId: photo(f, names[0]).id, degrees: 0 }]).ok);
  syncEffectiveGmiProposalConfigs(f.registry, configs());
  choice(f, [names[0]], 'transfer');
  const transfer = await observation.wait('verified');
  observation.stop();
  const renamed = configs({ label: 'Other name', filenameRevision: false, crs: 'EPSG:25833', context: {} });
  renamed.set('another-photo-layer', { profile: 'legacy2019' });
  syncEffectiveGmiProposalConfigs(f.registry, renamed);
  const remounted = watch(f, effectiveGmiProposalOptions(renamed, surveyId));
  t.after(remounted.stop);
  assert.deepEqual(remounted.states, [transfer]);
  syncEffectiveGmiProposalConfigs(f.registry, configs({ profile: 'asbuilt52', context: {} }));
  assert(!transfer.isLive());
  assert((await remounted.wait('blocked')).errors.some(({ code }) => code === 'invalid-context'));
  syncEffectiveGmiProposalConfigs(f.registry, configs());
  assert.notEqual(await remounted.wait('verified'), transfer);
  assert(!transfer.isLive());
});

for (const tema of ['LOK', 'TOP']) {
  test(tema + ': verified proposal follows three exact FOTO choices and invalidates exact-object inspections in both directions', async (t) => {
    const f = await fixture(tema, { placeAtGmi: true });
    choice(f, names, 'keep-link');
    for (const name of names) {
      assert(f.session.applyPhotoEdits(f.session.beginPhotoEdits(f.layerId), [{ photoId: photo(f, name).id, degrees: 0 }]).ok);
    }
    const observation = watch(f);
    t.after(() => { observation.stop(); f.session.clear(); });
    assert.equal(observation.states.at(-1).status, 'corrections');
    const session = f.history(), original = f.layers.survey;
    assert(linkFails(f.registry.proposed(f.handle).dataset));
    choice(f, names, 'transfer');
    const effective = await observation.wait('verified');
    assert.equal(effective.dataset.points[0].attributes.S_HYPERLINK, null);
    assert(!linkFails(effective.dataset));
    assert(linkFails(original.data));
    assert.equal(f.history(), session);
    const inspection = { layerId: 'survey', session, datasetRevision: getDatasetRevision(effective.dataset), effectiveBasis: effective.basis };
    assert.equal(validatorInspectionLayer(f.registry, original, inspection).data, effective.dataset);
    assert.equal(validatorInspectionLayer(f.registry, original, { ...inspection, effectiveBasis: {} }), null);
    choice(f, [names[0]], 'keep-link');
    assert.equal(validatorInspectionLayer(f.registry, original, inspection), null);
    choice(f, [names[1]], 'exclude');
    const mixed = await observation.wait('verified');
    assert.equal(mixed.dataset.points[0].attributes.S_HYPERLINK, w(1, names[0]));
    assert(linkFails(mixed.dataset));
    choice(f, names, 'transfer');
    assert(!linkFails((await observation.wait('verified')).dataset));
    assert.equal(validatorInspectionLayer(f.registry, original, inspection), null, 'an old basis never revives');
    assert.deepEqual(f.registry.originalBytes(f.handle).bytes, f.bytes);
  });
}

test('unplaced GML blocks the whole coordinated proposal including another exclusion; restored placement triggers automatic verification', async (t) => {
  const f = await fixture('LOK');
  const observation = watch(f);
  t.after(() => { observation.stop(); f.session.clear(); });
  choice(f, [names[0]], 'transfer');
  choice(f, names.slice(1), 'exclude');
  const unready = await observation.wait('blocked');
  assert(unready.errors.some((item) => item.code === 'selected-photo-not-exported' && item.filename === names[0]));
  assert(linkFails(f.registry.proposed(f.handle).dataset));
  const target = photo(f, names[0]);
  assert.equal(f.session.acceptCandidates(f.layerId, [{ photoId: target.id, candidateId: 'gmi-position:' + target.occurrence.key }]).length, 1);
  assert(f.session.applyPhotoEdits(f.session.beginPhotoEdits(f.layerId), [{ photoId: target.id, degrees: 0 }]).ok);
  assert(!linkFails((await observation.wait('verified')).dataset));
});

test('a pending proof cannot publish after choices change and return to the same selection', { timeout: 4000 }, async (t) => {
  const f = await fixture('LOK', { placeAtGmi: true });
  const retained = photo(f, names[2]);
  const file = f.session.getAssetFile(retained.assetId);
  const read = file.arrayBuffer.bind(file);
  let entered, release, reads = 0;
  const reading = new Promise((resolve) => { entered = resolve; });
  const paused = new Promise((resolve) => { release = resolve; });
  file.arrayBuffer = async () => {
    if (++reads === 1) { entered(); await paused; }
    return read();
  };
  const observation = watch(f);
  t.after(() => { release(); observation.stop(); f.session.clear(); });
  choice(f, [names[0]], 'exclude');
  await reading;
  choice(f, [names[0]], 'keep-link');
  choice(f, [names[0]], 'exclude');
  const latest = await observation.wait('verified');
  release();
  // The first read resumes after the second operation has issued its proof.
  await delay(35);
  assert.equal(observation.states.at(-1), latest);
  assert.equal(observation.states.filter(({ status }) => status === 'verified').length, 1);
});

test('a draft leaves the proposal current and loss of the bound source cannot silently discard unresolved intent', async (t) => {
  const f = await fixture('LOK', { placeAtGmi: true });
  const observation = watch(f);
  t.after(() => { observation.stop(); f.session.clear(); });
  choice(f, names, 'exclude');
  const current = await observation.wait('verified');
  const draft = f.session.beginSourceWorkflow(f.layerId);
  assert(draft);
  assert(current.isLive());
  assert.equal(observation.states.at(-1), current);
  f.session.endSourceWorkflow(draft);
  assert(f.session.removeGmiSource(f.layerId, f.source().id, { confirmed: true }));
  const state = await observation.wait('blocked');
  assert(state.errors.some(({ code }) => code === 'loaded-gmi-binding-required'));
  assert(!current.isLive());
  assert(linkFails(f.registry.proposed(f.handle).dataset));
  assert.equal(f.photos().length, 3);
});

test('a move plus FOTO removals recomposes from the original through undo, redo and discard', async (t) => {
  const f = await fixture('LOK', { placeAtGmi: true });
  t.after(() => { f.registry.clear(); f.session.clear(); });
  assert(f.commit([f.move(91, names[0], 92)]).ok);
  choice(f, names.slice(1), 'exclude');
  const file = f.session.getAssetFile(photo(f, names[0]).assetId);
  const read = file.arrayBuffer.bind(file);
  let reads = 0;
  file.arrayBuffer = async () => { reads++; return read(); };
  const observer = watch(f);
  t.after(observer.stop);
  const proof = await observer.wait('verified');
  assert(reads > 0);
  const verifiedReads = reads;
  observer.stop();
  const remounted = watch(f);
  t.after(remounted.stop);
  assert.deepEqual(remounted.states, [proof]);
  assert.equal(reads, verifiedReads, 'an unchanged remount does not re-read the moved attachment');
  remounted.stop();
  const compose = () => buildDeliveryGmiProposal(captureDeliverySnapshot(f.owners), config, { now: () => DATE });
  const moved = await compose();
  assert(moved.ok, JSON.stringify(moved.errors));
  assert(!linkFails(moved.dataset));
  assert.equal(moved.dataset.points[1].attributes.S_HYPERLINK, w(1, names[0]));
  assert(f.registry.undo(f.handle).ok);
  assert(!moved.isLive());
  const undone = await compose();
  assert(undone.ok, JSON.stringify(undone.errors));
  assert(linkFails(undone.dataset));
  assert(f.registry.redo(f.handle).ok);
  const redone = await compose();
  assert.equal(redone.gmiFingerprint, moved.gmiFingerprint);
  assert(f.registry.discard(f.handle, f.history().changeSets.at(-1).id).ok);
  assert(!redone.isLive());
  assert.equal((await compose()).gmiFingerprint, undone.gmiFingerprint);
  assert.deepEqual(f.registry.originalBytes(f.handle).bytes, f.bytes);
});

test('FOTO presents verified Rettinger labels and refuses a position confirmation reviewed before a correction', async (t) => {
  const f = await fixture('LOK');
  t.after(() => f.session.clear());
  bindPhotoGmiCorrectionView(f.session, f.registry);
  const ticket = f.session.beginSourceWorkflow(f.layerId);
  const before = f.session.reviewSourceWorkflowPositions(ticket);
  const target = photo(f, names[0]);
  const request = { photoId: target.id, candidateId: 'gmi-position:' + target.occurrence.key };
  const correction = createGmiObjectCorrection(f.history(), { scope: 'point', sourceIndex: 0,
    values: { AnleggsID: 'RETTET-ID' }, mode: 'overwrite', label: 'Synthetic' });
  assert(correction.ok, JSON.stringify(correction.rejections));
  assert(f.registry.stage(f.handle, correction.changeSet).ok);
  assert.equal(f.session.commitSourceWorkflow(ticket, { plan: before, requests: [request] }).error, 'review-changed');
  const revised = f.session.reviewSourceWorkflowPositions(ticket);
  assert.equal(revised.rows.find(({ photoId }) => photoId === target.id).occurrence.object.identifiers.AnleggsID, 'RETTET-ID');
  assert.equal(f.session.projectGmiSource(f.source()).objectsByKey[target.occurrence.objectKey].identifiers.AnleggsID, 'RETTET-ID');
  assert(f.session.commitSourceWorkflow(ticket, { plan: revised, requests: [request] }).ok);
  assert.equal(photo(f, names[0]).occurrence.key, target.occurrence.key);
  assert.equal(photo(f, names[0]).occurrence.object, target.occurrence.object);
});

test('position review uses the verified moved owner and keeps its original position option locked through undo', async (t) => {
  const f = await fixture('LOK');
  t.after(() => f.session.clear());
  bindPhotoGmiCorrectionView(f.session, f.registry);
  bindPhotoHyperlinkTransferGuard(f.session, f.registry);
  const photoId = photo(f, names[0]).id;
  assert(f.commit([f.move(91, names[0], 92)]).ok);
  const ticket = f.session.beginSourceWorkflow(f.layerId);
  const row = () => f.session.reviewSourceWorkflowPositions(ticket).rows.find((item) => item.photoId === photoId);
  assert.equal(row().occurrence.object.parserId, 92);
  assert(row().current);
  assert.equal(row().options.length, 0);
  assert.equal(row().transferLocked, true);
  assert(f.registry.undo(f.handle).ok);
  assert.equal(row().occurrence.object.parserId, 91);
  assert(row().options.some(({ kind }) => kind === 'gmi'));
  assert.equal(f.photos().length, 3);
});
