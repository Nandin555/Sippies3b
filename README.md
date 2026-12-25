# Sippies3b – Champions League

Responsive Champions-League website with a server-side multi-provider data layer.

## Providers and fallback

The backend checks each data category independently in this order:

1. API-Football
2. football-data.org
3. OpenLigaDB

The first provider returning usable data is selected for that category. A provider is not considered broken just because it does not offer a particular category. OpenLigaDB currently acts as a fallback for fixtures and a limited team list derived from those fixtures; it does not supply the same standings, player or live-score coverage as the other providers.

The current Champions League season is selected automatically (or overridden with `UCL_SEASON`). API-Football uses league ID 2. OpenLigaDB's current-season competition is selected from its available-leagues list rather than selecting an old season.

## Start

```sh
npm install
npm run build
npm start
```

## Render environment variables

Optional provider keys (the app starts without them):

- `API_FOOTBALL_KEY`: API-Football key
- `FOOTBALL_DATA_TOKEN`: football-data.org token

Other optional settings:

- `UCL_SEASON`: season start year, e.g. `2026`
- `DATA_CACHE_TTL_MS`: retained for compatibility; per-category cache intervals are configured in `server.js`
- `DATA_STORE_PATH`: path for the JSON cache snapshot
- `SYNC_SECRET`: protects `/api/ucl/sync`

Never put provider keys in frontend code or commit them to GitHub. Add them only in the Render service's Environment page.

## Cache and refresh

- Teams: 24 hours
- Fixtures: 30 minutes
- Standings: 2 hours
- Scorers: 12 hours
- The browser can refresh the local backend frequently without causing a provider request on every page view.
- The GitHub Actions workflow can request a server refresh when the GitHub secret `SIPPIES3B_SYNC_SECRET` matches Render's `SYNC_SECRET`.

The JSON cache is persisted to the configured filesystem path when the platform filesystem supports persistence. Render's free web-service filesystem is ephemeral, so the snapshot may be lost on restart or redeploy unless a persistent disk or external database is configured.

## API routes

- `/api/health`
- `/api/ucl/status`
- `/api/ucl/teams`
- `/api/ucl/fixtures`
- `/api/ucl/standings`
- `/api/ucl/scorers`
- `/api/ucl/sync` (protected; GET for existing workflow compatibility and POST)

Responses include the selected provider, last update time, cache state and whether the saved result is stale.

## Data integrity

Only provider-returned data is displayed. Missing player squads, standings, match events or live scores are not fabricated. Provider coverage and free-plan limits vary; the application falls back by data category rather than pretending every provider supplies every field.
