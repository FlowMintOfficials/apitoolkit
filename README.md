# QA API Toolkit

A fast, **fully client-side** toolkit for API testing chores. No backend, no build step, no data leaves your browser. Open `index.html` (or deploy the folder to any static host / GitHub Pages) and go.

## Tools

### 1. cURL → Code
Paste any `curl` command and get ready-to-run request code:
- Python (`requests`)
- Playwright (API testing)
- Java (REST Assured)
- JavaScript (`fetch`)
- HTTPie
- Postman collection (v2.1)

Handles `-X/--request`, `-H/--header`, `-d/--data*`, `--json`, `-F/--form`, `-u/--user`, cookies, referer, user-agent, line continuations and quoted values. JSON bodies are pretty-printed automatically.

### 2. JSON Diff
Compare two API responses (expected vs actual). Shows every difference by **path**, color-coded as added / removed / changed, with an optional *ignore array order* mode for order-insensitive comparisons.

### 3. Assertion Builder
Paste a JSON response, tick the fields that matter, and generate assertions for:
- Playwright (`expect`)
- REST Assured (Java)
- Python (`pytest` + `requests`)
- JavaScript (Chai)

## Run locally

```bash
# any static server works; for example:
python -m http.server 8130
# then open http://127.0.0.1:8130/
```

> ES modules require a server (opening the file directly via `file://` won't load the JS). Any static host works.

## Deploy (GitHub Pages)
Push the folder to a repo and enable Pages on the default branch / root. It's all static files — nothing to build.

## Structure
```
qa-api-toolkit/
├── index.html        # UI shell + three tool panels
├── styles.css        # AMOLED dark (default) + light theme
└── js/
    ├── app.js        # tab routing, theme, copy/clear, wiring
    ├── curlToCode.js # curl parser + language generators
    ├── jsonDiff.js   # deep JSON diff
    └── assertions.js # response flattener + assertion generators
```

## Privacy
Everything runs locally in the browser. No requests are made and nothing is stored beyond your theme preference (`localStorage`).
