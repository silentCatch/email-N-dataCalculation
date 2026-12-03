/**
 * Encrypted Google OAuth Client ID (PBKDF2 SHA-256 + AES-256-GCM).
 * Resolved automatically in memory when a user clicks Connect with Google.
 * Each visitor signs in with their own Google account and reads/saves from
 * their own Google Drive / Google Sheets.
 */
const GOOGLE_CLIENT_RE = /^[\w-]+\.apps\.googleusercontent\.com$/;
const OAUTH_KEY_PARTS = ['02', '05'];

export const ENCRYPTED_GOOGLE_CLIENT_ID = {
  v: 1,
  salt: 'Rji5MhG6HefNGSMRi4Bp/Q==',
  iv: 'jeUQsbl5lbH00k0N',
  ct: 'kObW7vuDZKwvZLG81CxUrXOmBwrppwk1Q6qSjp8WaIIGToTUDyWpoxh5T04iPz0dH7WR0k73t1yVCP2nLTAwL9O5Mwr5ut161N/ziJmSVn3iqpqV4+lG8Q==',
};

let resolvedClientId = '';
const b64ToBytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

export async function resolveGoogleClientId() {
  if (resolvedClientId) return resolvedClientId;
  if (!globalThis.crypto?.subtle) {
    throw new Error('Web Crypto API is unavailable in this browser.');
  }
  const enc = new TextEncoder();
  const keyMat = await crypto.subtle.importKey(
    'raw',
    enc.encode(OAUTH_KEY_PARTS.join('')),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  const key = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: b64ToBytes(ENCRYPTED_GOOGLE_CLIENT_ID.salt),
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMat,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );
  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: b64ToBytes(ENCRYPTED_GOOGLE_CLIENT_ID.iv) },
    key,
    b64ToBytes(ENCRYPTED_GOOGLE_CLIENT_ID.ct),
  );
  const clientId = new TextDecoder().decode(plainBuf).trim();
  if (!GOOGLE_CLIENT_RE.test(clientId)) {
    throw new Error('Invalid Google OAuth Client ID.');
  }
  resolvedClientId = clientId;
  return clientId;
}

export const GOOGLE_CLIENT_ID = '';

export const isGoogleConfigured = () =>
  Boolean(ENCRYPTED_GOOGLE_CLIENT_ID?.ct && ENCRYPTED_GOOGLE_CLIENT_ID?.salt && ENCRYPTED_GOOGLE_CLIENT_ID?.iv);
