import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { buildPhotoMapFeatures, photoLayerMapFit, photoOverlayPaddingFromBoxes, resolvePhotoLocate } from '../src/lib/photos/photoMapFeatures.mjs';
const position = { crs: 'EPSG:4326', longitude: 10, latitude: 59 };
test('visible current positions only; stable photo identities, geographic order, no co-location deduplication', () => {
  const layers = [{ id: 'l', visible: true }];
  const photos = [{ id: 'a', spatial: { current: { position } } }, { id: 'b', spatial: { current: { position } } }, { id: 'c', spatial: { current: null, candidates: [{ position }] } }];
  const features = buildPhotoMapFeatures(layers, () => photos);
  assert.equal(features.length, 2);
  assert.deepEqual(features[0].geometry.coordinates, [10, 59]);
  assert.deepEqual(Object.keys(features[0].properties), ['kind', 'layerId', 'photoId']);
  assert.notEqual(features[0].id, features[1].id);
  assert.equal(buildPhotoMapFeatures([{ ...layers[0], visible: false }], () => photos).length, 0);
  photos[0].spatial.current.position = { ...position, longitude: 11 };
  assert.equal(buildPhotoMapFeatures(layers, () => photos)[0].geometry.coordinates[0], 11);
});
test('photo locate uses owner-scoped geography regardless of visibility and never mutates current', () => {
  const photo = { spatial: { current: { position }, candidates: [{ id: 'e', status: 'viable', position: { ...position, longitude: 12 } }] } };
  const session = { getLayer: (id) => id === 'l' ? { visible: false, photoIds: ['p'] } : null, getPhoto: () => photo };
  const request = { kind: 'photo', layerId: 'l', photoId: 'p' };
  assert.strictEqual(resolvePhotoLocate(session, request), position);
  assert.equal(resolvePhotoLocate(session, { ...request, candidateId: 'e' }).longitude, 12);
  assert.strictEqual(photo.spatial.current.position, position);
  assert.equal(resolvePhotoLocate(session, { ...request, layerId: 'deleted' }), null);
  assert.equal(resolvePhotoLocate(session, { ...request, photoId: 'other' }), null);
  assert.equal(resolvePhotoLocate(session, { ...request, candidateId: 'missing' }), null);
});

test('FOTO fit uses only valid accepted positions, with zoom 18 for a point or a cluster under 10 metres', () => {
  const placed = (coordinates) => ({ spatial: { current: { position: { ...position, ...coordinates } } } });
  const unplaced = { spatial: { current: null, candidates: [{ position }] } };
  const invalid = placed({ latitude: Infinity });
  assert.equal(photoLayerMapFit([unplaced, invalid]), null);
  assert.deepEqual(photoLayerMapFit([placed({}), unplaced]), { bounds: [[59, 10], [59, 10]], zoom: 18 });
  assert.deepEqual(photoLayerMapFit([placed({}), placed({}), invalid]), { bounds: [[59, 10], [59, 10]], zoom: 18 });
  assert.deepEqual(photoLayerMapFit([placed({ latitude: 59.00008 }), placed({})]), { bounds: [[59, 10], [59.00008, 10]], zoom: 18 });
  assert.deepEqual(photoLayerMapFit([placed({ longitude: 10.001 }), placed({ latitude: 59.0001 })]),
    { bounds: [[59, 10], [59.0001, 10.001]], maxZoom: 20 });
  // Just above the 10 m boundary (≈10.6 m) the general cap applies instead of the fixed point zoom.
  assert.deepEqual(photoLayerMapFit([placed({ latitude: 59.000095 }), placed({})]), { bounds: [[59, 10], [59.000095, 10]], maxZoom: 20 });
});

test('automatic FOTO fit is wired only to positioned creation and successful initial source placement', async () => {
  const read = (path) => readFile(new URL(`../src/${path}`, import.meta.url), 'utf8');
  const [page, wizard, controller] = await Promise.all(['app/page.js', 'components/photos/PhotoPositioningWizard.js', 'components/photos/PhotoMapController.js'].map(read));
  assert.match(page, /openPhotoLayer\(result\.layer\.id, null, null, \{ fit: !append && result\.outcome\.placed > 0 \}\)/);
  assert.match(page, /if \(fit\) requestPhotoFit\(id\)/);
  assert.match(page, /if \(layerId === workspaceLayer\?\.id && initialPlacement && acceptedIds\.length\) requestPhotoFit\(layerId\)/);
  assert.equal([...page.matchAll(/requestPhotoFit\(/g)].length, 2);
  assert.match(wizard, /const initialPlacement = !photoSession\.getLayerPhotos\(layer\.id\)\.some\(\(photo\) => photo\.spatial\.current\)/);
  // B3: the saved transaction's result drives the fit when the wizard is closed from «Endringer lagret».
  assert.match(wizard, /setSaved\(\{ \.\.\.result, layerId: layer\.id, initialPlacement, stepKeys: steps\.map\(\(\{ key \}\) => key\) \}\)/);
  assert.match(wizard, /const close = \(\) => \{\s*if \(saved\) onApplied\?\.\(saved\);/);
  assert.equal([...wizard.matchAll(/onApplied\?\.\(/g)].length, 1, 'only a saved transaction is reported; connection-only has no accepted ids, so no fit');
  assert.match(controller, /\[map, fitRequest, onFitHandled\]/);
  assert.match(controller, /\[map, panRequest\]/);
  assert.match(controller, /map\.panInside\(/);
  assert.doesNotMatch(controller, /initialFitDone|hasSurveyData/);
});

// U10 O4b. Client-pixel geometry measured in the production build: map container, Edit-mode command bar and the
// «Bilder på kartet» card at the three supported sizes and the below-minimum narrow-map layout (bar at full width).
const box = (left, top, right, bottom) => ({ left, top, right, bottom, width: right - left, height: bottom - top });
const LAYOUTS = {
  '1920x1080': { box: box(440, 0, 1344, 1080), bar: box(580, 10, 1280, 144), card: box(1152, 683, 1328, 1000) },
  '1366x768': { box: box(380, 0, 956, 768), bar: box(520, 10, 892, 187), card: box(764, 371, 940, 688) },
  '1280x720': { box: box(380, 0, 896, 720), bar: box(520, 10, 832, 207), card: box(704, 323, 880, 640) },
  '1024x620': { box: box(380, 0, 644, 620), bar: box(388, 160, 636, 405), card: box(452, 223, 628, 540) },
};
// Where Leaflet's panInside leaves a container point with this padding (it moves the map only if the point is outside).
const landing = (layout, point, padding) => {
  const { paddingTopLeft: [left, top], paddingBottomRight: [right, bottom] } = padding;
  return { x: layout.box.left + Math.min(Math.max(point.x, left), layout.box.width - right),
    y: layout.box.top + Math.min(Math.max(point.y, top), layout.box.height - bottom) };
};
const covers = (rect, centre, half = 15) => centre.x + half > rect.left && centre.x - half < rect.right && centre.y + half > rect.top && centre.y - half < rect.bottom;
// The pre-correction rule (bar band tested at the pre-pan x), kept here as the reference for unchanged behaviour.
const previousPadding = ({ box: b, bar, card, point }) => {
  const margin = point ? 60 : 32;
  const x = b.left + (point?.x ?? 0), y = b.top + (point?.y ?? 0);
  let top = bar && (!point || (x >= bar.left - 24 && x <= bar.right + 24)) ? Math.max(margin, Math.round(bar.bottom - b.top + (point ? 40 : 24))) : margin;
  const landedY = Math.min(Math.max(y, b.top + top), b.bottom - margin);
  let right = card && (!point || (landedY >= card.top - 24 && landedY <= card.bottom + 24)) ? Math.max(margin, Math.round(b.right - card.left + 24)) : margin;
  const minimumSpan = point ? 1 : 80;
  if (b.height - top - margin < minimumSpan) top = margin;
  if (b.width - right - margin < minimumSpan) right = margin;
  return { paddingTopLeft: [margin, top], paddingBottomRight: [right, margin] };
};

test('FOTO selection pan: a photo beside the map clears the command bar by its post-pan x (U10 O4b)', () => {
  // Measured failure: the photo starts beyond the narrow map's right edge, level with the full-width bar.
  const narrow = LAYOUTS['1024x620'];
  for (const point of [{ x: 582, y: 177 }, { x: 288, y: 310 }]) {
    const padding = photoOverlayPaddingFromBoxes({ ...narrow, point });
    assert.equal(padding.paddingTopLeft[1], 445, 'reserves the band below the bar (bar bottom + 40 px)');
    assert(covers(narrow.bar, landing(narrow, point, previousPadding({ ...narrow, point }))), 'reproduces the previous overlap');
    assert(!covers(narrow.bar, landing(narrow, point, padding)), JSON.stringify(landing(narrow, point, padding)));
  }
  // Supported sizes: a photo beside the map, level with the bar, previously landed 4 px beside the bar's edge with a third
  // of the marker underneath. It now lands below the bar, and the card stays clear.
  for (const [name, point] of [['1280x720', { x: 560, y: 70 }], ['1366x768', { x: 620, y: 45 }], ['1920x1080', { x: 956, y: 60 }]]) {
    const layout = LAYOUTS[name];
    assert(covers(layout.bar, landing(layout, point, previousPadding({ ...layout, point }))), `${name}: previous partial overlap`);
    const landed = landing(layout, point, photoOverlayPaddingFromBoxes({ ...layout, point }));
    assert(!covers(layout.bar, landed) && !covers(layout.card, landed), `${name}: ${JSON.stringify(landed)}`);
  }
});

test('FOTO overlay padding: unchanged for photos inside the margins, for fits and beside the map left of the bar', () => {
  let compared = 0;
  for (const [name, layout] of Object.entries(LAYOUTS)) {
    assert.deepEqual(photoOverlayPaddingFromBoxes(layout), previousPadding(layout), `${name}: fit`);
    assert.deepEqual(photoOverlayPaddingFromBoxes({ box: layout.box, point: { x: 900, y: 10 } }), { paddingTopLeft: [60, 60], paddingBottomRight: [60, 60] });
    for (let x = -300; x <= layout.box.width + 300; x += 13) {
      for (let y = -200; y <= layout.box.height + 200; y += 17) {
        const point = { x, y };
        const padding = photoOverlayPaddingFromBoxes({ ...layout, point });
        if (x >= 60 && x <= layout.box.width - 60) {
          // Same padding as before, so no additional panning for any photo already horizontally in view.
          assert.deepEqual(padding, previousPadding({ ...layout, point }), `${name} ${x},${y}`);
          compared++;
        }
        if (x < 60 && name !== '1024x620') {
          // Beside the left edge the landing x is left of the bar band at supported sizes: no new vertical pan.
          assert.equal(padding.paddingTopLeft[1], 60, `${name} ${x},${y}`);
        }
      }
    }
  }
  assert(compared > 1000);
  // A photo already clear of both overlays is not moved.
  const layout = LAYOUTS['1280x720'], point = { x: 200, y: 400 };
  assert.deepEqual(landing(layout, point, photoOverlayPaddingFromBoxes({ ...layout, point })), { x: 580, y: 400 });
});

test('FOTO overlay padding: the «Bilder på kartet» card band still applies by the landing y', () => {
  const layout = LAYOUTS['1280x720'];
  // Low photo beside the right edge: lands left of the card, not under it; the bar band is irrelevant down there.
  const low = { x: 600, y: 500 };
  const padding = photoOverlayPaddingFromBoxes({ ...layout, point: low });
  assert.deepEqual(padding, { paddingTopLeft: [60, 247], paddingBottomRight: [216, 60] });
  assert(!covers(layout.card, landing(layout, low, padding)));
  // High photo beside the right edge: lands below the bar, above the card band, so no card padding is added.
  assert.deepEqual(photoOverlayPaddingFromBoxes({ ...layout, point: { x: 600, y: 40 } }), { paddingTopLeft: [60, 247], paddingBottomRight: [60, 60] });
  // Narrow map: too little width to clear the card sideways, so the existing narrow-map rule keeps the margin.
  assert.deepEqual(photoOverlayPaddingFromBoxes({ ...LAYOUTS['1024x620'], point: { x: 582, y: 177 } }).paddingBottomRight, [60, 60]);
});
