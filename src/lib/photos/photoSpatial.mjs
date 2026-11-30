// Only plain metadata crosses the photo session boundary. Files stay private.
export function immutable(value) {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value) || ArrayBuffer.isView(value)) return Object.freeze(Array.from(value, immutable));
  return Object.freeze(Object.fromEntries(Object.entries(value).map(([key, item]) => [key, immutable(item)])));
}

export function isPhotoPosition(position) {
  return position?.crs === 'EPSG:4326'
    && Number.isFinite(position.longitude) && Math.abs(position.longitude) <= 180
    && Number.isFinite(position.latitude) && Math.abs(position.latitude) <= 90;
}

export const emptySpatial = () => immutable({
  candidates: [], current: null, exifRead: { state: 'pending', errorCode: null },
});

export function createPhotoCandidate(candidate) {
  if (!candidate.id || !candidate.kind) throw new Error('Candidate identity is required');
  if (candidate.status === 'viable' && !isPhotoPosition(candidate.position)) throw new Error('Invalid candidate position');
  return immutable(candidate);
}

export const GMI_LINE_MIDPOINT = 'gmi-line-midpoint';
export const isEstimatedPipePosition = (current) => current?.basis?.method === GMI_LINE_MIDPOINT;

export function acceptPhotoCandidate(spatial, candidateId, acceptance = 'explicit-candidate', acceptedAt = Date.now()) {
  const candidate = spatial.candidates.find((item) => item.id === candidateId);
  if (candidate?.status !== 'viable' || !isPhotoPosition(candidate.position)) return null;
  return Object.freeze({
    ...spatial,
    current: immutable({ position: candidate.position,
      basis: { kind: 'candidate', candidateId, ...(candidate.method === GMI_LINE_MIDPOINT ? { method: candidate.method } : {}) },
      acceptance, acceptedAt }),
  });
}

// The kind of source the current position originally came from (exif/gmi/gml/...). A manual adjustment of a
// sourced position keeps that origin; a photo placed by hand from scratch is 'manual'. Null when unplaced.
export function photoPositionOriginKind(spatial) {
  const current = spatial?.current;
  if (!current) return null;
  if (current.basis?.kind === 'candidate') return spatial.candidates?.find((item) => item.id === current.basis.candidateId)?.kind || 'unknown';
  if (current.basis?.kind === 'manual') return current.origin || 'manual';
  // Presentation overlay of a proposed hyperlink transfer (photoHyperlinkTransferScope): the recipient's GMI position.
  if (current.basis?.kind === 'hyperlink-transfer') return current.origin || 'gmi';
  return current.basis?.kind || 'unknown';
}

// Manual current is accepted working data, never source evidence or a fake candidate. Its `origin` is provenance
// only (presentation and filtering); it never feeds a position, export or delivery decision.
export function acceptManualPhotoPosition(spatial, position, acceptedAt = Date.now()) {
  if (!isPhotoPosition(position)) return null;
  const origin = photoPositionOriginKind(spatial);
  return Object.freeze({ ...spatial, current: immutable({
    position: { crs: 'EPSG:4326', longitude: position.longitude, latitude: position.latitude },
    basis: { kind: 'manual' }, acceptance: 'manual', acceptedAt, ...(origin && origin !== 'manual' ? { origin } : {}),
  }) });
}

export function photoSpatialCounts(photos) {
  const placedCount = photos.filter((photo) => isPhotoPosition(photo.spatial?.current?.position)).length;
  return {
    placedCount, unplacedCount: photos.length - placedCount,
    exifCandidateCount: new Set(photos.filter((photo) => photo.spatial?.candidates.some((item) => item.kind === 'exif' && item.status === 'viable'))
      .map((photo) => photo.assetId || photo.id || photo)).size,
  };
}
