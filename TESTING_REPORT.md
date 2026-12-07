# Testing Report

**Project:** Retail Product Demand Estimation & Stockout Risk Prediction  
**Date:** 2026-12-03  
**Environment:** Windows, Python 3.14 (`py -3.14`), MySQL 8.0 on `127.0.0.1:3307`, database `retail_demand_db`  
**Application URL:** `http://127.0.0.1:8000`

All commands below were run from the project root unless stated otherwise. Credentials are read from the local `.env`; no credential values appear in this report.

---

## 1. Baseline verification (before adding features)

The recreated application was first verified against the original behavior:

| Check | Result |
|---|---|
| `py -3.14 backend/import_history.py --check-only` | Connected to MySQL; target database exists; application tables present. |
| `py -3.14 backend/import_history.py` | Imported **2,193 products** and **30,548 weekly demand rows**. |
| `py -3.14 backend/test_backend.py` | All 8 original checks passed. |
| `py -3.14 tests/verify_equivalence.py` | All 3 prediction scenarios matched the original baselines. |
| `py -3.14 tests/verify_database.py` | MySQL history identical to CSV; successful save verified; simulated write failure rolled back with HTTP 503. |

The baseline prediction for:

```json
{"stock_code":"22085","forecast_week":"2011-12-05","is_holiday":false,"stock_on_hand":45.0,"avg_temperature":5.2,"total_rainfall":15.0,"rainy_days":2.0}
```

returned `predicted_demand = 9.6`, `rolling_mean_4 = 5.5`, `raw_model_delta = 4.09`, `weeks_of_cover = 4.69`, and `risk_level = LOW`. These values remain unchanged after the feature additions.

---

## 2. Regression tests after the feature additions

### 2.1 Backend and model tests

```powershell
py -3.14 backend/test_backend.py
```

**Result:** `exit=0` â€” all 8 checks passed:

- Health endpoint and 26-feature model metadata
- Product list and search
- Product history and defaults
- Prediction with actual stock
- Prediction with assumed stock
- Unknown product history â†’ 404
- Unknown product prediction â†’ 404

### 2.2 Prediction equivalence

```powershell
py -3.14 tests/verify_equivalence.py
```

**Result:** `exit=0`

```text
api-sample-no-overrides: OK | demand=9.6 cover=4.69 risk=LOW
frontend-equivalent-assumed-stock: OK | demand=9.6 cover=0.84 risk=HIGH
assumed-stock-no-scenario: OK | demand=9.6 cover=0.84 risk=HIGH
Prediction equivalence verified: no behavior drift detected.
```

This confirms the model artifacts, feature order, prediction rule, rounding, assumptions, and risk thresholds were not altered.

### 2.3 Database verification

```powershell
py -3.14 tests/verify_database.py
```

**Result:** `exit=0`

```text
Database connection OK: mysql (127.0.0.1:3307/retail_demand_db)
CSV/MySQL history is identical after normalization.
Verified 30548 history records and 2193 products.
Prediction history saved correctly with request/response JSON.
Failed history write rolled back and returned HTTP 503.
Database verification completed successfully.
```

### 2.4 New prediction-history API verification

```powershell
py -3.14 tests/verify_history_api.py
```

**Result:** `exit=0`

Verified:

- A successful prediction writes exactly one history row.
- `/api/history` returns the new record first (newest-first ordering).
- `page` / `page_size` metadata is consistent; `page_size` is bounded 1â€“100.
- A page beyond the last page returns an empty `items` array with the correct total.
- `/api/history/{id}` returns the exact stored `request_json` and `response_json`.
- Missing IDs return **404**.
- `page=0`, `page_size=0`, and `page_size=101` return **422**.
- An unknown product returns **404** and creates no history row.
- A simulated history-write failure returns **503** and leaves the row count unchanged.
- Failed predictions never appear in history.

### 2.5 Static checks

```powershell
node --check <each frontend/js/*.js as an ES module>
```

**Result:** all 9 modules parsed successfully: `api`, `app`, `charts`, `forecast`, `graph`, `history`, `icons`, `products`, `results`.

Backend import check confirmed the route table contains:

```text
/openapi.json, /docs, /docs/oauth2-redirect, /redoc,
/api/health, /api/products, /api/products/{stock_code}/history,
/api/predict, /api/history, /api/history/{prediction_id}, /
```

### 2.6 UI redesign static checks

The executive-portal redesign was verified after the functional tests:

| Check | Result |
|---|---|
| JavaScript syntax | All 9 ES modules parsed with `node --check` after the redesign (`api`, `app`, `charts`, `forecast`, `graph`, `history`, `icons`, `products`, `results`). |
| Class coverage | A script compared every literal `class="..."` token in `index.html` and `frontend/js/*.js` against `style.css`: all real classes are defined (the only unmatched tokens were template-expression fragments, not CSS classes). |
| Colour tokens | `body` background computed to `rgb(250, 246, 240)`; sticky header computed to `rgb(74, 14, 23)`; active step border computed to `rgb(120, 18, 38)`; cards computed to `rgb(255, 255, 255)`. |
| Typography | `document.fonts.check('16px "Plus Jakarta Sans"')` returned `true`; body font resolved to `"Plus Jakarta Sans", system-ui, -apple-system, sans-serif`. |
| Chart palette | No dark-theme chart colours (`#38bdf8`, `#818cf8`, `#0f1523`, `#a5b4fc`, `#64748b`, `#f59e0b`) remain in `frontend/`. |
| Header layout | At a 1000 px viewport the header is one 68 px row (brand 445 px, badges 30 px high); below 900 px it stacks vertically. |

---

## 3. Browser UI verification

Performed against `http://127.0.0.1:8000` in the in-app Chromium browser. Console errors were checked after each flow; none were reported.

### 3.1 Original workflow preserved

| Step | Observed result |
|---|---|
| Initial load | Health badge live; no console errors. |
| Search `22085` | Dropdown returned `22085 PAPER CHAIN KIT SKULLS`; quick-pick chip also present. |
| Select product | Forecast form opened at Step 2 with defaults: week `2011-12-05`, prefill values available. |
| Enter stock `45`, run forecast | Results showed projected demand `9.6`, 4-week average `5.5`, trend `Increasing (+74.5%)`, coverage `4.69 weeks`, risk `LOW`, and 16 calculated inputs. |
| Results chart | Existing chart host rendered the SVG trajectory and legend. |
| Modify Forecast Inputs | Returned to Step 2. |
| Select Another Product | Reset to Step 1. |

### 3.2 Graph view

| Check | Observed result |
|---|---|
| Click **View Graph** | URL changed to `#/graph`; main view hidden; graph view visible. |
| Data reuse | The network log contained exactly **1** `POST /api/predict` before and after opening the graph. No second prediction call. |
| Chart content | Large chart rendered with **11** hover points (12 recent weeks when available, plus forecast). |
| Context metrics | Projected demand `9.6`, 4-week average `5.5`, trend `Increasing (+74.5%)`, stock `45 Actual`, coverage `4.69 weeks`, risk `LOW`. |
| **Back to Results** | Returned to `#/`; results and `9.6` demand remained; still exactly **1** `POST /api/predict`. |
| Direct `#/graph` with no prediction | Showed â€œNo active prediction to graphâ€ with **Start a Demonstration** and **Back to Forecaster**. |
| Start a Demonstration | Returned to the main workspace. |

### 3.3 Prediction history list

| Check | Observed result |
|---|---|
| Header **Prediction History** | Opened `#/history`; header link marked active; main view hidden. |
| Data source | Rows came from MySQL through `GET /api/history`; no hardcoded records. |
| Ordering | Newest record appeared first (`#8` at the time of the test, then later records). |
| Row contents | ID, saved timestamp, trend badge, risk tag, stock code, description, forecast week, predicted demand, stock source, weeks of cover, model, and input summary. |
| Loading state | A visible â€œLoading prediction historyâ€¦â€ card appeared while the request was pending. |
| Empty state | Simulated an empty API page; rendered â€œNo prediction history yetâ€ with **Start a Demonstration**. |
| Error state | Simulated a network failure; rendered â€œPrediction history could not be loadedâ€, the error text, and **Retry**. |
| Retry | Restored the real request and rendered the list again. |

### 3.4 Pagination

With 13 real saved predictions (10 per page):

| Check | Observed result |
|---|---|
| Page 1 | 10 items; â€œPage 1 of 2 â€¢ 13 saved predictionsâ€; Previous disabled. |
| Next | Page 2 showed the remaining 3 items; Next disabled. |
| Previous | Returned to page 1 with 10 items. |
| Refresh | Re-fetched from MySQL and preserved pagination metadata. |

### 3.5 History detail

| Check | Observed result |
|---|---|
| **View Details** | Navigated to `#/history/8` without reloading the page. |
| Summary | Prediction ID, product, forecast week, predicted demand, risk, coverage, stock, and stock assumption. |
| Stored inputs | Full submitted configuration table, including optional fields shown as â€œNot supplied (model default)â€. |
| Stored outputs | Demand, rolling mean, raw delta, trend, risk, coverage, thresholds, model, and trained-model flag. |
| Additional detail | Risk assessment narrative, coverage formula, model assumptions, 16 calculated model inputs, and raw request/response JSON in collapsible blocks. |
| **Back to History** | Returned to `#/history` with the loaded list. |
| Browser Back | Returned to the list without errors. |
| Direct URL after reload | `http://127.0.0.1:8000/#/history/8` loaded the detail correctly. |
| Missing record | `#/history/999999999` showed â€œPrediction history record '999999999' was not found.â€ with **Retry**. |

### 3.6 Saved-prediction behavior

| Scenario | Observed result |
|---|---|
| Successful forecast | Appeared in history immediately after the next history visit/refresh. |
| Invalid product forecast | Returned 404; no history row added. |
| Simulated save failure | Returned 503; no history row added. |

### 3.7 Executive theme redesign pass

The full browser flow was re-run after replacing the dark theme with the burgundy/cream executive portal. No hardcoded demo products or forecast values were introduced.

| Check | Observed result |
|---|---|
| Visual tokens | Cream page canvas, burgundy sticky header, white cards, burgundy primary buttons, and burgundy/cream chart confirmed through computed styles. |
| Fonts | Plus Jakarta Sans loaded and used for UI text; JetBrains Mono used for numeric values and codes. |
| Main workspace | Search `22085` returned the live catalog row; selecting it opened the Step 2 form with defaults (`2011-12-05`, prefill `8`). |
| Forecast | Entering stock `45` and running the forecast produced demand `9.6`, 4-week average `5.5`, coverage `4.69` weeks, risk `LOW`, 16 calculated inputs, and an 11-point chart. Network log: exactly **1** `POST /api/predict`. |
| Graph View | `#/graph` showed 6 context cards and 11 chart points with the same `9.6 units`; network log still showed exactly **1** `POST /api/predict`. |
| Back to Results | Returned to the main view with the result still at `9.6` and no additional prediction request. |
| History list | `#/history` loaded live MySQL rows newest first (`#23` first), â€œPage 1 of 3 â€¢ 23 saved predictionsâ€, Previous disabled, Next enabled, no console errors. |
| Pagination | Page 2 showed IDs `#13`â€“`#4`; page 3 showed `#3`â€“`#1` with Next disabled. |
| Detail | `#/history/23` showed 8 summary cards, 2 stored-configuration tables, 2 raw JSON blocks, and the stored `9.6 units` demand. |
| Direct URLs | `#/history/23` loaded directly after navigation; `#/history/999999` showed the expected error card with Retry (the only console entry was the expected 404); `#/graph` with no prediction showed the empty graph state. |
| Responsive header | After tightening the header tokens, the header rendered as one 68 px row at 1000 px and collapses to a column below 900 px. |
| Product overview | After selecting `22085`, the overview rendered a full-width header (code pill, â€œSelected productâ€, product name, plain-English helper line, suggested-stock card) above six white stat tiles in a 3-column grid. Labels were â€œAverage weekly salesâ€, â€œSales last weekâ€, â€œPrice per unitâ€, â€œOrders last weekâ€, â€œSales historyâ€, and â€œLatest sales weekâ€, each with a short explainer. No horizontal overflow; all values matched the API summary. |

All four automated suites were re-run after the redesign and remained green: `backend/test_backend.py`, `tests/verify_equivalence.py`, `tests/verify_database.py`, and `tests/verify_history_api.py` (all `exit=0`).

---

## 4. Notes and limitations

- Tests created real audit rows in `prediction_history` because history is append-only by design. These rows are genuine successful predictions, not fixtures or hardcoded data.
- The browser error/empty states were exercised by temporarily overriding `window.fetch` in the test page; the real API error and empty paths were also verified directly through `TestClient`.
- The local `.env` is required to run the application and is excluded from source control. `.env.example` contains placeholders only.
- No deployment was performed, per the task scope.
- Python 3.15 on this machine crashes on `import pandas` with an access violation; all commands were run with Python 3.14, which is supported by the project dependencies.

## 5. Reproduce the checks

```powershell
py -3.14 backend/import_history.py --check-only
py -3.14 backend/import_history.py
py -3.14 backend/test_backend.py
py -3.14 tests/verify_equivalence.py
py -3.14 tests/verify_database.py
py -3.14 tests/verify_history_api.py
```

Then start the app:

```powershell
cd backend
py -3.14 -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Open `http://127.0.0.1:8000` and follow the manual checklist in `README.md`.
