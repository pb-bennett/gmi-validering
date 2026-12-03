# Utvikling

## Prosjektoversikt

GMI Validator er en Next.js-/React-applikasjon for å lese, kontrollere, rette og levere innmålingsdata for VA. Den støtter primært GMI, samt SOSI og KOF.

De viktigste funksjonsområdene er filinnlesing og parsing, Validator (regelbasert GMI-kontroll), Rettinger (feltrettinger i GMI), FOTO (bilder, plassering og leveransevalg), leveranseeksport av revidert GMI, GML og bilder, høyde- og profilrelaterte analyser, 2D-kart, 3D-visning, laghåndtering, Gemini WFS og WMS gjennom serverproxyer og aggregert bruksstatistikk.

Revidert GMI lages alltid fra de uendrede originalbytene med kildebevarende patching og verifisering, aldri ved å serialisere visningsmodellen på nytt. Se `AGENTS.md` for de bindende reglene.

## Lokal oppstart

Forutsetninger: Node.js 20.9.0 eller nyere og npm.

```bash
npm install
npm run dev
```

Åpne deretter `http://localhost:3000`.

## Testing og bygg

Kjør Node-testene serielt med:

```bash
node --test --test-concurrency=1 "tests/*.test.mjs"
```

Nettlesertestene (hovedsakelig `*Ui.test.mjs`) bruker Chrome via `tests/helpers/chromeHarness.mjs` og hoppes over til `PHOTO_UI_URL` peker på en kjørende app (helst en fersk `npm run build` med `next start`). Sett `CHROME_PATH` hvis Chrome ikke finnes på standardstedet. Kjør nettlesertester mot samme server serielt. Enkelte tester bruker private referansefiler via egne miljøvariabler og hoppes over når de ikke er satt; slike filer skal aldri legges i repositoriet.

Bygg produksjonsversjonen med:

```bash
npm run build
```

## Relevant prosjektstruktur

- `src/app/` – App Router, layout og API-ruter
- `src/components/` – brukergrensesnitt, kart, analyser og 3D-visning
- `src/lib/` – parsing, validering, analyser, tilstand, tracking og kontaktflyt
- `src/lib/validation-v2/` – aktivt regelregister, evaluator og diagnostikk for Validator
- `src/lib/gmi-edit/` – kildebevarende patching, verifisering og eksport av revidert GMI (Rettinger og bildelenker)
- `src/lib/photos/` – FOTO: bildeimport, EXIF, plassering, leveransevalg og GML-eksport
- `src/lib/delivery/` – leveranseplan, felles foreslått GMI og leveransepakker
- `src/lib/gemini-wfs/` – Gemini WFS-klient, proxy-policy og presentasjon
- `tests/` – automatiske Node- og nettlesertester, med syntetiske fixtures under `tests/fixtures/` og hjelpere under `tests/helpers/`
- `src/features/user-tracking/` – SQL/skjema og dokumentasjon for statistikkfunksjonen

## Konfigurasjon

Miljøvariabler beskriver formål, ikke verdier:

- `SUPABASE_URL` – Supabase-prosjektets serveradresse for aggregert bruksstatistikk
- `SUPABASE_SERVICE_ROLE_KEY` – serverhemmelig nøkkel for serverens Supabase-tilgang
- `TRACKING_KEEPALIVE_SECRET` – serverhemmelig beskyttelse for tracking-keepalive
- `TRACKING_STORAGE_PATH` – alternativ lagringssti for lokal statistikkfallback
- `NEXT_PUBLIC_CARTO_BASEMAP_KEY` – offentlig CARTO-basemapnøkkel for Stats-kartets rasterfliser; legges i lokal `.env.local` eller klientens byggemiljø
- `RESEND_API_KEY` – serverhemmelig API-nøkkel for kontaktlevering via Resend
- `CONTACT_TO_EMAIL` – konfigurert mottaker for kontaktmeldinger
- `CONTACT_FROM_EMAIL` – konfigurert avsenderadresse for kontaktmeldinger

Serverhemmeligheter skal bare finnes i servermiljøet. De skal ikke legges i kildekoden, sendes til klienten eller plasseres i URL-er eller query-parametere. `NEXT_PUBLIC_CARTO_BASEMAP_KEY` er derimot bevisst offentlig og sendes som `key`-parameter i nettleserens CARTO-flisforespørsler; hold den adskilt fra serverhemmeligheter.

## Bruksstatistikk

Etter en vellykket innlasting utenfor Testmodus gjør klienten en best-effort-forespørsel til `POST /api/track`. Den aktive kontrakten bruker den faste hendelsen `upload_success` og kan inneholde ett avledet datasettkoordinat for kommuneoppslag.

Serveren validerer forespørselen, gjør høyst ett kommuneoppslag for koordinatet og øker en aggregert teller per UTC-dato, time, område og hendelse. Området er kommunen når oppslaget gir treff, ellers ukjent område. Supabase brukes når `SUPABASE_URL` og `SUPABASE_SERVICE_ROLE_KEY` er konfigurert; ellers brukes JSON-fallbacken under `data/usage/`, med `TRACKING_STORAGE_PATH` som alternativ.

Tracking skal bare bruke faste, begrensede kategorier og aggregerte/bucketede verdier. Rå filinnhold, rå koordinatlister, filnavn og objekter skal ikke lagres. Kildekoden har rikere klassifisering av format, størrelser, objekter, koordinater og parseradvarsler, men denne kategoriserte telemetry-flyten er ikke koblet til den aktive `/api/track`-payloaden.

Testmodus, inkludert støttet testmodus fra URL, stopper tracking etter vellykket innlasting. Tracking skal ikke blokkere parsing eller visning.

## Kontakt

`POST /api/contact` validerer kategori, melding og valgfrie navn-/e-postfelter på serversiden. Ruten har også honeypot og ratebegrensning på et overordnet nivå, samt begrensninger på forespørselsformat og størrelse.

Godkjente meldinger leveres server-side til Resend. API-nøkkelen og mottaker-/avsenderkonfigurasjonen er server-only. Offentlige svar er standardiserte og avslører ikke interne feil.

## Kart og eksterne tjenester

2D-kartet bruker Leaflet/React-Leaflet, og 3D-visningen bruker React Three Fiber/Three.js. Terrenganalyser henter høydeinformasjon fra eksterne høydedata-tjenester basert på koordinatprøver.

WMS-overlegg hentes gjennom `/api/wms-proxy`, en begrenset proxy for tillatte WMS-forespørsler. Proxyen validerer mål, WMS-parametere, respons-type og størrelsesgrenser før videreformidling. Kart- og WMS-kall inneholder kartområde eller visningsparametere som trengs for å tegne laget; de er ikke filopplastinger.

Gemini WFS hentes gjennom `/api/gemini-wfs`. Ruten bygger WFS-forespørsler for VA-linjer og VA-punkter, videresender brukerens påloggingsopplysninger som Basic-autentisering over HTTPS og lagrer dem ikke. Hosted verifisering mot Gemini WFS er ikke fullført for versjon 2.0. Se `docs/privacy.md` for dataflyten.

## Sikkerhetsprinsipper

- Rå innmålingsfiler leses og behandles i nettleseren.
- Utgående data begrenses til nødvendige, avledede koordinater, kartområder og faste statistikkfelter.
- Hemmelige nøkler brukes bare på serversiden.
- Offentlige API-feil er saniterte og skal ikke lekke rå provider-svar eller serverdetaljer.
- Popup-innhold fra filattributter bygges med DOM-noder og tekstverdier.
- Ikke interpoler fil- eller brukerdata i HTML. Unngå farlig HTML-interpolasjon og behold DOM-sikker behandling i nye popup- og visningsstier.

## Release og utrulling

`main` er produksjonsgrenen, og produksjonsutrulling skjer på Vercel. Feature-grener skal testes med relevante tester og produksjonsbygg før de merges.

Før publisering av en ny appversjon: kontroller at releasekatalog, npm-versjon og offentlig tekst stemmer; sett faktisk publiseringsdato først når utrullingen skjer; sammenlign Vercel-miljøet med forventet Supabase/fallback-, CARTO- og Resend-konfigurasjon; og kjør en hosted smoke test av hovedflytene.
