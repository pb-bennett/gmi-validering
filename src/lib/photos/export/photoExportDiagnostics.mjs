import { fullCaptureTime } from './exportContract.mjs';

// Shared by readiness and the byte-reading plan. Scope is supplied by the existing
// delivery selection; count originals once, regardless of their occurrence count.
export function filenameCaptureTimeAdvisory(items) {
  const affected = [...new Map(items.filter(({ captureTime }) => captureTime?.provenance?.kind === 'filename')
    .map((item) => [item.assetId, item])).values()];
  if (!affected.length) return null;
  return { code: 'capture-time-filename', count: affected.length, assetIds: affected.map((item) => item.assetId),
    completeAssetIds: affected.filter((item) => fullCaptureTime(item.captureTime)).map((item) => item.assetId),
    incompleteAssetIds: affected.filter((item) => !fullCaptureTime(item.captureTime)).map((item) => item.assetId),
    message: `${affected.length} bilder har godtatt opptaksdato tolket fra filnavnet, ikke fra opptaksmetadata. GML-filen tar ikke med at verdien er tolket.` };
}

// Codes are stable: tests and data-diagnostic-code depend on them. Only the wording here may change.
const labels = {
  'invalid-profile': 'Eksportprofil mangler',
  'invalid-crs': 'Ugyldig koordinatsystem',
  'invalid-context': 'Leveranseopplysninger mangler',
  'no-placed-photos': 'Ingen plasserte bilder',
  'estimated-pipe-position': 'Anslått ledningsmidtpunkt',
  'capture-time-required': 'Mangler godtatt opptakstid',
  'capture-time-precision': 'Opptaksdato finnes, men klokkeslettet er ufullstendig',
  'direction-required': 'Mangler godtatt retning',
  'invalid-direction': 'Ugyldig godtatt retning',
  'invalid-xml-text': 'Ugyldige tegn i fotograf',
  'attachment-naming': 'Vedleggsnavn kan ikke lages',
  'projection-failed': 'Projeksjonsfeil',
  'missing-file': 'Originalfil mangler',
  'file-read-failed': 'Originalfil kan ikke leses',
  'stale-plan': 'Fotolaget er endret',
  'unplaced-excluded': 'Uplasserte bilder utelatt',
  'photographer-omitted': 'Fotograf utelatt',
  'associations-omitted': 'Objektkoblinger utelatt',
  'shared-attachments': 'Delte originalbilder',
  'experimental-mapping': 'Én GML-post per godkjente plassering',
  'direction-assumption': 'Retningsreferanse i GML',
  'experimental-2d': '2D-geometri uten Z',
  'compatibility-z': 'Z-plassholder',
  'compatibility-time': 'Opptakstid i Gemini-filen',
  'compatibility-metadata': 'Bildeinformasjon utelatt',
  'compatibility-import': 'Importveiledning',
  'capture-time-utc': 'Opptakstid i UTC',
  'capture-time-implausible': 'Usannsynlig dato',
  'capture-time-bulk': 'Samme manuelle opptakstid',
  'capture-time-estimated': 'Anslått opptaksdato',
  'capture-time-technical': 'Teknisk utfylt tid',
  'capture-time-filename': 'Opptaksdato tolket fra filnavn',
  'capture-time-in-source': 'Opptakstid finnes i kilde',
  'capture-time-sources-differ': 'Ulik opptakstid i kildene',
  'direction-defaulted': 'Standardretning',
  'direction-sources-differ': 'Ulik retning i kildene',
  'direction-bulk': 'Samme manuelle retning',
  'evidence-pending': 'Bildedata leses',
};

export const photoExportDiagnosticLabel = (code) => labels[code] || code;

export function groupPhotoExportDiagnostics(diagnostics) {
  const groups = new Map();
  for (const item of diagnostics) {
    if (!groups.has(item.code)) groups.set(item.code, { code: item.code, label: photoExportDiagnosticLabel(item.code), items: [] });
    groups.get(item.code).items.push(item);
  }
  return [...groups.values()].map((group) => ({ ...group, count: group.items.length }));
}
