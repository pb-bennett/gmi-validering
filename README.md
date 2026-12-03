# GMI Validator

GMI Validator er et nettbasert verktøy for å utforske, kontrollere og rette innmålingsdata for vann og avløp (VA), og for å klargjøre reviderte leveranser med GMI, GML og bilder.

**Åpne verktøyet: [gmi-validator.no](https://gmi-validator.no)**

## Hva er GMI Validator?

Verktøyet er laget for kommuner, entreprenører og konsulenter som arbeider med innmålingsleveranser. Det gir rask oversikt over innholdet i en leveranse før dataene skal videre til et VA- eller GIS-system. Saksbehandlere kan åpne og vise innmålinger uten et større fagsystem, og entreprenører kan kontrollere leveransen og klargjøre bilder før den sendes inn.

Filene behandles i nettleseren. Den publiserte løsningen krever ingen installasjon.

## Hva kan verktøyet gjøre?

- **Kart og analyse:** laste inn flere GMI-, SOSI- og KOF-filer i samme kart, vise dem i 2D og 3D, finne manglende eller uventede høydeverdier (Høydekontroll) og analysere fall og estimert overdekning for ledninger (Profilanalyse).
- **Datatabell:** filtrere, fremheve og gå gjennom objekter og egenskaper i en tilpassbar tabell.
- **Validator:** kontrollere utvalgte GMI-krav med FEIL og SJEKK, felt- og regeldetaljer og veiledning om krav og verdier. Validator kan også kontrollere den foreslåtte versjonen med rettinger og bildevalg.
- **Rettinger:** rette feltverdier i GMI-data, for ett objekt om gangen eller for mange samtidig, med forhåndsvisning, Angre og Gjør om.
- **FOTO:** importere, plassere og kontrollere bilder i kartet. Bilder kan plasseres fra GMI-bildelenker, GML, posisjon i bildene (EXIF) eller manuelt. For hvert bilde velger du om det skal leveres i GMI, i GML eller ikke være med. Bildelenker på kumlokk (LOK/TOP) kan gjennomgås og flyttes, leveres som GML eller holdes utenfor leveransen.
- **Leveranse:** eksportere Kun GMI, Kun GML med bilder, Delt levering eller Samlet levering, med leveranserapport.
- **Karttjenester:** koble til Gemini WFS og hente eksisterende VA-data som referanse i kartet, vise kartlag fra Gemini WMS og åpne Google Street View fra kartet.
- **Deling og statistikk:** dele adressen til appen som lenke eller QR-kode (Del app), og se aggregert bruksstatistikk.

## Formater og begrensninger

| Format | Støtte |
|---|---|
| **GMI** (`.gmi`) | Hovedformatet. Innlasting, visning, Validator, Rettinger og eksport av revidert GMI. |
| **SOSI** (`.sos`, `.sosi`) | Innlasting, visning og mer begrensede kontroller. Kan brukes som referansegrunnlag. Inngår ikke i Validator, Rettinger eller eksport. |
| **KOF** (`.kof`) | Innlasting, visning og mer begrensede kontroller. Inngår ikke i Validator, Rettinger eller eksport. |
| **Bilder** | Leses lokalt i FOTO, med EXIF-posisjon, retning og opptakstid når de finnes. Forhåndsvisning støttes for JPEG, PNG og WebP. |
| **GML for bilder** | Import av bildeposisjoner fra Skråfoto i Terrain-formatet fra 2019. Eksport i tre formater: «Skråfoto 2019 – tilpasset Gemini VA», «Skråfoto 2019 (standard)» og «Norsk Vann AsBuilt 5.2». |

- Validator kontrollerer utvalgte, kildebaserte GMI-regler. Den dekker ikke alle krav i innmålingsinstruksen.
- Originalfilene endres ikke. Revidert GMI lages fra den opprinnelige filen, og før nedlasting kontrolleres det at revidert GMI bare inneholder de tilsiktede endringene.
- I GMI er et bilde en lenke på et objekt og følger objektets plassering. Justert posisjon eller retning kan bare leveres i GML.
- Innmålinger, rettinger og bildearbeid lagres ikke mellom økter. Last ned det du vil beholde før du laster inn siden på nytt eller lukker fanen.

### Mottakersystemer

Eksporterte filer lages i formatene appen støtter, men det er mottakersystemet som avgjør om leveransen kan importeres. GMI Validator er ikke sertifisert for import i bestemte mottakersystemer, heller ikke Gemini VA. Kontroller leveransen hos mottaker.

## Slik bruker du løsningen

1. Åpne [gmi-validator.no](https://gmi-validator.no) og velg eller slipp en innmålingsfil.
2. Gå gjennom FEIL og SJEKK i Validator, og åpne berørte objekter i tabellen eller Rettinger.
3. Rett feltverdier i Rettinger, og legg til og plasser bilder i FOTO ved behov.
4. Kontroller den foreslåtte versjonen i Validator.
5. Eksporter leveransen, og vurder resultatet mot prosjektets krav og øvrig dokumentasjon.

En mer fullstendig brukerdokumentasjon er planlagt etter lanseringen av versjon 2.0.

## Personvern og databehandling

Se [detaljert dokumentasjon om personvern og databehandling](docs/privacy.md).

- Innmålingsfiler, bilder og GML leses og behandles i nettleseren. Leveransefiler lages i nettleseren og lastes ned derfra. Appen laster ikke opp disse filene.
- Når originalbilder legges ved i en leveranse, følger metadata som finnes i bildefilene med, for eksempel posisjon og opptakstid.
- Enkelte funksjoner sender avledede eller valgte koordinater til eksterne tjenester, for eksempel for høydedata, kommuneoppslag eller Google Street View.
- Karttjenester mottar kartområdet eller visningen som nettleseren ber om, slik at kartet kan tegnes.
- Gemini WFS og Gemini WMS går via GMI Validators server. Serveren videresender påloggingsopplysningene til den angitte Gemini-tjenesten uten egen lagring av dem.
- Ved vellykket innlasting utenfor Testmodus kan en aggregert brukstelling registreres per dato, time og kommune, eller under ukjent område når kommune ikke kan bestemmes. Selve innmålingsfilen lagres ikke.
- GMI Validator bruker Vercel Web Analytics for overordnet besøks- og bruksstatistikk.
- Meldinger sendt gjennom Kontakt går via Resend til den konfigurerte mottakeren, sammen med appversjonen. Navn og e-post tas bare med når du oppgir dem.

Kildekoden er offentlig, slik at databehandlingen og bruken av eksterne tjenester kan etterprøves. Dokumentasjonen beskriver applikasjonens tilsiktede dataflyt og er ingen garanti for hva nettleser, driftsplattform eller eksterne tjenester logger.

## Begrensninger og faglig ansvar

GMI Validator er et hjelpemiddel. Resultatene er ikke et offisielt vedtak om at en leveranse skal godkjennes eller avvises. Prosjektkrav, kommunens rutiner og faglig vurdering gjelder fortsatt.

## Status

GMI Validator **v1.2.0** er gjeldende produksjonsversjon på [gmi-validator.no](https://gmi-validator.no). Versjon 2.0, med FOTO, Rettinger, Gemini WFS og leveranser med GMI og GML, er under ferdigstilling og er ennå ikke publisert.

Prosjektet er lite, selvstendig og ikke-kommersielt.

## Lokal utvikling

### Forutsetninger

- Node.js **20.9.0 eller nyere**
- npm

### Starte lokalt

```bash
git clone https://github.com/pb-bennett/gmi-validering.git
cd gmi-validering
npm install
npm run dev
```

Åpne deretter [http://localhost:3000](http://localhost:3000).

Bygg produksjonsversjonen med:

```bash
npm run build
```

Kjør Node-testene med:

```bash
node --test --test-concurrency=1 "tests/*.test.mjs"
```

Nettlesertestene hoppes over til de får en kjørende app og Chrome. Se [utviklerdokumentasjonen](docs/development.md).

### Teknologi

Prosjektet bruker Next.js og React. Kartvisningen bygger på Leaflet, 3D-visningen på Three.js, og tilstand håndteres med Zustand. Validator har regelregister og evaluator under `src/lib/validation-v2/`.

## Konfigurasjon

Vanlig bruk av den publiserte løsningen krever ingen lokal konfigurasjon.

Serverfunksjoner kan konfigureres med miljøvariabler for Supabase-basert bruksstatistikk, lokal statistikkfallback, keepalive-beskyttelse og Kontakt-funksjonens e-postlevering. Statistikkartets CARTO-bakgrunn krever også en offentlig basemapnøkkel. Se [utviklerdokumentasjonen](docs/development.md) og `.env.example`.

Verdier skal settes i det lokale eller deployede miljøet og aldri legges i kildekoden eller committes til Git. Hemmelige verdier skal bare være tilgjengelige på serversiden og skal ikke legges i URL-er eller eksponeres til klientkoden.

## Tilbakemeldinger

Se [sikkerhetsdokumentasjonen](SECURITY.md) for rapportering av sårbarheter.

Bruk **Kontakt** i den publiserte løsningen for spørsmål, feil og forslag.

For problemer som gjelder kildekoden eller selve prosjektet kan du også bruke [GitHub Issues](https://github.com/pb-bennett/gmi-validering/issues).

## Uavhengighet

GMI Validator er et selvstendig prosjekt. Det er ikke utviklet av, for eller i samarbeid med Invera, som eier Gemini-produktene, og heller ikke av eller på vegne av Kartverket, kommuner eller andre eksterne tjenesteleverandører.

## Lisens

[MIT](LICENSE)
