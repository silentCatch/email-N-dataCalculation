const STOP_WORDS = new Set([
  'is', 'are', 'was', 'were', 'be', 'been', 'being', 'the', 'a', 'an', 'and', 'or',
  'your', 'you', 'our', 'this', 'that', 'these', 'those', 'here', 'there', 'below',
  'above', 'click', 'link', 'button', 'please', 'kindly', 'with', 'from', 'for',
  'into', 'onto', 'will', 'would', 'should', 'could', 'can', 'may', 'has', 'have',
  'had', 'reset', 'change', 'changed', 'update', 'updated', 'required', 'expired',
  'created', 'sent', 'verify', 'confirm', 'enter', 'check', 'view', 'none', 'null',
  'undefined', 'not', 'available', 'pending', 'completed', 'successful', 'failed',
  'email', 'mail', 'message', 'account', 'password', 'user', 'number', 'code',
]);

const UPI_HANDLES = new Set([
  'okicici', 'oksbi', 'okhdfcbank', 'okaxis', 'ybl', 'ibl', 'axl', 'paytm',
  'upi', 'apl', 'icici', 'hdfcbank', 'sbi', 'axisbank', 'kotak', 'federal',
  'indus', 'yesbank', 'pnb', 'bob', 'barodapay', 'slice', 'cred', 'jupiteraxis', 'fi',
]);

function stripHtmlTagsToText(html) {
  return String(html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanUrl(rawUrl) {
  let u = String(rawUrl || '').trim().replace(/&amp;/g, '&');
  if (!/^https?:\/\//i.test(u)) return '';
  u = u.replace(/[),.;!?\]}>'"]+$/g, '');
  try {
    const parsed = new URL(u);
    return parsed.href;
  } catch {
    return u;
  }
}

export function extractEmailLinks(item) {
  const seen = new Map();
  const html = String(item?.bodyHtml || '');
  const text = String(item?.bodyText || '');

  const anchorRe = /<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))[^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = anchorRe.exec(html)) !== null) {
    const url = cleanUrl(m[1] || m[2] || m[3] || '');
    if (!url) continue;
    const label = stripHtmlTagsToText(m[4] || '').slice(0, 80);
    if (!seen.has(url)) {
      let domain = '';
      try { domain = new URL(url).hostname.replace(/^www\./, ''); } catch {}
      seen.set(url, { url, label: label || domain || url, domain });
    }
  }

  const urlRe = /https?:\/\/[^\s<>"'`)\]}]+/gi;
  const combinedText = `${text}\n${stripHtmlTagsToText(html)}`;
  while ((m = urlRe.exec(combinedText)) !== null) {
    const url = cleanUrl(m[0]);
    if (!url || seen.has(url)) continue;
    let domain = '';
    try { domain = new URL(url).hostname.replace(/^www\./, ''); } catch {}
    seen.set(url, { url, label: domain || url, domain });
  }

  return Array.from(seen.values());
}

function isUsefulToken(val, { requireDigitsOrSymbol = false } = {}) {
  const s = String(val || '').trim();
  if (s.length < 3) return false;
  const lower = s.toLowerCase();
  if (STOP_WORDS.has(lower)) return false;
  if (requireDigitsOrSymbol && !/[\d_@#*$!-]/.test(s)) return false;
  return true;
}

export function extractEmailEntities(item) {
  const htmlPlain = stripHtmlTagsToText(item?.bodyHtml || '');
  const text = [
    item?.subject || '',
    item?.bodyText || '',
    htmlPlain,
  ].join('\n');

  const results = [];
  const seen = new Set();
  const push = (label, value, kind) => {
    const clean = String(value || '').replace(/^[:=-\s]+|[\s.,;]+$/g, '').trim();
    if (!clean) return;
    const dedupKey = `${kind}:${clean.replace(/^#/, '').toLowerCase()}`;
    if (seen.has(dedupKey)) return;
    seen.add(dedupKey);
    results.push({ label, value: clean, kind });
  };

  let m;

  // 1. PAN Number (ABCDE1234F)
  const panRe = /\b([A-Z]{5}[0-9]{4}[A-Z])\b/g;
  while ((m = panRe.exec(text)) !== null) push('PAN', m[1], 'doc');

  // 2. GSTIN (22AAAAA0000A1Z5)
  const gstRe = /\b(\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z])\b/g;
  while ((m = gstRe.exec(text)) !== null) push('GSTIN', m[1], 'doc');

  // 3. IFSC Code (HDFC0001234)
  const ifscRe = /\b([A-Z]{4}0[A-Z0-9]{6})\b/g;
  while ((m = ifscRe.exec(text)) !== null) push('IFSC', m[1], 'bank');

  // 4. UPI IDs & Email IDs
  const upiEmails = new Set();
  const emailRe = /\b([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|[A-Za-z0-9._-]{2,}@[A-Za-z0-9]{2,})\b/g;
  while ((m = emailRe.exec(text)) !== null) {
    const addr = m[1];
    const handle = addr.split('@')[1]?.toLowerCase() || '';
    if (UPI_HANDLES.has(handle)) {
      upiEmails.add(addr.toLowerCase());
      push('UPI ID', addr, 'bank');
    } else if (/\.[A-Za-z]{2,}$/.test(addr)) {
      push('Email ID', addr, 'email');
    }
  }

  // 5. Aadhaar / VID (context-aware or masked XXXX-XXXX-1234)
  const aadhaarCtxRe = /\b(?:aadhaar|aadhar|uidai|vid)\b\s*(?:no\.?|number|#|:|-|\s+is)?\s*[:#=-]?\s*([X*x•\d]{4}[\s-]?[X*x•\d]{4}[\s-]?\d{4}(?:[\s-]?\d{4})?)/gi;
  while ((m = aadhaarCtxRe.exec(text)) !== null) push('Aadhaar/VID', m[1], 'doc');
  const maskedAadhaarRe = /\b([X*x•]{4}[\s-][X*x•]{4}[\s-]\d{4})\b/g;
  while ((m = maskedAadhaarRe.exec(text)) !== null) push('Aadhaar', m[1], 'doc');

  // 6. Bank Account, Card, SWIFT, IBAN
  const bankCtxRe = /\b(bank\s*(?:account|a\/c)|account\s*(?:no\.?|number|#)|a\/c\s*(?:no\.?|number|#)|acct\s*(?:no\.?|#)|card\s*(?:no\.?|ending|number|#)|routing\s*(?:no\.?|number)|micr(?:\s*code)?|sort\s*code)\b\s*(?:is\b)?\s*[:#=-]?\s*([X*x•\d][X*x•\d\s-]{3,22}\d)/gi;
  while ((m = bankCtxRe.exec(text)) !== null) {
    const rawKind = m[1].toLowerCase();
    const lbl = rawKind.includes('card') ? 'Card No' : rawKind.includes('routing') ? 'Routing No' : rawKind.includes('micr') ? 'MICR' : rawKind.includes('sort') ? 'Sort Code' : 'Bank A/C';
    push(lbl, m[2].replace(/\s+/g, ' '), 'bank');
  }
  const swiftRe = /\b(?:swift(?:\s*code|\s*bic)?|bic)\b\s*(?:is\b)?\s*[:#=-]?\s*([A-Z]{6}[A-Z0-9]{2}(?:[A-Z0-9]{3})?)\b/gi;
  while ((m = swiftRe.exec(text)) !== null) push('SWIFT/BIC', m[1], 'bank');
  const ibanRe = /\biban\b\s*(?:is\b)?\s*[:#=-]?\s*([A-Z]{2}\d{2}[A-Z0-9\s]{10,30})\b/gi;
  while ((m = ibanRe.exec(text)) !== null) push('IBAN', m[1].replace(/\s+/g, ''), 'bank');

  // 7. Documents: Passport, Driving Licence, Voter ID, TAN, CIN, Document No
  const docCtxRe = /\b(passport(?:\s*(?:no\.?|number|#))?|driving\s*licen[cs]e(?:\s*(?:no\.?|number|#))?|voter\s*id|epic\s*(?:no\.?|#)|tan(?:\s*(?:no\.?|#))?|cin(?:\s*(?:no\.?|#))?|document\s*(?:no\.?|number|id|#)|doc\s*(?:no\.?|id|#))\b\s*(?:is\b)?\s*[:#=-]?\s*([A-Z0-9][A-Z0-9/-]{4,24})/gi;
  while ((m = docCtxRe.exec(text)) !== null) {
    const k = m[1].toLowerCase();
    const lbl = k.includes('passport') ? 'Passport' : k.includes('driving') ? 'Driving Lic' : k.includes('voter') || k.includes('epic') ? 'Voter ID' : k.startsWith('tan') ? 'TAN' : k.startsWith('cin') ? 'CIN' : 'Doc No';
    if (isUsefulToken(m[2], { requireDigitsOrSymbol: true })) push(lbl, m[2], 'doc');
  }

  // 8. Transaction / UTR / Payment / Order / Invoice / Application / Ticket / Reference IDs
  const txnCtxRe = /\b(transaction\s*(?:id|no\.?|number|ref)?|txn\s*(?:id|no\.?|ref)?|utr(?:\s*(?:no\.?|number|id))?|rrn|payment\s*(?:id|ref|no\.?)|payout\s*(?:id|batch|#)|order\s*(?:id|no\.?|#)|invoice\s*(?:id|no\.?|#)|receipt\s*(?:id|no\.?)|reference\s*(?:id|no\.?|#)|ref\s*(?:id|no\.?|#)|application\s*(?:id|no\.?|#)|ticket\s*(?:id|no\.?|#)|booking\s*(?:id|ref|no\.?)|batch\s*(?:id|no\.?|#)|merchant\s*(?:id|#)|awb\s*(?:no\.?|#))\b(?:\s*(?:is\b|[:#=-]+)\s*|\s+)([A-Z0-9][A-Z0-9_/-]{3,34})/gi;
  while ((m = txnCtxRe.exec(text)) !== null) {
    const k = m[1].toLowerCase();
    const lbl = k.includes('utr') ? 'UTR' : k.includes('rrn') ? 'RRN' : k.includes('order') ? 'Order ID' : k.includes('invoice') ? 'Invoice No' : k.includes('application') ? 'App ID' : k.includes('ticket') ? 'Ticket ID' : k.includes('batch') ? 'Batch ID' : k.includes('merchant') ? 'Merchant ID' : k.includes('awb') ? 'AWB' : k.includes('ref') ? 'Ref ID' : 'Txn ID';
    if (isUsefulToken(m[2], { requireDigitsOrSymbol: true })) push(lbl, m[2], 'txn');
  }
  const prefixedTxnRe = /\b((?:pay|order|txn|tx|inv|utr|ch|pi|re|sub|cus|settle)_[A-Za-z0-9]{6,})\b/g;
  while ((m = prefixedTxnRe.exec(text)) !== null) push('Payment/Txn ID', m[1], 'txn');
  const hashCodeRe = /(?:^|\s)#([A-Z]{1,5}-\d{3,10})\b/g;
  while ((m = hashCodeRe.exec(text)) !== null) push('Ref/Batch', `#${m[1]}`, 'txn');
  const ordCodeRe = /\b((?:ORD|INV|TXN|UTR|APP|TKT)-\d{3,12})\b/g;
  while ((m = ordCodeRe.exec(text)) !== null) push('ID', m[1], 'txn');

  // 9. User ID / Username / Login / Customer / Student / Employee ID
  const userCtxRe = /\b(user\s*id|username|user\s*name|login\s*id|customer\s*id|client\s*id|member\s*id|student\s*id|candidate\s*id|employee\s*id|emp\s*id|roll\s*(?:no\.?|number)|registration\s*(?:id|no\.?|number)|portal\s*id)\b(?:\s*(?:is\b|[:#=-]+)\s*|\s+)([A-Za-z0-9._@+-]{3,48})/gi;
  while ((m = userCtxRe.exec(text)) !== null) {
    const k = m[1].toLowerCase();
    const lbl = k.includes('student') ? 'Student ID' : k.includes('customer') ? 'Customer ID' : k.includes('employee') || k.includes('emp') ? 'Emp ID' : k.includes('roll') ? 'Roll No' : k.includes('reg') ? 'Reg ID' : 'User ID';
    if (isUsefulToken(m[2]) && !upiEmails.has(m[2].toLowerCase())) push(lbl, m[2], 'auth');
  }

  // 10. Password / Passcode / PIN / OTP / Secret Key
  const passCtxRe = /\b(temp(?:orary)?\s*password|password|passcode|pass\s*code|secret\s*key|api\s*key|access\s*code|otp|verification\s*code|m-?pin|t-?pin)\b(?:\s*(?:is\b|[:=-]+)\s*|\s+)([^\s,;<>()"']{4,40})/gi;
  while ((m = passCtxRe.exec(text)) !== null) {
    const k = m[1].toLowerCase();
    const hasExplicitSep = /[:=-]/.test(m[0].slice(m[1].length, m[0].length - m[2].length));
    const lbl = k.includes('otp') || k.includes('verification') ? 'OTP/Code' : k.includes('pin') ? 'PIN' : k.includes('key') ? 'API/Secret' : 'Password';
    if (isUsefulToken(m[2], { requireDigitsOrSymbol: !hasExplicitSep })) push(lbl, m[2], 'auth');
  }

  return results;
}
