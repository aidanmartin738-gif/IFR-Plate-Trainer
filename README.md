# Approach Plate Trainer

A static, single-page trainer for reading and briefing FAA instrument approach charts.

- **Brief**: click any part of a plate for an explanation.
- **Learn**: step-by-step lessons for each approach type (ILS, LOC, back course, LDA, VOR, VOR/DME, NDB, RNAV LPV/LP/LNAV, circling-only).
- **Scenarios**: animated Piper Archer decision scenarios (land or go around, minimums, equipment, entries, missed approaches, planning) with scoring.
- **Load a chart**: add your own chart image or PDF and enter its data.

The 17 sample charts are fictional and are **not for navigation**.

Everything is in `index.html`; it loads fonts from Google Fonts and pdf.js from cdnjs on demand. Data you add is stored in your browser's localStorage.

Automatic chart reading (Claude extracting data from an uploaded plate) only works when the page is opened as a claude.ai artifact; on this static site, enter chart data by hand on the Load a chart tab.

## Automatic chart reading (server)

`functions/` is a DigitalOcean Functions package (`/api/chart/read`) that sends an uploaded chart to Claude (`claude-opus-5-5`) and returns the extracted chart data. The extraction prompt lives on the server, so the key can only be used for chart reading.

App Platform environment variables (set on the `api` component):

| Variable | Purpose |
|---|---|
| `ANTHROPIC_API_KEY` | Your Claude API key (encrypted secret) |
| `ACCESS_CODE` | Code students enter before a chart is read (encrypted secret) |
| `ALLOWED_ORIGIN` | The site's URL; requests from other sites are refused |
| `READS_PER_HOUR` / `READS_PER_DAY` | Best-effort rate limits per visitor / per function instance |

The limits are held in memory and reset when the function instance restarts, so also set a monthly spend limit for the key in the Claude Console.
