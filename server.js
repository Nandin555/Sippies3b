import express from "express";
import path from "node:path";
import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";

const app = express();
const port = Number(process.env.PORT || 3000);
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const STORE_PATH = process.env.DATA_STORE_PATH || path.join(ROOT, "data", "ucl-cache.json");
const API_FOOTBALL_KEY = process.env.API_FOOTBALL_KEY;
const FOOTBALL_DATA_TOKEN = process.env.FOOTBALL_DATA_TOKEN;
const API_FOOTBALL_BASE = "https://v3.football.api-sports.io";
const FOOTBALL_DATA_BASE = "https://api.football-data.org/v4";
const UCL_LEAGUE_ID = 2;
const SEASON = Number(process.env.UCL_SEASON || (new Date().getUTCMonth() >= 6 ? new Date().getUTCFullYear() : new Date().getUTCFullYear() - 1));
const cache = new Map();
const providerStatus = {
  "API-Football": { configured: Boolean(API_FOOTBALL_KEY), ok: false, lastSuccess: null, error: null },
  "football-data.org": { configured: Boolean(FOOTBALL_DATA_TOKEN), ok: false, lastSuccess: null, error: null },
  "OpenLigaDB": { configured: true, ok: false, lastSuccess: null, error: null }
};
const TTL = { teams: 24 * 60 * 60 * 1000, fixtures: 30 * 60 * 1000, standings: 2 * 60 * 60 * 1000, scorers: 12 * 60 * 60 * 1000 };
let openLigaLeague = null;
let diskStore = {};

async function readStore() {
  try {
    const raw = await fs.readFile(STORE_PATH, "utf8");
    diskStore = JSON.parse(raw);
    for (const [key, value] of Object.entries(diskStore.resources || {})) {
      if (value && value.data) cache.set(key, value);
    }
  } catch (error) {
    if (error.code !== "ENOENT") console.warn("Cache-Datei konnte nicht gelesen werden:", error.message);
  }
}
async function persistStore() {
  try {
    await fs.mkdir(path.dirname(STORE_PATH), { recursive: true });
    diskStore.resources = Object.fromEntries(cache.entries());
    diskStore.savedAt = new Date().toISOString();
    await fs.writeFile(STORE_PATH, JSON.stringify(diskStore), "utf8");
  } catch (error) {
    console.warn("Cache konnte nicht gespeichert werden:", error.message);
  }
}
async function requestJson(url, headers = {}) {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error("HTTP " + response.status);
  return response.json();
}
function apiFootball(pathname) {
  if (!API_FOOTBALL_KEY) throw new Error("API_FOOTBALL_KEY fehlt");
  return requestJson(API_FOOTBALL_BASE + pathname, { "x-apisports-key": API_FOOTBALL_KEY });
}
function footballData(pathname) {
  if (!FOOTBALL_DATA_TOKEN) throw new Error("FOOTBALL_DATA_TOKEN fehlt");
  return requestJson(FOOTBALL_DATA_BASE + pathname, { "X-Auth-Token": FOOTBALL_DATA_TOKEN });
}
function markProvider(name, error) {
  providerStatus[name].ok = !error;
  providerStatus[name].error = error ? String(error.message || error) : null;
  if (!error) providerStatus[name].lastSuccess = new Date().toISOString();
}
function unwrapApiFootball(json) {
  if (json.errors && (Array.isArray(json.errors) ? json.errors.length : Object.keys(json.errors).length)) {
    throw new Error(JSON.stringify(json.errors));
  }
  return json.response || [];
}
function normalizeApiTeams(json) {
  return unwrapApiFootball(json).map(x => ({
    id: "af-" + x.team.id, externalId: x.team.id, name: x.team.name, shortName: x.team.code || x.team.name,
    crest: x.team.logo || null, country: x.team.country || "", venue: x.venue?.name || "", founded: x.team.founded || null
  }));
}
function normalizeApiFixtures(json) {
  return unwrapApiFootball(json).map(x => ({
    id: "af-" + x.fixture.id, externalId: x.fixture.id, utcDate: x.fixture.date,
    status: x.fixture.status?.short || "NS", statusLong: x.fixture.status?.long || "",
    homeTeam: { id: "af-" + x.teams.home.id, name: x.teams.home.name, crest: x.teams.home.logo },
    awayTeam: { id: "af-" + x.teams.away.id, name: x.teams.away.name, crest: x.teams.away.logo },
    score: { fullTime: { home: x.goals?.home ?? null, away: x.goals?.away ?? null } },
    elapsed: x.fixture.status?.elapsed ?? null
  }));
}
function normalizeApiStandings(json) {
  const league = unwrapApiFootball(json)[0]?.league;
  const rows = (league?.standings || []).flat();
  return [{ table: rows.map(x => ({
    position: x.rank, team: { id: "af-" + x.team.id, name: x.team.name, crest: x.team.logo },
    points: x.points, playedGames: x.all?.played ?? 0, won: x.all?.win ?? 0, draw: x.all?.draw ?? 0,
    lost: x.all?.lose ?? 0, goalsFor: x.all?.goals?.for ?? 0, goalsAgainst: x.all?.goals?.against ?? 0,
    goalDifference: x.goalsDiff ?? 0
  })) }];
}
function normalizeApiScorers(json) {
  return unwrapApiFootball(json).map(x => ({
    player: { id: x.player?.id, name: x.player?.name || "—" },
    team: { id: "af-" + x.statistics?.[0]?.team?.id, name: x.statistics?.[0]?.team?.name || "" },
    goals: x.statistics?.[0]?.goals?.total ?? null
  }));
}
function normalizeFootballTeams(json) {
  return (json.teams || []).map(x => ({
    id: "fd-" + x.id, externalId: x.id, name: x.name, shortName: x.shortName || x.name,
    crest: x.crest || null, country: x.area?.name || "", venue: x.venue || "", founded: x.founded || null
  }));
}
function normalizeFootballFixtures(json) {
  return (json.matches || []).map(x => ({
    id: "fd-" + x.id, externalId: x.id, utcDate: x.utcDate, status: x.status,
    statusLong: x.status, homeTeam: { id: "fd-" + x.homeTeam.id, name: x.homeTeam.name, crest: x.homeTeam.crest || null },
    awayTeam: { id: "fd-" + x.awayTeam.id, name: x.awayTeam.name, crest: x.awayTeam.crest || null },
    score: { fullTime: { home: x.score?.fullTime?.home ?? null, away: x.score?.fullTime?.away ?? null } }
  }));
}
function normalizeFootballStandings(json) {
  return (json.standings || []).map(group => ({
    type: group.type, table: (group.table || []).map(x => ({
      position: x.position, team: { id: "fd-" + x.team.id, name: x.team.name, crest: x.team.crest || null },
      points: x.points, playedGames: x.playedGames, won: x.won, draw: x.draw, lost: x.lost,
      goalsFor: x.goalsFor, goalsAgainst: x.goalsAgainst, goalDifference: x.goalDifference
    }))
  }));
}
function normalizeFootballScorers(json) {
  return (json.scorers || []).map(x => ({
    player: { id: x.player?.id, name: x.player?.name || "—" },
    team: { id: "fd-" + x.team?.id, name: x.team?.name || "" }, goals: x.goals ?? null
  }));
}
async function findOpenLigaLeague() {
  if (openLigaLeague && Number(openLigaLeague.leagueSeason) === SEASON) return openLigaLeague;
  const leagues = await requestJson("https://api.openligadb.de/getavailableleagues");
  const candidates = (leagues || [])
    .filter(x => /uefa champions league|champions league/i.test(x.leagueName || "") && Number(x.leagueSeason) <= SEASON)
    .sort((a,b) => Number(b.leagueSeason) - Number(a.leagueSeason));
  openLigaLeague = candidates.find(x => Number(x.leagueSeason) === SEASON) || candidates[0] || null;
  if (!openLigaLeague) throw new Error("OpenLigaDB listet keinen passenden Champions-League-Wettbewerb");
  return openLigaLeague;
}
async function getOpenLigaFixtures() {
  const league = await findOpenLigaLeague();
  const season = Number(league.leagueSeason || SEASON);
  const matches = await requestJson("https://api.openligadb.de/getmatchdata/" + encodeURIComponent(league.leagueShortcut) + "/" + season);
  return (matches || []).map(x => {
    const last = (x.matchResults || []).slice().sort((a,b) => (b.resultTypeID || 0) - (a.resultTypeID || 0))[0];
    return {
      id: "ol-" + x.matchID, externalId: x.matchID, utcDate: x.matchDateTimeUTC || x.matchDateTime,
      status: x.matchIsFinished ? "FINISHED" : "SCHEDULED", statusLong: x.matchIsFinished ? "Beendet" : "Geplant",
      homeTeam: { id: "ol-" + x.team1?.teamId, name: x.team1?.teamName || "Unbekannt", crest: x.team1?.teamIconUrl || null },
      awayTeam: { id: "ol-" + x.team2?.teamId, name: x.team2?.teamName || "Unbekannt", crest: x.team2?.teamIconUrl || null },
      score: { fullTime: { home: last?.pointsTeam1 ?? null, away: last?.pointsTeam2 ?? null } }
    };
  });
}
const providers = {
  "API-Football": {
    teams: async () => normalizeApiTeams(await apiFootball("/teams?league=" + UCL_LEAGUE_ID + "&season=" + SEASON)),
    fixtures: async () => normalizeApiFixtures(await apiFootball("/fixtures?league=" + UCL_LEAGUE_ID + "&season=" + SEASON + "&timezone=Europe%2FZurich")),
    standings: async () => normalizeApiStandings(await apiFootball("/standings?league=" + UCL_LEAGUE_ID + "&season=" + SEASON)),
    scorers: async () => normalizeApiScorers(await apiFootball("/players/topscorers?league=" + UCL_LEAGUE_ID + "&season=" + SEASON))
  },
  "football-data.org": {
    teams: async () => normalizeFootballTeams(await footballData("/competitions/CL/teams")),
    fixtures: async () => normalizeFootballFixtures(await footballData("/competitions/CL/matches")),
    standings: async () => normalizeFootballStandings(await footballData("/competitions/CL/standings")),
    scorers: async () => normalizeFootballScorers(await footballData("/competitions/CL/scorers"))
  },
  "OpenLigaDB": {
    teams: async () => {
      const fixtures = await getOpenLigaFixtures();
      const teams = new Map();
      for (const match of fixtures) {
        for (const team of [match.homeTeam, match.awayTeam]) {
          if (team && team.id && !teams.has(team.id)) teams.set(team.id, {
            id: team.id, externalId: team.id, name: team.name, shortName: team.name,
            crest: team.crest || null, country: "", venue: "", founded: null
          });
        }
      }
      return [...teams.values()];
    },
    fixtures: getOpenLigaFixtures
  }
};
async function loadResource(resource, force = false) {
  const previous = cache.get(resource);
  const age = previous ? Date.now() - previous.time : Infinity;
  if (!force && previous && age < TTL[resource]) {
    return { available: true, data: previous.data, provider: previous.provider, updatedAt: previous.updatedAt, cached: true, stale: false };
  }
  const order = ["API-Football", "football-data.org", "OpenLigaDB"];
  for (const name of order) {
    const fn = providers[name][resource];
    if (!fn) continue;
    try {
      const data = await fn();
      if (!Array.isArray(data) || data.length === 0 || (resource === "standings" && !data.some(x => x.table?.length))) {
        throw new Error("Keine " + resource + "-Daten für die Champions League verfügbar");
      }
      const entry = { data, provider: name, time: Date.now(), updatedAt: new Date().toISOString() };
      cache.set(resource, entry);
      markProvider(name, null);
      await persistStore();
      return { available: true, data, provider: name, updatedAt: entry.updatedAt, cached: false, stale: false };
    } catch (error) {
      markProvider(name, error);
      console.warn(name + " (" + resource + "): " + error.message);
    }
  }
  if (previous) {
    return { available: true, data: previous.data, provider: previous.provider, updatedAt: previous.updatedAt, cached: true, stale: true, message: "Alle Quellen derzeit nicht erreichbar; letzter gespeicherter Stand." };
  }
  return { available: false, data: null, provider: null, updatedAt: null, cached: false, stale: false, message: "Für " + resource + " ist derzeit keine Datenquelle verfügbar." };
}
app.get("/api/health", (req, res) => res.json({
  ok: true, season: SEASON, storage: STORE_PATH, resources: Object.fromEntries([...cache.entries()].map(([k,v]) => [k,{provider:v.provider,updatedAt:v.updatedAt}])),
  providers: providerStatus
}));
app.get("/api/ucl/status", (req,res) => res.json({ season: SEASON, providers: providerStatus, resources: Object.fromEntries([...cache.entries()].map(([k,v]) => [k,{provider:v.provider,updatedAt:v.updatedAt}])) }));
for (const key of ["teams","fixtures","standings","scorers"]) {
  app.get("/api/ucl/" + key, async (req,res) => {
    try { res.set("Cache-Control","no-store"); res.json(await loadResource(key)); }
    catch (error) { res.status(500).json({available:false,data:null,message:error.message}); }
  });
}
app.post("/api/ucl/sync", async (req,res) => {
  const secret = process.env.SYNC_SECRET;
  if (!secret || req.get("x-sync-secret") !== secret) return res.status(401).json({error:"Unauthorized"});
  const results = {};
  for (const key of ["teams","fixtures","standings","scorers"]) results[key] = await loadResource(key);
  res.json({ok:Object.values(results).some(x=>x.available),results});
});
// Backward compatibility for the existing GitHub Actions workflow.
app.get("/api/ucl/sync", async (req,res) => {
  const secret = process.env.SYNC_SECRET;
  if (!secret || req.get("x-sync-secret") !== secret) return res.status(401).json({error:"Unauthorized"});
  const results = {};
  for (const key of ["teams","fixtures","standings","scorers"]) results[key] = await loadResource(key);
  res.json({ok:Object.values(results).some(x=>x.available),results});
});
const dist = path.join(ROOT,"dist");
app.use(express.static(dist));
app.get("*",(req,res)=>res.sendFile(path.join(dist,"index.html")));
await readStore();
app.listen(port,()=>console.log("Sippies3b API läuft auf Port "+port+" für Saison "+SEASON));
