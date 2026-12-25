# Sippies3b – Champions League prototype

Responsive Champions-League-only dashboard inspired by the information architecture of live-score apps such as FotMob. Independent school project; not affiliated with UEFA or FotMob.

## Start locally

```bash
npm install
npm run dev
```

## Prototype features
- Overview dashboard and match cards
- Match filters: Live, finished and scheduled
- League table
- Club directory and individual club profiles
- Example player rosters
- Statistics and historical title records
- Responsive desktop and mobile layout

## Live-data integration (next step)
The current scores, fixtures, table, player lists and season statistics are **illustrative demo data**, not official live information. A timer or page refresh cannot make sample values real. For genuine updates, connect a licensed football-data provider whose plan explicitly includes UEFA Champions League fixtures, live events, standings, squads and player statistics. Keep the provider API key on a backend server, never in frontend JavaScript. Suggested backend endpoints: `/api/ucl/fixtures`, `/api/ucl/standings`, `/api/ucl/clubs/:id`, `/api/ucl/clubs/:id/players`, `/api/ucl/players/:id/stats`, `/api/ucl/top-scorers`. Poll live matches at the provider's permitted interval and cache slower-changing data. Verify historical title counts against UEFA records.
