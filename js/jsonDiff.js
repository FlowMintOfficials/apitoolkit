/**
 * Deep JSON diff. Produces a flat list of changes with dot/bracket paths.
 * Change kinds: 'add' (present only in right), 'del' (only in left), 'chg' (value changed).
 */

function typeOf(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  return typeof v;
}

function fmt(v) {
  if (typeof v === 'string') return JSON.stringify(v);
  if (v === undefined) return 'undefined';
  if (v === null) return 'null';
  if (typeof v === 'object') return Array.isArray(v) ? `[…${v.length}]` : '{…}';
  return String(v);
}

function joinPath(base, key, isIndex) {
  if (base === '') return isIndex ? `[${key}]` : String(key);
  return isIndex ? `${base}[${key}]` : `${base}.${key}`;
}

/** Sort a copy of an array by a stable JSON key so order is ignored. */
function normalizeArray(arr) {
  return [...arr].sort((a, b) => {
    const ka = JSON.stringify(a);
    const kb = JSON.stringify(b);
    return ka < kb ? -1 : ka > kb ? 1 : 0;
  });
}

export function diff(left, right, { ignoreArrayOrder = false } = {}) {
  const changes = [];

  function walk(a, b, path) {
    const ta = typeOf(a);
    const tb = typeOf(b);

    if (ta !== tb) {
      changes.push({ kind: 'chg', path, oldVal: fmt(a), newVal: fmt(b), note: `${ta} → ${tb}` });
      return;
    }

    if (ta === 'object') {
      const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
      for (const key of keys) {
        const inA = Object.prototype.hasOwnProperty.call(a, key);
        const inB = Object.prototype.hasOwnProperty.call(b, key);
        const p = joinPath(path, key, false);
        if (inA && !inB) changes.push({ kind: 'del', path: p, oldVal: fmt(a[key]) });
        else if (!inA && inB) changes.push({ kind: 'add', path: p, newVal: fmt(b[key]) });
        else walk(a[key], b[key], p);
      }
      return;
    }

    if (ta === 'array') {
      let aa = a, bb = b;
      if (ignoreArrayOrder) { aa = normalizeArray(a); bb = normalizeArray(b); }
      const len = Math.max(aa.length, bb.length);
      for (let idx = 0; idx < len; idx++) {
        const p = joinPath(path, idx, true);
        if (idx >= aa.length) changes.push({ kind: 'add', path: p, newVal: fmt(bb[idx]) });
        else if (idx >= bb.length) changes.push({ kind: 'del', path: p, oldVal: fmt(aa[idx]) });
        else walk(aa[idx], bb[idx], p);
      }
      return;
    }

    // primitives
    if (a !== b) changes.push({ kind: 'chg', path, oldVal: fmt(a), newVal: fmt(b) });
  }

  walk(left, right, '');
  return changes;
}

export const DIFF_SAMPLE = {
  left: `{
  "id": 42,
  "name": "Ada Lovelace",
  "active": true,
  "roles": ["admin", "user"],
  "profile": { "age": 36, "city": "London" }
}`,
  right: `{
  "id": 42,
  "name": "Ada L.",
  "active": false,
  "roles": ["user", "admin", "auditor"],
  "profile": { "age": 36, "country": "UK" }
}`,
};
