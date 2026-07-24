/**
 * Status / latency batch checker.
 * Sends a real request per line and reports status + response time.
 *
 * NOTE: this is the one tool that touches the network. Browser CORS rules
 * mean cross-origin responses are often "opaque" (status shows as 0/blocked)
 * unless the target sends CORS headers. Timing is still measured.
 */

/** Parse lines like "GET https://x", "https://x", or "POST https://x". */
export function parseTargets(text) {
  const out = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const m = line.match(/^([A-Z]+)\s+(\S+)$/i);
    if (m && /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)$/i.test(m[1])) {
      out.push({ method: m[1].toUpperCase(), url: m[2] });
    } else {
      out.push({ method: 'GET', url: line });
    }
  }
  return out;
}

async function checkOne({ method, url }, timeoutMs) {
  // Mixed content: an HTTPS page (e.g. GitHub Pages) cannot call http:// URLs.
  if (typeof location !== 'undefined' && location.protocol === 'https:' && /^http:\/\//i.test(url)) {
    return { method, url, status: 0, ok: false, ms: 0, error: 'blocked: mixed content (http on https page)' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const start = performance.now();
  try {
    const res = await fetch(url, { method, signal: controller.signal, redirect: 'follow' });
    const ms = Math.round(performance.now() - start);
    clearTimeout(timer);
    return { method, url, status: res.status, ok: res.ok, ms, type: res.type };
  } catch (e) {
    const ms = Math.round(performance.now() - start);
    clearTimeout(timer);
    const aborted = e.name === 'AbortError';
    return { method, url, status: 0, ok: false, ms, error: aborted ? 'timeout' : (e.message || 'network/CORS blocked') };
  }
}

/** Run all checks with a small concurrency cap; onResult streams each result. */
export async function runBatch(targets, { timeoutMs = 10000, concurrency = 5, onResult } = {}) {
  const results = new Array(targets.length);
  let cursor = 0;

  async function worker() {
    while (cursor < targets.length) {
      const i = cursor++;
      const r = await checkOne(targets[i], timeoutMs);
      results[i] = r;
      onResult?.(r, i);
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, targets.length) }, worker);
  await Promise.all(workers);
  return results;
}

export const BATCH_SAMPLE =
  `GET https://jsonplaceholder.typicode.com/todos/1
GET https://jsonplaceholder.typicode.com/users
GET https://httpstat.us/404
GET https://httpstat.us/500`;
