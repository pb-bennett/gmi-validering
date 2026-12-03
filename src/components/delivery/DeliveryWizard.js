'use client';

import { useEffect, useId, useReducer, useRef, useState } from 'react';
import { DownloadSimpleIcon, XIcon } from '@phosphor-icons/react';
import useStore from '@/lib/store';
import { gmiEditSessions } from '@/lib/gmiEditSessions.mjs';
import { photoSession } from '@/lib/photos/photoSession.mjs';
import { isLoadedGmiSurveyLayer, loadedGmiSources } from '@/lib/photos/loadedGmiSource.mjs';
import { parseSourceFilename, exportFilenamePreview } from '@/lib/photos/export/photoExportNaming.mjs';
import { committedDeliveryPhotoLayer, DEFAULT_PHOTO_EXPORT_CONFIG, photoExportConfigFor } from '@/lib/photos/photoExportConfig.mjs';
import { photosBeingRead, photoReadingNote, photoCount, placementCount } from '@/lib/photos/photoCompletion.mjs';
import { plural } from '@/lib/norwegianCount.mjs';
import { PHOTO_EXPORT_PROFILE_METADATA } from '@/lib/photos/export/photoExportRules.mjs';
import { photoExportDeliveryReadiness, photoExportDeliveryModel } from '@/lib/photos/photoExportWizard.mjs';
import { captureDeliverySnapshot, buildDeliveryPlan, DELIVERY_PHOTO_SCOPES, deliveryPhotoScope, deliveryTransferredUnplaced } from '@/lib/delivery/index.mjs';
import { deliveryOmittedPhotoChoices } from '@/lib/delivery/deliveryPlan.mjs';
import { DELIVERY_CHOICES, DELIVERY_STEPS, DELIVERY_WIZARD_START, deliveryWizardReducer, deliveryWizardStatus,
  deliveryDiagnostics, deliveryMessage, deliveryPackageFacts, deliveryReport, deliveryReviewStatus, deliveryReviewSummary,
  DELIVERY_SCOPE_CHOICES, deliveryScopeCount, deliveryScopeNotes, deliveryUnplacedScopeNote, deliveryOmissionLines, deliveryExclusionLines, deliveryCorrectionCounts,
  deliverySurveySelection, initiateDeliveryDownload } from '@/lib/delivery/deliveryWizard.mjs';
import DeliveryInventory from './DeliveryInventory';
import usePhotoSession from '@/components/photos/usePhotoSession';
import useGmiEditLayer from '@/components/gmi-edit/useGmiEditLayer';
import PhotoWizardSteps from '@/components/photos/PhotoWizardSteps';
import PhotoSourceOption, { photoSourceButton } from '@/components/photos/PhotoSourceOption';
import { PhotoExportSettings, ExportFilenameEditor } from '@/components/photos/PhotoExportDeliveryStep';
import PhotoExportStatus, { PhotoExportDiagnostics, PhotoExportTone } from '@/components/photos/PhotoExportStatus';
import { ignoreFollowUpClick } from '@/components/photos/photoFollowUpClick';
import '@/components/photos/photoCollectionPanel.css';
import '@/components/photos/photoExportWizard.css';
import './deliveryWizard.css';

const primary = 'gmi-primary-control gmi-focus-ring min-h-[var(--gmi-control-footer,40px)] px-4';
const HEADINGS = { building: 'Kontrollerer leveransen …', packaging: 'Lager leveransen …', blocked: 'Leveransen er blokkert',
  failed: 'Kontrollen kunne ikke fullføres', stale: 'Kontrollen er utdatert', ready: 'Eksportkontroll fullført',
  done: 'Nedlastingen er startet', 'download-failed': 'Nedlastingen kunne ikke startes' };
const ACKNOWLEDGEMENT_LABELS = {
  'gmi-only': 'Jeg ønsker å eksportere GMI uten å ta med leveringsvalgene fra FOTO.',
  'photos-only': 'Jeg bekrefter bildeomfanget for GML-eksporten.',
  split: 'Jeg ønsker å eksportere GMI uten feltrettingene fra Rettinger.',
};

function PhotoOmissions({ lines }) {
  return lines.length > 0 && <div className="photo-export-hint" data-delivery-exclusion-note>{lines.map((line) => <p key={line}>{line}</p>)}</div>;
}
// Må rettes and Bør kontrolleres are always open; Informasjon is folded, since
// nothing in it needs action. Every diagnostic stays in the DOM either way.
function Diagnostics({ plan, snapshot }) {
  const groups = deliveryDiagnostics(plan);
  return Object.entries(groups).map(([key, items]) => {
    if (!items.length) return null;
    const title = `${({ errors: 'Må rettes', warnings: 'Bør kontrolleres', info: 'Informasjon' })[key]} (${items.length})`;
    const list = <ul>{items.map((item, index) => {
      const ref = snapshot.source?.references.find((entry) => entry.id === item.referenceId);
      const occurrence = snapshot.photo?.occurrences.find((entry) => entry.occurrenceId === (item.occurrenceId ?? item.photoId));
      const asset = snapshot.photo?.assets.find((entry) => entry.assetId === (item.assetId ?? occurrence?.assetId));
      const name = item.filename ?? ref?.filename ?? asset?.originalFilename;
      return <li key={`${item.code}:${index}`} data-diagnostic-code={item.code} data-export-warning={item.code === 'capture-time-schema' ? item.code : undefined}>{name && <strong>{name}: </strong>}
        {item.objectLabel && <span>{item.objectLabel} · </span>}{item.text}</li>;
    })}</ul>;
    const label = ({ errors: 'Feil', warnings: 'Advarsler', info: 'Informasjon' })[key];
    return key === 'info'
      ? <details key={key} className="delivery-diagnostics" data-tone={key} aria-label={label}><summary>{title}</summary>{list}</details>
      : <section key={key} className="delivery-diagnostics" data-tone={key} aria-label={label}><h4>{title}</h4>{list}</section>;
  });
}

/** Kontroll: the one place for findings, photo readiness and technical detail. */
function ReviewDetails({ review, photoReadiness }) {
  const { plan } = review, photoPlan = plan.photoPlan, profile = photoPlan && PHOTO_EXPORT_PROFILE_METADATA[photoPlan.profile];
  const notNeededAssets = plan.counts.notNeededAssets;
  const omissions = [...deliveryOmissionLines(plan.mode, plan.photoDelivery.omittedChoices),
    ...(plan.status === 'ready' ? deliveryScopeNotes(plan.photoScopeSummary, plan.photoScope) : [])];
  const exclusions = deliveryExclusionLines(plan);
  const unplaced = deliveryUnplacedScopeNote(plan);
  return <>
    <dl className="photo-export-summary delivery-summary">{deliveryReviewSummary(review).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    {plan.status === 'ready' && <p className="delivery-verification">Kan genereres. Kilde, eksportdata og vedleggsplan er kontrollert. Filene kontrolleres på nytt før nedlasting.</p>}
    <Diagnostics plan={plan} snapshot={review.snapshot} />
    <PhotoOmissions lines={omissions} />
    {exclusions.length > 0 && <details className="photo-export-disclosure" data-delivery-exclusions>
      <summary>Ikke med i leveransen ({placementCount(exclusions.length)})</summary>
      <ul>{exclusions.map((line, index) => <li key={index}>{line}</li>)}</ul>
    </details>}
    {photoPlan && <PhotoExportStatus readiness={photoReadiness} showCaptureWarning={false} />}
    {photoPlan && <p data-export-counts>{photoCount(new Set(photoPlan.attachments.map((item) => item.assetId)).size)} · {placementCount(plan.counts.features)} i GML-filen
      {!plan.photoScope && photoPlan.excluded.length > 0 && ` · ${placementCount(photoPlan.excluded.length)} uten posisjon utelatt`}</p>}
    {unplaced && <p data-export-excluded>{unplaced}</p>}
    {(photoPlan || notNeededAssets > 0) && <details className="photo-export-disclosure" data-export-technical><summary>Tekniske detaljer</summary>
      {photoPlan && <p data-export-format={photoPlan.profile}>{profile.title}</p>}
      {photoPlan && <p>{plural(photoPlan.counts.uniqueImages, 'unikt bilde', 'unike bilder')} i valgt omfang · {placementCount(photoPlan.counts.totalOccurrences)}</p>}
      {notNeededAssets > 0 && <p>{photoCount(notNeededAssets)} er ikke valgt og er ikke påkrevd av beholdte GMI-lenker. Disse er forskjellige fra plasseringene du har valgt Ikke med for.</p>}
    </details>}
    <p className="photo-export-hint">Dette er eksportkontroll, ikke en ny Validator-kjøring eller full XSD-sertifisering. Originalfilen endres ikke.</p>
  </>;
}

/** Pakke: the package and its download; findings stay in Kontroll. */
function PackageDetails({ review, status, recorded }) {
  const { plan } = review;
  return <>
    <p className="delivery-package-line"><strong data-export-filename="" data-downloaded-filename={status === 'done' ? '' : undefined}>{plan.filename}</strong>
      <span className="text-gmi-text-muted" data-export-package-facts> · {deliveryPackageFacts(plan).join(' · ')}</span></p>
    <p className="delivery-review-status" data-review-status>{deliveryReviewStatus(plan)}</p>
    <section className="delivery-inventory" aria-label="Innhold i leveransen"><h4>Innhold i leveransen</h4>
      <DeliveryInventory plan={plan} />
      <p>Leveranserapporten lastes ned separat.{plan.mode !== 'gmi-only' && ' Den legges ikke i ZIP-filen.'}</p>
    </section>
    {status === 'done' && plan.gmiFingerprint && <p className="photo-export-hint">SHA-256 for revidert GMI: <code data-downloaded-fingerprint>{plan.gmiFingerprint.replace(/^sha256:/, '')}</code></p>}
    {status === 'done' && !recorded && <p role="status">Rettingene er endret eller ikke lenger tilgjengelige. De er fortsatt merket som ikke lastet ned.</p>}
  </>;
}

/** Both entry points use this modal and the same M9 service. No source data or
 * export plans enter the persistent store; returning to Innhold drops review.
 */
export default function DeliveryWizard({ initialMode = 'photos-only', initialPhotoLayerId = '', initialSurveyLayerId = '',
  configs, draft, onConfigCommit, openerRef, resumed = false, onOpenCompletion, onClose }) {
  'use no memo';
  const ref = useRef(null), id = useId(), work = useRef({ active: false, token: 0, busy: false }), urls = useRef(new Set());
  const [selectedMode, setMode] = useState(draft?.mode ?? null);
  const [photoScope, setPhotoScope] = useState(draft?.photoScope ?? DELIVERY_PHOTO_SCOPES.GML_ONLY);
  const [selectedPhotoId, setPhotoId] = useState(draft?.photoId ?? null);
  const [selectedSurvey, setSelectedSurvey] = useState(draft?.surveyId ?? (initialMode === 'gmi-only' ? initialSurveyLayerId : null));
  const [draftConfigs, setDraftConfigs] = useState(() => new Map(draft?.configs));
  const [excluded, setExcluded] = useState(null);
  const [transferInclusion, setTransferInclusion] = useState(null);
  const [reportError, setReportError] = useState(null);
  const [state, dispatch] = useReducer(deliveryWizardReducer, DELIVERY_WIZARD_START);
  const layers = useStore((store) => store.layers);
  const photos = usePhotoSession();
  const anchoredSurvey = selectedSurvey ?? initialSurveyLayerId;
  const binding = anchoredSurvey ? loadedGmiSources.begin(anchoredSurvey)?.binding : null;
  const boundPhotos = photos.photoLayers.filter((layer) => layer.spatialSources.some((source) =>
    source.loadedBinding?.inputId === binding?.inputId && source.loadedBinding && loadedGmiSources.isLive(source.loadedBinding)));
  const preferred = committedDeliveryPhotoLayer(configs, anchoredSurvey);
  const photoId = selectedPhotoId ?? (boundPhotos.some(({ id }) => id === preferred) ? preferred
    : initialPhotoLayerId || (boundPhotos.length === 1 ? boundPhotos[0].id : (!anchoredSurvey ? photos.photoLayers[0]?.id : ''))) ?? '';
  const photoLayer = photoSession.getLayer(photoId);
  const surveyId = deliverySurveySelection({ sources: photoLayer?.spatialSources, explicit: selectedSurvey,
    stored: initialSurveyLayerId, isSelectable: (layerId) => isLoadedGmiSurveyLayer(layers[layerId]),
    isAvailable: loadedGmiSources.available, isLive: loadedGmiSources.isLive });
  const gmi = useGmiEditLayer(surveyId, { autoOpen: Boolean(surveyId) });
  const layerPhotos = photoLayer ? photoSession.getLayerPhotos(photoId) : [];
  const config = draftConfigs.get(photoId) ?? (configs ? photoExportConfigFor(configs, photoId) : DEFAULT_PHOTO_EXPORT_CONFIG);
  const deliveryChoices = photoLayer ? photoSession.getPhotoDeliverySnapshot(photoId) : null;
  const sourceIds = new Set((photoLayer?.spatialSources ?? []).filter((source) =>
    source.loadedBinding?.layerId === surveyId && loadedGmiSources.isLive(source.loadedBinding)).map(({ id }) => id));
  const unscopedChoices = !photoLayer ? boundPhotos.map(({ id }) => photoSession.getPhotoDeliverySnapshot(id)) : [];
  const hasApplicableChoices = deliveryChoices?.removalSelections.some(({ sourceId }) => sourceIds.has(sourceId))
    || unscopedChoices.some((intent) => intent.removalSelections.some((entry) => intent.sources
      .some((source) => source.sourceId === entry.sourceId && source.loadedBinding?.inputId === binding?.inputId)));
  const hasCoordinationChoices = Boolean(hasApplicableChoices || deliveryChoices?.unresolved.some(({ decision }) => ['transfer', 'exclude'].includes(decision)));
  const corrections = deliveryCorrectionCounts(gmi.view, gmi.status);
  const mode = selectedMode ?? (hasApplicableChoices ? 'combined' : corrections.fieldChangeSets || corrections.movedReferences ? 'gmi-only' : initialMode);
  const hasGmi = mode !== 'photos-only', hasPhoto = mode !== 'gmi-only';
  // The descriptive text is the user's once edited; the revision always follows the live source and is never stored.
  const sourceParts = hasGmi ? parseSourceFilename(gmi.descriptor?.filename) : null;
  const suggestedLabel = sourceParts?.descriptive ?? '';
  const label = config.labelEdited ? config.label : suggestedLabel;
  const filenameTimestamp = config.filenameTimestamp !== false, revisionChecked = config.filenameRevision !== false;
  const revision = revisionChecked && sourceParts ? `rev${sourceParts.nextRevision}` : '';
  const changeConfig = (patch) => {
    if (Object.hasOwn(patch, 'label')) patch = { ...patch, labelEdited: patch.labelEdited ?? true };
    setDraftConfigs((current) => new Map(current).set(photoId, { ...(current.get(photoId) ?? config), ...patch }));
  };
  const extension = mode === 'gmi-only' ? '.gmi' : '.zip';
  const filenameIssue = exportFilenamePreview({ descriptive: label, timestamp: filenameTimestamp, revision, extension }).issue;
  const filename = { descriptive: label, timestamp: filenameTimestamp, revision, revisionChecked, showRevision: hasGmi, extension,
    issueText: filenameIssue ? deliveryMessage(filenameIssue) : '',
    onUseSuggestion: sourceParts && config.labelEdited && label !== suggestedLabel ? () => changeConfig({ label: '', labelEdited: false }) : undefined };
  // Field corrections only: a hyperlink transfer is a history entry with changed S_HYPERLINK cells, but split delivery
  // always includes it, so it is neither counted as a field correction nor part of the exclusion confirmation.
  const fieldCount = corrections.fieldCells;
  const needsExclusion = mode === 'split' && corrections.fieldChangeSets > 0;
  const omitsPhotoChoices = mode === 'gmi-only' && hasCoordinationChoices;
  const omitsGmi = mode === 'photos-only' && (corrections.fieldChangeSets > 0 || corrections.movedReferences > 0);
  const scopeBasis = mode === 'photos-only' && photoLayer ? { occurrences: layerPhotos.map((photo) => ({
    occurrenceId: photo.id, assetId: photo.assetId, current: photo.spatial.current,
  })) } : null;
  const scopeOptions = scopeBasis ? new Map(DELIVERY_SCOPE_CHOICES.map(({ scope }) => [scope, deliveryPhotoScope(deliveryChoices, scopeBasis, scope)])) : null;
  const scopedIds = new Set(scopeOptions?.get(photoScope).occurrenceIds);
  const transferredUnplaced = scopeBasis && photoScope !== DELIVERY_PHOTO_SCOPES.GML_ONLY
    ? deliveryTransferredUnplaced({ registry: gmiEditSessions, photoSession, photoLayerId: photoId, occurrenceIds: scopedIds }) : null;
  const transferKey = transferredUnplaced && JSON.stringify([photoScope, transferredUnplaced.key]);
  const includeTransferredUnplaced = Boolean(transferKey) && transferInclusion === transferKey;
  const movedPositions = new Map(includeTransferredUnplaced ? transferredUnplaced.positions.map(({ occurrenceId, current }) => [occurrenceId, current]) : []);
  if (movedPositions.size) scopeOptions.set(photoScope, deliveryPhotoScope(deliveryChoices, {
    occurrences: scopeBasis.occurrences.map((row) => ({ ...row, current: movedPositions.get(row.occurrenceId) ?? row.current })),
  }, photoScope));
  const scopeSummary = scopeOptions?.get(photoScope);
  const scopeNotes = deliveryScopeNotes(scopeSummary, photoScope);
  const needsScopeReview = Boolean(scopeSummary?.review.length) && photoScope !== DELIVERY_PHOTO_SCOPES.ALL;
  const needsAcknowledgement = needsExclusion || omitsPhotoChoices || omitsGmi || scopeNotes.length > 0;
  // A changed session requires renewed acknowledgement, even after an undo/redo.
  const exclusionKey = JSON.stringify([mode, surveyId, photoId, gmi.status?.stateKey, deliveryChoices?.stateKey,
    ...(mode === 'photos-only' ? [photoScope, includeTransferredUnplaced, ...scopeNotes] : []),
    ...unscopedChoices.map(({ stateKey }) => stateKey)]);
  const acknowledgement = needsAcknowledgement ? exclusionKey : null;
  const acknowledged = excluded?.key === exclusionKey && excluded.session === gmi.view?.session;
  if (excluded !== null && !acknowledged) setExcluded(null);
  if (transferInclusion !== null && transferInclusion !== transferKey) setTransferInclusion(null);
  const planStatus = deliveryWizardStatus(state);
  const status = state.review && planStatus !== 'done' && state.review.acknowledgement !== acknowledgement ? 'stale' : planStatus;
  const busy = ['building', 'packaging'].includes(planStatus);
  const scopedPhotos = scopeBasis ? layerPhotos.filter(({ id }) => scopedIds.has(id)).map((photo) => movedPositions.has(photo.id)
    ? { ...photo, spatial: { ...photo.spatial, current: movedPositions.get(photo.id) } } : photo) : layerPhotos;
  const readingCount = photosBeingRead(scopedPhotos);
  const waiting = hasPhoto && readingCount > 0;
  const readinessPhotos = scopeBasis || !state.review ? scopedPhotos
    : layerPhotos.filter((photo) => state.review.plan.photoPlan?.occurrences.some((row) => row.occurrenceId === photo.id));
  const photoReadiness = hasPhoto && photoLayer ? photoExportDeliveryReadiness(readinessPhotos, config, Date.now()) : null;
  const photoModel = photoReadiness ? photoExportDeliveryModel({ photos: scopedPhotos, readiness: photoReadiness }) : null;
  const canBuild = (!hasGmi || gmi.descriptor?.state === 'editable') && (!hasPhoto || photoLayer)
    && (!needsAcknowledgement || acknowledged) && !waiting && !needsScopeReview && (mode !== 'photos-only' || photoModel?.advance.enabled) && !filenameIssue;
  const delivery = photoLayer ? photoSession.getLayerDelivery(photoId) : null;
  const decision = delivery?.summary;
  const omissionSources = photoLayer ? sourceIds : new Set(unscopedChoices.flatMap((intent) => intent.sources
    .filter((source) => source.loadedBinding?.inputId === binding?.inputId).map((source) => source.sourceId)));
  const omissions = deliveryOmissionLines(mode, deliveryOmittedPhotoChoices(mode,
    photoLayer ? [deliveryChoices] : unscopedChoices, omissionSources));
  const acknowledgementLines = [
    needsExclusion && `${fieldCount} ${fieldCount === 1 ? 'endret felt utelates' : 'endrede felt utelates'} fra GMI. Feltrettingene beholdes i Rettinger.`,
    omitsGmi && 'GMI-filen følger ikke med.',
    omitsGmi && fieldCount > 0 && `${fieldCount} ${fieldCount === 1 ? 'endret felt beholdes' : 'endrede felt beholdes'} i Rettinger.`,
    omitsGmi && corrections.movedReferences > 0 && `Flyttede GMI-bildelenker for ${photoCount(corrections.movedPhotos)} beholdes i Rettinger.`,
    ...scopeNotes,
    omitsPhotoChoices && mode === 'gmi-only' && !omissions.length && 'Eksisterende bildelenker beholdes i GMI. Ingen GML-fil for bilder genereres, og ingen bildefiler legges ved.',
    ...omissions,
  ].filter(Boolean);

  useEffect(() => {
    const dialog = ref.current, opener = openerRef?.current || document.activeElement, current = work.current, activeUrls = urls.current;
    current.active = true; dialog.showModal();
    return () => {
      current.active = false; current.token++; dialog.close();
      for (const url of activeUrls) URL.revokeObjectURL(url);
      activeUrls.clear(); if (opener?.isConnected) opener.focus();
    };
  }, [openerRef]);
  useEffect(() => { ref.current.querySelector('[data-export-heading]')?.focus(); }, [state.step]);
  // Readiness/liveness is read on every owner publication, and on visibility
  // return. This also catches a registry invalidation without a page transition.
  const [, refresh] = useState(0);
  useEffect(() => {
    const update = () => refresh((revision) => revision + 1);
    window.addEventListener('focus', update);
    return () => window.removeEventListener('focus', update);
  }, []);

  const saveFile = (blob, filename) => {
    const url = URL.createObjectURL(blob); urls.current.add(url);
    const link = document.createElement('a'); link.href = url; link.download = filename;
    try { document.body.append(link); link.click(); }
    finally { link.remove(); setTimeout(() => { URL.revokeObjectURL(url); urls.current.delete(url); }, 1000); }
  };
  const build = async () => {
    if (!canBuild || work.current.busy) return;
    const run = state.run + 1, token = ++work.current.token;
    work.current.busy = true; setReportError(null); dispatch({ type: 'build', run }); ignoreFollowUpClick();
    try {
      const snapshot = captureDeliverySnapshot({ mode, registry: gmiEditSessions, handle: gmi.view?.handle,
        photoSession, photoLayerId: photoId, photoScope, includeFieldChanges: needsExclusion ? false : undefined, includeTransferredUnplaced });
      const plan = await buildDeliveryPlan(snapshot, { ...config, label, filenameTimestamp, filenameRevision: revisionChecked, revision });
      if (work.current.active && token === work.current.token) dispatch({ type: 'built', run, review: { plan, snapshot, fieldCount, acknowledgement } });
    } catch (error) {
      if (work.current.active && token === work.current.token) dispatch({ type: 'build-failed', run, error: deliveryMessage(error.code) });
    } finally { if (token === work.current.token) work.current.busy = false; }
  };
  const back = () => { if (status !== 'packaging') {
    work.current.token++; work.current.busy = false;
    dispatch(state.step === 'package' && status !== 'stale' ? { type: 'review', run: state.run } : { type: 'back' });
    setReportError(null); ignoreFollowUpClick();
  } };
  const backToContent = () => { if (status !== 'packaging') { work.current.token++; work.current.busy = false; dispatch({ type: 'back' }); setReportError(null); ignoreFollowUpClick(); } };
  const download = async () => {
    if (work.current.busy || !['ready', 'done', 'download-failed'].includes(status)) return;
    const { plan } = state.review, token = ++work.current.token, run = state.run;
    work.current.busy = true; dispatch({ type: 'download', run }); ignoreFollowUpClick();
    try {
      const result = await initiateDeliveryDownload(plan, { save: saveFile, isActive: () => work.current.active && token === work.current.token });
      if (result.started && work.current.active && token === work.current.token) {
        if (hasPhoto) onConfigCommit?.(photoId, { ...config, ...(hasGmi ? { deliverySurveyId: surveyId } : {}) });
        dispatch({ type: 'downloaded', run, recorded: result.recorded });
      }
    } catch (error) {
      if (work.current.active && token === work.current.token) dispatch({ type: typeof error.code === 'string' ? 'invalidate' : 'download-failed', run,
        error: deliveryMessage(error.code ?? 'download-failed') });
    } finally { if (token === work.current.token) work.current.busy = false; }
  };
  const report = () => {
    try {
      if (!state.review.plan.isLive()) throw new Error();
      saveFile(new Blob(['\ufeff', deliveryReport(state.review)], { type: 'text/plain;charset=utf-8' }), state.review.plan.naming.reportFilename);
      setReportError(null);
    } catch { setReportError('Rapporten kunne ikke lastes ned. Kontroller at forhåndsvisningen er gyldig og prøv igjen.'); }
  };
  const close = () => { work.current.active = false; work.current.token++; onClose(); };

  return <dialog ref={ref} className="photo-collection-dialog photo-export-wizard delivery-wizard" aria-labelledby={`${id}-title`}
    data-export-phase={status} data-delivery-step={state.step} onCancel={(event) => { event.preventDefault(); close(); }}
    onClose={(event) => { if (work.current.active && !event.currentTarget.open) close(); }}>
    <div className="photo-collection-frame">
      <header className="photo-collection-header border-b border-gmi-border">
        <div><h2 id={`${id}-title`}>Eksporter leveranse</h2><p className="text-gmi-heading-sm text-gmi-text-muted">Originalfilene endres ikke</p></div>
        <button type="button" className="gmi-focus-ring" aria-label="Lukk eksport" onClick={close}><XIcon size={22} aria-hidden="true" /></button>
      </header>
      <PhotoWizardSteps steps={DELIVERY_STEPS} current={state.step}
        canGoBack={(key) => status !== 'packaging' && (key === 'content' && state.step !== 'content' || key === 'review' && state.step === 'package' && status !== 'stale')}
        onBack={(key) => key === 'review' ? back() : backToContent()} />
      {state.step === 'content' ? <div className="delivery-body delivery-content" data-export-step="delivery">
        <section>
          <h3 tabIndex={-1} data-export-heading>{waiting ? 'Leser bildedata …' : 'Velg innhold'}</h3>
          <fieldset><legend className="sr-only">Leveransemåte</legend>{DELIVERY_CHOICES.map((choice) => <PhotoSourceOption key={choice.mode}
            name={`${id}-delivery-mode`} value={choice.mode} label={choice.title} hint={choice.text} checked={mode === choice.mode}
            onChange={(value) => { setMode(value); setExcluded(null); setTransferInclusion(null); }} />)}</fieldset>
        </section>
        <section className="delivery-settings">
          {hasGmi && <label>GMI-kartlag<select className="gmi-focus-ring" aria-label="GMI-kartlag" value={surveyId} onChange={(event) => { setSelectedSurvey(event.target.value); setExcluded(null); }}>
            <option value="">Velg GMI-kartlag</option>{Object.values(layers).filter(isLoadedGmiSurveyLayer).map((layer) => <option key={layer.id} value={layer.id}>{layer.name}</option>)}
          </select></label>}
          {hasPhoto && <label>Fotolag<select className="gmi-focus-ring" aria-label="Fotolag" value={photoId} onChange={(event) => { setPhotoId(event.target.value); setExcluded(null); setTransferInclusion(null); }}>
            <option value="">Velg fotolag</option>{photos.photoLayers.map((layer) => <option key={layer.id} value={layer.id}>{layer.name}</option>)}
          </select></label>}
          {mode === 'photos-only' && <fieldset className="[&_input]:accent-gmi-interactive"><legend>Bildeomfang</legend>{DELIVERY_SCOPE_CHOICES.map(({ scope, title, text }) => <PhotoSourceOption key={scope}
            name={`${id}-photo-scope`} value={scope} label={title} hint={text} checked={photoScope === scope}
            onChange={(value) => { setPhotoScope(value); setExcluded(null); setTransferInclusion(null); }}>
            {scopeOptions && <p data-scope-count>{deliveryScopeCount(scopeOptions.get(scope).placed)} med godkjent posisjon</p>}
          </PhotoSourceOption>)}</fieldset>}
          {hasGmi && <p>{fieldCount} {fieldCount === 1 ? 'endret felt' : 'endrede felt'} i {corrections.fieldChangeSets} {corrections.fieldChangeSets === 1 ? 'retting' : 'rettinger'}.</p>}
          {hasGmi && corrections.movedReferences > 0 && <p data-delivery-moved-links>{mode === 'split' ? 'Flyttede bildelenker inkluderes' : 'Flyttede bildelenker tas med'}: {photoCount(corrections.movedPhotos)} · {corrections.movedReferences} {corrections.movedReferences === 1 ? 'bildereferanse' : 'bildereferanser'} til et annet punktobjekt.</p>}
          {hasGmi && gmi.descriptor?.state !== 'editable' && <p role="status">{gmi.descriptor?.state === 'loading' ? 'Leser GMI-kilden …' : 'Velg et GMI-kartlag som kan rettes sikkert.'}</p>}
          {needsAcknowledgement ? <div className="delivery-exclusion">
            <div id={`${id}-omissions`} data-delivery-exclusion-note>{acknowledgementLines.map((line) => <p key={line}>{line}</p>)}</div>
            <label className="mt-2 block"><input type="checkbox" data-delivery-acknowledgement aria-describedby={`${id}-omissions`}
              className="accent-gmi-interactive gmi-focus-ring" checked={acknowledged}
              onChange={(event) => setExcluded(event.target.checked ? { key: exclusionKey, session: gmi.view?.session } : null)} /> {ACKNOWLEDGEMENT_LABELS[mode]}</label>
          </div> : <PhotoOmissions lines={omissions} />}
          {hasPhoto ? <PhotoExportSettings config={{ ...config, label }} onConfigChange={changeConfig} filename={filename} />
            : <ExportFilenameEditor filename={filename} onConfigChange={changeConfig} />}
          {hasPhoto && photoLayer && <>
            {mode === 'photos-only' ? <><p data-delivery-state={needsScopeReview ? 'blocked' : photoModel.state}>{needsScopeReview ? 'Krever gjennomgang' : photoModel.heading}</p>
              {needsScopeReview && <p role="status">{deliveryMessage('unresolved-decisions')}</p>}
              {!needsScopeReview && <PhotoExportStatus readiness={photoReadiness} reading={waiting} />}
              {photoModel.blockers.length > 0 && !waiting && <PhotoExportDiagnostics groups={photoModel.blockers} />}
              {photoModel.checks.length > 0 && !waiting && <ul className="photo-completion-notes">{photoModel.checks.map((item) => <li key={item.code}>{item.text}</li>)}</ul>}
              {photoModel.excludedText && <p data-export-excluded>{photoModel.excludedText}</p>}
              {transferredUnplaced && <label className="delivery-exclusion" data-delivery-transfer-inclusion><input type="checkbox" className="accent-gmi-interactive gmi-focus-ring" aria-label="Ta med flyttede bilder som var uplassert"
                checked={includeTransferredUnplaced} onChange={(event) => setTransferInclusion(event.target.checked ? transferKey : null)} /> Ta med {photoCount(transferredUnplaced.assets)} som var uplassert før bildelenken ble flyttet, på mottakerens GMI-posisjon. Uten bekreftelse utelates {transferredUnplaced.assets === 1 ? 'bildet' : 'bildene'} fra GML.</label>}
              </>
              : <p>{placementCount(decision?.occurrences.transfer ?? 0)} er valgt for overføring til GML. {placementCount(decision?.occurrences.include ?? 0)} er valgt uten GMI-lenke.
                {' '}{placementCount(decision?.occurrences.exclude ?? 0)} er valgt Ikke med i leveransen. Endre valgene under Samlet levering i FOTO.</p>}
            {onOpenCompletion && photoId === initialPhotoLayerId && <button type="button" className={photoSourceButton} data-export-completion
              onClick={() => onOpenCompletion({ mode, photoScope, photoId, surveyId, configs: draftConfigs })}>Fullfør opplysninger…</button>}
          </>}
          {hasPhoto && !photoLayer && <p>Last inn bilder i FOTO før du velger en bildeleveranse.</p>}
          {waiting && <p role="status">Leser bildedata … Vent før du kontrollerer leveransen.</p>}
        </section>
      </div> : <div className="delivery-body" data-export-step={state.step} data-package-state={status}>
        <h3 tabIndex={-1} data-export-heading aria-live="polite"><PhotoExportTone tone={['blocked', 'failed', 'download-failed'].includes(status) ? 'stop' : status === 'stale' ? 'caution' : busy ? 'wait' : 'good'} />{status === 'ready' && state.step === 'package' ? 'Klar til nedlasting' : HEADINGS[status]}</h3>
        {status === 'stale' && <p role="alert">{deliveryMessage('stale-plan')}</p>}
        {state.error && <p role="alert">{state.error}</p>}
        {state.review && status !== 'stale' && <>
          {state.review.plan.mode !== 'gmi-only' && <p data-export-zip={state.review.plan.naming.zipFilename} data-export-gml={state.review.plan.photoPlan ? state.review.plan.naming.gmlFilename : ''} />}
          {state.step === 'review' ? <ReviewDetails review={state.review} photoReadiness={photoReadiness} />
            : <PackageDetails review={state.review} status={status} recorded={state.recorded} />}
        </>}
        {reportError && <p role="alert">{reportError}</p>}
      </div>}
      <footer className="photo-import-footer border-t border-gmi-border" data-export-footer>
        {state.step === 'package' && <button type="button" className={`${photoSourceButton} delivery-footer-report`}
          disabled={busy || status === 'stale'} onClick={report} data-export-report>Last ned rapport</button>}
        {state.step === 'content' && <p className="photo-export-footer-status" role="status">{resumed && 'Kontrollen er oppdatert. '}{waiting ? photoReadingNote(readingCount)
          : needsScopeReview ? 'Krever gjennomgang i FOTO.' : mode === 'photos-only' && photoModel ? photoModel.advance.reason || `${photoCount(photoReadiness.counts.assets)} i pakken` : ''}</p>}
        <div className="delivery-footer-actions">
          <button type="button" className={photoSourceButton} onClick={close} data-export-cancel>{status === 'done' ? 'Lukk' : 'Avbryt'}</button>
          {state.step === 'content' ? <button type="button" className={primary} data-export-advance disabled={!canBuild} onClick={build}>Kontroller leveransen</button> : <>
            <button type="button" className={photoSourceButton} disabled={status === 'packaging'} onClick={back} data-export-back>{status === 'stale' ? 'Tilbake og kontroller på nytt' : 'Tilbake'}</button>
            {state.step === 'review' && <button type="button" className={primary} data-export-next disabled={status !== 'ready'} onClick={() => { dispatch({ type: 'package', run: state.run }); ignoreFollowUpClick(); }}>Neste</button>}
            {state.step === 'package' && <button type="button" className={`${primary} delivery-final-action`} data-export-download aria-busy={busy} disabled={busy || !['ready', 'done', 'download-failed'].includes(status)} onClick={download}>
              <DownloadSimpleIcon size={16} weight="regular" aria-hidden="true" />{busy ? 'Lager leveransen …' : state.review.plan.mode === 'gmi-only' ? 'Last ned GMI' : 'Last ned ZIP'}
            </button>}
          </>}
        </div>
      </footer>
    </div>
  </dialog>;
}
