import assert from 'node:assert/strict';
import test from 'node:test';
import { register } from 'node:module';
import { randomUUID } from 'node:crypto';
import { gmiFile } from './helpers/gmiPhotoFixtures.mjs';
import { photoSession } from '../src/lib/photos/photoSession.mjs';
import { loadedGmiSources } from '../src/lib/photos/loadedGmiSource.mjs';
import { GMIParser } from '../src/lib/parsing/gmiParser.js';
import { decodeGmiBytes } from '../src/lib/parsing/gmiDecoding.js';
import { createGmiPhotoSource } from '../src/lib/photos/gmiPhotoSource.mjs';
import { getWorkspaceLayerEntries } from '../src/lib/layerPresentation.mjs';
import { TEST_CONNECTION } from './fixtures/gemini-wfs/connection.mjs';
import { collection, partialZLine, independentPoint } from './fixtures/gemini-wfs/syntheticProfile.mjs';
register('./esmJsLoader.mjs', import.meta.url);
const { default: useStore } = await import('../src/lib/store.js');
const { geminiSession } = await import('../src/lib/gemini-wfs/geminiSession.mjs');
const { parseNodeXml } = await import('../src/lib/gemini-wfs/nodeXmlParser.mjs');
const tick = () => new Promise((resolve) => setImmediate(resolve));

async function load(filename = 'Synthetic loaded.gmi', photo = 'a.png') {
  const file = gmiFile([{ hyperlink: `h:1(link:"${photo}") ` }], filename);
  const parser = new GMIParser(decodeGmiBytes(new Uint8Array(await file.arrayBuffer())));
  const data = parser.toObject();
  const id = useStore.getState().addLayer({ file: { name: file.name, format: 'GMI' }, data,
    sourceInput: { file, evidence: createGmiPhotoSource(parser) } });
  return { id, data };
}
const begin = (id, target = null) => {
  const ticket = loadedGmiSources.begin(id); assert(ticket);
  return photoSession.beginLoadedGmiImport({ binding: ticket.binding, isLive: loadedGmiSources.isLive,
    read: () => loadedGmiSources.read(ticket) }, target);
};

test('photo names and sidebar order follow source IDs across duplicate names, renames, reorder, append and removal', async (t) => {
  useStore.getState().resetAll();
  t.after(() => useStore.getState().resetAll());
  const { id: a } = await load('SOMBYGGET DEL1.gmi', 'a.png');
  const { id: b } = await load('SOMBYGGET_Munkerekkveien.GMI', 'b.png');
  const { id: c } = await load('SOMBYGGET DEL1.gmi', 'c.png');
  const { id: d } = await load('SOMBYGGET DEL4.gmi', 'd.png');
  const importPhotos = async (sourceId, photo, target) => {
    assert(await begin(sourceId, target));
    photoSession.importFiles([new File(['synthetic'], photo)]);
    const result = photoSession.applyLoadedGmiImport(photoSession.reviewLoadedGmiImport());
    assert(result.ok);
    return result.layer;
  };
  const first = await importPhotos(a, 'a.png');
  const second = await importPhotos(b, 'b.png');
  const third = await importPhotos(c, 'c.png');
  const fourth = await importPhotos(d, 'd.png');
  const additional = await importPhotos(a, 'a.png');
  photoSession.beginImport();
  photoSession.importFiles([new File(['synthetic'], 'independent.png')]);
  const independent = photoSession.createLayer();
  assert.deepEqual([first, second, third, fourth, additional, independent].map(({ name, sourceGmiLayerId }) => [name, sourceGmiLayerId]), [
    ['Bilder – SOMBYGGET DEL1', a], ['Bilder – SOMBYGGET_Munkerekkveien', b], ['Bilder – SOMBYGGET DEL1 (2)', c],
    ['Bilder – SOMBYGGET DEL4', d], ['Bilder – SOMBYGGET DEL1 (3)', a], ['Bilder', null],
  ]);
  const entries = () => {
    const { layers, layerOrder } = useStore.getState();
    return getWorkspaceLayerEntries(layers, layerOrder, photoSession.getSnapshot().photoLayers).map(({ id }) => id);
  };
  assert.deepEqual(entries(), [independent.id, d, fourth.id, c, third.id, b, second.id, a, additional.id, first.id]);
  useStore.getState().moveLayerUp(a);
  assert.deepEqual(useStore.getState().layerOrder, [d, c, a, b]);
  assert.deepEqual(entries(), [independent.id, d, fourth.id, c, third.id, a, additional.id, first.id, b, second.id]);

  assert.equal(photoSession.renameLayer(first.id, '   '), false);
  assert.strictEqual(photoSession.getLayer(first.id), first);
  assert(photoSession.renameLayer(first.id, '  Egne bilder  '));
  assert.strictEqual(photoSession.getLayer(first.id).spatialSources, first.spatialSources);
  useStore.getState().updateLayer(a, { name: 'Nytt GMI-navn' });
  assert.equal(photoSession.getLayer(additional.id).name, additional.name);
  const appended = await importPhotos(a, 'extra.png', first.id);
  assert.equal(appended.name, 'Egne bilder');
  assert.equal(appended.id, first.id);
  assert.equal(appended.sourceGmiLayerId, a);
  assert.equal(appended.assetCount, 2);
  assert(appended.photoIds.includes(first.photoIds[0]));
  assert.equal(photoSession.getFile(first.photoIds[0]).name, 'a.png');
  photoSession.beginImport(first.id);
  photoSession.importFiles([new File(['another original'], 'ordinary-append.png')]);
  const ordinaryAppend = photoSession.appendImport();
  assert.equal(ordinaryAppend.name, 'Egne bilder');
  assert.equal(ordinaryAppend.sourceGmiLayerId, a);
  assert.equal(ordinaryAppend.assetCount, 3);
  assert(photoSession.renameLayer(first.id, 'Bilder fra grøfta'));
  const positionBeforeRemoval = photoSession.getPhoto(first.photoIds[0]).spatial.current;
  useStore.getState().removeLayer(a);
  assert.deepEqual(entries(), [independent.id, additional.id, first.id, d, fourth.id, c, third.id, b, second.id]);
  assert.equal(photoSession.getLayer(first.id).name, 'Bilder fra grøfta');
  assert.equal(photoSession.getLayer(first.id).assetCount, 3);
  assert.strictEqual(photoSession.getPhoto(first.photoIds[0]).spatial.current, positionBeforeRemoval);
  assert(photoSession.getFile(first.photoIds[0]));
});

test('actual survey store captures the original outside persisted data; normal UI changes preserve binding, replacement invalidates draft', async (t) => {
  useStore.getState().resetAll(); t.after(() => useStore.getState().resetAll());
  const { id, data } = await load();
  assert(loadedGmiSources.available(id));
  assert.equal('sourceInput' in useStore.getState().layers[id], false);
  assert.strictEqual(useStore.getState().layers[id].data, data);
  useStore.getState().toggleLayerVisibility(id);
  assert(loadedGmiSources.available(id));
  await begin(id); const [photoId] = photoSession.importFiles([new File(['synthetic'], 'a.png')]).acceptedIds;
  const review = photoSession.reviewLoadedGmiImport();
  useStore.setState((state) => ({ layers: { ...state.layers, [id]: { ...state.layers[id], data: { ...data } } } }));
  assert.equal(loadedGmiSources.available(id), false);
  assert.equal(photoSession.getSnapshot().loadedImport.state, 'error');
  assert.equal(photoSession.getFile(photoId), null);
  assert.equal(photoSession.applyLoadedGmiImport(review).ok, false);
});

test('workspace-wide WFS fetches only survey coverage: loaded-GMI photo import/edit/append/remove generate zero additional requests', async (t) => {
  useStore.getState().resetAll(); t.after(() => useStore.getState().resetAll());
  const previousParser = globalThis.DOMParser;
  globalThis.DOMParser = class { parseFromString(xml) { return parseNodeXml(xml); } };
  t.after(() => { if (previousParser) globalThis.DOMParser = previousParser; else delete globalThis.DOMParser; });
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    const body = JSON.parse(init.body); calls.push(body);
    return new Response(collection([body.featureType === 'lines' ? partialZLine : independentPoint]), { headers: { 'Content-Type': 'application/gml+xml' } });
  });
  const { id } = await load();
  geminiSession.setConnection(TEST_CONNECTION); geminiSession.setCredentials({ username: randomUUID(), password: randomUUID() });
  await geminiSession.fetch(); assert.equal(calls.length, 2);
  await begin(id); const [photoId] = photoSession.importFiles([new File(['synthetic'], 'a.png')]).acceptedIds;
  const result = photoSession.applyLoadedGmiImport(photoSession.reviewLoadedGmiImport()); assert(result.ok);
  photoSession.applyPhotoEdits(photoSession.beginPhotoEdits(result.layer.id), [{ photoId: photoId, position: { crs: 'EPSG:4326', longitude: 10, latitude: 60 } }]);
  photoSession.applyPhotoEdits(photoSession.beginPhotoEdits(result.layer.id), [{ photoId: photoId, degrees: 90 }]);
  await begin(id, result.layer.id); photoSession.importFiles([new File(['synthetic'], 'a.png')]);
  assert(photoSession.applyLoadedGmiImport(photoSession.reviewLoadedGmiImport()).ok);
  photoSession.setLayerVisibility(result.layer.id, false); photoSession.setLayerVisibility(result.layer.id, true);
  await tick(); assert.equal(calls.length, 2);
  assert.equal(geminiSession.getSnapshot().coverages.length, 1);
  const current = photoSession.getPhoto(photoId).spatial.current;
  useStore.getState().removeLayer(id); await tick();
  assert.equal(calls.length, 2);
  assert.equal(photoSession.getLayer(result.layer.id).spatialSources[0].loadedBinding.live, false);
  assert.strictEqual(photoSession.getPhoto(photoId).spatial.current, current);
  assert(photoSession.getFile(photoId));
  photoSession.deleteLayer(result.layer.id); assert.equal(photoSession.getFile(photoId), null);
});

test('actual full reset drops source input availability, originals and stale reconciliation plans', async (t) => {
  useStore.getState().resetAll(); t.after(() => useStore.getState().resetAll());
  const { id } = await load(); await begin(id);
  const [photoId] = photoSession.importFiles([new File(['synthetic'], 'a.png')]).acceptedIds;
  const review = photoSession.reviewLoadedGmiImport();
  useStore.getState().resetAll();
  assert.equal(loadedGmiSources.begin(id), null); assert.equal(photoSession.getFile(photoId), null);
  assert.equal(photoSession.applyLoadedGmiImport(review).ok, false);
  assert.equal(photoSession.getSnapshot().photoLayers.length, 0);
});
