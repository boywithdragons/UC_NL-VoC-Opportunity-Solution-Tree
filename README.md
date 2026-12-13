# Urban Company — VoC Opportunity Solution Tree (Continuous Discovery)

A production-ready continuous discovery app that collects customer feedback across channels, extracts structured Opportunity Solution Tree (OST) signals with Google Gemini, syncs results to Google Sheets using quota-safe batch writes, and visualizes insights in a React + Vite dashboard.

## 1) Overview & Architecture

```text
Apify Actors (Reddit, YouTube, Google Play, App Store)
        +
Bundled Internal Docs (FY25/FY26 excerpts + product briefs)
                        |
                        v
          scripts/run_discovery.mjs (orchestrator)
                        |
                        v
            Gemini 3.5 Flash Lite (structured extraction)
          + canonical problem themes for cross-channel OST grouping
          + silent-churn tagging (3-4 star nuanced reviews)
                        |
                        v
       Google Sheets (single batchUpdate per run)
       - raw_voc
       - ai_signals
       - opportunity_matrix
                        |
                        v
    Frontend (React + Vite)
    - reads public gviz JSON for sheet views (no write quota)
    - renders dashboard + Discovery Q&A synthesis
```

### Key design choices
- **Gemini-only LLM path** for extraction and client-side Q&A synthesis support.
- **Canonical problem themes** so signals from Reddit, app stores, and internal docs aggregate into one Opportunity Solution Tree.
- **Batch Sheets writes** via `spreadsheets.values.batchUpdate` to avoid per-row write pressure.
- **Read-only frontend sheet reads** via gviz endpoints to avoid browser write quota usage.
- **Resilient collection** — Apify actors first, with Apple RSS / `google-play-scraper` fallbacks if an actor schema changes.
- **Bundled internal docs** load instantly with no external API dependency.

The Gemini model can be overridden with the `GEMINI_MODEL` repository variable or the `gemini_model` input on manual workflow runs.

---

## 2) Step-by-Step Setup & Usage Guide

### Prerequisites
- Node.js 22+
- npm
- A Google Cloud service account with access to your target Google Sheet
- Apify account/token (for live collection)
- Gemini API key

### A. Clone and install
```bash
git clone <your-repo-url>
cd voc-ost-engine
npm install
```

### B. Configure environment variables
1. Copy `.env.example` to `.env.local` (or use your shell env manager).
2. Fill only required values:

```bash
APIFY_TOKEN=...
GEMINI_API_KEY=...
GOOGLE_SHEET_ID=...
GOOGLE_SERVICE_ACCOUNT_JSON='{ ... }'
```

3. Optional frontend vars:
- `VITE_GOOGLE_SHEET_URL`
- `VITE_GOOGLE_SHEET_ID`
- `VITE_GITHUB_OWNER`
- `VITE_GITHUB_REPO`
- `VITE_GITHUB_WORKFLOW=sync-voc.yml`

> Never commit secrets. `.gitignore` already excludes `.env*` except `.env.example`.

### C. Configure Google Sheet tabs/headers
Create (or use) a Google Sheet and ensure these tabs exist:

**`raw_voc`**
`voc_id, source_channel, source_url, author_hash, published_at, ingested_at, raw_text, service_category, journey_stage`

**`ai_signals`**
`signal_id, voc_id, recurring_problem, blocked_jtbd, severity_score, channel_weight, evidence_weight, target_metric, extracted_quote, processed_at, service_category, journey_stage, silent_churn`

**`opportunity_matrix`**
`opp_id, opportunity_title, recurring_problem_summary, blocked_jtbd, channels_present, channel_count, weighted_evidence_score, avg_severity, target_business_metric, estimated_metric_lift, testable_hypothesis, confidence_level, priority_rank_score, latest_evidence_date, sample_quotes_json`

Also share the sheet for read access (`Anyone with the link can view`) if you want public gviz reads in UI.

### D. Run locally (dashboard)
```bash
npm run dev
```
Open the local URL shown by Vite.

### E. Run discovery pipeline locally
```bash
npm run pipeline:run
```
Optional collection-only dry run:
```bash
npm run pipeline:collect
```

### F. Use “Pre-loaded Data” vs “Live Apify Sheet”
- **Pre-loaded Data** button in UI loads bundled/default preloaded dataset context for baseline analysis.
- **Live Apify Sheet** flow uses data produced by pipeline runs and written to the Live sheet tabs.
- In the app header/action area:
  - **Connect Google Sheet** opens masked input modal (copy protection enabled in UI field behavior).
  - **Open Google Sheet** opens the configured/default sheet in a new tab.

### G. Run Live Discovery via GitHub Actions
1. Push this repository to GitHub.
2. In repository settings, add secrets:
   - `APIFY_TOKEN`
   - `GOOGLE_SHEET_ID`
   - `GOOGLE_SERVICE_ACCOUNT_JSON`
   - `GEMINI_API_KEY`
3. Optional repo variables:
   - `YOUTUBE_VIDEO_URLS` (comma-separated)
   - `GEMINI_MODEL` (defaults to `gemini-3.5-flash-lite`)
   - `APIFY_MAX_ITEMS_PER_SOURCE` (defaults to 60)
4. Go to **Actions → Sync VoC Discovery (Apify + Gemini + Sheets)**.
5. Click **Run workflow** (optionally set `lookback_days` and `gemini_model`).
6. After completion, refresh dashboard data.

### H. Use the 8-question Discovery Q&A tab
1. Open the **Discovery Q&A** tab.
2. Answers are precomputed by Gemini during the sync run and stored in the snapshot (`discovery_qa`), so the tab renders grounded answers with citations immediately.
3. If a snapshot has no precomputed answers, click **Generate answers** for an offline heuristic synthesis from the loaded dataset.

---

## 3) Bias Mitigation & Analytical Methodology

### Bias controls
- **Negativity bias control:** insights separate structural repeat-booking friction from one-off severe incidents.
- **Silent churn detection:** reviews with rating 3–4 that imply “good service but did not rebook/unlikely to repeat” are tagged as `silent_churn`.
- **Evidence grounding:** generated insights prioritize explicit quotes/snippets over inferred claims.

### Structured extraction fields (Gemini output contract)
Each extracted signal maps to:
- `problem`
- `jtbd`
- `severity` (1–5)
- `target_metric`
- `journey_stage`
- `service_category`
- `verbatim_quote`
- plus `silent_churn` flag

### Opportunity Priority Score formula
`Priority Score = (Weighted Evidence × 0.35) + (Avg Severity × 20 × 0.30) + (Channel Breadth Bonus × 0.20) + (Confidence Multiplier × 0.15)`

Where:
- Channel Breadth Bonus: 1 channel = 10, 2 = 30, 3 = 45, 4 = 60
- Confidence Multiplier: High = 100, Medium = 65, Low = 35
- Confidence rule: High if signals ≥ 4 and channels ≥ 3; Medium if signals ≥ 2 and channels ≥ 2; else Low

---

## 4) Troubleshooting & Quota Protection

### Common issues
- **No Reddit/YouTube/Play/App Store records:** verify `APIFY_TOKEN`, actor availability, and input constraints (especially YouTube URLs).
- **Gemini extraction errors:** verify `GEMINI_API_KEY` and model access.
- **Sheets write failures:** verify service account has edit access and `GOOGLE_SHEET_ID` is correct.
- **UI shows stale data:** click refresh/reload actions or rerun workflow and wait for commit.
- **GitHub Pages shows a blank screen despite a successful deploy:** in repository Settings → Pages, set the build and deployment source to **GitHub Actions**. The workflow token cannot change this repository setting; after setting it, rerun the deploy workflow on `main`.
- **Live deployment branch:** GitHub Pages deploys from `main`; every push to `main` (including scheduled snapshot commits) rebuilds and republishes the site.

### Google Sheets quota protection
- Pipeline writes use a **single** `spreadsheets.values.batchUpdate` call per run (not row-by-row writes).
- Dashboard reads use **gviz/JSON public endpoint** reads for sheet views, so normal browsing does **not** consume write quota.
- Use exponential backoff in read helpers to reduce transient `429`/rate-limit failures.

### Operational recommendation
- Run scheduled sync (e.g., weekly) and ad-hoc live runs only when needed.
- Keep batch payloads consolidated and avoid unnecessary repeated manual runs.

---

## 5) Scripts
- `npm run dev` — start Vite dev server
- `npm run build` — production build
- `npm run preview` — preview built app
- `npm run pipeline:run` — run full discovery pipeline
- `npm run pipeline:collect` — collect only (no write sync step in collector mode behavior)
- `npm run generate:insights` — generate deterministic insight artifacts (legacy utility)

---

## 6) Security Notes
- Do not place secrets in frontend env vars except intentionally public-safe values.
- Keep service account JSON only in server/CI secret stores.
- The app UI masks sheet/key entry fields and disables copy interactions in the connect modal input.

---

## License
Internal/project use as configured by repository owner.
