import { parseCurl, generate, CURL_SAMPLE } from './curlToCode.js';
import { diff, DIFF_SAMPLE } from './jsonDiff.js';
import { flatten, generateAssertions, ASSERT_SAMPLE } from './assertions.js';
import { validate, SCHEMA_SAMPLE } from './schema.js';
import { parseTargets, runBatch, BATCH_SAMPLE } from './batch.js';
import { decodeJwt, JWT_SAMPLE } from './jwt.js';
import { convert, nowSnapshot } from './timestamp.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

/* ------------------------- theme ------------------------- */
(function theme() {
  const KEY = 'qa-toolkit-theme';
  const saved = localStorage.getItem(KEY);
  if (saved) document.documentElement.setAttribute('data-theme', saved);
  $('#themeToggle').addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme');
    const next = cur === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem(KEY, next);
  });
})();

/* ------------------------- toast ------------------------- */
let toastTimer;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), 1600);
}

/* ------------------------- tabs ------------------------- */
(function tabs() {
  $$('.nav__item').forEach((tab) => {
    tab.addEventListener('click', () => {
      $$('.nav__item').forEach((t) => {
        t.classList.remove('is-active');
        t.setAttribute('aria-selected', 'false');
      });
      tab.classList.add('is-active');
      tab.setAttribute('aria-selected', 'true');
      const target = tab.dataset.tab;
      $$('.panel').forEach((p) => {
        const active = p.id === `panel-${target}`;
        p.classList.toggle('is-active', active);
        p.hidden = !active;
      });
      document.querySelector('.content')?.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });
})();

/* ------------------------- shared: clear / copy / sample ------------------------- */
$$('[data-clear]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const el = $('#' + btn.dataset.clear);
    if (el) { el.value = ''; el.dispatchEvent(new Event('input')); }
  });
});

$$('[data-copy]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const el = $('#' + btn.dataset.copy);
    const text = el ? el.textContent : '';
    if (!text || text.startsWith('//')) { toast('Nothing to copy yet'); return; }
    try {
      await navigator.clipboard.writeText(text);
      toast('Copied to clipboard');
    } catch {
      toast('Copy failed');
    }
  });
});

const SAMPLES = {
  curl: () => { $('#curlInput').value = CURL_SAMPLE; runCurl(); },
  diff: () => {
    $('#diffLeft').value = DIFF_SAMPLE.left;
    $('#diffRight').value = DIFF_SAMPLE.right;
    runDiff();
  },
  assert: () => { $('#assertInput').value = ASSERT_SAMPLE; parseAssertFields(); },
  schema: () => {
    $('#schemaData').value = SCHEMA_SAMPLE.data;
    $('#schemaSchema').value = SCHEMA_SAMPLE.schema;
    runSchema();
  },
  batch: () => { $('#batchInput').value = BATCH_SAMPLE; },
  jwt: () => { $('#jwtInput').value = JWT_SAMPLE; runJwt(); },
};
$$('[data-sample]').forEach((btn) => {
  btn.addEventListener('click', () => SAMPLES[btn.dataset.sample]?.());
});

/* ============================================================
   Tool 1: cURL → Code
   ============================================================ */
function runCurl() {
  const input = $('#curlInput').value.trim();
  const out = $('#curlOutput');
  const err = $('#curlError');
  err.hidden = true;
  if (!input) { out.textContent = '// Output appears here'; return; }
  try {
    const req = parseCurl(input);
    out.textContent = generate(req, $('#curlLang').value);
  } catch (e) {
    err.textContent = e.message;
    err.hidden = false;
    out.textContent = '// Fix the command above to see output';
  }
}
$('#curlInput').addEventListener('input', debounce(runCurl, 250));
$('#curlLang').addEventListener('change', runCurl);

/* ============================================================
   Tool 2: JSON Diff
   ============================================================ */
function parseOrThrow(text, label) {
  try { return JSON.parse(text); }
  catch (e) { throw new Error(`${label} is not valid JSON: ${e.message}`); }
}

function runDiff() {
  const err = $('#diffError');
  const result = $('#diffResult');
  const summary = $('#diffSummary');
  err.hidden = true;
  result.innerHTML = '';
  summary.textContent = '';

  const leftText = $('#diffLeft').value.trim();
  const rightText = $('#diffRight').value.trim();
  if (!leftText || !rightText) { err.textContent = 'Paste JSON into both sides.'; err.hidden = false; return; }

  let left, right;
  try {
    left = parseOrThrow(leftText, 'Left');
    right = parseOrThrow(rightText, 'Right');
  } catch (e) {
    err.textContent = e.message;
    err.hidden = false;
    return;
  }

  const changes = diff(left, right, { ignoreArrayOrder: $('#diffIgnoreOrder').checked });
  if (!changes.length) {
    result.innerHTML = '<p class="diff-none">✓ No differences — the two payloads are equal.</p>';
    summary.textContent = 'Identical';
    return;
  }

  const counts = { add: 0, del: 0, chg: 0 };
  const frag = document.createDocumentFragment();
  for (const c of changes) {
    counts[c.kind]++;
    const row = document.createElement('div');
    row.className = 'diff-row';
    const tagLabel = { add: 'added', del: 'removed', chg: 'changed' }[c.kind];
    let vals = '';
    if (c.kind === 'add') vals = `<span class="new">${escapeHtml(c.newVal)}</span>`;
    else if (c.kind === 'del') vals = `<span class="old">${escapeHtml(c.oldVal)}</span>`;
    else vals = `<span class="old">${escapeHtml(c.oldVal)}</span> → <span class="new">${escapeHtml(c.newVal)}</span>${c.note ? ` <em>(${escapeHtml(c.note)})</em>` : ''}`;
    row.innerHTML =
      `<span class="diff-tag diff-tag--${c.kind}">${tagLabel}</span>` +
      `<span><span class="diff-path">${escapeHtml(c.path || '(root)')}</span><div class="diff-vals">${vals}</div></span>`;
    frag.appendChild(row);
  }
  result.appendChild(frag);
  summary.textContent = `${counts.add} added · ${counts.del} removed · ${counts.chg} changed`;
}
$('#diffRun').addEventListener('click', runDiff);
$('#diffIgnoreOrder').addEventListener('change', () => { if ($('#diffResult').children.length) runDiff(); });

/* ============================================================
   Tool 3: Assertion Builder
   ============================================================ */
let currentFields = [];

function parseAssertFields() {
  const err = $('#assertError');
  const container = $('#assertFields');
  err.hidden = true;
  const text = $('#assertInput').value.trim();
  if (!text) { container.innerHTML = '<p class="empty">Parse a response to list its fields.</p>'; return; }

  let data;
  try { data = JSON.parse(text); }
  catch (e) { err.textContent = `Invalid JSON: ${e.message}`; err.hidden = false; return; }

  currentFields = flatten(data);
  if (!currentFields.length) { container.innerHTML = '<p class="empty">No leaf fields found.</p>'; return; }

  const frag = document.createDocumentFragment();
  currentFields.forEach((f, i) => {
    const row = document.createElement('label');
    row.className = 'field';
    const preview = typeof f.value === 'object' ? (Array.isArray(f.value) ? '[]' : '{}') : String(f.value);
    row.innerHTML =
      `<input type="checkbox" data-field="${i}" checked />` +
      `<span class="field__path">${escapeHtml(f.path || '(root)')}</span>` +
      `<span class="field__val" title="${escapeHtml(preview)}">${escapeHtml(preview)} <span class="field__type">${f.type}</span></span>`;
    frag.appendChild(row);
  });
  container.innerHTML = '';
  container.appendChild(frag);
  toast(`${currentFields.length} fields parsed`);
}

function generateAssert() {
  const out = $('#assertOutput');
  if (!currentFields.length) { out.textContent = '// Parse a response and select fields first'; return; }
  const selected = $$('#assertFields input[type="checkbox"]:checked')
    .map((cb) => currentFields[Number(cb.dataset.field)])
    .filter(Boolean);
  out.textContent = generateAssertions(selected, $('#assertLang').value);
}
$('#assertParse').addEventListener('click', parseAssertFields);
$('#assertGen').addEventListener('click', generateAssert);
$('#assertLang').addEventListener('change', () => { if (currentFields.length) generateAssert(); });

/* ============================================================
   Tool 4: Schema Validator
   ============================================================ */
function runSchema() {
  const err = $('#schemaError');
  const result = $('#schemaResult');
  const summary = $('#schemaSummary');
  err.hidden = true;
  result.innerHTML = '';
  summary.textContent = '';

  const dataText = $('#schemaData').value.trim();
  const schemaText = $('#schemaSchema').value.trim();
  if (!dataText || !schemaText) { err.textContent = 'Provide both JSON data and a schema.'; err.hidden = false; return; }

  let data, schema;
  try { data = parseOrThrow(dataText, 'Data'); schema = parseOrThrow(schemaText, 'Schema'); }
  catch (e) { err.textContent = e.message; err.hidden = false; return; }

  let errors;
  try { errors = validate(data, schema); }
  catch (e) { err.textContent = 'Validation failed: ' + e.message; err.hidden = false; return; }

  if (!errors.length) {
    result.innerHTML = '<p class="diff-none">✓ Valid — the data matches the schema.</p>';
    summary.textContent = 'Valid';
    return;
  }

  const frag = document.createDocumentFragment();
  for (const e of errors) {
    const row = document.createElement('div');
    row.className = 'diff-row';
    row.innerHTML =
      `<span class="diff-tag diff-tag--del">error</span>` +
      `<span><span class="diff-path">${escapeHtml(e.path)}</span><div class="diff-vals">${escapeHtml(e.message)}</div></span>`;
    frag.appendChild(row);
  }
  result.appendChild(frag);
  summary.textContent = `${errors.length} error${errors.length > 1 ? 's' : ''}`;
}
$('#schemaRun').addEventListener('click', runSchema);

/* ============================================================
   Tool 5: Status & Latency Checker
   ============================================================ */
let batchRunning = false;
async function runBatchCheck() {
  if (batchRunning) return;
  const container = $('#batchResult');
  const summary = $('#batchSummary');
  const targets = parseTargets($('#batchInput').value);
  if (!targets.length) { container.innerHTML = '<p class="empty">Add at least one URL.</p>'; return; }

  batchRunning = true;
  const btn = $('#batchRun');
  btn.disabled = true;
  btn.textContent = 'Running…';
  container.innerHTML = '';
  summary.textContent = '';

  const rows = targets.map((t) => {
    const row = document.createElement('div');
    row.className = 'field';
    row.innerHTML =
      `<span class="field__type" style="color:var(--text-faint)">…</span>` +
      `<span class="field__path">${escapeHtml(t.method)} ${escapeHtml(t.url)}</span>` +
      `<span class="field__val">pending</span>`;
    container.appendChild(row);
    return row;
  });

  let ok = 0, fail = 0;
  await runBatch(targets, {
    timeoutMs: Number($('#batchTimeout').value),
    onResult: (r, i) => {
      const row = rows[i];
      const good = r.ok;
      good ? ok++ : fail++;
      const color = good ? 'var(--add)' : (r.status && r.status >= 400 ? 'var(--chg)' : 'var(--del)');
      const label = r.error ? r.error : r.status;
      row.querySelector('.field__type').textContent = good ? '✓' : '✕';
      row.querySelector('.field__type').style.color = color;
      row.querySelector('.field__val').innerHTML =
        `<span style="color:${color};font-weight:600">${escapeHtml(String(label))}</span> · ${r.ms}ms`;
    },
  });

  summary.textContent = `${ok} ok · ${fail} failed`;
  btn.disabled = false;
  btn.textContent = 'Run checks';
  batchRunning = false;
}
$('#batchRun').addEventListener('click', runBatchCheck);

/* ============================================================
   Tool 6: JWT Decoder
   ============================================================ */
function runJwt() {
  const err = $('#jwtError');
  const status = $('#jwtStatus');
  err.hidden = true;
  status.innerHTML = '';
  const token = $('#jwtInput').value.trim();
  if (!token) { $('#jwtHeader').textContent = '// header'; $('#jwtPayload').textContent = '// payload'; return; }

  let decoded;
  try { decoded = decodeJwt(token); }
  catch (e) { err.textContent = e.message; err.hidden = false; return; }

  $('#jwtHeader').textContent = JSON.stringify(decoded.header, null, 2);
  $('#jwtPayload').textContent = JSON.stringify(decoded.payload, null, 2);

  const badges = [];
  badges.push(`<span class="summary">alg: <strong>${escapeHtml(String(decoded.alg || '—'))}</strong></span>`);
  if (decoded.expired === true) badges.push(`<span class="diff-tag diff-tag--del">expired</span>`);
  else if (decoded.expired === false) badges.push(`<span class="diff-tag diff-tag--add">not expired</span>`);
  if (decoded.notYetValid) badges.push(`<span class="diff-tag diff-tag--chg">not yet valid (nbf)</span>`);
  for (const ti of decoded.timeInfo) {
    badges.push(`<span class="summary" style="margin-left:0">${escapeHtml(ti.label)}: ${escapeHtml(ti.iso)}</span>`);
  }
  status.innerHTML = badges.join('');
}
$('#jwtInput').addEventListener('input', debounce(runJwt, 200));

/* ============================================================
   Tool 7: Timestamp Converter
   ============================================================ */
const TS_ROWS = [
  ['Epoch (seconds)', 'epochSeconds'],
  ['Epoch (millis)', 'epochMillis'],
  ['ISO 8601 (UTC)', 'iso'],
  ['UTC string', 'utc'],
  ['Local', 'localeDate'],
  ['Day of week', 'dayOfWeek'],
  ['Relative', 'relative'],
];
function runTs() {
  const err = $('#tsError');
  const result = $('#tsResult');
  err.hidden = true;
  result.innerHTML = '';
  const val = $('#tsInput').value.trim();
  if (!val) return;

  let data;
  try { data = convert(val); }
  catch (e) { err.textContent = e.message; err.hidden = false; return; }

  const frag = document.createDocumentFragment();
  for (const [label, key] of TS_ROWS) {
    const row = document.createElement('div');
    row.className = 'diff-row';
    row.innerHTML =
      `<span class="diff-tag" style="color:var(--accent)">${escapeHtml(label)}</span>` +
      `<span class="diff-path">${escapeHtml(String(data[key]))}</span>`;
    frag.appendChild(row);
  }
  result.appendChild(frag);
}
$('#tsInput').addEventListener('input', debounce(runTs, 200));
$('#tsNow').addEventListener('click', () => { $('#tsInput').value = String(nowSnapshot().epochSeconds); runTs(); });

/* ------------------------- utils ------------------------- */
function debounce(fn, ms) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
