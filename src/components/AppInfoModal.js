'use client';

import { startTransition, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowSquareOutIcon,
  CaretDownIcon,
  GithubLogoIcon,
  XIcon,
} from '@phosphor-icons/react';
import {
  APP_RELEASES,
  CURRENT_APP_VERSION,
} from '@/data/appReleases.mjs';
import { BUILD_INFO } from '@/lib/buildInfo.mjs';
import ContactForm from './ContactForm';
import BrandWordmark from './BrandWordmark';

const PUBLIC_REPO_URL = 'https://github.com/pb-bennett/gmi-validering';
const APP_INFO_TAB_CONTENT_CLASS = 'space-y-7 [&>*:not(:first-child)]:mx-2';
const CONTACT_TAB_CONTENT_CLASS = 'space-y-4 [&>*:not(:first-child)]:mx-2';

const TABS = [
  { id: 'about', label: 'Om' },
  { id: 'news', label: 'Nytt' },
  { id: 'history', label: 'Versjonshistorikk' },
  { id: 'future', label: 'Fremtiden' },
  { id: 'contact', label: 'Kontakt' },
];

const FOCUSABLE_SELECTOR = [
  'button:not([disabled])',
  '[href]',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

const formatReleaseDate = (releasedOn) => {
  if (!releasedOn) return null;

  return new Date(`${releasedOn}T12:00:00Z`).toLocaleDateString('nb-NO', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
};

const isTabId = (value) => TABS.some((tab) => tab.id === value);

function ReleaseMeta({ release: releaseEntry, current = false, announced = false }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-gmi-body font-medium text-gmi-text-subtle">
      <span className="rounded-md bg-gmi-navy px-2 py-1 font-semibold text-white">
        v{releaseEntry.version}
      </span>
      {releaseEntry.releasedOn && <span>{formatReleaseDate(releaseEntry.releasedOn)}</span>}
      {current && (
        <span className="rounded-full bg-gmi-cyan-soft px-2 py-1 text-gmi-caption font-semibold text-gmi-interactive">
          Gjeldende versjon
        </span>
      )}
      {announced && (
        <span className="rounded-full bg-blue-100 px-2 py-1 text-gmi-caption font-semibold text-blue-800">
          Ny
        </span>
      )}
    </div>
  );
}

function SourceCodeLink() {
  return (
    <a
      href={PUBLIC_REPO_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center gap-2.5 rounded-lg border border-gmi-text bg-gmi-text px-4 text-gmi-heading-sm font-semibold text-gmi-text-on-dark transition-colors hover:border-gmi-text-muted hover:bg-gmi-text-muted hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gmi-brand-cyan"
    >
      <GithubLogoIcon size={23} weight="regular" aria-hidden="true" />
      Se kildekoden på GitHub
      <ArrowSquareOutIcon size={15} weight="regular" aria-hidden="true" className="text-gmi-text-on-dark" />
    </a>
  );
}

// The running build, so two deployments can be told apart. Values are inlined at build time (buildInfo.mjs).
// The application version (the pill before it) is the latest release in appReleases.mjs; the commit identifies the
// build. A Preview or local build can contain changes made after that release, and says so.
function BuildIdentity({ build = BUILD_INFO, version = CURRENT_APP_VERSION }) {
  return (
    <dl className="flex flex-wrap items-center gap-x-3 gap-y-1 text-gmi-caption leading-4 text-gmi-text-subtle" data-app-build={build.environment}>
      {build.shortSha && (
        <div className="flex gap-1">
          <dt>Commit:</dt>
          <dd><code className="font-mono text-gmi-text-muted" title={build.commitSha}>{build.shortSha}</code></dd>
        </div>
      )}
      <div className="flex gap-1">
        <dt>Miljø:</dt>
        <dd>{build.environmentLabel}</dd>
      </div>
      {build.environment !== 'production' && (
        <div className="flex gap-1" data-app-build-unreleased>
          <dt className="sr-only">Status:</dt>
          <dd>Kan inneholde endringer som ikke er utgitt etter v{version}</dd>
        </div>
      )}
    </dl>
  );
}

function AppInfoHero({ title, eyebrow = 'GMI Validator', version = CURRENT_APP_VERSION }) {
  return (
      <section className="relative overflow-hidden rounded-t-2xl rounded-b-none bg-gmi-ink px-5 py-6 text-white shadow-sm sm:px-7 sm:py-5 app-info-hero">
      <div className="absolute right-0 top-0 h-32 w-32 translate-x-12 -translate-y-12 rounded-full border-[18px] border-gmi-brand-cyan/20" aria-hidden="true" />
      <div className="relative">
        <div className="flex flex-wrap items-center gap-2 text-gmi-body font-semibold uppercase tracking-[0.16em] text-gmi-brand-cyan">
          <span>{eyebrow}</span>
          <span className="h-1 w-1 rounded-full bg-gmi-brand-cyan" aria-hidden="true" />
          <span>v{version}</span>
        </div>
        <h3 className="app-info-hero-title">{title}</h3>
      </div>
    </section>
  );
}

function AboutContent() {
  return (
    <div className={APP_INFO_TAB_CONTENT_CLASS}>
      <AppInfoHero title="Et verktøy for kontroll, retting og levering av VA-innmålinger" />

      <section aria-labelledby="app-info-what-heading">
        <h3 id="app-info-what-heading" className="text-gmi-title font-bold tracking-[-0.01em] text-gmi-navy">Hva er dette?</h3>
        <div className="mt-4 max-w-[54rem] space-y-4 text-gmi-heading leading-[1.6] text-gmi-text">
          <p>
            Dette er et verktøy for å utforske og kontrollere VA-innmålingsfiler, rette feltverdier i GMI-data og klargjøre reviderte leveranser. Slike filer leveres typisk av entreprenører til kommuner i sluttfasen av infrastrukturprosjekter.
          </p>
          <p>
            Hovedfokuset er GMI. Validator kontrollerer utvalgte GMI-krav med kildegrunnlag, men dekker ikke alle mulige krav. Retting av feltverdier og eksport av revidert innmålingsdata gjelder GMI. Bildedokumentasjon kan også leveres som GML. SOSI og KOF har mer begrenset støtte og kan brukes som referansegrunnlag i kartet.
          </p>
          <div>
            <p>Blant annet kan man:</p>
            <ul className="mt-2 list-disc space-y-2 pl-5 leading-[1.6]">
              <li>Laste inn flere GMI-, SOSI- og KOF-filer i samme kart</li>
              <li>Visualisere innmålingsdata i både 2D og 3D</li>
              <li>Filtrere, fremheve og gå gjennom objektene i en tilpassbar datatabell</li>
              <li>Kontrollere og visualisere fall og estimert overdekning for ledninger i profil</li>
              <li>Kontrollere GMI-filer i Validator, med FEIL og SJEKK og veiledning om krav og verdier</li>
              <li>Rette feltverdier i GMI-data i Rettinger</li>
              <li>Plassere, kontrollere og klargjøre bilder i FOTO</li>
              <li>Laste ned revidert GMI, GML med bilder eller en samlet leveranse</li>
              <li>Hente VA-data fra Gemini WFS og vise kartlag fra Gemini WMS som referanse</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="relative border-t border-gmi-border pt-7 before:absolute before:left-0 before:-top-px before:h-px before:w-12 before:bg-gmi-brand-cyan before:content-['']" aria-labelledby="app-info-why-heading">
        <h3 id="app-info-why-heading" className="text-gmi-title font-bold tracking-[-0.01em] text-gmi-navy">Hvorfor finnes det?</h3>
        <div className="mt-4 max-w-[54rem] space-y-4 text-gmi-heading leading-[1.6] text-gmi-text">
          <p>
            Det finnes allerede gode og omfattende verktøy i bransjen, men de er ikke nødvendigvis laget for den konkrete oppgaven med å gå gjennom og kontrollere en innmålingsleveranse. Noen krever mye erfaring og opplæring, andre er kostbare og utviklet for langt flere oppgaver enn dette.
          </p>
          <p>
            Selve kontrollarbeidet innebærer ofte mange manuelle steg. Filer må åpnes og visninger tilpasses, man må klikke seg frem og tilbake mellom objekter og egenskaper, og krav og tillatte verdier må gjerne slås opp i innmålingsinstruksen underveis. Mye av dette gjentas for hver nye leveranse.
          </p>
          <p>
            I utgangspunktet var planen bare å lage et enkelt verktøy for meg selv, tilpasset måten jeg faktisk jobbet med disse leveransene på. Etter hvert ble det tydelig at mange andre kunne ha nytte av det samme, særlig hvis verktøyet kunne gjøres enkelt å bruke og tilgjengelig uten en høy terskel for å komme i gang.
          </p>
          <p>
            Målet ble derfor å lage et enklere og mer målrettet verktøy som kan redusere det repetitive kontrollarbeidet, samle relevant informasjon på ett sted og gjøre det lettere å finne det som faktisk bør undersøkes nærmere.
          </p>
        </div>
      </section>

      <section className="relative border-t border-gmi-border pt-7 before:absolute before:left-0 before:-top-px before:h-px before:w-12 before:bg-gmi-brand-cyan before:content-['']" aria-labelledby="app-info-not-heading">
        <h3 id="app-info-not-heading" className="text-gmi-title font-bold tracking-[-0.01em] text-gmi-navy">Hva er dette ikke?</h3>
        <div className="mt-4 max-w-[54rem] space-y-4 text-gmi-heading leading-[1.6] text-gmi-text">
          <p>
            GMI Validator er ikke ment å være en fasit på om en leveranse skal godkjennes eller avvises. Automatiske kontroller kan finne mangler, uventede verdier og andre forhold som bør undersøkes nærmere, men resultatene må fortsatt vurderes sammen med fagkunnskap, prosjektkrav og øvrig dokumentasjon.
          </p>
          <p>
            Eksporterte filer lages i formatene appen støtter, men det er mottakersystemet som avgjør om leveransen kan importeres. GMI Validator er ikke sertifisert for import i bestemte mottakersystemer. Leveransen bør derfor kontrolleres hos mottaker.
          </p>
          <p>
            Verktøyet er heller ikke ment som en erstatning for Gemini VA, Gemini Terrain eller andre komplette fag- og GIS-systemer. Det er laget for en langt smalere oppgave: å gjøre det enklere å undersøke og kontrollere innmålingsleveranser.
          </p>
          <p>
            GMI Validator er et selvstendig og ikke-kommersielt prosjekt. Det er ikke utviklet av, for eller i samarbeid med Invera, som eier Gemini-produktene. Det er heller ingen planer om reklame, abonnementer eller betalte funksjoner.
          </p>
        </div>
      </section>

      <section className="relative border-t border-gmi-border pt-7 before:absolute before:left-0 before:-top-px before:h-px before:w-12 before:bg-gmi-brand-cyan before:content-['']" aria-labelledby="app-info-who-am-heading">
        <h3 id="app-info-who-am-heading" className="text-gmi-title font-bold tracking-[-0.01em] text-gmi-navy">Hvem er jeg?</h3>
        <div className="mt-4 max-w-[54rem] space-y-4 text-gmi-heading leading-[1.6] text-gmi-text">
          <p>
            Jeg har jobbet med kommunalteknikk i over seks år, og har blant annet arbeidet med behandling og kontroll av VA-innmålinger i Gemini VA og Portal+. Den siste tiden har jeg også fått arbeide med Gemini Terrain, der jeg virkelig fikk erfare hvor nyttig en god 3D-visning kan være når man skal forstå og kontrollere innmålingsdata.
          </p>
          <p>
            På fritiden driver jeg også med utvikling, hovedsakelig webutvikling. Etter hvert som AI-verktøy for programmering har blitt stadig bedre, har det blitt mulig for meg å utvikle nyttige verktøy på en måte som tidligere ville vært altfor tidkrevende å kombinere med jobb og resten av livet.
          </p>
        </div>
      </section>

      <section className="relative min-h-32 border-t border-gmi-border pt-7 before:absolute before:left-0 before:-top-px before:h-px before:w-12 before:bg-gmi-brand-cyan before:content-['']" aria-labelledby="app-info-who-heading">
        <h3 id="app-info-who-heading" className="text-gmi-title font-bold tracking-[-0.01em] text-gmi-navy">Hvem er du?</h3>
        <div className="mt-4 max-w-[54rem] space-y-4 text-gmi-heading leading-[1.6] text-gmi-text">
          <p>
            GMI Validator er først og fremst laget for deg som arbeider med innmålingsleveranser innen VA. Det kan være større leveranser fra entreprenører i forbindelse med kommunale infrastrukturprosjekter, der du allerede har god erfaring med Gemini VA eller andre GIS-verktøy og ønsker en raskere måte å få oversikt over og kontrollere dataene på.
          </p>
          <p>
            Verktøyet er også ment for saksbehandlere som mottar innmålinger av for eksempel private VA-tilknytninger, og som har behov for en enkel måte å åpne og visualisere dataene selv uten å måtte sette opp et større fag- eller GIS-system.
          </p>
          <p>
            Entreprenører kan på sin side bruke GMI Validator til raske kontroller før en leveranse sendes inn, til å klargjøre bilder til leveransen, eller som en enkel måte å vise og dele innholdet i en innmålingsfil med andre i bransjen.
          </p>
        </div>
      </section>

      <section className="relative border-t border-gmi-border pt-7 before:absolute before:left-0 before:-top-px before:h-px before:w-12 before:bg-gmi-brand-cyan before:content-['']" aria-labelledby="app-info-transparency-heading">
        <h3 id="app-info-transparency-heading" className="text-gmi-title font-bold tracking-[-0.01em] text-gmi-navy">Nysgjerrig eller bekymret?</h3>
        <div className="mt-4 max-w-[54rem] space-y-4 text-gmi-heading leading-[1.6] text-gmi-text">
          <p>
            Det er sunt å ta sikkerhet og personvern på alvor, særlig i dagens digitale hverdag. Det er derfor helt naturlig å være nysgjerrig på, eller litt skeptisk til, hva som skjer når man åpner en innmålingsfil i et nettbasert verktøy.
          </p>
          <p>
            GMI-, SOSI- og KOF-filer leses og behandles i nettleseren. FOTO leser også bildefiler, EXIF-opplysninger og GML for bildedokumentasjon lokalt. Leveransefiler lages i nettleseren og lastes ned derfra. Appen laster ikke opp disse filene. Når originalbilder legges ved i en leveranse, følger metadata som finnes i bildefilene med, for eksempel posisjon og opptakstid.
          </p>
          <p>
            Innmålinger, rettinger og bildearbeid lagres ikke mellom økter. Last derfor ned det du vil beholde før du laster inn siden på nytt eller lukker fanen.
          </p>
          <p>
            Karttjenestene mottar opplysninger om området du ser på. For terrengprofiler og beregning av overdekning sender appen koordinatpunkter til Kartverket via Geonorge for å hente høydedata. Når du åpner Google Street View, får Google bredde- og lengdegraden til punktet du valgte eller kartets midtpunkt i adressen til den nye fanen.
          </p>
          <p>
            Når appen henter data fra Gemini WFS, går tjenesteadressen, brukernavnet, passordet og det forespurte området via GMI Validators server til Gemini. Området kan være beregnet fra innmålingen eller hentet fra kartutsnittet. Nye innmålingslag kan utløse oppslag mens du er tilkoblet. Appen husker tilkoblingsnavn og adresse i nettleseren. Påloggingsopplysningene holdes i minnet i økten og fjernes når du kobler fra.
          </p>
          <p>
            Gemini WMS henter lagliste og kartbilder via GMI Validators server. Serveren videresender påloggingsopplysningene og, for kartbilder, kartområdet til Gemini. Appen husker WMS-adressen. Bruk påloggingsfeltene for brukernavn og passord, slik at de holdes i minnet i fanen og utenfor adressen.
          </p>
          <p>
            Ved en vellykket innlasting utenfor Testmodus kan et avledet punkt sendes til serveren for kommuneoppslag hos Geonorge. Statistikken lagres som aggregerte tellinger per dato, time og kommune. Når oppslaget ikke gir en kommune, telles innlastingen under ukjent område. Filnavn, rå filinnhold, objektdata og koordinater inngår ikke i statistikkaggregatene.
          </p>
          <p>
            GMI Validator bruker også Vercel Web Analytics for overordnet besøks- og bruksstatistikk. Appen sender ikke egne rå fildata eller filattributter til denne tjenesten.
          </p>
          <p>
            Når du velger å sende tilbakemelding gjennom Kontakt, sendes skjemainnholdet via Resend til konfigurert mottaker når e-postlevering er satt opp. Navn og e-post tas bare med hvis du oppgir dem, og appversjonen legges til av serveren. Navn og e-post kan huskes i nettleseren til neste henvendelse. Ingen innmålingsfil, koordinater, valideringsresultater eller annen fil- og applikasjonstilstand legges ved. Lagring hos e-postleverandør og mottaker avhenger av deres innstillinger.
          </p>
          <p>
            Kildekoden til GMI Validator er offentlig tilgjengelig. Hvis du ønsker det, kan du selv se hvordan filer behandles, og lese en mer detaljert beskrivelse av dataflyten i{' '}
            <a href={`${PUBLIC_REPO_URL}/blob/main/docs/privacy.md`} target="_blank" rel="noopener noreferrer"
              className="gmi-focus-ring text-gmi-interactive underline">personverndokumentasjonen</a>.
          </p>
          <p>
            Jeg ønsker at GMI Validator skal være så åpent og transparent som mulig. Finner du noe du reagerer på, har spørsmål om hvordan noe fungerer, eller mener noe burde gjøres annerledes, vil jeg gjerne høre om det.
          </p>
        </div>
        <div className="mt-4">
          <SourceCodeLink />
        </div>
      </section>
    </div>
  );
}

function FutureContent() {
  return (
    <div className={APP_INFO_TAB_CONTENT_CLASS}>
      <AppInfoHero title="Fremtiden – videre utvikling" />
      <section>
        <div className="space-y-4">
          <div className="rounded-xl border border-gmi-border bg-gmi-surface-soft px-4 py-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-gmi-body font-semibold uppercase tracking-[0.12em] text-gmi-interactive">Planlagt</span>
            </div>
            <h4 className="mt-3 text-gmi-heading font-bold text-gmi-navy">Brukerdokumentasjon</h4>
            <p className="mt-1.5 text-gmi-heading leading-[1.6] text-gmi-text-muted">
              En mer fullstendig brukerveiledning, med forklaringer og praktiske eksempler på hvordan de ulike funksjonene brukes.
            </p>
          </div>
          <div className="rounded-xl border border-gmi-border bg-gmi-surface-soft px-4 py-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-gmi-body font-semibold uppercase tracking-[0.12em] text-gmi-interactive">Mulig</span>
            </div>
            <h4 className="mt-3 text-gmi-heading font-bold text-gmi-navy">Bedre tilbakemeldinger</h4>
            <p className="mt-1.5 text-gmi-heading leading-[1.6] text-gmi-text-muted">
              Mulig støtte for å legge ved skjermbilder i Kontakt-skjemaet, slik at feil og visuelle problemer blir enklere å beskrive.
            </p>
          </div>
        </div>
        <p className="mt-2 text-gmi-heading-sm leading-6 text-gmi-text-subtle">Planene kan endres etter hvert som funksjonene utvikles og testes.</p>
      </section>
    </div>
  );
}

function ReleaseDetails({ release: releaseEntry }) {
  return (
    <div className="mt-6 border-t border-gmi-border pt-5">
      <h3 className="text-gmi-heading-sm font-bold uppercase tracking-[0.12em] text-gmi-text-subtle">Endringer</h3>
      <ul className="mt-3 space-y-3 text-gmi-heading leading-[1.6] text-gmi-text-muted">
        {releaseEntry.changes.map((change) => (
          <li key={change} className="flex gap-3">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gmi-brand-cyan" aria-hidden="true" />
            <span>{change}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function NewsContent() {
  return (
    <div data-app-info-news>
      <section aria-labelledby="app-info-news-heading" className="relative overflow-hidden rounded-t-2xl bg-gmi-ink px-5 py-4 text-gmi-text-on-dark shadow-sm sm:px-7">
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-20 hidden size-60 rounded-full border-[18px] border-gmi-brand-cyan/15 sm:block" />
        <div className="relative">
          <p className="text-gmi-body font-semibold uppercase tracking-[0.16em]">Ny storversjon · GMI Validator</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 sm:gap-x-7">
            <h3 id="app-info-news-heading" className="shrink-0 text-[3.5rem] font-bold leading-none tracking-tight text-gmi-cyan-soft sm:text-[4.5rem]">
              <span className="sr-only">GMI Validator </span>2.0
            </h3>
            <div>
              <p className="text-gmi-title font-bold text-gmi-surface">Mye nytt!</p>
              <p className="mt-0.5 text-gmi-heading-sm leading-relaxed">FOTO, Rettinger og nye muligheter for levering med GMI og GML.</p>
            </div>
          </div>
        </div>
      </section>
      <article className="mx-2 mt-2 rounded-xl border border-gmi-border bg-gmi-surface px-4 py-4 shadow-sm sm:px-6">
        <div className="max-w-[54rem] space-y-4">
          <p className="text-gmi-heading leading-[1.7] text-gmi-text-muted">
            Versjon 2.0 er den største oppdateringen av GMI Validator så langt. I tillegg til å vise og kontrollere innmålingsdata kan du nå rette feltverdier, håndtere bilder og klargjøre leveranser i samme verktøy. Originalfilene endres ikke.
          </p>

          <section aria-labelledby="app-info-news-foto" className="border-t border-gmi-border pt-3">
            <h4 id="app-info-news-foto" className="text-gmi-heading font-bold text-gmi-navy">FOTO – bilder med GMI og GML</h4>
            <p className="mt-2 text-gmi-heading leading-[1.7] text-gmi-text-muted">
              Den nye FOTO-modulen lar deg importere, plassere og kontrollere bilder i kartet. Bildene kan plasseres ved hjelp av GMI, GML, GPS-informasjon fra bildene eller manuelt.
            </p>
            <p className="mt-3 text-gmi-heading leading-[1.7] text-gmi-text-muted">
              I GMI er et bilde en lenke på et objekt og følger objektets plassering. I GML er hvert bilde et eget objekt med egen posisjon, og det kan også ha retning og opptakstid. For hvert bilde velger du om det skal leveres i GMI, i GML eller ikke være med.
            </p>
          </section>

          <section aria-labelledby="app-info-news-rettinger" className="border-t border-gmi-border pt-3">
            <h4 id="app-info-news-rettinger" className="text-gmi-heading font-bold text-gmi-navy">Rettinger – rett feltverdier</h4>
            <p className="mt-2 text-gmi-heading leading-[1.7] text-gmi-text-muted">
              Rett feltverdier i GMI-data, for ett objekt om gangen eller for mange samtidig. Forhåndsvis endringene før du legger dem til, og bruk Angre og Gjør om underveis.
            </p>
          </section>

          <section aria-labelledby="app-info-news-validator" className="border-t border-gmi-border pt-3">
            <h4 id="app-info-news-validator" className="text-gmi-heading font-bold text-gmi-navy">Validator, Rettinger og FOTO henger sammen</h4>
            <p className="mt-2 text-gmi-heading leading-[1.7] text-gmi-text-muted">
              Gå fra et funn i Validator til de aktuelle objektene i Rettinger, og kontroller deretter den foreslåtte versjonen med rettinger og bildevalg. Bildelenker på kumlokk (LOK/TOP) kan gjennomgås i FOTO: Flytt lenken til et annet punktobjekt, lever bildet som GML eller hold det utenfor leveransen.
            </p>
          </section>

          <section aria-labelledby="app-info-news-leveranse" className="border-t border-gmi-border pt-3">
            <h4 id="app-info-news-leveranse" className="text-gmi-heading font-bold text-gmi-navy">Leveranse med GMI, GML og bilder</h4>
            <p className="mt-2 text-gmi-heading leading-[1.7] text-gmi-text-muted">
              Eksporter revidert GMI, GML med bilder eller begge deler samlet. Før nedlasting kontrolleres det at revidert GMI bare inneholder de tilsiktede endringene, og at resten av innholdet fra den opprinnelige GMI-filen er uendret.
            </p>
          </section>

          <section aria-labelledby="app-info-news-gemini" className="border-t border-gmi-border pt-3">
            <h4 id="app-info-news-gemini" className="text-gmi-heading font-bold text-gmi-navy">Eksisterende VA-data fra Gemini</h4>
            <p className="mt-2 text-gmi-heading leading-[1.7] text-gmi-text-muted">
              Under Karttjenester kan du hente eksisterende VA-data fra Gemini WFS som referanse i kartet, i tillegg til kartlag fra Gemini WMS. Fra kartet kan du også åpne Google Street View.
            </p>
          </section>

          <section aria-labelledby="app-info-news-dokumentasjon" className="border-t border-gmi-border pt-3">
            <h4 id="app-info-news-dokumentasjon" className="text-gmi-heading font-bold text-gmi-navy">Mer dokumentasjon kommer</h4>
            <p className="mt-2 text-gmi-heading leading-[1.7] text-gmi-text-muted">
              GMI Validator har fått mange nye funksjoner og er blitt et mer omfattende verktøy. Det gjør god veiledning enda viktigere.
            </p>
            <p className="mt-3 text-gmi-heading leading-[1.7] text-gmi-text-muted">
              Etter lanseringen av versjon 2.0 vil jeg derfor lage en mer fullstendig brukerdokumentasjon, med forklaringer og praktiske eksempler på hvordan funksjonene brukes.
            </p>
            <p className="mt-3 text-gmi-heading leading-[1.7] text-gmi-text-muted">
              Innspill og feilmeldinger tas fortsatt gjerne imot via Kontakt.
            </p>
          </section>
        </div>
      </article>
    </div>
  );
}

function HistoryContent({ expandedVersion, onToggle }) {
  return (
    <div className={APP_INFO_TAB_CONTENT_CLASS}>
      <AppInfoHero title="Versjonshistorikk" />
      <div>
        <p className="text-gmi-heading leading-[1.6] text-gmi-text-muted">Nyeste versjon først.</p>
      </div>
      <ol className="relative space-y-3 border-l border-gmi-border pl-4 sm:pl-5">
        {APP_RELEASES.map((releaseEntry) => {
          const expanded = expandedVersion === releaseEntry.version;
          const changesId = `release-${releaseEntry.version.replaceAll('.', '-')}-changes`;

          return (
            <li key={releaseEntry.version} className="relative">
              <span className="absolute -left-[1.3rem] top-5 h-2.5 w-2.5 rounded-full border-2 border-white bg-gmi-brand-cyan ring-1 ring-gmi-cyan-soft sm:-left-[1.4rem]" aria-hidden="true" />
              <article className="rounded-xl border border-gmi-border bg-gmi-surface shadow-sm">
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={changesId}
                  onClick={() => onToggle(releaseEntry.version)}
                  className="flex min-h-20 w-full items-start justify-between gap-4 rounded-xl px-4 py-4 text-left transition-colors hover:bg-gmi-surface-soft focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-gmi-interactive"
                >
                  <span className="min-w-0">
                    <ReleaseMeta release={releaseEntry} current={releaseEntry.version === CURRENT_APP_VERSION} />
                    <span className="mt-3 block font-bold text-gmi-navy">{releaseEntry.title}</span>
                    <span className="mt-1 block text-gmi-heading leading-[1.6] text-gmi-text-muted">{releaseEntry.summary}</span>
                  </span>
                  <CaretDownIcon
                    size={20}
                    weight="regular"
                    aria-hidden="true"
                    className={`mt-0.5 shrink-0 text-gmi-text-subtle transition-transform ${expanded ? 'rotate-180' : ''}`}
                  />
                </button>
                <div id={changesId} hidden={!expanded} className="px-4 pb-4">
                  {expanded && <ReleaseDetails release={releaseEntry} />}
                </div>
              </article>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function ContactContent() {
  return (
    <div className={CONTACT_TAB_CONTENT_CLASS}>
      <AppInfoHero title="Kontakt" />
      <section aria-labelledby="app-info-contact-heading">
        <h3 id="app-info-contact-heading" className="sr-only">Tilbakemeldinger</h3>
        <p className="max-w-[54rem] text-gmi-heading leading-[1.6] text-gmi-text">
          Har du funnet en feil, har en kommentar, et forslag eller en idé til noe som kan gjøres bedre? Jeg vil gjerne høre fra deg.
        </p>
        <div className="flex max-w-[54rem] items-start gap-2.5 rounded-lg border border-gmi-cyan-soft bg-gmi-cyan-soft/40 px-3 py-2.5 text-gmi-heading-sm leading-6 text-gmi-text">
          <p>
            <span className="mr-1.5 inline-flex rounded-md bg-gmi-cyan-soft px-1.5 py-0.5 text-gmi-body font-semibold leading-5 text-gmi-interactive">Merk</span>
            Skjermbilder kan foreløpig ikke legges ved i skjemaet.
          </p>
        </div>
        <ContactForm />
      </section>
    </div>
  );
}

function TabContent({ activeTab }) {
  if (activeTab === 'news') return <NewsContent />;
  if (activeTab === 'history') return null;
  if (activeTab === 'future') return <FutureContent />;
  if (activeTab === 'contact') return <ContactContent />;
  return <AboutContent />;
}

export default function AppInfoModal({
  isOpen,
  initialTab = 'about',
  onClose,
  openerRef,
}) {
  const [activeTab, setActiveTab] = useState(isTabId(initialTab) ? initialTab : 'about');
  const [expandedVersion, setExpandedVersion] = useState(CURRENT_APP_VERSION);
  const dialogRef = useRef(null);
  const scrollRef = useRef(null);
  const scrollPositions = useRef({});
  const tabRefs = useRef([]);
  const wasOpenRef = useRef(false);
  const restoreFocusRef = useRef(null);

  useEffect(() => {
    if (!isOpen) {
      if (wasOpenRef.current) {
        const opener = openerRef?.current;
        const previous = restoreFocusRef.current;
        const target =
          previous && previous !== document.body && document.contains(previous)
            ? previous
            : opener && document.contains(opener)
              ? opener
              : null;
        target?.focus?.();
        wasOpenRef.current = false;
      }
      return;
    }

    if (!wasOpenRef.current) {
      restoreFocusRef.current = document.activeElement;
      wasOpenRef.current = true;
    }
    startTransition(() => {
      setActiveTab(isTabId(initialTab) ? initialTab : 'about');
    });
  }, [initialTab, isOpen, openerRef]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  useLayoutEffect(() => {
    if (!isOpen) {
      scrollPositions.current = {};
    } else if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollPositions.current[activeTab] ?? 0;
    }
  }, [activeTab, isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const frame = window.requestAnimationFrame(() => {
      const index = TABS.findIndex((tab) => tab.id === activeTab);
      tabRefs.current[index]?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeTab, isOpen]);

  const selectTab = (tab) => {
    if (tab === activeTab) return;
    scrollPositions.current[activeTab] = scrollRef.current.scrollTop;
    setActiveTab(tab);
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === null) return;

    event.preventDefault();
    selectTab(TABS[nextIndex].id);
  };

  const handleDialogKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key !== 'Tab') return;

    const dialog = dialogRef.current;
    if (!dialog) return;
    const focusable = [...dialog.querySelectorAll(FOCUSABLE_SELECTOR)];
    if (focusable.length === 0) {
      event.preventDefault();
      dialog.focus();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[10050] flex items-center justify-center bg-gmi-ink/60 p-2 backdrop-blur-sm sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) event.stopPropagation();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="app-info-title"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        onKeyDown={handleDialogKeyDown}
        className="app-info-dialog relative flex w-full flex-col overflow-hidden rounded-2xl bg-gmi-surface shadow-2xl"
      >
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-gmi-border bg-gmi-surface px-5 pb-4 pt-14 sm:px-7 sm:pt-4 app-info-header">
          <div className="app-info-inner flex min-w-0 flex-col gap-3 sm:pr-14 lg:flex-row lg:items-center lg:gap-8">
            <h2 id="app-info-title" className="sr-only">GMI Validator</h2>
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <BrandWordmark appInfo />
              <span className="rounded-full bg-gmi-cyan-soft px-2 py-1 text-gmi-caption font-bold text-gmi-interactive">v{CURRENT_APP_VERSION}</span>
              <BuildIdentity />
            </div>
            <p className="min-w-0 text-gmi-heading-sm leading-5 text-gmi-text-muted">Informasjon, nyheter og versjonshistorikk</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Lukk Om appen"
            className="absolute right-5 top-5 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-gmi-text-subtle transition-colors hover:bg-gmi-surface-soft hover:text-gmi-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gmi-interactive sm:right-7"
          >
            <XIcon size={20} weight="regular" aria-hidden="true" />
          </button>
        </header>

        <div
          role="tablist"
          aria-label="Informasjonsseksjoner"
          className="flex shrink-0 gap-1 overflow-x-auto border-b border-gmi-border bg-gmi-surface-soft/80 px-5 py-2 sm:px-7 app-info-tab-bar"
        >
          <div className="app-info-inner flex gap-1 overflow-x-auto">
            {TABS.map((tab, index) => (
              <button
                key={tab.id}
                ref={(node) => {
                  tabRefs.current[index] = node;
                }}
                type="button"
                role="tab"
                id={`app-info-tab-${tab.id}`}
                aria-selected={activeTab === tab.id}
                aria-controls={`app-info-panel-${tab.id}`}
                tabIndex={activeTab === tab.id ? 0 : -1}
                onClick={() => selectTab(tab.id)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
                className={`min-h-11 shrink-0 rounded-lg px-3 text-gmi-heading-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gmi-interactive sm:px-4 ${
                  activeTab === tab.id
                    ? 'gmi-selected-control shadow-sm'
                    : 'text-gmi-text-muted hover:bg-gmi-surface hover:text-gmi-navy'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <main ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain app-info-scroll px-5 py-6 sm:px-7 sm:py-7">
          <div
            id={`app-info-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`app-info-tab-${activeTab}`}
            tabIndex={0}
            className="app-info-inner focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gmi-interactive"
          >
            {activeTab === 'history' ? (
              <HistoryContent
                expandedVersion={expandedVersion}
                onToggle={(version) =>
                  setExpandedVersion((current) => (current === version ? null : version))
                }
              />
            ) : (
              <TabContent activeTab={activeTab} />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
