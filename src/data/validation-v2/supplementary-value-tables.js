// M06: code values accepted in addition to Innmålingsinstruks Vedlegg A, each from a
// named technical source. The Vedlegg A transcription (authoritative-value-tables.js)
// stays unchanged. Presentation content only; the rule registry owns validation.
import { DUCTILE_IRON_PRESSURE_CLASS_VALUES } from '../../lib/validation-v2/registry/hydraulicTemaClassification.js';

export const SUPPLEMENTARY_VALUE_TABLES = Object.freeze({
  // VA/Miljø-blad nr. 16, «Trykklasser»: ductile iron pipes are classified by «C», the
  // largest allowable continuous operating pressure (PFA) of at least 20–100 bar.
  pressureClass: Object.freeze({
    field: 'Trykklasse',
    heading: 'Supplerende C-klasser for duktile støpejernsrør (SJK)',
    source: Object.freeze({
      document: 'VA/Miljø-blad nr. 16 – Kravspesifikasjon for duktile støpejernsrør',
      section: 'Trykklasse «C» etter NS-EN 545',
    }),
    columns: Object.freeze(['code', 'meaning']),
    rows: Object.freeze(DUCTILE_IRON_PRESSURE_CLASS_VALUES.map((code) => Object.freeze({
      code, meaning: `${code} Største kontinuerlige driftstrykk (PFA) ${code.slice(1)} bar`,
    }))),
  }),
});

export function getSupplementaryValueTable(fieldId) {
  return SUPPLEMENTARY_VALUE_TABLES[fieldId] || null;
}
