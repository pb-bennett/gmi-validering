// M05: Masseendring eligibility for advisory (SJEKK) applicability findings. Synthetic fixtures only.
import assert from 'node:assert/strict';
import test from 'node:test';
import { buildGmiFieldBatch, dryRunGmiFieldBatch, getGmiFieldBatchApproval, prepareGmiFieldBatch } from '../src/lib/gmiFieldBatchPlan.mjs';
import { gmiBatchManualCandidates, gmiBatchRiskReasons, gmiCurrentFindingSplit, gmiFieldInspectorRows } from '../src/lib/gmiBatchInspectorView.mjs';
import { compileGmiEffectiveEdits, createGmiEditSession, getGmiProposedBytes, getGmiProposedState, getGmiSourceBytes,
  loadGmiSourceDocument, redoGmiEdit, stageGmiChangeSet, undoGmiEdit } from '../src/lib/gmi-edit/index.mjs';
import { gmiFieldBatchFixture } from './helpers/gmiFieldBatchFixture.mjs';
import { gmiEditBatchFixture } from './helpers/gmiEditBatchFixture.mjs';
import { loadGmiDocument, verifyCellChanges } from './helpers/gmiEditHarness.mjs';

const immediate = { yieldWork: async () => {}, referenceDate: '2026-12-07' };
const WIDTH_RULE = 'innmaling.point.width.integer';

async function setup(bytes) {
  const document = await loadGmiSourceDocument(bytes);
  assert(document.editable);
  return { bytes, document, session: createGmiEditSession(document, { layerId: 'm05' }),
    handle: { layerId: 'm05', sessionId: 'm05-session', fingerprint: document.fingerprint } };
}
const selected = (view, scope, indices) => ({ scope, keys: indices.map((i) => `${scope}:${i}`), binding: { ...view.handle } });
async function preview(view, selection, sourceKey, operation, value) {
  const result = await prepareGmiFieldBatch(view, { selection, scope: selection.scope, sourceKey, operation, value }, immediate);
  assert(result.ok, result.code);
  return result.preview;
}
function stageAndVerify(view, batch) {
  assert(batch.ok, batch.code);
  const staged = stageGmiChangeSet(view.session, batch.changeSet);
  assert(staged.ok);
  const proposed = getGmiProposedState(staged.session);
  assert(proposed.ok);
  const edits = compileGmiEffectiveEdits(staged.session);
  assert(edits.ok);
  assert.deepEqual(verifyCellChanges(loadGmiDocument(view.bytes), getGmiProposedBytes(proposed),
    edits.edits.map(({ target, lexeme }) => ({ ...target, lexeme }))).failures, []);
  assert.deepEqual(getGmiSourceBytes(view.document), view.bytes, 'the immutable original is untouched');
  return staged.session;
}
const widthFindings = (row) => (row.currentFindings || []).filter((finding) => finding.ruleId === WIDTH_RULE);

// Index: 0–3 ANB (no approved Bredde applicability → UNRESOLVED), 4 KUM (required), 5 STR (not applicable),
// 6 INR (optional, supported), 7 ANB already empty.
const fixture = () => gmiFieldBatchFixture({ pointFields: ['Tema', 'Bredde', 'Merknad'],
  points: [['ANB', '650', ''], ['ANB', '800', ''], ['ANB', '650', ''], ['ANB', '650', ''], ['KUM', '1000', ''],
    ['STR', '600', ''], ['INR', '', ''], ['ANB', '', '']] });

test('reported case: clearing Bredde on three ANB with SJEKK needs no per-object inclusion and resolves the SJEKK', async () => {
  const view = await setup(fixture());
  const selection = selected(view, 'point', [0, 1, 2]);
  const plan = await preview(view, selection, 'Bredde', 'clear');
  // The Validator's assessment is unchanged and visible: each selected ANB has an advisory SJEKK on Bredde.
  for (const row of plan.rows) {
    assert.equal(row.applicability, 'UNRESOLVED');
    assert.deepEqual(widthFindings(row).map((finding) => finding.state), ['CHECK']);
    assert.equal(row.reason, null, 'removing a value the Validator does not expect is not an applicability override');
    assert.equal(row.applicabilityExempt, 'clear');
    assert.equal(row.defaultIncluded, true);
    assert.equal(row.proposedOutcome.state, 'PASS');
  }
  assert.deepEqual(gmiCurrentFindingSplit(plan, selection).counts, { FEIL: 0, SJEKK: 3, none: 0, unknown: 0 });
  assert.deepEqual(gmiBatchManualCandidates(plan, selection), [], 'nothing left for «Tillat manuelt utvalg»');

  let batch = buildGmiFieldBatch(view.session, plan); // no override approval
  assert(batch.ok, batch.code);
  assert.deepEqual(batch.changeSet.cells.map((cell) => [cell.sourceIndex, cell.previous, cell.next]), [[0, '650', ''], [1, '800', ''], [2, '650', '']]);
  assert.equal(batch.changeSet.intent.operation, 'clear');
  assert.equal(batch.changeSet.intent.excluded.notApplicable, 0);
  const table = gmiFieldInspectorRows(plan, batch, selection, false, false);
  assert.deepEqual(Object.values(table).map((row) => row.outcome), ['change', 'change', 'change']);

  assert.equal(getGmiFieldBatchApproval(view.session, batch, immediate).code, 'dry-run-required', 'the full-control gate is kept');
  batch = await dryRunGmiFieldBatch(view.session, batch, immediate);
  assert(batch.ok, batch.code);
  assert.equal(batch.dryRun.diff.newCounts.fail, 0);
  assert.equal(batch.dryRun.diff.newCounts.check, 0);
  assert.equal(batch.dryRun.resolved.filter((finding) => finding.ruleId === WIDTH_RULE && finding.state === 'CHECK').length, 3);
  assert(getGmiFieldBatchApproval(view.session, batch, immediate).ok);
  // Exactly one confirmation remains: populated values are removed. No manual-override reason.
  assert.deepEqual(gmiBatchRiskReasons({ manualRows: [], changeSetCounts: batch.changeSet.counts, newFail: batch.dryRun.diff.newCounts.fail }), ['overwrite']);

  const staged = stageAndVerify(view, batch);
  const after = getGmiProposedState(staged);
  assert.deepEqual(after.dataset.points.map((point) => String(point.attributes.Bredde ?? '')), ['', '', '', '650', '1000', '600', '', ''],
    'the unselected ANB (index 3) and every other object keep their values');
  const undone = undoGmiEdit(staged);
  assert(undone.ok);
  assert.deepEqual(getGmiProposedBytes(getGmiProposedState(undone.session)), view.bytes, 'undo restores the exact original bytes');
  const redone = redoGmiEdit(undone.session);
  assert(redone.ok);
  assert.deepEqual(getGmiProposedBytes(getGmiProposedState(redone.session)), getGmiProposedBytes(after));
});

test('clear across mixed applicability keeps the new-FEIL gate for required fields and never widens the selection', async () => {
  const view = await setup(fixture());
  const selection = selected(view, 'point', [0, 4, 5, 6, 7]);
  const plan = await preview(view, selection, 'Bredde', 'clear');
  const rows = Object.fromEntries(plan.rows.map((row) => [row.sourceIndex, row]));
  assert.equal(rows[0].applicabilityExempt, 'clear');
  assert.equal(rows[4].applicability, 'APPLICABLE');
  assert.equal(rows[4].applicabilityExempt, undefined, 'already eligible: no exemption is recorded');
  assert.equal(rows[4].defaultIncluded, true);
  assert.equal(rows[5].applicability, 'NOT_APPLICABLE');
  assert.equal(rows[5].applicabilityExempt, 'clear');
  assert.equal(rows[6].reason, 'already-empty');
  assert.equal(rows[7].reason, 'already-empty');
  assert.equal(rows[7].canInclude, false);
  let batch = buildGmiFieldBatch(view.session, plan);
  assert.deepEqual(batch.changeSet.cells.map((cell) => cell.sourceIndex), [0, 4, 5]);
  batch = await dryRunGmiFieldBatch(view.session, batch, immediate);
  assert(batch.ok, batch.code);
  assert(batch.dryRun.diff.newCounts.fail >= 1, 'clearing required KUM Bredde is a new FEIL');
  const reasons = gmiBatchRiskReasons({ changeSetCounts: batch.changeSet.counts, newFail: batch.dryRun.diff.newCounts.fail, mixedFields: ['Tema'] });
  assert(reasons.includes('new-fail'));
  assert(reasons.includes('overwrite'));
  assert.equal(buildGmiFieldBatch(view.session, plan, { included: new Set(['point:1']) }).code, 'stale-selection',
    'an object outside the selection can never be included');
  assert.equal(buildGmiFieldBatch(view.session, plan, { included: new Set(['point:7']) }).code, 'target-not-allowed');
});

test('writing a value keeps the applicability gate unless the Validator passes the proposed value', async () => {
  const view = await setup(fixture());
  const selection = selected(view, 'point', [0, 5, 6, 7]);
  const set = await preview(view, selection, 'Bredde', 'set', '650');
  const rows = Object.fromEntries(set.rows.map((row) => [row.sourceIndex, row]));
  // ANB: no approved applicability → the proposed value is a SJEKK → manual decision required.
  assert.equal(rows[0].reason, 'unchanged');
  assert.equal(rows[7].reason, 'unresolved');
  assert.equal(rows[7].proposedOutcome.state, 'CHECK');
  assert.equal(rows[7].defaultIncluded, false);
  // STR: explicitly not applicable → gated.
  assert.equal(rows[5].reason, 'not-applicable');
  assert.equal(rows[5].defaultIncluded, false);
  // INR: optional but supported; Validator validates the value normally and passes it → no override needed.
  assert.equal(rows[6].applicability, 'NOT_APPLICABLE', 'coverage reports optional fields as not required');
  assert.equal(rows[6].proposedOutcome.state, 'PASS');
  assert.equal(rows[6].reason, null);
  assert.equal(rows[6].applicabilityExempt, 'validator-pass');
  assert.equal(rows[6].defaultIncluded, true);
  assert.deepEqual(gmiBatchManualCandidates(set, selection), ['point:5', 'point:7']);

  assert.deepEqual(buildGmiFieldBatch(view.session, set).changeSet.cells.map((cell) => cell.sourceIndex), [6]);
  const manual = new Set(['point:5', 'point:6', 'point:7']);
  assert.equal(buildGmiFieldBatch(view.session, set, { included: manual }).code, 'manual-override-not-approved');
  const approved = buildGmiFieldBatch(view.session, set, { included: manual, replace: false, approvals: { allowApplicabilityOverride: true } });
  assert(approved.ok, approved.code);
  assert.deepEqual(approved.changeSet.cells.map((cell) => cell.sourceIndex), [5, 6, 7]);
  const table = gmiFieldInspectorRows(set, approved, selection, true, false);
  assert.equal(table['point:5'].outcome, 'manual');
  assert.equal(table['point:7'].outcome, 'manual');
  assert.equal(table['point:6'].outcome, 'change');
  stageAndVerify(view, approved);

  // M06: a supported field with a value the Validator questions is not "inapplicable". INR Bredde 10 → SJEKK
  // is shown as that SJEKK consequence (as for an applicable KUM), not as a manual applicability override.
  const small = await preview(view, selected(view, 'point', [6]), 'Bredde', 'set', '10');
  assert.equal(small.rows[0].applicability, 'NOT_APPLICABLE', 'coverage is unchanged');
  assert.equal(small.rows[0].fieldSupport, 'OPTIONAL_SUPPORTED');
  assert.equal(small.rows[0].proposedOutcome.state, 'CHECK');
  assert.equal(small.rows[0].reason, null);
  assert.equal(small.rows[0].applicabilityExempt, 'optional-supported');
  assert.equal(small.rows[0].defaultIncluded, true);
  assert(small.rows[0].findings.some((finding) => finding.ruleId === WIDTH_RULE && finding.state === 'CHECK' && finding.batchIntroduced),
    'the questioned value stays visible as a new SJEKK');
  // A truly inapplicable field keeps the gate: STR × Bredde.
  const str = await preview(view, selected(view, 'point', [5]), 'Bredde', 'set', '10');
  assert.equal(str.rows[0].fieldSupport, null);
  assert.equal(str.rows[0].reason, 'not-applicable');
  // Fill-missing follows the same rule.
  const fill = await preview(view, selected(view, 'point', [6, 7]), 'Bredde', 'fill-missing', '650');
  assert.deepEqual(fill.rows.map((row) => [row.reason, row.defaultIncluded]), [[null, true], ['unresolved', false]]);
});

test('an unresolved Tema stays a manual decision for writes; clearing is still allowed', async () => {
  const view = await setup(gmiFieldBatchFixture({ pointFields: ['Tema', 'Bredde'], points: [['INVALID', '650'], ['INVALID', '']] }));
  const clear = await preview(view, selected(view, 'point', [0]), 'Bredde', 'clear');
  assert.equal(clear.rows[0].applicability, 'UNRESOLVED');
  assert.equal(clear.rows[0].defaultIncluded, true);
  stageAndVerify(view, buildGmiFieldBatch(view.session, clear));
  const fill = await preview(view, selected(view, 'point', [1]), 'Bredde', 'fill-missing', '650');
  assert.equal(fill.rows[0].reason, 'unresolved');
  assert.notEqual(fill.rows[0].proposedOutcome?.state, 'PASS');
  assert.equal(fill.rows[0].defaultIncluded, false);
});

test('hydraulic columns keep M2 eligibility; bulk manual candidates follow the per-row predicate', async () => {
  const view = await setup(gmiEditBatchFixture({ rows: [
    ['VLVAR', 'PE', '11', '', ''], ['SP', 'PVC', '11', '', ''], ['VL', 'PE', '11', '', ''], ['', 'PE', '11', '', ''],
  ] }));
  const selection = selected(view, 'line', [0, 1, 2, 3]);
  const clear = await preview(view, selection, 'SDR', 'clear');
  const gated = clear.rows.filter((row) => ['not-applicable', 'unresolved'].includes(row.reason));
  assert(gated.length > 0, 'synthetic fixture has hydraulic rows outside M2 eligibility');
  assert(gated.every((row) => !row.defaultIncluded && !row.applicabilityExempt));
  const candidates = gmiBatchManualCandidates(clear, selection);
  assert.deepEqual(candidates, gated.filter((row) => row.canInclude).map((row) => row.key));
  assert.deepEqual(gmiBatchManualCandidates(clear, { ...selection, keys: candidates.slice(1) }), candidates.slice(1),
    'candidates never include objects outside the current selection');
  // One approval covers every candidate; M2 records them as manual overrides.
  const included = new Set([...clear.rows.filter((row) => row.defaultIncluded).map((row) => row.key), ...candidates]);
  assert.equal(buildGmiFieldBatch(view.session, clear, { included }).code, 'manual-override-not-approved');
  const batch = buildGmiFieldBatch(view.session, clear, { included, approvals: { allowApplicabilityOverride: true } });
  assert(batch.ok, batch.code);
  assert.deepEqual(batch.changeSet.eligibility.manualOverrides.map((row) => row.key).sort(),
    candidates.map((key) => clear.rows.find((row) => row.key === key).cellKey).sort());
  stageAndVerify(view, batch);
});
