# GMI Validator 2.0: final review of «Om appen» and the release introduction

**Review and proposal only. No implementation is authorised by this report.** 2026-12-03, Europe/Oslo. Repository `C:/GitHub/gmi-validering-test`, branch `feature/photo-workspace`, HEAD `ba4fc2e`. This report made no application, test, metadata or `AGENTS.md` edits, staged nothing, and made no commits or pushes. No subagents were used.

Starting point: the [2026-11-29 investigation](20261129-181924-v2-release-introduction-appinfo-review.md) (untracked, preserved). Since then its proposals were implemented, with deviations, in `7d85b9b` ([completion](20261129-183612-v2-release-introduction-completion.md)), `b574406` ([hero polish](20261129-190214-v2-welcome-announcement-polish-completion.md)) and `8719c39` ([R1 privacy](20261129-194102-v2-r1-privacy-verification-completion.md), [R1B](20261129-200654-v2-r1b-privacy-security-completion.md)). The workflow corrections and styling batches up to `ba4fc2e` followed. This review checks the **current** text against the **current** code.

The Norwegian wording to review is in §4. §1–§3 give the evidence behind it.

---

## 1. Assessment of existing content

### 1.1 Status of the 29 November recommendations

| Prior item | Current state at `ba4fc2e` | Assessment |
|---|---|---|
| C1/C3/Q9 Nytt rewritten, 1.2.0 article and screenshot removed | Done. The «Nytt» hero now reads «Mye nytt!», followed by five feature sections and «Mer dokumentasjon kommer» (`src/components/AppInfoModal.js:310-388`) | Fine as a structure. Four sentences need factual corrections (§3) |
| C2 «Validator V2» | No longer used in current UI text. It appears only in the 1.2.0 history entry (`src/data/appReleases.mjs:38-44`), where it is historically correct | Closed. Keep the 1.2.0 entry unchanged |
| C4/C5/C6 Om capabilities, GMI-only scope, contractor sentence | Done (`AppInfoModal.js:133-156`, `:216`) | Mostly accurate. The first «Hva er dette?» sentence still describes only exploring and validating (§3, F7) |
| C7/R-01 privacy | Done and expanded by R1/R1B (`AppInfoModal.js:224-253`, `docs/privacy.md`) | Accurate against the code. Three omissions are listed in §3 (F9–F11) |
| C8 history intro | «Nyeste versjon først.» (`AppInfoModal.js:395`) | Closed |
| C9/B3 Fremtiden documentation card | «Prioritert · Brukerdokumentasjon» (`AppInfoModal.js:269-276`) | Needs alignment with the operator's sequence: documentation comes after the usage statistics project (§5, D2) |
| A5/B4 2.0.0 history entry | Held as `DRAFT_APP_RELEASE_2_0`, outside `APP_RELEASES`, `announce: false` (`appReleases.mjs:11-34`) | Correct staging. Items 4, 5 and 7 are now outdated by later work (§3) |
| Q1 Gemini VA import claim | Not claimed in the modal | Correct. The export picker still makes a stronger claim (F12, D4) |
| Q2 Gemini WFS readiness | Modal describes the capability only | Hosted WFS smoke test is still open in the [release readiness audit](20261130-190714-v2-release-readiness-audit.md) (§5, D5) |
| Q6 voice «vi»/«jeg» | Unresolved. Nytt uses «vi» (`AppInfoModal.js:378`); Om, «Hvem er jeg?» and Kontakt use «jeg» | Still open (D1) |
| Q7 version activation | Still `1.2.0`; draft not promoted | Intentional; out of scope here (D10) |

### 1.2 Tab-by-tab assessment

**Header and tab bar.** The header subtitle «Informasjon, nyheter og versjonshistorikk» is accurate. The tab structure (Om · Nytt · Versjonshistorikk · Fremtiden · Kontakt) remains right for an in-app modal. No new tabs.

**Om.** The tone and personal sections are good and should stay. The capability list is complete enough for a modal. The privacy section («Nysgjerrig eller bekymret?») is accurate but long: 10 paragraphs, in practice a summary of `docs/privacy.md`. It is acceptable for release; shortening it belongs to the documentation project (§6). The section lacks a statement on recipient compatibility, which matters now that the tool produces delivery files (F8).

**Nytt.** Right length (intro, five short sections, closing) and the right order: FOTO, Rettinger, the connection between modules, delivery, map services. It reads well for returning users. The factual problems are in the details (F1–F5). It makes no Gemini VA import claim, which is correct.

**Versjonshistorikk.** Older entries are correct as historical records. The 2.0.0 draft summary is still accurate. Three change items lag behind later functionality (F13–F15).

**Fremtiden.** Short and honest. The «Prioritert» label and Nytt's «Etter lanseringen … vil vi derfor prioritere» now overstate the documentation's place in the queue (D2).

**Kontakt.** Accurate («Skjermbilder kan foreløpig ikke legges ved» matches Fremtiden). No change.

### 1.3 Introduction for new users: a behaviour finding

`decideAutomaticAppInfo` opens **Om** when neither storage key exists and **Nytt** when the legacy key `gmi-validator-storage` exists (`src/lib/appInfoState.mjs:78-88`). That legacy key is the Zustand persist name (`src/lib/store.js:3333`). The [introduction completion report](20261129-183612-v2-release-introduction-completion.md) observed in Chromium that a **fresh profile opened «Nytt»**, both before and after its edit. The unit test still expects Om. A likely cause, not verified here: child components write the persisted store before the effect in `src/app/page.js:706-726` runs, so a first-time visitor looks like a returning user.

Consequence once 2.0 is activated: a first-time visitor would see «Mye nytt!», an article about changes to a tool they have never used, and not the introduction. This is the most consequential new-user issue found. It is a functional fix, outside this review's scope (D3).

---

## 2. Recommended content structure

Keep the current five tabs and the section order. Divide the material by its job:

| Location | Purpose | Contents |
|---|---|---|
| **Om** | Stable description for new users | What it is, the GMI-only scope, a capability list (one line per module), what it is not (now including recipient compatibility), personal sections, data processing summary with a link to the source |
| **Nytt** | One-time announcement for returning users | What 2.0 lets you do, five sections, the documentation message. No mode lists, no format names, no limits that need explaining |
| **Versjonshistorikk** | Factual record | The 2.0.0 entry with concrete names (delivery modes, LOK/TOP outcomes) |
| **Fremtiden** | Honest roadmap | Documentation (sequenced after the usage statistics project), «Bedre tilbakemeldinger» |
| **Future user documentation** (not in the modal) | How to use the tool | See §6 |

---

## 3. Factual corrections and supporting implementation references

| # | Location | Current text | Problem | Evidence | Correction |
|---|---|---|---|---|---|
| F1 | Nytt, Rettinger | «Rett feltverdier direkte i GMI-filen» | Suggests the file is edited in place. The original bytes are immutable; changes go into a revised copy at export | `DeliveryWizard.js:305` («Originalfilene endres ikke»); AGENTS.md source safety | «Rett feltverdier i GMI-data …», plus one statement that originals are unchanged (stated once, in the intro) |
| F2 | Nytt, Validator section | «kontroller den rettede versjonen på nytt» | Validator's «Foreslått» now includes FOTO delivery decisions (removed or moved image links), not just corrections | `a49eb0d`, `122c595`; `ValidationV2Workspace.js:128`; `LayerDataTable.js:170` («FOTO · Samlet levering»); fallback label «Foreslått i Rettinger» (`PhotoHyperlinkReviewDialog.js:492`) | «kontroller deretter den foreslåtte versjonen med rettinger og bildevalg» |
| F3 | Nytt, Validator section | «Bildelenker på kumlokk (LOK/TOP) kan også gjennomgås og flyttes til andre punktobjekter i FOTO» | Incomplete. The review has four outcomes: «Behold uendret», «Flytt til punktobjekt», «Lever som GML», «Ikke med i leveransen». GML and Ikke are saved directly from the review (accepted 2 Dec, item 01) | `src/lib/photos/photoHyperlinkReview.mjs:257`; `aee33ed`; [manual acceptance](20261202-101839-manual-acceptance-preview-46f43cb.md) | Name all three actions: move, deliver as GML, leave out |
| F4 | Nytt, FOTO | «I GMI knyttes bilder til objekter med lenker, mens GML beskriver hvert bilde med egen posisjon …» | Correct, but leaves out the consequence users run into: an adjusted position or direction is not carried in GMI | `ADJUSTED_PHOTO_GMI_WARNING` in `src/lib/photos/photoPositionDeliveryPresentation.mjs:5` | «I GMI er et bilde en lenke på et objekt og følger objektets plassering» |
| F5 | Nytt, Leveranse | «Endringene kontrolleres før nedlasting, og innholdet i GMI-filen som ikke er endret, beholdes uendret.» | Tautological second clause. The meaningful fact is that only intended changes are included | `src/lib/gmi-edit/patch.mjs`, `verify.mjs`, `src/lib/delivery/deliveryPackage.mjs` | «Før nedlasting kontrolleres det at bare de tilsiktede endringene er med …» |
| F6 | Nytt, Gemini | «Under Karttjenester finner du også WMS» | Accurate. WMS is not new (exists in 1.2.0), so it should not read as a 2.0 feature | `MapServicesControl.js:53-61` | Rephrase as «i tillegg til kartlag fra Gemini WMS» |
| F7 | Om, first paragraph | «Dette er et verktøy for å utforske og validere VA-innmålingsfiler.» | Contradicts the hero just above it («kontroll, retting og levering») | `AppInfoModal.js:133`, `:139` | Add correcting and preparing deliveries |
| F8 | Om, «Hva er dette ikke?» | — | No statement that the export does not guarantee recipient import. Needed now that the tool writes delivery files | [Manual acceptance](20261202-101839-manual-acceptance-preview-46f43cb.md): «do not establish full XSD certification or Gemini VA recipient compatibility»; AGENTS.md Verification | Add two sentences (§4.2) |
| F9 | Om, privacy | — | Missing: original photos in a delivery package carry their file metadata (EXIF position, time, artist) | `docs/privacy.md:13`; [R1 report](20261129-194102-v2-r1-privacy-verification-completion.md) (attachments are original bytes) | One sentence (§4.2) |
| F10 | Om, privacy | — | Missing: survey data, corrections and photo work are not saved between sessions. Only settings and UI state persist. A reload warning exists | `store.js:3338` (`partialize` keeps `settings`/`ui`); `src/lib/sessionLoss.mjs:13-18,41-43` (`beforeunload`) | One sentence (§4.2). This is both a privacy fact and practical guidance |
| F11 | Om, Kontakt paragraph | «Navn og e-post tas bare med hvis du oppgir dem …» | Omits that name and e-mail can be remembered locally | `src/components/ContactForm.js:117`; `docs/privacy.md` «Kontakt» | One clause (§4.2) |
| F12 | Export picker (outside the modal) | «Gemini-kompatibel Skråfoto 2019» · «Anbefalt» · «Til import i Gemini VA og GeoFoto.» | Stronger than the evidence. The evidence table records one historical import into one Gemini VA setup. GeoFoto «was not part of this test» (`photoExportRules.mjs:30-33`), although `photoExportPlan.mjs:55` records an earlier GeoFoto acceptance of UUIDv4. Missing direction and a renamed GML remain untested | `src/lib/photos/export/photoExportRules.mjs:9,30-36` | Not a modal change. Operator decision (D4) |
| F13 | History 2.0 item 4 | «Validator kan kontrollere den rettede versjonen …» | Same as F2 and F3 | as F2/F3 | See §4.4 |
| F14 | History 2.0 item 5 | Four modes, no mention of GML formats or scope | Standalone GML now offers three scopes («Kun bilder valgt for GML», «Alle bilder unntatt Ikke», «Alle bilder, inkludert Ikke») and three formats | `src/lib/delivery/deliveryWizard.mjs:12-22`; `de7757c`, `1c2fd90`; accepted 2 Dec (item 09) | See §4.4. Do not name formats (the picker labels contain the claim in F12) |
| F15 | History 2.0 item 7 | «en gjennomgått, mer enhetlig utforming av hele appen» | Leaves out the main user-visible result of the final styling work: larger, readable text on large screens and labelled Angre/Gjør om | `6d9fb99`, `e9c9cab`, `99f9a0b`; AGENTS.md «Two size tiers», «History controls are labelled» | See §4.4 |

Verified as accurate and unchanged (no action): the delivery mode titles (`deliveryWizard.mjs:12-16`); «Legg til endringer», «Forhåndsvis endringer» and «Rett én og én» in Rettinger; «Gjennomgå i FOTO» (`ValidationV2RuleList.js:109`) and «Gjennomgå bildelenker på LOK/TOP…» (`PhotoWorkspaceToolsMenu.js:17`); «Karttjenester» and «Hent VA-data fra Gemini» (`MapServicesControl.js:53,61`); «Google Street View» and «Bruk kartets midtpunkt» (`StreetViewControl.js`); FOTO's positioning sources (GMI, GML, «Fra EXIF-data i bildene», manual; `PhotoPositioningWizard.js:42,366`); the WFS, WMS, statistics, analytics and Street View disclosures against `docs/privacy.md`; and the GMI/GML distinction in Om paragraph 2.

---

## 4. Complete proposed Norwegian wording

Text marked «uendret» stays verbatim. Everything else replaces the current text in full. Variants that depend on a decision in §5 are marked.

### 4.1 Nytt

**Hero (uendret):** «Ny storversjon · GMI Validator» · «2.0» · «Mye nytt!» · «FOTO, Rettinger og nye muligheter for levering med GMI og GML.»

**Ingress:**

> Versjon 2.0 er den største oppdateringen av GMI Validator så langt. I tillegg til å vise og kontrollere innmålingsdata kan du nå rette feltverdier, håndtere bilder og klargjøre leveranser i samme verktøy. Originalfilene endres ikke.

**FOTO – bilder med GMI og GML** (heading unchanged)

> Den nye FOTO-modulen lar deg importere, plassere og kontrollere bilder i kartet. Bildene kan plasseres ved hjelp av GMI, GML, GPS-informasjon fra bildene eller manuelt. *(uendret)*
>
> I GMI er et bilde en lenke på et objekt og følger objektets plassering. I GML er hvert bilde et eget objekt med posisjon, retning og opptakstid. For hvert bilde velger du om det skal leveres i GMI, i GML eller ikke være med.

**Rettinger – rett feltverdier** (heading unchanged)

> Rett feltverdier i GMI-data, for ett objekt om gangen eller for mange samtidig. Forhåndsvis endringene før du legger dem til, og bruk Angre og Gjør om underveis.

**Validator, Rettinger og FOTO henger sammen** (heading unchanged)

> Gå fra et funn i Validator til de aktuelle objektene i Rettinger, og kontroller deretter den foreslåtte versjonen med rettinger og bildevalg. Bildelenker på kumlokk (LOK/TOP) kan gjennomgås i FOTO: Flytt lenken til et annet punktobjekt, lever bildet som GML eller hold det utenfor leveransen.

**Leveranse med GMI, GML og bilder** (heading unchanged)

> Eksporter revidert GMI, GML med bilder eller begge deler samlet. Før nedlasting kontrolleres det at bare de tilsiktede endringene er med, og resten av GMI-filen beholdes som den var.

**Eksisterende VA-data fra Gemini** (heading unchanged)

> Under Karttjenester kan du hente eksisterende VA-data fra Gemini WFS som referanse i kartet, i tillegg til kartlag fra Gemini WMS. Fra kartet kan du også åpne Google Street View.

*If D5 is not cleared before activation:* replace the first sentence with «Under Karttjenester kan du koble til Gemini WFS og hente eksisterende VA-data som referanse i kartet.» (Same claim, but it does not suggest that every Gemini setup works.)

**Mer dokumentasjon kommer** (heading unchanged)

> GMI Validator har fått mange nye funksjoner og er blitt et mer omfattende verktøy. Det gjør god veiledning enda viktigere. *(uendret)*
>
> Etter lanseringen av versjon 2.0 vil jeg derfor lage en mer fullstendig brukerdokumentasjon, med forklaringer og praktiske eksempler på hvordan funksjonene brukes.
>
> Innspill og feilmeldinger tas fortsatt gjerne imot via Kontakt. *(uendret)*

*«Vi» variant (D1):* «… vil vi derfor lage en mer fullstendig brukerdokumentasjon …». In either voice, «lage» replaces «prioritere» so the text does not suggest documentation comes first (D2).

*Optional pointer, only if D3 is accepted without a behaviour fix:* after the ingress, «Er du ny i GMI Validator? Under Om kan du lese hva verktøyet er og hvordan data behandles.»

### 4.2 Om

**Hero (uendret):** «Et verktøy for kontroll, retting og levering av VA-innmålinger»

**Hva er dette?**

> Dette er et verktøy for å utforske, kontrollere og rette VA-innmålingsfiler og klargjøre dem for levering. Slike filer leveres typisk av entreprenører til kommuner i sluttfasen av infrastrukturprosjekter.
>
> Hovedfokuset er GMI. Validator kontrollerer utvalgte GMI-krav med kildegrunnlag, men dekker ikke alle mulige krav. Retting av feltverdier og eksport av revidert innmålingsdata gjelder GMI. Bildedokumentasjon kan også leveres som GML. SOSI og KOF har mer begrenset støtte og kan brukes som referansegrunnlag i kartet.
>
> Blant annet kan man:
> - Laste inn flere GMI-, SOSI- og KOF-filer i samme kart
> - Visualisere innmålingsdata i både 2D og 3D
> - Filtrere, fremheve og gå gjennom objektene i en tilpassbar datatabell
> - Kontrollere og visualisere fall og estimert overdekning for ledninger i profil
> - Kontrollere GMI-filer i Validator, med FEIL og SJEKK og veiledning om krav og verdier
> - Rette feltverdier i GMI-filer i Rettinger
> - Plassere, kontrollere og klargjøre bilder i FOTO
> - Laste ned revidert GMI, GML med bilder eller en samlet leveranse
> - Hente VA-data fra Gemini WFS og vise kartlag fra Gemini WMS som referanse

(The first seven list items are unchanged.)

**Hvorfor finnes det?** — uendret.

**Hva er dette ikke?** — paragraphs 1–3 unchanged; insert after paragraph 1:

> Eksporterte filer lages etter formatene appen støtter, men det er mottakerens system som avgjør om en leveranse kan tas inn. GMI Validator er ikke godkjent eller sertifisert for noe bestemt mottakersystem, og importen bør kontrolleres hos mottaker.

**Hvem er jeg?** — uendret (see D9).

**Hvem er du?** — uendret.

**Nysgjerrig eller bekymret?**

> Det er sunt å ta sikkerhet og personvern på alvor … *(paragraph 1 uendret)*
>
> GMI-, SOSI- og KOF-filer leses og behandles i nettleseren. FOTO leser også bildefiler, EXIF-opplysninger og GML for bildedokumentasjon lokalt. Leveransefiler lages i nettleseren og lastes ned derfra. Appen laster ikke opp disse filene. Når originalbilder legges ved i en leveranse, følger metadata i bildefilene med, for eksempel posisjon og opptakstid.
>
> Innmålinger, rettinger og bildearbeid lagres ikke mellom økter. Appen varsler før ulagret arbeid går tapt, men last ned det du vil beholde før du laster inn siden på nytt eller lukker fanen.
>
> *(Karttjenester/Geonorge/Street View, Gemini WFS, Gemini WMS, statistics and Vercel Web Analytics paragraphs uendret)*
>
> Når du velger å sende tilbakemelding gjennom Kontakt, sendes skjemainnholdet via Resend til konfigurert mottaker når e-postlevering er satt opp. Navn og e-post tas bare med hvis du oppgir dem, og kan huskes i nettleseren til neste henvendelse. Appversjonen legges til av serveren. Ingen innmålingsfil, koordinater, valideringsresultater eller annen fil- og applikasjonstilstand legges ved. Lagring hos e-postleverandør og mottaker avhenger av deres innstillinger.
>
> *(source-code and transparency paragraphs and the GitHub link uendret)*

*Optional (D8):* change the source-code paragraph's second sentence to «Hvis du ønsker det, kan du selv se hvordan filer behandles, og lese en mer detaljert beskrivelse av dataflyten i personverndokumentasjonen.» and link the words «personverndokumentasjonen» to `docs/privacy.md` in the public repository (only once the 2.0 version of that file is on the published branch).

### 4.3 Fremtiden

**Hero (uendret):** «Fremtiden – videre utvikling»

Card 1, label **Planlagt** (replaces «Prioritert»; see D2):

> **Brukerdokumentasjon**
> En mer fullstendig brukerveiledning, med forklaringer og praktiske eksempler på hvordan de ulike funksjonene brukes.

Card 2 (uendret): «Mulig» · «Bedre tilbakemeldinger» · «Mulig støtte for å legge ved skjermbilder i Kontakt-skjemaet, slik at feil og visuelle problemer blir enklere å beskrive.»

Footnote (uendret): «Planene kan endres etter hvert som funksjonene utvikles og testes.»

Do not add a usage statistics card until its scope is decided. When that project changes what is collected, the Om privacy text and `docs/privacy.md` must change with it.

### 4.4 Versjonshistorikk — 2.0.0 entry

**Intro (uendret):** «Nyeste versjon først.»

**title (uendret):** FOTO, Rettinger og leveranser med GMI og GML

**summary (uendret):** GMI Validator 2.0 utvider verktøyet fra kontroll til retting og levering. Nytt er FOTO for bilder knyttet til GMI og GML, Rettinger for feltverdier i GMI-filer og en felles eksport av GMI, GML og bilder. Validator er knyttet tettere til begge, og eksisterende VA-data kan hentes fra Gemini WFS.

**changes:**

1. *(uendret)* Ny FOTO-modul for bilder i kartet, med plassering fra bildereferanser i GMI, bildeposisjoner i GML, posisjon lagret i bildet eller manuelt, og kontroll av retning og opptakstid.
2. *(uendret)* Leveransevalg for hvert bilde: som lenke i GMI, som bildeobjekt i GML eller ikke med i leveransen.
3. *(uendret)* Ny Rettinger-modul for feltverdier i GMI-filer, enkeltvis eller for mange objekter samtidig, med forhåndsvisning, angre og gjør om, og historikk.
4. Validator kan kontrollere den foreslåtte versjonen med rettinger og bildevalg, og åpne berørte objekter i Rettinger. Bildelenker på kumlokk (LOK/TOP) kan gjennomgås i FOTO og flyttes til et annet punktobjekt, leveres som GML eller holdes utenfor leveransen.
5. Ny eksport med fire valg: Kun GMI, Kun GML med bilder, Delt levering og Samlet levering. GML kan lages i tre formater, og Kun GML med bilder kan avgrenses til et utvalg av bildene. Revidert GMI kontrolleres før nedlasting, og resten av filen beholdes uendret. Leveranserapport kan lastes ned separat.
6. *(uendret)* Gemini WFS for å hente VA-data fra Gemini som referanselag, samlet med WMS under Karttjenester. Google Street View kan åpnes fra kartet.
7. Større og mer lesbar tekst på store skjermer, tydelige Angre- og Gjør om-knapper, varsel før ulagret arbeid går tapt, bedre tastaturtilgang og en mer enhetlig utforming av hele appen.
8. *(uendret)* Feilrettinger i analyseverktøyene og datatabellen, særlig når flere lag er lastet inn samtidig.

**releasedOn / announce:** set on activation (D10). **highlights:** leave empty; Nytt stays static text, as implemented.

---

## 5. Decisions requiring operator approval

| # | Decision | Recommendation |
|---|---|---|
| D1 | Voice in Nytt: «jeg» or «vi» | **«jeg»**, consistent with «Hvem er jeg?», the transparency paragraph and Kontakt. «Vi» implies a team behind a single-author, non-commercial project |
| D2 | Sequencing of documentation after the usage statistics project | Use «lage» instead of «prioritere» in Nytt and «Planlagt» instead of «Prioritert» in Fremtiden. Do not name the statistics project in the modal yet |
| D3 | Fresh profiles may open «Nytt» instead of «Om» (§1.3) | **Fix the opening logic in a separate, authorised task before activation**, and confirm on Preview with a clean profile. Use the optional Nytt pointer (§4.1) only if the fix is deferred |
| D4 | Export picker claim «Gemini-kompatibel Skråfoto 2019» / «Til import i Gemini VA og GeoFoto.» | Soften in a separate UI task, for example hint «Tilpasset import i Gemini VA og GeoFoto.», and consider whether the title needs «Gemini-kompatibel». Keep it unchanged only if the operator holds evidence beyond the single import recorded in `PHOTO_EXPORT_IMPORT_EVIDENCE`. Any title change must also be reflected in the wording rule's label set |
| D5 | Gemini WFS highlight while hosted WFS smoke testing is open | Keep the highlight if the hosted smoke test passes before activation; otherwise use the softer variant in §4.1 |
| D6 | Recipient-compatibility sentences in «Hva er dette ikke?» | Approve (F8) |
| D7 | Privacy additions: photo metadata, no persistence between sessions, saved contact details | Approve (F9–F11). They describe verified behaviour and add no assurances |
| D8 | Link from Om to `docs/privacy.md` | Optional. Useful, but only after the 2.0 privacy document is on the published branch |
| D9 | «over seks år» in «Hvem er jeg?» | Author's check that it is still accurate on release day |
| D10 | Activation: 2.0.0 date, promotion of the draft, `package.json`/lock version | Outside this task. Nytt already shows 2.0 while metadata says 1.2.0, so the text change and activation must ship in the same release |

---

## 6. Material for future user documentation (not for the modal)

The following belongs in the post-release documentation project, not in «Om appen»:

- The step-by-step FOTO workflow: import, «Plasser bilder» sources and their priority (EXIF suggestions replaced by GML, protected explicit choices), «Koblinger», adjusting position and direction, completing capture time and direction.
- How GMI-linked photos on pipes are placed («GMI – ledningsmidtpunkt (anslått)»), and why GMI delivery does not carry adjusted positions.
- GML import limits (Skråfoto in Terrain format from 2019 only), preview limits (JPEG, PNG and WebP), and how to handle files with special characters in their names.
- The four delivery modes in detail, the three standalone GML scopes, the three GML formats and their requirements, Bredde/field-correction differences between Delt and Samlet, and the delivery report.
- The LOK/TOP review in detail: saved decisions, «Behold uendret», distance and identifier caveats.
- Validator: Original versus Foreslått, «Foreslått i Rettinger» fallback, Kontrolldato, the rule list and severity meaning.
- Rettinger: Masseendring versus individual editing, «Rett én og én», risk gates, «Kun endrede», Forkast/Angre/Gjør om semantics.
- Gemini WFS and WMS setup, accepted address forms, filter preferences, and the full data-flow description now in `docs/privacy.md`.
- A recipient-compatibility section that separates verified file format behaviour from untested Gemini VA behaviour.

---

## 7. Expected implementation scope

One small, text-only task (focused verification level):

1. `src/components/AppInfoModal.js`: replace text in `NewsContent` (ingress; FOTO paragraph 2; Rettinger, Validator, Leveranse, Gemini paragraphs; documentation paragraph 2), `AboutContent` (first paragraph, paragraph 2, last list item, one new paragraph in «Hva er dette ikke?», privacy paragraph 2, one new privacy paragraph, Kontakt paragraph) and `FutureContent` (label «Planlagt»). No markup, class, token or layout changes. The new paragraphs reuse the existing `<p>` pattern of their sections.
2. `src/data/appReleases.mjs`: replace `DRAFT_APP_RELEASE_2_0.changes` items 4, 5 and 7. Do not touch released entries.
3. Tests (deliberate contract changes, explained in that task's report): `tests/appInfoUiContract.test.mjs` pins Nytt paragraphs verbatim (around line 355), the Om sentence «utforske og validere VA-innmålingsfiler» (line 226) and «Prioritert … Brukerdokumentasjon» (line 393). Update those pins to the new text and keep the privacy, hero, structure and keyboard assertions. Add pins for the recipient-compatibility sentence and the session-persistence sentence. `tests/appReleases.test.mjs` needs no change unless it pins draft change wording; keep its 1.2.0 assertions.
4. Verification: `node --test tests/appInfoUiContract.test.mjs tests/appReleases.test.mjs tests/appInfoState.test.mjs tests/buildInfo.test.mjs`; `npx --no-install eslint` on the changed files; `git diff --check`; a browser read of Om, Nytt and Fremtiden at 1280×720 and 1366×768 (scrolling, no horizontal overflow, heading order). No full regression or build is needed for text-only changes, unless the task also includes D3.

Separate tasks, not part of the text change: D3 (opening logic, a functional change with its own tests and a clean-profile browser check), D4 (export picker wording, which touches `photoExportRules.mjs` and its contracts), D10 (activation).

Pre-existing styling note, not reopened: `ReleaseMeta`'s «Ny» badge uses raw `bg-blue-100 text-blue-800` (`AppInfoModal.js:64-68`), but no caller passes `announced`, so the badge is never rendered. Record it for the styling audit; remove it only if a later task touches that component.

---

## 8. Method, checks and Git state

- Read the 29 November investigation and the four follow-up completion reports, the [manual acceptance record](20261202-101839-manual-acceptance-preview-46f43cb.md), the relevant part of the [release readiness audit](20261130-190714-v2-release-readiness-audit.md), `docs/privacy.md`, `src/components/AppInfoModal.js`, `src/data/appReleases.mjs` and `src/lib/appInfoState.mjs`. Spot-checked the user-facing labels and behaviour referenced in §3 in delivery, FOTO, hyperlink review, Validator, Rettinger, map services, store persistence, session-loss and contact sources, and the AppInfo test pins.
- **Not run:** tests, build, browser, application. No real or private files were opened. The fresh-profile finding (§1.3) relies on the earlier report's browser observation; its cause is inferred from source and is unverified.
- **Facts, recommendations and assumptions:** §1 and §3 state observed facts with references. §2, §4, §5 and §7 are recommendations. The cause in §1.3 and the hosted WFS status (no sign-off found after the readiness audit) are unverified assumptions.
- Git: branch `feature/photo-workspace`, HEAD `ba4fc2e`, unchanged. The six pre-existing untracked entries were left untouched. The only change is this new untracked report. Nothing was staged, committed or pushed.

Gemini VA testing limitation: No dedicated Gemini VA test environment is available. Acceptance testing is restricted to GMI Validator and independent inspection of exported files. Production database imports must not be used for testing.
