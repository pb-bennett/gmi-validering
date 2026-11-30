# FOTO photographer in photo GML

## Outcome

FOTO already held accepted photographer values per original asset, including values set through shared editing. Both GML export paths already passed those values into the photo plan. The Gemini-compatible profile marked the field as omitted and its serializer never wrote it. Standard Skråfoto 2019 already serialized the field.

Gemini-compatible and standard Skråfoto 2019 now use the same XML writer for `app:fotoinformasjon/app:Bildeinformasjon/app:fotograf`. The writer escapes XML text and emits the block only for an accepted photographer. Each feature uses the value for its own original asset, including multiple occurrences of the same asset. Both targets show «Valgfritt» and «Eksporteres når den er godtatt.» in Fullfør opplysninger. Missing photographer values permit export, and invalid XML characters in a value block both profiles that would serialize it.

## Schema evidence and target support

| Target | Schema evidence and export behavior |
| --- | --- |
| Gemini VA and standard Skråfoto 2019 | Both use the 20190101 `LedningsnettEtablertEllerFlyttet` application namespace. The XSD places optional `fotoinformasjon` after `fotograferingstidspunkt`. The `Bildeinformasjon` sequence is `kameratype`, `brennvidde`, `fotograf`, each optional. A photographer-only block validates when the feature supplies the other required properties. [Official Skråfoto 2019 XSD](https://skjema.geonorge.no/SOSI/produktspesifikasjon/LedningsnettEtablertEllerFlyttet/20190101/LedningsnettEtablertEllerFlyttet.xsd) |
| Norsk Vann AsBuilt 5.2 | The AsBuilt namespace defines optional `fotoinformasjon` before `fotolink`. If supplied, `Bildeinformasjon` requires `brennvidde`, `fotograf`, and `kameratype` in that order. FOTO has no accepted focal length and camera type fields. The exporter omits the block and continues to explain the omission. [Official AsBuilt 5.2 XSD](https://skjema.geonorge.no/SOSI/produktspesifikasjon/Norskvann-Asbuilt/5.2/Asbuilt.xsd) |

Gemini's established missing-capture-time option still permits generation with the schema gap shown in the UI. The official 2019 XSD requires `fotograferingstidspunkt`, including on features with a photographer. The earlier reported Gemini VA import predates photographer export. Importing a photographer-bearing delivery and confirming that Gemini VA populates the configured «Fotograf» field remains a real-world acceptance check.

## Changes

- `src/lib/photos/export/photoExportXml.mjs` shares the existing 2019 mapping. The feature sequence around the new block, coordinates, direction, capture-time handling, links and IDs retain their profile-specific conventions.
- `photoExportRules.mjs` enables the Gemini field in the existing rules and completion presentation. `photoExportPlan.mjs`, `photoExportDiagnostics.mjs` and `src/lib/delivery/deliveryWizard.mjs` remove the obsolete Gemini omission diagnostic.
- Tests cover one approved value, a shared value assigned to multiple assets, different values per asset, missing values, escaping, namespace and element sequence, repeated occurrences, and XML-invalid values. The golden harness now explicitly gives its photographer-free scenarios no accepted photographer. The seven frozen GML files and exact byte comparisons stay intact.
- Production tests inspect photographer values in the downloaded FOTO-only and combined GMI/GML ZIPs. They cover target status, shared and individual editing, the midpoint geometry and source-preserving combined output, and original attachment bytes.

## Verification

Expanded regression for FOTO export, completion, metadata and delivery. The full R2 Node and browser suites were outside scope.

| Check | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Serial Node, 24 scoped suites | 407 | 0 | 4 |
| Serial Chromium, four suites against the fresh production build | 50 | 0 | 1 |
| Standalone Chromium GML parser and import harness | 1 | 0 | 0 |
| Independent XSD checks | 14 expected outcomes | 0 | 0 |

- Node used `node --test --test-concurrency=1 --test-reporter=tap <files>` for the non-UI `photoExport*`, `photoCompletion*`, `photoDelivery*`, `photoGeminiCompatibility`, `photoAutoMetadata`, `delivery*` and `wizardTransactionContract` suites. The four skips require the opt-in private corpus.
- Chromium used `node --test --test-concurrency=1 --test-reporter=tap --test-force-exit` with `photoCompletionUi`, `photoLoadedGmiUi`, `deliveryWizardUi` and `photoExportWizardUi` against `next start` on a free loopback port. The one skip requires the opt-in private corpus. The initial restricted Chrome run timed out and was stopped. The local Chrome probe and serial production retry outside the sandbox passed. The standalone `terrainPhotoGml.test.mjs` browser harness also passed. The task's production servers were stopped.
- XSD validation used .NET `XmlSchemaValidator` and 60 cached official schema URLs. All 12 fresh documents extracted from generated ZIPs validated across the three profiles and four photographer scenarios. Two deliberately invalid cases were rejected as expected, one for AsBuilt photographer without required `brennvidde` and one for Gemini missing capture time. The validator and generated synthetic inputs are in `%TEMP%/gmi-photographer-20261130-110514/`.
- `npm.cmd run build` passed with a Browserslist data-age advisory. `npx.cmd --no-install eslint <changed JS/MJS files>` and `git diff --check` passed. The Gemini photographer panel was inspected in production screenshots at 1280×720 and 1366×768.

Started from clean `feature/photo-workspace` at `12c3333`. The implementation, tests and report are working-tree changes. No staging, commits, pushes or other Git ref changes were made.
