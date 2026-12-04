import { downloadBlob } from './core.js';

const A4_PT_W = 595.28;
const A4_PT_H = 841.89;
const RENDER_W = 1588; // 2x 794px
const RENDER_H = 2246; // 2x 1123px

async function ensureDataUrlImage(imgEl) {
  const src = imgEl.getAttribute('src') || '';
  if (!src || src.startsWith('data:')) return;
  try {
    const res = await fetch(src);
    const blob = await res.blob();
    const dataUrl = await new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(fr.result);
      fr.onerror = reject;
      fr.readAsDataURL(blob);
    });
    imgEl.setAttribute('src', String(dataUrl));
  } catch {
    // Keep original src if conversion fails
  }
}

function collectA4StylesText() {
  const rules = [];
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      for (const rule of Array.from(sheet.cssRules || [])) {
        const txt = rule.cssText;
        if (
          txt.includes('.a4-') ||
          txt.includes('.doc-') ||
          txt.includes('.inv-') ||
          txt.includes('table') ||
          txt.includes('box-sizing')
        ) {
          rules.push(txt);
        }
      }
    } catch {
      // ignore cross-origin stylesheets
    }
  }
  return rules.join('\n');
}

function svgImageLoad(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = dataUrl;
  });
}

function base64ToUint8Array(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function renderPageNodeToJpegBytes(pageNode, cssText) {
  const clone = pageNode.cloneNode(true);
  clone.style.transform = 'none';
  clone.style.margin = '0';
  clone.style.boxShadow = 'none';
  clone.style.width = '794px';
  clone.style.height = '1123px';
  clone.style.minHeight = '1123px';
  clone.style.maxHeight = '1123px';
  clone.querySelectorAll('.a4-page__chrome, .a4-page__badge, .ig-resize-handle, .ig-img-hud, .doc-sig-edit-chip').forEach((n) => n.remove());
  clone.querySelectorAll('.doc-img-box.is-selected').forEach((n) => n.classList.remove('is-selected'));
  clone.querySelectorAll('[contenteditable]').forEach((n) => n.removeAttribute('contenteditable'));

  for (const img of Array.from(clone.querySelectorAll('img'))) {
    await ensureDataUrlImage(img);
  }

  const serialized = new XMLSerializer().serializeToString(clone);
  const svgMarkup = `
<svg xmlns="http://www.w3.org/2000/svg" width="794" height="1123" viewBox="0 0 794 1123">
  <foreignObject x="0" y="0" width="794" height="1123">
    <div xmlns="http://www.w3.org/1999/xhtml" style="width:794px;height:1123px;margin:0;padding:0;overflow:hidden;">
      <style>
        *, *::before, *::after { box-sizing: border-box; }
        ${cssText}
      </style>
      ${serialized}
    </div>
  </foreignObject>
</svg>`.trim();

  const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
  const img = await svgImageLoad(svgUrl);

  const canvas = document.createElement('canvas');
  canvas.width = RENDER_W;
  canvas.height = RENDER_H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, RENDER_W, RENDER_H);
  ctx.drawImage(img, 0, 0, RENDER_W, RENDER_H);

  const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.94);
  const b64 = jpegDataUrl.split(',')[1];
  return base64ToUint8Array(b64);
}

function buildMultiPagePdfBlob(pageImages) {
  const enc = new TextEncoder();
  const chunks = [];
  let byteLen = 0;

  const pushStr = (s) => {
    const b = enc.encode(s);
    chunks.push(b);
    byteLen += b.length;
  };
  const pushBytes = (b) => {
    chunks.push(b);
    byteLen += b.length;
  };

  const offsets = [0]; // 1-indexed PDF object table

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  // Object 1: Catalog, Object 2: Pages
  const pageCount = pageImages.length;
  const pageObjIds = [];
  // Each page uses 3 objects: Page, Content stream, Image XObject -> starting at id 3
  for (let i = 0; i < pageCount; i++) {
    pageObjIds.push(3 + i * 3);
  }

  offsets[1] = byteLen;
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  offsets[2] = byteLen;
  pushStr(`2 0 obj\n<< /Type /Pages /Count ${pageCount} /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] >>\nendobj\n`);

  for (let i = 0; i < pageCount; i++) {
    const pageId = 3 + i * 3;
    const contentId = pageId + 1;
    const imgId = pageId + 2;
    const imgBytes = pageImages[i];

    const streamStr = `q\n${A4_PT_W} 0 0 ${A4_PT_H} 0 0 cm\n/Im${i} Do\nQ\n`;
    const streamBytes = enc.encode(streamStr);

    offsets[pageId] = byteLen;
    pushStr(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4_PT_W} ${A4_PT_H}] /Resources << /XObject << /Im${i} ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );

    offsets[contentId] = byteLen;
    pushStr(`${contentId} 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n`);
    pushBytes(streamBytes);
    pushStr('\nendstream\nendobj\n');

    offsets[imgId] = byteLen;
    pushStr(
      `${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${RENDER_W} /Height ${RENDER_H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBytes.length} >>\nstream\n`
    );
    pushBytes(imgBytes);
    pushStr('\nendstream\nendobj\n');
  }

  const totalObjs = 2 + pageCount * 3;
  const xrefPos = byteLen;
  pushStr(`xref\n0 ${totalObjs + 1}\n0000000000 65535 f \n`);
  for (let id = 1; id <= totalObjs; id++) {
    pushStr(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);

  return new Blob(chunks, { type: 'application/pdf' });
}

export async function downloadMultiPageA4Pdf(pageNodes, filename = 'document.pdf') {
  if (!pageNodes || !pageNodes.length) throw new Error('No A4 pages to export.');
  const cssText = collectA4StylesText();
  const pageImages = [];
  for (const node of pageNodes) {
    const jpegBytes = await renderPageNodeToJpegBytes(node, cssText);
    pageImages.push(jpegBytes);
  }
  const blob = buildMultiPagePdfBlob(pageImages);
  const safeName = filename.toLowerCase().endsWith('.pdf') ? filename : `${filename}.pdf`;
  downloadBlob(safeName, blob);
  return pageImages.length;
}

export function printA4Pages() {
  window.print();
}
