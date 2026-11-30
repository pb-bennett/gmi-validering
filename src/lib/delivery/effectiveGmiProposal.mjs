import { buildDeliveryGmiProposal, captureDeliverySnapshot } from './deliveryPlan.mjs';
import { normalizeExportContext, PHOTO_EXPORT_REQUIREMENTS } from '../photos/export/photoExportRules.mjs';
import { committedDeliveryPhotoLayer, DEFAULT_PHOTO_EXPORT_CONFIG, photoExportConfigFor } from '../photos/photoExportConfig.mjs';

const issued = new WeakMap();
const retained = new WeakMap(); // Registry -> current observer per exact survey handle.
const CORRECTIONS = Object.freeze({ status: 'corrections' });
const blocked = (errors) => ({ status: 'blocked', errors });

function proposalScope(photoSession, handle, preferredLayerId) {
  const candidates = [];
  let liveCount = 0;
  let preferredLive = false;
  for (const layer of photoSession.getSnapshot().photoLayers) {
    const sources = layer.spatialSources.filter((source) => source.kind === 'gmi' && source.fingerprint === handle.fingerprint);
    const bound = sources.filter(({ loadedBinding }) => loadedBinding?.layerId === handle.layerId
      && loadedBinding.inputId === handle.inputId && loadedBinding.live !== false);
    if (bound.length) liveCount++;
    if (bound.length === 1 && layer.id === preferredLayerId) preferredLive = true;
    // A known foreign input with identical bytes must never donate its decisions.
    const relevantSources = sources.filter(({ loadedBinding }) => !loadedBinding || loadedBinding.layerId === handle.layerId);
    const lostSource = !relevantSources.length && layer.photoIds.some((id) => {
      const occurrence = photoSession.getPhoto(id)?.occurrence;
      return occurrence?.sourceFingerprint === handle.fingerprint
        && !layer.spatialSources.some((source) => source.id === occurrence.sourceId);
    });
    if (!relevantSources.length && !lostSource) continue;
    const intent = photoSession.getPhotoDeliverySnapshot(layer.id);
    const relevant = (entry) => relevantSources.some(({ id }) => id === entry.sourceId)
      || (entry.sourceFingerprint === handle.fingerprint && !intent.sources.some(({ sourceId }) => sourceId === entry.sourceId));
    if ([...intent.removalSelections, ...intent.unresolved].some(relevant)) {
      candidates.push({ photoLayerId: layer.id, live: bound.length === 1,
        usesPhotoConfig: Boolean(intent.transfers.length || intent.included.length) });
    }
  }
  if (preferredLive) return candidates.find(({ photoLayerId }) => photoLayerId === preferredLayerId) ?? CORRECTIONS;
  if (!candidates.length) return CORRECTIONS;
  if (candidates.length !== 1 || liveCount > 1) return { code: 'proposal-photo-layer-ambiguous' };
  if (!candidates[0].live) return { code: 'loaded-gmi-binding-required' };
  return candidates[0];
}

function readinessConfig({ profile, crs, context } = {}) {
  profile ??= DEFAULT_PHOTO_EXPORT_CONFIG.profile;
  return { profile, crs: profile === 'gemini-legacy2019' ? undefined : crs,
    context: PHOTO_EXPORT_REQUIREMENTS[profile]?.context ? normalizeExportContext(context) : undefined };
}

function createObserver({ registry, handle, session, photoSession, remove }) {
  const listeners = new Set();
  let configFor, preferredLayerId;
  let active = null;
  let current = null;
  let scopeKey;
  let configKey;
  let disposed = false;
  const publish = (state) => {
    current = state;
    for (const listener of listeners) listener(state);
  };
  const invalidate = () => {
    active?.controller.abort();
    active = null;
    if (current?.basis) issued.delete(current.basis);
    current = null;
  };
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    invalidate();
    unsubscribePhotos();
    unsubscribeRegistry();
    remove();
    publish(null);
    listeners.clear();
  };
  const refresh = (start = listeners.size > 0) => {
    if (disposed) return;
    if (registry.resolve(handle).session !== session) { dispose(); return; }
    const scope = proposalScope(photoSession, handle, preferredLayerId);
    const key = scope.photoLayerId ?? scope.code ?? null;
    const configuration = scope.usesPhotoConfig ? readinessConfig(configFor(scope.photoLayerId)) : undefined;
    const settings = JSON.stringify(configuration);
    if (current && key === scopeKey && settings === configKey && (!active || active.snapshot.isLive())) return;
    if (disposed) return; // A source check can synchronously trigger registry disposal.
    invalidate();
    scopeKey = key;
    configKey = settings;
    if (!scope.photoLayerId) {
      publish(scope.code ? blocked([{ code: scope.code }]) : CORRECTIONS);
      return;
    }
    if (!start) return;

    let snapshot;
    try { snapshot = captureDeliverySnapshot({ registry, handle, photoSession, photoLayerId: scope.photoLayerId }); }
    catch (error) { if (!disposed) publish(blocked([{ code: error.code || 'delivery-generation-failed' }])); return; }
    if (disposed) return;
    const controller = new AbortController();
    const operation = { snapshot, controller };
    active = operation;
    const isLive = () => active === operation && snapshot.isLive() && active === operation;
    publish({ status: 'pending' });
    void Promise.resolve().then(() => isLive() && buildDeliveryGmiProposal(snapshot, configuration, { signal: controller.signal })).then((proposal) => {
      if (active !== operation) return;
      if (!isLive()) { refresh(); return; }
      if (!proposal) return;
      if (!proposal.ok) { publish(blocked(proposal.errors)); return; }
      const basis = Object.freeze({});
      issued.set(basis, { registry, handle, session, dataset: proposal.dataset, isLive });
      publish({ status: 'verified', basis, dataset: proposal.dataset, isLive, photoLayerId: scope.photoLayerId,
        getLinkSource: () => isLive() ? proposal.getLinkSource() : null });
    }).catch(() => {
      if (isLive()) publish(blocked([{ code: 'delivery-generation-failed' }]));
    });
  };
  const unsubscribePhotos = photoSession.subscribe(() => refresh());
  const unsubscribeRegistry = registry.subscribe(() => refresh());
  const configure = (options, start) => {
    ({ configFor, preferredLayerId } = options);
    refresh(start);
  };
  return {
    session, photoSession, dispose, configure,
    subscribe(onChange) {
      if (disposed) return () => {};
      listeners.add(onChange);
      onChange(current);
      return () => listeners.delete(onChange);
    },
  };
}

export function effectiveGmiProposalOptions(configs, surveyId) {
  return { preferredLayerId: committedDeliveryPhotoLayer(configs, surveyId),
    configFor: (layerId) => configs ? photoExportConfigFor(configs, layerId) : DEFAULT_PHOTO_EXPORT_CONFIG };
}

// The page owns committed settings and keeps dormant observers on the same basis as mounted views.
export function syncEffectiveGmiProposalConfigs(registry, configs) {
  for (const [handle, observer] of retained.get(registry) ?? []) {
    observer.configure(effectiveGmiProposalOptions(configs, handle.layerId));
  }
}

/** A consumer may leave and return without invalidating a live proof or pending operation. */
export function watchEffectiveGmiProposal({ registry, handle, session, photoSession, configFor, preferredLayerId, onChange }) {
  if (registry.resolve(handle).session !== session) return () => {};
  let observers = retained.get(registry);
  if (!observers) retained.set(registry, observers = new Map());
  let observer = observers.get(handle);
  if (observer && (observer.session !== session || observer.photoSession !== photoSession)) {
    observer.dispose();
    observer = null;
  }
  if (!observer) {
    observer = createObserver({ registry, handle, session, photoSession, remove: () => observers.delete(handle) });
    observers.set(handle, observer);
  }
  observer.configure({ configFor, preferredLayerId }, true);
  return observer.subscribe(onChange);
}

export function resolveEffectiveGmiDataset(basis, registry, handle, session) {
  const proof = issued.get(basis);
  return proof?.registry === registry && proof.handle === handle && proof.session === session && proof.isLive() ? proof.dataset : null;
}
