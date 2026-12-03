import { isPhotoPosition } from './photoSpatial.mjs';
import { photoPositionDistance } from './photoPositioning.mjs';

// One pass per visible layer. photosByLayer supplies already-derived (e.g. staged/effective) photos,
// so the map never re-reads the session per marker. include restricts one layer to the workspace view; include.visible
// draws that layer even when its own visible flag is off (FOTO shows the layer it opened).
export function buildPhotoMapItems(layers, getLayerPhotos, { photosByLayer = null, include = null } = {}) {
  return layers.filter((layer) => layer.visible || (include?.visible && include.layerId === layer.id)).flatMap((layer) => {
    const photos = photosByLayer?.get(layer.id) ?? getLayerPhotos(layer.id);
    const allowed = include?.layerId === layer.id ? include.ids : null;
    return photos.flatMap((photo) => {
      const position = photo.spatial?.current?.position;
      if (allowed && !allowed.has(photo.id)) return [];
      return isPhotoPosition(position) ? [{ layerId: layer.id, photo, feature: {
        type: 'Feature', id: `photo:${layer.id}:${photo.id}`,
        properties: { kind: 'photo', layerId: layer.id, photoId: photo.id },
        geometry: { type: 'Point', coordinates: [position.longitude, position.latitude] },
      } }] : [];
    });
  });
}

export function buildPhotoMapFeatures(layers, getLayerPhotos, options) {
  return buildPhotoMapItems(layers, getLayerPhotos, options).map((item) => item.feature);
}

export function photoLayerMapFit(photos) {
  const southWest = { crs: 'EPSG:4326', latitude: Infinity, longitude: Infinity };
  const northEast = { crs: 'EPSG:4326', latitude: -Infinity, longitude: -Infinity };
  for (const photo of photos) {
    const position = photo.spatial?.current?.position;
    if (!isPhotoPosition(position)) continue;
    southWest.latitude = Math.min(southWest.latitude, position.latitude);
    southWest.longitude = Math.min(southWest.longitude, position.longitude);
    northEast.latitude = Math.max(northEast.latitude, position.latitude);
    northEast.longitude = Math.max(northEast.longitude, position.longitude);
  }
  const span = photoPositionDistance(southWest, northEast);
  if (span === null) return null;
  const bounds = [[southWest.latitude, southWest.longitude], [northEast.latitude, northEast.longitude]];
  return span < 10 ? { bounds, zoom: 18 } : { bounds, maxZoom: 20 };
}

export function resolvePhotoLocate(session, request) {
  if (request?.kind !== 'photo') return null;
  const layer = session.getLayer(request.layerId);
  if (!layer?.photoIds.includes(request.photoId)) return null;
  // Edit mode locates the staged (effective) position it displays; canonical state is not read for it.
  if (!request.candidateId && isPhotoPosition(request.position)) return request.position;
  const photo = session.getPhoto(request.photoId);
  const candidate = request.candidateId ? photo.spatial.candidates.find((item) => item.id === request.candidateId) : null;
  const position = request.candidateId ? (candidate?.status === 'viable' ? candidate.position : null) : photo.spatial.current?.position;
  return isPhotoPosition(position) ? position : null;
}

// Leaflet padding that keeps FOTO workspace overlays clear of the map content. Boxes are client-pixel rectangles
// (left, top, right, bottom, width, height): the map container, the Edit-mode command bar and the «Bilder på kartet»
// card, each optional. A fit (no point) reserves both overlay bands. A selection pan (point in container pixels)
// reserves only the band the photo occupies after the pan: the bar band by its predicted landing x, the card band by
// its predicted landing y. A point beside the map lands at the horizontal margin, so that is the x the bar must clear
// (U10 O4b); a point already inside the margins keeps its x, so in-view photos get exactly the padding they had.
export function photoOverlayPaddingFromBoxes({ box, bar = null, card = null, point = null }) {
  const margin = point ? 60 : 32;
  const x = box.left + (point?.x ?? 0), y = box.top + (point?.y ?? 0);
  const landedX = Math.min(Math.max(x, box.left + margin), box.right - margin);
  let top = bar && (!point || (landedX >= bar.left - 24 && landedX <= bar.right + 24)) ? Math.max(margin, Math.round(bar.bottom - box.top + (point ? 40 : 24))) : margin;
  const landedY = Math.min(Math.max(y, box.top + top), box.bottom - margin);
  let right = card && (!point || (landedY >= card.top - 24 && landedY <= card.bottom + 24)) ? Math.max(margin, Math.round(box.right - card.left + 24)) : margin;
  // On narrow maps a pan can still clear an overlay even when the remaining band is too small for a bounds fit.
  const minimumSpan = point ? 1 : 80;
  if (box.height - top - margin < minimumSpan) top = margin;
  if (box.width - right - margin < minimumSpan) right = margin;
  return { paddingTopLeft: [margin, top], paddingBottomRight: [right, margin] };
}
