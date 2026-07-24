/**
 * Timestamp / epoch converter. Accepts epoch seconds, epoch milliseconds,
 * or an ISO-8601 / parseable date string, and returns every common form.
 */

function relative(date) {
  const diff = date.getTime() - Date.now();
  const abs = Math.abs(diff);
  const units = [
    ['year', 31536000000],
    ['day', 86400000],
    ['hour', 3600000],
    ['minute', 60000],
    ['second', 1000],
  ];
  for (const [name, ms] of units) {
    if (abs >= ms || name === 'second') {
      const n = Math.round(diff / ms);
      const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
      return rtf.format(n, name);
    }
  }
  return 'now';
}

export function convert(input) {
  const raw = String(input).trim();
  if (!raw) throw new Error('Enter an epoch value or a date string.');

  let date;
  if (/^-?\d+$/.test(raw)) {
    const num = Number(raw);
    // Heuristic: >= 1e12 → milliseconds, else seconds. (1e12 ms ≈ year 2001)
    const ms = Math.abs(num) >= 1e12 ? num : num * 1000;
    date = new Date(ms);
  } else if (/^-?\d+\.\d+$/.test(raw)) {
    date = new Date(Number(raw) * 1000);
  } else {
    date = new Date(raw);
  }

  if (isNaN(date.getTime())) throw new Error('Could not parse that value as a date or epoch.');

  return {
    epochSeconds: Math.floor(date.getTime() / 1000),
    epochMillis: date.getTime(),
    iso: date.toISOString(),
    utc: date.toUTCString(),
    local: date.toString(),
    localeDate: date.toLocaleString(),
    relative: relative(date),
    dayOfWeek: date.toLocaleDateString('en-US', { weekday: 'long' }),
  };
}

export function nowSnapshot() {
  return convert(String(Math.floor(Date.now() / 1000)));
}
