# Portable Google OAuth Connect Config & Setup (`PBKDF2` + `AES-256-GCM`)

Is file me is project ka **exact Google OAuth connection config** (`assets/js/config.js`), **Google Identity Services (GIS) client flow**, **Cloudflare `_headers` / CSP allowlist**, aur **Google Cloud Console setup steps** diye gaye hain — taaki aap ise seedha apne dusre repo/project (e.g. `https://datacalculation.cutcompress.com/`) me add kar sakein.

---

## 1. Exact Encrypted Google OAuth Config (`assets/js/config.js`)

Yeh exact code currently is repo ke `assets/js/config.js` me use ho raha hai. Client ID plain-text me repo me commit nahi kiya gaya hai — browser me runtime par Web Crypto (`PBKDF2 SHA-256`, 100,000 iterations + `AES-256-GCM`) ke through decrypt hota hai:

```js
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
```

---

## 2. Google Identity Services (GIS) Token Loader (`assets/js/google-sheets.js`)

New repo me `google-sheets.js` ko upar wale `resolveGoogleClientId()` & `isGoogleConfigured()` ke saath aise wire karein (koi backend server ya client secret nahi chahiye):

```js
import { isGoogleConfigured, resolveGoogleClientId } from './config.js';

const GIS_SRC = 'https://accounts.google.com/gsi/client';
const READ_SCOPE = 'https://www.googleapis.com/auth/spreadsheets.readonly';
const SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets';

let gisReady = null;
function loadGis() {
  gisReady ??= new Promise((resolve, reject) => {
    if (window.google?.accounts?.oauth2) return resolve();
    const s = document.createElement('script');
    s.src = GIS_SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Could not load Google Sign-In — check your connection.'));
    document.head.append(s);
  });
  return gisReady;
}

let readTokenClient = null;
let cachedReadToken = null;

export function parseGoogleSpreadsheetUrl(rawInput) {
  const txt = String(rawInput || '').trim();
  if (!txt) return null;
  const idMatch = /\/spreadsheets\/d\/([a-zA-Z0-9-_]{15,})/.exec(txt);
  const gidMatch = /[?&#]gid=(\d+)/.exec(txt);
  if (idMatch) return { spreadsheetId: idMatch[1], gid: gidMatch ? gidMatch[1] : '' };
  if (/^[a-zA-Z0-9-_]{20,}$/.test(txt)) return { spreadsheetId: txt, gid: '' };
  return null;
}

async function readAccessToken({ forcePrompt = false, allowPrompt = true } = {}) {
  if (!forcePrompt && cachedReadToken && Date.now() < cachedReadToken.expires_at - 30_000) {
    return cachedReadToken.access_token;
  }
  if (!allowPrompt) {
    throw Object.assign(new Error('Connect with Google to read private or shared Spreadsheets.'), { code: 'AUTH_REQUIRED' });
  }

  const [clientId] = await Promise.all([resolveGoogleClientId(), loadGis()]);
  readTokenClient ??= google.accounts.oauth2.initTokenClient({
    client_id: clientId,
    scope: READ_SCOPE,
    callback: () => {},
  });

  return new Promise((resolve, reject) => {
    readTokenClient.callback = (resp) => {
      if (resp.error) return reject(new Error(resp.error_description || resp.error));
      cachedReadToken = {
        access_token: resp.access_token,
        expires_at: Date.now() + (resp.expires_in ?? 3600) * 1000,
      };
      resolve(resp.access_token);
    };
    readTokenClient.error_callback = (err) => reject(new Error(err?.message || 'Google sign-in was cancelled.'));
    readTokenClient.requestAccessToken({ prompt: forcePrompt ? 'consent' : (cachedReadToken ? '' : 'consent') });
  });
}

export function getGoogleReadAuthState() {
  const connected = !!(cachedReadToken && Date.now() < cachedReadToken.expires_at - 30_000);
  return { configured: isGoogleConfigured(), connected };
}

export async function connectGoogleSheetsReader({ forcePrompt = false } = {}) {
  if (!isGoogleConfigured()) throw new Error('Google Sheets integration is not configured.');
  const token = await readAccessToken({ forcePrompt, allowPrompt: true });
  return { token, connected: true };
}

export function disconnectGoogleSheetsReader() {
  if (cachedReadToken?.access_token && window.google?.accounts?.oauth2?.revoke) {
    try { google.accounts.oauth2.revoke(cachedReadToken.access_token); } catch {}
  }
  cachedReadToken = null;
}

export async function readGoogleSpreadsheetMeta(spreadsheetId, { allowPrompt = false } = {}) {
  const token = await readAccessToken({ allowPrompt });
  const url = `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}?fields=properties.title,sheets(properties(sheetId,title))`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error?.message || `Could not open Google Spreadsheet (${res.status}).`);
  return {
    title: data?.properties?.title || 'Google Spreadsheet',
    tabs: (data?.sheets || []).map((s) => ({
      sheetId: String(s.properties?.sheetId ?? ''),
      title: s.properties?.title || 'Sheet1',
    })),
  };
}

export async function readGoogleSpreadsheetValues(spreadsheetId, sheetTitle, { allowPrompt = false } = {}) {
  const token = await readAccessToken({ allowPrompt });
  const safeTab = `'${String(sheetTitle || 'Sheet1').replace(/'/g, "''")}'!A1:ZZ25000`;
  const url = `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(safeTab)}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error?.message || `Could not read tab "${sheetTitle}" (${res.status}).`);
  return Array.isArray(data?.values) ? data.values : [];
}

export async function tryFetchPublicGoogleCsv(spreadsheetId, { gid = '', sheetTitle = '' } = {}) {
  const params = new URLSearchParams({ tqx: 'out:csv' });
  if (sheetTitle) params.set('sheet', sheetTitle);
  else if (gid) params.set('gid', gid);
  const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(spreadsheetId)}/gviz/tq?${params}`;
  let res;
  try {
    res = await fetch(url, { mode: 'cors' });
  } catch {
    throw Object.assign(new Error('Browser could not read sheet directly — connect Google or upload .xlsx/.csv.'), { code: 'AUTH_REQUIRED' });
  }
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (!res.ok || ct.includes('text/html')) {
    throw Object.assign(new Error('This Google Sheet requires Google Sign-In (or "Anyone with the link" access).'), { code: 'AUTH_REQUIRED' });
  }
  return await res.text();
}
```

> **Note:** Remember to also set `export { isGoogleConfigured, resolveGoogleClientId }` properly in `config.js` (and keep `DATA_CALCULATION_AND_NAVBAR_CLONE.md` Part 3.7 synced so `data-calculation.js` works directly with this `google-sheets.js` without any placeholder edit).

---

## 3. Required HTTP Headers & CSP for New Repo

### `_headers` (Cloudflare Pages root)
Google Sign-In OAuth popup ko parent window se communicate karne dene ke liye `Cross-Origin-Opener-Policy: same-origin-allow-popups` zaroori hai:

```text
/*
  X-Frame-Options: DENY
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Cross-Origin-Opener-Policy: same-origin-allow-popups
  Cross-Origin-Resource-Policy: same-origin
```

### HTML `<meta http-equiv="Content-Security-Policy">`

```html
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' https://accounts.google.com; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' https://www.googleapis.com https://sheets.googleapis.com https://accounts.google.com https://docs.google.com https://*.googleusercontent.com; object-src 'none'; frame-src https://accounts.google.com; base-uri 'none'; form-action 'none';">
```

---

## 4. Google Cloud Console Setup (New Domain / Repo Checklist)

Agar aap **wahi CutCompress Google Cloud OAuth Client ID** reuse kar rahe hain (`ENCRYPTED_GOOGLE_CLIENT_ID` from Section 1), to Google Cloud Console me sirf yeh **3 one-time checks** karein:

1. **Authorized JavaScript Origins add karein:**
   - Google Cloud Console → **APIs & Services → Credentials → OAuth 2.0 Client IDs → (your Web client)**
   - **Authorized JavaScript origins** me naya domain add karein:
     - `https://datacalculation.cutcompress.com`
     - `http://127.0.0.1:8000` / `http://localhost:8000` (local testing ke liye)
   - *(Bina domain add kiye Google popup `origin_mismatch` error dega.)*
2. **Required APIs Enable karein:**
   - **APIs & Services → Library** me ensure karein **`Google Sheets API`** enabled ho (aur Drive/Gmail features use hon to `Google Drive API` / `Gmail API`).
3. **OAuth Consent Screen / Audience:**
   - Agar app **Testing** status me hai, to test karne wale Gmail accounts **Audience → Test users** me added hone chahiye.

---

## 5. (Optional) Generate New Encrypted Payload for a Different Client ID

Agar kabhi naye repo me **alag Google Client ID** encrypt karna ho, to browser DevTools Console me run karein aur output ko `ENCRYPTED_GOOGLE_CLIENT_ID` me paste kar dein:

```js
(async (plainClientId, passphrase = '02' + '05') => {
  const enc = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const keyMat = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    keyMat,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt'],
  );
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(plainClientId)));
  const toB64 = (u8) => btoa(String.fromCharCode(...u8));
  console.log(JSON.stringify({ v: 1, salt: toB64(salt), iv: toB64(iv), ct: toB64(ct) }, null, 2));
})('YOUR-CLIENT-ID.apps.googleusercontent.com');
```
