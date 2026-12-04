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
    s.onerror = () => {
      gisReady = null;
      reject(new Error('Could not load Google Sign-In — check your connection.'));
    };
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

export async function tryFetchPublicGoogleXlsx(spreadsheetId) {
  const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(spreadsheetId)}/export?format=xlsx`;
  let res;
  try {
    res = await fetch(url, { mode: 'cors' });
  } catch {
    return null;
  }
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (!res.ok || ct.includes('text/html')) return null;
  try {
    const buf = await res.arrayBuffer();
    const u8 = new Uint8Array(buf);
    if (u8.length < 4 || u8[0] !== 0x50 || u8[1] !== 0x4b) return null;
    return buf;
  } catch {
    return null;
  }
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
