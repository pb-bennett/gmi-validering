import { immutable, isPhotoPosition } from './photoSpatial.mjs';
import { matchPhotoReferences } from './photoReferenceMatching.mjs';

export const PHOTO_POSITION_TOLERANCE_METRES = 0.01;
export function photoPositionDistance(a, b) {
  if (!isPhotoPosition(a) || !isPhotoPosition(b)) return null;
  const latitude = (a.latitude + b.latitude) / 2;
  return Math.hypot((a.latitude - b.latitude) * 111320,
    (a.longitude - b.longitude) * 111320 * Math.cos(latitude * Math.PI / 180));
}

// A frozen review projection, never a second authority for photo coordinates.
export function planPhotoPositioning(photos, { kind, source = null }) {
  const assets = [...new Map(photos.map((photo) => [photo.assetId || photo.id, { ...photo, id: photo.assetId || photo.id }])).values()];
  const ledger = kind === 'gml' && source ? matchPhotoReferences(source.entries, assets) : null;
  const rows = photos.map((photo) => {
    let proposal = null, action = 'unavailable';
    if (kind === 'gml' && ledger) {
      const edges = ledger.matches.filter((match) => match.photoIds.includes(photo.assetId || photo.id));
      const match = edges.find((edge) => edge.status === 'matched');
      if (edges.some((edge) => edge.status === 'ambiguous')) action = 'ambiguous';
      else if (!match) action = 'unmatched';
      else {
        const entry = source.entries.find((item) => item.id === match.entryId);
        proposal = immutable({ ...entry, id: `${source.id}:${entry.id}`, kind, sourceId: source.id, sourceEntryId: entry.id });
      }
    } else if (kind === 'exif') {
      const candidates = photo.spatial.candidates.filter((candidate) => candidate.kind === 'exif'
        && candidate.status === 'viable' && isPhotoPosition(candidate.position));
      if (candidates.length === 1) proposal = candidates[0];
      else if (candidates.length > 1) action = 'ambiguous';
    }
    const eligible = proposal?.status === 'viable' && isPhotoPosition(proposal.position);
    const current = photo.spatial.current;
    const distanceMetres = eligible && current ? photoPositionDistance(current.position, proposal.position) : null;
    if (eligible) action = !current ? 'place' : distanceMetres > PHOTO_POSITION_TOLERANCE_METRES ? 'move' : 'same';
    return Object.freeze({ photoId: photo.id, filename: photo.originalFilename, thumbnailUrl: photo.preview.thumbnailUrl,
      current, currentKind: photo.spatial.candidates.find((item) => item.id === current?.basis.candidateId)?.kind || current?.basis.kind,
      proposal, eligible: Boolean(eligible), action, distanceMetres,
      alternatives: Object.freeze(photo.spatial.candidates.filter((item) => item.status === 'viable' && isPhotoPosition(item.position))),
      exifState: photo.spatial.exifRead.state });
  });
  // Keep current object identity for the session's optimistic confirmation guard.
  return Object.freeze({ kind, sourceId: source?.id || null, ledger, rows: Object.freeze(rows),
    memberIds: Object.freeze(photos.map((photo) => photo.id)),
    defaultSelectedIds: Object.freeze(rows.filter((row) => row.eligible).map((row) => row.photoId)) });
}

export function summarizePhotoPositioning(plan, selectedIds) {
  const selected = new Set(selectedIds);
  const rows = plan.rows.filter((row) => row.eligible && selected.has(row.photoId));
  return immutable({ selectedCount: rows.length, placeCount: rows.filter((row) => row.action === 'place').length,
    moveCount: rows.filter((row) => row.action === 'move').length, sameCount: rows.filter((row) => row.action === 'same').length,
    unavailableCount: plan.rows.filter((row) => !row.eligible).length,
    deselectedCount: plan.rows.filter((row) => row.eligible && !selected.has(row.photoId)).length });
}

export function photoPositioningRequests(plan, selectedIds) {
  const selected = new Set(selectedIds);
  return plan.rows.filter((row) => row.eligible && selected.has(row.photoId)).map((row) => ({
    photoId: row.photoId, candidateId: row.proposal.id, expectedCurrent: row.current,
  }));
}

// Retained evidence from every position source. Defaults are proposals, never acceptance: GMI object positions,
// then GML, then a lone EXIF position. GML is also proposed over an EXIF position already in use, never over a manual one.
// Keep original candidate/current identities for the session's optimistic guards.
export function photoSourceEvidenceSignature(photos) {
  return JSON.stringify(photos.map((photo) => [photo.id, photo.spatial.exifRead.state,
    photo.spatial.candidates.map((candidate) => [candidate.id, candidate.status])]));
}

export function planPhotoSourcePositions(photos, sources) {
  const assets = [...new Map(photos.map((photo) => [photo.assetId || photo.id, { ...photo, id: photo.assetId || photo.id }])).values()];
  const gmlOptions = new Set();
  for (const source of sources.filter((item) => item.kind === 'gml')) {
    for (const match of matchPhotoReferences(source.entries, assets).matches) {
      if (match.status === 'matched') gmlOptions.add(JSON.stringify([match.photoId, source.id, match.entryId]));
    }
  }
  const rows = photos.map((photo) => {
    const options = photo.spatial.candidates.filter((candidate) => candidate.status === 'viable'
      && isPhotoPosition(candidate.position) && (candidate.kind === 'exif'
        || (candidate.kind === 'gmi' && photo.occurrence?.key && photo.occurrence.key === candidate.provenance?.key
          && photo.occurrence.sourceId === candidate.sourceId
          && sources.some((source) => source.kind === 'gmi' && source.id === candidate.sourceId
            && source.fingerprint === candidate.provenance.sourceFingerprint))
        || (candidate.kind === 'gml' && gmlOptions.has(JSON.stringify([photo.assetId || photo.id, candidate.sourceId, candidate.sourceEntryId])))));
    const current = photo.spatial.current;
    const basis = photo.spatial.candidates.find((candidate) => candidate.id === current?.basis.candidateId);
    const objectCount = sources.filter((source) => source.kind === 'gmi').reduce((count, source) =>
      count + (source.associationLedger.reverseIndexes.byPhotoId[photo.assetId || photo.id]?.length || 0), 0);
    const peers = photos.filter((item) => (item.assetId || item.id) === (photo.assetId || photo.id));
    const gmi = options.filter((candidate) => candidate.kind === 'gmi');
    const gml = options.filter((candidate) => candidate.kind === 'gml');
    const preferred = gmi.length ? gmi : gml.length ? gml : options;
    return Object.freeze({ photoId: photo.id, assetId: photo.assetId || photo.id, occurrence: photo.occurrence,
      occurrenceCount: peers.length, occurrenceIndex: peers.findIndex((item) => item.id === photo.id) + 1,
      gmiUnavailable: photo.spatial.candidates.find((candidate) => candidate.kind === 'gmi' && candidate.status !== 'viable')?.errorCode,
      filename: photo.originalFilename, thumbnailUrl: photo.preview.thumbnailUrl,
      current, currentKind: basis?.kind || current?.basis.kind, currentSourceFilename: basis?.sourceFilename,
      options: Object.freeze(options), objectCount, exifState: photo.spatial.exifRead.state,
      defaultChoice: current ? (basis?.kind === 'exif' && gml.length === 1 && !gmi.length ? gml[0].id : '')
        : preferred.length === 1 ? preferred[0].id : '' });
  });
  return Object.freeze({ rows: Object.freeze(rows), evidenceSignature: photoSourceEvidenceSignature(photos) });
}

export function photoSourceProposalKinds(rows) {
  return ['gmi', 'gml', 'exif'].filter((kind) => rows.some((row) => row.options.some((option) => option.kind === kind)));
}

// Preserve deliberate keep/unplaced choices too. An ID alone cannot prove that
// a refreshed candidate still represents the exact evidence the user reviewed.
export function photoSourcePositionChoices(next, previous = null, choices = {}, focusedPhotoId = null,
  { newGmiSourceId = null, editedIds = new Set() } = {}) {
  return Object.fromEntries(next.rows.map((row) => {
    const before = previous?.rows.find((item) => item.photoId === row.photoId);
    if (before) {
      const automatic = (choices[row.photoId] || '') === before.defaultChoice;
      const newGmi = row.options.filter((option) => option.kind === 'gmi');
      if (!row.current && !editedIds.has(row.photoId) && (!focusedPhotoId || row.photoId === focusedPhotoId)
        && automatic && newGmi.length === 1 && newGmi[0].id === row.defaultChoice && newGmi[0].sourceId === newGmiSourceId
        && !before.options.some((option) => option.id === newGmi[0].id)) return [row.photoId, row.defaultChoice];
      // A GML file added in this wizard is proposed like one present from the start. Late EXIF is not: it never widens a review.
      const newGml = row.options.find((option) => option.id === row.defaultChoice && option.kind === 'gml');
      if (newGml && ((!row.current && automatic) || (row.current && !choices[row.photoId])) && !editedIds.has(row.photoId) && (!focusedPhotoId || row.photoId === focusedPhotoId)
        && !before.options.some((option) => option.id === newGml.id)) return [row.photoId, row.defaultChoice];
      const choice = choices[row.photoId] || '';
      const oldCandidate = before.options.find((option) => option.id === choice);
      const candidate = row.options.find((option) => option.id === choice);
      return [row.photoId, before.current === row.current && candidate && oldCandidate
        && JSON.stringify(candidate) === JSON.stringify(oldCandidate) ? choice : ''];
    }
    return [row.photoId, focusedPhotoId && row.photoId !== focusedPhotoId ? '' : row.defaultChoice];
  }));
}

export function selectedPhotoSourcePositions(plan, choices) {
  return plan.rows.flatMap((row) => {
    const proposal = row.options.find((candidate) => candidate.id === choices[row.photoId]);
    if (!proposal) return [];
    const distanceMetres = row.current ? photoPositionDistance(row.current.position, proposal.position) : null;
    return [{ ...row, proposal, distanceMetres,
      action: !row.current ? 'place' : distanceMetres > PHOTO_POSITION_TOLERANCE_METRES ? 'move' : 'same' }];
  });
}
