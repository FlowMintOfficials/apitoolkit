/**
 * Pragmatic JSONPath evaluator.
 * Supports: $  .child  ['child']  [n] (and negative)  [*]  .*  ..(recursive)
 * and filters [?(@.key OP value)] / [?(@.key)] with OP in == != < <= > >=.
 * Not a full spec implementation (no slices/unions/script expressions).
 */

function parse(path) {
  const steps = [];
  let i = 0;
  if (path[i] === '$') i++;

  while (i < path.length) {
    const c = path[i];
    if (c === '.') {
      if (path[i + 1] === '.') {
        steps.push({ t: 'rec' });
        i += 2;
        if (path[i] === '[' || path[i] === undefined || path[i] === '.') continue;
        let name = '';
        while (i < path.length && /[^.[]/.test(path[i])) name += path[i++];
        if (name === '*') steps.push({ t: 'wild' });
        else if (name) steps.push({ t: 'child', name });
        continue;
      }
      i++;
      if (path[i] === '*') { steps.push({ t: 'wild' }); i++; continue; }
      let name = '';
      while (i < path.length && /[^.[]/.test(path[i])) name += path[i++];
      if (name) steps.push({ t: 'child', name });
      continue;
    }
    if (c === '[') {
      let depth = 0, j = i, inStr = null;
      for (; j < path.length; j++) {
        const ch = path[j];
        if (inStr) { if (ch === inStr) inStr = null; }
        else if (ch === '"' || ch === "'") inStr = ch;
        else if (ch === '[') depth++;
        else if (ch === ']') { depth--; if (depth === 0) break; }
      }
      const inner = path.slice(i + 1, j).trim();
      i = j + 1;
      parseBracket(inner, steps);
      continue;
    }
    i++;
  }
  return steps;
}

function parseBracket(inner, steps) {
  if (inner === '*') { steps.push({ t: 'wild' }); return; }
  if (inner.startsWith('?(') && inner.endsWith(')')) { steps.push({ t: 'filter', expr: inner.slice(2, -1) }); return; }
  if ((inner.startsWith("'") && inner.endsWith("'")) || (inner.startsWith('"') && inner.endsWith('"'))) {
    steps.push({ t: 'child', name: inner.slice(1, -1) }); return;
  }
  if (/^-?\d+$/.test(inner)) { steps.push({ t: 'index', n: parseInt(inner, 10) }); return; }
  // comma union of names/indices
  if (inner.includes(',')) {
    for (const part of inner.split(',')) parseBracket(part.trim(), steps);
    return;
  }
  steps.push({ t: 'child', name: inner });
}

function getByDotPath(obj, dotted) {
  if (!dotted) return obj;
  let cur = obj;
  for (const key of dotted.split('.')) {
    if (cur == null) return undefined;
    cur = cur[key];
  }
  return cur;
}

function parseLiteral(raw) {
  const s = raw.trim();
  if ((s.startsWith("'") && s.endsWith("'")) || (s.startsWith('"') && s.endsWith('"'))) return s.slice(1, -1);
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (s === 'null') return null;
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  return s;
}

function evalFilter(item, expr) {
  const cmp = expr.match(/^@(?:\.([\w.]+))?\s*(==|!=|<=|>=|<|>)\s*(.+)$/);
  if (cmp) {
    const left = getByDotPath(item, cmp[1]);
    const op = cmp[2];
    const right = parseLiteral(cmp[3]);
    switch (op) {
      case '==': return left == right; // eslint-disable-line eqeqeq
      case '!=': return left != right; // eslint-disable-line eqeqeq
      case '<': return left < right;
      case '<=': return left <= right;
      case '>': return left > right;
      case '>=': return left >= right;
    }
  }
  const exists = expr.match(/^@(?:\.([\w.]+))?$/);
  if (exists) return getByDotPath(item, exists[1]) !== undefined;
  return false;
}

function childrenOf(node) {
  if (Array.isArray(node)) return node;
  if (node && typeof node === 'object') return Object.values(node);
  return [];
}

function descendants(node, acc) {
  acc.push(node);
  if (Array.isArray(node)) node.forEach((v) => descendants(v, acc));
  else if (node && typeof node === 'object') Object.values(node).forEach((v) => descendants(v, acc));
  return acc;
}

export function queryJsonPath(data, path) {
  const steps = parse(path);
  let nodes = [data];

  for (const step of steps) {
    const next = [];
    for (const node of nodes) {
      switch (step.t) {
        case 'child':
          if (node && typeof node === 'object' && node[step.name] !== undefined) next.push(node[step.name]);
          break;
        case 'index': {
          if (Array.isArray(node)) {
            const idx = step.n < 0 ? node.length + step.n : step.n;
            if (idx >= 0 && idx < node.length) next.push(node[idx]);
          }
          break;
        }
        case 'wild':
          childrenOf(node).forEach((v) => next.push(v));
          break;
        case 'rec':
          descendants(node, next);
          break;
        case 'filter':
          childrenOf(node).forEach((item) => { if (evalFilter(item, step.expr)) next.push(item); });
          break;
      }
    }
    nodes = next;
  }
  return nodes;
}

export const JSONPATH_SAMPLE = {
  data: `{
  "store": {
    "book": [
      { "title": "QA Handbook", "price": 12, "tags": ["qa", "process"] },
      { "title": "API Testing", "price": 8, "tags": ["api"] },
      { "title": "Automation", "price": 25, "tags": ["qa", "automation"] }
    ],
    "owner": { "name": "Ada", "city": "London" }
  }
}`,
  path: '$.store.book[?(@.price < 15)].title',
};
