# Contract: Stateless Proxy API

Two Next.js route handlers. They store nothing, log no request bodies, and hold the routing provider key from the environment (`ORS_API_KEY`). Requests contain only addresses or coordinates, never names or bank data.

## GET `/api/geocode?q=<text>`

Address search for autocomplete (Germany only, German language).

Response 200:

```json
{ "results": [ { "label": "Am Koppelteich 16, 59174 Kamen", "street": "Am Koppelteich 16", "postcode": "59174", "city": "Kamen", "lat": 51.59, "lon": 7.66 } ] }
```

Errors: 400 (query shorter than 3 characters), 429 (rate limited), 502 (provider failed). The UI falls back to manual typing.

## POST `/api/route`

Request:

```json
{ "from": { "lat": 51.45, "lon": 7.01 }, "to": { "lat": 51.59, "lon": 7.66 } }
```

Response 200:

```json
{ "oneWayKm": 66.8 }
```

The client doubles it and rounds **up** to whole km (`lib/distance`, e.g. 66.8 one-way → 133.6 → 134). Errors: 400 (invalid coordinates), 422 (no route), 429, 502. On any error the UI asks for manual km (FR-009).
