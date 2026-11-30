// M5C orchestration. Rules, applicability, parsing and mutations remain in M1/M2.
import { getGmiDocumentDataset, gmiSourceIntact } from './gmi-edit/index.mjs';
import { getDatasetRevision } from './validation-v2/datasetRevision.js';
import { compareGmiValidationRuns } from './validation-v2/findingDiff.js';
import { resolveEffectiveGmiDataset } from './delivery/effectiveGmiProposal.mjs';
export { compareGmiValidationRuns } from './validation-v2/findingDiff.js';

export const validatorCheckCount = (summary) => summary.checkFindingCount + summary.indeterminateFindingCount;
export function buildGmiValidationComparison(session, validation, referenceDate) {
  if (!validation.ok) return { ok: false, code: 'proposed-validation-failed' };
  if (session.layerId !== validation.original.layerId || validation.original.runContext.referenceDate !== referenceDate) return { ok: false, code: 'comparison-mismatch' };
  return { ok: true, session, fingerprint: session.document.fingerprint, referenceDate,
    effectiveKey: validation.proposed.effectiveKey, validation,
    ...compareGmiValidationRuns(validation.original, validation.revised, getGmiDocumentDataset(session.document), validation.proposed.dataset) };
}

export function isCurrentGmiComparison(comparison, session, referenceDate) {
  return Boolean(comparison?.ok && comparison.session === session && comparison.fingerprint === session?.document.fingerprint && comparison.referenceDate === referenceDate);
}

export const VALIDATOR_CORRECTION_STALE = 'Kildegrunnlaget for Validator-utvalget er endret. Gå tilbake til Validator og lag et nytt utvalg.';

/** Navigation only: checked source identities, without a field or editing permission. */
export function validatorSelectionHandoff(handoff, view, layer) {
  const fail = () => ({ ok: false, code: 'stale-session', message: VALIDATOR_CORRECTION_STALE });
  const binding = handoff?.binding;
  if (handoff?.kind !== 'validator-selection' || !binding || !view?.session || !view.handle || !layer
    || binding.layerId !== layer.id || binding.layerId !== view.session.layerId
    || view.handle.layerId !== layer.id || binding.sessionId !== view.handle.sessionId
    || handoff.sessionId !== binding.sessionId || handoff.session !== view.session
    || handoff.document !== view.document || view.session.document !== view.document
    || !binding.fingerprint || binding.fingerprint !== view.document.fingerprint
    || view.handle.fingerprint !== binding.fingerprint || !view.document.editable || !gmiSourceIntact(view.document)
    || !['point', 'line'].includes(handoff.scope) || !Array.isArray(handoff.keys) || !handoff.keys.length
    || !['original', 'proposed'].includes(handoff.provenance?.datasetKind)) return fail();
  const objects = handoff.scope === 'point' ? 'points' : 'lines';
  const dataset = getGmiDocumentDataset(view.document);
  for (const key of handoff.keys) {
    const match = /^(point|line):(0|[1-9]\d*)$/.exec(key);
    if (!match || match[1] !== handoff.scope) return fail();
    const index = Number(match[2]), source = dataset[objects]?.[index], object = layer.data?.[objects]?.[index];
    if (!Number.isSafeInteger(index) || !source || !object || source.id !== object.id
      || (source.guid ?? null) !== (object.guid ?? null)) return fail();
  }
  if (new Set(handoff.keys).size !== handoff.keys.length) return fail();
  const provenance = { ...handoff.provenance, ruleIds: [...(handoff.provenance.ruleIds || [])] };
  const keys = [...handoff.keys], focus = keys.length === 1
    ? { scope: handoff.scope, sourceIndex: Number(keys[0].split(':')[1]) } : null;
  return { ok: true, datasetKind: provenance.datasetKind,
    // H4: geometry and handed-off keys stay with the workspace as the Validator return context.
    handoff: { mode: focus ? 'object' : 'batch', focus, provenance, geometryScope: handoff.scope, keys: [...keys] },
    selection: { binding: { ...binding }, host: { kind: 'rettinger' }, scope: handoff.scope, keys,
      anchor: null, showOnly: keys.length > 1, origin: { kind: 'validator-selection', ...provenance, count: keys.length } } };
}

/** Who chose a layer's Validator dataset: the user (dataset menu, Original/Foreslått buttons) or a navigation default. */
export const GMI_VALIDATOR_DATASET_BY = Object.freeze({ USER: 'user', AUTO: 'auto' });

/**
 * H4 «Åpne Validator»: an explicit dataset choice is kept; otherwise Foreslått
 * when the layer has corrections, else Original. Navigation only.
 */
export function gmiValidatorDefaultDataset({ stored = null, storedBy = null, changeSetCount = 0 } = {}) {
  if (storedBy === GMI_VALIDATOR_DATASET_BY.USER && ['original', 'proposed'].includes(stored)) return { dataset: stored, by: GMI_VALIDATOR_DATASET_BY.USER };
  return { dataset: changeSetCount > 0 ? 'proposed' : 'original', by: GMI_VALIDATOR_DATASET_BY.AUTO };
}

/**
 * H4: where «Tilbake til Validator» / «Kontroller i Validator (Foreslått)» lead.
 * Only a Validator selection handoff carries rule context; ordinary workspaces
 * and ChangeSets that touch none of the handed-off objects get none.
 * Foreslått when corrections exist (always for a staged ChangeSet), otherwise Original.
 */
export function gmiValidatorReturnTarget(layerId, handoff, { changeSetCount = 0, changeSet = null } = {}) {
  const provenance = handoff?.provenance, geometryScope = handoff?.geometryScope;
  if (!layerId || typeof provenance?.canonicalFieldId !== 'string' || !provenance.canonicalFieldId
    || !['point', 'line'].includes(geometryScope)) return null;
  if (changeSet) {
    const keys = new Set(Array.isArray(handoff.keys) ? handoff.keys : []);
    if (!changeSet.cells?.some((cell) => keys.has(`${cell.scope}:${cell.sourceIndex}`))) return null;
  }
  return Object.freeze({
    layerId, dataset: changeSet || changeSetCount > 0 ? 'proposed' : 'original',
    ruleId: provenance.ruleIds?.[0] || provenance.canonicalFieldId, geometryScope,
    fieldLabel: String(provenance.fieldLabel || provenance.canonicalFieldId),
  });
}

// Resolve an inspection against the exact verified session, never another layer
// or a replacement source. The original imported layer stays untouched.
export function validatorInspectionLayer(registry, layer, basis) {
  if (!basis) return layer;
  if (!layer || basis.layerId !== layer.id) return null;
  const handle = registry.getHandle(layer.id);
  const resolved = registry.resolve(handle);
  if (!resolved.ok || resolved.session !== basis.session) return null;
  const dataset = basis.effectiveBasis
    ? resolveEffectiveGmiDataset(basis.effectiveBasis, registry, handle, resolved.session)
    : registry.proposed(handle).dataset;
  if (!dataset || getDatasetRevision(dataset) !== basis.datasetRevision) return null;
  return { ...layer, data: dataset };
}
