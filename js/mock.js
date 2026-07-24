/**
 * Template-based mock data generator.
 * Write a JSON template whose string values contain {{tokens}}; generate N rows.
 * A string that is exactly one token adopts that token's native type
 * (e.g. "{{int:1-100}}" becomes a number, "{{bool}}" becomes a boolean).
 */

const FIRST = ['Ada', 'Alan', 'Grace', 'Linus', 'Ada', 'Katherine', 'Dennis', 'Margaret', 'Tim', 'Barbara', 'Ken', 'Radia', 'Guido', 'Anita'];
const LAST = ['Lovelace', 'Turing', 'Hopper', 'Torvalds', 'Johnson', 'Ritchie', 'Hamilton', 'Berners-Lee', 'Liskov', 'Perlman', 'van Rossum', 'Borg', 'Kernighan'];
const CITIES = ['London', 'Berlin', 'Chennai', 'Tokyo', 'Austin', 'Toronto', 'Sydney', 'Amsterdam', 'Nairobi', 'São Paulo'];
const COUNTRIES = ['UK', 'Germany', 'India', 'Japan', 'USA', 'Canada', 'Australia', 'Netherlands', 'Kenya', 'Brazil'];
const COMPANIES = ['Acme', 'Globex', 'Initech', 'Umbrella', 'Hooli', 'Stark Industries', 'Wonka', 'Cyberdyne', 'Soylent'];
const WORDS = ['alpha', 'bravo', 'delta', 'signal', 'vector', 'quantum', 'nimbus', 'pixel', 'harbor', 'ember', 'cascade', 'atlas'];
const DOMAINS = ['example.com', 'test.io', 'mail.dev', 'qa.app'];

const rnd = (n) => Math.floor(Math.random() * n);
const pick = (arr) => arr[rnd(arr.length)];
function randomInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function slug(s) { return s.toLowerCase().replace(/[^a-z]+/g, ''); }

function uuid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function resolveToken(token, i) {
  const [name, arg] = token.split(':');
  switch (name.trim()) {
    case 'uuid':
    case 'guid': return uuid();
    case 'index': return i + 1;
    case 'int': {
      const [a, b] = (arg || '0-1000').split('-').map(Number);
      return randomInt(a, isNaN(b) ? a : b);
    }
    case 'float': {
      const [a, b] = (arg || '0-1').split('-').map(Number);
      return +(a + Math.random() * ((isNaN(b) ? 1 : b) - a)).toFixed(4);
    }
    case 'bool': return Math.random() < 0.5;
    case 'firstName': return pick(FIRST);
    case 'lastName': return pick(LAST);
    case 'name': return `${pick(FIRST)} ${pick(LAST)}`;
    case 'email': return `${slug(pick(FIRST))}.${slug(pick(LAST))}${rnd(99)}@${pick(DOMAINS)}`;
    case 'username': return `${slug(pick(FIRST))}_${rnd(999)}`;
    case 'phone': return `+1-${randomInt(200, 999)}-${randomInt(200, 999)}-${randomInt(1000, 9999)}`;
    case 'city': return pick(CITIES);
    case 'country': return pick(COUNTRIES);
    case 'company': return pick(COMPANIES);
    case 'word': return pick(WORDS);
    case 'sentence': return Array.from({ length: randomInt(4, 8) }, () => pick(WORDS)).join(' ') + '.';
    case 'date': {
      const d = new Date(Date.now() + randomInt(-730, 730) * 86400000);
      return d.toISOString().slice(0, 10);
    }
    case 'datetime': {
      const d = new Date(Date.now() + randomInt(-365, 365) * 86400000 + randomInt(0, 86399) * 1000);
      return d.toISOString();
    }
    case 'pick': return arg ? pick(arg.split('|')) : '';
    default: return token;
  }
}

const TOKEN_RE = /\{\{([^}]+)\}\}/g;

function build(node, i) {
  if (Array.isArray(node)) return node.map((x) => build(x, i));
  if (node && typeof node === 'object') {
    const out = {};
    for (const k of Object.keys(node)) out[k] = build(node[k], i);
    return out;
  }
  if (typeof node === 'string') {
    const whole = node.match(/^\{\{([^}]+)\}\}$/);
    if (whole) return resolveToken(whole[1], i);
    return node.replace(TOKEN_RE, (_, t) => String(resolveToken(t, i)));
  }
  return node;
}

export function generateMock(templateText, count) {
  const template = JSON.parse(templateText);
  const n = Math.max(1, Math.min(1000, count | 0 || 1));
  const rows = Array.from({ length: n }, (_, i) => build(template, i));
  return JSON.stringify(rows, null, 2);
}

export const MOCK_SAMPLE = `{
  "id": "{{index}}",
  "uuid": "{{uuid}}",
  "name": "{{name}}",
  "email": "{{email}}",
  "age": "{{int:18-65}}",
  "active": "{{bool}}",
  "city": "{{city}}",
  "role": "{{pick:admin|editor|viewer}}",
  "createdAt": "{{datetime}}"
}`;

export const MOCK_TOKENS = 'uuid · index · int:1-100 · float:0-1 · bool · name · firstName · lastName · email · username · phone · city · country · company · word · sentence · date · datetime · pick:a|b|c';
