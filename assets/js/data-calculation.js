import { $, el, initPage, copyText, download, downloadBlob, toast, enhanceSelect } from './core.js?v=7';
import { MultiSelect } from './multiselect.js';
import { buildWorkbook, S } from './xlsx.js';
import { parseXlsxBuffer, parseDelimitedText } from './xlsx-reader.js';
import {
  parseGoogleSpreadsheetUrl,
  getGoogleReadAuthState,
  connectGoogleSheetsReader,
  disconnectGoogleSheetsReader,
  readGoogleSpreadsheetMeta,
  readGoogleSpreadsheetValues,
  tryFetchPublicGoogleXlsx,
  tryFetchPublicGoogleCsv,
} from './google-sheets.js?v=2';

const pageBase = document.body?.dataset.base ?? (location.pathname.includes('/tools/') ? '../' : '');
initPage({ active: 'data-calculation', base: pageBase });

const MIN_SOURCES = 2;
const MAX_SOURCES = 12;

const SOURCE_COLORS = [
  '#3b82f6', '#10b981', '#8b5cf6', '#f59e0b',
  '#ec4899', '#06b6d4', '#f97316', '#6366f1',
  '#14b8a6', '#e11d48', '#84cc16', '#0ea5e9',
];

const ui = {
  sourcesGrid: $('#dc-sources-grid'),
  sourceCount: $('#dc-source-count'),
  addSourceBtn: $('#dc-add-source-btn'),
  sampleBtn: $('#dc-sample-btn'),
  googleAuthBtn: $('#dc-google-auth-btn'),
  resetBtn: $('#dc-reset-btn'),

  conditionSelect: $('#dc-condition'),
  presetSelect: $('#dc-preset'),
  resultFormatSelect: $('#dc-result-format'),
  customLabelsWrap: $('#dc-custom-labels'),
  customPassInput: $('#dc-custom-pass'),
  customFailInput: $('#dc-custom-fail'),
  formulaHint: $('#dc-formula-hint'),
  calcColInput: $('#dc-calc-col'),
  sharedColsList: $('#dc-shared-cols-list'),
  optIgnoreCase: $('#dc-opt-ignore-case'),
  optTrim: $('#dc-opt-trim'),
  optNumEq: $('#dc-opt-num-eq'),
  optDateNorm: $('#dc-opt-date-norm'),
  optHorizontal: $('#dc-opt-horizontal'),
  compareBtn: $('#dc-compare-btn'),
  readyHint: $('#dc-ready-hint'),
  compareError: $('#dc-compare-error'),

  resultsSection: $('#dc-results-section'),
  resultCount: $('#dc-result-count'),
  showColsMount: $('#dc-show-cols-mount'),
  resultSearch: $('#dc-result-search'),
  statusFilter: $('#dc-status-filter'),
  copyBtn: $('#dc-copy-btn'),
  exportCsvBtn: $('#dc-export-csv-btn'),
  exportXlsxBtn: $('#dc-export-xlsx-btn'),
  statsStrip: $('#dc-stats-strip'),
  viewBar: $('#dc-view-bar'),
  viewSwitch: $('#dc-view-switch'),
  actionsWrap: $('#dc-actions-wrap'),
  actionsBtn: $('#dc-actions-btn'),
  actionsMenu: $('#dc-actions-menu'),
  emptyState: $('#dc-empty-state'),
  mobileCards: $('#dc-mobile-cards'),
  dockCount: $('#dc-dock-count'),
  dockCompareBtn: $('#dc-dock-compare-btn'),
  tableWrap: $('#dc-table-wrap'),
  thead: $('#dc-result-thead'),
  tbody: $('#dc-result-tbody'),
};

const calcPageEl = $('.page--calc');
const setResultView = (mode) => {
  if (!calcPageEl) return;
  calcPageEl.dataset.resultView = mode;
  for (const b of ui.viewSwitch?.querySelectorAll('[data-dc-view]') || []) {
    b.classList.toggle('is-active', b.dataset.dcView === mode);
  }
};
setResultView(window.innerWidth <= 768 ? 'cards' : 'table');

let nextSourceUid = 1;
function createSourceState(customLabel = null) {
  const uid = nextSourceUid++;
  return {
    uid,
    label: customLabel || `Sheet / File ${uid}`,
    url: '',
    kind: null,
    fileName: '',
    spreadsheetId: '',
    tabs: [],
    sheetData: new Map(),
    selectedTab: '',
    keyColumn: '',
    error: '',
    needsGoogleAuth: false,
    loading: false,
  };
}

const state = {
  sources: [createSourceState('Sheet / File 1'), createSourceState('Sheet / File 2')],
  allColumns: [],
  visibleColumnIds: [],
  comparisonRows: [],
  lastActiveSources: [],
  lastCalcCol: '',
  searchQuery: '',
  statusFilter: 'all',
  hasRunCompare: false,
};

const showColsSelect = new MultiSelect(ui.showColsMount, {
  placeholder: 'Show columns…',
  noun: 'columns',
  onChange: (selected) => {
    state.visibleColumnIds = selected;
    renderResultTable();
  },
});

function colIndexToLetter(idx) {
  let n = idx + 1, out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function colLetterToIndex(token) {
  const clean = String(token || '').trim().toUpperCase();
  if (!/^[A-Z]{1,3}$/.test(clean)) return -1;
  let n = 0;
  for (let i = 0; i < clean.length; i++) n = n * 26 + (clean.charCodeAt(i) - 64);
  return n - 1;
}

function normalizeHeaderRow(rawRows) {
  if (!rawRows || !rawRows.length) return { headers: [], dataRows: [] };
  const rawHead = rawRows[0].map((c, idx) => String(c ?? '').trim() || `Column ${colIndexToLetter(idx)}`);
  const seen = new Map();
  const headers = rawHead.map((h) => {
    const count = (seen.get(h) || 0) + 1;
    seen.set(h, count);
    return count > 1 ? `${h} (${count})` : h;
  });
  return { headers, dataRows: rawRows.slice(1) };
}

function getActiveTabName(src) {
  if (src.selectedTab && src.sheetData.has(src.selectedTab)) return src.selectedTab;
  return '';
}

function getSourceTable(src) {
  const tab = getActiveTabName(src);
  return tab ? (src.sheetData.get(tab) || null) : null;
}

function resolveColumnIndex(headers, query) {
  const q = String(query || '').trim();
  if (!q || !headers?.length) return -1;
  const exact = headers.findIndex((h) => h === q);
  if (exact !== -1) return exact;
  const ci = headers.findIndex((h) => h.toLowerCase() === q.toLowerCase());
  if (ci !== -1) return ci;
  const letterIdx = colLetterToIndex(q);
  if (letterIdx >= 0 && letterIdx < headers.length) return letterIdx;
  if (/^\d+$/.test(q)) {
    const numIdx = parseInt(q, 10) - 1;
    if (numIdx >= 0 && numIdx < headers.length) return numIdx;
  }
  return -1;
}

function autoPickKeyColumn(src) {
  const tbl = getSourceTable(src);
  if (!tbl || !tbl.headers.length) return;
  if (src.keyColumn && resolveColumnIndex(tbl.headers, src.keyColumn) !== -1) return;
  const otherCols = new Set();
  for (const other of state.sources) {
    if (other.uid === src.uid) continue;
    if (other.keyColumn) otherCols.add(other.keyColumn.toLowerCase());
    const ot = getSourceTable(other);
    if (ot) ot.headers.forEach((h) => otherCols.add(h.toLowerCase()));
  }
  const shared = tbl.headers.find((h) => otherCols.has(h.toLowerCase()));
  if (shared) { src.keyColumn = shared; return; }
  const commonKey = tbl.headers.find((h) => /^(id|order[_\s]?id|sku|email|code|key|phone|invoice|ref)/i.test(h));
  src.keyColumn = commonKey || tbl.headers[0];
}

const PRESET_CONFIG = {
  'all-union': { condition: 'all-union', resultFormat: 'detailed', ignoreCase: true, trim: true, numEq: false, dateNorm: false, horizontal: false, formulaHint: 'Multi-Sheet Union: Shows every key from S1..SN side-by-side (=FULL OUTER JOIN across loaded sheets).' },
  vlookup: { condition: 'vlookup-s1', resultFormat: 'found-missing', ignoreCase: true, trim: true, numEq: true, dateNorm: false, horizontal: false, formulaHint: 'Excel VLOOKUP Equivalent: =IFERROR(VLOOKUP(S1[Key], S2:SN, ColIndex, FALSE), "Not Found") — keeps all S1 rows & pulls matched columns.' },
  hlookup: { condition: 'vlookup-s1', resultFormat: 'match-mismatch', ignoreCase: true, trim: true, numEq: true, dateNorm: false, horizontal: true, formulaHint: 'Excel HLOOKUP Equivalent: =HLOOKUP(S1[Key], TransposedRange, RowIndex, FALSE) — treats Column A labels as headers & compares horizontally.' },
  'status-check': { condition: 'vlookup-s1', resultFormat: 'completed-pending', ignoreCase: true, trim: true, numEq: false, dateNorm: false, horizontal: false, formulaHint: 'Status Reconciliation: =IF(COUNTIF(S2:SN[Key], S1[Key])>0, "Completed", "Pending") — marks found keys Completed and missing ones Pending.' },
  'email-match': { condition: 'all-union', resultFormat: 'match-mismatch', ignoreCase: true, trim: true, numEq: false, dateNorm: false, horizontal: false, preferredKeyRe: /e[-_ ]?mail/i, formulaHint: 'Email Match: =IF(COUNTIF(S2[Email], LOWER(TRIM(S1[Email])))>0, "Match", "Mismatch") — ignores case & extra whitespace.' },
  'date-match': { condition: 'all-union', resultFormat: 'true-false', ignoreCase: true, trim: true, numEq: false, dateNorm: true, horizontal: false, preferredKeyRe: /date|time|created|updated|day/i, formulaHint: 'Date Match: =TEXT(DateA,"yyyy-mm-dd")=TEXT(DateB,"yyyy-mm-dd") — matches ISO, DD/MM/YYYY, DD-MMM-YYYY formats uniformly.' },
  'amount-diff': { condition: 'all-union', resultFormat: 'match-mismatch', ignoreCase: true, trim: true, numEq: true, dateNorm: false, horizontal: false, preferredCalcRe: /amount|price|total|cost|amt|qty|balance|fee/i, formulaHint: 'Amount Diff Calculation: Matches keys & calculates =SUM(S1..SN[Amount]) and Spread =MAX-MIN across sources.' },
  'only-missing': { condition: 'only-s1', resultFormat: 'completed-pending', ignoreCase: true, trim: true, numEq: false, dateNorm: false, horizontal: false, formulaHint: 'Missing Gap Finder: =FILTER(S1, ISNA(MATCH(S1[Key], S2:SN[Key], 0))) — lists rows present only in Sheet 1.' },
  duplicates: { condition: 'duplicates', resultFormat: 'true-false', ignoreCase: true, trim: true, numEq: false, dateNorm: false, horizontal: false, formulaHint: 'Duplicate Finder: =COUNTIF(Range, Key)>1 — flags keys appearing 2+ times inside any sheet.' },
};

function transposeSheetTable(tbl) {
  if (!tbl || !tbl.headers.length) return tbl;
  const raw = [tbl.headers, ...tbl.dataRows];
  const rowCount = raw.length;
  const colCount = raw.reduce((m, r) => Math.max(m, r.length), 0);
  if (colCount < 2) return tbl;
  const transposed = [];
  for (let c = 0; c < colCount; c++) {
    const newRow = [];
    for (let r = 0; r < rowCount; r++) newRow.push(raw[r]?.[c] ?? '');
    transposed.push(newRow);
  }
  return normalizeHeaderRow(transposed);
}

const MONTH_MAP = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

function normalizeDateKey(rawVal) {
  const s = String(rawVal ?? '').trim();
  if (!s) return '';
  let m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/.exec(s);
  if (m) return `date:${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(s);
  if (m) {
    const a = parseInt(m[1], 10), b = parseInt(m[2], 10);
    const month = b > 12 ? a : b, day = b > 12 ? b : a;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `date:${m[3]}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }
  m = /^(\d{1,2})[-\s]([A-Za-z]{3})[a-z]*[-\s,](\d{2,4})$/.exec(s);
  if (m && MONTH_MAP[m[2].toLowerCase()]) {
    const year = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `date:${year}-${String(MONTH_MAP[m[2].toLowerCase()]).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  return '';
}

function normalizeMatchKey(rawVal, { ignoreCase, trim, numEq, dateNorm }) {
  let s = String(rawVal ?? '');
  if (trim) s = s.trim();
  if (dateNorm && s !== '') {
    const dKey = normalizeDateKey(s);
    if (dKey) return dKey;
  }
  if (numEq && s !== '') {
    const cleaned = s.replace(/,/g, '');
    if (/^[+-]?\d+(\.\d+)?$/.test(cleaned)) {
      const n = Number(cleaned);
      if (Number.isFinite(n)) return `num:${n}`;
    }
  }
  if (ignoreCase) s = s.toLowerCase();
  return s;
}

function resolveResultLabel(row) {
  const mode = ui.resultFormatSelect?.value || 'match-mismatch';
  const isPass = row.statusKey === 'matched-all';
  if (mode === 'detailed') return { text: row.statusLabel, isPass };
  if (mode === 'completed-pending') return { text: isPass ? 'Completed' : 'Pending', isPass };
  if (mode === 'true-false') return { text: isPass ? 'TRUE' : 'FALSE', isPass };
  if (mode === 'yes-no') return { text: isPass ? 'Yes' : 'No', isPass };
  if (mode === 'found-missing') return { text: isPass ? 'Found' : 'Not Found', isPass };
  if (mode === 'custom') {
    return {
      text: isPass ? (ui.customPassInput?.value.trim() || 'Matched') : (ui.customFailInput?.value.trim() || 'Pending'),
      isPass,
    };
  }
  return { text: isPass ? 'Match' : (row.hasValueDiff ? 'Value Mismatch' : 'Mismatch'), isPass };
}

function applyPresetConfig(presetId) {
  const cfg = PRESET_CONFIG[presetId] || PRESET_CONFIG['all-union'];
  if (ui.conditionSelect) ui.conditionSelect.value = cfg.condition;
  if (ui.resultFormatSelect) ui.resultFormatSelect.value = cfg.resultFormat;
  if (ui.optIgnoreCase) ui.optIgnoreCase.checked = cfg.ignoreCase;
  if (ui.optTrim) ui.optTrim.checked = cfg.trim;
  if (ui.optNumEq) ui.optNumEq.checked = cfg.numEq;
  if (ui.optDateNorm) ui.optDateNorm.checked = cfg.dateNorm;
  if (ui.optHorizontal) ui.optHorizontal.checked = cfg.horizontal;
  if (ui.customLabelsWrap) ui.customLabelsWrap.hidden = cfg.resultFormat !== 'custom';
  if (ui.formulaHint) ui.formulaHint.textContent = cfg.formulaHint;

  let updatedSources = false;
  if (cfg.preferredKeyRe) {
    for (const src of state.sources) {
      const found = getSourceTable(src)?.headers?.find((h) => cfg.preferredKeyRe.test(h));
      if (found) { src.keyColumn = found; updatedSources = true; }
    }
  }
  if (cfg.preferredCalcRe && ui.calcColInput && !ui.calcColInput.value.trim()) {
    for (const src of state.sources) {
      const found = getSourceTable(src)?.headers?.find((h) => cfg.preferredCalcRe.test(h));
      if (found) { ui.calcColInput.value = found; break; }
    }
  }
  if (updatedSources) renderSourcesGrid();
}

function parseNumericValue(rawVal) {
  const s = String(rawVal ?? '').trim().replace(/[$₹€£,\s]/g, '');
  if (!s || !/^[+-]?\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function setCompareError(msg = '') {
  if (!ui.compareError) return;
  ui.compareError.textContent = msg;
  ui.compareError.hidden = !msg;
}

function updateGoogleAuthButton() {
  if (!ui.googleAuthBtn) return;
  const auth = getGoogleReadAuthState();
  ui.googleAuthBtn.disabled = !auth.configured;
  ui.googleAuthBtn.textContent = auth.connected ? 'Google Connected (Switch / Disconnect)' : 'Connect Google';
  ui.googleAuthBtn.classList.toggle('is-active', auth.connected);
}

function refreshSharedColumnsDatalist() {
  const all = new Set();
  for (const src of state.sources) getSourceTable(src)?.headers.forEach((h) => all.add(h));
  ui.sharedColsList?.replaceChildren(...Array.from(all).map((col) => el('option', { value: col })));
}

function updateReadyStatus() {
  const readyCount = state.sources.filter((s) => getSourceTable(s) !== null && Boolean(s.keyColumn?.trim())).length;
  const loadedCount = state.sources.filter((s) => getSourceTable(s) !== null).length;
  ui.sourceCount.textContent = `${state.sources.length} / ${MAX_SOURCES} Sources`;
  ui.addSourceBtn.disabled = state.sources.length >= MAX_SOURCES;
  if (loadedCount < 2) {
    ui.readyHint.textContent = `Load ${2 - loadedCount} more source${2 - loadedCount === 1 ? '' : 's'} to compare`;
  } else if (readyCount < 2) {
    ui.readyHint.textContent = 'Select tab and compare column for at least 2 sources';
  } else {
    ui.readyHint.textContent = `${readyCount} sources ready · Pick condition & click Compare Now`;
  }
  refreshSharedColumnsDatalist();
}

async function loadUploadedFile(src, file) {
  src.loading = true;
  src.error = '';
  src.needsGoogleAuth = false;
  renderSourcesGrid();
  try {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (ext === 'xls') throw new Error('Legacy .xls is not supported — please save as .xlsx or .csv.');
    const buf = await file.arrayBuffer();
    src.sheetData.clear();
    src.tabs = [];
    src.fileName = file.name;
    src.spreadsheetId = '';
    if (!src.label || /^Sheet \/ File \d+$/.test(src.label)) src.label = file.name.replace(/\.(xlsx|csv|tsv|txt)$/i, '');

    if (ext === 'xlsx' || ext === 'xlsm') {
      src.kind = 'xlsx';
      const parsed = await parseXlsxBuffer(buf);
      for (const sh of parsed.sheets) {
        src.tabs.push({ name: sh.name, sheetId: sh.name });
        src.sheetData.set(sh.name, normalizeHeaderRow(sh.rows));
      }
      if (!src.selectedTab || !src.sheetData.has(src.selectedTab)) src.selectedTab = src.tabs[0]?.name || '';
    } else {
      src.kind = 'csv';
      const rawRows = parseDelimitedText(new TextDecoder('utf-8').decode(buf));
      const tabName = file.name.replace(/\.(csv|tsv|txt)$/i, '') || 'Sheet1';
      src.tabs.push({ name: tabName, sheetId: tabName });
      src.sheetData.set(tabName, normalizeHeaderRow(rawRows));
      src.selectedTab = tabName;
    }
    autoPickKeyColumn(src);
    toast(`Loaded "${file.name}" (${src.tabs.length} tab${src.tabs.length === 1 ? '' : 's'})`);
  } catch (err) {
    src.error = err?.message || 'Could not parse this file.';
  } finally {
    src.loading = false;
    renderSourcesGrid();
    updateReadyStatus();
  }
}

async function fetchGoogleTab(src, tabTitle, { allowPrompt = false } = {}) {
  if (!src.spreadsheetId) return;
  if (src.sheetData.has(tabTitle)) {
    src.selectedTab = tabTitle;
    autoPickKeyColumn(src);
    renderSourcesGrid();
    updateReadyStatus();
    return;
  }
  src.loading = true;
  src.error = '';
  renderSourcesGrid();
  try {
    const rawRows = (getGoogleReadAuthState().connected || allowPrompt)
      ? await readGoogleSpreadsheetValues(src.spreadsheetId, tabTitle, { allowPrompt })
      : parseDelimitedText(await tryFetchPublicGoogleCsv(src.spreadsheetId, { sheetTitle: tabTitle }));
    src.sheetData.set(tabTitle, normalizeHeaderRow(rawRows));
    if (!src.tabs.some((t) => t.name === tabTitle)) src.tabs.push({ name: tabTitle, sheetId: tabTitle });
    src.selectedTab = tabTitle;
    autoPickKeyColumn(src);
  } catch (err) {
    src.error = err?.message || 'Could not load tab.';
    if (err?.code === 'AUTH_REQUIRED') src.needsGoogleAuth = true;
  } finally {
    src.loading = false;
    renderSourcesGrid();
    updateReadyStatus();
  }
}

async function loadSourceUrl(src, { allowPrompt = false } = {}) {
  const url = String(src.url || '').trim();
  if (!url) { src.error = 'Paste a Google Spreadsheet URL or upload an Excel/CSV file.'; renderSourcesGrid(); return; }
  src.loading = true; src.error = ''; src.needsGoogleAuth = false; renderSourcesGrid();

  try {
    const gInfo = parseGoogleSpreadsheetUrl(url);
    if (gInfo) {
      src.kind = 'gsheet';
      const prevSid = src.spreadsheetId;
      src.spreadsheetId = gInfo.spreadsheetId;
      if ((prevSid && prevSid !== gInfo.spreadsheetId) || /^gid:\d+$/.test(src.selectedTab || '')) {
        src.selectedTab = '';
      }
      src.sheetData.clear(); src.tabs = [];
      const auth = getGoogleReadAuthState();
      if (auth.connected || allowPrompt) {
        const meta = await readGoogleSpreadsheetMeta(gInfo.spreadsheetId, { allowPrompt });
        updateGoogleAuthButton();
        src.fileName = meta.title;
        if (!src.label || /^Sheet \/ File \d+$/.test(src.label)) src.label = meta.title;
        src.tabs = meta.tabs.map((t) => ({ name: t.title, sheetId: t.sheetId }));
        let targetTab = src.tabs[0]?.name || 'Sheet1';
        if (src.selectedTab && src.tabs.some((t) => t.name.toLowerCase() === src.selectedTab.toLowerCase())) {
          targetTab = src.tabs.find((t) => t.name.toLowerCase() === src.selectedTab.toLowerCase()).name;
        } else if (gInfo.gid) {
          const gidTab = src.tabs.find((t) => t.sheetId === gInfo.gid);
          if (gidTab) targetTab = gidTab.name;
        }
        src.sheetData.set(targetTab, normalizeHeaderRow(await readGoogleSpreadsheetValues(gInfo.spreadsheetId, targetTab, { allowPrompt })));
        src.selectedTab = targetTab;
      } else {
        const xlsxBuf = await tryFetchPublicGoogleXlsx(gInfo.spreadsheetId);
        if (xlsxBuf) {
          const parsed = await parseXlsxBuffer(xlsxBuf);
          for (const sh of parsed.sheets) {
            src.tabs.push({ name: sh.name, sheetId: sh.name });
            src.sheetData.set(sh.name, normalizeHeaderRow(sh.rows));
          }
          let targetTab = src.tabs[0]?.name || 'Sheet1';
          if (src.selectedTab && src.tabs.some((t) => t.name.toLowerCase() === src.selectedTab.toLowerCase())) {
            targetTab = src.tabs.find((t) => t.name.toLowerCase() === src.selectedTab.toLowerCase()).name;
          } else if (gInfo.gid && gInfo.gid !== '0' && src.tabs.length > 1) {
            try {
              const gidRows = normalizeHeaderRow(parseDelimitedText(await tryFetchPublicGoogleCsv(gInfo.spreadsheetId, { gid: gInfo.gid })));
              const gidSig = gidRows.headers.join('|').toLowerCase();
              const matched = src.tabs.find((t) => (src.sheetData.get(t.name)?.headers.join('|').toLowerCase() || '') === gidSig);
              if (matched) targetTab = matched.name;
            } catch {}
          }
          src.selectedTab = targetTab;
          src.fileName = `Google Sheet (${src.tabs.length} tab${src.tabs.length === 1 ? '' : 's'})`;
        } else {
          const csvText = await tryFetchPublicGoogleCsv(gInfo.spreadsheetId, { gid: gInfo.gid, sheetTitle: src.selectedTab || '' });
          const tabName = src.selectedTab || (gInfo.gid ? `gid:${gInfo.gid}` : 'Sheet1');
          src.tabs = [{ name: tabName, sheetId: gInfo.gid || tabName }];
          src.sheetData.set(tabName, normalizeHeaderRow(parseDelimitedText(csvText)));
          src.selectedTab = tabName;
          src.fileName = `Google Sheet (${gInfo.spreadsheetId.slice(0, 8)}…)`;
        }
      }
      autoPickKeyColumn(src);
      toast(`Loaded Google Sheet "${src.label}"`);
    } else {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Could not fetch URL (${res.status}).`);
      src.sheetData.clear(); src.tabs = [];
      if (/\.xlsx(\?|$)/i.test(url)) {
        src.kind = 'xlsx';
        const parsed = await parseXlsxBuffer(await res.arrayBuffer());
        for (const sh of parsed.sheets) { src.tabs.push({ name: sh.name, sheetId: sh.name }); src.sheetData.set(sh.name, normalizeHeaderRow(sh.rows)); }
        src.selectedTab = src.selectedTab && src.sheetData.has(src.selectedTab) ? src.selectedTab : (src.tabs[0]?.name || '');
      } else {
        src.kind = 'csv';
        const tabName = src.selectedTab || 'Sheet1';
        src.tabs = [{ name: tabName, sheetId: tabName }];
        src.sheetData.set(tabName, normalizeHeaderRow(parseDelimitedText(await res.text())));
        src.selectedTab = tabName;
      }
      autoPickKeyColumn(src);
      toast(`Loaded "${src.label}"`);
    }
  } catch (err) {
    src.error = err?.message || 'Could not load URL.';
    if (err?.code === 'AUTH_REQUIRED') src.needsGoogleAuth = true;
  } finally {
    src.loading = false;
    renderSourcesGrid();
    updateReadyStatus();
  }
}

function renderSourcesGrid() {
  const canRemove = state.sources.length > MIN_SOURCES;
  const cards = state.sources.map((src, idx) => {
    const color = SOURCE_COLORS[idx % SOURCE_COLORS.length];
    const tbl = getSourceTable(src);

    const fileInput = el('input', {
      type: 'file', class: 'dc-file-input', accept: '.xlsx,.xlsm,.csv,.tsv,.txt',
      onchange: (e) => { const f = e.target.files?.[0]; if (f) loadUploadedFile(src, f); e.target.value = ''; },
    });
    const urlInput = el('input', {
      type: 'text', class: 'input', placeholder: 'Paste Google Spreadsheet URL or CSV/XLSX link...', value: src.url,
      oninput: (e) => { src.url = e.target.value; },
      onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); loadSourceUrl(src, { allowPrompt: getGoogleReadAuthState().connected }); } },
    });
    const tabOptions = [
      el('option', { value: '', text: 'Select tab…', selected: !src.selectedTab }),
      ...src.tabs.map((t) => el('option', { value: t.name, text: t.name, selected: t.name === src.selectedTab })),
    ];
    const tabSelect = el('select', {
      class: 'select',
      'aria-label': `Select tab for ${src.label}`,
      disabled: src.tabs.length === 0,
      onchange: (e) => {
        src.selectedTab = e.target.value;
        if (!src.selectedTab) {
          src.keyColumn = '';
          renderSourcesGrid();
          updateReadyStatus();
          return;
        }
        if (src.kind === 'gsheet' && src.spreadsheetId && !src.sheetData.has(src.selectedTab)) {
          src.keyColumn = '';
          fetchGoogleTab(src, src.selectedTab, { allowPrompt: getGoogleReadAuthState().connected });
        } else {
          const nextTbl = getSourceTable(src);
          if (nextTbl && resolveColumnIndex(nextTbl.headers, src.keyColumn) === -1) src.keyColumn = '';
          autoPickKeyColumn(src);
          renderSourcesGrid();
          updateReadyStatus();
        }
      },
    }, tabOptions);
    tabSelect.value = src.tabs.some((t) => t.name === src.selectedTab) ? src.selectedTab : '';
    const tabClearBtn = tabSelect.value
      ? el('button', {
          type: 'button',
          class: 'dc-clear-btn',
          title: 'Clear selected tab',
          'aria-label': 'Clear selected tab',
          text: '×',
          onclick: () => {
            src.selectedTab = '';
            src.keyColumn = '';
            renderSourcesGrid();
            updateReadyStatus();
          },
        })
      : null;

    const headers = tbl?.headers || [];
    const matchedHeader = src.keyColumn
      ? (headers.find((h) => h.toLowerCase() === src.keyColumn.toLowerCase()) || '')
      : '';
    const colOptions = [
      el('option', { value: '', text: 'Select column…', selected: !matchedHeader }),
      ...headers.map((h, ci) => el('option', {
        value: h,
        text: `${h} (${colIndexToLetter(ci)})`,
        selected: Boolean(matchedHeader && h === matchedHeader),
      })),
    ];
    const colSelect = el('select', {
      class: 'select',
      'aria-label': `Select compare column for ${src.label}`,
      disabled: headers.length === 0,
      onchange: (e) => {
        src.keyColumn = e.target.value;
        renderSourcesGrid();
        updateReadyStatus();
      },
    }, colOptions);
    colSelect.value = matchedHeader;
    const colClearBtn = colSelect.value
      ? el('button', {
          type: 'button',
          class: 'dc-clear-btn',
          title: 'Clear selected column',
          'aria-label': 'Clear selected column',
          text: '×',
          onclick: () => {
            src.keyColumn = '';
            renderSourcesGrid();
            updateReadyStatus();
          },
        })
      : null;

    const statusText = src.loading ? 'Loading…' : src.error ? 'Error' : tbl ? `${tbl.dataRows.length.toLocaleString()} rows · ${tbl.headers.length} cols` : (src.tabs.length ? 'Select tab' : 'Not loaded');
    const card = el('article', { class: `dc-source-card${tbl ? ' is-loaded' : ''}`, style: `--src-color: ${color}` }, [
      el('div', { class: 'dc-src-head' }, [
        el('div', { class: 'dc-src-title-wrap' }, [
          el('span', { class: 'dc-src-pill', text: `S${idx + 1}` }),
          el('input', { type: 'text', class: 'dc-src-name', value: src.label, oninput: (e) => { src.label = e.target.value; } }),
        ]),
        el('div', { class: 'dc-src-meta' }, [
          el('span', { class: `dc-src-status${tbl ? ' is-ok' : (src.error ? ' is-err' : '')}`, text: statusText }),
          canRemove ? el('button', { type: 'button', class: 'dc-src-remove', text: '×', onclick: () => { state.sources.splice(idx, 1); renderSourcesGrid(); updateReadyStatus(); } }) : null,
        ]),
      ]),
      el('div', { class: 'dc-url-row' }, [
        urlInput,
        el('button', { type: 'button', class: 'btn btn--sm', text: src.loading ? 'Loading…' : 'Load URL', disabled: Boolean(src.loading), onclick: () => loadSourceUrl(src, { allowPrompt: getGoogleReadAuthState().connected }) }),
      ]),
      el('div', { class: 'dc-drop-row' }, [
        el('span', { class: 'dc-drop-row__label', text: src.fileName ? `Loaded: ${src.fileName}` : 'Drop .xlsx / .csv here or choose file' }),
        fileInput,
        el('button', { type: 'button', class: 'btn btn--sm', text: 'Upload File', onclick: () => fileInput.click() }),
      ]),
      el('div', { class: 'dc-src-selectors' }, [
        el('div', { class: 'dc-src-field' }, [el('label', { text: 'Tab / Sheet Name' }), el('div', { class: 'dc-select-wrap' }, [tabSelect, tabClearBtn])]),
        el('div', { class: 'dc-src-field' }, [el('label', { text: 'Compare Column (Key)' }), el('div', { class: 'dc-select-wrap' }, [colSelect, colClearBtn])]),
      ]),
      src.error ? el('div', { class: 'dc-src-error' }, [
        el('span', { text: src.error }),
        src.needsGoogleAuth ? el('button', { type: 'button', class: 'btn btn--xs btn--primary', style: 'margin-left: 8px;', text: 'Connect Google & Retry', onclick: () => loadSourceUrl(src, { allowPrompt: true }) }) : null,
      ]) : null,
    ]);
    card.addEventListener('dragover', (e) => { e.preventDefault(); card.classList.add('is-dragover'); });
    card.addEventListener('dragleave', () => card.classList.remove('is-dragover'));
    card.addEventListener('drop', (e) => { e.preventDefault(); card.classList.remove('is-dragover'); const f = e.dataTransfer?.files?.[0]; if (f) loadUploadedFile(src, f); });
    return card;
  });
  ui.sourcesGrid.replaceChildren(...cards);
}

function runComparison() {
  setCompareError('');
  const loadedSources = [];
  const horizontalMode = Boolean(ui.optHorizontal?.checked);

  for (let i = 0; i < state.sources.length; i++) {
    const src = state.sources[i];
    const rawTbl = getSourceTable(src);
    if (!rawTbl) continue;
    const tbl = horizontalMode ? transposeSheetTable(rawTbl) : rawTbl;
    if (!src.keyColumn.trim()) {
      setCompareError(`Source ${i + 1} (“${src.label}”): Please select a Compare Column.`);
      return;
    }
    const keyIdx = resolveColumnIndex(tbl.headers, src.keyColumn.trim());
    if (keyIdx === -1) {
      setCompareError(`Source ${i + 1} (“${src.label}”): Column “${src.keyColumn}” was not found in tab “${getActiveTabName(src)}”.`);
      return;
    }
    if (!horizontalMode) src.keyColumn = tbl.headers[keyIdx];
    loadedSources.push({
      sourceIndex: i, tag: `S${i + 1}`, color: SOURCE_COLORS[i % SOURCE_COLORS.length],
      label: src.label || `Source ${i + 1}`, tabName: getActiveTabName(src),
      headers: tbl.headers, dataRows: tbl.dataRows, keyIdx,
    });
  }

  if (loadedSources.length < 2) { setCompareError('Load at least 2 spreadsheets or Excel/CSV files before running Compare.'); return; }

  const rules = {
    ignoreCase: ui.optIgnoreCase.checked, trim: ui.optTrim.checked,
    numEq: ui.optNumEq.checked, dateNorm: Boolean(ui.optDateNorm?.checked),
  };
  const condition = ui.conditionSelect.value;
  const calcColQuery = ui.calcColInput.value.trim();
  for (const ls of loadedSources) ls.calcIdx = calcColQuery ? resolveColumnIndex(ls.headers, calcColQuery) : -1;

  const keyMap = new Map();
  const totalSources = loadedSources.length;

  loadedSources.forEach((ls, pos) => {
    for (const row of ls.dataRows) {
      const rawKey = row[ls.keyIdx] ?? '';
      const trimmedKey = String(rawKey).trim();
      if (!trimmedKey) continue;
      const normKey = normalizeMatchKey(rawKey, rules);
      let entry = keyMap.get(normKey);
      if (!entry) {
        entry = { normKey, displayKey: trimmedKey, perSource: loadedSources.map(() => []) };
        keyMap.set(normKey, entry);
      }
      entry.perSource[pos].push(row);
    }
  });

  const computed = [];
  for (const entry of keyMap.values()) {
    const presentPositions = [];
    let hasDuplicates = false;
    for (let pos = 0; pos < totalSources; pos++) {
      if (entry.perSource[pos].length > 0) presentPositions.push(pos);
      if (entry.perSource[pos].length > 1) hasDuplicates = true;
    }

    const presentCount = presentPositions.length;
    const isMatchedAll = presentCount === totalSources;
    const isOnlyS1 = presentCount === 1 && presentPositions[0] === 0;
    const isOnlyOne = presentCount === 1;

    const calcNums = [], calcRawVals = [];
    if (calcColQuery) {
      for (let pos = 0; pos < totalSources; pos++) {
        const ls = loadedSources[pos];
        const firstRow = entry.perSource[pos][0];
        if (firstRow && ls.calcIdx !== -1) {
          const v = String(firstRow[ls.calcIdx] ?? '').trim();
          calcRawVals.push(v);
          const n = parseNumericValue(v);
          if (n !== null) calcNums.push({ pos, tag: ls.tag, val: n });
        }
      }
    }

    let hasValueDiff = false, calcDiffStr = '', calcSumStr = '';
    if (calcColQuery) {
      if (calcNums.length >= 2) {
        const minN = Math.min(...calcNums.map((x) => x.val));
        const maxN = Math.max(...calcNums.map((x) => x.val));
        const sumN = calcNums.reduce((a, b) => a + b.val, 0);
        const spread = Number((maxN - minN).toFixed(6));
        hasValueDiff = Math.abs(spread) > 1e-9;
        calcDiffStr = spread === 0 ? '0' : String(spread);
        calcSumStr = String(Number(sumN.toFixed(6)));
      } else {
        const uniq = new Set(calcRawVals.map((v) => (rules.ignoreCase ? v.toLowerCase() : v)));
        hasValueDiff = uniq.size > 1;
        calcDiffStr = hasValueDiff ? 'Text differs' : (calcRawVals.length >= 2 ? 'Match' : '');
      }
    } else if (presentCount >= 2) {
      const firstPos = presentPositions[0];
      const baseHeaders = loadedSources[firstPos].headers;
      const baseRow = entry.perSource[firstPos][0];
      for (let c = 0; c < baseHeaders.length; c++) {
        if (c === loadedSources[firstPos].keyIdx) continue;
        const hLower = baseHeaders[c].toLowerCase();
        const baseVal = String(baseRow[c] ?? '').trim();
        for (let k = 1; k < presentPositions.length; k++) {
          const pIdx = presentPositions[k];
          const otherIdx = loadedSources[pIdx].headers.findIndex((oh) => oh.toLowerCase() === hLower);
          if (otherIdx === -1) continue;
          const otherVal = String(entry.perSource[pIdx][0][otherIdx] ?? '').trim();
          if ((rules.ignoreCase ? baseVal.toLowerCase() : baseVal) !== (rules.ignoreCase ? otherVal.toLowerCase() : otherVal)) {
            hasValueDiff = true;
            break;
          }
        }
        if (hasValueDiff) break;
      }
    }

    let statusKey = 'partial', statusLabel = `Partial (${presentCount}/${totalSources})`;
    if (isMatchedAll && hasValueDiff) { statusKey = 'diff'; statusLabel = 'Value Diff'; }
    else if (isMatchedAll) { statusKey = 'matched-all'; statusLabel = 'Matched All'; }
    else if (isOnlyOne) { statusKey = 'only-one'; statusLabel = `Only in ${loadedSources[presentPositions[0]].tag}`; }
    else if (hasValueDiff) { statusKey = 'diff'; statusLabel = `Partial + Diff (${presentCount}/${totalSources})`; }

    const isInS1 = entry.perSource[0].length > 0;
    if (condition === 'match-all' && !isMatchedAll) continue;
    if (condition === 'missing-any' && isMatchedAll) continue;
    if (condition === 'only-s1' && !isOnlyS1) continue;
    if (condition === 'vlookup-s1' && !isInS1) continue;
    if (condition === 'value-diff' && !hasValueDiff) continue;
    if (condition === 'duplicates' && !hasDuplicates) continue;

    computed.push({
      displayKey: entry.displayKey,
      statusKey,
      statusLabel,
      hasDuplicates,
      hasValueDiff,
      presentCount,
      foundInStr: presentPositions.map((p) => entry.perSource[p].length > 1 ? `${loadedSources[p].tag} (×${entry.perSource[p].length})` : loadedSources[p].tag).join(', '),
      missingStr: loadedSources.filter((_, pos) => entry.perSource[pos].length === 0).map((ls) => ls.tag).join(', ') || '—',
      calcDiffStr,
      calcSumStr,
      perSource: entry.perSource,
    });
  }

  state.lastActiveSources = loadedSources;
  state.lastCalcCol = calcColQuery;
  state.comparisonRows = computed;
  state.hasRunCompare = true;

  const colOptions = [
    { id: '__key', label: 'Compare Key', meta: 'Key', kind: 'meta' },
    { id: '__status', label: 'Result (Status)', meta: 'Result', kind: 'meta' },
    { id: '__found', label: 'Found In Sources', meta: `${loadedSources.length} src`, kind: 'meta' },
    { id: '__missing', label: 'Missing In', meta: 'Gap', kind: 'meta' },
  ];
  if (calcColQuery) {
    colOptions.push(
      { id: '__calc_diff', label: `Diff (${calcColQuery})`, meta: 'Calc', kind: 'meta' },
      { id: '__calc_sum', label: `Sum (${calcColQuery})`, meta: 'Calc', kind: 'meta' },
    );
  }
  const defaultSelected = ['__key', '__status', '__found'];
  if (calcColQuery) defaultSelected.push('__calc_diff', '__calc_sum');

  loadedSources.forEach((ls, pos) => {
    ls.headers.forEach((hdr, cIdx) => {
      const id = `src:${pos}:${cIdx}`;
      colOptions.push({ id, label: `[${ls.tag}] ${hdr}`, meta: ls.label, kind: 'source', sourcePos: pos, colIdx: cIdx, tag: ls.tag, color: ls.color, hdr });
      if (cIdx !== ls.keyIdx && (ls.headers.length <= 6 || cIdx < 5 || (calcColQuery && cIdx === ls.calcIdx))) {
        defaultSelected.push(id);
      }
    });
  });

  const prevValid = new Set(colOptions.map((c) => c.id));
  const kept = state.visibleColumnIds.filter((id) => prevValid.has(id));
  const nextSelection = kept.length >= 2 ? kept : defaultSelected;
  state.allColumns = colOptions;
  state.visibleColumnIds = nextSelection;
  showColsSelect.setOptions(colOptions.map((c) => ({ value: c.id, label: c.label, meta: c.meta })), { keepSelection: false });
  showColsSelect.setSelected(nextSelection);

  renderStatsStrip();
  renderResultTable();
  ui.resultsSection?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  toast(`Compared ${loadedSources.length} sources · ${computed.length.toLocaleString()} result row${computed.length === 1 ? '' : 's'}`);
}

function getFilteredResultRows() {
  const q = state.searchQuery.trim().toLowerCase();
  const statusF = state.statusFilter;
  const cols = state.allColumns.filter((c) => state.visibleColumnIds.includes(c.id));
  return state.comparisonRows.filter((row) => {
    if (statusF !== 'all') {
      if (statusF === 'dup') { if (!row.hasDuplicates) return false; }
      else if (statusF === 'diff') { if (!row.hasValueDiff) return false; }
      else if (row.statusKey !== statusF) return false;
    }
    if (!q) return true;
    if (row.displayKey.toLowerCase().includes(q) || row.statusLabel.toLowerCase().includes(q) || row.foundInStr.toLowerCase().includes(q)) return true;
    for (const c of cols) {
      if (c.kind === 'source') {
        const r = row.perSource[c.sourcePos]?.[0];
        if (r && String(r[c.colIdx] ?? '').toLowerCase().includes(q)) return true;
      }
    }
    return false;
  });
}

function renderStatsStrip() {
  const rows = state.comparisonRows;
  if (!state.hasRunCompare) { ui.statsStrip.hidden = true; return; }
  let matchedAll = 0, partial = 0, onlyOne = 0, diffs = 0, dups = 0;
  for (const r of rows) {
    if (r.statusKey === 'matched-all') matchedAll++;
    else if (r.statusKey === 'partial') partial++;
    else if (r.statusKey === 'only-one') onlyOne++;
    if (r.hasValueDiff) diffs++;
    if (r.hasDuplicates) dups++;
  }
  const pills = [
    { key: 'all', label: 'All Keys', num: rows.length },
    { key: 'matched-all', label: 'Matched All', num: matchedAll },
    { key: 'partial', label: 'Partial Match', num: partial },
    { key: 'only-one', label: 'Single Source', num: onlyOne },
    { key: 'diff', label: 'Value Diffs', num: diffs },
    { key: 'dup', label: 'Duplicates', num: dups },
  ];
  ui.statsStrip.replaceChildren(...pills.map((p) => el('button', {
    type: 'button',
    class: `dc-stat-pill${state.statusFilter === p.key ? ' is-active' : ''}`,
    onclick: () => { state.statusFilter = p.key; ui.statusFilter.value = p.key; renderStatsStrip(); renderResultTable(); },
  }, [el('span', { text: p.label }), el('span', { class: 'dc-stat-pill__num', text: p.num.toLocaleString() })])));
  ui.statsStrip.hidden = false;
}

function getCellPlainValue(row, col) {
  if (col.id === '__key') return row.displayKey;
  if (col.id === '__status') return resolveResultLabel(row).text;
  if (col.id === '__found') return row.foundInStr;
  if (col.id === '__missing') return row.missingStr;
  if (col.id === '__calc_diff') return row.calcDiffStr;
  if (col.id === '__calc_sum') return row.calcSumStr;
  if (col.kind === 'source') {
    const matches = row.perSource[col.sourcePos];
    return matches?.length ? String(matches[0][col.colIdx] ?? '') : '';
  }
  return '';
}

function renderResultTable() {
  const activeCols = state.allColumns.filter((c) => state.visibleColumnIds.includes(c.id));
  const filteredRows = getFilteredResultRows();
  const hasData = state.hasRunCompare && activeCols.length > 0;
  ui.emptyState.hidden = hasData;
  ui.tableWrap.hidden = !hasData;
  if (ui.viewBar) ui.viewBar.hidden = !hasData;
  if (ui.mobileCards) ui.mobileCards.hidden = !hasData;
  ui.resultCount.textContent = `${filteredRows.length.toLocaleString()} row${filteredRows.length === 1 ? '' : 's'}`;
  if (ui.dockCount) {
    ui.dockCount.textContent = filteredRows.length > 99 ? '99+' : String(filteredRows.length);
    ui.dockCount.hidden = !hasData || filteredRows.length === 0;
  }
  const canExport = state.hasRunCompare && filteredRows.length > 0 && activeCols.length > 0;
  ui.copyBtn.disabled = !canExport;
  ui.exportCsvBtn.disabled = !canExport;
  ui.exportXlsxBtn.disabled = !canExport;
  if (ui.actionsBtn) ui.actionsBtn.disabled = !canExport;
  for (const actBtn of ui.actionsMenu?.querySelectorAll('[data-dc-action]') || []) {
    actBtn.disabled = !canExport;
  }
  if (!hasData) {
    ui.mobileCards?.replaceChildren();
    return;
  }

  ui.thead.replaceChildren(el('tr', {}, activeCols.map((c) => c.kind === 'source'
    ? el('th', {}, [el('span', { class: 'dc-src-tag', style: `background: ${c.color}`, text: c.tag }), el('span', { text: c.hdr })])
    : el('th', { text: c.label }))));

  const MAX_RENDER = 1500;
  const frag = document.createDocumentFragment();
  for (const row of filteredRows.slice(0, MAX_RENDER)) {
    const tr = document.createElement('tr');
    for (const col of activeCols) {
      const td = document.createElement('td');
      if (col.id === '__status') {
        const res = resolveResultLabel(row);
        const badgeCls = res.isPass ? 'dc-badge--matched' : row.statusKey === 'diff' ? 'dc-badge--diff' : row.statusKey === 'only-one' ? 'dc-badge--only' : 'dc-badge--partial';
        td.appendChild(el('span', { class: `dc-badge ${badgeCls}`, text: res.text }));
      } else if (col.kind === 'source') {
        const matches = row.perSource[col.sourcePos];
        if (!matches || !matches.length) { td.className = 'dc-cell-missing'; td.textContent = '—'; }
        else {
          const val = String(matches[0][col.colIdx] ?? '');
          td.textContent = matches.length > 1 ? `${val} (×${matches.length})` : (val || '—');
          if (row.hasValueDiff && state.lastCalcCol && col.hdr.toLowerCase() === state.lastCalcCol.toLowerCase()) td.classList.add('dc-cell-diff');
        }
      } else {
        const v = getCellPlainValue(row, col);
        td.textContent = v || '—';
        if (col.id === '__calc_diff' || col.id === '__calc_sum') {
          td.classList.add('dc-cell-num');
          if (col.id === '__calc_diff' && row.hasValueDiff) td.classList.add('dc-cell-diff');
        }
      }
      tr.appendChild(td);
    }
    frag.appendChild(tr);
  }
  ui.tbody.replaceChildren(frag);
  renderMobileResultCards(filteredRows, activeCols);
  if (filteredRows.length > MAX_RENDER) ui.resultCount.textContent = `Showing ${MAX_RENDER.toLocaleString()} of ${filteredRows.length.toLocaleString()} rows`;
}

function renderMobileResultCards(filteredRows, activeCols) {
  if (!ui.mobileCards) return;
  const MAX_CARDS = 250;
  const cardFrag = document.createDocumentFragment();
  for (const row of filteredRows.slice(0, MAX_CARDS)) {
    const res = resolveResultLabel(row);
    const badgeCls = res.isPass ? 'dc-badge--matched' : row.statusKey === 'diff' ? 'dc-badge--diff' : row.statusKey === 'only-one' ? 'dc-badge--only' : 'dc-badge--partial';
    const cardTone = res.isPass ? 'dc-m-card--matched' : row.statusKey === 'diff' ? 'dc-m-card--diff' : row.statusKey === 'only-one' ? 'dc-m-card--only' : 'dc-m-card--partial';
    const detailCols = activeCols.filter((c) => c.id !== '__key' && c.id !== '__status' && c.id !== '__found');
    cardFrag.appendChild(el('article', { class: `dc-m-card ${cardTone}` }, [
      el('div', { class: 'dc-m-card__top' }, [
        el('div', { class: 'dc-m-card__key', text: row.displayKey || '—' }),
        el('span', { class: `dc-badge ${badgeCls}`, text: res.text }),
      ]),
      el('div', { class: 'dc-m-card__meta' }, [
        el('span', { text: `Found: ${row.foundInStr || '—'}` }),
        row.missingStr && row.missingStr !== '—' ? el('span', { text: `· Missing: ${row.missingStr}` }) : null,
      ]),
      detailCols.length
        ? el('div', { class: 'dc-m-card__grid' }, detailCols.map((c) => {
            const val = getCellPlainValue(row, c) || '—';
            return el('div', { class: 'dc-m-kv' }, [
              el('span', { class: 'dc-m-kv__k', text: c.label }),
              el('span', { class: `dc-m-kv__v${(c.id === '__calc_diff' && row.hasValueDiff) ? ' dc-cell-diff' : ''}`, text: val }),
            ]);
          }))
        : null,
    ]));
  }
  ui.mobileCards.replaceChildren(cardFrag);
}

function buildExportMatrix() {
  const activeCols = state.allColumns.filter((c) => state.visibleColumnIds.includes(c.id));
  const filteredRows = getFilteredResultRows();
  return {
    headers: activeCols.map((c) => c.label),
    rows: filteredRows.map((row) => activeCols.map((c) => getCellPlainValue(row, c))),
  };
}

function loadThreeSheetDemo() {
  nextSourceUid = 1;
  const s1 = createSourceState('Orders Sheet');
  s1.kind = 'csv'; s1.fileName = 'orders_sheet.csv';
  s1.tabs = [{ name: 'Orders', sheetId: 'Orders' }, { name: 'Archived', sheetId: 'Archived' }];
  s1.sheetData.set('Orders', normalizeHeaderRow([
    ['Order ID', 'Customer', 'Email', 'Amount', 'City'],
    ['ORD-1001', 'Aarav Sharma', 'aarav@example.com', '250.00', 'Delhi'],
    ['ORD-1002', 'Neha Verma', 'neha@example.com', '420.00', 'Mumbai'],
    ['ORD-1003', 'Rohan Patel', 'rohan@example.com', '240.00', 'Ahmedabad'],
    ['ORD-1004', 'Sara Khan', 'sara@example.com', '180.00', 'Bengaluru'],
    ['ORD-1005', 'Vikram Nair', 'vikram@example.com', '95.00', 'Kochi'],
  ]));
  s1.sheetData.set('Archived', normalizeHeaderRow([['Order ID', 'Customer', 'Amount'], ['ORD-0999', 'Old Order', '100.00']]));
  s1.selectedTab = 'Orders'; s1.keyColumn = 'Order ID';

  const s2 = createSourceState('Payment Gateway (.xlsx)');
  s2.kind = 'xlsx'; s2.fileName = 'payments_export.xlsx';
  s2.tabs = [{ name: 'Captured', sheetId: 'Captured' }];
  s2.sheetData.set('Captured', normalizeHeaderRow([
    ['Order ID', 'Gateway', 'Amount', 'Paid Status'],
    ['ORD-1001', 'Razorpay', '250.00', 'Paid'],
    ['ORD-1002', 'Stripe', '420.00', 'Paid'],
    ['ORD-1002', 'Stripe', '420.00', 'Paid'],
    ['ORD-1003', 'Razorpay', '220.00', 'Partial'],
    ['ORD-1004', 'Stripe', '180.00', 'Paid'],
    ['ORD-1006', 'Stripe', '310.00', 'Extra Settlement'],
  ]));
  s2.selectedTab = 'Captured'; s2.keyColumn = 'Order ID';

  const s3 = createSourceState('Warehouse Dispatch (.csv)');
  s3.kind = 'csv'; s3.fileName = 'warehouse_dispatch.csv';
  s3.tabs = [{ name: 'Dispatch', sheetId: 'Dispatch' }];
  s3.sheetData.set('Dispatch', normalizeHeaderRow([
    ['Order ID', 'Carrier', 'Amount', 'Tracking'],
    ['ORD-1001', 'BlueDart', '250.00', 'BD-8812'],
    ['ORD-1002', 'Delhivery', '420.00', 'DL-9941'],
    ['ORD-1003', 'BlueDart', '240.00', 'BD-4409'],
  ]));
  s3.selectedTab = 'Dispatch'; s3.keyColumn = 'Order ID';

  state.sources = [s1, s2, s3];
  state.visibleColumnIds = [];
  ui.conditionSelect.value = 'all-union';
  ui.calcColInput.value = 'Amount';
  renderSourcesGrid(); updateReadyStatus(); runComparison();
}

ui.addSourceBtn?.addEventListener('click', () => {
  if (state.sources.length >= MAX_SOURCES) { toast(`Maximum ${MAX_SOURCES} sources allowed`); return; }
  state.sources.push(createSourceState(`Sheet / File ${state.sources.length + 1}`));
  renderSourcesGrid(); updateReadyStatus();
});
ui.sampleBtn?.addEventListener('click', loadThreeSheetDemo);
ui.googleAuthBtn?.addEventListener('click', async () => {
  if (getGoogleReadAuthState().connected) { disconnectGoogleSheetsReader(); updateGoogleAuthButton(); toast('Disconnected from Google'); return; }
  try {
    ui.googleAuthBtn.disabled = true;
    await connectGoogleSheetsReader({ forcePrompt: true });
    toast('Connected to Google Sheets');
    const pendingAuthSources = state.sources.filter((s) =>
      s.url.trim() && (
        s.needsGoogleAuth ||
        (s.kind === 'gsheet' && s.tabs.length === 1 && /^gid:\d+$/.test(s.tabs[0]?.name || ''))
      ),
    );
    for (const src of pendingAuthSources) await loadSourceUrl(src, { allowPrompt: false });
  }
  catch (err) { toast(err?.message || 'Google sign-in cancelled.'); }
  finally { updateGoogleAuthButton(); }
});
ui.resetBtn?.addEventListener('click', () => {
  nextSourceUid = 1;
  state.sources = [createSourceState('Sheet / File 1'), createSourceState('Sheet / File 2')];
  state.comparisonRows = []; state.allColumns = []; state.visibleColumnIds = [];
  state.hasRunCompare = false; state.searchQuery = ''; state.statusFilter = 'all';
  ui.calcColInput.value = ''; ui.resultSearch.value = ''; ui.statusFilter.value = 'all';
  setCompareError(''); showColsSelect.setOptions([], { keepSelection: false });
  renderSourcesGrid(); updateReadyStatus(); renderStatsStrip(); renderResultTable();
  toast('Reset all sources');
});
ui.compareBtn?.addEventListener('click', runComparison);
ui.presetSelect?.addEventListener('change', (e) => {
  applyPresetConfig(e.target.value);
  if (state.sources.filter((s) => getSourceTable(s) !== null).length >= 2) runComparison();
});
ui.resultFormatSelect?.addEventListener('change', (e) => {
  if (ui.customLabelsWrap) ui.customLabelsWrap.hidden = e.target.value !== 'custom';
  if (state.hasRunCompare) renderResultTable();
});
ui.customPassInput?.addEventListener('input', () => { if (state.hasRunCompare) renderResultTable(); });
ui.customFailInput?.addEventListener('input', () => { if (state.hasRunCompare) renderResultTable(); });
ui.resultSearch?.addEventListener('input', (e) => { state.searchQuery = e.target.value; renderResultTable(); });
ui.statusFilter?.addEventListener('change', (e) => { state.statusFilter = e.target.value; renderStatsStrip(); renderResultTable(); });
ui.copyBtn?.addEventListener('click', async () => {
  const { headers, rows } = buildExportMatrix();
  await copyText([headers, ...rows].map((r) => r.map((c) => String(c).replace(/[\t\r\n]+/g, ' ')).join('\t')).join('\n'));
});
ui.exportCsvBtn?.addEventListener('click', () => {
  const { headers, rows } = buildExportMatrix();
  const esc = (v) => { const s = String(v ?? ''); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  download('data-calculation-compare.csv', [headers, ...rows].map((r) => r.map(esc).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
});
ui.exportXlsxBtn?.addEventListener('click', () => {
  const { headers, rows } = buildExportMatrix();
  const sheetRows = [headers.map((h) => ({ value: h, style: S.HEADER })), ...rows.map((r) => r.map((v) => ({ value: v, style: S.TEXT })))];
  downloadBlob('data-calculation-compare.xlsx', buildWorkbook({ sheetName: 'Comparison', rows: sheetRows, widths: headers.map((h) => Math.max(14, Math.min(36, h.length + 6))), table: true }));
});
document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); runComparison(); } });

// Card View vs Table View switcher, Export Action Dropdown & Bottom App Dock
ui.viewSwitch?.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-dc-view]');
  if (!btn) return;
  setResultView(btn.dataset.dcView);
});

const toggleDcActionsMenu = (open) => {
  if (!ui.actionsWrap) return;
  const next = open !== undefined ? open : !ui.actionsWrap.classList.contains('is-open');
  ui.actionsWrap.classList.toggle('is-open', next);
  ui.actionsBtn?.setAttribute('aria-expanded', String(next));
};

ui.actionsBtn?.addEventListener('click', (e) => {
  e.stopPropagation();
  toggleDcActionsMenu();
});

document.addEventListener('pointerdown', (e) => {
  if (ui.actionsWrap?.classList.contains('is-open') && !ui.actionsWrap.contains(e.target)) {
    toggleDcActionsMenu(false);
  }
});

ui.actionsMenu?.addEventListener('click', (e) => {
  const actBtn = e.target.closest('[data-dc-action]');
  if (!actBtn || actBtn.disabled) return;
  toggleDcActionsMenu(false);
  const act = actBtn.dataset.dcAction;
  if (act === 'copy') ui.copyBtn?.click();
  else if (act === 'csv') ui.exportCsvBtn?.click();
  else if (act === 'xlsx') ui.exportXlsxBtn?.click();
});

for (const dockBtn of document.querySelectorAll('.dc-mobile-dock [data-dc-jump]')) {
  dockBtn.addEventListener('click', () => {
    const target = document.getElementById(dockBtn.dataset.dcJump);
    for (const b of document.querySelectorAll('.dc-mobile-dock [data-dc-jump]')) {
      b.classList.toggle('is-active', b === dockBtn);
    }
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}
ui.dockCompareBtn?.addEventListener('click', () => runComparison());

applyPresetConfig(ui.presetSelect?.value || 'all-union');
enhanceSelect(ui.statusFilter, 'Filter Match Status');
updateGoogleAuthButton();
renderSourcesGrid();
updateReadyStatus();
renderResultTable();
