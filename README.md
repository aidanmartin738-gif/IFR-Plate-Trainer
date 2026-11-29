# Approach Plate Trainer

A static, single-page trainer for reading and briefing FAA instrument approach charts.

- **Brief**: click any part of a plate for an explanation.
- **Learn**: step-by-step lessons for each approach type (ILS, LOC, back course, LDA, VOR, VOR/DME, NDB, RNAV LPV/LP/LNAV, circling-only).
- **Scenarios**: animated Piper Archer decision scenarios (land or go around, minimums, equipment, entries, missed approaches, planning) with scoring.
- **Load a chart**: add your own chart image or PDF and enter its data.

The 17 sample charts are fictional and are **not for navigation**.

Everything is in `index.html`; it loads fonts from Google Fonts and pdf.js from cdnjs on demand. Data you add is stored in your browser's localStorage.

Use the **IFR Tools** dropdown in the header to switch between the trainer and the Chart Decoder.

## Chart Decoder (`/decoder/`)

`decoder/` is a copy of the Chart Decoder page from the separate `chart-decoder` project, served at `/decoder/`. Its decode and ask requests go to the Chart Decoder app's own API (`https://chart-decoder-wwl3w.ondigitalocean.app/api`), which allows this site through its `ALLOWED_ORIGINS` setting. After changing the decoder project, run `scripts/sync-decoder.sh`, then commit and redeploy this site.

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
