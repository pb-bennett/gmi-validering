// M06: Trykklasse × Material in Rettinger (individual corrections, Masseendring), the shared
// proposal and GMI export, plus the M06 hydraulic clearing rule. Synthetic fixtures only.
import assert from 'node:assert/strict';
import test from 'node:test';
import { buildGmiFieldBatch, dryRunGmiFieldBatch, getGmiFieldBatchApproval, prepareGmiFieldBatch } from '../src/lib/gmiFieldBatchPlan.mjs';
import { gmiBatchManualCandidates, gmiBatchRiskReasons, gmiFieldInspectorRows } from '../src/lib/gmiBatchInspectorView.mjs';
import { compileGmiEffectiveEdits, createGmiBatchCorrection, createGmiEditSession, createGmiObjectCorrection, evaluateGmiBatchEligibility,
  getGmiEditCell, getGmiProposedBytes, getGmiProposedState, getGmiSourceBytes, listGmiObjectCells, loadGmiSourceDocument,
  revalidateGmiEditSession, stageGmiChangeSet, undoGmiEdit } from '../src/lib/gmi-edit/index.mjs';
import { gmiEditObjectReviewConsequences } from '../src/lib/gmiEditValidation.mjs';
import { gmiEditBatchFixture } from './helpers/gmiEditBatchFixture.mjs';
import { bytesEqual, loadGmiDocument, verifyCellChanges } from './helpers/gmiEditHarness.mjs';

const immediate = { yieldWork: async () => {}, referenceDate: '2026-12-08' };
const RULE = 'innmaling.line.pressure-class.valid';
const PN = 'PRESSURE_CLASS_PN_FOR_DUCTILE_IRON';
const C = 'PRESSURE_CLASS_C_WITHOUT_DUCTILE_IRON';

// Columns: Tema;Material;SDR;Trykklasse;Ringstivhet
// 0–3 reported case (SJK C64), 4 PE100 with C64, 5 SJK with PN10, 6 SJK missing, 7 gravity AF with PN10,
// 8 special AFS with PN10, 9 unresolved Tema with PN10, 10 PE100 with PN10.
const ROWS = [
  ['VL', 'SJK', '', 'C64', ''], ['VL', 'SJK', '', 'C64', ''], ['VL', 'SJK', '', 'C64', ''], ['VL', 'SJK', '', 'C64', ''],
  ['VL', 'PE100', '11.0', 'C64', ''], ['VL', 'SJK', '', 'PN10', ''], ['VL', 'SJK', '', '', ''], ['AF', 'BET', '', 'PN10', ''],
  ['AFS', 'BET', '', 'PN10', ''], ['', 'BET', '', 'PN10', ''], ['VL', 'PE100', '11.0', 'PN10', ''],
];

async function setup(rows = ROWS) {
  const bytes = gmiEditBatchFixture({ rows });
  const document = await loadGmiSourceDocument(bytes);
  assert(document.editable);
  return { bytes, document, session: createGmiEditSession(document, { layerId: 'm06' }),
    handle: { layerId: 'm06', sessionId: 'm06-session', fingerprint: document.fingerprint } };
}
const selected = (view, indices) => ({ scope: 'line', keys: indices.map((i) => `line:${i}`), binding: { ...view.handle } });
async function preview(view, indices, sourceKey, operation, value, match) {
  const result = await prepareGmiFieldBatch(view, { selection: selected(view, indices), scope: 'line', sourceKey, operation, value, match }, immediate);
  assert(result.ok, result.code);
  return result.preview;
}
const pressure = (session, index) => revalidateGmiEditSession(session, { referenceDate: immediate.referenceDate }).revised.outcomes
  .find((outcome) => outcome.ruleId === RULE && outcome.objectRef.sourceIndex === index);
const state = (outcome) => `${outcome.state}${outcome.reasonCode ? `:${outcome.reasonCode}` : ''}`;
function rows(view, session, index) {
  return listGmiObjectCells(view.document, 'line', index).filter((cell) => cell.field).map((cell) => ({
    field: cell.field, editable: true, proposed: getGmiEditCell(session, { scope: 'line', sourceIndex: index, field: cell.field }).proposed }));
}
function stageAndVerify(view, changeSet, session = view.session) {
  const staged = stageGmiChangeSet(session, changeSet);
  assert(staged.ok);
  const proposed = getGmiProposedState(staged.session);
  assert(proposed.ok);
  const edits = compileGmiEffectiveEdits(staged.session);
  assert(edits.ok);
  assert.deepEqual(verifyCellChanges(loadGmiDocument(view.bytes), getGmiProposedBytes(proposed),
    edits.edits.map(({ target, lexeme }) => ({ ...target, lexeme }))).failures, [], 'only the intended cells differ');
  assert.deepEqual(getGmiSourceBytes(view.document), view.bytes, 'the immutable original is untouched');
  return staged.session;
}

test('the shared proposal validates the original delivery with the material-dependent policy', async () => {
  const view = await setup();
  const no = getGmiProposedState(view.session);
  assert(no.ok);
  assert(bytesEqual(getGmiProposedBytes(no), view.bytes), 'no-op proposal is byte-identical');
  assert.deepEqual(ROWS.map((_, index) => state(pressure(view.session, index))), ['PASS', 'PASS', 'PASS', 'PASS', `CHECK:${C}`, `CHECK:${PN}`,
    'CHECK:REQUIRED_VALUE_MISSING', 'CHECK:UNUSUAL_VALID_VALUE', 'CHECK:UNUSUAL_VALID_VALUE', 'NOT_EVALUATED:DEPENDENT_TEMA_UNRESOLVED', 'PASS']);
});

test('individual corrections: a Material change re-evaluates Trykklasse in review, proposal and export; undo restores it', async () => {
  const view = await setup();
  // Review consequences before saving (Rettinger object editor).
  const toPlastic = gmiEditObjectReviewConsequences({ view, scope: 'line', sourceIndex: 0, rows: rows(view, view.session, 0), values: { Material: 'PE100' } });
  assert.deepEqual(toPlastic.newChecks.filter((finding) => finding.ruleId === RULE).map((finding) => finding.reason),
    ['1 objekt har Trykklasse som C-klasse uten Material `SJK`: `C64` (1). C-klasser gjelder duktile støpejernsrør etter NS-EN 545 (VA/Miljø-blad nr. 16). Kontroller Material og Trykklasse.']);
  assert.deepEqual(toPlastic.newErrors, []);
  const toDuctile = gmiEditObjectReviewConsequences({ view, scope: 'line', sourceIndex: 4, rows: rows(view, view.session, 4), values: { Material: 'SJK', SDR: '' } });
  assert(toDuctile.resolved.some((finding) => finding.ruleId === RULE && finding.state === 'CHECK'), 'PE100 → SJK resolves the C-class SJEKK');
  // Saved correction: the shared proposal and the exported bytes follow.
  const correction = createGmiObjectCorrection(view.session, { scope: 'line', sourceIndex: 0, values: { Material: 'PE100' }, mode: 'overwrite' });
  assert(correction.ok, JSON.stringify(correction.rejections));
  const session = stageAndVerify(view, correction.changeSet);
  assert.equal(state(pressure(session, 0)), `CHECK:${C}`);
  assert.equal(state(pressure(session, 1)), 'PASS', 'other objects are unaffected');
  const undone = undoGmiEdit(session);
  assert(undone.ok);
  assert.equal(state(pressure(undone.session, 0)), 'PASS');
  assert(bytesEqual(getGmiProposedBytes(getGmiProposedState(undone.session)), view.bytes), 'undo restores the original bytes');
  // Correcting the class itself on the PE pipe: C64 → PN16 resolves the SJEKK without any conversion.
  const pn = createGmiObjectCorrection(view.session, { scope: 'line', sourceIndex: 4, values: { Trykklasse: 'PN16' }, mode: 'overwrite' });
  assert(pn.ok);
  const corrected = stageAndVerify(view, pn.changeSet);
  assert.equal(state(pressure(corrected, 4)), 'PASS');
  assert.equal(getGmiEditCell(corrected, { scope: 'line', sourceIndex: 4, field: 'Trykklasse' }).proposed, 'PN16');
});

test('Masseendring Material: the preview, dry-run and new-SJEKK count include the Trykklasse consequence', async () => {
  const view = await setup();
  const plan = await preview(view, [0, 1], 'Material', 'set', 'PE100');
  for (const row of plan.rows) {
    assert.equal(row.reason, null);
    assert(row.findings.some((finding) => finding.ruleId === RULE && finding.state === 'CHECK' && finding.batchIntroduced), `line ${row.sourceIndex}`);
  }
  let batch = buildGmiFieldBatch(view.session, plan);
  assert(batch.ok, batch.code);
  assert.equal(batch.counts.newChecks, 2);
  assert.equal(batch.counts.newErrors, 0);
  batch = await dryRunGmiFieldBatch(view.session, batch, immediate);
  assert(batch.ok, batch.code);
  assert.deepEqual(batch.dryRun.introduced.filter((finding) => finding.ruleId === RULE).map((finding) => [finding.objectRef.sourceIndex, finding.state, finding.reasonCode]),
    [[0, 'CHECK', C], [1, 'CHECK', C]]);
  assert(getGmiFieldBatchApproval(view.session, batch, immediate).ok);
  const session = stageAndVerify(view, batch.changeSet);
  assert.equal(state(pressure(session, 0)), `CHECK:${C}`);
  assert.equal(state(pressure(session, 2)), 'PASS');
});

test('Masseendring Trykklasse: C64 is eligible on pressure pipes; the plastic mismatch is a visible new SJEKK, not a FEIL', async () => {
  const view = await setup();
  const plan = await preview(view, [5, 6, 10], 'Trykklasse', 'set', 'C64');
  const byIndex = Object.fromEntries(plan.rows.map((row) => [row.sourceIndex, row]));
  for (const index of [5, 6, 10]) {
    assert.equal(byIndex[index].applicability, 'APPLICABLE');
    assert(!byIndex[index].reason);
    assert.equal(byIndex[index].defaultIncluded, true);
  }
  assert(!byIndex[5].findings.some((finding) => finding.ruleId === RULE), 'SJK PN10 → C64 leaves no Trykklasse finding');
  assert(byIndex[10].findings.some((finding) => finding.ruleId === RULE && finding.state === 'CHECK' && finding.batchIntroduced));
  let batch = buildGmiFieldBatch(view.session, plan);
  assert(batch.ok, batch.code);
  assert.deepEqual(batch.changeSet.cells.map((cell) => [cell.sourceIndex, cell.previous, cell.next]), [[5, 'PN10', 'C64'], [6, '', 'C64'], [10, 'PN10', 'C64']]);
  batch = await dryRunGmiFieldBatch(view.session, batch, immediate);
  assert(batch.ok, batch.code);
  assert.equal(batch.dryRun.diff.newCounts.fail, 0);
  assert.deepEqual(batch.dryRun.introduced.filter((finding) => finding.ruleId === RULE).map((finding) => [finding.objectRef.sourceIndex, finding.reasonCode]), [[10, C]]);
  assert.deepEqual(batch.dryRun.resolved.filter((finding) => finding.ruleId === RULE).map((finding) => [finding.objectRef.sourceIndex, finding.reasonCode]).sort(),
    [[5, PN], [6, 'REQUIRED_VALUE_MISSING']]);
  // Populated values are replaced: the existing overwrite confirmation remains the gate.
  assert.deepEqual(gmiBatchRiskReasons({ manualRows: [], changeSetCounts: batch.changeSet.counts, newFail: batch.dryRun.diff.newCounts.fail }), ['overwrite']);
  const session = stageAndVerify(view, batch.changeSet);
  const proposed = new TextDecoder('latin1').decode(getGmiProposedBytes(getGmiProposedState(session)));
  assert.equal((proposed.match(/;C64;/g) || []).length, 4 + 1 + 3, 'four original, one original PE and three written C64 cells');
  // An unrecognised class stays a FEIL and needs the new-FEIL confirmation.
  const bad = await dryRunGmiFieldBatch(view.session, buildGmiFieldBatch(view.session, await preview(view, [5], 'Trykklasse', 'set', 'C65')), immediate);
  assert(bad.ok, bad.code);
  assert.equal(bad.dryRun.diff.newCounts.fail, 1);
});

test('M06 hydraulic clearing: removing Trykklasse where the Validator does not recommend it needs no manual inclusion', async () => {
  const view = await setup();
  const plan = await preview(view, [7, 8, 9], 'Trykklasse', 'clear');
  const byIndex = Object.fromEntries(plan.rows.map((row) => [row.sourceIndex, row]));
  // Gravity AF: NOT_APPLICABLE → eligible for clearing, included by default.
  assert.equal(byIndex[7].applicability, 'NOT_APPLICABLE');
  assert.equal(byIndex[7].reason, null);
  assert.equal(byIndex[7].applicabilityExempt, 'clear');
  assert.equal(byIndex[7].defaultIncluded, true);
  // Special AFS (EXPECTED) and unresolved Tema stay manual decisions.
  assert.deepEqual([byIndex[8].reason, byIndex[9].reason], ['unresolved', 'unresolved']);
  assert.deepEqual([byIndex[8].defaultIncluded, byIndex[9].defaultIncluded], [false, false]);
  assert.deepEqual(gmiBatchManualCandidates(plan, selected(view, [7, 8, 9])), ['line:8', 'line:9']);
  let batch = buildGmiFieldBatch(view.session, plan); // no override approval
  assert(batch.ok, batch.code);
  assert.deepEqual(batch.changeSet.cells.map((cell) => [cell.sourceIndex, cell.previous, cell.next]), [[7, 'PN10', '']]);
  assert.deepEqual(batch.changeSet.eligibility.manualOverrides, []);
  assert.deepEqual(batch.changeSet.eligibility.normallyEligible.map(({ sourceIndex, applicabilityExempt, applicability }) => [sourceIndex, applicabilityExempt, applicability]),
    [[7, 'clear', 'NOT_APPLICABLE']]);
  assert.equal(gmiFieldInspectorRows(plan, batch, selected(view, [7, 8, 9]), false, false)['line:7'].outcome, 'change');
  assert.equal(getGmiFieldBatchApproval(view.session, batch, immediate).code, 'dry-run-required', 'the full-control gate is kept');
  batch = await dryRunGmiFieldBatch(view.session, batch, immediate);
  assert(batch.ok, batch.code);
  assert.equal(batch.dryRun.diff.newCounts.fail + batch.dryRun.diff.newCounts.check, 0);
  assert.deepEqual(batch.dryRun.resolved.filter((finding) => finding.ruleId === RULE).map((finding) => [finding.objectRef.sourceIndex, finding.reasonCode]), [[7, 'UNUSUAL_VALID_VALUE']]);
  // The populated-value confirmation remains; nothing is a manual override.
  assert.deepEqual(gmiBatchRiskReasons({ manualRows: [], changeSetCounts: batch.changeSet.counts, newFail: batch.dryRun.diff.newCounts.fail }), ['overwrite']);
  stageAndVerify(view, batch.changeSet);
  // Manual inclusion of the special/unresolved rows still needs the explicit approval.
  const all = new Set(['line:7', 'line:8', 'line:9']);
  assert.equal(buildGmiFieldBatch(view.session, plan, { included: all }).code, 'manual-override-not-approved');
  const approved = buildGmiFieldBatch(view.session, plan, { included: all, approvals: { allowApplicabilityOverride: true } });
  assert(approved.ok, approved.code);
  assert.deepEqual(approved.changeSet.eligibility.manualOverrides.map((row) => row.sourceIndex), [8, 9]);
});

test('M06 hydraulic clearing is bound to an empty value and never extends to writes', async () => {
  const view = await setup();
  assert.equal(evaluateGmiBatchEligibility(view.session, { canonicalFieldId: 'pressureClass', mode: 'fill-missing', clear: true }).code, 'invalid-clear');
  const clearing = evaluateGmiBatchEligibility(view.session, { canonicalFieldId: 'pressureClass', mode: 'overwrite', clear: true,
    targets: [{ scope: 'line', sourceIndex: 7 }] });
  assert(clearing.ok);
  assert.deepEqual(clearing.eligible.map((entry) => [entry.sourceIndex, entry.applicabilityExempt]), [[7, 'clear']]);
  const refused = createGmiBatchCorrection(view.session, { eligibility: clearing, lexeme: 'PN16', mode: 'overwrite' });
  assert.equal(refused.ok, false);
  assert.equal(refused.rejections[0].code, 'eligibility-clear-mismatch');
  assert(createGmiBatchCorrection(view.session, { eligibility: clearing, lexeme: '', mode: 'overwrite' }).ok);
  // Replace/set on the same gravity pipe keeps the M2 manual-override gate.
  for (const [operation, value, match] of [['replace', 'PN16', 'PN10'], ['set', 'PN16']]) {
    const plan = await preview(view, [7], 'Trykklasse', operation, value, match);
    assert.equal(plan.rows[0].reason, 'not-applicable', operation);
    assert.equal(plan.rows[0].defaultIncluded, false, operation);
  }
  // Already empty pressure pipe: nothing to clear.
  const empty = await preview(view, [6], 'Trykklasse', 'clear');
  assert.equal(empty.rows[0].reason, 'already-empty');
});
