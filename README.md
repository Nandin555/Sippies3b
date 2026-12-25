# Sippies3b – Champions League

Unabhängiges Schulprojekt. Bestehendes Barlow-/Navy-Frontend und Express-Backend. Die Website zeigt ausschliesslich verfügbare Daten der gewählten Champions-League-Saison.

## Start und Tests

Node 22+.

```sh
npm install
npm test
npm run build
npm start
```

Der Server und das Frontend laufen auf demselben Port (Standard 3000). Für lokale Entwicklung mit Zugangsdaten: Variablen aus `.env.example` kopieren, dann z.B. `node --env-file=.env server.js`. Die Datei .env sowie Daten-Cache und Build-Artefakte sind ignoriert.

## Quellen und Grenzen

| Anbieter | Kostenlos | Abdeckung |
| --- | --- | --- |
| [API-Football](https://www.api-football.com/pricing) | 100 Anfragen/Tag, Saisonbeschränkung | Teams, Fixtures, Tabelle, Torschützen, Teile der Spielerstatistiken |
| [football-data.org](https://www.football-data.org/pricing) | 10 Anfragen/Minute | Champions League im Free-Tarif; Ergebnisse und Spielpläne verzögert, Kader und Scorer je nach Berechtigung |
| [OpenLigaDB](https://api.openligadb.de/index.html) | Ohne Schlüssel; Community-Daten | Spielplan, Ergebnisse und daraus abgeleitete Teams; [ODbL](https://opendatacommons.org/licenses/odbl/1-0/), keine vollständigen Live- oder Spielerdaten |

Alle Anbieter werden pro Ressource geprüft; keine andere Saison als die ausgewählte verwenden. Bei Begegnungen wird, sofern erreichbar, eine zweite Quelle verglichen. Sehr viel vollständigere Spielpläne haben Vorrang vor Teil-Feeds. Bestätigte Endergebnisse werden nicht mit ungeprüften Änderungen überschrieben. Konflikte sind in der Oberfläche gekennzeichnet. Namen/IDs werden normalisiert; Zuordnung nutzt Heim-/Auswärtsteam und Termin, bei Duplikaten wird nur ein Spiel angezeigt. Unterschiedliche Vereinsnamen können manuelle Aliaskorrekturen benötigen.

Wenn keine offizielle Ligatabelle verfügbar ist, wird die Tabelle aus vorhandenen beendeten Ligaphasenspielen berechnet, nur für eine vollständige 36er-/144-Spiele-Ligaphase (8 pro Team). Das ist **keine offizielle UEFA-Tabelle**: Disziplinar-/Koeffizienten-Tiebreaker fehlen, Gleichstände werden gekennzeichnet, strittige Resultate nicht gewertet. Keine erfundenen Live-Resultate. Community-Daten können Fehler enthalten; Abgleich mit UEFA ist bei Abweichungen sinnvoll. Nicht alle K.-o.-Runden sind bereits terminiert bzw. in OpenLigaDB erfasst. Kader, Spielereignisse, detaillierte Matchstatistiken und historische Titel sind nur sichtbar, wenn verfügbar; keine erfundenen Werte.

## Render (bestehendes Web-Service)

[Website](https://sippies3b-app.onrender.com), Branch `main`, Build `npm install && npm run build`, Start `npm start`, Health-Check `/api/health`.

Environment (nur serverseitig hinterlegen, keine Geheimnisse committen):
- `API_FOOTBALL_KEY` (optional, [kostenloser Tarif](https://www.api-football.com/))
- `FOOTBALL_DATA_TOKEN` (optional, [Registrierung](https://www.football-data.org/client/register))
- `SYNC_SECRET` – langer kryptografisch zufälliger Wert; derselbe Wert muss als Repository-Secret `SIPPIES3B_SYNC_SECRET` bei GitHub Actions hinterlegt werden.
- `SUPABASE_URL` und `SUPABASE_SERVICE_ROLE_KEY` (optional, für dauerhaften Cache, nicht im Frontend verwenden).
- `UCL_SEASON` (optional, Saisonstartjahr, Standard anhand des Datums).
- `DATA_STORE_PATH` (optional, lokaler Snapshot-Pfad).

### Persistenz ohne kostenpflichtige Render-Disk

Render Free hat flüchtigen Speicher auch bei Spin-down. Der lokale Snapshot ist atomar gespeichert, aber nicht dauerhaft auf Render. Für dauerhaften Cache ein geeignetes bestehendes kostenloses Supabase-Projekt verwenden:
1. SQL aus `supabase/sippies3b_cache.sql` im richtigen Projekt ausführen. Es wird nur eine dedizierte Tabelle mit RLS erstellt; anon/authenticated erhalten keinen Zugriff.
2. Projekt-URL und **privaten serverseitigen** Service-Role-Key bei Render als Umgebungsvariablen eintragen (niemals öffentlich oder im Chat).
3. Render deployen; `/api/health` meldet bei erfolgreichem Zugriff `storage.persistent: true`. Bei Fehlern wird lokal gecacht.
Die Tagesbudgets und Sperrzeiten werden im Snapshot gespeichert. Ohne externen Speicher kann dieser Zustand bei Render-Neustarts verloren gehen, die Anbieterlimits gelten weiterhin.

### Hintergrund-Synchronisation

GitHub Actions ruft alle 30 Minuten geschützten POST-Endpunkt auf; manuell über Actions → Refresh Champions League data → Run workflow startbar. Fehlendes Secret oder fehlender frischer Datenstand lässt den Workflow fehlschlagen statt Erfolg vorzutäuschen. Aktionen können verzögert werden und bei öffentlichen inaktiven Repos deaktiviert werden. Render Free kann schlafen; die 750 Stunden/Monat gelten für den gesamten Workspace, nicht pro App.

Solange Server läuft: Sync alle 5 Minuten, GET-Anfragen teilen ausstehende Provider-Anfragen und verwenden Cache. Fixtures alle 2h (bei Spielen im Zeitfenster 5 min), Teams 24h, Tabelle 6h (bei Spielen 30 min), Scorer 12h. Automatische Browser-Aktualisierung jede Minute; keine Provider-Secrets im Browser. 429/fehlende Berechtigungen lösen Backoff aus; nicht unterstützte Daten und leere Antworten sind keine erfundenen Werte. Das ist kein garantierter Echtzeitdienst.

## API

- GET `/api/health` und `/api/ucl/status`: Saison, Providerstatus, Cache, Budget, Speicherstatus
- GET `/api/ucl/fixtures`, `/api/ucl/teams`, `/api/ucl/standings`, `/api/ucl/scorers`: Daten + Quelle, Zeitstempel, stale/derived-Flags
- POST `/api/ucl/sync`: nur mit `x-sync-secret`; keine Schlüssel in URLs

Tests prüfen künstliche Ausfälle, Limits, fehlende Schlüssel, Cache, Neustart, Konflikte, Doppelungen, Saisonprüfung und externe Speicheradapter. Testdaten werden nur in Tests verwendet, niemals angezeigt.

## Benutzeroberfläche und Bildquellen

Eigenständiges responsives Dark-Mode-Design. Barlow, Barlow Semi Condensed und Barlow Condensed werden über Fontsource lokal ausgeliefert (SIL Open Font License). Favoriten werden nur im Browser gespeichert; keine Konten und keine Datenbank für Favoriten nötig. Manuelle Aktualisierung prüft den Backend-Cache; sie umgeht nicht das Anfragebudget.

- Wettbewerbszeichen: [UEFA Champions League logo no text.svg](https://commons.wikimedia.org/wiki/File:UEFA_Champions_League_logo_no_text.svg), UEFA; auf Commons als Public Domain (PD-textlogo) gekennzeichnet, markenrechtliche Hinweise beachten. Sippies3b ist keine offizielle UEFA-App.
- Pokalfoto: [2005 Champions League trophy in Anfield museum.jpg](https://commons.wikimedia.org/wiki/File:2005_Champions_League_trophy_in_Anfield_museum.jpg), Jprw, CC0 1.0. Historische Aufnahme, keine Behauptung über den Pokal der aktuellen Saison. Es wird per CSS in die Oberfläche eingebettet.
