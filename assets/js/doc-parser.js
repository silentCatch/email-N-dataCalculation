import { unzipEntries } from './xlsx-reader.js';

const decUtf8 = new TextDecoder('utf-8', { fatal: false });
const decLatin1 = new TextDecoder('latin1');

function uid(prefix = 'id') {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

function bytesToBase64(bytes) {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function mimeFromPath(path) {
  const ext = (path.split('.').pop() || '').toLowerCase();
  if (ext === 'png') return 'image/png';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'gif') return 'image/gif';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'svg') return 'image/svg+xml';
  if (ext === 'bmp') return 'image/bmp';
  return 'application/octet-stream';
}

function getZipEntry(files, targetPath) {
  const clean = targetPath.replace(/^\/+/, '');
  if (files.has(clean)) return files.get(clean);
  const lower = clean.toLowerCase();
  for (const [k, v] of files.entries()) {
    if (k.toLowerCase() === lower) return v;
  }
  return null;
}

function extractParagraphRuns(pNode) {
  const parts = [];
  const children = Array.from(pNode.childNodes || []);
  for (const node of children) {
    const ln = node.localName || '';
    if (ln === 'r') {
      for (const rc of Array.from(node.childNodes || [])) {
        const rln = rc.localName || '';
        if (rln === 't') parts.push(rc.textContent || '');
        else if (rln === 'br' || rln === 'cr') parts.push('\n');
        else if (rln === 'tab') parts.push('\t');
      }
    } else if (ln === 'hyperlink') {
      parts.push(extractParagraphRuns(node));
    }
  }
  if (!parts.length) {
    // Fallback for nested sdt / smartTag / ins in WordprocessingML namespace
    const wNs = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    const tNodes = pNode.getElementsByTagNameNS(wNs, 't');
    for (let i = 0; i < tNodes.length; i++) parts.push(tNodes[i].textContent || '');
  }
  return parts.join('');
}

function findBlipEmbedIds(node) {
  const ids = [];
  const blips = node.getElementsByTagNameNS('*', 'blip');
  for (let i = 0; i < blips.length; i++) {
    const embed = blips[i].getAttribute('r:embed') || blips[i].getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'embed');
    if (embed) ids.push(embed);
  }
  return ids;
}

export async function parseDocxBuffer(arrayBuffer) {
  const files = await unzipEntries(arrayBuffer);
  const docBytes = getZipEntry(files, 'word/document.xml');
  if (!docBytes) throw new Error('Invalid .docx file (missing word/document.xml).');

  const parser = new DOMParser();
  const docXml = parser.parseFromString(decUtf8.decode(docBytes), 'text/xml');

  // Relationships map for images
  const relMap = new Map();
  const relBytes = getZipEntry(files, 'word/_rels/document.xml.rels');
  if (relBytes) {
    const relXml = parser.parseFromString(decUtf8.decode(relBytes), 'text/xml');
    const rels = relXml.getElementsByTagName('Relationship');
    for (let i = 0; i < rels.length; i++) {
      const id = rels[i].getAttribute('Id');
      const target = rels[i].getAttribute('Target') || '';
      const type = rels[i].getAttribute('Type') || '';
      if (id && (type.includes('/image') || target.includes('media/'))) {
        const resolved = target.startsWith('/') ? target.slice(1) : `word/${target.replace(/^\.\//, '')}`;
        relMap.set(id, resolved);
      }
    }
  }

  const headerImages = new Set();
  const footerImages = new Set();
  const headerLines = [];
  const footerLines = [];

  for (const [name, bytes] of files.entries()) {
    if (/^word\/header\d*\.xml$/i.test(name)) {
      const x = parser.parseFromString(decUtf8.decode(bytes), 'text/xml');
      for (const p of Array.from(x.getElementsByTagNameNS('*', 'p'))) {
        const txt = extractParagraphRuns(p).trim();
        if (txt) headerLines.push(...txt.split('\n').map((s) => s.trim()).filter(Boolean));
      }
    } else if (/^word\/footer\d*\.xml$/i.test(name)) {
      const x = parser.parseFromString(decUtf8.decode(bytes), 'text/xml');
      for (const p of Array.from(x.getElementsByTagNameNS('*', 'p'))) {
        const txt = extractParagraphRuns(p).trim();
        if (txt) footerLines.push(...txt.split('\n').map((s) => s.trim()).filter(Boolean));
      }
    } else if (/^word\/_rels\/header\d*\.xml\.rels$/i.test(name)) {
      const x = parser.parseFromString(decUtf8.decode(bytes), 'text/xml');
      for (const r of Array.from(x.getElementsByTagName('Relationship'))) {
        const tgt = r.getAttribute('Target') || '';
        if (tgt.includes('media/')) headerImages.add(`word/${tgt.replace(/^\.\//, '')}`);
      }
    } else if (/^word\/_rels\/footer\d*\.xml\.rels$/i.test(name)) {
      const x = parser.parseFromString(decUtf8.decode(bytes), 'text/xml');
      for (const r of Array.from(x.getElementsByTagName('Relationship'))) {
        const tgt = r.getAttribute('Target') || '';
        if (tgt.includes('media/')) footerImages.add(`word/${tgt.replace(/^\.\//, '')}`);
      }
    }
  }

  const body = docXml.getElementsByTagNameNS('*', 'body')[0];
  const blocks = [];
  const tables = [];
  const imagePlacements = new Map();

  const bodyChildren = body ? Array.from(body.childNodes) : [];
  const totalChildren = Math.max(1, bodyChildren.length);

  bodyChildren.forEach((child, idx) => {
    const ln = child.localName || '';
    const relPos = idx / totalChildren;

    for (const rId of findBlipEmbedIds(child)) {
      const mediaPath = relMap.get(rId);
      if (mediaPath && !imagePlacements.has(mediaPath)) {
        imagePlacements.set(mediaPath, relPos);
      }
    }

    if (ln === 'p') {
      const raw = extractParagraphRuns(child);
      const lines = raw.split('\n').map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
      if (lines.length) {
        blocks.push({ type: 'paragraph', lines, text: lines.join('\n') });
      }
    } else if (ln === 'tbl') {
      const rows = [];
      for (const tr of Array.from(child.childNodes)) {
        if ((tr.localName || '') !== 'tr') continue;
        const rowCells = [];
        for (const tc of Array.from(tr.childNodes)) {
          if ((tc.localName || '') !== 'tc') continue;
          const cellParas = [];
          for (const cp of Array.from(tc.childNodes)) {
            if ((cp.localName || '') === 'p') {
              const t = extractParagraphRuns(cp).trim();
              if (t) cellParas.push(t);
            }
          }
          rowCells.push(cellParas.join('\n').replace(/[ \t]+/g, ' ').trim());
        }
        if (rowCells.some((c) => c !== '')) rows.push(rowCells);
      }
      if (rows.length) {
        tables.push(rows);
        blocks.push({ type: 'table', rows });
      }
    }
  });

  // Collect all embedded images with role hints (logo vs signature)
  const images = [];
  for (const [path, bytes] of files.entries()) {
    if (!/^word\/media\//i.test(path)) continue;
    const mime = mimeFromPath(path);
    if (!mime.startsWith('image/')) continue;
    const dataUrl = `data:${mime};base64,${bytesToBase64(bytes)}`;
    let roleHint = 'logo';
    if (headerImages.has(path)) roleHint = 'logo';
    else if (footerImages.has(path)) roleHint = 'signature';
    else if (imagePlacements.has(path)) {
      roleHint = imagePlacements.get(path) > 0.58 ? 'signature' : 'logo';
    } else if (images.length > 0) {
      roleHint = 'signature';
    }
    images.push({ name: path.split('/').pop(), path, mime, dataUrl, roleHint });
  }

  const lines = [
    ...headerLines,
    ...blocks.filter((b) => b.type === 'paragraph').flatMap((b) => b.lines),
  ];

  const rawTextParts = [
    ...headerLines,
    ...blocks.map((b) => (b.type === 'paragraph' ? b.text : b.rows.map((r) => r.join(' | ')).join('\n'))),
    ...footerLines,
  ];

  return {
    format: 'docx',
    lines,
    blocks,
    tables,
    headerLines,
    footerLines,
    images,
    rawText: rawTextParts.join('\n'),
  };
}

// === Pure JS Client-Side PDF Parser ===
async function tryInflatePdfStream(bytes) {
  if (typeof DecompressionStream === 'undefined') return null;
  for (const algo of ['deflate', 'deflate-raw']) {
    try {
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream(algo));
      const out = new Uint8Array(await new Response(stream).arrayBuffer());
      if (out.length > 0) return out;
    } catch {
      // try next algorithm
    }
  }
  return null;
}

function parseToUnicodeCMap(cmapStr, cmap) {
  // beginbfchar ... endbfchar
  const bfCharRe = /beginbfchar([\s\S]*?)endbfchar/g;
  let m;
  while ((m = bfCharRe.exec(cmapStr)) !== null) {
    const pairRe = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g;
    let pm;
    while ((pm = pairRe.exec(m[1])) !== null) {
      const src = pm[1].toUpperCase();
      const dstHex = pm[2];
      cmap.set(src, hexToUnicode(dstHex));
    }
  }
  // beginbfrange ... endbfrange
  const bfRangeRe = /beginbfrange([\s\S]*?)endbfrange/g;
  while ((m = bfRangeRe.exec(cmapStr)) !== null) {
    const lineRe = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(?:<([0-9a-fA-F]+)>|\[([^\]]+)\])/g;
    let rm;
    while ((rm = lineRe.exec(m[1])) !== null) {
      const start = parseInt(rm[1], 16);
      const end = parseInt(rm[2], 16);
      const keyLen = rm[1].length;
      if (rm[3]) {
        let target = parseInt(rm[3], 16);
        for (let code = start; code <= end && code - start < 512; code++) {
          cmap.set(code.toString(16).toUpperCase().padStart(keyLen, '0'), String.fromCodePoint(target));
          target++;
        }
      } else if (rm[4]) {
        const arr = rm[4].match(/<([0-9a-fA-F]+)>/g) || [];
        for (let i = 0; i < arr.length && start + i <= end; i++) {
          const hex = arr[i].slice(1, -1);
          cmap.set((start + i).toString(16).toUpperCase().padStart(keyLen, '0'), hexToUnicode(hex));
        }
      }
    }
  }
}

function hexToUnicode(hex) {
  if (!hex) return '';
  const clean = hex.length % 2 ? `${hex}0` : hex;
  if (clean.length === 4 || clean.length >= 4 && clean.length % 4 === 0) {
    let out = '';
    for (let i = 0; i < clean.length; i += 4) {
      const cp = parseInt(clean.slice(i, i + 4), 16);
      if (cp > 0) out += String.fromCharCode(cp);
    }
    if (out) return out;
  }
  let out = '';
  for (let i = 0; i < clean.length; i += 2) {
    const cp = parseInt(clean.slice(i, i + 2), 16);
    if (cp >= 32 || cp === 9 || cp === 10) out += String.fromCharCode(cp);
  }
  return out;
}

function decodePdfLiteralString(raw) {
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch !== '\\') {
      out += ch;
      continue;
    }
    const next = raw[++i];
    if (next == null) break;
    if (next === 'n') out += '\n';
    else if (next === 'r') out += '\r';
    else if (next === 't') out += '\t';
    else if (next === 'b') out += '\b';
    else if (next === 'f') out += '\f';
    else if (next === '(' || next === ')' || next === '\\') out += next;
    else if (next === '\r' || next === '\n') {
      if (next === '\r' && raw[i + 1] === '\n') i++;
    } else if (/[0-7]/.test(next)) {
      let oct = next;
      if (/[0-7]/.test(raw[i + 1] || '')) oct += raw[++i];
      if (/[0-7]/.test(raw[i + 1] || '')) oct += raw[++i];
      out += String.fromCharCode(parseInt(oct, 8));
    } else {
      out += next;
    }
  }
  return out;
}

function decodePdfHexToken(hexRaw, cmap) {
  const hex = hexRaw.replace(/\s+/g, '').toUpperCase();
  if (!hex) return '';
  if (hex.startsWith('FEFF') && hex.length >= 8) {
    return hexToUnicode(hex.slice(4));
  }
  if (cmap.size > 0) {
    // Try 4-hex-digit (2-byte CID) then 2-hex-digit (1-byte)
    let out = '';
    let matched4 = 0;
    if (hex.length % 4 === 0) {
      for (let i = 0; i < hex.length; i += 4) {
        const k = hex.slice(i, i + 4);
        if (cmap.has(k)) {
          out += cmap.get(k);
          matched4++;
        } else {
          out += hexToUnicode(k);
        }
      }
      if (matched4 > 0) return out;
    }
    out = '';
    let matched2 = 0;
    for (let i = 0; i < hex.length; i += 2) {
      const k = hex.slice(i, i + 2);
      if (cmap.has(k)) {
        out += cmap.get(k);
        matched2++;
      } else {
        out += hexToUnicode(k);
      }
    }
    if (matched2 > 0) return out;
  }
  return hexToUnicode(hex);
}

function extractPositionedTextFromContent(contentStr, cmap) {
  const items = [];
  const btRe = /BT([\s\S]*?)ET/g;
  let btMatch;

  while ((btMatch = btRe.exec(contentStr)) !== null) {
    const block = btMatch[1];
    let x = 0;
    let y = 0;
    let leading = 14;
    let i = 0;
    const len = block.length;
    const numStack = [];

    const readLiteral = () => {
      i++; // skip '('
      let depth = 1;
      let buf = '';
      while (i < len && depth > 0) {
        const c = block[i];
        if (c === '\\') {
          buf += c + (block[i + 1] || '');
          i += 2;
          continue;
        }
        if (c === '(') depth++;
        else if (c === ')') {
          depth--;
          if (depth === 0) { i++; break; }
        }
        buf += c;
        i++;
      }
      return decodePdfLiteralString(buf);
    };

    const readHex = () => {
      i++; // skip '<'
      const start = i;
      while (i < len && block[i] !== '>') i++;
      const hex = block.slice(start, i);
      if (block[i] === '>') i++;
      return decodePdfHexToken(hex, cmap);
    };

    const pushText = (txt) => {
      const clean = txt.replace(/\u0000/g, '').replace(/[\x01-\x08\x0b\x0c\x0e-\x1f]/g, '');
      if (clean.trim()) {
        items.push({ x, y, text: clean });
      }
    };

    let lastArrayText = '';
    let lastStr = '';

    while (i < len) {
      const prevI = i;
      const c = block[i];
      if (c === ' ' || c === '\t' || c === '\r' || c === '\n') { i++; continue; }
      if (c === '%') {
        while (i < len && block[i] !== '\n' && block[i] !== '\r') i++;
        continue;
      }
      if (c === '/') {
        i++;
        while (i < len && !/[\s()\[\]<>\/%]/.test(block[i])) i++;
        continue;
      }
      if (c === '(') {
        lastStr = readLiteral();
        continue;
      }
      if (c === '<' && block[i + 1] !== '<') {
        lastStr = readHex();
        continue;
      }
      if (c === '[') {
        i++;
        let arrTxt = '';
        while (i < len && block[i] !== ']') {
          const prevArrI = i;
          if (block[i] === '(') arrTxt += readLiteral();
          else if (block[i] === '<' && block[i + 1] !== '<') arrTxt += readHex();
          else if (/[-+\d.]/.test(block[i])) {
            const start = i;
            while (i < len && /[-+\d.]/.test(block[i])) i++;
            const kern = parseFloat(block.slice(start, i));
            if (kern < -180 && arrTxt && !arrTxt.endsWith(' ')) arrTxt += ' ';
          } else {
            i++;
          }
          if (i === prevArrI) i++;
        }
        if (block[i] === ']') i++;
        lastArrayText = arrTxt;
        continue;
      }
      if (/[-\d.]/.test(c)) {
        const start = i;
        while (i < len && /[-+\d.]/.test(block[i])) i++;
        const n = parseFloat(block.slice(start, i));
        if (Number.isFinite(n)) numStack.push(n);
        continue;
      }
      // Operator or keyword
      const start = i;
      while (i < len && !/[\s()\[\]<>\/%]/.test(block[i])) i++;
      if (i === prevI) { i++; continue; }
      const op = block.slice(start, i);

      if (op === 'Td' || op === 'TD') {
        const ty = numStack.pop() ?? 0;
        const tx = numStack.pop() ?? 0;
        if (op === 'TD') leading = -ty;
        x += tx;
        y += ty;
      } else if (op === 'Tm') {
        const ty = numStack.pop() ?? 0;
        const tx = numStack.pop() ?? 0;
        numStack.splice(0, numStack.length);
        x = tx;
        y = ty;
      } else if (op === 'T*') {
        y -= leading;
      } else if (op === 'TL') {
        leading = numStack.pop() ?? leading;
      } else if (op === 'Tj') {
        pushText(lastStr);
        lastStr = '';
      } else if (op === 'TJ') {
        pushText(lastArrayText);
        lastArrayText = '';
      } else if (op === "'" || op === '"') {
        y -= leading;
        pushText(lastStr);
        lastStr = '';
      } else if (op === 'Tf' || op === 'Tc' || op === 'Tw' || op === 'Tz' || op === 'Ts' || op === 'Tr') {
        numStack.length = 0;
      }
    }
  }
  return items;
}

function clusterPdfItemsIntoLinesAndTables(pageItemsList) {
  const allLines = [];
  const tables = [];

  for (const pageItems of pageItemsList) {
    if (!pageItems.length) continue;
    // Cluster by Y coordinate (PDF Y grows upwards, so sort descending)
    const sorted = [...pageItems].sort((a, b) => b.y - a.y || a.x - b.x);
    const rows = [];
    for (const item of sorted) {
      const last = rows[rows.length - 1];
      if (last && Math.abs(last.y - item.y) <= 3.5) {
        last.cells.push(item);
      } else {
        rows.push({ y: item.y, cells: [item] });
      }
    }

    const rowEntries = rows.map((r) => {
      r.cells.sort((a, b) => a.x - b.x);
      // Merge cells that are very close horizontally into same column cell
      const merged = [];
      for (const cell of r.cells) {
        const prev = merged[merged.length - 1];
        if (prev && (cell.x - prev.endX) < 12) {
          prev.text = `${prev.text} ${cell.text}`.replace(/\s+/g, ' ').trim();
          prev.endX = cell.x + cell.text.length * 4.5;
        } else {
          merged.push({ x: cell.x, endX: cell.x + cell.text.length * 4.5, text: cell.text.trim() });
        }
      }
      return merged;
    });

    for (const cols of rowEntries) {
      const joined = cols.map((c) => c.text).join(' ').replace(/\s+/g, ' ').trim();
      if (joined) allLines.push(joined);
    }

    // Detect contiguous multi-column table block (>= 2 rows with >= 3 columns)
    let curTbl = [];
    for (const cols of rowEntries) {
      if (cols.length >= 3) {
        curTbl.push(cols.map((c) => c.text));
      } else {
        if (curTbl.length >= 2) tables.push(curTbl);
        curTbl = [];
      }
    }
    if (curTbl.length >= 2) tables.push(curTbl);
  }

  return { lines: allLines, tables };
}

export async function parsePdfBuffer(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const latin = decLatin1.decode(bytes);
  const cmap = new Map();
  const contentStreams = [];

  // Scan stream ... endstream blocks
  let pos = 0;
  while (pos < latin.length) {
    const sIdx = latin.indexOf('stream', pos);
    if (sIdx === -1) break;
    const afterKeyword = latin[sIdx + 6];
    if (afterKeyword !== '\r' && afterKeyword !== '\n') {
      pos = sIdx + 6;
      continue;
    }
    let dataStart = sIdx + 6;
    if (latin[dataStart] === '\r' && latin[dataStart + 1] === '\n') dataStart += 2;
    else if (latin[dataStart] === '\n' || latin[dataStart] === '\r') dataStart += 1;

    const eIdx = latin.indexOf('endstream', dataStart);
    if (eIdx === -1) break;

    let dataEnd = eIdx;
    while (dataEnd > dataStart && (bytes[dataEnd - 1] === 0x0a || bytes[dataEnd - 1] === 0x0d)) {
      dataEnd--;
    }

    const dictWindow = latin.slice(Math.max(0, sIdx - 500), sIdx);
    const isFlate = /\/FlateDecode/i.test(dictWindow) || (bytes[dataStart] === 0x78);
    const slice = bytes.subarray(dataStart, dataEnd);

    let decodedBytes = slice;
    if (isFlate && slice.length > 4) {
      const inflated = await tryInflatePdfStream(slice);
      if (inflated) decodedBytes = inflated;
    }

    const text = decLatin1.decode(decodedBytes);
    if (text.includes('beginbfchar') || text.includes('beginbfrange')) {
      parseToUnicodeCMap(text, cmap);
    } else if (text.includes('BT') && (text.includes('Tj') || text.includes('TJ') || text.includes("'"))) {
      contentStreams.push(text);
    }

    pos = eIdx + 9;
  }

  const pageItemsList = contentStreams.map((cs) => extractPositionedTextFromContent(cs, cmap));
  let { lines, tables } = clusterPdfItemsIntoLinesAndTables(pageItemsList);

  // Fallback if PDF uses unusual encoding or uncompressed literal strings outside standard BT blocks
  if (!lines.length) {
    const fallbackMatches = latin.match(/\(([^()\\]{3,160})\)/g) || [];
    const seen = new Set();
    for (const m of fallbackMatches) {
      const clean = decodePdfLiteralString(m.slice(1, -1)).replace(/[^\x20-\x7E]/g, ' ').replace(/\s+/g, ' ').trim();
      if (clean.length >= 3 && /[a-zA-Z0-9]/.test(clean) && !seen.has(clean)) {
        seen.add(clean);
        lines.push(clean);
      }
    }
  }

  if (!lines.length) {
    throw new Error('Could not extract selectable text from this PDF (it may be a scanned image-only PDF).');
  }

  return {
    format: 'pdf',
    lines,
    tables,
    headerLines: [],
    footerLines: [],
    images: [],
    rawText: lines.join('\n'),
  };
}

// === Legacy .doc / HTML / RTF / TXT Parser ===
export async function parseLegacyDocOrTextBuffer(arrayBuffer, fileName = '') {
  const bytes = new Uint8Array(arrayBuffer);
  const utf8 = decUtf8.decode(bytes);
  const trimmed = utf8.trimStart();

  // HTML or Word XML masquerading as .doc
  if (trimmed.startsWith('<html') || trimmed.startsWith('<!DOCTYPE') || trimmed.includes('<w:document') || trimmed.includes('<table')) {
    const htmlDoc = new DOMParser().parseFromString(utf8, trimmed.includes('<w:document') ? 'text/xml' : 'text/html');
    const tables = [];
    for (const tbl of Array.from(htmlDoc.querySelectorAll('table'))) {
      const rows = Array.from(tbl.querySelectorAll('tr'))
        .map((tr) => Array.from(tr.querySelectorAll('th,td')).map((c) => (c.textContent || '').replace(/\s+/g, ' ').trim()))
        .filter((r) => r.some(Boolean));
      if (rows.length) tables.push(rows);
    }
    const textSource = (htmlDoc.body?.innerText || htmlDoc.documentElement?.textContent || '');
    const lines = textSource.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    return { format: 'doc', lines, tables, headerLines: [], footerLines: [], images: [], rawText: lines.join('\n') };
  }

  // RTF .doc
  if (trimmed.startsWith('{\\rtf')) {
    const plain = utf8
      .replace(/\\par[d]?/g, '\n')
      .replace(/\\tab/g, '\t')
      .replace(/\\'[0-9a-fA-F]{2}/g, ' ')
      .replace(/\\[a-zA-Z]+-?\d*\s?/g, '')
      .replace(/[{}]/g, '')
      .replace(/\r/g, '');
    const lines = plain.split('\n').map((s) => s.trim()).filter(Boolean);
    return { format: 'doc', lines, tables: [], headerLines: [], footerLines: [], images: [], rawText: lines.join('\n') };
  }

  // Binary OLE2 .doc: extract UTF-16LE and ASCII text runs
  const isBinaryDoc = bytes.length >= 8 && bytes[0] === 0xD0 && bytes[1] === 0xCF && bytes[2] === 0x11 && bytes[3] === 0xE0;
  let lines = [];
  if (isBinaryDoc || /\.doc$/i.test(fileName)) {
    const dec16 = new TextDecoder('utf-16le');
    const full16 = dec16.decode(bytes);
    const runs16 = full16.match(/[\u0020-\u007E\u00A0-\u00FF\u20B9\r\n\t]{6,}/g) || [];
    const candidateLines = runs16
      .flatMap((r) => r.split(/[\r\n]+/))
      .map((s) => s.replace(/\s+/g, ' ').trim())
      .filter((s) => s.length >= 3 && /[a-zA-Z0-9]/.test(s) && !/^(Root Entry|WordDocument|SummaryInformation|Microsoft Word)/i.test(s));

    if (candidateLines.length >= 3) {
      lines = candidateLines;
    } else {
      const latin = decLatin1.decode(bytes);
      const asciiRuns = latin.match(/[\x20-\x7E\r\n\t]{6,}/g) || [];
      lines = asciiRuns
        .flatMap((r) => r.split(/[\r\n]+/))
        .map((s) => s.replace(/\s+/g, ' ').trim())
        .filter((s) => s.length >= 3 && /[a-zA-Z0-9]/.test(s) && !/^(Root Entry|WordDocument|SummaryInformation)/i.test(s));
    }
  } else {
    lines = utf8.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  }

  return { format: 'doc', lines, tables: [], headerLines: [], footerLines: [], images: [], rawText: lines.join('\n') };
}

export async function parseUploadedDocumentFile(file) {
  const name = file.name || '';
  const ext = (name.split('.').pop() || '').toLowerCase();
  const buf = await file.arrayBuffer();

  if (ext === 'docx') return parseDocxBuffer(buf);
  if (ext === 'pdf') return parsePdfBuffer(buf);
  if (ext === 'doc' || ext === 'rtf' || ext === 'txt' || ext === 'html' || ext === 'htm') {
    return parseLegacyDocOrTextBuffer(buf, name);
  }
  if (ext === 'json') {
    const json = JSON.parse(decUtf8.decode(new Uint8Array(buf)));
    return { format: 'json', json, lines: [], tables: [], headerLines: [], footerLines: [], images: [], rawText: '' };
  }
  throw new Error(`Unsupported file type ".${ext}". Please upload .pdf, .docx, .doc, .txt, or .json.`);
}

// === Smart Field & Table Mapper ===
const SUMMARY_ROW_RE = /^(sub\s*-?\s*total|subtotal|gst|cgst|sgst|igst|vat|tax|discount|shipping|delivery|total|grand\s*total|net\s*amount|amount\s*paid|balance)/i;

function normalizeSummaryMode(label) {
  if (/sub\s*-?\s*total|subtotal/i.test(label)) return 'subtotal';
  if (/gst|cgst|sgst|igst|vat|tax/i.test(label)) return 'tax';
  if (/discount/i.test(label)) return 'discount';
  if (/total|grand|net|amount\s*paid|balance/i.test(label)) return 'total';
  return 'custom';
}

function guessColAlignAndType(headerLabel, sampleValues) {
  const h = headerLabel.toLowerCase();
  if (/^(sl|sr|s\.?no|#)/i.test(h) || /qty|quantity|units?/i.test(h)) {
    return { align: 'center', type: /qty|quantity/i.test(h) ? 'number' : 'text' };
  }
  if (/price|rate|amount|total|inr|usd|cost|subtotal|tax|gst/i.test(h)) {
    return { align: 'right', type: 'currency' };
  }
  const numericCount = sampleValues.filter((v) => /^[\d,.\s₹$€£]+$/.test(v.trim())).length;
  if (sampleValues.length && numericCount === sampleValues.length) {
    return { align: 'right', type: 'number' };
  }
  return { align: 'left', type: 'text' };
}

function inferTablesFromLines(lines) {
  const tabRows = [];
  for (const line of lines) {
    const cols = line.includes('\t')
      ? line.split('\t').map((s) => s.trim()).filter(Boolean)
      : line.split(/\s{2,}|\s\|\s/).map((s) => s.trim()).filter(Boolean);
    if (cols.length >= 3) tabRows.push(cols);
  }
  return tabRows.length >= 2 ? [tabRows] : [];
}

export function mapParsedDocToPatch(parsed) {
  if (parsed.format === 'json' && parsed.json && typeof parsed.json === 'object') {
    return { detectedType: parsed.json.template || 'invoice', fullState: parsed.json };
  }

  const lines = parsed.lines || [];
  const raw = parsed.rawText || lines.join('\n');
  const tables = (parsed.tables && parsed.tables.length) ? parsed.tables : inferTablesFromLines(lines);

  // 1. Detect Document Type
  let detectedType = 'invoice';
  if (/\bpurchase\s+order\b|\bp\.?\s*o\.?\b/i.test(raw)) detectedType = 'po';
  else if (/\bpayment\s+receipt\b|\breceipt\b/i.test(raw)) detectedType = 'receipt';

  // 2. Find Document Title index in lines
  const titleRe = /^(TAX\s+INVOICE|COMMERCIAL\s+INVOICE|PROFORMA\s+INVOICE|INVOICE|PURCHASE\s+ORDER|PAYMENT\s+RECEIPT|RECEIPT)$/i;
  let titleIdx = lines.findIndex((l) => titleRe.test(l.trim()));
  if (titleIdx === -1) {
    titleIdx = lines.findIndex((l) => /(purchase\s+order|tax\s+invoice|payment\s+receipt)/i.test(l) && l.length < 40);
  }

  const docTitle = titleIdx >= 0
    ? lines[titleIdx].trim()
    : (detectedType === 'po' ? 'PURCHASE ORDER' : detectedType === 'receipt' ? 'PAYMENT RECEIPT' : 'TAX INVOICE');

  // 3. Header block (lines before titleIdx)
  const headerBlock = titleIdx > 0 ? lines.slice(0, titleIdx) : lines.slice(0, Math.min(3, lines.length));
  const orgName = headerBlock[0] || '';
  let orgSubtitle = '';
  let orgAddress = '';
  if (headerBlock.length === 2) {
    if (/unit of|pvt|ltd|inc|llp|solutions|technologies|informatics/i.test(headerBlock[1]) && headerBlock[1].length < 55) {
      orgSubtitle = headerBlock[1];
    } else {
      orgAddress = headerBlock[1];
    }
  } else if (headerBlock.length > 2) {
    orgSubtitle = headerBlock[1];
    orgAddress = headerBlock.slice(2).join('\n');
  }

  // 4. Recipient block ("To," / "Bill To" / "Vendor" / "Received From")
  let recipientHeading = detectedType === 'receipt' ? 'Received From' : detectedType === 'po' ? 'To,' : 'Bill To';
  let recipientName = '';
  let recipientAddress = '';

  const toIdx = lines.findIndex((l, idx) => idx > titleIdx && /^(to[,:\s]*|bill\s*to[:\s]*|vendor[:\s]*|received\s*from[:\s]*)$/i.test(l.trim()));
  if (toIdx >= 0) {
    recipientHeading = lines[toIdx].trim();
    const recLines = [];
    for (let i = toIdx + 1; i < lines.length && recLines.length < 5; i++) {
      const l = lines[i].trim();
      if (/^(subject|dear|ref|po\s*no|invoice\s*no|receipt\s*no|date|sl\.?\s*no|item\s+description)/i.test(l)) break;
      recLines.push(l);
    }
    if (recLines.length) {
      recipientName = recLines[0];
      recipientAddress = recLines.slice(1).join('\n');
    }
  } else {
    // Handle inline "To, COMPANY..."
    const inlineTo = lines.find((l) => /^to,\s*(.+)/i.test(l));
    if (inlineTo) {
      const m = /^to,\s*(.+)/i.exec(inlineTo);
      recipientName = (m?.[1] || '').trim();
    }
  }

  // 5. Subject, Salutation, Intro
  const subjIdx = lines.findIndex((l) => /^subject\s*:/i.test(l));
  const subject = subjIdx >= 0 ? lines[subjIdx].trim() : '';

  const salIdx = lines.findIndex((l) => /^dear\s+/i.test(l));
  const salutation = salIdx >= 0 ? lines[salIdx].trim() : '';

  const introLines = [];
  const startIntro = salIdx >= 0 ? salIdx + 1 : (subjIdx >= 0 ? subjIdx + 1 : -1);
  if (startIntro >= 0) {
    for (let i = startIntro; i < lines.length && introLines.length < 4; i++) {
      const l = lines[i].trim();
      if (/^(sl\.?\s*no|item|description|qty|order\s+terms|terms\s*&?\s*conditions|regards|for\s+)/i.test(l)) break;
      if (l) introLines.push(l);
    }
  }

  // 6. Metadata Extraction (Ref No, Date, PO/Invoice/Receipt No)
  const metaFields = [];
  const poNoMatch = raw.match(/(?:PO|P\.O\.|Purchase\s*Order)\s*(?:No\.?|Number|#)\s*[:\-]?\s*([A-Z0-9\/\-]{3,32})/i);
  const invNoMatch = raw.match(/(?:Invoice)\s*(?:No\.?|Number|#)\s*[:\-]?\s*([A-Z0-9\/\-]{3,32})/i);
  const recNoMatch = raw.match(/(?:Receipt)\s*(?:No\.?|Number|#)\s*[:\-]?\s*([A-Z0-9\/\-]{3,32})/i);
  const refMatch = raw.match(/Ref\.?\s*No\.?\s*[:\-]?\s*([A-Z0-9\/\-]{3,40})/i);
  const dateMatch = raw.match(/(?:dated|date)\s*[:\-]?\s*(\d{1,2}[-\/]\d{1,2}[-\/]\d{2,4}|\d{4}[-\/]\d{1,2}[-\/]\d{1,2})/i);

  if (poNoMatch) metaFields.push({ id: uid('m'), label: 'PO No.', value: poNoMatch[1] });
  if (invNoMatch) metaFields.push({ id: uid('m'), label: 'Invoice No.', value: invNoMatch[1] });
  if (recNoMatch) metaFields.push({ id: uid('m'), label: 'Receipt No.', value: recNoMatch[1] });
  if (dateMatch) metaFields.push({ id: uid('m'), label: 'Date', value: dateMatch[1] });
  if (refMatch) metaFields.push({ id: uid('m'), label: 'Ref. No.', value: refMatch[1] });

  // 7. Terms & Conditions + Closing + Signatory
  let termsTitle = '';
  const termsLines = [];
  const termsIdx = lines.findIndex((l) => /^(order\s+)?terms\s*(&|and)?\s*conditions/i.test(l));
  if (termsIdx >= 0) {
    termsTitle = lines[termsIdx].trim();
    for (let i = termsIdx + 1; i < lines.length; i++) {
      const l = lines[i].trim();
      if (/^(kindly\s+process|regards|thank\s+you|for\s+|authorized\s+signatory)/i.test(l)) break;
      termsLines.push(l);
    }
  }

  const closingLines = [];
  const kindlyIdx = lines.findIndex((l) => /^(kindly\s+process|thank\s+you|please\s+find|warm\s+regards|regards)/i.test(l));
  if (kindlyIdx >= 0) {
    for (let i = kindlyIdx; i < lines.length; i++) {
      const l = lines[i].trim();
      if (/^(for\s+|authorized\s+signatory)/i.test(l)) break;
      closingLines.push(l);
    }
  }

  const forLine = lines.find((l) => /^for\s+/i.test(l)) || '';
  const sigLine = lines.find((l) => /authorized\s+signatory/i.test(l)) || '';
  let forLabel = forLine;
  let signatoryTitle = sigLine;
  if (forLine && /authorized\s+signatory/i.test(forLine)) {
    const parts = forLine.split(/(?=Authorized\s+Signatory)/i);
    forLabel = (parts[0] || '').trim();
    signatoryTitle = (parts[1] || 'Authorized Signatory').trim();
  }

  // 8. Table Mapping
  let mappedTable = null;
  if (tables.length > 0) {
    const mainTbl = tables.reduce((a, b) => (b.length > a.length ? b : a), tables[0]);
    if (mainTbl.length >= 2) {
      const headerRow = mainTbl[0];
      const dataRowsRaw = mainTbl.slice(1);
      const itemRowsRaw = [];
      const summaryRows = [];

      for (const r of dataRowsRaw) {
        const firstNonEmpty = r.find((c) => c.trim() !== '') || '';
        const lastNonEmpty = [...r].reverse().find((c) => c.trim() !== '') || '';
        if (r.length < headerRow.length || SUMMARY_ROW_RE.test(firstNonEmpty)) {
          const val = lastNonEmpty === firstNonEmpty ? '' : lastNonEmpty;
          const pctMatch = firstNonEmpty.match(/(\d+(?:\.\d+)?)\s*%/);
          summaryRows.push({
            id: uid('sum'),
            label: firstNonEmpty,
            value: val,
            mode: normalizeSummaryMode(firstNonEmpty),
            rate: pctMatch ? parseFloat(pctMatch[1]) : 0,
            manualValue: true,
            bold: /total/i.test(firstNonEmpty),
            highlight: /total\s*(including|grand|net|payable)|grand\s*total/i.test(firstNonEmpty),
          });
        } else {
          itemRowsRaw.push(r);
        }
      }

      const columns = headerRow.map((lbl, cIdx) => {
        const samples = itemRowsRaw.map((r) => r[cIdx] || '').filter(Boolean);
        const { align, type } = guessColAlignAndType(lbl, samples);
        const isDesc = /desc|item|particular|service|product/i.test(lbl);
        return {
          id: uid('col'),
          label: lbl || `Column ${cIdx + 1}`,
          align,
          type,
          widthPct: isDesc ? 42 : Math.max(10, Math.floor(58 / Math.max(1, headerRow.length - 1))),
        };
      });

      const rows = itemRowsRaw.map((r) => {
        const cells = {};
        columns.forEach((col, cIdx) => {
          cells[col.id] = r[cIdx] || '';
        });
        return { id: uid('row'), cells };
      });

      mappedTable = { columns, rows, summaryRows };
    }
  }

  const images = parsed.images || [];
  const logoImg = images.find((img) => img.roleHint === 'logo');
  const sigImg = images.find((img) => img.roleHint === 'signature') || (images.length > 1 ? images[1] : null);

  return {
    detectedType,
    docTitle,
    header: {
      orgName,
      orgSubtitle,
      orgAddress,
      logoDataUrl: logoImg ? logoImg.dataUrl : '',
      showLogo: Boolean(logoImg),
    },
    recipient: {
      heading: recipientHeading,
      name: recipientName,
      address: recipientAddress,
    },
    metaFields,
    context: {
      subject,
      salutation,
      introHtml: introLines.join('<br>'),
      termsTitle: termsTitle || 'Order Terms & Conditions',
      termsHtml: termsLines.join('<br>'),
      closingHtml: closingLines.join('<br>'),
      footerText: (parsed.footerLines || []).join(' · '),
    },
    signature: {
      forLabel,
      signatoryTitle,
      imageDataUrl: sigImg ? sigImg.dataUrl : '',
    },
    table: mappedTable,
    images,
  };
}
