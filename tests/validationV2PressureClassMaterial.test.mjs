// M06: material-dependent Trykklasse validation. Synthetic fixtures only.
import assert from 'node:assert/strict';
import test from 'node:test';
import { runGmiValidationV2, getValidationRule } from '../src/lib/validation-v2/index.js';
import { getDatasetRevision } from '../src/lib/validation-v2/datasetRevision.js';
import { PRESSURE_CLASS_VALUES } from '../src/lib/validation-v2/registry/rules.js';
import { DUCTILE_IRON_PRESSURE_CLASS_VALUES, PLASTIC_MATERIAL_FAMILY, RING_STIFFNESS_MATERIAL_FAMILY,
  pressureClassMaterialMismatch } from '../src/lib/validation-v2/registry/hydraulicTemaClassification.js';
import { buildFieldDiagnostics, getDiagnosticMappingCoverage, renderValidationV2Diagnostic } from '../src/lib/validation-v2/diagnostics.js';
import { composeFieldInformation, composeFieldRulePresentation } from '../src/lib/validation-v2/registry/fieldInformation.js';
import { AUTHORITATIVE_VALUE_TABLES } from '../src/data/validation-v2/authoritative-value-tables.js';
import { getGmiFieldValueDomain } from '../src/lib/validation-v2/fieldValueDomain.js';
import { createGmiEditSession, getGmiDocumentDataset, loadGmiSourceDocument, validateGmiDataset } from '../src/lib/gmi-edit/index.mjs';
import { gmiEditBatchFixture } from './helpers/gmiEditBatchFixture.mjs';

const RULE = 'innmaling.line.pressure-class.valid';
const C_CLASSES = ['C20', 'C25', 'C30', 'C40', 'C50', 'C64', 'C100'];
const PN = 'PRESSURE_CLASS_PN_FOR_DUCTILE_IRON';
const C = 'PRESSURE_CLASS_C_WITHOUT_DUCTILE_IRON';

function run(lines) {
  const dataset = { points: [], lines: lines.map((attributes) => ({ attributes })),
    fieldAnalysis: { points: {}, lines: Object.fromEntries([...new Set(lines.flatMap(Object.keys))].map((key) => [key, {}])) } };
  return runGmiValidationV2({ layerId: 'm06', dataset, datasetRevision: getDatasetRevision(dataset), sourceFormat: 'gmi', referenceDate: '2026-12-08' });
}
const outcomes = (lines) => run(lines).outcomes.filter((outcome) => outcome.ruleId === RULE).map((outcome) => `${outcome.state}${outcome.reasonCode ? `:${outcome.reasonCode}` : ''}`);
const pipe = (Material, Trykklasse, Tema = 'VL') => ({ Tema, ...(Material === undefined ? {} : { Material }), ...(Trykklasse === undefined ? {} : { Trykklasse }) });

test('reported case: four SJK water pipes with C64, parsed from GMI bytes, pass Trykklasse', async () => {
  const document = await loadGmiSourceDocument(gmiEditBatchFixture({ rows: [1, 2, 3, 4].map(() => ['VL', 'SJK', '', 'C64', '']) }));
  const result = validateGmiDataset(getGmiDocumentDataset(document), { layerId: 'm06', referenceDate: '2026-12-08' });
  const pressure = result.outcomes.filter((outcome) => outcome.ruleId === RULE);
  assert.deepEqual(pressure.map((outcome) => outcome.state), ['PASS', 'PASS', 'PASS', 'PASS']);
  assert.equal(result.ruleResults.flatMap((entry) => entry.findings || []).filter((finding) => finding.ruleId === RULE).length, 0);
  assert(createGmiEditSession(document, { layerId: 'm06' }));
});

test('the supplementary C-classes are exactly the seven VA/Miljø-blad 16 classes; the Vedlegg A PN list is unchanged', () => {
  assert.deepEqual([...DUCTILE_IRON_PRESSURE_CLASS_VALUES], C_CLASSES);
  assert.deepEqual(PRESSURE_CLASS_VALUES, ['PN1', 'PN2', 'PN2.5', 'PN3.2', 'PN4', 'PN5', 'PN6', 'PN6.3', 'PN8', 'PN10', 'PN12', 'PN12.5', 'PN16', 'PN20', 'PN25']);
  assert.deepEqual(AUTHORITATIVE_VALUE_TABLES.pressureClass.rows.map((row) => row.code), PRESSURE_CLASS_VALUES, 'the appendix transcription is not extended');
  const rule = getValidationRule(RULE);
  assert.deepEqual(rule.allowedValues, [...PRESSURE_CLASS_VALUES, ...C_CLASSES]);
  assert.deepEqual(rule.source, { document: 'Innmålingsinstruks Vedlegg A', pages: '5, 21' });
  assert.equal(rule.supplementarySource.document, 'VA/Miljø-blad nr. 16 – Kravspesifikasjon for duktile støpejernsrør');
  assert.equal(rule.supplementarySource.reference, 'NS-EN 545');
  assert.deepEqual([...rule.supplementarySource.values], C_CLASSES);
});

test('SJK: every C-class passes and every PN-class is SJEKK', () => {
  assert.deepEqual(outcomes(C_CLASSES.map((value) => pipe('SJK', value))), C_CLASSES.map(() => 'PASS'));
  assert.deepEqual(outcomes(PRESSURE_CLASS_VALUES.map((value) => pipe('SJK', value))), PRESSURE_CLASS_VALUES.map(() => `CHECK:${PN}`));
});

test('plastic: every PN-class passes and every C-class is SJEKK, for the whole catalogue plastic family', () => {
  assert.equal(PLASTIC_MATERIAL_FAMILY, RING_STIFFNESS_MATERIAL_FAMILY, 'one shared polymer family');
  for (const material of PLASTIC_MATERIAL_FAMILY) {
    assert.deepEqual(outcomes(PRESSURE_CLASS_VALUES.map((value) => pipe(material, value))), PRESSURE_CLASS_VALUES.map(() => 'PASS'), material);
    assert.deepEqual(outcomes(C_CLASSES.map((value) => pipe(material, value))), C_CLASSES.map(() => `CHECK:${C}`), material);
  }
});

test('other or unknown material: C-class is SJEKK; PN behaviour is unchanged (OK)', () => {
  // SJ (unspecified) and SJG (grey) cast iron are not ductile iron; UK = Ukjent.
  for (const material of ['BET', 'MST', 'SJ', 'SJG', 'UK', 'AN', 'NOT-A-CODE', '', undefined]) {
    assert.deepEqual(outcomes([pipe(material, 'C64'), pipe(material, 'PN10')]), [`CHECK:${C}`, 'PASS'], String(material));
  }
});

test('unrecognised pressure classes are FEIL for any material and context; no PN/C conversion or case repair', () => {
  const invalid = ['C65', 'c64', 'C 64', 'C064', 'PN11', 'pn10', 'PN 10', 'K9', '64', 'C64 '];
  for (const material of ['SJK', 'PE100', 'BET', undefined]) {
    // Exact comparison, as for PN: a padded value in this synthetic dataset is not trimmed or repaired.
    assert.deepEqual(outcomes(invalid.map((value) => pipe(material, value))), invalid.map(() => 'FAIL:VALUE_NOT_ALLOWED'), String(material));
  }
  assert.deepEqual(outcomes([pipe('SJK', 'C65', 'AF'), pipe('SJK', 'C65', 'AFS'), pipe('SJK', 'C65', 'BAD')]),
    ['FAIL:VALUE_NOT_ALLOWED', 'FAIL:VALUE_NOT_ALLOWED', 'FAIL:VALUE_NOT_ALLOWED']);
  assert.equal(pressureClassMaterialMismatch('PN16', 'SJK', true), 'PN_FOR_DUCTILE_IRON');
  assert.equal(pressureClassMaterialMismatch('C64', 'SJK', false), 'C_CLASS_WITHOUT_DUCTILE_IRON', 'an unvalidated Material is never treated as SJK');
});

test('existing hydraulic applicability and missing-value rules are preserved for SJK and plastic', () => {
  for (const material of ['SJK', 'PE100']) {
    assert.deepEqual(outcomes([
      pipe(material), // pressure, missing
      pipe(material, undefined, 'AF'), pipe(material, 'C64', 'AF'), pipe(material, 'PN10', 'AF'), // gravity
      pipe(material, undefined, 'AFS'), pipe(material, 'C64', 'AFS'), pipe(material, 'PN10', 'AFS'), // special
      pipe(material, 'C64', 'BAD'), // unresolved Tema
    ]), ['CHECK:REQUIRED_VALUE_MISSING', 'PASS', 'CHECK:UNUSUAL_VALID_VALUE', 'CHECK:UNUSUAL_VALID_VALUE',
      'CHECK:REQUIRED_VALUE_MISSING', 'CHECK:UNUSUAL_VALID_VALUE', 'CHECK:UNUSUAL_VALID_VALUE', 'NOT_EVALUATED:DEPENDENT_TEMA_UNRESOLVED'], material);
  }
  const facts = run([pipe('SJK', 'PN10')]).outcomes.find((outcome) => outcome.ruleId === RULE).diagnosticFacts;
  assert.equal(facts.coverageApplicability, 'APPLICABLE');
  assert.deepEqual(facts.explanationContextFieldIds, ['tema'], 'missing-value wording keeps its Tema-only context');
});

test('mismatch findings are SJEKK with specific Norwegian explanations, grouped apart from other findings', () => {
  const result = run([pipe('SJK', 'PN10'), pipe('SJK', 'PN16'), pipe('PE100', 'C64'), pipe('BET', 'C64'), pipe(undefined, 'C40'), pipe('SJK', 'C65')]);
  const diagnostics = buildFieldDiagnostics({ result, rule: getValidationRule(RULE), geometryScope: 'line' }).diagnostics;
  const text = Object.fromEntries(diagnostics.map((diagnostic) => [diagnostic.reasonCodes.join(','), [diagnostic.state, renderValidationV2Diagnostic(diagnostic)]]));
  assert.deepEqual(text[PN], ['CHECK', '2 objekter med Material `SJK` har Trykklasse som PN-verdi: `PN10` (1), `PN16` (1). Duktile støpejernsrør angis normalt med C-klasse etter NS-EN 545 (VA/Miljø-blad nr. 16). Kontroller trykklassen.']);
  assert.deepEqual(text[C], ['CHECK', '3 objekter har Trykklasse som C-klasse uten Material `SJK`: `C64` (2), `C40` (1). C-klasser gjelder duktile støpejernsrør etter NS-EN 545 (VA/Miljø-blad nr. 16). Kontroller Material og Trykklasse.']);
  assert.equal(text.VALUE_NOT_ALLOWED[0], 'FAIL');
  const single = buildFieldDiagnostics({ result: run([pipe('SJK', 'PN10')]), rule: getValidationRule(RULE), geometryScope: 'line' }).diagnostics;
  assert.equal(renderValidationV2Diagnostic(single[0]), '1 objekt med Material `SJK` har Trykklasse som PN-verdi: `PN10` (1). Duktile støpejernsrør angis normalt med C-klasse etter NS-EN 545 (VA/Miljø-blad nr. 16). Kontroller trykklassen.');
  assert.equal(getDiagnosticMappingCoverage().complete, true);
});

test('Regel keeps the Vedlegg A PN table and adds the supplementary C-class table with its own source', () => {
  const rule = getValidationRule(RULE);
  const field = composeFieldInformation({ canonicalFieldId: 'pressureClass', geometryScope: 'line', rule });
  const view = composeFieldRulePresentation({ field, rule });
  assert.equal(view.allowedValues.validatorCodesMatch, true);
  assert.equal(view.allowedValues.heading, 'Gyldige verdier');
  assert.deepEqual(view.allowedValues.rows.map((row) => row.code), PRESSURE_CLASS_VALUES);
  assert.deepEqual(view.allowedValues.source, { document: 'Innmålingsinstruks Vedlegg A', version: '3.2 / August 2026', page: 22, section: 'Kodeverk / Trykklasse' });
  assert.equal(view.allowedValues.groups.length, 1);
  const [supplementary] = view.allowedValues.groups;
  assert.equal(supplementary.heading, 'Supplerende C-klasser for duktile støpejernsrør (SJK)');
  assert.deepEqual(supplementary.rows.map((row) => row.code), C_CLASSES);
  assert.equal(supplementary.rows.find((row) => row.code === 'C64').meaning, 'C64 Største kontinuerlige driftstrykk (PFA) 64 bar');
  assert.deepEqual(supplementary.source, { document: 'VA/Miljø-blad nr. 16 – Kravspesifikasjon for duktile støpejernsrør', section: 'Trykklasse «C» etter NS-EN 545' });
  assert.deepEqual(view.source.map((source) => source.title), ['Innmålingsinstruks Vedlegg A',
    'VA/Miljø-blad nr. 16 – Kravspesifikasjon for duktile støpejernsrør (supplerende kilde, NS-EN 545)']);
  assert.match(view.summary, /Tema og Material/);
  assert.deepEqual(view.evaluationGuidance.map((row) => row.status), ['Feil', 'Sjekk', 'Pass']);
  assert.match(view.evaluationGuidance[1].text, /C-klasse uten Material SJK/);
  assert.match(view.applicabilityGuidance.text, /Tema og Material/);
  assert.doesNotMatch(JSON.stringify(view), /avhenger ikke av Material/);
});

test('Rettinger offers the C-classes from the same rule domain, labelled from the supplementary source', () => {
  const domain = getGmiFieldValueDomain({ canonicalFieldId: 'pressureClass', geometryScope: 'line' });
  assert.equal(domain.kind, 'enumeration');
  assert.equal(domain.ruleId, RULE);
  assert.deepEqual(domain.options.map((option) => option.value), [...PRESSURE_CLASS_VALUES, ...C_CLASSES]);
  assert.equal(domain.options.find((option) => option.value === 'C100').label, 'C100 Største kontinuerlige driftstrykk (PFA) 100 bar');
  assert.equal(domain.options.find((option) => option.value === 'PN10').label, 'PN10 Nominelt trykk');
});
