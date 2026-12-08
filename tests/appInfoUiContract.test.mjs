import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import * as phosphorIcons from '@phosphor-icons/react';
import { withoutSizeTokenFallbacks } from './helpers/sizeTokenFallbacks.mjs';

// Size tokens carry literal Standard fallbacks (2026-12-03); these contracts compare the source without them.
const readSource = async (path) =>
  withoutSizeTokenFallbacks(await readFile(new URL(`../${path}`, import.meta.url), 'utf8'));

const [pageSource, modalSource, contactFormSource, stateSource, catalogSource, globalCssSource, packageJsonSource, sidebarSource, fieldValidationSidebarSource, shellSource, headerSource, wordmarkSource] = await Promise.all([
  readSource('src/app/page.js'),
  readSource('src/components/AppInfoModal.js'),
  readSource('src/components/ContactForm.js'),
  readSource('src/lib/appInfoState.mjs'),
  readSource('src/data/appReleases.mjs'),
  readSource('src/app/globals.css'),
  readSource('package.json'),
  readSource('src/components/Sidebar.js'),
  readSource('src/components/FieldValidationSidebar.js'),
  readSource('src/components/WorkspaceShell.js'),
  readSource('src/components/ProductHeader.js'),
  readSource('src/components/BrandWordmark.js'),
]);

test('start-state AppInfo actions stay in the upload card while popup decision remains independent', () => {
  const initialUpload = pageSource.indexOf('/* Initial Upload Screen */');
  const decision = pageSource.indexOf('decideAutomaticAppInfo');
  const heartbeat = pageSource.indexOf('updateLastActive();');

  assert.ok(initialUpload > 0);
  assert.doesNotMatch(pageSource, /fixed bottom-4 left-4/);
  assert.match(pageSource.slice(initialUpload), /ref=\{appInfoTriggerRef\}/);
  assert.match(pageSource.slice(initialUpload), /openAppInfo\('about', event\.currentTarget\)/);
  assert.match(pageSource.slice(initialUpload), /openAppInfo\('contact', event\.currentTarget\)/);
  assert.match(pageSource.slice(initialUpload), /<BrandWordmark large \/>/);
  assert.match(pageSource.slice(initialUpload), /flex flex-wrap items-center justify-center gap-2/);
  assert.match(pageSource.slice(initialUpload), /Om appen · v\{CURRENT_APP_VERSION\}/);
  assert.match(pageSource.slice(initialUpload), /<EnvelopeSimpleIcon\b/);
  assert.match(pageSource, /onClick=\{\(event\) => openAppInfo\('about', event\.currentTarget\)\}/);
  assert.ok(pageSource.includes('ref={appInfoTriggerRef}'));
  assert.match(pageSource, /CURRENT_APP_VERSION/);
  assert.doesNotMatch(pageSource, /Om appen[^\n]*1\.1\.0/);
  assert.match(pageSource, /openAppInfo\('about', event\.currentTarget\)/);
  assert.match(pageSource, /setShowAppInfo\(true\)/);
  assert.ok(decision > 0 && decision < heartbeat);
  assert.match(pageSource, /appInfoAutoCheckedRef/);
});

test('shared working header and both Kontakt actions use the one page-owned modal', () => {
  // Pass 1B: the header is branding + app info only; new photo imports start from the layer list.
  assert.match(shellSource, /<ProductHeader onOpenAppInfo=\{onOpenAppInfo\} appInfoTriggerRef=\{appInfoTriggerRef\} \/>/);
  assert.doesNotMatch(shellSource + headerSource, /onOpenPhotos|ImagesIcon/);
  assert.match(headerSource, /<BrandWordmark \/>/);
  assert.match(headerSource, /<InfoIcon\b/);
  assert.match(headerSource, /items-center justify-between gap-2/);
  assert.match(headerSource, /aria-label=\{`Om appen, versjon \$\{CURRENT_APP_VERSION\}`\}/);
  // U10 (2026-12-03, deliberate update): the icon-only trigger shows its name in the shared tooltip, not a native title.
  assert.match(headerSource, /<TooltipButton\b/);
  assert.doesNotMatch(headerSource, /\btitle=/);
  assert.match(headerSource, /text-gmi-text-subtle hover:bg-gmi-surface-soft hover:text-gmi-navy/);
  assert.match(headerSource, /gmi-focus-ring/);
  assert.doesNotMatch(headerSource, /Om appen · v\{CURRENT_APP_VERSION\}|text-gmi-interactive/);
  assert.match(headerSource, /buttonRef=\{appInfoTriggerRef\}/);
  assert.match(headerSource, /onClick=\{onOpenAppInfo\}/);
  assert.doesNotMatch(sidebarSource, /Om appen|<InfoIcon\b|appInfoTriggerRef/);
  assert.doesNotMatch(fieldValidationSidebarSource, /Om appen|appInfoTriggerRef/);
  assert.match(wordmarkSource, /src="\/brand\/gmi-validator-logo\.svg"/);
  assert.match(wordmarkSource, /alt=""[\s\S]*?aria-hidden="true"/);
  assert.match(wordmarkSource, /aria-label="GMI Validator"/);
  assert.match(wordmarkSource, /<span aria-hidden="true">MI Validator<\/span>/);
  assert.match(wordmarkSource, /Innmålingskontroll/);
  assert.doesNotMatch(wordmarkSource, /!large &&/);
  assert.equal((pageSource.match(/<AppInfoModal\b/g) || []).length, 1);
  assert.match(sidebarSource, /<EnvelopeSimpleIcon\b/);
  assert.match(sidebarSource, /Kontakt/);
  assert.match(sidebarSource, /onClick=\{onOpenContact\}/);
  assert.match(sidebarSource, /mt-auto border-t border-gmi-border bg-gmi-surface px-4 py-3/);
  assert.match(sidebarSource, /gmi-compact-button gmi-focus-ring flex min-h-\[calc\(var\(--gmi-control\)\+4px\)\] w-full items-center justify-center gap-2/);
  assert.match(pageSource, /onOpenAppInfo=\{\(event\) => openAppInfo\('about', event\.currentTarget\)\}/);
  assert.match(pageSource, /onOpenContact=\{\(event\) => openAppInfo\('contact', event\.currentTarget\)\}/);
  assert.match(pageSource, /initialTab=\{appInfoInitialTab\}/);
  assert.match(pageSource, /openAppInfo = \(tab = 'about', opener = null\)/);
  assert.match(pageSource, /appInfoTriggerRef\.current = opener;[\s\S]*?opener\.focus\(\)/);
  assert.match(pageSource, /setAppInfoInitialTab\(tab\)/);
  assert.match(fieldValidationSidebarSource, /<button type="button" onClick=\{onOpenContact\} aria-haspopup="dialog"[^>]*>Kontakt<\/button>/);
  assert.match(pageSource, /<FieldValidationSidebar[\s\S]*?onOpenContact=\{\(event\) => openAppInfo\('contact', event\.currentTarget\)\}/);
  assert.match(pageSource, /<EnvelopeSimpleIcon\b/);
  assert.match(pageSource, /onClick=\{\(event\) => openAppInfo\('contact', event\.currentTarget\)\}/);
});

test('working header stays above one conditional feature branch with full-height normal resize reach', () => {
  assert.match(shellSource, /flex h-full flex-none flex-col overflow-hidden/);
  assert.match(shellSource, /<ProductHeader[\s\S]*?<div className="min-h-0 flex-1">[\s\S]*?\{sidebar\}/);
  assert.match(pageSource, /sidebar=\{workspaceLayer \? <PhotoWorkspaceCollection[\s\S]*?: gmiEditActive \? <GmiEditWorkspace[\s\S]*?: fieldValidationOpen \? \([\s\S]*?<FieldValidationSidebar[\s\S]*?\) : \([\s\S]*?<Sidebar/);
  assert.match(sidebarSource, /-top-\[76px\] bottom-0 w-1 cursor-col-resize/);
  assert.match(sidebarSource, /newWidth > 200 && newWidth < 800/);
  assert.match(sidebarSource, /<div className="min-h-0 flex-1">\s*<LayerManager/);
  assert.match(fieldValidationSidebarSource, /<ValidationV2Workspace[\s\S]*?<div className="flex flex-none gap-2 border-t/);
});

test('modal source has a stable accessible dialog and tab shell', () => {
  const tabsStart = modalSource.indexOf('const TABS = [');
  const tabsEnd = modalSource.indexOf('];', tabsStart);
  const tabDefinitions = [...modalSource.slice(tabsStart, tabsEnd).matchAll(/\{ id: '([^']+)', label: '([^']+)' \}/g)]
    .map(([, id, label]) => ({ id, label }));
  assert.deepEqual(tabDefinitions, [
    { id: 'about', label: 'Om' },
    { id: 'news', label: 'Nytt' },
    { id: 'history', label: 'Versjonshistorikk' },
    { id: 'future', label: 'Fremtiden' },
    { id: 'contact', label: 'Kontakt' },
  ]);
  assert.match(modalSource, /role="dialog"/);
  assert.match(modalSource, /aria-modal="true"/);
  assert.match(modalSource, /aria-labelledby="app-info-title"/);
  assert.match(modalSource, /aria-label="Lukk Om appen"/);
  assert.match(modalSource, /event\.key === 'Escape'/);
  assert.match(modalSource, /event\.stopPropagation\(\)/);
  assert.match(modalSource, /document\.activeElement/);
  assert.match(modalSource, /querySelectorAll\(FOCUSABLE_SELECTOR\)/);
  assert.match(modalSource, /tabRefs\.current\[index\]\?\.focus\(\)/);
  assert.match(modalSource, /tabIndex=\{activeTab === tab\.id \? 0 : -1\}/);
  assert.match(modalSource, /role="tablist"/);
  assert.match(modalSource, /role="tab"/);
  assert.match(modalSource, /role="tabpanel"/);
  assert.match(modalSource, /id=\{`app-info-panel-\$\{activeTab\}`\}/);
  assert.match(modalSource, /aria-selected=\{activeTab === tab\.id\}/);
  assert.match(modalSource, /ArrowRight/);
  assert.match(modalSource, /ArrowLeft/);
  assert.match(modalSource, /event\.key === 'Home'/);
  assert.match(modalSource, /event\.key === 'End'/);
  assert.match(modalSource, /aria-expanded=\{expanded\}/);
  assert.match(modalSource, /aria-controls=\{changesId\}/);
  assert.match(modalSource, /app-info-dialog/);
  assert.match(modalSource, /app-info-inner focus-visible:outline/);
  assert.match(modalSource, /function AppInfoHero\(\{ title/);
  assert.match(modalSource, /function AppInfoHero\(\{ title, eyebrow = 'GMI Validator', version = CURRENT_APP_VERSION \}\)/);
  assert.match(modalSource, /bg-gmi-ink px-5 py-6 text-white shadow-sm sm:px-7 sm:py-5/);
  assert.doesNotMatch(modalSource, /compact/);
  assert.equal((modalSource.match(/<AppInfoHero\b/g) || []).length, 4);
  assert.equal((modalSource.match(/relative overflow-hidden rounded-t-2xl rounded-b-none bg-gmi-ink/g) || []).length, 1);
  assert.match(modalSource, /const APP_INFO_TAB_CONTENT_CLASS = 'space-y-7 \[&>\*:not\(:first-child\)\]:mx-2';/);
  assert.match(modalSource, /const CONTACT_TAB_CONTENT_CLASS = 'space-y-4 \[&>\*:not\(:first-child\)\]:mx-2';/);
  assert.equal((modalSource.match(/className=\{APP_INFO_TAB_CONTENT_CLASS\}/g) || []).length, 3);
  assert.match(modalSource, /className=\{CONTACT_TAB_CONTENT_CLASS\}/);
  assert.match(modalSource, /className="app-info-hero-title"/);
  assert.match(modalSource, /<main ref=\{scrollRef\} className="min-h-0 flex-1 overflow-y-auto/);
  assert.match(modalSource, /overflow-y-auto overscroll-contain app-info-scroll/);
  assert.match(globalCssSource, /\.app-info-scroll\s*\{[\s\S]*scrollbar-gutter:\s*stable;/);
  assert.match(modalSource, /<header className="flex shrink-0/);
  assert.match(modalSource, /className="flex shrink-0 gap-1 overflow-x-auto/);
  for (const label of ['Om', 'Nytt', 'Versjonshistorikk', 'Fremtiden', 'Kontakt']) {
    assert.match(modalSource, new RegExp(label));
  }
});

test('AppInfo reclaims desktop height only in constrained viewports', () => {
  const compactMediaBlocks = [...globalCssSource.matchAll(/@media\s*\(max-height:\s*1000px\)\s*and\s*\(min-width:\s*1024px\)\s*\{/g)]
    .map((match) => {
      const compactStart = match.index;
      let compactEnd = compactStart + match[0].length;
      let depth = 1;
      while (depth > 0 && compactEnd < globalCssSource.length) {
        const character = globalCssSource[compactEnd++];
        if (character === '{') depth += 1;
        if (character === '}') depth -= 1;
      }
      assert.equal(depth, 0, 'constrained-height media block must be closed');
      return { compactStart, compactEnd, compactCss: globalCssSource.slice(compactStart, compactEnd) };
    })
    .filter(({ compactCss }) => /\.app-info-dialog\s*\{/.test(compactCss));
  assert.equal(compactMediaBlocks.length, 1, 'one constrained desktop media block must contain AppInfo');
  const { compactStart, compactEnd, compactCss } = compactMediaBlocks[0];
  assert.ok(compactStart > 0 && compactEnd > compactStart);

  assert.match(globalCssSource.slice(0, compactStart), /\.app-info-dialog\s*\{\s*width: min\(1180px, calc\(100vw - 48px\)\);\s*height: min\(86dvh, 56rem\);\s*min-height: 34rem;\s*max-height: calc\(100dvh - 2rem\);/);
  assert.match(compactCss, /\.app-info-dialog\s*\{\s*height: calc\(100dvh - 2rem\);\s*min-height: 0;/);
  assert.match(compactCss, /\.app-info-header\s*\{\s*padding-block: 0\.75rem;/);
  assert.match(compactCss, /\.app-info-tab-bar\s*\{\s*padding-block: 0\.25rem;/);
  assert.match(compactCss, /\.app-info-scroll\s*\{\s*padding-top: 0\.75rem;\s*padding-bottom: 1\.25rem;/);
  assert.match(compactCss, /\.app-info-hero\s*\{\s*padding-block: 0\.75rem;/);
  assert.match(modalSource, /<main ref=\{scrollRef\} className="min-h-0 flex-1 overflow-y-auto overscroll-contain app-info-scroll px-5 py-6 sm:px-7 sm:py-7"/);
  assert.match(modalSource, /min-h-11 shrink-0 rounded-lg px-3 text-gmi-heading-sm font-semibold/);
  assert.doesNotMatch(compactCss, /font-size:|line-height:|max-width:|overflow: hidden/);
});

test('AppInfo uses verified Phosphor icons and one dependency', () => {
  for (const iconName of ['GithubLogoIcon', 'ArrowSquareOutIcon', 'XIcon', 'CaretDownIcon']) {
    assert.ok(phosphorIcons[iconName], `${iconName} should resolve from the installed package`);
    assert.match(modalSource, new RegExp(`<${iconName}\\b`));
  }
  assert.match(pageSource, /<InfoIcon\b/);
  assert.match(modalSource, /weight="regular"/);
  assert.match(modalSource, /aria-hidden="true"/);
  assert.doesNotMatch(modalSource, /<svg\b/);
  assert.doesNotMatch(modalSource, /from ['"]lucide-react['"]/);
  assert.match(packageJsonSource, /"@phosphor-icons\/react": "\^2\.1\.10"/);
  assert.doesNotMatch(packageJsonSource, /lucide-react/);
});

test('Om follows the human-friendly six-section structure', () => {
  const aboutStart = modalSource.indexOf('function AboutContent');
  const futureStart = modalSource.indexOf('function FutureContent');
  const aboutSource = modalSource.slice(aboutStart, futureStart);

  for (const heading of [
    'Hva er dette?',
    'Hvorfor finnes det?',
    'Hva er dette ikke?',
    'Hvem er jeg?',
    'Hvem er du?',
    'Nysgjerrig eller bekymret?',
  ]) {
    assert.match(aboutSource, new RegExp(heading));
  }
  const headingOrder = [
    'Hva er dette?',
    'Hvorfor finnes det?',
    'Hva er dette ikke?',
    'Hvem er jeg?',
    'Hvem er du?',
    'Nysgjerrig eller bekymret?',
  ].map((heading) => aboutSource.indexOf(`>${heading}</h3>`));
  assert.ok(headingOrder.every((index, position) => index > (headingOrder[position - 1] ?? -1)));
  // M04 (2026-12-08): approved final AppInfo text.
  assert.match(aboutSource, /GMI Validator er et verktøy for å utforske og kontrollere VA-innmålinger med tilhørende bildedokumentasjon/);
  assert.match(aboutSource, /rette feltverdier, bearbeide bildedokumentasjon og klargjøre reviderte leveranser/);
  assert.match(aboutSource, /entreprenører til kommuner i sluttfasen av infrastrukturprosjekter/);
  assert.match(aboutSource, /Validator kontrollerer dataene mot utvalgte krav i innmålingsinstruksen, mens Rettinger gir mulighet til å rette feltverdier før en revidert GMI-fil eksporteres/);
  assert.match(aboutSource, /De automatiske kontrollene dekker ikke alle krav/);
  assert.match(aboutSource, /Bildedokumentasjon kan klargjøres for levering med bildelenker i GMI eller som egne bildeobjekter i GML\./);
  assert.match(aboutSource, /SOSI og KOF har mer begrenset støtte, men kan blant annet brukes som referansegrunnlag i kartet/);
  assert.doesNotMatch(aboutSource, /Validator V2/);
  assert.match(aboutSource, /<ul className="mt-2 list-disc space-y-2 pl-5 leading-\[1\.6\]">/);
  for (const feature of [
    'Laste inn flere GMI-, SOSI- og KOF-filer i samme kart',
    'Visualisere innmålingsdata i både 2D og 3D',
    'Filtrere, fremheve og gå gjennom objektene i en tilpassbar datatabell',
    'Kontrollere og visualisere fall og estimert overdekning for ledninger i profil',
    'Kontrollere GMI-filer i Validator og få veiledning om krav og verdier',
    'Rette feltverdier i GMI-data i Rettinger',
    'Plassere, kontrollere og klargjøre bilder i FOTO',
    'Laste ned revidert GMI, GML med bilder eller en samlet leveranse',
    'Hente VA-data fra Gemini WFS og vise kartlag fra Gemini WMS som referanse, dersom du har tilgang til tjenestene',
  ]) {
    assert.match(aboutSource, new RegExp(feature));
  }
  assert.match(aboutSource, /Det finnes allerede gode og omfattende verktøy i bransjen/);
  assert.match(aboutSource, /Mye av dette gjentas for hver nye leveranse/);
  assert.match(aboutSource, /redusere gjentakende kontrollarbeid/);
  assert.match(aboutSource, /men kan finne mangler, uventede verdier/);
  assert.match(aboutSource, /Gemini VA, Gemini Terrain eller andre komplette fag- og GIS-systemer/);
  assert.match(aboutSource, /ikke utviklet av, for eller i samarbeid med Invera/);
  // D6 (2026-12-03): recipient compatibility is stated, never certified.
  assert.ok(aboutSource.includes('Eksporterte filer lages i formatene appen støtter, men det er mottakersystemet som avgjør om leveransen kan importeres. GMI Validator er ikke sertifisert for import i bestemte mottakersystemer. Leveransen bør derfor kontrolleres hos mottaker.'));
  assert.doesNotMatch(modalSource, /Gemini-kompatibel|sertifisert for Gemini|godkjent av Invera/);
  assert.match(aboutSource, /Jeg har jobbet med kommunalteknikk i over seks år/);
  assert.match(aboutSource, /Gemini VA og Portal\+/);
  assert.match(aboutSource, /hvor nyttig en god 3D-visning kan være/);
  assert.match(aboutSource, /GMI Validator er først og fremst laget for deg/);
  assert.match(aboutSource, /private VA-tilknytninger/);
  assert.match(aboutSource, /Entreprenører kan på sin side bruke GMI Validator/);
  assert.match(aboutSource, /til å klargjøre bilder til leveransen/);
  assert.match(aboutSource, /Det er sunt å ta sikkerhet og personvern på alvor/);
  assert.match(aboutSource, /GMI-, SOSI- og KOF-filer leses og behandles i nettleseren/);
  assert.match(aboutSource, /FOTO leser også bildefiler, EXIF-opplysninger og GML for bildedokumentasjon lokalt/);
  assert.match(aboutSource, /Leveransefiler lages i nettleseren og lastes ned derfra/);
  assert.match(aboutSource, /Appen laster ikke opp disse filene/);
  // D7 (2026-12-03): metadata in attached photos, no persistence between sessions, remembered contact details.
  assert.match(aboutSource, /Når originalbilder legges ved i en leveranse, følger metadata som finnes i bildefilene med, for eksempel posisjon og opptakstid\./);
  assert.ok(aboutSource.includes('Innmålinger, rettinger og bildearbeid lagres ikke mellom økter. Last derfor ned det du vil beholde før du laster inn siden på nytt eller lukker fanen.'));
  assert.match(aboutSource, /Navn og e-post kan huskes i nettleseren til neste henvendelse/);
  assert.match(aboutSource, /sender appen koordinatpunkter til Kartverket via Geonorge/);
  assert.match(aboutSource, /Når du åpner Google Street View, får Google bredde- og lengdegraden til punktet du valgte eller kartets midtpunkt/);
  assert.match(aboutSource, /Gemini WFS, går tjenesteadressen, brukernavnet, passordet og det forespurte området via GMI Validators server til Gemini/);
  assert.match(aboutSource, /Nye innmålingslag kan utløse oppslag mens du er tilkoblet/);
  assert.match(aboutSource, /Påloggingsopplysningene holdes i minnet i økten og fjernes når du kobler fra/);
  assert.match(aboutSource, /Gemini WMS henter lagliste og kartbilder via GMI Validators server/);
  assert.match(aboutSource, /Serveren videresender påloggingsopplysningene og, for kartbilder, kartområdet til Gemini/);
  assert.match(aboutSource, /Appen husker WMS-adressen\. Bruk påloggingsfeltene for brukernavn og passord/);
  assert.match(aboutSource, /et avledet punkt sendes til serveren for kommuneoppslag hos Geonorge/);
  assert.match(aboutSource, /aggregerte tellinger per dato, time og kommune/);
  assert.match(aboutSource, /telles innlastingen under ukjent område/);
  assert.match(aboutSource, /Filnavn, rå filinnhold, objektdata og koordinater inngår ikke i statistikkaggregatene/);
  assert.match(aboutSource, /Vercel Web Analytics/);
  assert.match(aboutSource, /Appen sender ikke egne rå fildata eller filattributter/);
  assert.match(aboutSource, /Når du velger å sende tilbakemelding gjennom Kontakt/);
  assert.match(aboutSource, /appversjonen legges til av serveren/);
  assert.match(aboutSource, /Ingen innmålingsfil, koordinater, valideringsresultater/);
  assert.match(aboutSource, /via Resend til konfigurert mottaker når e-postlevering er satt opp/);
  assert.match(aboutSource, /Lagring hos e-postleverandør og mottaker avhenger av deres innstillinger/);
  assert.doesNotMatch(aboutSource, /30 dagers datalagring|før produksjonssetting/);
  assert.match(aboutSource, /Kildekoden til GMI Validator er offentlig tilgjengelig/);
  assert.match(aboutSource, /Jeg ønsker at GMI Validator skal være så åpent og transparent som mulig/);
  assert.doesNotMatch(aboutSource, /\[Personlig tekst legges inn her\.\]/);
});

test('modal content keeps current branding and places source action on Om only', () => {
  assert.match(modalSource, /GMI Validator/);
  assert.doesNotMatch(modalSource, /GMI Validering/);
  const headerSource = modalSource.slice(modalSource.indexOf('<header className='), modalSource.indexOf('</header>'));
  assert.match(headerSource, /<BrandWordmark appInfo \/>/);
  assert.match(headerSource, /<h2 id="app-info-title" className="sr-only">GMI Validator<\/h2>/);
  assert.match(headerSource, /v\{CURRENT_APP_VERSION\}/);
  assert.match(headerSource, /Informasjon, nyheter og versjonshistorikk/);
  assert.match(headerSource, /lg:flex-row lg:items-center lg:gap-8/);
  assert.match(headerSource, /pt-14 sm:px-7 sm:pt-4/);
  assert.match(wordmarkSource, /const APP_INFO_SCALE = 4 \/ 3/);
  assert.match(wordmarkSource, /fontSize: 12 \* APP_INFO_SCALE/);
  assert.match(wordmarkSource, /appInfo \? 'min-w-0 text-center' : 'min-w-0'/);
  assert.doesNotMatch(headerSource, /<InfoIcon\b/);
  assert.match(modalSource, /https:\/\/github\.com\/pb-bennett\/gmi-validering/);
  assert.match(modalSource, /GithubLogoIcon/);
  assert.match(modalSource, /Se kildekoden på GitHub/);
  assert.match(modalSource, /ArrowSquareOutIcon/);
  assert.match(modalSource, /rel="noopener noreferrer"/);
  const aboutStart = modalSource.indexOf('function AboutContent');
  const contactStart = modalSource.indexOf('function ContactContent');
  const contactEnd = modalSource.indexOf('function TabContent');
  assert.match(modalSource.slice(aboutStart, contactStart), /SourceCodeLink/);
  assert.doesNotMatch(modalSource.slice(aboutStart, contactStart), /<BrandWordmark\b/);
  assert.equal((modalSource.match(/<BrandWordmark\b/g) || []).length, 1);
  assert.doesNotMatch(modalSource.slice(contactStart, contactEnd), /GitHub|github|SourceCodeLink|Kildekode/);
});

test('Nytt presents the approved 2.0 introduction in one article', () => {
  const newsStart = modalSource.indexOf('function NewsContent');
  const historyStart = modalSource.indexOf('function HistoryContent');
  const newsSource = modalSource.slice(newsStart, historyStart);

  const articleStart = newsSource.indexOf('<article');
  const hero = newsSource.slice(0, articleStart);
  const article = newsSource.slice(articleStart);
  assert.match(hero, /<section aria-labelledby="app-info-news-heading" className="[^"]*bg-gmi-ink/);
  assert.match(hero, /Ny storversjon · GMI Validator/);
  assert.match(hero, /<h3 id="app-info-news-heading"[^>]*>\s*<span className="sr-only">GMI Validator <\/span>2\.0\s*<\/h3>/);
  assert.match(hero, />Mye nytt!<\/p>/);
  assert.match(hero, /FOTO, Rettinger, forbedret validering og nye leveransemuligheter med GMI og GML\./);
  assert.doesNotMatch(hero, /CURRENT_APP_VERSION|<AppInfoHero\b/);
  assert.match(article, /^<article className="mx-2 mt-2[^"]*">\s*<div className="[^"]*space-y-4">\s*<p\b/);
  assert.doesNotMatch(article, /<h3\b/);
  assert.equal((newsSource.match(/<article\b/g) || []).length, 1);
  const headings = [...article.matchAll(/<h4[^>]*>([^<]+)<\/h4>/g)]
    .map(([, heading]) => heading);
  assert.deepEqual(headings, [
    'FOTO – håndtering av bildedokumentasjon',
    'Rettinger – redigering av GMI-data',
    'Forbedret validering',
    'Validator, Rettinger og FOTO',
    'Nye leveransemuligheter',
    'Eksisterende VA-data fra Gemini via WFS',
    'Mer dokumentasjon kommer',
  ]);
  for (const paragraph of [
    'Versjon 2.0 er den største oppdateringen av GMI Validator så langt. Der verktøyet tidligere først og fremst var laget for å visualisere og kontrollere innmålingsdata, kan du nå også rette feltverdier, bearbeide bildedokumentasjon og klargjøre komplette leveranser. Alt dette uten å endre originalfilene.',
    'I GMI knyttes bilder til innmålte objekter gjennom bildelenker i GMI-filen. Med GML kan bildene i stedet leveres som selvstendige objekter med egen posisjon og eventuelt retning og opptakstid. I FOTO kan du kombinere disse leveranseformene og velge hvordan hvert enkelt bilde skal leveres.',
    'Med den nye Rettinger-modulen kan du rette feltverdier i GMI-dataene, enten for enkeltobjekter eller for et større utvalg av objekter samtidig. Du får oversikt over foreslåtte endringer og kan kontrollere disse før du klargjør en revidert leveranse.',
    'En rekke av valideringsreglene er gjennomgått og forbedret. Kontrollene tar i større grad hensyn til objekttype og sammenhengen mellom ulike feltverdier, slik at funnene blir mer relevante og det blir enklere å vurdere hva som faktisk bør rettes.',
    'Validator kan kontrollere både de opprinnelige dataene og de foreslåtte GMI-dataene med rettinger og endringer i bildelenkene.',
    'Ved eksport av reviderte GMI-filer kontrolleres det at kun de tilsiktede endringene er gjennomført, og at øvrig innhold fra originalfilen er bevart.',
    'Støtte for både Gemini WFS og WMS er samlet under Karttjenester. Det er også blitt mulig å åpne Google Street View direkte fra kartet.',
    'Etter lanseringen av versjon 2.0 vil jeg derfor utarbeide en mer fullstendig brukerveiledning, med forklaringer og praktiske eksempler på hvordan de ulike funksjonene kan brukes.',
    'Innspill, forslag og feilmeldinger tas som alltid gjerne imot via Kontakt.',
  ]) {
    assert.ok(newsSource.includes(paragraph), paragraph);
  }
  assert.doesNotMatch(newsSource, /Validator V2|validator-v2\.png|<(?:Image|img)\b|<ReleaseMeta\b/);
  // D1/D2 and A (2026-12-03): one voice, no promise of priority, no in-place file editing, no format-wide verification claim.
  assert.doesNotMatch(newsSource, /\bvi\b|prioritere|direkte i GMI-filen|rettede versjonen|Endringene kontrolleres før nedlasting/);
  assert.doesNotMatch(newsSource, /NEWS_HIGHLIGHTS|NewsHighlightMockup|Illustrasjon|lg:grid-cols|mockup/);
  assert.doesNotMatch(modalSource, /function NewsHighlightMockup|NEWS_HIGHLIGHTS/);
  assert.doesNotMatch(newsSource, /releaseEntry\.news\.map|ReleaseDetails/);
  assert.match(modalSource, /if \(activeTab === 'news'\) return <NewsContent \/>;/);
  assert.match(modalSource, /if \(activeTab === 'future'\) return <FutureContent \/>;/);
  assert.doesNotMatch(modalSource, /onHistory/);
  assert.match(catalogSource, /Informasjon, nyheter og versjonshistorikk/);
  assert.match(catalogSource, /Ny statistikkvisning/);
  assert.match(catalogSource, /version: '1\.2\.0'/);
  assert.match(catalogSource, /version: '1\.1\.0'/);
  assert.match(catalogSource, /version: '1\.0\.2'/);
  assert.match(catalogSource, /version: '1\.0\.1'/);
  assert.match(catalogSource, /version: '1\.0\.0'/);
  assert.match(catalogSource, /announce: true/);
  assert.match(modalSource, /CURRENT_APP_VERSION/);
  assert.match(modalSource, /APP_RELEASES\.map/);
});

test('future roadmap stays separate from released versions and has no date', () => {
  const aboutStart = modalSource.indexOf('function AboutContent');
  const futureStart = modalSource.indexOf('function FutureContent');
  const futureEnd = modalSource.indexOf('function ReleaseDetails', futureStart);
  const aboutSource = modalSource.slice(aboutStart, futureStart);
  const futureSource = modalSource.slice(futureStart, futureEnd);
  assert.doesNotMatch(aboutSource, /Videre utvikling|1\.2\.0|Validator 2\.0/);
  assert.match(futureSource, /<AppInfoHero title="Fremtiden – videre utvikling" \/>/);
  assert.doesNotMatch(futureSource, /app-info-roadmap-heading|<h3[^>]*>Videre utvikling<\/h3>/);

  const roadmapSource = futureSource.slice(futureSource.indexOf('<section>'));
  const headings = [...roadmapSource.matchAll(/<h4[^>]*>([^<]+)<\/h4>/g)]
    .map(([, heading]) => heading);
  assert.deepEqual(headings, [
    'Brukerdokumentasjon',
    'Oppgradering av 3D-visningen',
    'Forbedret kartpresentasjon i 2D',
  ]);
  assert.match(roadmapSource, />Planlagt<\/span>[\s\S]*?>Brukerdokumentasjon<\/h4>/);
  assert.doesNotMatch(roadmapSource, /Prioritert|bruksstatistikk/i);
  assert.match(roadmapSource, /En mer fullstendig brukerveiledning, med forklaringer og praktiske eksempler/);
  assert.doesNotMatch(roadmapSource, /Full støtte for bilder|Redigering av feltverdier/);
  // M04 (2026-12-08): «Bedre tilbakemeldinger» removed; every roadmap card is Planlagt.
  assert.doesNotMatch(futureSource, /Bedre tilbakemeldinger|skjermbilder|>Mulig<\/span>/);
  assert.equal((roadmapSource.match(/>Planlagt<\/span>/g) || []).length, 3);
  assert.match(roadmapSource, /grundig gjennomgang og oppgradering av 3D-visningen/);
  assert.match(roadmapSource, /visning av strømningsretning på selvfallsledninger/);
  assert.match(roadmapSource, /Planene kan endres etter hvert som funksjonene utvikles og testes/);
  assert.doesNotMatch(roadmapSource, /\d+\.\d+\.\d+|Validator V2|Validator 2\.0|beta|Senere:|Videre forbedringer av tabellvisning/);
  assert.doesNotMatch(roadmapSource, /202\d|releasedOn|januar|august/);
  assert.match(catalogSource, /version: '1\.2\.0'/);
});

test('the other tabs use the shared hero titles without redundant lower page headings', () => {
  for (const title of [
    'Et verktøy for kontroll, retting og levering av VA-innmålinger',
    'Versjonshistorikk',
    'Fremtiden – videre utvikling',
    'Kontakt',
  ]) {
    assert.match(modalSource, new RegExp(`title="${title}"`));
  }

  const historyStart = modalSource.indexOf('function HistoryContent');
  const contactStart = modalSource.indexOf('function ContactContent');
  const contactEnd = modalSource.indexOf('function TabContent');
  assert.match(modalSource.slice(historyStart, contactStart), />Nyeste versjon først\.<\/p>/);
  assert.doesNotMatch(modalSource.slice(historyStart, contactStart), /<h3[^>]*>Versjonshistorikk<\/h3>/);
  assert.doesNotMatch(modalSource.slice(contactStart, contactEnd), /<p[^>]*>Kontakt<\/p>/);
});

test('contact form keeps the C1 payload boundary and accessible form contract', () => {
  const contactStart = modalSource.indexOf('function ContactContent');
  const contactEnd = modalSource.indexOf('function TabContent');
  const contactSource = modalSource.slice(contactStart, contactEnd);
  const sourceLinkStart = modalSource.indexOf('function SourceCodeLink');
  const sourceLinkEnd = modalSource.indexOf('function AppInfoHero');
  const sourceLinkSource = modalSource.slice(sourceLinkStart, sourceLinkEnd);

  assert.match(contactSource, /<ContactForm \/>/);
  assert.match(contactSource, /<AppInfoHero title="Kontakt" \/>/);
  assert.match(contactSource, /Har du funnet en feil, eller har du en kommentar, et forslag eller en idé til noe som kan gjøres bedre\? Jeg vil gjerne høre fra deg\./);
  assert.match(contactSource, /flex max-w-\[54rem\] items-start gap-2\.5 rounded-lg border border-gmi-cyan-soft bg-gmi-cyan-soft\/40 px-3 py-2\.5/);
  assert.doesNotMatch(contactSource, /<InfoIcon size=\{17\} weight="regular" aria-hidden="true"/);
  assert.match(contactSource, /<span className="mr-1\.5 inline-flex rounded-md bg-gmi-cyan-soft px-1\.5 py-0\.5 text-gmi-body font-semibold leading-5 text-gmi-interactive">Merk<\/span>/);
  assert.match(contactSource, /Skjermbilder kan foreløpig ikke legges ved i skjemaet\./);
  assert.doesNotMatch(contactSource, /kommer i en senere versjon/);
  assert.doesNotMatch(contactSource, /GitHub|github|SourceCodeLink|Kildekode/);
  assert.match(contactFormSource, /<form/);
  assert.match(contactFormSource, /<select/);
  for (const category of [
    "value: 'bug', label: 'Feil'",
    "value: 'suggestion', label: 'Forslag'",
    "value: 'comment', label: 'Kommentar'",
    "value: 'other', label: 'Annet'",
  ]) {
    assert.match(contactFormSource, new RegExp(category));
  }
  assert.match(contactFormSource, /name="category"/);
  assert.match(contactFormSource, /required/);
  assert.match(contactFormSource, /type="email"/);
  assert.match(contactFormSource, /autoComplete="email"/);
  assert.match(contactFormSource, /E-post[\s\S]*valgfritt/);
  assert.match(contactFormSource, /<textarea/);
  assert.match(contactFormSource, /name="message"/);
  assert.match(contactFormSource, /maxLength=\{4000\}/);
  assert.match(contactFormSource, /name="website"/);
  assert.match(contactFormSource, /tabIndex=\{-1\}/);
  assert.match(contactFormSource, /aria-hidden="true"/);
  assert.match(contactFormSource, /buildContactPayload = \(\{ category, message, name, email, website \}\) => \(\{/);
  assert.match(contactFormSource, /fetch\('\/api\/contact'/);
  assert.match(contactFormSource, /method: 'POST'/);
  assert.match(contactFormSource, /Content-Type.*application\/json/);
  assert.match(contactFormSource, /aria-busy=\{isSubmitting\}/);
  assert.match(contactFormSource, /disabled=\{isSubmitting\}/);
  assert.match(contactFormSource, /role="status"/);
  assert.match(contactFormSource, /aria-live="polite"/);
  assert.match(contactFormSource, /const successActionRef = useRef\(null\)/);
  assert.match(contactFormSource, /const previousStatusRef = useRef\(status\)/);
  assert.match(contactFormSource, /status === 'success'[\s\S]*successActionRef\.current\?\.focus\(\)/);
  assert.match(contactFormSource, /status === 'idle' && previousStatusRef\.current === 'success'[\s\S]*fieldRefs\.current\.category\?\.focus\(\)/);
  assert.match(contactFormSource, /ref=\{successActionRef\}/);
  assert.match(contactFormSource, /Bare det du skriver her/);
  assert.match(contactFormSource, /via Resend til mottakerens postkasse/);
  assert.match(contactFormSource, /Ingen fil- eller valideringsdata legges ved/);
  assert.match(contactFormSource, /Takk! Tilbakemeldingen er sendt/);
  assert.match(contactFormSource, /name="name"/);
  assert.match(contactFormSource, /autoComplete="name"/);
  assert.match(contactFormSource, /gmi-validering:contact-profile:v1/);
  assert.doesNotMatch(contactFormSource, /type="file"|attachment|screenshot/i);
  assert.doesNotMatch(contactFormSource, /zustand|useStore|coordinates|municipality|WMS|telemetry|parser|file upload/i);
  assert.doesNotMatch(contactFormSource, /dangerouslySetInnerHTML|from ['"]lucide-react['"]|<svg\b/);
  assert.doesNotMatch(contactFormSource, /NEXT_PUBLIC_RESEND|RESEND_API_KEY|CONTACT_TO_EMAIL|CONTACT_FROM_EMAIL|api\.resend\.com/i);
  assert.match(sourceLinkSource, /<GithubLogoIcon/);
  assert.match(sourceLinkSource, /<ArrowSquareOutIcon/);
  assert.doesNotMatch(sourceLinkSource, /<svg/);

  const featureSource = `${pageSource}\n${modalSource}\n${stateSource}\n${catalogSource}`;
  assert.doesNotMatch(featureSource, /fetch\s*\(|dangerouslySetInnerHTML|\/api\//i);
  assert.doesNotMatch(stateSource, /filename|fileName|coordinates|file-content|uploaded/i);
  assert.match(stateSource, /gmi-validator-storage/);
  assert.match(stateSource, /gmi-validering:app-info:v1/);
  assert.match(stateSource, /getItem\(key\)/);
  assert.match(stateSource, /setItem\(key, value\)/);
});
