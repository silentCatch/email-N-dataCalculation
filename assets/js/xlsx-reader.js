const dec = new TextDecoder('utf-8');
const u16LE = (b, o) => b[o] | (b[o + 1] << 8);
const u32LE = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;

async function inflateRaw(compressedBytes) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Your browser does not support DecompressionStream for compressed .xlsx files.');
  }
  const stream = new Blob([compressedBytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function unzipEntries(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const len = bytes.length;
  if (len < 22) throw new Error('Invalid or empty .xlsx file.');

  const minOff = Math.max(0, len - 65557);
  let eocdOff = -1;
  for (let i = len - 22; i >= minOff; i--) {
    if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) {
      eocdOff = i;
      break;
    }
  }
  if (eocdOff === -1) throw new Error('Not a valid ZIP / .xlsx workbook.');

  const totalEntries = u16LE(bytes, eocdOff + 10);
  const cdOffset = u32LE(bytes, eocdOff + 16);
  const files = new Map();

  let ptr = cdOffset;
  for (let idx = 0; idx < totalEntries && ptr + 46 <= len; idx++) {
    if (u32LE(bytes, ptr) !== 0x02014b50) break;
    const method = u16LE(bytes, ptr + 10);
    const compSize = u32LE(bytes, ptr + 20);
    const nameLen = u16LE(bytes, ptr + 28);
    const extraLen = u16LE(bytes, ptr + 30);
    const commentLen = u16LE(bytes, ptr + 32);
    const localOff = u32LE(bytes, ptr + 42);
    const name = dec.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen)).replace(/\\/g, '/');
    ptr += 46 + nameLen + extraLen + commentLen;
    if (name.endsWith('/')) continue;

    if (localOff + 30 > len || u32LE(bytes, localOff) !== 0x04034b50) {
      throw new Error(`Corrupt local entry in .xlsx for "${name}".`);
    }
    const lfNameLen = u16LE(bytes, localOff + 26);
    const lfExtraLen = u16LE(bytes, localOff + 28);
    const dataStart = localOff + 30 + lfNameLen + lfExtraLen;
    const dataSlice = bytes.subarray(dataStart, dataStart + compSize);

    if (method === 0) files.set(name, dataSlice);
    else if (method === 8) files.set(name, await inflateRaw(dataSlice));
    else throw new Error(`Unsupported compression method (${method}) in "${name}".`);
  }
  return files;
}

function getZipEntry(files, targetPath) {
  const clean = targetPath.replace(/^\/+/, '');
  if (files.has(clean)) return files.get(clean);
  const lower = clean.toLowerCase();
  for (const [k, v] of files.entries()) if (k.toLowerCase() === lower) return v;
  return null;
}

const parseXml = (bytes) => new DOMParser().parseFromString(dec.decode(bytes), 'text/xml');
const resolveWorkbookTarget = (target) => !target ? '' : target.startsWith('/') ? target.slice(1) : target.startsWith('xl/') ? target : `xl/${target.replace(/^\.\//, '')}`;

function extractSharedStrings(files) {
  const bytes = getZipEntry(files, 'xl/sharedStrings.xml');
  if (!bytes) return [];
  const siNodes = parseXml(bytes).getElementsByTagName('si');
  const out = new Array(siNodes.length);
  for (let i = 0; i < siNodes.length; i++) {
    const tNodes = siNodes[i].getElementsByTagName('t');
    let text = '';
    for (let j = 0; j < tNodes.length; j++) text += tNodes[j].textContent || '';
    out[i] = text;
  }
  return out;
}

const BUILTIN_DATE_FMTS = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 45, 46, 47]);

function extractDateStyleIndices(files) {
  const dateXfIndices = new Set();
  const bytes = getZipEntry(files, 'xl/styles.xml');
  if (!bytes) return dateXfIndices;
  const doc = parseXml(bytes);
  const customDateFmtIds = new Set();
  const numFmts = doc.getElementsByTagName('numFmt');
  for (let i = 0; i < numFmts.length; i++) {
    const id = parseInt(numFmts[i].getAttribute('numFmtId') || '-1', 10);
    const code = (numFmts[i].getAttribute('formatCode') || '').replace(/"[^"]*"/g, '');
    if (/[ymdhis]/i.test(code) && !/\[h\]|0\.0/i.test(code)) customDateFmtIds.add(id);
  }
  const cellXfs = doc.getElementsByTagName('cellXfs')[0];
  if (!cellXfs) return dateXfIndices;
  const xfs = cellXfs.getElementsByTagName('xf');
  for (let i = 0; i < xfs.length; i++) {
    const fmtId = parseInt(xfs[i].getAttribute('numFmtId') || '0', 10);
    if (BUILTIN_DATE_FMTS.has(fmtId) || customDateFmtIds.has(fmtId)) dateXfIndices.add(i);
  }
  return dateXfIndices;
}

function excelSerialToIso(serial) {
  if (!Number.isFinite(serial) || serial < 1) return String(serial);
  const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(serial) * 86400000);
  return Number.isNaN(d.getTime()) ? String(serial) : d.toISOString().slice(0, 10);
}

function colLettersToIndex(letters) {
  let col = 0;
  for (let i = 0; i < letters.length; i++) col = col * 26 + (letters.charCodeAt(i) - 64);
  return col - 1;
}

function parseCellRef(ref) {
  const m = /^([A-Z]+)(\d+)$/i.exec(ref || '');
  return m ? { col: colLettersToIndex(m[1].toUpperCase()), row: parseInt(m[2], 10) - 1 } : null;
}

function readSheetRows(sheetBytes, sharedStrings, dateStyles) {
  const rowNodes = parseXml(sheetBytes).getElementsByTagName('row');
  const rows = [];
  let maxCols = 0;

  for (let r = 0; r < rowNodes.length; r++) {
    const rowEl = rowNodes[r];
    const rAttr = parseInt(rowEl.getAttribute('r') || '0', 10);
    const targetRowIdx = rAttr > 0 ? rAttr - 1 : rows.length;
    while (rows.length <= targetRowIdx) rows.push([]);
    const rowArr = rows[targetRowIdx];
    const cells = rowEl.getElementsByTagName('c');
    let fallbackCol = 0;

    for (let c = 0; c < cells.length; c++) {
      const cellEl = cells[c];
      const ref = parseCellRef(cellEl.getAttribute('r'));
      const colIdx = ref ? ref.col : fallbackCol;
      fallbackCol = colIdx + 1;
      const t = cellEl.getAttribute('t') || '';
      const sAttr = cellEl.getAttribute('s');
      let val = '';

      if (t === 'inlineStr') {
        const tNodes = cellEl.getElementsByTagName('t');
        for (let j = 0; j < tNodes.length; j++) val += tNodes[j].textContent || '';
      } else {
        const vEl = cellEl.getElementsByTagName('v')[0];
        const raw = vEl ? (vEl.textContent || '') : '';
        if (t === 's') {
          const idx = parseInt(raw, 10);
          val = Number.isInteger(idx) && sharedStrings[idx] !== undefined ? sharedStrings[idx] : '';
        } else if (t === 'b') val = raw === '1' ? 'TRUE' : 'FALSE';
        else if (t === 'str' || t === 'e') val = raw;
        else val = (raw !== '' && sAttr != null && dateStyles.has(parseInt(sAttr, 10))) ? excelSerialToIso(Number(raw)) : raw;
      }

      while (rowArr.length <= colIdx) rowArr.push('');
      rowArr[colIdx] = val;
      if (colIdx + 1 > maxCols) maxCols = colIdx + 1;
    }
  }

  while (rows.length > 0 && rows[rows.length - 1].every((cell) => String(cell ?? '').trim() === '')) rows.pop();
  for (const row of rows) while (row.length < maxCols) row.push('');
  return rows;
}

export async function parseXlsxBuffer(arrayBuffer) {
  const files = await unzipEntries(arrayBuffer);
  const wbBytes = getZipEntry(files, 'xl/workbook.xml');
  if (!wbBytes) throw new Error('Invalid .xlsx file (missing xl/workbook.xml).');

  const relsBytes = getZipEntry(files, 'xl/_rels/workbook.xml.rels');
  const relMap = new Map();
  if (relsBytes) {
    const rels = parseXml(relsBytes).getElementsByTagName('Relationship');
    for (let i = 0; i < rels.length; i++) {
      const id = rels[i].getAttribute('Id');
      const target = rels[i].getAttribute('Target');
      if (id && target) relMap.set(id, resolveWorkbookTarget(target));
    }
  }

  const sharedStrings = extractSharedStrings(files);
  const dateStyles = extractDateStyleIndices(files);
  const sheetEls = parseXml(wbBytes).getElementsByTagName('sheet');
  const sheets = [];

  for (let i = 0; i < sheetEls.length; i++) {
    const sEl = sheetEls[i];
    const name = sEl.getAttribute('name') || `Sheet${i + 1}`;
    const rId = sEl.getAttribute('r:id') || sEl.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || '';
    const sheetBytes = getZipEntry(files, relMap.get(rId) || `xl/worksheets/sheet${i + 1}.xml`);
    if (!sheetBytes) continue;
    sheets.push({ name, rows: readSheetRows(sheetBytes, sharedStrings, dateStyles) });
  }
  if (!sheets.length) throw new Error('No readable worksheet tabs found in this .xlsx file.');
  return { sheets };
}

export function parseDelimitedText(rawText) {
  const text = String(rawText || '').replace(/^\uFEFF/, '');
  if (!text.trim()) return [];
  const firstLine = text.split(/\r?\n/).find((l) => l.trim().length > 0) || '';
  const countChar = (ch) => {
    let n = 0, inQ = false;
    for (let i = 0; i < firstLine.length; i++) {
      if (firstLine[i] === '"') inQ = !inQ;
      else if (!inQ && firstLine[i] === ch) n++;
    }
    return n;
  };
  const tabs = countChar('\t'), commas = countChar(','), semis = countChar(';');
  const delim = tabs > commas && tabs >= semis ? '\t' : (semis > commas ? ';' : ',');

  const rows = [];
  let row = [], field = '', inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false; }
      else field += ch;
      continue;
    }
    if (ch === '"') inQuotes = true;
    else if (ch === delim) { row.push(field); field = ''; }
    else if (ch === '\r') { if (text[i + 1] === '\n') i++; row.push(field); rows.push(row); row = []; field = ''; }
    else if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else field += ch;
  }
  if (field.length > 0 || row.length > 0) { row.push(field); rows.push(row); }
  while (rows.length > 0 && rows[rows.length - 1].every((c) => c.trim() === '')) rows.pop();
  const maxCols = rows.reduce((m, r) => Math.max(m, r.length), 0);
  for (const r of rows) while (r.length < maxCols) r.push('');
  return rows;
}
