import { $, el, initPage, download, toast } from './core.js?v=7';
import { parseUploadedDocumentFile, mapParsedDocToPatch } from './doc-parser.js?v=1';
import { downloadMultiPageA4Pdf, printA4Pages } from './pdf-export.js?v=1';

const pageBase = document.body?.dataset.base ?? (location.pathname.includes('/tools/') ? '../' : '');
initPage({ active: 'invoice-generator', base: pageBase });

const STORAGE_KEY = 'devkit:invoice_studio_v1';
const A4_WIDTH_PX = 794;
const A4_HEIGHT_PX = 1123;
const MM_TO_PX = 3.7795275591;

const uid = (p = 'id') => `${p}_${Math.random().toString(36).slice(2, 9)}`;
const clone = (v) => JSON.parse(JSON.stringify(v));

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sanitizeRichHtml(html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = String(html ?? '');
  const allowedTags = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'BR', 'P', 'DIV', 'SPAN', 'UL', 'OL', 'LI', 'FONT']);

  const walk = (node) => {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === Node.TEXT_NODE) continue;
      if (child.nodeType !== Node.ELEMENT_NODE) {
        child.remove();
        continue;
      }
      const tag = child.tagName.toUpperCase();
      if (!allowedTags.has(tag)) {
        const frag = document.createDocumentFragment();
        while (child.firstChild) frag.appendChild(child.firstChild);
        child.replaceWith(frag);
        walk(node);
        return;
      }
      // Strip unsafe attributes, preserve safe color/alignment styles
      const styleColor = child.style?.color || '';
      const styleAlign = child.style?.textAlign || '';
      const fontColor = tag === 'FONT' ? child.getAttribute('color') : '';
      for (const attr of Array.from(child.attributes)) {
        child.removeAttribute(attr.name);
      }
      if (styleColor || fontColor) child.style.color = styleColor || fontColor;
      if (styleAlign) child.style.textAlign = styleAlign;
      walk(child);
    }
  };

  walk(tpl.content);
  return tpl.innerHTML;
}

function htmlToPlainLines(html) {
  const div = document.createElement('div');
  div.innerHTML = String(html ?? '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li)>/gi, '\n');
  return (div.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
}

function plainToHtml(text) {
  return escapeHtml(text).replace(/\r?\n/g, '<br>');
}

// === 3 Prebuilt Templates ===
function buildTemplateState(tplKey) {
  if (tplKey === 'invoice') {
    const c1 = uid('col');
    const c2 = uid('col');
    const c3 = uid('col');
    const c4 = uid('col');
    const c5 = uid('col');
    return {
      template: 'invoice',
      docTitle: 'TAX INVOICE',
      header: {
        layout: 'split-left',
        orgName: 'ACME DIGITAL SOLUTIONS PVT. LTD.',
        orgSubtitle: 'Enterprise Cloud & IT Licensing',
        orgAddress: 'Level 8, Cyber Tower, Sector 18\nGurugram, Haryana – 122015',
        orgMeta: 'GSTIN: 06AAACA1234B1Z2 · billing@acmedigital.in · +91-124-400-8910',
        showLogo: false,
        logoDataUrl: '',
        logoWidth: 88,
        logoRadius: 6,
        logoAlign: 'left',
        bgColor: 'transparent',
        textColor: '#0f172a',
        borderBottom: true,
        borderColor: '#4f46e5',
      },
      metaFields: [
        { id: uid('m'), label: 'Invoice No.', value: 'INV/26-27/0418' },
        { id: uid('m'), label: 'Invoice Date', value: '04-12-2026' },
        { id: uid('m'), label: 'Due Date', value: '18-12-2026' },
        { id: uid('m'), label: 'PO Ref.', value: 'PO-MU-9042' },
      ],
      recipient: {
        heading: 'Bill To',
        name: 'MASTERS’ UNION SCHOOL OF BUSINESS',
        address: 'Tower C, DLF Cyberpark, Sector 20\nUdyog Vihar Phase III, Gurugram – 122008',
        extra: 'GSTIN: 06AABCS9981K1Z8',
      },
      context: {
        subject: 'Subject: Annual Enterprise Software Subscription & Deployment Services',
        salutation: 'Dear Accounts Team,',
        introHtml: 'Please find below the itemized tax invoice for software licenses and onboarding services delivered as per agreed purchase order.',
        termsTitle: 'Payment & Bank Details',
        termsHtml: '1. Bank Name: HDFC Bank Ltd., Cyber City Branch<br>2. Account No.: 50200048192031 · IFSC: HDFC0000572<br>3. Payment due within 14 days from invoice date.',
        closingHtml: 'Thank you for your business.<br>Regards,',
        footerText: 'Tax Invoice · Subject to Gurugram Jurisdiction',
        showFooter: true,
        showPageNumbers: true,
        breakBeforeTerms: false,
        breakBeforeSig: false,
      },
      table: {
        autoCalc: true,
        currencySymbol: '₹',
        columns: [
          { id: c1, label: 'Sl.', align: 'center', type: 'text', widthPct: 8 },
          { id: c2, label: 'Item / Service Description', align: 'left', type: 'text', widthPct: 46 },
          { id: c3, label: 'Qty.', align: 'center', type: 'number', widthPct: 12 },
          { id: c4, label: 'Rate (INR)', align: 'right', type: 'currency', widthPct: 17 },
          { id: c5, label: 'Amount (INR)', align: 'right', type: 'currency', widthPct: 17 },
        ],
        rows: [
          { id: uid('row'), cells: { [c1]: '1', [c2]: 'Microsoft 365 A3 Faculty & Staff Suite (Annual)', [c3]: '50', [c4]: '320.00', [c5]: '16000.00' } },
          { id: uid('row'), cells: { [c1]: '2', [c2]: 'Tenant Setup, SSO Integration & Migration Support', [c3]: '1', [c4]: '4500.00', [c5]: '4500.00' } },
        ],
        summaryRows: [
          { id: uid('sum'), label: 'Subtotal', value: '20500.00', mode: 'subtotal', rate: 0, manualValue: false, bold: false, highlight: false },
          { id: uid('sum'), label: 'GST @ 18%', value: '3690.00', mode: 'tax', rate: 18, manualValue: false, bold: false, highlight: false },
          { id: uid('sum'), label: 'Grand Total', value: '24190.00', mode: 'total', rate: 0, manualValue: false, bold: true, highlight: true },
        ],
        style: {
          headerBg: '#4f46e5',
          headerText: '#ffffff',
          striped: true,
          stripeBg: '#f8fafc',
          borderStyle: 'all',
          borderColor: '#cbd5e1',
          borderWidth: 1,
          cellPadding: 7,
        },
      },
      signature: {
        show: true,
        align: 'right',
        forLabel: 'For Acme Digital Solutions Pvt. Ltd.',
        signatoryTitle: 'Authorized Signatory',
        dateText: '',
        imageDataUrl: '',
        imageHeight: 48,
        typedSignature: 'A. Mehta',
        secondSignatory: { show: false, label: 'Customer Acceptance', title: 'Received By' },
      },
      appearance: {
        fontFamily: "'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
        fontSize: 12,
        letterSpacing: 0,
        lineHeight: 1.45,
        baseTextColor: '#111827',
        accentColor: '#4f46e5',
        pageBgColor: '#ffffff',
        pageBorderStyle: 'none',
        pageBorderWidth: 2,
        pageBorderColor: '#4f46e5',
        pageBorderRadius: 0,
        pagePaddingMm: 14,
        globalBold: false,
        globalItalic: false,
        globalUnderline: false,
        watermarkText: '',
        watermarkOpacity: 8,
      },
      extraPages: [],
    };
  }

  if (tplKey === 'receipt') {
    const c1 = uid('col');
    const c2 = uid('col');
    const c3 = uid('col');
    const c4 = uid('col');
    return {
      template: 'receipt',
      docTitle: 'PAYMENT RECEIPT',
      header: {
        layout: 'center',
        orgName: 'KAMTRON SYSTEMS PVT. LTD.',
        orgSubtitle: 'IT Infrastructure & Licensing Partner',
        orgAddress: '402, Eros Apartment, 56 Nehru Place\nNew Delhi – 110019',
        orgMeta: 'CIN: U72900DL2012PTC234567 · accounts@kamtronsystems.in',
        showLogo: false,
        logoDataUrl: '',
        logoWidth: 88,
        logoRadius: 6,
        logoAlign: 'center',
        bgColor: '#ecfdf5',
        textColor: '#065f46',
        borderBottom: true,
        borderColor: '#059669',
      },
      metaFields: [
        { id: uid('m'), label: 'Receipt No.', value: 'RCPT/26-27/1109' },
        { id: uid('m'), label: 'Payment Date', value: '04-12-2026' },
        { id: uid('m'), label: 'Payment Mode', value: 'NEFT / RTGS' },
        { id: uid('m'), label: 'Transaction Ref.', value: 'HDFCR5202612049981' },
      ],
      recipient: {
        heading: 'Received With Thanks From',
        name: 'MASTERS’ UNION (A Unit of Shanti Informatics)',
        address: 'Ground Floor, Tower C, DLF Cyberpark, Sector 20\nUdyog Vihar Phase III, Gurugram, Haryana – 122008',
        extra: '',
      },
      context: {
        subject: 'Subject: Receipt Against Purchase Order for Office 365 A3 Student Licenses',
        salutation: 'Dear Sir/Madam,',
        introHtml: 'We hereby acknowledge receipt of payment in full towards the following order / invoice reference:',
        termsTitle: 'Receipt Notes',
        termsHtml: '1. This receipt is valid subject to realization of bank transfer.<br>2. License activation confirmation will be shared within 1–2 weeks.',
        closingHtml: 'Thank you for your prompt remittance.<br>Regards,',
        footerText: 'Payment Receipt · System Generated & Authorized',
        showFooter: true,
        showPageNumbers: true,
        breakBeforeTerms: false,
        breakBeforeSig: false,
      },
      table: {
        autoCalc: true,
        currencySymbol: '₹',
        columns: [
          { id: c1, label: 'Sl. No.', align: 'center', type: 'text', widthPct: 10 },
          { id: c2, label: 'Particulars', align: 'left', type: 'text', widthPct: 54 },
          { id: c3, label: 'Qty.', align: 'center', type: 'number', widthPct: 14 },
          { id: c4, label: 'Amount Paid (INR)', align: 'right', type: 'currency', widthPct: 22 },
        ],
        rows: [
          { id: uid('row'), cells: { [c1]: '1', [c2]: 'Microsoft Office 365 A3 for Students (Ref: KSPL/IT/26-27/QS04-12-207)', [c3]: '458', [c4]: '458.00' } },
        ],
        summaryRows: [
          { id: uid('sum'), label: 'Subtotal', value: '458.00', mode: 'subtotal', rate: 0, manualValue: false, bold: false, highlight: false },
          { id: uid('sum'), label: 'GST @ 18%', value: '82.44', mode: 'tax', rate: 18, manualValue: false, bold: false, highlight: false },
          { id: uid('sum'), label: 'Total Amount Received', value: '540.44', mode: 'total', rate: 0, manualValue: false, bold: true, highlight: true },
          { id: uid('sum'), label: 'Balance Due', value: '0.00', mode: 'custom', rate: 0, manualValue: true, bold: true, highlight: false },
        ],
        style: {
          headerBg: '#059669',
          headerText: '#ffffff',
          striped: true,
          stripeBg: '#f0fdf4',
          borderStyle: 'horizontal',
          borderColor: '#a7f3d0',
          borderWidth: 1,
          cellPadding: 7,
        },
      },
      signature: {
        show: true,
        align: 'right',
        forLabel: 'For Kamtron Systems Pvt. Ltd.',
        signatoryTitle: 'Accounts / Authorized Signatory',
        dateText: '04-12-2026',
        imageDataUrl: '',
        imageHeight: 48,
        typedSignature: 'Kamtron Accounts',
        secondSignatory: { show: false, label: 'Payer', title: 'Verified By' },
      },
      appearance: {
        fontFamily: "Arial, Helvetica, sans-serif",
        fontSize: 12,
        letterSpacing: 0,
        lineHeight: 1.45,
        baseTextColor: '#111827',
        accentColor: '#059669',
        pageBgColor: '#ffffff',
        pageBorderStyle: 'solid',
        pageBorderWidth: 2,
        pageBorderColor: '#059669',
        pageBorderRadius: 4,
        pagePaddingMm: 14,
        globalBold: false,
        globalItalic: false,
        globalUnderline: false,
        watermarkText: 'PAID',
        watermarkOpacity: 9,
      },
      extraPages: [],
    };
  }

  // Default 'po': Exact structured Kamtron Office 365 A3 Student Licenses PO!
  const c1 = uid('col');
  const c2 = uid('col');
  const c3 = uid('col');
  const c4 = uid('col');
  const c5 = uid('col');
  return {
    template: 'po',
    docTitle: 'PURCHASE ORDER',
    header: {
      layout: 'center',
      orgName: 'MASTERS’ UNION',
      orgSubtitle: 'A Unit of Shanti Informatics',
      orgAddress: 'Ground Floor, Tower C, DLF Cyberpark, Parcel of Land at Plot No. 405-B,\nSector 20, Udyog Vihar Phase III, Gurugram, Haryana – 122008',
      orgMeta: '',
      showLogo: false,
      logoDataUrl: '',
      logoWidth: 92,
      logoRadius: 4,
      logoAlign: 'center',
      bgColor: 'transparent',
      textColor: '#1f3763',
      borderBottom: true,
      borderColor: '#1f3763',
    },
    metaFields: [
      { id: uid('m'), label: 'Proposal Date', value: '04-12-2026' },
      { id: uid('m'), label: 'Ref. No.', value: 'KSPL/IT/26-27/QS04-12-207' },
      { id: uid('m'), label: 'Payment Terms', value: '100% with PO' },
    ],
    recipient: {
      heading: 'To,',
      name: 'KAMTRON SYSTEMS PVT. LTD.',
      address: '402, Eros Apartment, 56 Nehru Place,\nNew Delhi – 110019',
      extra: '',
    },
    context: {
      subject: 'Subject: Purchase Order for Microsoft Office 365 A3 Student Licenses',
      salutation: 'Dear Sir/Madam,',
      introHtml: 'With reference to your proposal dated <b>04-12-2026</b> (Ref. No. <b>KSPL/IT/26-27/QS04-12-207</b>), we hereby accept your proposal and place the following order for Microsoft Office 365 A3 student licenses:',
      termsTitle: 'Order Terms & Conditions',
      termsHtml: '1. The 458 Office 365 A3 student licenses are being provided on a complimentary basis for the remaining subscription period up to March 2027, as stated in the vendor’s proposal.<br>2. The nominal unit price of ₹1 per license and the total PO value of ₹540.44 (including GST) are recorded as per the vendor’s proposal.<br>3. Payment: 100% along with the Purchase Order, as per the vendor’s stated terms.<br>4. Delivery/activation: Within 1–2 weeks from receipt of the confirmed order along with payment, as per the vendor’s proposal.<br>5. The order is subject to the terms and conditions mentioned in the vendor’s proposal dated 04-12-2026.',
      closingHtml: 'Kindly process the order and arrange for the activation/provisioning of the above-mentioned licenses.<br><br>Regards,',
      footerText: 'Purchase Order – Microsoft Office 365 A3 Student Licenses',
      showFooter: true,
      showPageNumbers: true,
      breakBeforeTerms: false,
      breakBeforeSig: false,
    },
    table: {
      autoCalc: true,
      currencySymbol: '₹',
      columns: [
        { id: c1, label: 'Sl. No.', align: 'center', type: 'text', widthPct: 10 },
        { id: c2, label: 'Item Description', align: 'left', type: 'text', widthPct: 48 },
        { id: c3, label: 'Qty.', align: 'center', type: 'number', widthPct: 10 },
        { id: c4, label: 'Unit Price (INR)', align: 'right', type: 'currency', widthPct: 16 },
        { id: c5, label: 'Total (INR)', align: 'right', type: 'currency', widthPct: 16 },
      ],
      rows: [
        {
          id: uid('row'),
          cells: {
            [c1]: '1',
            [c2]: 'Microsoft Office 365 A3 for Students<br>(Complimentary licenses for the remaining subscription period up to March 2027; nominal PO value as quoted)',
            [c3]: '458',
            [c4]: '1.00',
            [c5]: '458.00',
          },
        },
      ],
      summaryRows: [
        { id: uid('sum'), label: 'Subtotal', value: '458.00', mode: 'subtotal', rate: 0, manualValue: false, bold: false, highlight: false },
        { id: uid('sum'), label: 'GST @ 18%', value: '82.44', mode: 'tax', rate: 18, manualValue: false, bold: false, highlight: false },
        { id: uid('sum'), label: 'Total Including GST', value: '540.44', mode: 'total', rate: 0, manualValue: false, bold: true, highlight: true },
      ],
      style: {
        headerBg: '#1f3763',
        headerText: '#ffffff',
        striped: false,
        stripeBg: '#f8fafc',
        borderStyle: 'all',
        borderColor: '#94a3b8',
        borderWidth: 1,
        cellPadding: 7,
      },
    },
    signature: {
      show: true,
      align: 'left',
      forLabel: 'For Masters’ Union',
      signatoryTitle: 'Authorized Signatory',
      dateText: '',
      imageDataUrl: '',
      imageHeight: 50,
      typedSignature: '',
      secondSignatory: { show: false, label: 'Vendor Acceptance', title: 'Authorized Signatory' },
    },
    appearance: {
      fontFamily: 'Arial, Helvetica, sans-serif',
      fontSize: 12,
      letterSpacing: 0,
      lineHeight: 1.45,
      baseTextColor: '#111827',
      accentColor: '#1f3763',
      pageBgColor: '#ffffff',
      pageBorderStyle: 'none',
      pageBorderWidth: 2,
      pageBorderColor: '#1f3763',
      pageBorderRadius: 0,
      pagePaddingMm: 14,
      globalBold: false,
      globalItalic: false,
      globalUnderline: false,
      watermarkText: '',
      watermarkOpacity: 8,
    },
    extraPages: [],
  };
}

// === App State & History ===
let state = loadInitialState();
let lastImportedRaw = null;
let viewMode = 'single'; // 'single' | 'grid' | 'fit'
let zoomScale = 0.85;
let mobileAutoFit = true;
const undoStack = [];
const redoStack = [];
let inlineEditActive = false;

function loadInitialState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.table && parsed.header && parsed.context) {
        return parsed;
      }
    }
  } catch {}
  return buildTemplateState('po');
}

function saveStateToStorage() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

function pushUndoSnapshot() {
  undoStack.push(JSON.stringify(state));
  if (undoStack.length > 35) undoStack.shift();
  redoStack.length = 0;
  updateUndoRedoButtons();
}

function updateUndoRedoButtons() {
  $('#ig-undo-btn').disabled = undoStack.length === 0;
  $('#ig-redo-btn').disabled = redoStack.length === 0;
}

function undo() {
  if (!undoStack.length) return;
  redoStack.push(JSON.stringify(state));
  state = JSON.parse(undoStack.pop());
  saveStateToStorage();
  syncAllControlsFromState();
  renderPreview();
  updateUndoRedoButtons();
  toast('Undid change');
}

function redo() {
  if (!redoStack.length) return;
  undoStack.push(JSON.stringify(state));
  state = JSON.parse(redoStack.pop());
  saveStateToStorage();
  syncAllControlsFromState();
  renderPreview();
  updateUndoRedoButtons();
  toast('Redid change');
}

function showError(msg) {
  const banner = $('#ig-error-banner');
  if (!msg) {
    banner.hidden = true;
    banner.textContent = '';
    return;
  }
  banner.textContent = msg;
  banner.hidden = false;
}

// === Table Auto-Calculation ===
function parseNum(str) {
  const plain = String(str ?? '').replace(/<[^>]+>/g, '').replace(/[^0-9.\-]/g, '');
  const n = parseFloat(plain);
  return Number.isFinite(n) ? n : 0;
}

function formatMoney(n) {
  return Number.isFinite(n) ? n.toFixed(2) : '0.00';
}

function recalculateTableTotals() {
  const cols = state.table.columns;
  const qtyCol = cols.find((c) => /qty|quantity|units?/i.test(c.label));
  const rateCol = cols.find((c) => /unit\s*price|price|rate/i.test(c.label));
  const totalCol = cols.find((c) => /^(total|amount|net)/i.test(c.label)) || cols[cols.length - 1];

  if (state.table.autoCalc && qtyCol && rateCol && totalCol && totalCol.id !== qtyCol.id && totalCol.id !== rateCol.id) {
    for (const row of state.table.rows) {
      const q = parseNum(row.cells[qtyCol.id]);
      const r = parseNum(row.cells[rateCol.id]);
      row.cells[totalCol.id] = formatMoney(q * r);
    }
  }

  let subtotal = 0;
  if (totalCol) {
    for (const row of state.table.rows) {
      subtotal += parseNum(row.cells[totalCol.id]);
    }
  }

  let runningTotal = subtotal;
  for (const s of state.table.summaryRows) {
    if (s.manualValue) {
      if (s.mode === 'subtotal') subtotal = parseNum(s.value);
      continue;
    }
    if (s.mode === 'subtotal') {
      s.value = formatMoney(subtotal);
      runningTotal = subtotal;
    } else if (s.mode === 'tax') {
      const amt = subtotal * ((Number(s.rate) || 0) / 100);
      s.value = formatMoney(amt);
      runningTotal += amt;
    } else if (s.mode === 'discount') {
      const amt = subtotal * ((Number(s.rate) || 0) / 100);
      s.value = formatMoney(amt);
      runningTotal -= amt;
    } else if (s.mode === 'total') {
      s.value = formatMoney(runningTotal);
    }
  }
}

// === Apply Styles / CSS Vars to A4 Page ===
function applyPageCssVars(pageNode) {
  const a = state.appearance;
  const padPx = Math.round((a.pagePaddingMm || 14) * MM_TO_PX);
  pageNode.style.setProperty('--doc-bg', a.pageBgColor || '#ffffff');
  pageNode.style.setProperty('--doc-text', a.baseTextColor || '#111827');
  pageNode.style.setProperty('--doc-accent', a.accentColor || '#1f3763');
  pageNode.style.setProperty('--doc-font', a.fontFamily || 'Arial, Helvetica, sans-serif');
  pageNode.style.setProperty('--doc-font-size', `${a.fontSize || 12}px`);
  pageNode.style.setProperty('--doc-letter-spacing', `${a.letterSpacing ?? 0}em`);
  pageNode.style.setProperty('--doc-line-height', String(a.lineHeight || 1.45));
  pageNode.style.setProperty('--doc-bold', a.globalBold ? '700' : 'normal');
  pageNode.style.setProperty('--doc-italic', a.globalItalic ? 'italic' : 'normal');
  pageNode.style.setProperty('--doc-underline', a.globalUnderline ? 'underline' : 'none');
  pageNode.style.setProperty('--doc-pad', `${padPx}px`);
  pageNode.style.setProperty('--doc-border-style', a.pageBorderStyle || 'none');
  pageNode.style.setProperty('--doc-border-width', a.pageBorderStyle === 'none' ? '0px' : `${a.pageBorderWidth || 2}px`);
  pageNode.style.setProperty('--doc-border-color', a.pageBorderColor || '#1f3763');
  pageNode.style.setProperty('--doc-border-radius', `${a.pageBorderRadius || 0}px`);
  pageNode.style.setProperty('--doc-frame-pad', a.pageBorderStyle === 'none' ? '0px' : '14px');
  pageNode.style.setProperty('--doc-wm-opacity', String((a.watermarkOpacity ?? 8) / 100));
}

// === Build Individual Document Blocks ===
function buildHeaderBlock() {
  const h = state.header;
  const hdr = el('header', {
    class: `doc-header doc-header--${h.layout || 'center'}`,
    style: {
      background: h.bgColor && h.bgColor !== 'transparent' ? h.bgColor : 'transparent',
      color: h.textColor || state.appearance.accentColor,
      'border-bottom': h.borderBottom ? `2px solid ${h.borderColor || state.appearance.accentColor}` : 'none',
    },
  });

  if (h.showLogo && h.logoDataUrl) {
    const logoWrap = el('div', {
      class: 'doc-header__logo-wrap',
      style: {
        'justify-content': h.logoAlign === 'left' ? 'flex-start' : h.logoAlign === 'right' ? 'flex-end' : 'center',
      },
    }, [
      el('img', {
        class: 'doc-header__logo',
        src: h.logoDataUrl,
        alt: 'Organization Logo',
        style: {
          width: `${h.logoWidth || 88}px`,
          'border-radius': `${h.logoRadius || 0}px`,
        },
      }),
    ]);
    hdr.append(logoWrap);
  }

  const info = el('div', { class: 'doc-header__info' }, [
    el('div', {
      class: 'doc-org-name',
      contenteditable: 'true',
      dataset: { editPath: 'header.orgName', editType: 'text' },
      text: h.orgName,
    }),
    h.orgSubtitle
      ? el('div', {
          class: 'doc-org-sub',
          contenteditable: 'true',
          dataset: { editPath: 'header.orgSubtitle', editType: 'text' },
          text: h.orgSubtitle,
        })
      : null,
    h.orgAddress
      ? el('div', {
          class: 'doc-org-addr',
          contenteditable: 'true',
          dataset: { editPath: 'header.orgAddress', editType: 'text' },
          text: h.orgAddress,
        })
      : null,
    h.orgMeta
      ? el('div', {
          class: 'doc-org-meta',
          contenteditable: 'true',
          dataset: { editPath: 'header.orgMeta', editType: 'text' },
          text: h.orgMeta,
        })
      : null,
  ]);
  hdr.append(info);
  return hdr;
}

function buildTitleBlock() {
  return el('div', { class: 'doc-title-bar' }, [
    el('div', {
      class: 'doc-title',
      contenteditable: 'true',
      dataset: { editPath: 'docTitle', editType: 'text' },
      text: state.docTitle,
    }),
  ]);
}

function buildTopGridBlock() {
  const r = state.recipient;
  const recNode = el('div', { class: 'doc-recipient' }, [
    el('div', {
      class: 'doc-recipient__head',
      contenteditable: 'true',
      dataset: { editPath: 'recipient.heading', editType: 'text' },
      text: r.heading,
    }),
    el('div', {
      class: 'doc-recipient__name',
      contenteditable: 'true',
      dataset: { editPath: 'recipient.name', editType: 'text' },
      text: r.name,
    }),
    el('div', {
      class: 'doc-recipient__addr',
      contenteditable: 'true',
      dataset: { editPath: 'recipient.address', editType: 'text' },
      text: r.address,
    }),
    r.extra
      ? el('div', {
          class: 'doc-recipient__extra',
          contenteditable: 'true',
          dataset: { editPath: 'recipient.extra', editType: 'text' },
          text: r.extra,
        })
      : null,
  ]);

  const metaFields = state.metaFields || [];
  if (!metaFields.length) return el('div', { class: 'doc-top-grid' }, [recNode]);

  const metaBox = el('div', { class: 'doc-meta-box' }, metaFields.map((m) =>
    el('div', { class: 'doc-meta-row' }, [
      el('span', {
        class: 'doc-meta-row__lbl',
        contenteditable: 'true',
        dataset: { editPath: `meta:${m.id}:label`, editType: 'text' },
        text: m.label,
      }),
      el('span', {
        contenteditable: 'true',
        dataset: { editPath: `meta:${m.id}:value`, editType: 'text' },
        text: m.value,
      }),
    ])
  ));

  return el('div', { class: 'doc-top-grid' }, [recNode, metaBox]);
}

function buildContextIntroBlocks() {
  const c = state.context;
  const nodes = [];
  if (c.subject) {
    nodes.push(el('div', {
      class: 'doc-subject',
      contenteditable: 'true',
      dataset: { editPath: 'context.subject', editType: 'text' },
      text: c.subject,
    }));
  }
  if (c.salutation) {
    nodes.push(el('div', {
      class: 'doc-salutation',
      contenteditable: 'true',
      dataset: { editPath: 'context.salutation', editType: 'text' },
      text: c.salutation,
    }));
  }
  if (c.introHtml) {
    const intro = el('div', {
      class: 'doc-intro',
      contenteditable: 'true',
      dataset: { editPath: 'context.introHtml', editType: 'html' },
    });
    intro.innerHTML = sanitizeRichHtml(c.introHtml);
    nodes.push(intro);
  }
  return nodes;
}

function cellBorderStyle(st, isLastRow, isLastCol, isHeader) {
  const bColor = st.borderColor || '#cbd5e1';
  const bw = `${st.borderWidth || 1}px`;
  const mode = st.borderStyle || 'all';
  if (mode === 'none') return 'none';
  if (mode === 'horizontal') {
    return `border-bottom: ${bw} solid ${bColor}; ${isHeader ? `border-top: ${bw} solid ${bColor};` : ''}`;
  }
  if (mode === 'outer') {
    return `${isHeader ? `border-top:${bw} solid ${bColor};` : ''}${isLastRow ? `border-bottom:${bw} solid ${bColor};` : ''}`;
  }
  return `border: ${bw} solid ${bColor};`;
}

function buildTableElement(rowSlice, includeSummary) {
  const t = state.table;
  const st = t.style;
  const cols = t.columns;
  const pad = `${st.cellPadding || 7}px`;
  const outerBorder = st.borderStyle === 'outer' ? `${st.borderWidth || 1}px solid ${st.borderColor || '#cbd5e1'}` : 'none';

  const tbl = el('table', {
    class: 'doc-table',
    style: { border: outerBorder },
  });

  const colgroup = el('colgroup', {}, cols.map((c) => el('col', { style: { width: `${c.widthPct || 20}%` } })));
  tbl.append(colgroup);

  const thead = el('thead', {}, [
    el('tr', {}, cols.map((c, idx) =>
      el('th', {
        contenteditable: 'true',
        dataset: { editPath: `col:${c.id}:label`, editType: 'text' },
        style: `${cellBorderStyle(st, false, idx === cols.length - 1, true)} background:${st.headerBg}; color:${st.headerText}; text-align:${c.align}; padding:${pad};`,
        text: c.label,
      })
    )),
  ]);
  tbl.append(thead);

  const tbody = el('tbody');
  const totalRenderedRows = rowSlice.length + (includeSummary ? t.summaryRows.length : 0);

  rowSlice.forEach((row, rIdx) => {
    const bg = (st.striped && rIdx % 2 === 1) ? st.stripeBg : 'transparent';
    const isLast = rIdx === totalRenderedRows - 1;
    const tr = el('tr', { style: { background: bg } }, cols.map((c, cIdx) => {
      const td = el('td', {
        contenteditable: 'true',
        dataset: { editPath: `cell:${row.id}:${c.id}`, editType: 'html' },
        style: `${cellBorderStyle(st, isLast, cIdx === cols.length - 1, false)} text-align:${c.align}; padding:${pad};`,
      });
      td.innerHTML = sanitizeRichHtml(row.cells[c.id] ?? '');
      return td;
    }));
    tbody.append(tr);
  });

  if (includeSummary && t.summaryRows.length && cols.length >= 1) {
    const labelColSpan = Math.max(1, cols.length - 1);
    t.summaryRows.forEach((s, sIdx) => {
      const isLast = (rowSlice.length + sIdx) === totalRenderedRows - 1;
      const tr = el('tr', {
        class: `doc-table__summary-row${s.bold ? ' is-bold' : ''}${s.highlight ? ' is-highlight' : ''}`,
      });
      const lblTd = el('td', {
        class: 'doc-table__summary-lbl',
        colspan: labelColSpan,
        contenteditable: 'true',
        dataset: { editPath: `summary:${s.id}:label`, editType: 'text' },
        style: `${cellBorderStyle(st, isLast, cols.length === 1, false)} text-align:right; padding:${pad};`,
        text: s.label,
      });
      tr.append(lblTd);

      if (cols.length > 1) {
        const valTd = el('td', {
          contenteditable: 'true',
          dataset: { editPath: `summary:${s.id}:value`, editType: 'text' },
          style: `${cellBorderStyle(st, isLast, true, false)} text-align:right; padding:${pad};`,
          text: s.value,
        });
        tr.append(valTd);
      }
      tbody.append(tr);
    });
  }

  tbl.append(tbody);
  return tbl;
}

function buildTermsBlock() {
  const c = state.context;
  if (!c.termsTitle && !c.termsHtml) return null;
  const wrap = el('div', { class: 'doc-terms' });
  if (c.termsTitle) {
    wrap.append(el('div', {
      class: 'doc-terms__title',
      contenteditable: 'true',
      dataset: { editPath: 'context.termsTitle', editType: 'text' },
      text: c.termsTitle,
    }));
  }
  if (c.termsHtml) {
    const body = el('div', {
      class: 'doc-terms__body',
      contenteditable: 'true',
      dataset: { editPath: 'context.termsHtml', editType: 'html' },
    });
    body.innerHTML = sanitizeRichHtml(c.termsHtml);
    wrap.append(body);
  }
  return wrap;
}

function buildClosingBlock() {
  if (!state.context.closingHtml) return null;
  const node = el('div', {
    class: 'doc-closing',
    contenteditable: 'true',
    dataset: { editPath: 'context.closingHtml', editType: 'html' },
  });
  node.innerHTML = sanitizeRichHtml(state.context.closingHtml);
  return node;
}

function buildSignatureBlock() {
  const sig = state.signature;
  if (!sig.show) return null;
  const hasSecond = sig.secondSignatory?.show;
  const alignClass = hasSecond ? 'doc-signatures--split' : `doc-signatures--${sig.align || 'right'}`;

  const makeVisual = () => {
    if (sig.imageDataUrl) {
      return el('img', {
        class: 'doc-sig-img',
        src: sig.imageDataUrl,
        alt: 'Authorized Signature',
        style: { height: `${sig.imageHeight || 48}px` },
      });
    }
    if (sig.typedSignature) {
      return el('div', { class: 'doc-sig-typed', text: sig.typedSignature });
    }
    return el('div', { style: { height: '28px' } });
  };

  const primary = el('div', { class: 'doc-sig-block' }, [
    sig.forLabel
      ? el('div', {
          class: 'doc-sig-for',
          contenteditable: 'true',
          dataset: { editPath: 'signature.forLabel', editType: 'text' },
          text: sig.forLabel,
        })
      : null,
    makeVisual(),
    el('div', {
      class: 'doc-sig-title',
      contenteditable: 'true',
      dataset: { editPath: 'signature.signatoryTitle', editType: 'text' },
      text: sig.signatoryTitle,
    }),
    sig.dateText ? el('div', { class: 'doc-sig-date', text: sig.dateText }) : null,
  ]);

  const nodes = [];
  if (hasSecond) {
    nodes.push(el('div', { class: 'doc-sig-block' }, [
      el('div', {
        class: 'doc-sig-for',
        contenteditable: 'true',
        dataset: { editPath: 'signature.secondSignatory.label', editType: 'text' },
        text: sig.secondSignatory.label,
      }),
      el('div', { style: { height: '34px' } }),
      el('div', {
        class: 'doc-sig-title',
        contenteditable: 'true',
        dataset: { editPath: 'signature.secondSignatory.title', editType: 'text' },
        text: sig.secondSignatory.title,
      }),
    ]));
  }
  nodes.push(primary);

  return el('div', { class: `doc-signatures ${alignClass}` }, nodes);
}

function buildFooterNode(pageIndex, totalPages) {
  const c = state.context;
  if (!c.showFooter && !c.showPageNumbers) return null;
  return el('footer', { class: 'doc-footer' }, [
    c.showFooter
      ? el('span', {
          contenteditable: 'true',
          dataset: { editPath: 'context.footerText', editType: 'text' },
          text: c.footerText || '',
        })
      : el('span'),
    c.showPageNumbers
      ? el('span', { text: `Page ${pageIndex + 1} of ${totalPages}` })
      : null,
  ]);
}

// === Smart A4 Pagination Engine ===
function createA4Shell() {
  const page = el('article', { class: 'a4-page' });
  applyPageCssVars(page);
  if (state.appearance.watermarkText) {
    page.append(el('div', { class: 'a4-watermark', text: state.appearance.watermarkText }));
  }
  const frame = el('div', { class: 'a4-page-frame' });
  const body = el('div', { class: 'a4-body' });
  frame.append(body);
  page.append(frame);
  return { page, frame, body };
}

function measureContentCapacityPx() {
  const host = $('#ig-measure-host');
  host.replaceChildren();
  const { page, frame } = createA4Shell();
  host.append(page);

  const a = state.appearance;
  const padPx = Math.round((a.pagePaddingMm || 14) * MM_TO_PX);
  const framePad = a.pageBorderStyle === 'none' ? 0 : (14 + (a.pageBorderWidth || 2)) * 2;
  const footerReserve = (state.context.showFooter || state.context.showPageNumbers) ? 36 : 8;
  const maxContentHeight = A4_HEIGHT_PX - (padPx * 2) - framePad - footerReserve;

  const measureNodeHeight = (node) => {
    if (!node) return 0;
    frame.replaceChildren(node);
    return node.getBoundingClientRect().height + 10; // includes gap
  };

  return { maxContentHeight, measureNodeHeight, cleanup: () => host.replaceChildren() };
}

function paginateDocument() {
  recalculateTableTotals();
  const { maxContentHeight, measureNodeHeight, cleanup } = measureContentCapacityPx();

  const pages = [];
  let curBlocks = [];
  let usedH = 0;

  const pushPage = () => {
    pages.push({ kind: 'auto', blocks: curBlocks });
    curBlocks = [];
    usedH = 0;
  };

  const addBlock = (node, forceNewPage = false) => {
    if (!node) return;
    const h = measureNodeHeight(node);
    if ((forceNewPage && curBlocks.length > 0) || (curBlocks.length > 0 && usedH + h > maxContentHeight)) {
      pushPage();
    }
    curBlocks.push(node);
    usedH += h;
  };

  // 1. Header, Title, Top Grid, Context Intro
  addBlock(buildHeaderBlock());
  addBlock(buildTitleBlock());
  addBlock(buildTopGridBlock());
  for (const n of buildContextIntroBlocks()) addBlock(n);

  // 2. Paginate Table Rows cleanly with repeating <thead>
  const allRows = state.table.rows;
  let rowCursor = 0;
  let summaryPlaced = false;

  if (allRows.length === 0) {
    const tbl = buildTableElement([], true);
    addBlock(tbl);
    summaryPlaced = true;
  } else {
    while (rowCursor < allRows.length) {
      const slice = [];
      while (rowCursor < allRows.length) {
        slice.push(allRows[rowCursor]);
        const isFinalSlice = rowCursor === allRows.length - 1;
        const candidateTbl = buildTableElement(slice, isFinalSlice);
        const h = measureNodeHeight(candidateTbl);
        if (usedH + h > maxContentHeight && slice.length > 1) {
          slice.pop();
          break;
        }
        if (usedH + h > maxContentHeight && slice.length === 1 && curBlocks.length > 0) {
          slice.pop();
          break;
        }
        rowCursor++;
        if (isFinalSlice) summaryPlaced = true;
      }

      if (slice.length > 0) {
        const isComplete = rowCursor >= allRows.length && summaryPlaced;
        const tblNode = buildTableElement(slice, isComplete);
        curBlocks.push(tblNode);
        usedH += measureNodeHeight(tblNode);
      }

      if (rowCursor < allRows.length) {
        pushPage();
      }
    }
  }

  // If summary rows didn't fit on last row's page, place on next page
  if (!summaryPlaced && state.table.summaryRows.length) {
    const sumTbl = buildTableElement([], true);
    addBlock(sumTbl, true);
  }

  // 3. Terms & Conditions
  const termsNode = buildTermsBlock();
  if (termsNode) {
    addBlock(termsNode, Boolean(state.context.breakBeforeTerms));
  }

  // 4. Closing + Signature
  const closingNode = buildClosingBlock();
  const sigNode = buildSignatureBlock();
  if (closingNode || sigNode) {
    const combinedH = measureNodeHeight(closingNode) + measureNodeHeight(sigNode);
    if (state.context.breakBeforeSig || (curBlocks.length > 0 && usedH + combinedH > maxContentHeight)) {
      pushPage();
    }
    if (closingNode) addBlock(closingNode);
    if (sigNode) addBlock(sigNode);
  }

  if (curBlocks.length > 0 || pages.length === 0) {
    pushPage();
  }

  // 5. Extra User-Added Custom A4 Pages
  for (const ep of state.extraPages || []) {
    const titleEl = el('div', {
      class: 'doc-extra-title',
      contenteditable: 'true',
      dataset: { editPath: `extra:${ep.id}:title`, editType: 'text' },
      text: ep.title || 'Annexure / Additional Notes',
    });
    const bodyEl = el('div', {
      class: 'doc-extra-body',
      contenteditable: 'true',
      dataset: { editPath: `extra:${ep.id}:body`, editType: 'html' },
    });
    bodyEl.innerHTML = sanitizeRichHtml(ep.bodyHtml || 'Click here to type additional terms, specifications, or notes...');
    pages.push({ kind: 'extra', extraId: ep.id, blocks: [titleEl, bodyEl] });
  }

  cleanup();
  return pages;
}

function computeEffectiveScale() {
  const stage = $('#ig-stage');
  if (viewMode === 'fit' || (viewMode === 'single' && window.innerWidth <= 768 && mobileAutoFit)) {
    const avail = Math.max(260, (stage?.clientWidth || window.innerWidth - 36) - 24);
    return Math.min(1.25, Math.max(0.32, avail / A4_WIDTH_PX));
  }
  if (viewMode === 'grid') {
    if (window.innerWidth <= 768) {
      return mobileAutoFit ? 0.21 : Math.min(0.8, zoomScale);
    }
    return Math.min(0.62, zoomScale);
  }
  return zoomScale;
}

function renderPreview() {
  if (inlineEditActive) return;

  const pages = paginateDocument();
  const totalPages = pages.length;
  const container = $('#ig-pages-container');
  const scale = computeEffectiveScale();

  $('#ig-zoom-label').textContent = `${Math.round(scale * 100)}%`;
  $('#ig-page-count-badge').textContent = `${totalPages} A4 ${totalPages === 1 ? 'Page' : 'Pages'}`;
  const mobPagesPill = $('#ig-mobile-pages-pill');
  if (mobPagesPill) mobPagesPill.textContent = String(totalPages);
  const dockPages = $('#ig-dock-pages');
  if (dockPages) {
    dockPages.textContent = String(totalPages);
    dockPages.hidden = false;
  }
  $('#ig-template-badge').textContent = state.docTitle || state.template.toUpperCase();

  const wraps = pages.map((pData, idx) => {
    const { page, frame, body } = createA4Shell();
    page.style.setProperty('--a4-scale', String(scale));
    body.append(...pData.blocks);

    const footer = buildFooterNode(idx, totalPages);
    if (footer) frame.append(footer);

    const scaleBox = el('div', {
      class: 'a4-scale-box',
      style: { '--a4-scale': String(scale) },
    }, [page]);

    const chromeRight = pData.kind === 'extra'
      ? el('button', {
          class: 'btn btn--xs btn--danger',
          type: 'button',
          text: 'Remove Page',
          onclick: () => {
            pushUndoSnapshot();
            state.extraPages = state.extraPages.filter((ep) => ep.id !== pData.extraId);
            saveStateToStorage();
            renderExtraPagesList();
            renderPreview();
          },
        })
      : el('span', { text: '210 × 297 mm' });

    return el('div', { class: 'a4-sheet-wrap' }, [
      el('div', { class: 'a4-page__chrome' }, [
        el('span', { class: 'a4-page__badge', text: `Page ${idx + 1} of ${totalPages}${pData.kind === 'extra' ? ' · Extra Page' : ''}` }),
        chromeRight,
      ]),
      scaleBox,
    ]);
  });

  container.replaceChildren(...wraps);
}

// === Inline Editing Sync (Without Destroying Active Selection!) ===
function applyInlineEditToState(path, val) {
  if (path === 'docTitle') state.docTitle = val;
  else if (path === 'header.orgName') state.header.orgName = val;
  else if (path === 'header.orgSubtitle') state.header.orgSubtitle = val;
  else if (path === 'header.orgAddress') state.header.orgAddress = val;
  else if (path === 'header.orgMeta') state.header.orgMeta = val;
  else if (path === 'recipient.heading') state.recipient.heading = val;
  else if (path === 'recipient.name') state.recipient.name = val;
  else if (path === 'recipient.address') state.recipient.address = val;
  else if (path === 'recipient.extra') state.recipient.extra = val;
  else if (path === 'context.subject') state.context.subject = val;
  else if (path === 'context.salutation') state.context.salutation = val;
  else if (path === 'context.introHtml') state.context.introHtml = val;
  else if (path === 'context.termsTitle') state.context.termsTitle = val;
  else if (path === 'context.termsHtml') state.context.termsHtml = val;
  else if (path === 'context.closingHtml') state.context.closingHtml = val;
  else if (path === 'context.footerText') state.context.footerText = val;
  else if (path === 'signature.forLabel') state.signature.forLabel = val;
  else if (path === 'signature.signatoryTitle') state.signature.signatoryTitle = val;
  else if (path === 'signature.secondSignatory.label') state.signature.secondSignatory.label = val;
  else if (path === 'signature.secondSignatory.title') state.signature.secondSignatory.title = val;
  else if (path.startsWith('meta:')) {
    const [, mId, field] = path.split(':');
    const item = state.metaFields.find((m) => m.id === mId);
    if (item) item[field] = val;
  } else if (path.startsWith('col:')) {
    const [, colId] = path.split(':');
    const col = state.table.columns.find((c) => c.id === colId);
    if (col) col.label = val;
  } else if (path.startsWith('cell:')) {
    const [, rowId, colId] = path.split(':');
    const row = state.table.rows.find((r) => r.id === rowId);
    if (row) row.cells[colId] = val;
  } else if (path.startsWith('summary:')) {
    const [, sumId, field] = path.split(':');
    const s = state.table.summaryRows.find((x) => x.id === sumId);
    if (s) {
      s[field] = val;
      if (field === 'value') s.manualValue = true;
    }
  } else if (path.startsWith('extra:')) {
    const [, epId, field] = path.split(':');
    const ep = state.extraPages.find((x) => x.id === epId);
    if (ep) {
      if (field === 'title') ep.title = val;
      else ep.bodyHtml = val;
    }
  }
}

function bindPreviewInlineEvents() {
  const container = $('#ig-pages-container');

  container.addEventListener('focusin', (e) => {
    const editable = e.target.closest('[contenteditable="true"]');
    if (editable) {
      inlineEditActive = true;
      pushUndoSnapshot();
    }
  });

  container.addEventListener('input', (e) => {
    const editable = e.target.closest('[contenteditable="true"]');
    if (!editable) return;
    const path = editable.dataset.editPath;
    if (!path) return;
    const val = editable.dataset.editType === 'html'
      ? sanitizeRichHtml(editable.innerHTML)
      : (editable.innerText || '').trimEnd();
    applyInlineEditToState(path, val);
    saveStateToStorage();
    syncSimpleInputsFromState();
  });

  container.addEventListener('focusout', (e) => {
    const editable = e.target.closest('[contenteditable="true"]');
    if (!editable) return;
    setTimeout(() => {
      const active = document.activeElement;
      if (!active || !active.closest('.a4-page')) {
        inlineEditActive = false;
        syncDynamicListsFromState();
        renderPreview();
      }
    }, 60);
  });
}

// === Inline Rich-Text Formatting Toolbar ===
function bindInlineFormattingToolbar() {
  const bar = $('#ig-inline-bar');
  bar.addEventListener('mousedown', (e) => {
    if (e.target.closest('button')) e.preventDefault();
  });

  bar.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-cmd]');
    if (!btn) return;
    const active = document.activeElement;
    if (!active || !active.closest('.a4-page')) {
      toast('Click any text on the A4 preview first to apply inline formatting');
      return;
    }
    const cmd = btn.dataset.cmd;
    document.execCommand(cmd, false, null);
    active.dispatchEvent(new Event('input', { bubbles: true }));
    refreshInlineFormatStates();
  });

  $('#ig-inline-color').addEventListener('input', (e) => {
    const active = document.activeElement;
    if (!active || !active.closest('.a4-page')) return;
    document.execCommand('foreColor', false, e.target.value);
    active.dispatchEvent(new Event('input', { bubbles: true }));
  });

  document.addEventListener('selectionchange', refreshInlineFormatStates);
}

function refreshInlineFormatStates() {
  const active = document.activeElement;
  const insideA4 = Boolean(active && active.closest('.a4-page'));
  for (const btn of Array.from(document.querySelectorAll('#ig-inline-bar [data-cmd]'))) {
    const cmd = btn.dataset.cmd;
    let on = false;
    if (insideA4 && ['bold', 'italic', 'underline', 'strikeThrough', 'insertUnorderedList', 'insertOrderedList'].includes(cmd)) {
      try { on = document.queryCommandState(cmd); } catch {}
    }
    btn.classList.toggle('is-active', on);
  }
}

// === Dynamic Left-Panel List Renderers (Meta, Columns, Rows, Summary, Extra Pages) ===
function renderMetaList() {
  const host = $('#ig-meta-list');
  host.replaceChildren(...state.metaFields.map((m) =>
    el('div', { class: 'ig-item-card' }, [
      el('div', { class: 'ig-item-row' }, [
        el('input', {
          class: 'input input--sm',
          value: m.label,
          placeholder: 'Label (e.g. PO No.)',
          oninput: (e) => { m.label = e.target.value; saveStateToStorage(); renderPreview(); },
        }),
        el('input', {
          class: 'input input--sm',
          value: m.value,
          placeholder: 'Value',
          oninput: (e) => { m.value = e.target.value; saveStateToStorage(); renderPreview(); },
        }),
        el('button', {
          class: 'btn btn--xs btn--danger',
          type: 'button',
          text: '×',
          title: 'Remove field',
          onclick: () => {
            pushUndoSnapshot();
            state.metaFields = state.metaFields.filter((x) => x.id !== m.id);
            saveStateToStorage();
            renderMetaList();
            renderPreview();
          },
        }),
      ]),
    ])
  ));
}

function renderColumnsList() {
  const host = $('#ig-cols-list');
  host.replaceChildren(...state.table.columns.map((col, idx) =>
    el('div', { class: 'ig-item-card' }, [
      el('div', { class: 'ig-item-row' }, [
        el('input', {
          class: 'input input--sm',
          value: col.label,
          placeholder: 'Column Header',
          oninput: (e) => { col.label = e.target.value; saveStateToStorage(); renderRowsList(); renderPreview(); },
        }),
        el('select', {
          class: 'select select--sm',
          style: { width: '92px', flex: '0 0 auto' },
          onchange: (e) => { col.align = e.target.value; saveStateToStorage(); renderPreview(); },
        }, [
          el('option', { value: 'left', text: 'Left', selected: col.align === 'left' }),
          el('option', { value: 'center', text: 'Center', selected: col.align === 'center' }),
          el('option', { value: 'right', text: 'Right', selected: col.align === 'right' }),
        ]),
        el('input', {
          class: 'input input--sm',
          type: 'number',
          min: 5,
          max: 80,
          style: { width: '62px', flex: '0 0 auto' },
          value: col.widthPct || 20,
          title: 'Column Width %',
          oninput: (e) => { col.widthPct = Math.max(5, Number(e.target.value) || 15); saveStateToStorage(); renderPreview(); },
        }),
        el('button', {
          class: 'btn btn--xs btn--danger',
          type: 'button',
          text: '×',
          title: 'Delete column',
          disabled: state.table.columns.length <= 1,
          onclick: () => {
            if (state.table.columns.length <= 1) return;
            pushUndoSnapshot();
            state.table.columns = state.table.columns.filter((c) => c.id !== col.id);
            for (const r of state.table.rows) delete r.cells[col.id];
            saveStateToStorage();
            renderColumnsList();
            renderRowsList();
            renderPreview();
          },
        }),
      ]),
    ])
  ));
}

function renderRowsList() {
  const host = $('#ig-rows-list');
  const cols = state.table.columns;
  host.replaceChildren(...state.table.rows.map((row, rIdx) =>
    el('div', { class: 'ig-item-card' }, [
      el('div', { class: 'ig-row-head' }, [
        el('span', { text: `Row #${rIdx + 1}` }),
        el('div', { class: 'row gap-2' }, [
          el('button', {
            class: 'btn btn--xs',
            type: 'button',
            text: '↑',
            disabled: rIdx === 0,
            onclick: () => {
              pushUndoSnapshot();
              [state.table.rows[rIdx - 1], state.table.rows[rIdx]] = [state.table.rows[rIdx], state.table.rows[rIdx - 1]];
              saveStateToStorage();
              renderRowsList();
              renderPreview();
            },
          }),
          el('button', {
            class: 'btn btn--xs',
            type: 'button',
            text: '↓',
            disabled: rIdx === state.table.rows.length - 1,
            onclick: () => {
              pushUndoSnapshot();
              [state.table.rows[rIdx + 1], state.table.rows[rIdx]] = [state.table.rows[rIdx], state.table.rows[rIdx + 1]];
              saveStateToStorage();
              renderRowsList();
              renderPreview();
            },
          }),
          el('button', {
            class: 'btn btn--xs',
            type: 'button',
            text: 'Dup',
            onclick: () => {
              pushUndoSnapshot();
              const copy = clone(row);
              copy.id = uid('row');
              state.table.rows.splice(rIdx + 1, 0, copy);
              saveStateToStorage();
              renderRowsList();
              renderPreview();
            },
          }),
          el('button', {
            class: 'btn btn--xs btn--danger',
            type: 'button',
            text: '×',
            onclick: () => {
              pushUndoSnapshot();
              state.table.rows = state.table.rows.filter((x) => x.id !== row.id);
              saveStateToStorage();
              renderRowsList();
              renderPreview();
            },
          }),
        ]),
      ]),
      el('div', { class: 'ig-row-cells' }, cols.map((col) =>
        el('div', { class: 'ig-field' }, [
          el('label', { class: 'label', text: col.label }),
          el('input', {
            class: 'input input--sm',
            value: htmlToPlainLines(row.cells[col.id] ?? ''),
            oninput: (e) => {
              row.cells[col.id] = plainToHtml(e.target.value);
              saveStateToStorage();
              renderPreview();
            },
          }),
        ])
      )),
    ])
  ));
}

function renderSummaryList() {
  const host = $('#ig-summary-list');
  host.replaceChildren(...state.table.summaryRows.map((s) =>
    el('div', { class: 'ig-item-card' }, [
      el('div', { class: 'ig-item-row' }, [
        el('input', {
          class: 'input input--sm',
          value: s.label,
          placeholder: 'Label',
          oninput: (e) => { s.label = e.target.value; saveStateToStorage(); renderPreview(); },
        }),
        el('select', {
          class: 'select select--sm',
          style: { width: '96px', flex: '0 0 auto' },
          onchange: (e) => {
            s.mode = e.target.value;
            s.manualValue = s.mode === 'custom';
            saveStateToStorage();
            renderSummaryList();
            renderPreview();
          },
        }, [
          el('option', { value: 'subtotal', text: 'Subtotal', selected: s.mode === 'subtotal' }),
          el('option', { value: 'tax', text: 'Tax %', selected: s.mode === 'tax' }),
          el('option', { value: 'discount', text: 'Disc %', selected: s.mode === 'discount' }),
          el('option', { value: 'total', text: 'Total', selected: s.mode === 'total' }),
          el('option', { value: 'custom', text: 'Manual', selected: s.mode === 'custom' }),
        ]),
        (s.mode === 'tax' || s.mode === 'discount')
          ? el('input', {
              class: 'input input--sm',
              type: 'number',
              step: '0.5',
              style: { width: '62px', flex: '0 0 auto' },
              value: s.rate ?? 18,
              title: 'Percentage %',
              oninput: (e) => { s.rate = Number(e.target.value) || 0; s.manualValue = false; saveStateToStorage(); renderPreview(); },
            })
          : null,
        el('input', {
          class: 'input input--sm',
          style: { width: '96px', flex: '0 0 auto' },
          value: s.value,
          placeholder: 'Amount',
          oninput: (e) => { s.value = e.target.value; s.manualValue = true; saveStateToStorage(); renderPreview(); },
        }),
        el('button', {
          class: 'btn btn--xs btn--danger',
          type: 'button',
          text: '×',
          onclick: () => {
            pushUndoSnapshot();
            state.table.summaryRows = state.table.summaryRows.filter((x) => x.id !== s.id);
            saveStateToStorage();
            renderSummaryList();
            renderPreview();
          },
        }),
      ]),
      el('div', { class: 'row gap-2' }, [
        el('label', { class: 'check ig-check' }, [
          el('input', {
            type: 'checkbox',
            checked: Boolean(s.bold),
            onchange: (e) => { s.bold = e.target.checked; saveStateToStorage(); renderPreview(); },
          }),
          el('span', { text: 'Bold' }),
        ]),
        el('label', { class: 'check ig-check' }, [
          el('input', {
            type: 'checkbox',
            checked: Boolean(s.highlight),
            onchange: (e) => { s.highlight = e.target.checked; saveStateToStorage(); renderPreview(); },
          }),
          el('span', { text: 'Highlight Row' }),
        ]),
        el('label', { class: 'check ig-check' }, [
          el('input', {
            type: 'checkbox',
            checked: Boolean(s.manualValue),
            onchange: (e) => { s.manualValue = e.target.checked; saveStateToStorage(); renderPreview(); },
          }),
          el('span', { text: 'Manual Value' }),
        ]),
      ]),
    ])
  ));
}

function renderExtraPagesList() {
  const host = $('#ig-extra-pages-list');
  host.replaceChildren(...(state.extraPages || []).map((ep, idx) =>
    el('div', { class: 'ig-item-card' }, [
      el('div', { class: 'ig-row-head' }, [
        el('span', { text: `Extra Page #${idx + 1}` }),
        el('button', {
          class: 'btn btn--xs btn--danger',
          type: 'button',
          text: 'Remove',
          onclick: () => {
            pushUndoSnapshot();
            state.extraPages = state.extraPages.filter((x) => x.id !== ep.id);
            saveStateToStorage();
            renderExtraPagesList();
            renderPreview();
          },
        }),
      ]),
      el('input', {
        class: 'input input--sm',
        value: ep.title,
        placeholder: 'Extra Page Heading',
        oninput: (e) => { ep.title = e.target.value; saveStateToStorage(); renderPreview(); },
      }),
      el('textarea', {
        class: 'ig-textarea',
        rows: 3,
        value: htmlToPlainLines(ep.bodyHtml),
        placeholder: 'Additional specifications, SLA, or annexure notes...',
        oninput: (e) => { ep.bodyHtml = plainToHtml(e.target.value); saveStateToStorage(); renderPreview(); },
      }),
    ])
  ));
}

function syncDynamicListsFromState() {
  renderMetaList();
  renderColumnsList();
  renderRowsList();
  renderSummaryList();
  renderExtraPagesList();
}

function syncSimpleInputsFromState() {
  // Template active states
  for (const b of document.querySelectorAll('[data-tpl]')) {
    b.classList.toggle('is-active', b.dataset.tpl === state.template);
  }
  for (const b of document.querySelectorAll('[data-select-tpl]')) {
    b.classList.toggle('is-active', b.dataset.selectTpl === state.template);
  }

  // Header & Logo
  $('#ig-header-layout').value = state.header.layout || 'center';
  $('#ig-logo-align').value = state.header.logoAlign || 'center';
  $('#ig-show-logo').checked = Boolean(state.header.showLogo);
  $('#ig-logo-width').value = state.header.logoWidth || 88;
  $('#ig-logo-width-val').textContent = String(state.header.logoWidth || 88);
  $('#ig-logo-radius').value = state.header.logoRadius || 0;
  $('#ig-logo-radius-val').textContent = String(state.header.logoRadius || 0);
  $('#ig-org-name').value = state.header.orgName || '';
  $('#ig-org-sub').value = state.header.orgSubtitle || '';
  $('#ig-org-addr').value = state.header.orgAddress || '';
  $('#ig-org-meta').value = state.header.orgMeta || '';
  $('#ig-header-bg').value = (state.header.bgColor && state.header.bgColor !== 'transparent') ? state.header.bgColor : '#ffffff';
  $('#ig-header-text').value = state.header.textColor || '#1f3763';
  $('#ig-header-border-color').value = state.header.borderColor || '#1f3763';
  $('#ig-header-border').checked = Boolean(state.header.borderBottom);

  const logoThumb = $('#ig-logo-preview-thumb');
  if (state.header.logoDataUrl) {
    logoThumb.replaceChildren(el('img', { src: state.header.logoDataUrl, alt: 'Logo' }));
  } else {
    logoThumb.textContent = 'No Logo';
  }

  // Content & Pages
  $('#ig-doc-title').value = state.docTitle || '';
  $('#ig-rec-heading').value = state.recipient.heading || '';
  $('#ig-rec-name').value = state.recipient.name || '';
  $('#ig-rec-addr').value = state.recipient.address || '';
  $('#ig-rec-extra').value = state.recipient.extra || '';
  $('#ig-subject').value = state.context.subject || '';
  $('#ig-salutation').value = state.context.salutation || '';
  $('#ig-intro').value = htmlToPlainLines(state.context.introHtml || '');
  $('#ig-terms-title').value = state.context.termsTitle || '';
  $('#ig-terms').value = htmlToPlainLines(state.context.termsHtml || '');
  $('#ig-closing').value = htmlToPlainLines(state.context.closingHtml || '');
  $('#ig-footer-text').value = state.context.footerText || '';
  $('#ig-show-footer').checked = Boolean(state.context.showFooter);
  $('#ig-show-pagenum').checked = Boolean(state.context.showPageNumbers);
  $('#ig-break-terms').checked = Boolean(state.context.breakBeforeTerms);
  $('#ig-break-sig').checked = Boolean(state.context.breakBeforeSig);

  // Table style
  $('#ig-auto-calc').checked = Boolean(state.table.autoCalc);
  $('#ig-tbl-hdr-bg').value = state.table.style.headerBg || '#1f3763';
  $('#ig-tbl-hdr-txt').value = state.table.style.headerText || '#ffffff';
  $('#ig-tbl-border-color').value = state.table.style.borderColor || '#cbd5e1';
  $('#ig-tbl-border-style').value = state.table.style.borderStyle || 'all';
  $('#ig-tbl-border-w').value = state.table.style.borderWidth || 1;
  $('#ig-tbl-border-w-val').textContent = String(state.table.style.borderWidth || 1);
  $('#ig-tbl-pad').value = state.table.style.cellPadding || 7;
  $('#ig-tbl-pad-val').textContent = String(state.table.style.cellPadding || 7);
  $('#ig-tbl-striped').checked = Boolean(state.table.style.striped);
  $('#ig-currency-symbol').value = state.table.currencySymbol || '₹';

  // Signature
  $('#ig-sig-show').checked = Boolean(state.signature.show);
  $('#ig-sig-for').value = state.signature.forLabel || '';
  $('#ig-sig-title').value = state.signature.signatoryTitle || '';
  $('#ig-sig-align').value = state.signature.align || 'right';
  $('#ig-sig-date').value = state.signature.dateText || '';
  $('#ig-sig-height').value = state.signature.imageHeight || 48;
  $('#ig-sig-height-val').textContent = String(state.signature.imageHeight || 48);
  $('#ig-sig-typed').value = state.signature.typedSignature || '';
  $('#ig-sig2-show').checked = Boolean(state.signature.secondSignatory?.show);
  $('#ig-sig2-label').value = state.signature.secondSignatory?.label || '';
  $('#ig-sig2-title').value = state.signature.secondSignatory?.title || '';

  // Design & Typography
  const a = state.appearance;
  $('#ig-font-family').value = a.fontFamily || 'Arial, Helvetica, sans-serif';
  $('#ig-font-size').value = a.fontSize || 12;
  $('#ig-font-size-val').textContent = String(a.fontSize || 12);
  $('#ig-letter-spacing').value = a.letterSpacing ?? 0;
  $('#ig-letter-spacing-val').textContent = String(a.letterSpacing ?? 0);
  $('#ig-line-height').value = a.lineHeight || 1.45;
  $('#ig-line-height-val').textContent = String(a.lineHeight || 1.45);
  $('#ig-global-bold').classList.toggle('is-active', Boolean(a.globalBold));
  $('#ig-global-italic').classList.toggle('is-active', Boolean(a.globalItalic));
  $('#ig-global-underline').classList.toggle('is-active', Boolean(a.globalUnderline));
  $('#ig-accent-color').value = a.accentColor || '#1f3763';
  $('#ig-text-color').value = a.baseTextColor || '#111827';
  $('#ig-page-bg').value = a.pageBgColor || '#ffffff';
  $('#ig-page-border-style').value = a.pageBorderStyle || 'none';
  $('#ig-page-border-color').value = a.pageBorderColor || '#1f3763';
  $('#ig-page-border-w').value = a.pageBorderWidth || 2;
  $('#ig-page-border-w-val').textContent = String(a.pageBorderWidth || 2);
  $('#ig-page-border-r').value = a.pageBorderRadius || 0;
  $('#ig-page-border-r-val').textContent = String(a.pageBorderRadius || 0);
  $('#ig-page-padding').value = a.pagePaddingMm || 14;
  $('#ig-page-padding-val').textContent = String(a.pagePaddingMm || 14);
  $('#ig-watermark').value = a.watermarkText || '';
  $('#ig-watermark-op').value = a.watermarkOpacity ?? 8;
  $('#ig-watermark-op-val').textContent = String(a.watermarkOpacity ?? 8);
}

function syncAllControlsFromState() {
  syncSimpleInputsFromState();
  syncDynamicListsFromState();
}

// === Apply Uploaded PDF / DOCX / DOC Patch ===
function applyImportPatch(patch) {
  if (patch.fullState) {
    state = patch.fullState;
    saveStateToStorage();
    syncAllControlsFromState();
    renderPreview();
    return;
  }

  const autoSwitch = $('#ig-import-autoswitch').checked;
  const targetTpl = autoSwitch ? (patch.detectedType || state.template) : state.template;
  const base = buildTemplateState(targetTpl);

  if (patch.docTitle) base.docTitle = patch.docTitle;
  if (patch.header?.orgName) base.header.orgName = patch.header.orgName;
  if (patch.header?.orgSubtitle) base.header.orgSubtitle = patch.header.orgSubtitle;
  if (patch.header?.orgAddress) base.header.orgAddress = patch.header.orgAddress;
  if (patch.header?.logoDataUrl) {
    base.header.logoDataUrl = patch.header.logoDataUrl;
    base.header.showLogo = true;
  }

  if (patch.recipient?.name) {
    base.recipient.heading = patch.recipient.heading || base.recipient.heading;
    base.recipient.name = patch.recipient.name;
    base.recipient.address = patch.recipient.address || '';
  }

  if (patch.metaFields?.length) base.metaFields = patch.metaFields;
  if (patch.context?.subject) base.context.subject = patch.context.subject;
  if (patch.context?.salutation) base.context.salutation = patch.context.salutation;
  if (patch.context?.introHtml) base.context.introHtml = sanitizeRichHtml(patch.context.introHtml);
  if (patch.context?.termsTitle) base.context.termsTitle = patch.context.termsTitle;
  if (patch.context?.termsHtml) base.context.termsHtml = sanitizeRichHtml(patch.context.termsHtml);
  if (patch.context?.closingHtml) base.context.closingHtml = sanitizeRichHtml(patch.context.closingHtml);
  if (patch.context?.footerText) base.context.footerText = patch.context.footerText;

  if (patch.signature?.forLabel) base.signature.forLabel = patch.signature.forLabel;
  if (patch.signature?.signatoryTitle) base.signature.signatoryTitle = patch.signature.signatoryTitle;
  if (patch.signature?.imageDataUrl) {
    base.signature.imageDataUrl = patch.signature.imageDataUrl;
    base.signature.show = true;
  }

  if (patch.table && patch.table.columns?.length && patch.table.rows?.length) {
    base.table.columns = patch.table.columns;
    base.table.rows = patch.table.rows;
    if (patch.table.summaryRows?.length) {
      base.table.summaryRows = patch.table.summaryRows;
    }
  }

  state = base;
  saveStateToStorage();
  syncAllControlsFromState();
  renderPreview();
}

async function handleDocumentUpload(file) {
  if (!file) return;
  showError('');
  try {
    const parsed = await parseUploadedDocumentFile(file);
    const patch = mapParsedDocToPatch(parsed);
    lastImportedRaw = { fileName: file.name, parsed, patch };

    pushUndoSnapshot();
    applyImportPatch(patch);

    // Update import summary card
    $('#ig-import-summary').hidden = false;
    $('#ig-import-format').textContent = (parsed.format || 'doc').toUpperCase();
    $('#ig-import-filename').textContent = file.name;
    const rowCount = patch.table?.rows?.length || 0;
    const imgCount = parsed.images?.length || 0;
    $('#ig-import-stats').textContent = `${parsed.lines.length} lines · ${rowCount} table rows · ${imgCount} image(s) · Template: ${patch.detectedType.toUpperCase()}`;
    $('#ig-raw-text').value = parsed.rawText || JSON.stringify(parsed.json || {}, null, 2);

    const imgWrap = $('#ig-extracted-images');
    if (parsed.images?.length) {
      imgWrap.hidden = false;
      imgWrap.replaceChildren(...parsed.images.map((img, i) =>
        el('div', { class: 'ig-extracted-img-card' }, [
          el('img', { src: img.dataUrl, alt: img.name }),
          el('div', { class: 'row gap-2' }, [
            el('button', {
              class: 'btn btn--xs',
              type: 'button',
              text: 'Use as Logo',
              onclick: () => {
                pushUndoSnapshot();
                state.header.logoDataUrl = img.dataUrl;
                state.header.showLogo = true;
                saveStateToStorage();
                syncSimpleInputsFromState();
                renderPreview();
                toast('Applied extracted image as Logo');
              },
            }),
            el('button', {
              class: 'btn btn--xs',
              type: 'button',
              text: 'Use as Sig',
              onclick: () => {
                pushUndoSnapshot();
                state.signature.imageDataUrl = img.dataUrl;
                state.signature.show = true;
                saveStateToStorage();
                syncSimpleInputsFromState();
                renderPreview();
                toast('Applied extracted image as Signature');
              },
            }),
          ]),
        ])
      ));
    } else {
      imgWrap.hidden = true;
      imgWrap.replaceChildren();
    }

    toast(`Imported "${file.name}" into ${state.template.toUpperCase()} template`);
  } catch (err) {
    showError(err?.message || 'Failed to parse the uploaded document.');
  }
}

// === Image File Reader Helper ===
function readImageAsDataUrl(file, callback) {
  if (!file) return;
  const fr = new FileReader();
  fr.onload = () => {
    if (typeof fr.result === 'string') callback(fr.result);
  };
  fr.readAsDataURL(file);
}

// === Signature Pad Drawing ===
function initSignaturePad() {
  const canvas = $('#ig-sig-canvas');
  const ctx = canvas.getContext('2d');
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  let drawing = false;
  let hasInk = false;

  const getPos = (e) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (canvas.width / r.width),
      y: (e.clientY - r.top) * (canvas.height / r.height),
    };
  };

  canvas.addEventListener('pointerdown', (e) => {
    drawing = true;
    hasInk = true;
    canvas.setPointerCapture(e.pointerId);
    const p = getPos(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drawing) return;
    const p = getPos(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  });
  const end = () => { drawing = false; };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  $('#ig-sig-pad-clear').addEventListener('click', () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    hasInk = false;
  });

  $('#ig-sig-pad-apply').addEventListener('click', () => {
    if (!hasInk) {
      toast('Draw your signature in the box first');
      return;
    }
    pushUndoSnapshot();
    state.signature.imageDataUrl = canvas.toDataURL('image/png');
    state.signature.show = true;
    saveStateToStorage();
    syncSimpleInputsFromState();
    renderPreview();
    toast('Signature applied to document');
  });
}

// === Bind All Studio Controls ===
function bindStudioControls() {
  // Editor Tabs
  for (const tabBtn of document.querySelectorAll('.ig-tab')) {
    tabBtn.addEventListener('click', () => {
      const target = tabBtn.dataset.tab;
      for (const b of document.querySelectorAll('.ig-tab')) {
        const active = b.dataset.tab === target;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      }
      for (const p of document.querySelectorAll('.ig-tab-panel')) {
        const active = p.dataset.panel === target;
        p.hidden = !active;
        p.classList.toggle('is-active', active);
      }
    });
  }

  // Template Switching (Header pills + Import tab cards)
  const switchTemplate = (tplKey) => {
    pushUndoSnapshot();
    state = buildTemplateState(tplKey);
    saveStateToStorage();
    syncAllControlsFromState();
    renderPreview();
    toast(`Switched to ${tplKey.toUpperCase()} template`);
  };
  for (const b of document.querySelectorAll('[data-tpl]')) {
    b.addEventListener('click', () => switchTemplate(b.dataset.tpl));
  }
  for (const b of document.querySelectorAll('[data-select-tpl]')) {
    b.addEventListener('click', () => switchTemplate(b.dataset.selectTpl));
  }

  $('#ig-sample-po-btn').addEventListener('click', () => {
    switchTemplate('po');
    toast('Loaded Kamtron Office 365 A3 Purchase Order');
  });

  // Upload PDF / DOCX / DOC
  const fileInput = $('#ig-file-input');
  $('#ig-quick-upload-btn').addEventListener('click', () => fileInput.click());
  $('#ig-dropzone-btn').addEventListener('click', (e) => { e.stopPropagation(); fileInput.click(); });
  const dz = $('#ig-dropzone');
  dz.addEventListener('click', () => fileInput.click());
  dz.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
  dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('is-dragover'); });
  dz.addEventListener('dragleave', () => dz.classList.remove('is-dragover'));
  dz.addEventListener('drop', (e) => {
    e.preventDefault();
    dz.classList.remove('is-dragover');
    if (e.dataTransfer?.files?.[0]) handleDocumentUpload(e.dataTransfer.files[0]);
  });
  fileInput.addEventListener('change', (e) => {
    if (e.target.files?.[0]) handleDocumentUpload(e.target.files[0]);
    e.target.value = '';
  });

  $('#ig-reapply-import-btn').addEventListener('click', () => {
    if (!lastImportedRaw) return;
    pushUndoSnapshot();
    applyImportPatch(lastImportedRaw.patch);
    toast('Re-applied extracted document data');
  });
  $('#ig-toggle-raw-btn').addEventListener('click', () => {
    const ta = $('#ig-raw-text');
    ta.hidden = !ta.hidden;
    $('#ig-toggle-raw-btn').textContent = ta.hidden ? 'Show Extracted Text' : 'Hide Extracted Text';
  });

  // Undo / Redo / JSON / Reset / PDF
  $('#ig-undo-btn').addEventListener('click', undo);
  $('#ig-redo-btn').addEventListener('click', redo);
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.target.closest('[contenteditable="true"], input, textarea')) {
      if (e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
      else if (e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
    }
  });

  $('#ig-export-json-btn').addEventListener('click', () => {
    download(`${state.template}-template.json`, JSON.stringify(state, null, 2), 'application/json');
    toast('Saved template JSON');
  });
  $('#ig-reset-btn').addEventListener('click', () => {
    pushUndoSnapshot();
    state = buildTemplateState(state.template);
    saveStateToStorage();
    syncAllControlsFromState();
    renderPreview();
    toast('Template reset to defaults');
  });

  $('#ig-print-pdf-btn').addEventListener('click', () => {
    printA4Pages();
  });

  $('#ig-download-pdf-btn').addEventListener('click', async () => {
    const btn = $('#ig-download-pdf-btn');
    const prevText = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Generating PDF...';
    showError('');
    try {
      const pageNodes = Array.from(document.querySelectorAll('#ig-pages-container .a4-page'));
      const slug = (state.docTitle || state.template).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const pagesCount = await downloadMultiPageA4Pdf(pageNodes, `${slug || 'document'}.pdf`);
      toast(`Downloaded ${pagesCount}-page A4 PDF`);
    } catch (err) {
      showError(`Direct PDF rasterization failed (${err?.message || 'error'}). Opening native Vector Print/PDF dialog instead.`);
      printA4Pages();
    } finally {
      btn.disabled = false;
      btn.textContent = prevText;
    }
  });

  // Header & Logo controls
  const bindVal = (sel, event, setter) => {
    $(sel).addEventListener(event, (e) => {
      setter(e.target);
      saveStateToStorage();
      renderPreview();
    });
  };

  bindVal('#ig-header-layout', 'change', (el) => { state.header.layout = el.value; });
  bindVal('#ig-logo-align', 'change', (el) => { state.header.logoAlign = el.value; });
  bindVal('#ig-show-logo', 'change', (el) => { state.header.showLogo = el.checked; });
  bindVal('#ig-logo-width', 'input', (el) => {
    state.header.logoWidth = Number(el.value);
    $('#ig-logo-width-val').textContent = el.value;
  });
  bindVal('#ig-logo-radius', 'input', (el) => {
    state.header.logoRadius = Number(el.value);
    $('#ig-logo-radius-val').textContent = el.value;
  });

  $('#ig-upload-logo-btn').addEventListener('click', () => $('#ig-logo-input').click());
  $('#ig-logo-input').addEventListener('change', (e) => {
    readImageAsDataUrl(e.target.files?.[0], (url) => {
      pushUndoSnapshot();
      state.header.logoDataUrl = url;
      state.header.showLogo = true;
      saveStateToStorage();
      syncSimpleInputsFromState();
      renderPreview();
      toast('Logo added');
    });
    e.target.value = '';
  });
  $('#ig-remove-logo-btn').addEventListener('click', () => {
    pushUndoSnapshot();
    state.header.logoDataUrl = '';
    state.header.showLogo = false;
    saveStateToStorage();
    syncSimpleInputsFromState();
    renderPreview();
  });

  bindVal('#ig-org-name', 'input', (el) => { state.header.orgName = el.value; });
  bindVal('#ig-org-sub', 'input', (el) => { state.header.orgSubtitle = el.value; });
  bindVal('#ig-org-addr', 'input', (el) => { state.header.orgAddress = el.value; });
  bindVal('#ig-org-meta', 'input', (el) => { state.header.orgMeta = el.value; });
  bindVal('#ig-header-bg', 'input', (el) => { state.header.bgColor = el.value; });
  $('#ig-header-bg-clear').addEventListener('click', () => {
    state.header.bgColor = 'transparent';
    $('#ig-header-bg').value = '#ffffff';
    saveStateToStorage();
    renderPreview();
  });
  bindVal('#ig-header-text', 'input', (el) => { state.header.textColor = el.value; });
  bindVal('#ig-header-border-color', 'input', (el) => { state.header.borderColor = el.value; });
  bindVal('#ig-header-border', 'change', (el) => { state.header.borderBottom = el.checked; });

  $('#ig-add-meta-btn').addEventListener('click', () => {
    pushUndoSnapshot();
    state.metaFields.push({ id: uid('m'), label: 'Field', value: 'Value' });
    saveStateToStorage();
    renderMetaList();
    renderPreview();
  });

  // Content & Pages controls
  bindVal('#ig-doc-title', 'input', (el) => { state.docTitle = el.value; });
  bindVal('#ig-rec-heading', 'input', (el) => { state.recipient.heading = el.value; });
  bindVal('#ig-rec-name', 'input', (el) => { state.recipient.name = el.value; });
  bindVal('#ig-rec-addr', 'input', (el) => { state.recipient.address = el.value; });
  bindVal('#ig-rec-extra', 'input', (el) => { state.recipient.extra = el.value; });
  bindVal('#ig-subject', 'input', (el) => { state.context.subject = el.value; });
  bindVal('#ig-salutation', 'input', (el) => { state.context.salutation = el.value; });
  bindVal('#ig-intro', 'input', (el) => { state.context.introHtml = plainToHtml(el.value); });
  bindVal('#ig-terms-title', 'input', (el) => { state.context.termsTitle = el.value; });
  bindVal('#ig-terms', 'input', (el) => { state.context.termsHtml = plainToHtml(el.value); });
  bindVal('#ig-closing', 'input', (el) => { state.context.closingHtml = plainToHtml(el.value); });
  bindVal('#ig-footer-text', 'input', (el) => { state.context.footerText = el.value; });
  bindVal('#ig-show-footer', 'change', (el) => { state.context.showFooter = el.checked; });
  bindVal('#ig-show-pagenum', 'change', (el) => { state.context.showPageNumbers = el.checked; });
  bindVal('#ig-break-terms', 'change', (el) => { state.context.breakBeforeTerms = el.checked; });
  bindVal('#ig-break-sig', 'change', (el) => { state.context.breakBeforeSig = el.checked; });

  $('#ig-add-extra-page-btn').addEventListener('click', () => {
    pushUndoSnapshot();
    state.extraPages = state.extraPages || [];
    state.extraPages.push({
      id: uid('ep'),
      title: `Annexure ${state.extraPages.length + 1} — Additional Terms & Schedule`,
      bodyHtml: 'Enter additional terms, delivery schedule, or item breakdown here. You can also click directly on the A4 preview to edit inline with Bold, Italic, and Underline.',
    });
    saveStateToStorage();
    renderExtraPagesList();
    renderPreview();
    toast('Added new A4 page');
  });

  // Table controls
  $('#ig-add-col-btn').addEventListener('click', () => {
    pushUndoSnapshot();
    const newCol = { id: uid('col'), label: 'New Column', align: 'left', type: 'text', widthPct: 16 };
    state.table.columns.push(newCol);
    for (const r of state.table.rows) r.cells[newCol.id] = '';
    saveStateToStorage();
    renderColumnsList();
    renderRowsList();
    renderPreview();
  });

  $('#ig-add-row-btn').addEventListener('click', () => {
    pushUndoSnapshot();
    const cells = {};
    state.table.columns.forEach((c, idx) => {
      if (idx === 0 && /^(sl|sr|#)/i.test(c.label)) cells[c.id] = String(state.table.rows.length + 1);
      else if (/qty/i.test(c.label)) cells[c.id] = '1';
      else if (/price|rate|total|amount/i.test(c.label)) cells[c.id] = '0.00';
      else cells[c.id] = '';
    });
    state.table.rows.push({ id: uid('row'), cells });
    saveStateToStorage();
    renderRowsList();
    renderPreview();
  });

  $('#ig-add-summary-btn').addEventListener('click', () => {
    pushUndoSnapshot();
    state.table.summaryRows.push({
      id: uid('sum'),
      label: 'Additional Fee',
      value: '0.00',
      mode: 'custom',
      rate: 0,
      manualValue: true,
      bold: false,
      highlight: false,
    });
    saveStateToStorage();
    renderSummaryList();
    renderPreview();
  });

  bindVal('#ig-auto-calc', 'change', (el) => { state.table.autoCalc = el.checked; });
  bindVal('#ig-tbl-hdr-bg', 'input', (el) => { state.table.style.headerBg = el.value; });
  bindVal('#ig-tbl-hdr-txt', 'input', (el) => { state.table.style.headerText = el.value; });
  bindVal('#ig-tbl-border-color', 'input', (el) => { state.table.style.borderColor = el.value; });
  bindVal('#ig-tbl-border-style', 'change', (el) => { state.table.style.borderStyle = el.value; });
  bindVal('#ig-tbl-border-w', 'input', (el) => {
    state.table.style.borderWidth = Number(el.value);
    $('#ig-tbl-border-w-val').textContent = el.value;
  });
  bindVal('#ig-tbl-pad', 'input', (el) => {
    state.table.style.cellPadding = Number(el.value);
    $('#ig-tbl-pad-val').textContent = el.value;
  });
  bindVal('#ig-tbl-striped', 'change', (el) => { state.table.style.striped = el.checked; });
  bindVal('#ig-currency-symbol', 'input', (el) => { state.table.currencySymbol = el.value; });

  // Signature controls
  bindVal('#ig-sig-show', 'change', (el) => { state.signature.show = el.checked; });
  bindVal('#ig-sig-for', 'input', (el) => { state.signature.forLabel = el.value; });
  bindVal('#ig-sig-title', 'input', (el) => { state.signature.signatoryTitle = el.value; });
  bindVal('#ig-sig-align', 'change', (el) => { state.signature.align = el.value; });
  bindVal('#ig-sig-date', 'input', (el) => { state.signature.dateText = el.value; });
  bindVal('#ig-sig-height', 'input', (el) => {
    state.signature.imageHeight = Number(el.value);
    $('#ig-sig-height-val').textContent = el.value;
  });
  bindVal('#ig-sig-typed', 'input', (el) => { state.signature.typedSignature = el.value; });
  bindVal('#ig-sig2-show', 'change', (el) => {
    state.signature.secondSignatory = state.signature.secondSignatory || { show: false, label: '', title: '' };
    state.signature.secondSignatory.show = el.checked;
  });
  bindVal('#ig-sig2-label', 'input', (el) => { state.signature.secondSignatory.label = el.value; });
  bindVal('#ig-sig2-title', 'input', (el) => { state.signature.secondSignatory.title = el.value; });

  $('#ig-upload-sig-btn').addEventListener('click', () => $('#ig-sig-input').click());
  $('#ig-sig-input').addEventListener('change', (e) => {
    readImageAsDataUrl(e.target.files?.[0], (url) => {
      pushUndoSnapshot();
      state.signature.imageDataUrl = url;
      state.signature.show = true;
      saveStateToStorage();
      syncSimpleInputsFromState();
      renderPreview();
      toast('Signature image updated');
    });
    e.target.value = '';
  });
  $('#ig-remove-sig-btn').addEventListener('click', () => {
    pushUndoSnapshot();
    state.signature.imageDataUrl = '';
    saveStateToStorage();
    renderPreview();
  });

  // Design & Typography controls
  bindVal('#ig-font-family', 'change', (el) => { state.appearance.fontFamily = el.value; });
  bindVal('#ig-font-size', 'input', (el) => {
    state.appearance.fontSize = Number(el.value);
    $('#ig-font-size-val').textContent = el.value;
  });
  bindVal('#ig-letter-spacing', 'input', (el) => {
    state.appearance.letterSpacing = Number(el.value);
    $('#ig-letter-spacing-val').textContent = el.value;
  });
  bindVal('#ig-line-height', 'input', (el) => {
    state.appearance.lineHeight = Number(el.value);
    $('#ig-line-height-val').textContent = el.value;
  });

  $('#ig-global-bold').addEventListener('click', () => {
    state.appearance.globalBold = !state.appearance.globalBold;
    $('#ig-global-bold').classList.toggle('is-active', state.appearance.globalBold);
    saveStateToStorage();
    renderPreview();
  });
  $('#ig-global-italic').addEventListener('click', () => {
    state.appearance.globalItalic = !state.appearance.globalItalic;
    $('#ig-global-italic').classList.toggle('is-active', state.appearance.globalItalic);
    saveStateToStorage();
    renderPreview();
  });
  $('#ig-global-underline').addEventListener('click', () => {
    state.appearance.globalUnderline = !state.appearance.globalUnderline;
    $('#ig-global-underline').classList.toggle('is-active', state.appearance.globalUnderline);
    saveStateToStorage();
    renderPreview();
  });

  bindVal('#ig-accent-color', 'input', (el) => { state.appearance.accentColor = el.value; });
  bindVal('#ig-text-color', 'input', (el) => { state.appearance.baseTextColor = el.value; });
  bindVal('#ig-page-bg', 'input', (el) => { state.appearance.pageBgColor = el.value; });

  for (const sw of document.querySelectorAll('#ig-bg-swatches .ig-swatch')) {
    sw.addEventListener('click', () => {
      state.appearance.pageBgColor = sw.dataset.bg;
      $('#ig-page-bg').value = sw.dataset.bg;
      saveStateToStorage();
      renderPreview();
    });
  }

  bindVal('#ig-page-border-style', 'change', (el) => { state.appearance.pageBorderStyle = el.value; });
  bindVal('#ig-page-border-color', 'input', (el) => { state.appearance.pageBorderColor = el.value; });
  bindVal('#ig-page-border-w', 'input', (el) => {
    state.appearance.pageBorderWidth = Number(el.value);
    $('#ig-page-border-w-val').textContent = el.value;
  });
  bindVal('#ig-page-border-r', 'input', (el) => {
    state.appearance.pageBorderRadius = Number(el.value);
    $('#ig-page-border-r-val').textContent = el.value;
  });
  bindVal('#ig-page-padding', 'input', (el) => {
    state.appearance.pagePaddingMm = Number(el.value);
    $('#ig-page-padding-val').textContent = el.value;
  });
  bindVal('#ig-watermark', 'input', (el) => { state.appearance.watermarkText = el.value; });
  bindVal('#ig-watermark-op', 'input', (el) => {
    state.appearance.watermarkOpacity = Number(el.value);
    $('#ig-watermark-op-val').textContent = el.value;
  });

  // Preview View Mode & Zoom controls
  const setViewMode = (nextMode) => {
    viewMode = nextMode;
    $('#ig-stage').dataset.view = viewMode;
    for (const b of document.querySelectorAll('.ig-view-btn')) {
      b.classList.toggle('is-active', b.dataset.view === viewMode);
    }
  };

  for (const btn of document.querySelectorAll('.ig-view-btn')) {
    btn.addEventListener('click', () => {
      mobileAutoFit = true;
      setViewMode(btn.dataset.view);
      renderPreview();
    });
  }

  const stepZoom = (delta) => {
    const current = computeEffectiveScale();
    mobileAutoFit = false;
    if (viewMode === 'fit') setViewMode('single');
    zoomScale = Math.min(1.4, Math.max(0.25, Math.round((current + delta) * 100) / 100));
    renderPreview();
  };

  $('#ig-zoom-in').addEventListener('click', () => stepZoom(0.1));
  $('#ig-zoom-out').addEventListener('click', () => stepZoom(-0.1));

  window.addEventListener('resize', () => {
    if (viewMode === 'fit' || window.innerWidth <= 768) renderPreview();
  }, { passive: true });

  const invoicePageEl = $('.page--invoice');
  const previewPaneEl = $('.ig-preview-pane');
  const toolbar = $('.ig-preview-toolbar');
  const fmtToggleBtn = $('#ig-toggle-inline-bar');
  const tbCollapseBtn = $('#ig-toggle-preview-bar');
  const tbRestoreBar = $('#ig-toolbar-restore');
  const tbRestoreBtn = $('#ig-restore-preview-bar');

  const setFmtBarOpen = (open) => {
    toolbar?.classList.toggle('is-fmt-open', open);
    fmtToggleBtn?.classList.toggle('is-active', open);
    fmtToggleBtn?.setAttribute('aria-pressed', String(open));
    invoicePageEl?.classList.toggle('is-fmt-active', open);
  };

  const setPreviewToolbarVisible = (visible) => {
    previewPaneEl?.classList.toggle('is-tb-hidden', !visible);
    if (tbRestoreBar) tbRestoreBar.hidden = visible;
    tbCollapseBtn?.setAttribute('aria-pressed', String(visible));
    if (!visible) setFmtBarOpen(false);
    requestAnimationFrame(() => renderPreview());
  };

  fmtToggleBtn?.addEventListener('click', () => {
    const next = !toolbar?.classList.contains('is-fmt-open');
    setFmtBarOpen(next);
  });
  $('#ig-inline-done')?.addEventListener('click', () => setFmtBarOpen(false));
  tbCollapseBtn?.addEventListener('click', () => setPreviewToolbarVisible(false));
  tbRestoreBtn?.addEventListener('click', () => setPreviewToolbarVisible(true));

  // Auto-open inline formatting toolbar (and hide template header on mobile) when tapping A4 text
  $('#ig-pages-container')?.addEventListener('focusin', (e) => {
    if (window.innerWidth <= 768 && e.target.closest('[contenteditable="true"]')) {
      setPreviewToolbarVisible(true);
      setFmtBarOpen(true);
    }
  });

  // Mobile App Edit / Preview Mode Switcher & Bottom Dock
  const setMobilePane = (pane) => {
    if (!invoicePageEl) return;
    invoicePageEl.dataset.mobilePane = pane;
    if (pane === 'edit') setFmtBarOpen(false);
    for (const btn of document.querySelectorAll('[data-ig-pane]')) {
      btn.classList.toggle('is-active', btn.dataset.igPane === pane);
    }
    if (pane === 'preview') {
      requestAnimationFrame(() => renderPreview());
    }
  };
  if (invoicePageEl) invoicePageEl.dataset.mobilePane = 'preview';
  setMobilePane('preview');

  for (const btn of document.querySelectorAll('[data-ig-pane]')) {
    btn.addEventListener('click', () => setMobilePane(btn.dataset.igPane));
  }
  $('#ig-dock-upload-btn')?.addEventListener('click', () => $('#ig-file-input')?.click());
  $('#ig-dock-pdf-btn')?.addEventListener('click', () => $('#ig-download-pdf-btn')?.click());
}

// === Boot ===
syncAllControlsFromState();
bindStudioControls();
bindPreviewInlineEvents();
bindInlineFormattingToolbar();
initSignaturePad();
updateUndoRedoButtons();
renderPreview();
