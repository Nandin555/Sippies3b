# Sippies3b – Champions League

Responsive Champions-League web app with a server-side football-data.org integration.

## Start
`npm install && npm run build && npm start`

## Required Render environment variable
`FOOTBALL_DATA_TOKEN`: API token from football-data.org. Keep it server-side; never expose it in browser code. Optional: `SYNC_SECRET` protects `/api/ucl/sync`; `DATA_CACHE_TTL_MS` defaults to 300000.

## API routes
`/api/health`, `/api/ucl/teams`, `/api/ucl/fixtures`, `/api/ucl/standings`, `/api/ucl/scorers`, `/api/ucl/sync` (protected).

The provider is queried for real Champions League competition data. Features not supplied by the provider or subscription tier are not fabricated. Detailed squads, assists, cards and match events may require another licensed source. Without a token the API explicitly reports that live data is not configured. Render free web services can sleep while idle; guaranteed background refresh requires a scheduled cron service.
