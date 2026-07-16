/**
 * Pragmatic JSON Schema validator (a useful subset of draft-07).
 * Supports: type, required, properties, additionalProperties, items,
 * enum, const, minimum/maximum (+ exclusive), minLength/maxLength, pattern,
 * minItems/maxItems, uniqueItems, format (email/uri/date-time/uuid/date),
 * and the combinators allOf/anyOf/oneOf/not.
 *
 * Returns a flat list of { path, message } errors ([] when valid).
 */

function jsonType(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  if (Number.isInteger(v)) return 'integer';
  return typeof v; // string | number | boolean | object
}

const FORMATS = {
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  uri: /^[a-z][a-z0-9+.-]*:\/\/[^\s]+$/i,
  uuid: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
  'date-time': /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?$/,
  date: /^\d{4}-\d{2}-\d{2}$/,
  ipv4: /^(\d{1,3}\.){3}\d{1,3}$/,
};

function typeMatches(expected, actual) {
  if (expected === 'number') return actual === 'number' || actual === 'integer';
  return expected === actual;
}

export function validate(data, schema) {
  const errors = [];

  function err(path, message) {
    errors.push({ path: path || '(root)', message });
  }

  function walk(value, sch, path) {
    if (sch === true || sch === undefined) return;
    if (sch === false) { err(path, 'no value allowed here'); return; }

    const t = jsonType(value);

    // type
    if (sch.type !== undefined) {
      const types = Array.isArray(sch.type) ? sch.type : [sch.type];
      if (!types.some((x) => typeMatches(x, t))) {
        err(path, `expected type ${types.join(' or ')}, got ${t}`);
      }
    }

    // const / enum
    if ('const' in sch && JSON.stringify(value) !== JSON.stringify(sch.const)) {
      err(path, `must equal ${JSON.stringify(sch.const)}`);
    }
    if (Array.isArray(sch.enum) && !sch.enum.some((e) => JSON.stringify(e) === JSON.stringify(value))) {
      err(path, `must be one of ${sch.enum.map((e) => JSON.stringify(e)).join(', ')}`);
    }

    // string constraints
    if (t === 'string') {
      if (typeof sch.minLength === 'number' && value.length < sch.minLength) err(path, `shorter than minLength ${sch.minLength}`);
      if (typeof sch.maxLength === 'number' && value.length > sch.maxLength) err(path, `longer than maxLength ${sch.maxLength}`);
      if (sch.pattern) {
        let re;
        try { re = new RegExp(sch.pattern); } catch { re = null; }
        if (re && !re.test(value)) err(path, `does not match pattern ${sch.pattern}`);
      }
      if (sch.format && FORMATS[sch.format] && !FORMATS[sch.format].test(value)) {
        err(path, `invalid ${sch.format} format`);
      }
    }

    // number constraints
    if (t === 'number' || t === 'integer') {
      if (typeof sch.minimum === 'number' && value < sch.minimum) err(path, `less than minimum ${sch.minimum}`);
      if (typeof sch.maximum === 'number' && value > sch.maximum) err(path, `greater than maximum ${sch.maximum}`);
      if (typeof sch.exclusiveMinimum === 'number' && value <= sch.exclusiveMinimum) err(path, `must be > ${sch.exclusiveMinimum}`);
      if (typeof sch.exclusiveMaximum === 'number' && value >= sch.exclusiveMaximum) err(path, `must be < ${sch.exclusiveMaximum}`);
      if (typeof sch.multipleOf === 'number' && sch.multipleOf > 0 && Math.abs(value % sch.multipleOf) > 1e-9) {
        err(path, `must be a multiple of ${sch.multipleOf}`);
      }
    }

    // array constraints
    if (t === 'array') {
      if (typeof sch.minItems === 'number' && value.length < sch.minItems) err(path, `fewer than minItems ${sch.minItems}`);
      if (typeof sch.maxItems === 'number' && value.length > sch.maxItems) err(path, `more than maxItems ${sch.maxItems}`);
      if (sch.uniqueItems) {
        const seen = new Set();
        value.forEach((v) => seen.add(JSON.stringify(v)));
        if (seen.size !== value.length) err(path, 'items must be unique');
      }
      if (Array.isArray(sch.items)) {
        sch.items.forEach((s, i) => { if (i < value.length) walk(value[i], s, `${path}[${i}]`); });
      } else if (sch.items) {
        value.forEach((v, i) => walk(v, sch.items, `${path}[${i}]`));
      }
    }

    // object constraints
    if (t === 'object') {
      const keys = Object.keys(value);
      if (Array.isArray(sch.required)) {
        for (const r of sch.required) {
          if (!Object.prototype.hasOwnProperty.call(value, r)) err(path ? `${path}.${r}` : r, 'required property is missing');
        }
      }
      if (sch.properties) {
        for (const key of Object.keys(sch.properties)) {
          if (Object.prototype.hasOwnProperty.call(value, key)) {
            walk(value[key], sch.properties[key], path ? `${path}.${key}` : key);
          }
        }
      }
      if (sch.additionalProperties === false && sch.properties) {
        const allowed = new Set(Object.keys(sch.properties));
        for (const key of keys) {
          if (!allowed.has(key)) err(path ? `${path}.${key}` : key, 'additional property not allowed');
        }
      } else if (sch.additionalProperties && typeof sch.additionalProperties === 'object') {
        const declared = new Set(Object.keys(sch.properties || {}));
        for (const key of keys) {
          if (!declared.has(key)) walk(value[key], sch.additionalProperties, path ? `${path}.${key}` : key);
        }
      }
    }

    // combinators
    if (Array.isArray(sch.allOf)) sch.allOf.forEach((s) => walk(value, s, path));
    if (Array.isArray(sch.anyOf)) {
      const ok = sch.anyOf.some((s) => validate(value, s).length === 0);
      if (!ok) err(path, 'does not match any schema in anyOf');
    }
    if (Array.isArray(sch.oneOf)) {
      const matches = sch.oneOf.filter((s) => validate(value, s).length === 0).length;
      if (matches !== 1) err(path, `must match exactly one schema in oneOf (matched ${matches})`);
    }
    if (sch.not && validate(value, sch.not).length === 0) err(path, 'must not match the "not" schema');
  }

  walk(data, schema, '');
  return errors;
}

export const SCHEMA_SAMPLE = {
  data: `{
  "id": 42,
  "email": "ada@example",
  "age": 15,
  "roles": ["admin", "admin"],
  "extra": true
}`,
  schema: `{
  "type": "object",
  "required": ["id", "email", "age"],
  "additionalProperties": false,
  "properties": {
    "id": { "type": "integer", "minimum": 1 },
    "email": { "type": "string", "format": "email" },
    "age": { "type": "integer", "minimum": 18 },
    "roles": { "type": "array", "uniqueItems": true, "items": { "type": "string" } }
  }
}`,
};
