/**
 * Flatten a JSON response into leaf paths, then generate assertions for a
 * chosen framework from the user-selected fields.
 */

function typeOf(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  return typeof v;
}

/** Flatten to leaf primitives (and empty arrays/objects) with paths + values. */
export function flatten(obj) {
  const out = [];
  function walk(value, path) {
    const t = typeOf(value);
    if (t === 'object') {
      const keys = Object.keys(value);
      if (!keys.length) { out.push({ path, value, type: 'object' }); return; }
      for (const k of keys) walk(value[k], path === '' ? k : `${path}.${k}`);
    } else if (t === 'array') {
      if (!value.length) { out.push({ path, value, type: 'array' }); return; }
      value.forEach((v, i) => walk(v, `${path}[${i}]`));
    } else {
      out.push({ path, value, type: t });
    }
  }
  walk(obj, '');
  return out;
}

const jsVal = (v) => (typeof v === 'string' ? JSON.stringify(v) : String(v));
const pyVal = (v) => {
  if (typeof v === 'string') return JSON.stringify(v);
  if (v === true) return 'True';
  if (v === false) return 'False';
  if (v === null) return 'None';
  return String(v);
};

/** Convert "a.b[0].c" into a REST Assured / JsonPath-ish "a.b[0].c" (same syntax). */
const jsonPath = (p) => p;

function accessorChain(root, path) {
  if (!path) return root;
  let out = root;
  const parts = path.split('.');
  for (const part of parts) {
    const m = part.match(/^([^[]+)((\[\d+\])*)$/);
    if (m) {
      out += `.${m[1]}${m[2] || ''}`;
    } else {
      out += `.${part}`;
    }
  }
  return out;
}

const GENERATORS = {
  playwright(fields) {
    const lines = [
      'const response = await request.get(URL);',
      'expect(response.ok()).toBeTruthy();',
      'const body = await response.json();',
      '',
    ];
    for (const f of fields) {
      lines.push(`expect(${accessorChain('body', f.path)}).toEqual(${jsVal(f.value)});`);
    }
    return lines.join('\n');
  },

  restassured(fields) {
    const lines = ['given()', '.when()', '    .get(URL)', '.then()', '    .statusCode(200)'];
    for (const f of fields) {
      const matcher = f.value === null ? 'nullValue()' : `equalTo(${javaVal(f.value)})`;
      lines.push(`    .body(${JSON.stringify(jsonPath(f.path))}, ${matcher})`);
    }
    lines[lines.length - 1] += ';';
    return lines.join('\n');
  },

  pytest(fields) {
    const lines = [
      'response = requests.get(URL)',
      'assert response.status_code == 200',
      'body = response.json()',
      '',
    ];
    for (const f of fields) {
      lines.push(`assert ${accessorPy('body', f.path)} == ${pyVal(f.value)}`);
    }
    return lines.join('\n');
  },

  chai(fields) {
    const lines = [
      'const res = await fetch(URL);',
      'expect(res.status).to.equal(200);',
      'const body = await res.json();',
      '',
    ];
    for (const f of fields) {
      lines.push(`expect(${accessorChain('body', f.path)}).to.equal(${jsVal(f.value)});`);
    }
    return lines.join('\n');
  },
};

function javaVal(v) {
  if (typeof v === 'string') return JSON.stringify(v);
  return String(v);
}

/** Python subscript accessor: body["a"]["b"][0]["c"] */
function accessorPy(root, path) {
  if (!path) return root;
  let out = root;
  const tokens = path.match(/[^.[\]]+|\[\d+\]/g) || [];
  for (const tok of tokens) {
    const bracket = tok.match(/^\[(\d+)\]$/);
    if (bracket) out += `[${bracket[1]}]`;
    else out += `[${JSON.stringify(tok)}]`;
  }
  return out;
}

export function generateAssertions(fields, lang) {
  if (!fields.length) return '// Select at least one field to generate assertions.';
  const gen = GENERATORS[lang] || GENERATORS.playwright;
  return gen(fields);
}

export const ASSERT_SAMPLE = `{
  "status": "ok",
  "data": {
    "id": 42,
    "name": "Ada Lovelace",
    "verified": true,
    "roles": ["admin", "user"]
  },
  "meta": { "count": 2 }
}`;
