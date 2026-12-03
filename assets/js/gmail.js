import { isGoogleConfigured, resolveGoogleClientId } from './config.js';

const GIS_SRC = 'https://accounts.google.com/gsi/client';
const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.readonly';
const GMAIL_API = 'https://gmail.googleapis.com/gmail/v1/users/me';
export const GMAIL_SESSION_KEY = 'cc_gmail_session_v1';

const PERSONAL_DOMAINS = new Set([
  'gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.co.in', 'yahoo.in',
  'outlook.com', 'hotmail.com', 'live.com', 'msn.com', 'icloud.com', 'me.com',
  'proton.me', 'protonmail.com', 'aol.com', 'zoho.com', 'rediffmail.com',
]);

const STRIP_SUBDOMAINS = new Set([
  'mail', 'mailer', 'notify', 'notifications', 'noreply', 'no-reply',
  'info', 'em', 'send', 'mktg', 'news', 'updates', 'bounce', 'mg', 'email',
  'org', 'edu', 'app', 'go', 'hello', 'team', 'support', 'admissions',
  'hr', 'careers', 'alerts', 'accounts', 'comms', 'e', 'aws',
]);

const TWO_PART_TLDS = new Set([
  'co.in', 'org.in', 'ac.in', 'net.in', 'gov.in',
  'co.uk', 'org.uk', 'ac.uk', 'com.au', 'net.au', 'co.jp', 'com.br',
]);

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

let gmailTokenClient = null;
let cachedToken = null;
let cachedProfile = null;
let persistedConnected = false;

function readStoredSession() {
  try {
    if (typeof globalThis.localStorage === 'undefined') return null;
    const raw = globalThis.localStorage.getItem(GMAIL_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function writeStoredSession(patch) {
  try {
    if (typeof globalThis.localStorage === 'undefined') return;
    const prev = readStoredSession() || {};
    globalThis.localStorage.setItem(GMAIL_SESSION_KEY, JSON.stringify({ ...prev, ...patch }));
  } catch {}
}

function clearStoredSession() {
  try {
    if (typeof globalThis.localStorage === 'undefined') return;
    globalThis.localStorage.removeItem(GMAIL_SESSION_KEY);
  } catch {}
}

export function reloadGmailSessionFromStorage() {
  const saved = readStoredSession();
  if (!saved || !saved.connected) {
    cachedToken = null;
    cachedProfile = null;
    persistedConnected = false;
    return getGmailAuthState();
  }
  persistedConnected = true;
  cachedProfile = saved.email ? { emailAddress: saved.email } : null;
  if (saved.access_token && Number(saved.expires_at) > Date.now() + 30_000) {
    cachedToken = {
      access_token: saved.access_token,
      expires_at: Number(saved.expires_at),
    };
  } else {
    cachedToken = null;
  }
  return getGmailAuthState();
}

reloadGmailSessionFromStorage();

function decodeBase64UrlBytes(b64Url) {
  if (!b64Url) return new Uint8Array(0);
  let b64 = String(b64Url).replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4) b64 += '=';
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function decodeBase64UrlText(b64Url) {
  if (!b64Url) return '';
  try {
    return new TextDecoder('utf-8').decode(decodeBase64UrlBytes(b64Url));
  } catch {
    return '';
  }
}

export function deriveOrganisation(email) {
  const addr = String(email || '').trim().toLowerCase();
  const atIdx = addr.lastIndexOf('@');
  if (atIdx === -1) return { orgName: 'Unknown Org', domain: 'unknown' };
  const domain = addr.slice(atIdx + 1).replace(/>$/, '').trim();
  if (!domain) return { orgName: 'Unknown Org', domain: 'unknown' };
  if (PERSONAL_DOMAINS.has(domain)) {
    const brand = domain.split('.')[0];
    return {
      orgName: `${brand.charAt(0).toUpperCase() + brand.slice(1)} (Personal)`,
      domain,
    };
  }
  const parts = domain.split('.').filter(Boolean);
  const lastTwo = parts.slice(-2).join('.');
  const minKeep = TWO_PART_TLDS.has(lastTwo) ? 3 : 2;
  while (parts.length > minKeep && STRIP_SUBDOMAINS.has(parts[0])) parts.shift();
  const core = parts.length > minKeep
    ? parts[parts.length - minKeep]
    : (parts[0] || domain);
  const orgName = core
    .split(/[-_]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
  return { orgName: orgName || domain, domain };
}

export function parseAddressList(rawHeader) {
  const raw = String(rawHeader || '').trim();
  if (!raw) return [];
  const entries = [];
  let cur = '';
  let inQuotes = false;
  let angleDepth = 0;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '"' && raw[i - 1] !== '\\') inQuotes = !inQuotes;
    else if (!inQuotes && ch === '<') angleDepth++;
    else if (!inQuotes && ch === '>' && angleDepth > 0) angleDepth--;
    if (ch === ',' && !inQuotes && angleDepth === 0) {
      if (cur.trim()) entries.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) entries.push(cur.trim());

  return entries.map((item) => {
    const angle = /<([^<>@\s]+@[^<>@\s]+)>/.exec(item);
    const plain = /([^\s<>"']+@[^\s<>"']+)/.exec(item);
    const email = (angle?.[1] || plain?.[1] || '').toLowerCase();
    let name = item;
    if (angle) name = item.slice(0, angle.index).trim();
    else if (plain) name = item.replace(plain[0], '').trim();
    name = name.replace(/^["']|["']$/g, '').trim() || email || item;
    const { orgName, domain } = deriveOrganisation(email);
    return { name, email, orgName, domain, raw: item };
  });
}

function getHeaderMap(payload) {
  const map = new Map();
  for (const h of payload?.headers || []) {
    const k = String(h.name || '').toLowerCase();
    if (!k) continue;
    map.set(k, map.has(k) ? `${map.get(k)}, ${h.value}` : String(h.value || ''));
  }
  return map;
}

function htmlToPlainText(html) {
  if (!html) return '';
  try {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    doc.querySelectorAll('style, script, head, title').forEach((n) => n.remove());
    return String(doc.body?.textContent || '')
      .replace(/\r\n/g, '\n')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  } catch {
    return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }
}

function extractPayloadContent(payload, messageId, out = { plain: [], html: [], attachments: [], inlineImages: [] }) {
  if (!payload) return out;
  const mime = String(payload.mimeType || '').toLowerCase();
  const filename = String(payload.filename || '').trim();
  const body = payload.body || {};
  const partHeaders = getHeaderMap(payload);
  const rawCid = (partHeaders.get('content-id') || '').replace(/^<|>$/g, '').trim();
  const disposition = (partHeaders.get('content-disposition') || '').toLowerCase();

  if (rawCid && mime.startsWith('image/')) {
    out.inlineImages.push({
      cid: rawCid,
      mimeType: mime,
      data: body.data || '',
      attachmentId: body.attachmentId || '',
      messageId,
    });
  }

  if (filename && (!rawCid || disposition.startsWith('attachment'))) {
    out.attachments.push({
      filename,
      mimeType: mime || 'application/octet-stream',
      size: Number(body.size || 0),
      attachmentId: body.attachmentId || '',
      messageId,
    });
  } else if (body.data && !filename) {
    const text = decodeBase64UrlText(body.data);
    if (mime === 'text/plain') out.plain.push(text);
    else if (mime === 'text/html') out.html.push(text);
    else if (mime.startsWith('text/') || !payload.parts?.length) out.plain.push(text);
  }

  for (const part of payload.parts || []) {
    extractPayloadContent(part, messageId, out);
  }
  return out;
}

function cleanBodyText(raw) {
  return String(raw || '')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function makePreview(text, maxLen = 160) {
  const oneLine = String(text || '').replace(/\s+/g, ' ').trim();
  if (!oneLine) return '';
  return oneLine.length > maxLen ? `${oneLine.slice(0, maxLen - 1)}…` : oneLine;
}

export function parseGmailThread(thread, myEmail = '') {
  const me = String(myEmail || '').trim().toLowerCase();
  const rawMsgs = Array.isArray(thread?.messages) ? [...thread.messages] : [];
  rawMsgs.sort((a, b) => Number(a.internalDate || 0) - Number(b.internalDate || 0));

  const parsedMsgs = rawMsgs.map((m) => {
    const headers = getHeaderMap(m.payload);
    const labels = Array.isArray(m.labelIds) ? m.labelIds : [];
    const fromList = parseAddressList(headers.get('from') || '');
    const toList = parseAddressList(headers.get('to') || '');
    const ccList = parseAddressList(headers.get('cc') || '');
    const from = fromList[0] || { name: 'Unknown Sender', email: '', orgName: 'Unknown Org', domain: 'unknown', raw: '' };
    const content = extractPayloadContent(m.payload, m.id);
    const plainBody = cleanBodyText(content.plain.join('\n\n'));
    const bodyHtml = content.html.join('\n').trim();
    const bodyText = plainBody || cleanBodyText(htmlToPlainText(bodyHtml)) || String(m.snippet || '');
    const isDraft = labels.includes('DRAFT');
    const isFromMe = !isDraft && (labels.includes('SENT') || (me && from.email === me));

    return {
      messageId: m.id,
      threadId: thread.id,
      internalDate: Number(m.internalDate || 0),
      dateHeader: headers.get('date') || '',
      subject: headers.get('subject') || '(No Subject)',
      from,
      toList,
      ccList,
      labels,
      isUnread: labels.includes('UNREAD'),
      isFromMe,
      isDraft,
      snippet: String(m.snippet || ''),
      bodyText,
      bodyHtml,
      inlineImages: content.inlineImages,
      attachments: content.attachments.map((att) => ({ ...att, fromMe: isFromMe })),
    };
  });

  if (!parsedMsgs.length) return null;

  const incomingMsgs = parsedMsgs.filter((m) => !m.isFromMe && !m.isDraft);
  const sentReplies = parsedMsgs.filter((m) => m.isFromMe);
  const anchorMsg = incomingMsgs[incomingMsgs.length - 1] || parsedMsgs[0];
  const latestMsg = parsedMsgs[parsedMsgs.length - 1];
  const allAttachments = parsedMsgs.flatMap((m) => m.attachments);
  const isUnread = parsedMsgs.some((m) => m.isUnread);
  const latestReply = sentReplies[sentReplies.length - 1] || null;

  return {
    threadId: thread.id,
    historyId: String(thread.historyId || latestMsg.historyId || ''),
    isUnread,
    senderName: anchorMsg.from.name,
    senderEmail: anchorMsg.from.email,
    organisation: anchorMsg.from.orgName,
    domain: anchorMsg.from.domain,
    toList: anchorMsg.toList,
    ccList: anchorMsg.ccList,
    toText: anchorMsg.toList.map((p) => p.email || p.name).join(', ') || '—',
    ccText: anchorMsg.ccList.map((p) => p.email || p.name).join(', ') || '—',
    subject: anchorMsg.subject || parsedMsgs[0].subject || '(No Subject)',
    receivedAt: anchorMsg.internalDate || latestMsg.internalDate,
    lastActivityAt: latestMsg.internalDate,
    bodyText: anchorMsg.bodyText,
    bodyHtml: anchorMsg.bodyHtml,
    inlineImages: anchorMsg.inlineImages || [],
    bodyPreview: makePreview(anchorMsg.bodyText || anchorMsg.snippet, 170),
    attachments: allAttachments,
    repliesCount: sentReplies.length,
    replies: sentReplies.map((r) => ({
      messageId: r.messageId,
      sentAt: r.internalDate,
      fromEmail: r.from.email,
      toText: r.toList.map((p) => p.email || p.name).join(', '),
      ccText: r.ccList.map((p) => p.email || p.name).join(', '),
      subject: r.subject,
      bodyText: r.bodyText,
      bodyHtml: r.bodyHtml,
      inlineImages: r.inlineImages || [],
      preview: makePreview(r.bodyText || r.snippet, 170),
      attachments: r.attachments,
    })),
    replyContextPreview: latestReply ? makePreview(latestReply.bodyText || latestReply.snippet, 170) : '',
    messages: parsedMsgs,
  };
}

async function gmailAccessToken({ forcePrompt = false, allowPrompt = true } = {}) {
  if (!forcePrompt && cachedToken && Date.now() < cachedToken.expires_at - 30_000) {
    return cachedToken.access_token;
  }
  if (!allowPrompt) {
    throw Object.assign(new Error('Connect your Gmail to load live emails.'), { code: 'AUTH_REQUIRED' });
  }
  if (!isGoogleConfigured()) {
    throw new Error('Google OAuth Client ID is not configured.');
  }

  const [clientId] = await Promise.all([resolveGoogleClientId(), loadGis()]);
  gmailTokenClient ??= google.accounts.oauth2.initTokenClient({
    client_id: clientId,
    scope: GMAIL_SCOPE,
    callback: () => {},
  });

  return new Promise((resolve, reject) => {
    gmailTokenClient.callback = (resp) => {
      if (resp.error) return reject(new Error(resp.error_description || resp.error));
      cachedToken = {
        access_token: resp.access_token,
        expires_at: Date.now() + (resp.expires_in ?? 3600) * 1000,
      };
      persistedConnected = true;
      writeStoredSession({
        connected: true,
        access_token: cachedToken.access_token,
        expires_at: cachedToken.expires_at,
        email: cachedProfile?.emailAddress || '',
      });
      resolve(resp.access_token);
    };
    gmailTokenClient.error_callback = (err) => reject(new Error(err?.message || 'Gmail sign-in was cancelled.'));
    const hintEmail = cachedProfile?.emailAddress || '';
    const reqOpts = {
      prompt: forcePrompt ? 'consent' : (hintEmail || cachedToken ? '' : 'consent'),
    };
    if (hintEmail) reqOpts.hint = hintEmail;
    gmailTokenClient.requestAccessToken(reqOpts);
  });
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function isRateLimitError(status, data) {
  if (status === 429) return true;
  if (status !== 403) return false;
  const reason = data?.error?.errors?.[0]?.reason || '';
  return reason === 'rateLimitExceeded' || reason === 'userRateLimitExceeded' || /quota exceeded/i.test(data?.error?.message || '');
}

async function gmailFetch(path, { allowPrompt = false, retries = 2 } = {}) {
  const token = await gmailAccessToken({ allowPrompt });
  for (let attempt = 0; attempt <= retries; attempt++) {
    const res = await fetch(`${GMAIL_API}${path}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => null);
    if (res.ok) return data;
    if (isRateLimitError(res.status, data) && attempt < retries) {
      await sleep(1400 * (attempt + 1));
      continue;
    }
    const err = new Error(data?.error?.message || `Gmail API request failed (${res.status}).`);
    err.status = res.status;
    if (res.status === 401) {
      cachedToken = null;
      writeStoredSession({ access_token: '', expires_at: 0 });
    }
    throw err;
  }
}

async function mapPool(items, concurrency, worker, paceMs = 0) {
  const results = new Array(items.length);
  let cursor = 0;
  async function run() {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx], idx);
      if (paceMs > 0 && cursor < items.length) await sleep(paceMs);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length || 1) }, run));
  return results;
}

export function getGmailAuthState() {
  const connected = !!(cachedToken && Date.now() < cachedToken.expires_at - 30_000);
  return {
    configured: isGoogleConfigured(),
    connected,
    hasSession: persistedConnected || connected,
    needsRefresh: persistedConnected && !connected,
    email: cachedProfile?.emailAddress || '',
  };
}

export async function connectGmail({ forcePrompt = false } = {}) {
  await gmailAccessToken({ forcePrompt, allowPrompt: true });
  const profile = await gmailFetch('/profile', { allowPrompt: false });
  cachedProfile = profile;
  persistedConnected = true;
  writeStoredSession({
    connected: true,
    access_token: cachedToken?.access_token || '',
    expires_at: cachedToken?.expires_at || 0,
    email: profile?.emailAddress || '',
  });
  return { connected: true, profile };
}

const GMAIL_CACHE_DB = 'cc_gmail_cache_v1';
const GMAIL_CACHE_STORE = 'snapshots';

function openCacheDb() {
  if (typeof globalThis.indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = globalThis.indexedDB.open(GMAIL_CACHE_DB, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(GMAIL_CACHE_STORE)) {
          db.createObjectStore(GMAIL_CACHE_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveGmailInboxCache(snapshot) {
  const db = await openCacheDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(GMAIL_CACHE_STORE, 'readwrite');
      tx.objectStore(GMAIL_CACHE_STORE).put({
        id: 'current_inbox',
        email: snapshot?.email || '',
        historyId: snapshot?.historyId || '',
        mailboxTotals: snapshot?.mailboxTotals || null,
        lastSyncedAt: snapshot?.lastSyncedAt || Date.now(),
        items: Array.isArray(snapshot?.items) ? snapshot.items : [],
      });
      tx.oncomplete = () => { db.close(); resolve(true); };
      tx.onerror = () => { db.close(); resolve(false); };
    } catch {
      try { db.close(); } catch {}
      resolve(false);
    }
  });
}

export async function loadGmailInboxCache() {
  const db = await openCacheDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(GMAIL_CACHE_STORE, 'readonly');
      const req = tx.objectStore(GMAIL_CACHE_STORE).get('current_inbox');
      req.onsuccess = () => { db.close(); resolve(req.result || null); };
      req.onerror = () => { db.close(); resolve(null); };
    } catch {
      try { db.close(); } catch {}
      resolve(null);
    }
  });
}

export async function clearGmailInboxCache() {
  const db = await openCacheDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(GMAIL_CACHE_STORE, 'readwrite');
      tx.objectStore(GMAIL_CACHE_STORE).delete('current_inbox');
      tx.oncomplete = () => { db.close(); resolve(true); };
      tx.onerror = () => { db.close(); resolve(false); };
    } catch {
      try { db.close(); } catch {}
      resolve(false);
    }
  });
}

export function disconnectGmail() {
  if (cachedToken?.access_token && window.google?.accounts?.oauth2?.revoke) {
    try { google.accounts.oauth2.revoke(cachedToken.access_token); } catch {}
  }
  cachedToken = null;
  cachedProfile = null;
  persistedConnected = false;
  clearStoredSession();
  clearGmailInboxCache();
}

export async function fetchGmailInboxSnapshot({ maxThreads = 50, query = 'in:inbox', existingItems = [] } = {}) {
  const [profile, inboxLabel, threadList] = await Promise.all([
    gmailFetch('/profile'),
    gmailFetch('/labels/INBOX').catch(() => null),
    gmailFetch(`/threads?q=${encodeURIComponent(query)}&maxResults=${encodeURIComponent(maxThreads)}`),
  ]);
  cachedProfile = profile;

  const threadRefs = Array.isArray(threadList?.threads) ? threadList.threads : [];
  const existingMap = new Map(
    (Array.isArray(existingItems) ? existingItems : []).map((it) => [it.threadId, it]),
  );

  const reused = [];
  const toFetch = [];
  for (const ref of threadRefs) {
    const prev = existingMap.get(ref.id);
    if (prev && prev.historyId && ref.historyId && String(prev.historyId) === String(ref.historyId)) {
      reused.push(prev);
    } else {
      toFetch.push(ref);
    }
  }

  let quotaErr = null;
  const rawThreads = await mapPool(
    toFetch,
    3,
    async (ref) => {
      try {
        return await gmailFetch(`/threads/${encodeURIComponent(ref.id)}?format=full`);
      } catch (err) {
        if (!quotaErr && isRateLimitError(err?.status, { error: { message: err?.message } })) quotaErr = err;
        return null;
      }
    },
    90,
  );

  const fetchedItems = rawThreads
    .filter(Boolean)
    .map((th) => parseGmailThread(th, profile?.emailAddress || ''))
    .filter(Boolean);

  if (toFetch.length > 0 && fetchedItems.length === 0 && reused.length === 0 && quotaErr) {
    throw quotaErr;
  }

  const items = [...reused, ...fetchedItems].sort((a, b) => b.receivedAt - a.receivedAt);

  return {
    profile,
    inboxLabel,
    historyId: String(profile?.historyId || ''),
    items,
    partialQuotaError: quotaErr ? quotaErr.message : '',
  };
}

export async function syncGmailHistory({ startHistoryId, myEmail = '' } = {}) {
  if (!startHistoryId) return { needsFullRefresh: true };
  let resData;
  try {
    resData = await gmailFetch(
      `/history?startHistoryId=${encodeURIComponent(startHistoryId)}&historyTypes=messageAdded&historyTypes=labelAdded&historyTypes=labelRemoved&maxResults=100`,
    );
  } catch (err) {
    if (err?.status === 404) return { needsFullRefresh: true };
    throw err;
  }

  const changedIds = new Set();
  for (const rec of resData?.history || []) {
    for (const m of rec.messages || []) if (m.threadId) changedIds.add(m.threadId);
    for (const a of rec.messagesAdded || []) if (a.message?.threadId) changedIds.add(a.message.threadId);
    for (const l of rec.labelsAdded || []) if (l.message?.threadId) changedIds.add(l.message.threadId);
    for (const l of rec.labelsRemoved || []) if (l.message?.threadId) changedIds.add(l.message.threadId);
  }

  if (!changedIds.size) {
    return {
      needsFullRefresh: false,
      historyId: String(resData?.historyId || startHistoryId),
      updatedItems: [],
      removedThreadIds: [],
    };
  }

  const email = myEmail || cachedProfile?.emailAddress || '';
  const fetched = await mapPool(
    Array.from(changedIds),
    3,
    async (tid) => {
      try {
        const th = await gmailFetch(`/threads/${encodeURIComponent(tid)}?format=full`);
        return { tid, thread: th };
      } catch (err) {
        if (err?.status === 404) return { tid, removed: true };
        return null;
      }
    },
    80,
  );

  const updatedItems = [];
  const removedThreadIds = [];
  for (const entry of fetched) {
    if (!entry) continue;
    if (entry.removed) { removedThreadIds.push(entry.tid); continue; }
    const parsed = parseGmailThread(entry.thread, email);
    if (parsed) updatedItems.push(parsed);
  }

  return {
    needsFullRefresh: false,
    historyId: String(resData?.historyId || startHistoryId),
    updatedItems,
    removedThreadIds,
  };
}

const inlineCidCache = new Map();

function b64UrlToStandard(b64Url) {
  let b64 = String(b64Url || '').replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4) b64 += '=';
  return b64;
}

export async function resolveGmailInlineImages(inlineImages = []) {
  const cidMap = new Map();
  if (!inlineImages?.length) return cidMap;
  await mapPool(inlineImages, 4, async (img) => {
    if (!img?.cid) return;
    const key = `${img.messageId}:${img.attachmentId || img.cid}`;
    if (inlineCidCache.has(key)) {
      cidMap.set(img.cid, inlineCidCache.get(key));
      return;
    }
    let rawData = img.data;
    if (!rawData && img.attachmentId && img.messageId) {
      try {
        const res = await gmailFetch(`/messages/${encodeURIComponent(img.messageId)}/attachments/${encodeURIComponent(img.attachmentId)}`);
        rawData = res?.data || '';
      } catch {
        rawData = '';
      }
    }
    if (rawData) {
      const dataUrl = `data:${img.mimeType || 'image/png'};base64,${b64UrlToStandard(rawData)}`;
      inlineCidCache.set(key, dataUrl);
      cidMap.set(img.cid, dataUrl);
    }
  });
  return cidMap;
}

export async function downloadGmailAttachment(messageId, attachmentId, filename, mimeType = 'application/octet-stream') {
  const data = await gmailFetch(`/messages/${encodeURIComponent(messageId)}/attachments/${encodeURIComponent(attachmentId)}`);
  const bytes = decodeBase64UrlBytes(data?.data || '');
  const blob = new Blob([bytes], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || 'attachment';
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
