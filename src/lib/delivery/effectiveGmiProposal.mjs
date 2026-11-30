import { buildDeliveryGmiProposal, captureDeliverySnapshot } from './deliveryPlan.mjs';

const issued = new WeakMap();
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
      candidates.push({ id: layer.id, live: bound.length === 1 });
    }
  }
  if (preferredLive) return candidates.some(({ id }) => id === preferredLayerId)
    ? { photoLayerId: preferredLayerId } : CORRECTIONS;
  if (!candidates.length) return CORRECTIONS;
  if (candidates.length !== 1 || liveCount > 1) return { code: 'proposal-photo-layer-ambiguous' };
  if (!candidates[0].live) return { code: 'loaded-gmi-binding-required' };
  return { photoLayerId: candidates[0].id };
}

/**
 * Observe committed FOTO state for one immutable Rettinger session. Once invalidated,
 * an issued basis stays stale even if later FOTO edits restore the same bytes.
 */
export function watchEffectiveGmiProposal({ registry, handle, session, photoSession, configFor, preferredLayerId, onChange }) {
  let active = null;
  let scopeKey;
  let disposed = false;
  const refresh = () => {
    if (disposed) return;
    if (registry.resolve(handle).session !== session) { active = null; return; }
    const scope = proposalScope(photoSession, handle, preferredLayerId);
    const key = scope.photoLayerId ?? scope.code ?? null;
    if (key === scopeKey && (!active || active.snapshot.isLive())) return;
    scopeKey = key;
    active = null;
    if (!scope.photoLayerId) {
      onChange(scope.code ? blocked([{ code: scope.code }]) : CORRECTIONS);
      return;
    }

    let snapshot;
    try { snapshot = captureDeliverySnapshot({ registry, handle, photoSession, photoLayerId: scope.photoLayerId }); }
    catch (error) { onChange(blocked([{ code: error.code || 'delivery-generation-failed' }])); return; }
    const operation = { snapshot };
    active = operation;
    const isLive = () => active === operation && !disposed && snapshot.isLive();
    onChange({ status: 'pending' });
    void Promise.resolve().then(() => isLive() && buildDeliveryGmiProposal(snapshot, configFor(scope.photoLayerId))).then((proposal) => {
      if (!proposal) return;
      if (disposed || active !== operation || registry.resolve(handle).session !== session) return;
      if (!isLive()) { refresh(); return; }
      if (!proposal.ok) { onChange(blocked(proposal.errors)); return; }
      const basis = Object.freeze({});
      issued.set(basis, { registry, handle, session, dataset: proposal.dataset, isLive });
      onChange({ status: 'verified', basis, dataset: proposal.dataset, isLive, photoLayerId: scope.photoLayerId,
        getLinkSource: () => isLive() ? proposal.getLinkSource() : null });
    }).catch(() => {
      if (isLive()) onChange(blocked([{ code: 'delivery-generation-failed' }]));
    });
  };
  const unsubscribe = photoSession.subscribe(refresh);
  refresh();
  return () => { disposed = true; active = null; unsubscribe(); };
}

export function resolveEffectiveGmiDataset(basis, registry, handle, session) {
  const proof = issued.get(basis);
  return proof?.registry === registry && proof.handle === handle && proof.session === session && proof.isLive() ? proof.dataset : null;
}
