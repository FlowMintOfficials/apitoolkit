/**
 * JWT decoder. Decodes header + payload (base64url) and interprets standard
 * time claims. Signature is NOT verified (that needs the secret/public key).
 */

function base64UrlDecode(segment) {
  let s = segment.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  // Handle UTF-8.
  try {
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder('utf-8').decode(bytes);
  } catch {
    return bin;
  }
}

const TIME_CLAIMS = { exp: 'Expires', iat: 'Issued at', nbf: 'Not before' };

export function decodeJwt(token) {
  const t = token.trim().replace(/^Bearer\s+/i, '');
  const parts = t.split('.');
  if (parts.length < 2) throw new Error('Not a JWT — expected at least two dot-separated segments.');

  let header, payload;
  try { header = JSON.parse(base64UrlDecode(parts[0])); }
  catch { throw new Error('Could not decode the JWT header segment.'); }
  try { payload = JSON.parse(base64UrlDecode(parts[1])); }
  catch { throw new Error('Could not decode the JWT payload segment.'); }

  const now = Math.floor(Date.now() / 1000);
  const timeInfo = [];
  for (const [claim, label] of Object.entries(TIME_CLAIMS)) {
    if (typeof payload[claim] === 'number') {
      timeInfo.push({ claim, label, epoch: payload[claim], iso: new Date(payload[claim] * 1000).toISOString() });
    }
  }

  let expired = null;
  if (typeof payload.exp === 'number') expired = now >= payload.exp;
  let notYetValid = null;
  if (typeof payload.nbf === 'number') notYetValid = now < payload.nbf;

  return {
    header,
    payload,
    signature: parts[2] || '',
    hasSignature: Boolean(parts[2]),
    alg: header.alg,
    timeInfo,
    expired,
    notYetValid,
  };
}

// A demo token (HS256, unsigned-verification). exp is in the past on purpose.
export const JWT_SAMPLE =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkFkYSBMb3ZlbGFjZSIsInJvbGUiOiJhZG1pbiIsImlhdCI6MTUxNjIzOTAyMiwiZXhwIjoxNTE2MjQyNjIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
