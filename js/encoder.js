/**
 * Encoders/decoders: Base64 (UTF-8 safe), Base64URL, URL component, and
 * HTML entities. All local, all reversible.
 */

function utf8ToBytes(str) {
  return new TextEncoder().encode(str);
}
function bytesToUtf8(bytes) {
  return new TextDecoder('utf-8').decode(bytes);
}

export function base64Encode(text) {
  const bytes = utf8ToBytes(text);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
}

export function base64Decode(text) {
  const clean = text.trim().replace(/\s+/g, '');
  const bin = atob(clean);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return bytesToUtf8(bytes);
}

export function base64UrlEncode(text) {
  return base64Encode(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function base64UrlDecode(text) {
  let s = text.trim().replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  return base64Decode(s);
}

export function urlEncode(text) {
  return encodeURIComponent(text);
}
export function urlDecode(text) {
  return decodeURIComponent(text.replace(/\+/g, ' '));
}

export function htmlEncode(text) {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
export function htmlDecode(text) {
  const el = document.createElement('textarea');
  el.innerHTML = text;
  return el.value;
}

export const ENCODERS = {
  'base64-encode': { label: 'Base64 encode', fn: base64Encode },
  'base64-decode': { label: 'Base64 decode', fn: base64Decode },
  'base64url-encode': { label: 'Base64URL encode', fn: base64UrlEncode },
  'base64url-decode': { label: 'Base64URL decode', fn: base64UrlDecode },
  'url-encode': { label: 'URL encode', fn: urlEncode },
  'url-decode': { label: 'URL decode', fn: urlDecode },
  'html-encode': { label: 'HTML encode', fn: htmlEncode },
  'html-decode': { label: 'HTML decode', fn: htmlDecode },
};

export const ENCODER_SAMPLE = 'Hello, QA! → filters=status:active&q=id%3D42';
