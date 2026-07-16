/**
 * Pragmatic JSON ⇄ YAML converter.
 * - jsonToYaml: full, reliable block-style serializer.
 * - yamlToJson: handles common block-style YAML (mappings, sequences, nesting
 *   by indentation, quoted/plain scalars, numbers, booleans, null, and inline
 *   flow [..]/{..}). Not a full YAML 1.2 parser — no anchors/aliases/tags.
 */

/* ---------------- JSON → YAML ---------------- */

function needsQuote(str) {
  if (str === '') return true;
  if (/^[\s]|[\s]$/.test(str)) return true;
  if (/[:#\-?,\[\]{}&*!|>'"%@`]/.test(str) && /^[^\w]/.test(str)) return true;
  if (/: |:$| #/.test(str)) return true;
  if (/^(true|false|null|yes|no|on|off|~)$/i.test(str)) return true;
  if (/^[+-]?(\d|\.\d)/.test(str) && !isNaN(Number(str))) return true;
  if (/^[\[{]/.test(str)) return true;
  return false;
}

function scalarToYaml(v) {
  if (v === null) return 'null';
  if (typeof v === 'boolean') return String(v);
  if (typeof v === 'number') return String(v);
  const s = String(v);
  if (s.includes('\n')) {
    return '|-\n' + s.split('\n').map((l) => '  ' + l).join('\n');
  }
  return needsQuote(s) ? JSON.stringify(s) : s;
}

export function jsonToYaml(value, indent = 0) {
  const pad = '  '.repeat(indent);

  if (Array.isArray(value)) {
    if (value.length === 0) return '[]';
    return value
      .map((item) => {
        if (item !== null && typeof item === 'object' && Object.keys(item).length) {
          const inner = jsonToYaml(item, indent + 1);
          return `${pad}-\n${inner}`;
        }
        return `${pad}- ${scalarToYaml(item)}`;
      })
      .join('\n');
  }

  if (value !== null && typeof value === 'object') {
    const keys = Object.keys(value);
    if (keys.length === 0) return '{}';
    return keys
      .map((key) => {
        const v = value[key];
        const k = needsQuote(key) ? JSON.stringify(key) : key;
        if (v !== null && typeof v === 'object' && Object.keys(v).length) {
          return `${pad}${k}:\n${jsonToYaml(v, indent + 1)}`;
        }
        if (v !== null && typeof v === 'object') {
          return `${pad}${k}: ${Array.isArray(v) ? '[]' : '{}'}`;
        }
        return `${pad}${k}: ${scalarToYaml(v)}`;
      })
      .join('\n');
  }

  return scalarToYaml(value);
}

/* ---------------- YAML → JSON ---------------- */

function parseScalar(raw) {
  const s = raw.trim();
  if (s === '' || s === '~' || s.toLowerCase() === 'null') return null;
  if (s.toLowerCase() === 'true') return true;
  if (s.toLowerCase() === 'false') return false;
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    if (s.startsWith('"')) { try { return JSON.parse(s); } catch { return s.slice(1, -1); } }
    return s.slice(1, -1).replace(/''/g, "'");
  }
  if (s.startsWith('[') || s.startsWith('{')) {
    // Inline flow — convert to JSON leniently.
    try { return JSON.parse(flowToJson(s)); } catch { return s; }
  }
  if (/^[+-]?\d+$/.test(s)) return parseInt(s, 10);
  if (/^[+-]?(\d+\.\d*|\.\d+|\d+)([eE][+-]?\d+)?$/.test(s)) return Number(s);
  return s;
}

/** Best-effort conversion of inline flow (quotes/keys) into strict JSON. */
function flowToJson(s) {
  return s
    .replace(/'/g, '"')
    .replace(/([{,]\s*)([A-Za-z_][\w-]*)(\s*:)/g, '$1"$2"$3');
}

function indentOf(line) {
  return line.match(/^ */)[0].length;
}

export function yamlToJson(text) {
  const rawLines = text.replace(/\t/g, '  ').split('\n');
  const lines = [];
  for (const line of rawLines) {
    // strip full-line comments and blank lines
    const noComment = line.replace(/\s+#.*$/, '');
    if (noComment.trim() === '' || noComment.trim() === '---') continue;
    lines.push(noComment.replace(/\s+$/, ''));
  }

  let pos = 0;

  function parseBlock(minIndent) {
    // Decide if this block is a sequence or a mapping by the first line.
    const first = lines[pos];
    if (first === undefined) return null;
    const ind = indentOf(first);
    if (ind < minIndent) return null;

    const isSeq = /^-(\s|$)/.test(first.trim());
    if (isSeq) return parseSeq(ind);
    return parseMap(ind);
  }

  function parseMap(indent) {
    const obj = {};
    while (pos < lines.length) {
      const line = lines[pos];
      const ind = indentOf(line);
      if (ind < indent) break;
      if (ind > indent) { pos++; continue; }
      const trimmed = line.trim();
      if (trimmed.startsWith('- ')) break;

      const m = trimmed.match(/^("(?:[^"\\]|\\.)*"|'[^']*'|[^:]+?)\s*:(?:\s+(.*))?$/);
      if (!m) { pos++; continue; }
      let key = m[1].trim();
      if ((key.startsWith('"') && key.endsWith('"'))) { try { key = JSON.parse(key); } catch {} }
      else if (key.startsWith("'") && key.endsWith("'")) key = key.slice(1, -1);
      const inline = m[2];
      pos++;

      if (inline !== undefined && inline !== '') {
        obj[key] = parseScalar(inline);
      } else {
        const next = lines[pos];
        if (next !== undefined && indentOf(next) > indent) {
          obj[key] = parseBlock(indent + 1);
        } else if (next !== undefined && indentOf(next) === indent && next.trim().startsWith('- ')) {
          obj[key] = parseSeq(indent);
        } else {
          obj[key] = null;
        }
      }
    }
    return obj;
  }

  function parseSeq(indent) {
    const arr = [];
    while (pos < lines.length) {
      const line = lines[pos];
      const ind = indentOf(line);
      if (ind < indent) break;
      if (ind > indent) { pos++; continue; }
      const trimmed = line.trim();
      if (!trimmed.startsWith('-')) break;

      const rest = trimmed.slice(1).trim();
      pos++;
      if (rest === '') {
        // nested block under this item
        arr.push(parseBlock(indent + 1));
      } else if (/^[^:\s][^:]*:(\s|$)/.test(rest)) {
        // inline "key: value" starting a mapping item — rewind to parse as map
        const savedIndent = indent + 2;
        lines[pos - 1] = ' '.repeat(savedIndent) + rest;
        pos--;
        arr.push(parseMap(savedIndent));
      } else {
        arr.push(parseScalar(rest));
      }
    }
    return arr;
  }

  const result = parseBlock(0);
  return result === null ? {} : result;
}

export const YAML_SAMPLE = `service: checkout-api
version: 2
enabled: true
replicas: 3
endpoints:
  - path: /health
    method: GET
  - path: /pay
    method: POST
tags:
  - api
  - payments
owner:
  team: platform
  email: qa@example.com`;
