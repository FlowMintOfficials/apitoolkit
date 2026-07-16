# QA API Toolkit

A fast, **client-side** toolkit for API testing chores — eleven tools in one page. No backend, no build step. Everything runs in your browser (only the Status Checker makes network calls). Open `index.html` (or deploy the folder to any static host / GitHub Pages) and go.

Switch tools from the sidebar, or press **Alt+1…9**. Your last tool and theme are remembered.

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

### 4. JSON Schema Validator
Validate a JSON payload against a JSON Schema (a practical draft-07 subset: `type`, `required`, `properties`, `additionalProperties`, `items`, `enum`/`const`, numeric and string bounds, `pattern`, `format`, `uniqueItems`, and `allOf`/`anyOf`/`oneOf`/`not`). Errors are listed by path.

### 5. Status & Latency Checker
Paste a list of endpoints (one per line, optional `METHOD` prefix) and get status codes + response times, run with a concurrency cap and configurable timeout. *This is the only tool that makes network requests; cross-origin targets without CORS headers may report as blocked, but timing is still measured.*

### 6. JWT Decoder
Decode a JWT's header and claims locally (nothing is sent anywhere). Interprets `exp`/`iat`/`nbf` and flags expired / not-yet-valid tokens. Signature is **not** verified.

### 7. Timestamp Converter
Convert epoch seconds/milliseconds or an ISO date into every common format (epoch, ISO, UTC, local, relative, day of week).

### 8. Encoder / Decoder
Base64, Base64URL, URL-component, and HTML entity encoding/decoding — all UTF-8 safe and reversible.

### 9. JSON ⇄ YAML
Convert between JSON and YAML in both directions. Handy for config files and API fixtures. (Block-style YAML subset — no anchors/aliases/tags.)

### 10. JSONPath Tester
Query a JSON document with JSONPath. Supports `$`, `.child`, `['child']`, `[n]` (incl. negative), `[*]`, `..` (recursive descent), and `[?(@.key OP value)]` filters (`== != < <= > >=`).

### 11. Mock Data Generator
Write a JSON template with `{{tokens}}` and generate up to 1000 rows. Tokens include `uuid`, `index`, `int:1-100`, `float:0-1`, `bool`, `name`, `email`, `phone`, `city`, `country`, `company`, `date`, `datetime`, `pick:a|b|c`, and more. A value that is exactly one token adopts that token's native type (e.g. `"{{int:1-100}}"` → a number).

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
├── index.html        # UI shell + eleven tool panels
├── styles.css        # glass UI, animated aurora bg, dark (default) + light theme
└── js/
    ├── app.js        # tab routing, theme, shortcuts, copy/clear, wiring
    ├── curlToCode.js # curl parser + language generators
    ├── jsonDiff.js   # deep JSON diff
    ├── assertions.js # response flattener + assertion generators
    ├── schema.js     # JSON Schema validator (draft-07 subset)
    ├── batch.js      # status/latency batch checker
    ├── jwt.js        # JWT decoder
    ├── timestamp.js  # epoch/date converter
    ├── encoder.js    # base64 / url / html encode-decode
    ├── yaml.js       # JSON ⇄ YAML converter
    ├── jsonpath.js   # JSONPath evaluator
    └── mock.js       # template-based mock data generator
```

## Privacy
Everything runs locally in the browser. The only tool that makes network requests is the Status & Latency Checker. Nothing is stored beyond your theme preference (`localStorage`).
