# Approach Plate Trainer

A static, single-page trainer for reading and briefing FAA instrument approach charts.

- **Brief**: click any part of a plate for an explanation.
- **Learn**: step-by-step lessons for each approach type (ILS, LOC, back course, LDA, VOR, VOR/DME, NDB, RNAV LPV/LP/LNAV, circling-only).
- **Scenarios**: animated Piper Archer decision scenarios (land or go around, minimums, equipment, entries, missed approaches, planning) with scoring.
- **Load a chart**: add your own chart image or PDF and enter its data.

The 17 sample charts are fictional and are **not for navigation**.

Everything is in `index.html`; it loads fonts from Google Fonts and pdf.js from cdnjs on demand. Data you add is stored in your browser's localStorage.

Automatic chart reading (Claude extracting data from an uploaded plate) only works when the page is opened as a claude.ai artifact; on this static site, enter chart data by hand on the Load a chart tab.
