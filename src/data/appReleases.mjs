const release = (entry) =>
  Object.freeze({
    ...entry,
    news: Object.freeze(entry.news || []),
    highlights: Object.freeze(
      (entry.highlights || []).map((highlight) => Object.freeze(highlight)),
    ),
    changes: Object.freeze(entry.changes),
  });

// Keep the draft out of APP_RELEASES until the publication date and announcement are set.
export const DRAFT_APP_RELEASE_2_0 = release({
  version: '2.0.0',
  releasedOn: null,
  type: 'major',
  title: 'FOTO, Rettinger og leveranser med GMI og GML',
  summary:
    'GMI Validator 2.0 utvider verktøyet fra kontroll til retting og levering. Nytt er FOTO for bilder knyttet til GMI og GML, Rettinger for feltverdier i GMI-data og en felles eksport av GMI, GML og bilder. Validator er knyttet tettere til begge, og eksisterende VA-data kan hentes fra Gemini WFS.',
  changes: [
    'Ny FOTO-modul for bilder i kartet, med plassering fra bildereferanser i GMI, bildeposisjoner i GML, posisjon lagret i bildet eller manuelt, og kontroll av retning og opptakstid.',
    'Leveransevalg for hvert bilde: som lenke i GMI, som bildeobjekt i GML eller ikke med i leveransen.',
    'Ny Rettinger-modul for feltverdier i GMI-data, enkeltvis eller for mange objekter samtidig, med forhåndsvisning, angre og gjør om, og historikk.',
    'Validator kan kontrollere den foreslåtte versjonen med rettinger og bildevalg, og åpne berørte objekter i Rettinger. Bildelenker på kumlokk (LOK/TOP) kan gjennomgås i FOTO og flyttes til et annet punktobjekt, leveres som GML eller holdes utenfor leveransen.',
    'Ny eksport med fire valg: Kun GMI, Kun GML med bilder, Delt levering og Samlet levering. GML kan lages i tre formater, og Kun GML med bilder kan avgrenses til et utvalg av bildene. Revidert GMI kontrolleres før nedlasting, og resten av innholdet fra den opprinnelige GMI-filen beholdes uendret. Leveranserapport kan lastes ned separat.',
    'Gemini WFS for å hente VA-data fra Gemini som referanselag, samlet med WMS under Karttjenester. Google Street View kan åpnes fra kartet.',
    'Større og mer lesbar tekst på store skjermer, tydelige Angre- og Gjør om-knapper, varsel før ulagret arbeid går tapt, bedre tastaturtilgang og en mer enhetlig utforming av hele appen.',
    'Feilrettinger i analyseverktøyene og datatabellen, særlig når flere lag er lastet inn samtidig.',
  ],
  announce: false,
});

export const APP_RELEASES = Object.freeze([
  release({
    version: '1.2.0',
    releasedOn: '2026-10-09',
    type: 'minor',
    title: 'Visuelt løft, Validator V2 og bedre SOSI-støtte',
    summary:
      'GMI Validator har fått et omfattende visuelt løft, en helt ny Validator V2 for kontroll av GMI-filer og betydelig bedre støtte for SOSI-data. I tillegg er det gjort en rekke mindre forbedringer og feilrettinger gjennom hele løsningen.',
    highlights: [],
    changes: [
      'Nytt og mer helhetlig grensesnitt i hele appen, med ny logo og oppdatert visuell profil.',
      'Helt ny Validator V2 for kontroll av GMI-filer, med FEIL og SJEKK og mer informasjon om berørte felt, krav og objekter.',
      'Utvidet SOSI-støtte, særlig for Gemini VA-data som referansegrunnlag, og ny lagmarkering i kartet.',
      'Mindre forbedringer og feilrettinger i kartkontroller, objektinformasjon, filtrering og datahåndtering.',
    ],
    news: [
      'Nytt og mer helhetlig grensesnitt i hele GMI Validator.',
      'Helt ny Validator V2 for kontroll av GMI-filer.',
      'Bedre støtte for SOSI-data som referansegrunnlag og ny lagmarkering.',
      'Mindre forbedringer og feilrettinger gjennom hele løsningen.',
    ],
    announce: true,
  }),
  release({
    version: '1.1.0',
    releasedOn: null,
    type: 'minor',
    title: 'Informasjon, nyheter og versjonshistorikk',
    summary:
      'GMI Validator har fått en ny informasjonsside med mer om hva verktøyet er, hvorfor det finnes og hvem det er laget for.',
    highlights: [],
    changes: [
      'Ny Om-side',
      'Nyheter og versjonshistorikk direkte i appen',
      'Oversikt over planlagt videre utvikling',
      'Bedre informasjon om personvern og databehandling',
      'Offentlig kildekode lettere tilgjengelig',
    ],
    news: [
      'GMI Validator har fått en ny informasjonsside med mer om hva verktøyet er, hvorfor det finnes og hvem det er laget for.',
      'Her finner du også nyheter, versjonshistorikk, planer for videre utvikling og informasjon om hvordan data behandles.',
    ],
    announce: true,
  }),
  release({
    version: '1.0.2',
    releasedOn: '2026-08-24',
    type: 'patch',
    title: 'Profilanalyse, stabilitetsretting',
    summary:
      'Rettet en feil som i enkelte tilfeller kunne føre til at Profilanalyse krasjet under bruk.',
    highlights: [],
    changes: [
      'Rettet en feil som i enkelte tilfeller kunne føre til at Profilanalyse krasjet under bruk.',
    ],
    announce: false,
  }),
  release({
    version: '1.0.1',
    releasedOn: '2026-08-19',
    type: 'patch',
    title: 'SOSI, stabilitetsretting',
    summary:
      'Rettet en feil som kunne føre til at SOSI-data ble vist feil etter innlasting.',
    highlights: [],
    changes: [
      'Rettet en feil som kunne føre til at SOSI-data ble vist feil etter innlasting.',
    ],
    announce: false,
  }),
  release({
    version: '1.0.0',
    releasedOn: null,
    title: 'Ny statistikkvisning',
    summary:
      'En tydeligere oversikt over registrerte opplastinger og aktivitet i statistikkvisningen.',
    highlights: [
      {
        title: 'Nøkkeltall på ett sted',
        description:
          'Se antall registrerte filopplastinger og antall kommuner med registrert aktivitet.',
      },
      {
        title: 'Utvikling over tid',
        description:
          'Følg registrerte opplastinger per dag, uke eller måned, som antall eller kumulativ utvikling.',
      },
      {
        title: 'Sammenlign utvalg',
        description:
          'Bytt mellom totaloversikt og visning per kommune, og velg hvilke kommuner som skal inngå.',
      },
      {
        title: 'Kart og fordeling',
        description:
          'Se kommuneaktivitet på kart og i en rangert fordeling basert på samme utvalg.',
      },
    ],
    changes: [
      'Ny statistikkvisning med nøkkeltall, tidsutvikling, kommuneutvalg, kart og fordeling.',
      'Om GMI Validator, formell versjonshistorikk og lanseringsmeldinger er samlet i appen.',
    ],
    announce: false,
  }),
]);

export const CURRENT_APP_RELEASE = APP_RELEASES[0];
export const CURRENT_APP_VERSION = CURRENT_APP_RELEASE.version;
export const LATEST_ANNOUNCED_RELEASE =
  APP_RELEASES.find((entry) => entry.announce) ?? null;
