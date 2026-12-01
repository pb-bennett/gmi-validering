import proj4 from 'proj4';
import '../../map/coordinateProjection.js';
import { isPhotoPosition } from '../photoSpatial.mjs';
import { fullCaptureTime, freezeExportData } from './exportContract.mjs';
import { compareExportKeys, digestHex, exportGuid, foldAttachmentPath, isSafeAttachmentFilename, planAttachmentNames } from './attachmentNames.mjs';
import { evaluatePhotoExportRules, normalizeExportContext } from './photoExportRules.mjs';
import { photoExportNames, exportFilenameOptions } from './photoExportNaming.mjs';
import { filenameCaptureTimeAdvisory } from './photoExportDiagnostics.mjs';

const issuedPlans = new WeakSet();

export function capturePhotoExportSnapshot(session, layerId) {
  const layer = session.getLayer(layerId);
  if (!layer) throw new Error('Fotolaget finnes ikke lenger.');
  const photos = session.getLayerPhotos(layerId);
  const assets = [...new Map(photos.map((photo) => [photo.assetId, {
    assetId: photo.assetId, originalFilename: photo.originalFilename, sourceRelativePath: photo.sourceRelativePath,
    file: session.getAssetFile(photo.assetId), metadata: photo.captureMetadata,
  }])).values()];
  const occurrences = photos.map((photo) => ({ occurrenceId: photo.id, assetId: photo.assetId,
    current: photo.spatial.current, direction: photo.direction.current, sourceContext: photo.occurrence,
    positionProvenance: { basis: photo.spatial.current?.basis || null, acceptance: photo.spatial.current?.acceptance || null,
      acceptedAt: photo.spatial.current?.acceptedAt || null,
      source: photo.spatial.candidates.find((candidate) => candidate.id === photo.spatial.current?.basis.candidateId) || null },
    associations: session.getGmiPhotoAssociations(layerId, photo.id).map((link) => {
      const source = layer.spatialSources.find((item) => item.id === link.sourceId);
      return { ...link, sourceFingerprint: source.fingerprint, loadedBinding: source.loadedBinding || null };
    }),
  }));
  const isLive = () => {
    const live = session.getLayer(layerId);
    return live?.photoIds === layer.photoIds && live?.spatialSources === layer.spatialSources
      && assets.every((asset) => session.getAssetFile(asset.assetId) === asset.file)
      && photos.every((photo) => {
        const now = session.getPhoto(photo.id);
        return now?.captureMetadata === photo.captureMetadata && now?.spatial.current === photo.spatial.current
          && now?.direction.current === photo.direction.current && now?.occurrence === photo.occurrence;
      });
  };
  return freezeExportData({ layer: { id: layer.id, name: layer.name }, assets, occurrences, isLive });
}

export function formatExportCoordinate(value) {
  if (!Number.isFinite(value) || Math.abs(value) >= 1e21) throw new Error('Ugyldig projisert koordinat.');
  const text = value.toFixed(3);
  return text === '-0.000' ? '0.000' : text;
}

export async function buildPhotoExportPlan(snapshot, configuration, { transform = proj4, now = () => new Date(), occurrenceIds = null, attachments: plannedAttachments = null, signal } = {}) {
  const profile = configuration.profile, gemini = profile === 'gemini-legacy2019';
  const crs = gemini ? 'EPSG:5972' : configuration.crs;
  const horizontalCrs = gemini ? 'EPSG:25832' : crs;
  const usedGuids = new Set();
  const geminiGuid = () => {
    // Gemini/FME rejected UUIDv5 lokalId; UUIDv4 was accepted into GeoFoto.
    const guid = globalThis.crypto.randomUUID();
    if (usedGuids.has(guid)) throw new Error('Eksport-GUID er ikke unik. Lag en ny forhåndsvisning.');
    usedGuids.add(guid);
    return guid;
  };
  // Named once, here: like the Gemini UUIDs below, the name belongs to this plan, so preview and download cannot differ.
  const naming = photoExportNames({ ...exportFilenameOptions(configuration), date: now() });
  const context = normalizeExportContext(configuration.context);
  const errors = [], warnings = [];
  const error = (code, message, occurrenceId, assetId) => errors.push({ code, message, occurrenceId, assetId });
  // Shared with readiness. Each owner's diagnostics are placed where the plan reaches that owner, which keeps
  // the established order around the checks only the plan can make. Keys carry the kind of owner, because an
  // unrepeated photo's occurrence ID is the same as its asset ID.
  const selected = occurrenceIds === null ? snapshot.occurrences : snapshot.occurrences.filter((row) => occurrenceIds.includes(row.occurrenceId));
  const rules = evaluatePhotoExportRules({ profile, crs, context, assets: snapshot.assets, occurrences: selected });
  const owner = (item) => item.occurrenceId ? `occurrence:${item.occurrenceId}` : item.assetId ? `asset:${item.assetId}` : 'layer';
  const ruleErrors = Map.groupBy(rules.errors, owner), ruleWarnings = Map.groupBy(rules.warnings, owner);
  const applyRules = (key) => { errors.push(...(ruleErrors.get(key) || [])); warnings.push(...(ruleWarnings.get(key) || [])); };
  const all = [...selected].sort((a, b) => compareExportKeys(a.occurrenceId, b.occurrenceId));
  const excluded = all.filter((row) => !row.current).map((row) => ({ occurrenceId: row.occurrenceId, reason: 'unplaced' }));
  const placed = all.filter((row) => row.current);
  applyRules('layer');
  const selectedAssets = new Set(placed.map((row) => row.assetId));
  const assets = [...snapshot.assets].filter((asset) => selectedAssets.has(asset.assetId)).map((asset) => ({ ...asset })).sort((a, b) => compareExportKeys(a.assetId, b.assetId));
  let attachments = [];
  try {
    attachments = plannedAttachments === null ? await planAttachmentNames(assets)
      : plannedAttachments.filter((item) => selectedAssets.has(item.assetId)).map((item) => ({ ...item }));
    if (attachments.length !== assets.length || assets.some((asset) => attachments.filter((item) => item.assetId === asset.assetId).length !== 1)) {
      throw new Error('Vedleggsplanen samsvarer ikke med de valgte bildene.');
    }
    if (attachments.some((item) => !isSafeAttachmentFilename(item.filename) || item.path !== `Attachments/${item.filename}`)
      || new Set(attachments.map((item) => foldAttachmentPath(item.path))).size !== attachments.length) {
      throw new Error('Vedleggsplanen har utrygge eller dupliserte filnavn.');
    }
  }
  catch (e) { error('attachment-naming', e.message); }
  for (const asset of assets) {
    signal?.throwIfAborted();
    asset.exportFilename = attachments.find((item) => item.assetId === asset.assetId)?.filename || null;
    if (!asset.file || typeof asset.file.arrayBuffer !== 'function' || !asset.file.size) error('missing-file', `${asset.originalFilename}: originalfil mangler eller er tom.`);
    else {
      try {
        const bytes = await asset.file.arrayBuffer();
        if (!signal?.aborted) asset.checksum = await digestHex(bytes);
      }
      catch { error('file-read-failed', `${asset.originalFilename}: originalfilen kunne ikke leses for kontroll. Se om filen kan åpnes, og legg den til på nytt.`); }
    }
    applyRules(`asset:${asset.assetId}`);
  }
  const byAsset = new Map(assets.map((asset) => [asset.assetId, asset]));
  const occurrences = [];
  for (const row of placed) {
    signal?.throwIfAborted();
    let point = null;
    try {
      if (!isPhotoPosition(row.current.position) || !['EPSG:25832', 'EPSG:25833'].includes(horizontalCrs)) throw new Error();
      const coordinates = transform('EPSG:4326', horizontalCrs, [row.current.position.longitude, row.current.position.latitude]);
      const format = gemini ? (value) => { if (!Number.isFinite(value) || Math.abs(value) >= 1e21) throw new Error(); return value.toFixed(6).replace(/^-0\.000000$/, '0.000000'); } : formatExportCoordinate;
      point = { easting: format(coordinates[0]), northing: format(coordinates[1]), ...(gemini ? { z: '0.000000' } : {}) };
    } catch { error('projection-failed', `${byAsset.get(row.assetId)?.originalFilename || row.assetId} (${row.occurrenceId}): posisjonen kan ikke projiseres.`, row.occurrenceId); }
    applyRules(`occurrence:${row.occurrenceId}`);
    const guid = gemini ? geminiGuid() : await exportGuid(`occurrence:${snapshot.layer.id}:${row.occurrenceId}`);
    occurrences.push({ ...row, point, guid, featureId: gemini ? `id${guid}` : `photo-${guid}`,
      geometryId: gemini ? `id${geminiGuid()}` : `point-${guid}` });
  }
  const associationCount = new Set(all.flatMap((row) => row.associations.map((link) => JSON.stringify([row.assetId, link.sourceId, link.object.objectKey])))).size;
  if (associationCount) warnings.push({ code: 'associations-omitted', message: `${associationCount === 1 ? '1 kobling' : `${associationCount} koblinger`} mellom bilder og GMI-objekter utelates fra GML-filen.` });
  const occurrenceCounts = new Map();
  for (const row of placed) occurrenceCounts.set(row.assetId, (occurrenceCounts.get(row.assetId) || 0) + 1);
  const sharedAttachments = [...occurrenceCounts.values()].filter((count) => count > 1).length;
  if (sharedAttachments) warnings.push({ code: 'shared-attachments', message: `${sharedAttachments === 1 ? '1 originalbilde brukes' : `${sharedAttachments} originalbilder brukes`} i flere GML-poster.` });
  warnings.push({ code: 'experimental-mapping', message: 'Hver godkjente plassering blir en Skråfoto-post i GML. Posisjonen hentes fra FOTO.' });
  warnings.push({ code: 'direction-assumption', message: 'Retning angis med klokken i grader fra geografisk nord (enhet 1, referanse 1).' });
  if (profile === 'asbuilt52') warnings.push({ code: 'experimental-2d', message: 'AsBuilt-fotogeometrien er 2D, uten Z.' });
  const missingTimestampCount = occurrences.filter((row) => !fullCaptureTime(byAsset.get(row.assetId)?.metadata?.captureTime)).length;
  const estimatedCount = assets.filter((asset) => asset.metadata?.captureTime?.provenance?.estimated).length;
  const filenameAdvisory = filenameCaptureTimeAdvisory(assets.map((asset) => ({ assetId: asset.assetId, captureTime: asset.metadata?.captureTime })));
  if (filenameAdvisory) warnings.push(filenameAdvisory);
  const technicalCount = assets.filter((asset) => asset.metadata?.captureTime?.provenance?.technical).length;
  if (technicalCount) warnings.push({ code: 'capture-time-technical', message: `${technicalCount} bilder har teknisk utfylt klokkeslett eller sekunder. De utfylte delene er ikke målt. Merkingen beholdes i appen; GML-filen tar ikke med selve merkingen.` });
  if (estimatedCount) warnings.push({ code: 'capture-time-estimated', message: `${estimatedCount} bilder har anslått dato. 12:00:00 eksporteres som teknisk standard, ikke målt opptakstid. Merkingen «Anslått» beholdes i appen. Denne GML-eksporten tar ikke med selve merkingen.` });
  const timezoneTransformCount = occurrences.filter((row) => /(?:Z|[+-]\d{2}:\d{2})$/.test(fullCaptureTime(byAsset.get(row.assetId)?.metadata?.captureTime) || '')).length;
  if (gemini) {
    warnings.push({ code: 'compatibility-z', message: `Gemini-filen bruker EPSG:5972 og skriver høydeverdien 0 (Z=0) for alle punkter. Verdien er en plassholder for Gemini VA og angir ingen målt høyde.` });
    const gmlPosts = (count) => `${count} ${count === 1 ? 'GML-post' : 'GML-poster'}`;
    const timeDetails = [
      missingTimestampCount > 0 && `Opptakstid utelates fra ${gmlPosts(missingTimestampCount)} der opptaksdato eller fullstendig klokkeslett mangler.`,
      timezoneTransformCount > 0 && `Tidssone utelates fra ${gmlPosts(timezoneTransformCount)}. Klokkeslettet beholdes, også for tider oppgitt i UTC.`,
      'Gemini-formatet utelater brøkdeler av sekunder.',
    ].filter(Boolean).join(' ');
    warnings.push({ code: 'compatibility-time', message: timeDetails });
    warnings.push({ code: 'compatibility-import', message: `Pakk ut ZIP-filen. Behold mappen Attachments ved siden av ${naming.gmlFilename} når du importerer i Gemini VA.` });
  }
  if (!snapshot.isLive()) error('stale-plan', 'Fotolaget eller godtatte data er endret. Lag en ny forhåndsvisning.');
  const plan = freezeExportData({ version: 1, profile, crs, context, naming, collectionId: gemini ? `id${geminiGuid()}` : 'photo-collection', layer: snapshot.layer, assets, occurrences, attachments, excluded, warnings, errors,
    counts: { uniqueImages: occurrenceIds === null ? snapshot.assets.length : new Set(all.map(({ assetId }) => assetId)).size,
      totalOccurrences: all.length, placed: placed.length, excluded: excluded.length,
      missingTimestampCount, timezoneTransformCount, compatibilityZCount: gemini ? occurrences.length : 0,
      features: occurrences.length, attachments: attachments.length, sharedAttachments, associationCount },
    isLive: snapshot.isLive });
  issuedPlans.add(plan);
  return plan;
}

export function assertExportablePlan(plan) {
  if (!issuedPlans.has(plan) || plan.errors.length) throw new Error('Eksportplanen har blokkerende feil. Lag og kontroller forhåndsvisningen.');
  if (!plan.isLive()) throw new Error('Eksportplanen er utdatert. Lag en ny forhåndsvisning.');
}
