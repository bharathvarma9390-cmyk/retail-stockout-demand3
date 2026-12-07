# File Change List

This is the complete source change set for the recreated application. Paths are relative to the project root (`retail-demand-forecaster/`).

The local `.env` file is intentionally excluded: it contains this machine's MySQL credentials, is listed in `.gitignore`, and must not be committed or shared. Use `.env.example` as the template.

## Added files

| File | Purpose |
|---|---|
| `frontend/js/graph.js` | Dedicated graph layout. Renders context metrics and a large version of the existing SVG chart from the prediction already held in memory. Includes an empty state when no prediction exists. |
| `frontend/js/history.js` | Dedicated prediction-history layout. Renders loading, error/retry, empty, paginated list, and full detail views using only data returned by the API. |
| `tests/verify_history_api.py` | End-to-end verification of the new history endpoints: persistence, newest-first ordering, pagination, detail payloads, 404/422 handling, and no rows for rejected/failed predictions. |

## Modified files

| File | Change |
|---|---|
| `backend/main.py` | Added `GET /api/history` and `GET /api/history/{prediction_id}` read-only routes plus a row-to-schema mapper. Existing prediction/save behavior is untouched. |
| `backend/schemas.py` | Added `PredictionHistoryItem`, `PredictionHistoryPage`, and `PredictionHistoryDetail` Pydantic models. Existing request/response models are unchanged. |
| `backend/requirements.txt` | Declared `httpx2` for FastAPI/Starlette `TestClient` only. Runtime application code does not import it. |
| `requirements.txt` | Same test dependency declaration at the project root. |
| `frontend/index.html` | Rebuilt the shell as the executive portal layout: sticky burgundy stakeholder header, three workflow step cards, search panel, and the `#main-view` / `#graph-view` / `#history-view` containers. All element IDs and data hooks used by the JavaScript are preserved. |
| `frontend/css/style.css` | Fully replaced the dark theme with the burgundy/cream executive design system (cream canvas, white decision cards, burgundy header and actions, Plus Jakarta Sans + JetBrains Mono, risk badges, timeline chart, history and detail layouts, responsive rules). |
| `frontend/js/charts.js` | Retuned the SVG stroke, point, area, and label colours to the burgundy palette. Also made the renderer accept optional width/height/padding so Graph View can render larger, and unique SVG IDs prevent duplicate gradient/filter IDs when both views are present. Default results dimensions and all chart data, series, axes, labels, tooltips, and hover behavior are unchanged. |
| `frontend/js/api.js` | Added `fetchPredictionHistory()` and `fetchPredictionHistoryDetail()`. Existing fetch functions are unchanged. |
| `frontend/js/app.js` | Added hash-based view routing (`#/graph`, `#/history`, `#/history/{id}`), history loading/invalidation, and handlers for the new views. The original three-step workflow, search, prediction orchestration, and render sequence are preserved. |
| `frontend/js/icons.js` | Added `arrowLeft`, `chevronLeft`, and `chevronRight` inline icons used by the new views. |
| `frontend/js/products.js` | Reorganized the selected-product overview into a header plus six plain-English stat tiles. Replaced “4W Rolling Avg”, “Last Week Demand”, “Recent Orders”, “History Length”, and the cramped “Latest history week” line with “Average weekly sales”, “Sales last week”, “Orders last week”, “Sales history”, and “Latest sales week”, each with a short helper note. No data fields or calculations changed. |
| `frontend/js/results.js` | Added the **View Graph** button and bound it to `handlers.onViewGraph`. Prediction output markup is otherwise unchanged. |
| `README.md` | Documented the new layouts, endpoints, visual design tokens, setup/configuration, checks, and testing commands. |
| `TESTING_REPORT.md` | Added the UI-redesign verification pass: colour tokens, typography, responsive header, and re-run of every browser flow against the restyled pages. |

## UI redesign notes

The visual layer was replaced; the application logic was not:

- The dark analytics theme was replaced by the executive burgundy/cream portal requested from `simplified-demo.html`: cream canvas `#FAF6F0`, burgundy header `#4A0E17`, accent `#781226` / `#9E1933`, white cards, and Plus Jakarta Sans + JetBrains Mono.
- The shell now has a sticky stakeholder header, three workflow step cards, a search panel, a product summary strip, a two-column decision cockpit, a timeline chart card, collapsed advanced-input accordions, and matching Graph/History layouts.
- The product summary strip above “Configure Forecast Parameters” uses a full-width header and a tidy 3×2 grid of white stat tiles. “Latest history week” moved out of the code row into its own “Latest sales week” tile, and the suggested quantity is labelled “Suggested stock to hold · Based on recent sales”.
- No product, prediction, history, or chart value is hardcoded from the demo. Every value still comes from `/api/products`, `/api/products/{code}/history`, `/api/predict`, `/api/history`, and `/api/history/{id}`.
- All element IDs, event handlers, hash routes, state transitions, API calls, model features, thresholds, rounding, and response fields are unchanged.
- The “Back to Results” path still reuses the in-memory prediction and does not call `/api/predict` again.

## Removed files

| File | Reason |
|---|---|
| `check.out`, `check.err` | Empty scratch files from the original folder; no application code references them. |

## Preserved without modification

- `backend/forecaster.py` — feature engineering, inference, fallback, and risk thresholds.
- `backend/models.py` — products / weekly_demand / prediction_history schema.
- `backend/database.py` — MySQL connection and session handling.
- `backend/import_history.py` — CSV-to-MySQL importer.
- `backend/test_backend.py` — original API/model tests.
- `tests/verify_equivalence.py`, `tests/verify_database.py` — original regression checks.
- `sql/*.sql` — existing database schema and verification queries.
- `model/*` — trained model, metadata, and CSV artifacts (never retrained or overwritten).
- `run_app.bat`, `run_app.ps1`, `.env.example`, `.gitignore` — unchanged.

## Database impact

No schema migration is required. Both history endpoints read the existing `prediction_history` table created by `sql/02_create_tables.sql`. The existing successful-prediction write path still appends one row per forecast and returns HTTP 503 if the write fails.
