# Kommune lookup from uploaded datasets

This app can derive kommune from the uploaded dataset coordinates (one lookup per upload).

How it works

- The client computes a representative coordinate (centroid of sampled points/lines).
- The server calls Kartverket adresse API (nearest address):
  - https://ws.geonorge.no/adresser/v1/punktsok?lat=<y>&lon=<x>&radius=200&koordsys=<epsg>
- The response is used to set `areaType=kommune`, `areaName` and `areaId`.
- If the address API yields no results, the server falls back to kommuneinfo.

Notes

- We send a single coordinate per upload and do not store coordinates in the DB.
- Successful lookups are cached in server memory, keyed by rounded coordinates.
- If both lookups fail, the upload is counted under an unknown area. Vercel geo headers are not used.

Troubleshooting

- Ensure EPSG is detected in the uploaded file header (25832, 25833 and 4326 are supported).
- If EPSG is missing or unsupported, kommune lookup is skipped.
- For deployed troubleshooting, use the application logs and the tracking tests. To investigate locally, run the app in development mode and inspect the server response.
