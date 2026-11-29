# Personvern og databehandling

Dette er teknisk åpenhetsdokumentasjon for GMI Validator, ikke en juridisk personvernerklæring.

## Overordnet prinsipp

GMI Validator behandler innmålinger og bilder i nettleseren. Kart, oppslag, tilkobling til Gemini og bruksstatistikk bruker de avgrensede forespørslene beskrevet nedenfor.

## Innmålinger, bilder og leveranser

Nettleseren leser, tolker og viser GMI-, SOSI- og KOF-filer. Kontroll og retting av GMI-data foregår også lokalt. FOTO leser bildefiler, inkludert tilgjengelige EXIF-opplysninger som posisjon og opptakstid, og leser GMI-bildereferanser og GML for bildedokumentasjon lokalt.

Revidert GMI, GML, leveransepakker med bilder og leveranserapporter lages og lastes ned i nettleseren. Når originalbilder legges ved i en leveransepakke, følger metadata som finnes i bildefilene med. Appen laster ikke opp disse filene som del av innlasting, behandling eller levering.

## Kart, høydedata og Street View

- Grunnkart og kartoverlegg henter fliser eller kartbilder fra den valgte tjenesten. Det omfatter Kartverket, OpenStreetMap og Geonorge ved bruk av de respektive kartlagene. Statistikkartet kan bruke CARTO når det er konfigurert. Tjenestene mottar fliskoordinater eller kartutsnitt og relevante visningsparametere, også når kartet zoomer til en innmåling.
- Terrengprofiler og overdekningsberegning henter høydedata fra Kartverket via Geonorge ved hjelp av koordinatprøver fra linjer eller punktkoordinater. Ved visning av enkelte kartmarkører kan nettleseren også hente ikonfiler fra cdnjs.
- Når du åpner Google Street View, åpner nettleseren Google Maps i en ny fane. Adressen inneholder bredde- og lengdegraden til valgt punkt eller kartets midtpunkt og sendes direkte fra nettleseren til Google.

Kart- og tjenesteleverandører kan i tillegg motta vanlig forespørselsmetadata som følger av nettleser- og HTTP-kommunikasjon.

## Gemini WFS

Når appen henter VA-data, sender nettleseren tjenesteadressen, en lokal tilkoblings-ID, brukernavn, passord, objekttype og forespurt område i en POST-forespørsel til GMI Validators server. Serveren bygger separate forespørsler for VA-linjer og VA-punkter. Gemini får tjenesteadressen med WFS-parametere for objekttype og avgrensning i UTM-sone 32 (EPSG:25832). Standardområdet beregnes per innmålingslag med 100 meters buffer. Nye innmålingslag kan utløse oppslag mens du er tilkoblet. Ved henting for kartutsnitt brukes det viste området uten denne bufferen.

Serveren videresender brukernavn og passord i et Basic-autentiseringshode over HTTPS til den angitte Gemini-tjenesten. Tilkoblings-ID og nettleserens informasjonskapsler videresendes ikke. Referansedataene går tilbake via serveren til nettleseren. Applikasjonskoden holder påloggingsopplysningene og svardataene i serverminnet under forespørselen, uten egen lagring eller logging av påloggingsopplysningene. Proxyresponsen er merket med `no-store`. Plattform- og leverandørlogging omtales under «Vercel».

Nettleseren husker tilkoblingsnavn, adresse og lokal ID. Den kan også huske filtervalg per tjenesteadresse. Brukernavn, passord og hentede referansedata ligger i minnet i fanen og fjernes fra den aktive økten når du kobler fra, nullstiller økten eller laster siden på nytt. Å lukke tilkoblingsdialogen avslutter ikke tilkoblingen. Lagret tilkoblingsinformasjon og filtervalg kan fjernes ved å slette nettstedsdata i nettleseren.

## Gemini WMS

Når du henter laglisten eller viser kartbilder fra Gemini WMS, sender nettleseren tjenesteadressen og WMS-parameterne til GMI Validators server. For kartbilder inkluderer dette valgte lag og kartbildets avgrensning. Tjenesteadressen og parameterne ligger i forespørselsadressen til proxyen. Påloggingsfeltene sendes i et eget forespørselshode og videresendes som Basic-autentisering over HTTPS til Gemini. Serverruten behandler forespørselen i minnet og merker responsen med `no-store`.

Appen lagrer den validerte WMS-adressen lokalt i nettleseren. Brukernavn og passord fra påloggingsfeltene holdes i minnet for aktiv WMS-bruk. Når du fjerner WMS, kobler appen fra og forsøker å slette den lagrede adressen. En ny innlasting tømmer den aktive tilkoblingen og beholder en gyldig lagret adresse.

Bruk en Gemini WMS-tjenesteadresse eller en GetCapabilities-lenke med støttede WMS-parametere. Legg inn brukernavn og passord i påloggingsfeltene. Appen avviser adresser med innebygd pålogging eller ukjente parametere, inkludert tilgangstokener og signaturer. Lagrede adresser som avvises, brukes ikke. WMS-feil i appen oppgir en generell melding. Forespørselsmetadata kan inngå i logger på driftsplattformen.

## Bruksstatistikk

Ved vellykket innlasting utenfor Testmodus kan applikasjonen sende den faste hendelsen `upload_success` til serveren, med ett avledet punkt, koordinatsystem og antall koordinater brukt til å beregne punktet når det finnes. Serveren kan sende punktet til Geonorge for kommuneoppslag. Ved treff kan serverprosessen gjenbruke oppslaget fra en minnebuffer med avrundede koordinater som nøkkel.

Serveren lagrer aggregerte tellinger per UTC-dato, time, område og hendelse. Når kommune kan bestemmes, brukes den som område. Ellers telles innlastingen under ukjent område. Filnavn, filinnhold, objekter og valideringsresultater inngår ikke i statistikkforespørselen, og punktet lagres ikke i statistikkaggregatene.

Testmodus undertrykker denne sporingen. Det samme gjelder testmodus aktivert via applikasjonens støttede testmekanisme. Tellingen er best-effort og skal ikke påvirke filbehandlingen.

Statistikken kan lagres i Supabase når serveren er konfigurert for det, eller i prosjektets lokale statistikkfallback. Statistikksiden leser aggregerte rader; den får ikke tilgang til rå innmålingsfiler.

## Vercel

Applikasjonen kjører på Vercels hosting- og runtime-infrastruktur og bruker Vercel Web Analytics for overordnet besøks- og bruksstatistikk. Applikasjonen sender ikke egne rå fildata eller egendefinerte filattributter til Vercel Analytics.

Vercels infrastruktur kan ha plattform- og forespørselsmetadata i logger. Beskrivelsen av applikasjonskoden gir ingen garanti om hvilke adresser, hoder eller forespørselsdata Vercel eller Gemini loggfører eller lagrer i sin egen infrastruktur. Nettleseren og eventuelle passordbehandlere har egne innstillinger for lagring.

## Kontakt

Kontaktskjemaet lar deg velge kategori og skrive en melding. Navn og e-post er valgfrie; e-post brukes som Reply-To når den er oppgitt og godkjent som gyldig adresse.

Når e-postlevering er konfigurert, sendes meldingen fra serveren via Resend til den konfigurerte postkassen. Serveren legger til appversjonen den selv kjenner. Kontaktmeldingen og kategorien lagres ikke i den lokale kontaktprofilen. Navn og e-post kan huskes lokalt i nettleseren for å gjøre neste henvendelse enklere.

En kontaktmelding får ikke automatisk vedlagt innmålingsfil, koordinater, valideringstilstand, filnavn eller annen vilkårlig applikasjonstilstand.

## Lokal lagring

Nettleseren kan lagre brukerpreferanser og begrenset grensesnittstatus, slik at innstillinger og visse visningsvalg kan huskes mellom besøk. Kontaktfunksjonen kan i tillegg lagre navn og e-post lokalt når de skrives inn.

Den lokale profilen kan også inneholde de lagrede Gemini-adressene og WFS-valgene beskrevet ovenfor. Rå innmålingsfiler, bildefiler og serverhemmeligheter inngår ikke i profilen. Lokal lagring er knyttet til den aktuelle nettleseren og kan fjernes gjennom nettleserens innstillinger.

Appens Redux DevTools-integrasjon er deaktivert.

## Sikkerhetsgrenser

- Hemmelige nøkler og serverkonfigurasjon brukes kun på serversiden.
- API-feil som vises offentlig er med vilje generelle og avslører ikke rå unntak eller detaljer fra eksterne tjenester.
- Rå svar fra kart- og oppslagstjenester returneres ikke direkte til brukeren som interne feildetaljer.
- Kartinformasjon fra innlastede objekter bygges som DOM-innhold med tekstverdier, slik at filattributter ikke behandles som HTML.

Ingen teknisk dokumentasjon kan garantere at en nettleser, leverandør eller driftsplattform aldri sender metadata. Beskrivelsen over gjelder applikasjonens tilsiktede dataflyt.

## Åpen kildekode

Kildekoden er offentlig og kan inspiseres for å etterprøve databehandlingen og bruken av eksterne tjenester: [GMI Validator på GitHub](https://github.com/pb-bennett/gmi-validering).
