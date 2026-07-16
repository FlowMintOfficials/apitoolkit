/**
 * cURL command parser + multi-language request code generator.
 * Runs entirely in the browser. No network calls.
 */

/** Tokenize a shell-ish command, honoring quotes, escapes and line continuations. */
function tokenize(input) {
  const src = input.replace(/\\\r?\n/g, ' ').trim();
  const tokens = [];
  let i = 0;
  const n = src.length;

  while (i < n) {
    while (i < n && /\s/.test(src[i])) i++;
    if (i >= n) break;

    let token = '';
    while (i < n && !/\s/.test(src[i])) {
      const ch = src[i];
      if (ch === "'") {
        i++;
        while (i < n && src[i] !== "'") token += src[i++];
        i++; // closing quote
      } else if (ch === '"') {
        i++;
        while (i < n && src[i] !== '"') {
          if (src[i] === '\\' && i + 1 < n) {
            const next = src[i + 1];
            if (next === '"' || next === '\\' || next === '$' || next === '`') {
              token += next;
              i += 2;
              continue;
            }
          }
          token += src[i++];
        }
        i++; // closing quote
      } else if (ch === '\\' && i + 1 < n) {
        token += src[i + 1];
        i += 2;
      } else {
        token += ch;
        i++;
      }
    }
    tokens.push(token);
  }
  return tokens;
}

const DATA_FLAGS = new Set(['-d', '--data', '--data-raw', '--data-binary', '--data-ascii', '--data-urlencode']);

/** Parse a curl command into a structured request. */
export function parseCurl(input) {
  const tokens = tokenize(input);
  if (!tokens.length || !/^curl$/i.test(tokens[0])) {
    // Be lenient: allow the command without a leading "curl".
    if (!input.trim().toLowerCase().startsWith('curl')) {
      throw new Error('Not a curl command — it should start with "curl".');
    }
  }

  const req = {
    method: null,
    url: '',
    headers: {},
    dataParts: [],
    isForm: false,
    auth: null,
    json: null,
  };

  const start = /^curl$/i.test(tokens[0]) ? 1 : 0;
  for (let i = start; i < tokens.length; i++) {
    const t = tokens[i];
    const next = () => tokens[++i];

    if (t === '-X' || t === '--request') {
      req.method = (next() || 'GET').toUpperCase();
    } else if (t === '-H' || t === '--header') {
      const h = next() || '';
      const idx = h.indexOf(':');
      if (idx > -1) {
        const key = h.slice(0, idx).trim();
        const val = h.slice(idx + 1).trim();
        if (key) req.headers[key] = val;
      }
    } else if (DATA_FLAGS.has(t)) {
      req.dataParts.push(next() || '');
    } else if (t === '--json') {
      const body = next() || '';
      req.dataParts.push(body);
      req.json = body;
      if (!req.headers['Content-Type']) req.headers['Content-Type'] = 'application/json';
    } else if (t === '-F' || t === '--form') {
      req.isForm = true;
      req.dataParts.push(next() || '');
    } else if (t === '-u' || t === '--user') {
      const creds = next() || '';
      const [user, ...rest] = creds.split(':');
      req.auth = { user, pass: rest.join(':') };
    } else if (t === '-A' || t === '--user-agent') {
      req.headers['User-Agent'] = next() || '';
    } else if (t === '-b' || t === '--cookie') {
      req.headers['Cookie'] = next() || '';
    } else if (t === '-e' || t === '--referer') {
      req.headers['Referer'] = next() || '';
    } else if (t === '--url') {
      req.url = next() || '';
    } else if (
      t === '-L' || t === '--location' || t === '-k' || t === '--insecure' ||
      t === '-s' || t === '--silent' || t === '-i' || t === '--include' ||
      t === '-v' || t === '--verbose' || t === '--compressed' || t === '-g' || t === '--globoff'
    ) {
      // no-arg flags we can safely ignore for codegen
    } else if (t.startsWith('-') && t.length > 1) {
      // Unknown flag — skip its value if it clearly takes one (heuristic: next isn't a flag/url).
      const peek = tokens[i + 1];
      if (peek && !peek.startsWith('-') && !/^https?:\/\//i.test(peek)) i++;
    } else if (/^https?:\/\//i.test(t) || (!req.url && t.includes('.'))) {
      req.url = t;
    }
  }

  if (!req.url) throw new Error('No URL found in the curl command.');

  const body = req.dataParts.join('&');
  if (!req.method) req.method = body ? 'POST' : 'GET';

  // Detect JSON body if content-type says so or it parses as JSON.
  const ctKey = Object.keys(req.headers).find(k => k.toLowerCase() === 'content-type');
  const contentType = ctKey ? req.headers[ctKey] : '';
  let parsedJson = null;
  if (body && !req.isForm) {
    const looksJson = /json/i.test(contentType) || /^\s*[\[{]/.test(body);
    if (looksJson) {
      try { parsedJson = JSON.parse(body); } catch { /* keep raw */ }
    }
  }

  return {
    method: req.method,
    url: req.url,
    headers: req.headers,
    body,
    json: parsedJson,
    isForm: req.isForm,
    formParts: req.isForm ? req.dataParts : [],
    auth: req.auth,
    contentType,
  };
}

/* ------------------------- helpers ------------------------- */

const q = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const qd = (s) => `"${String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
const indentJson = (obj, pad = '') =>
  JSON.stringify(obj, null, 2).split('\n').map((l, idx) => (idx === 0 ? l : pad + l)).join('\n');
const formToObject = (parts) => {
  const o = {};
  for (const p of parts) {
    const idx = p.indexOf('=');
    if (idx > -1) o[p.slice(0, idx)] = p.slice(idx + 1);
  }
  return o;
};

/* ------------------------- generators ------------------------- */

function toPython(r) {
  const lines = ['import requests', ''];
  const hdrs = Object.entries(r.headers);
  if (hdrs.length) {
    lines.push('headers = {');
    hdrs.forEach(([k, v]) => lines.push(`    ${qd(k)}: ${qd(v)},`));
    lines.push('}');
  }
  if (r.json !== null) {
    lines.push(`payload = ${indentJson(r.json)}`);
  } else if (r.isForm) {
    lines.push(`data = ${indentJson(formToObject(r.formParts))}`);
  } else if (r.body) {
    lines.push(`data = ${qd(r.body)}`);
  }
  lines.push('');

  const args = [qd(r.url)];
  if (hdrs.length) args.push('headers=headers');
  if (r.json !== null) args.push('json=payload');
  else if (r.body) args.push('data=data');
  if (r.auth) args.push(`auth=(${qd(r.auth.user)}, ${qd(r.auth.pass)})`);

  lines.push(`response = requests.${r.method.toLowerCase()}(${args.join(', ')})`);
  lines.push('');
  lines.push('print(response.status_code)');
  lines.push('print(response.json())');
  return lines.join('\n');
}

function toPlaywright(r) {
  const lines = [
    "import { test, expect } from '@playwright/test';",
    '',
    `test('${r.method} ${urlPath(r.url)}', async ({ request }) => {`,
  ];
  const opts = [];
  if (Object.keys(r.headers).length) {
    opts.push(`    headers: ${indentJson(r.headers, '    ')},`);
  }
  if (r.json !== null) opts.push(`    data: ${indentJson(r.json, '    ')},`);
  else if (r.isForm) opts.push(`    form: ${indentJson(formToObject(r.formParts), '    ')},`);
  else if (r.body) opts.push(`    data: ${qd(r.body)},`);

  const optBlock = opts.length ? `, {\n${opts.join('\n')}\n  }` : '';
  lines.push(`  const response = await request.${r.method.toLowerCase()}(${qd(r.url)}${optBlock});`);
  lines.push('');
  lines.push('  expect(response.ok()).toBeTruthy();');
  lines.push('  const body = await response.json();');
  lines.push('  console.log(body);');
  lines.push('});');
  return lines.join('\n');
}

function toRestAssured(r) {
  const lines = [
    'import io.restassured.RestAssured;',
    'import static io.restassured.RestAssured.given;',
    'import static org.hamcrest.Matchers.*;',
    '',
    '// given()',
    'given()',
  ];
  Object.entries(r.headers).forEach(([k, v]) => lines.push(`    .header(${qd(k)}, ${qd(v)})`));
  if (r.auth) lines.push(`    .auth().preemptive().basic(${qd(r.auth.user)}, ${qd(r.auth.pass)})`);
  if (r.json !== null) {
    const jsonStr = JSON.stringify(r.json);
    lines.push(`    .body(${qd(jsonStr)})`);
  } else if (r.isForm) {
    Object.entries(formToObject(r.formParts)).forEach(([k, v]) => lines.push(`    .formParam(${qd(k)}, ${qd(v)})`));
  } else if (r.body) {
    lines.push(`    .body(${qd(r.body)})`);
  }
  lines.push('.when()');
  lines.push(`    .${r.method.toLowerCase()}(${qd(r.url)})`);
  lines.push('.then()');
  lines.push('    .statusCode(200)');
  lines.push('    .log().body();');
  return lines.join('\n');
}

function toFetch(r) {
  const opts = [`  method: ${qd(r.method)}`];
  if (Object.keys(r.headers).length) opts.push(`  headers: ${indentJson(r.headers, '  ')}`);
  if (r.json !== null) opts.push(`  body: JSON.stringify(${indentJson(r.json, '  ')})`);
  else if (r.body) opts.push(`  body: ${qd(r.body)}`);

  const lines = [
    `const response = await fetch(${qd(r.url)}, {`,
    opts.join(',\n'),
    '});',
    '',
    'console.log(response.status);',
    'console.log(await response.json());',
  ];
  return lines.join('\n');
}

function toHttpie(r) {
  const parts = ['http', r.method];
  parts.push(r.url);
  Object.entries(r.headers).forEach(([k, v]) => parts.push(`${k}:${qd(v)}`));
  if (r.auth) parts.unshift(`-a ${r.auth.user}:${r.auth.pass}`);
  let cmd = parts.join(' ');
  if (r.json && typeof r.json === 'object') {
    const fields = Object.entries(r.json)
      .map(([k, v]) => (typeof v === 'string' ? `${k}=${qd(v)}` : `${k}:=${qd(JSON.stringify(v))}`))
      .join(' ');
    cmd += ' ' + fields;
  } else if (r.body) {
    cmd += ` <<< ${qd(r.body)}`;
  }
  return cmd;
}

function toPostman(r) {
  let u;
  try { u = new URL(r.url); } catch { u = null; }
  const collection = {
    info: { name: 'Imported from cURL', schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json' },
    item: [
      {
        name: `${r.method} ${u ? u.pathname : r.url}`,
        request: {
          method: r.method,
          header: Object.entries(r.headers).map(([key, value]) => ({ key, value })),
          ...(r.body ? { body: { mode: r.isForm ? 'urlencoded' : 'raw', raw: r.body } } : {}),
          url: u
            ? { raw: r.url, protocol: u.protocol.replace(':', ''), host: u.hostname.split('.'), path: u.pathname.split('/').filter(Boolean) }
            : { raw: r.url },
        },
      },
    ],
  };
  return JSON.stringify(collection, null, 2);
}

/** Tiny helper: readable path for test titles without throwing. */
function urlPath(url) {
  try { const u = new URL(url); return u.pathname || '/'; } catch { return url; }
}

const GENERATORS = {
  python: toPython,
  playwright: toPlaywright,
  restassured: toRestAssured,
  fetch: toFetch,
  httpie: toHttpie,
  postman: toPostman,
};

export function generate(request, lang) {
  const gen = GENERATORS[lang] || toPython;
  return gen(request);
}

export const CURL_SAMPLE =
  `curl -X POST 'https://api.example.com/v1/login' \\
  -H 'Content-Type: application/json' \\
  -H 'Accept: application/json' \\
  -d '{"username": "ada@example.com", "password": "s3cret", "remember": true}'`;
