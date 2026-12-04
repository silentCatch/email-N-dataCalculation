import { $, el, initPage, copyText, download, downloadBlob, toast, enhanceSelect } from './core.js?v=7';
import { MultiSelect } from './multiselect.js?v=4';
import { buildWorkbook, S } from './xlsx.js?v=3';
import { extractEmailLinks, extractEmailEntities } from './email-extract.js?v=3';
import {
  renderDonutCharts,
  renderTimelineChart,
  renderIntelligenceChart,
  renderOrgStackedChart,
  buildTimeBuckets,
} from './email-charts.js?v=3';
import {
  GMAIL_SESSION_KEY,
  getGmailAuthState,
  reloadGmailSessionFromStorage,
  connectGmail,
  disconnectGmail,
  fetchGmailInboxSnapshot,
  syncGmailHistory,
  downloadGmailAttachment,
  resolveGmailInlineImages,
  saveGmailInboxCache,
  loadGmailInboxCache,
  deriveOrganisation,
} from './gmail.js?v=3';

const pageBase = document.body?.dataset.base ?? (location.pathname.includes('/tools/') ? '../' : '');
initPage({ active: 'email-dashboard', base: pageBase });

const ORG_COLORS = [
  '#0284c7', '#059669', '#0ea5e9', '#d97706',
  '#e11d48', '#06b6d4', '#0d9488', '#ea580c',
];

const ui = {
  livePill: $('#ed-live-pill'),
  modeLabel: $('#ed-mode-label'),
  syncStatus: $('#ed-sync-status'),
  gmailAuthBtn: $('#ed-gmail-auth-btn'),
  demoBtn: $('#ed-demo-btn'),
  simulateBtn: $('#ed-simulate-btn'),
  autoSyncCheck: $('#ed-auto-sync'),
  syncIntervalSelect: $('#ed-sync-interval'),
  syncNowBtn: $('#ed-sync-now-btn'),
  exportCsvBtn: $('#ed-export-csv-btn'),
  exportXlsxBtn: $('#ed-export-xlsx-btn'),
  errorBanner: $('#ed-error-banner'),

  kpiTotal: $('#ed-kpi-total'),
  kpiTotalMeta: $('#ed-kpi-total-meta'),
  kpiUnread: $('#ed-kpi-unread'),
  kpiUnreadMeta: $('#ed-kpi-unread-meta'),
  kpiUnreadBar: $('#ed-kpi-unread-bar'),
  kpiRead: $('#ed-kpi-read'),
  kpiReadMeta: $('#ed-kpi-read-meta'),
  kpiReadBar: $('#ed-kpi-read-bar'),
  kpiReplies: $('#ed-kpi-replies'),
  kpiRepliesMeta: $('#ed-kpi-replies-meta'),
  kpiRepliesBar: $('#ed-kpi-replies-bar'),
  kpiOrgs: $('#ed-kpi-orgs'),
  kpiOrgsMeta: $('#ed-kpi-orgs-meta'),
  kpiOrgsBar: $('#ed-kpi-orgs-bar'),
  kpiAttach: $('#ed-kpi-attach'),
  kpiAttachMeta: $('#ed-kpi-attach-meta'),
  kpiAttachBar: $('#ed-kpi-attach-bar'),
  kpiCards: Array.from(document.querySelectorAll('.ed-kpi-card[data-kpi-filter]')),

  biFiltersBar: $('#ed-bi-filters-bar'),
  biFilterChips: $('#ed-bi-filter-chips'),
  clearAllFiltersBtn: $('#ed-clear-all-filters-btn'),
  chartDonuts: $('#ed-chart-donuts'),
  chartTimeline: $('#ed-chart-timeline'),
  chartIntel: $('#ed-chart-intel'),
  timeModeBtns: Array.from(document.querySelectorAll('[data-time-mode]')),

  orgSearch: $('#ed-org-search'),
  clearOrgBtn: $('#ed-clear-org-btn'),
  orgModeChartBtn: $('#ed-org-mode-chart'),
  orgModeListBtn: $('#ed-org-mode-list'),
  orgChart: $('#ed-org-chart'),
  orgList: $('#ed-org-list'),
  feedCount: $('#ed-feed-count'),
  liveFeed: $('#ed-live-feed'),

  tableCount: $('#ed-table-count'),
  activeOrgPill: $('#ed-active-org-pill'),
  showColsMount: $('#ed-show-cols-mount'),
  searchInput: $('#ed-search-input'),
  readFilter: $('#ed-read-filter'),
  replyFilter: $('#ed-reply-filter'),
  attachFilter: $('#ed-attach-filter'),
  limitSelect: $('#ed-limit-select'),
  tableExportCsvBtn: $('#ed-table-export-csv-btn'),
  tableExportXlsxBtn: $('#ed-table-export-xlsx-btn'),
  actionsWrap: $('#ed-actions-wrap'),
  actionsBtn: $('#ed-actions-btn'),
  actionsMenu: $('#ed-actions-menu'),
  emptyState: $('#ed-empty-state'),
  mobileInbox: $('#ed-mobile-inbox'),
  mobileViewSwitch: $('#ed-mobile-view-switch'),
  dockUnread: $('#ed-dock-unread'),
  tableWrap: $('#ed-table-wrap'),
  thead: $('#ed-thead'),
  tbody: $('#ed-tbody'),

  drawerBackdrop: $('#ed-drawer-backdrop'),
  drawer: $('#ed-drawer'),
  drawerActionsWrap: $('#ed-drawer-actions-wrap'),
  drawerActionsBtn: $('#ed-drawer-actions-btn'),
  drawerDownloadHtml: $('#ed-drawer-download-html'),
  drawerExportXlsx: $('#ed-drawer-export-xlsx'),
  drawerExpand: $('#ed-drawer-expand'),
  drawerClose: $('#ed-drawer-close'),
  drawerOrg: $('#ed-drawer-org'),
  drawerStatus: $('#ed-drawer-status'),
  drawerRepliesBadge: $('#ed-drawer-replies-badge'),
  drawerAvatar: $('#ed-drawer-avatar'),
  drawerSubject: $('#ed-drawer-subject'),
  drawerSenderSub: $('#ed-drawer-sender-sub'),
  drawerMeta: $('#ed-drawer-meta'),
  drawerAttachSec: $('#ed-drawer-attachments-sec'),
  drawerAttachList: $('#ed-drawer-attachments'),
  drawerEntitiesSec: $('#ed-drawer-entities-sec'),
  drawerLinksWrap: $('#ed-drawer-links-wrap'),
  drawerLinksList: $('#ed-drawer-links-list'),
  drawerEntsWrap: $('#ed-drawer-ents-wrap'),
  drawerEntitiesList: $('#ed-drawer-entities-list'),
  viewRichBtn: $('#ed-view-rich-btn'),
  viewPlainBtn: $('#ed-view-plain-btn'),
  heightToggleBtn: $('#ed-height-toggle-btn'),
  mailCanvas: $('#ed-mail-canvas'),
  drawerMailFrame: $('#ed-drawer-mail-frame'),
  drawerMailBody: $('#ed-drawer-mail-body'),
  drawerReplies: $('#ed-drawer-replies'),

  modalBackdrop: $('#ed-modal-backdrop'),
  modal: $('#ed-modal'),
  modalEyebrow: $('#ed-modal-eyebrow'),
  modalTitle: $('#ed-modal-title'),
  modalSub: $('#ed-modal-sub'),
  modalCopyAll: $('#ed-modal-copy-all'),
  modalClose: $('#ed-modal-close'),
  modalBody: $('#ed-modal-body'),
};

const state = {
  mode: 'demo', // 'demo' | 'gmail'
  items: [],
  historyId: '',
  mailboxTotals: null,
  lastSyncedAt: 0,
  syncing: false,
  selectedOrg: '',
  orgSearchQuery: '',
  orgViewMode: 'chart',
  timeMode: 'auto',
  selectedTimeBucketKey: '',
  selectedTimeBucketLabel: '',
  selectedIntelKey: '',
  searchQuery: '',
  readFilter: 'all',
  replyFilter: 'all',
  attachFilter: 'all',
  feedEvents: [],
  flashThreadIds: new Set(),
  openThreadId: null,
  drawerViewMode: 'rich',
  fullHeightPreview: true,
  drawerExpanded: false,
  frameCleanups: [],
  timerId: null,
  countdownId: null,
  nextTickAt: 0,
  demoSimCursor: 0,
  visibleColumnIds: [],
};

const TABLE_COLUMNS = [
  { id: 'status', label: 'Status', meta: 'Read' },
  { id: 'sender', label: 'Sender & Organisation', meta: 'From' },
  { id: 'to', label: 'To', meta: 'Header' },
  { id: 'cc', label: 'CC', meta: 'Header' },
  { id: 'subject', label: 'Subject', meta: 'Mail' },
  { id: 'time', label: 'Received Time', meta: 'Date' },
  { id: 'body', label: 'Inside Mail', meta: 'Preview' },
  { id: 'links', label: 'Links Inside Mail', meta: 'URLs' },
  { id: 'entities', label: 'IDs / Docs / Bank / Auth', meta: 'Extracted' },
  { id: 'attachments', label: 'Attachment', meta: 'Files' },
  { id: 'replies', label: 'Replies', meta: 'Count' },
  { id: 'replyContext', label: 'Reply Context', meta: 'Sent' },
  { id: 'action', label: 'Action', meta: 'Tools' },
];
state.visibleColumnIds = TABLE_COLUMNS.map((c) => c.id);

const showColsSelect = ui.showColsMount
  ? new MultiSelect(ui.showColsMount, {
      placeholder: 'Columns…',
      noun: 'columns',
      onChange: (selected) => {
        state.visibleColumnIds = selected;
        renderTable();
      },
    })
  : null;

if (showColsSelect) {
  showColsSelect.setOptions(
    TABLE_COLUMNS.map((c) => ({ value: c.id, label: c.label, meta: c.meta })),
    { keepSelection: false, selectAll: true },
  );
}

function getEmailInsights(item) {
  const sig = `${item.threadId}:${item.historyId || ''}:${(item.bodyText || '').length}:${(item.bodyHtml || '').length}`;
  if (item._insightSig !== sig) {
    item._links = extractEmailLinks(item);
    item._entities = extractEmailEntities(item);
    item._insightSig = sig;
  }
  return { links: item._links || [], entities: item._entities || [] };
}

function formatBytes(bytes) {
  const n = Number(bytes || 0);
  if (!n) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDateTime(ts) {
  if (!ts) return '—';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

function formatRelative(ts) {
  if (!ts) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  return `${Math.floor(hr / 24)}d ago`;
}

function orgColor(orgName) {
  let hash = 0;
  for (let i = 0; i < orgName.length; i++) hash = ((hash << 5) - hash) + orgName.charCodeAt(i);
  return ORG_COLORS[Math.abs(hash) % ORG_COLORS.length];
}

function showError(msg = '') {
  if (!ui.errorBanner) return;
  ui.errorBanner.textContent = msg;
  ui.errorBanner.hidden = !msg;
}

function addFeedEvent(title, desc, threadId = '') {
  state.feedEvents.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    desc,
    threadId,
    ts: Date.now(),
  });
  if (state.feedEvents.length > 30) state.feedEvents.length = 30;
}

function makeDemoItem({
  id, isUnread, senderName, senderEmail, toText, ccText,
  subject, minsAgo, bodyText, bodyHtml = '', attachments = [], replies = [],
}) {
  const { orgName, domain } = deriveOrganisation(senderEmail);
  const receivedAt = Date.now() - minsAgo * 60 * 1000;
  const latestReply = replies[replies.length - 1] || null;
  return {
    threadId: id,
    historyId: String(1000 + minsAgo),
    isUnread,
    senderName,
    senderEmail,
    organisation: orgName,
    domain,
    toText,
    ccText,
    subject,
    receivedAt,
    lastActivityAt: latestReply ? latestReply.sentAt : receivedAt,
    bodyText,
    bodyHtml,
    inlineImages: [],
    bodyPreview: bodyText.replace(/\s+/g, ' ').slice(0, 165) + (bodyText.length > 165 ? '…' : ''),
    attachments,
    repliesCount: replies.length,
    replies,
    replyContextPreview: latestReply ? latestReply.preview : '',
  };
}

function buildDemoTemplate({ brand, accent = '#0284c7', badge = 'NOTIFICATION', title, intro, rows = [], ctaLabel = '', ctaUrl = 'https://cutcompress.com' }) {
  const rowsHtml = rows.map(([k, v]) =>
    `<tr><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#64748b;font-size:13px;width:40%;">${k}</td><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#0f172a;font-size:13px;font-weight:600;">${v}</td></tr>`,
  ).join('');
  return `
  <div style="background:#f8fafc;padding:24px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
    <div style="max-width:580px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
      <div style="background:${accent};padding:18px 24px;color:#ffffff;">
        <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;opacity:0.9;">${brand.toUpperCase()} · ${badge}</div>
        <div style="font-size:20px;font-weight:700;margin-top:4px;">${title}</div>
      </div>
      <div style="padding:22px 24px;color:#334155;font-size:14px;line-height:1.6;">
        ${intro}
        ${rowsHtml ? `<table style="width:100%;border-collapse:collapse;margin:16px 0;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">${rowsHtml}</table>` : ''}
        ${ctaLabel ? `<div style="margin-top:18px;"><a href="${ctaUrl}" style="display:inline-block;padding:10px 18px;border-radius:8px;background:${accent};color:#ffffff;text-decoration:none;font-weight:600;font-size:13.5px;">${ctaLabel}</a></div>` : ''}
      </div>
      <div style="padding:12px 24px;background:#f1f5f9;color:#64748b;font-size:11.5px;border-top:1px solid #e2e8f0;">
        Sent via ${brand} Automated Mailer · Keep this email for reconciliation.
      </div>
    </div>
  </div>`;
}

function buildDemoInbox() {
  const now = Date.now();
  return [
    makeDemoItem({
      id: 'demo-1',
      isUnread: true,
      senderName: 'Aarav Mehta',
      senderEmail: 'finance@razorpay.com',
      toText: 'accounts@cutcompress.com',
      ccText: 'samir@cutcompress.com, audit@razorpay.com',
      subject: 'March Settlement Reconciliation & Payout Batch #RP-4821',
      minsAgo: 6,
      bodyText: 'Hi Team,\n\nPlease find attached the March gateway settlement report for batch #RP-4821. Total settled amount is INR 2,48,900.00 after platform fees.\n\nKindly verify the 3 refunded order IDs in tab "Adjustments" and confirm before 5 PM IST.',
      bodyHtml: buildDemoTemplate({
        brand: 'Razorpay',
        accent: '#072654',
        badge: 'SETTLEMENT ADVICE',
        title: 'Payout Batch #RP-4821 Settled',
        intro: '<p style="margin:0 0 12px;">Hi Team,</p><p style="margin:0;">Please find attached the March gateway settlement report for batch <strong>#RP-4821</strong>. Kindly verify the 3 refunded order IDs in tab <em>Adjustments</em> and confirm before 5 PM IST.</p>',
        rows: [
          ['Batch ID', '#RP-4821'],
          ['Transaction ID', 'TXN-8841209'],
          ['UTR Number', 'UTR40918273645'],
          ['Total Settled', 'INR 2,48,900.00'],
          ['Bank A/C', '50100048291021 (IFSC: HDFC0001234)'],
          ['PAN / GSTIN', 'AABCR1234F / 29AABCR1234F1Z5'],
        ],
        ctaLabel: 'Open Settlement Dashboard',
        ctaUrl: 'https://dashboard.razorpay.com/app/settlements',
      }),
      attachments: [
        { filename: 'razorpay_settlement_march.xlsx', size: 184320, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', messageId: 'demo-1', attachmentId: '' },
        { filename: 'tax_invoice_RP4821.pdf', size: 92400, mimeType: 'application/pdf', messageId: 'demo-1', attachmentId: '' },
      ],
      replies: [
        {
          messageId: 'demo-1-r1',
          sentAt: now - 2 * 60 * 1000,
          fromEmail: 'samir@cutcompress.com',
          toText: 'finance@razorpay.com',
          ccText: 'accounts@cutcompress.com',
          subject: 'Re: March Settlement Reconciliation & Payout Batch #RP-4821',
          bodyText: 'Thanks Aarav, we matched the XLSX against our order sheet — 2 of 3 refunds are reconciled and we are verifying ORD-1003 now.',
          preview: 'Thanks Aarav, we matched the XLSX against our order sheet — 2 of 3 refunds are reconciled and we are verifying ORD-1003 now.',
        },
      ],
    }),
    makeDemoItem({
      id: 'demo-2',
      isUnread: true,
      senderName: 'Stripe Billing',
      senderEmail: 'billing@stripe.com',
      toText: 'samir@cutcompress.com',
      ccText: 'finance@cutcompress.com',
      subject: 'Action Required: Webhook Retry Spike & Payout #ST-904',
      minsAgo: 19,
      bodyText: 'Hello,\n\nWe noticed 4 delayed webhook deliveries on your live endpoint and attached the payout breakdown CSV for payout #ST-904.\n\nPlease confirm if your endpoint timeout was increased.',
      bodyHtml: buildDemoTemplate({
        brand: 'Stripe',
        accent: '#0284c7',
        badge: 'DEVELOPER ALERT',
        title: 'Webhook Retry Spike on Live Endpoint',
        intro: '<p style="margin:0 0 12px;">Hello,</p><p style="margin:0;">We noticed <strong>4 delayed webhook deliveries</strong> on your live endpoint and attached the payout breakdown CSV for payout <strong>#ST-904</strong>.</p>',
        rows: [
          ['Payout ID', '#ST-904'],
          ['Failed Attempts', '4 timeouts (> 10s)'],
          ['Action Needed', 'Increase endpoint timeout & ack 200 OK'],
        ],
        ctaLabel: 'Inspect Webhook Logs',
        ctaUrl: 'https://dashboard.stripe.com',
      }),
      attachments: [
        { filename: 'stripe_payout_ST904.csv', size: 46210, mimeType: 'text/csv', messageId: 'demo-2', attachmentId: '' },
      ],
      replies: [],
    }),
    makeDemoItem({
      id: 'demo-3',
      isUnread: false,
      senderName: 'Neha Verma',
      senderEmail: 'neha.verma@razorpay.com',
      toText: 'samir@cutcompress.com',
      ccText: 'ops@cutcompress.com',
      subject: 'KYC Renewal Confirmation & Merchant Limit Increase',
      minsAgo: 44,
      bodyText: 'Hi Samir,\n\nYour updated merchant KYC documents have been approved. Daily payout limit is now raised to INR 10,00,000.\n\nLet us know if you need API webhook secret rotation.',
      attachments: [],
      replies: [
        {
          messageId: 'demo-3-r1',
          sentAt: now - 35 * 60 * 1000,
          fromEmail: 'samir@cutcompress.com',
          toText: 'neha.verma@razorpay.com',
          ccText: 'ops@cutcompress.com',
          subject: 'Re: KYC Renewal Confirmation & Merchant Limit Increase',
          bodyText: 'Confirmed Neha! Limit update reflects in our dashboard. Please proceed with enabling instant settlements.',
          preview: 'Confirmed Neha! Limit update reflects in our dashboard. Please proceed with enabling instant settlements.',
        },
        {
          messageId: 'demo-3-r2',
          sentAt: now - 25 * 60 * 1000,
          fromEmail: 'samir@cutcompress.com',
          toText: 'samir@cutcompress.com, neha.verma@razorpay.com',
          ccText: 'ops@cutcompress.com',
          subject: 'Re: KYC Renewal Confirmation & Merchant Limit Increase',
          bodyText: 'Follow-up: Also attached our new GST certificate in the portal ticket #88412 for your records.',
          preview: 'Follow-up: Also attached our new GST certificate in the portal ticket #88412 for your records.',
        },
      ],
    }),
    makeDemoItem({
      id: 'demo-4',
      isUnread: true,
      senderName: 'AWS Budgets',
      senderEmail: 'no-reply@aws.amazon.com',
      toText: 'devops@cutcompress.com',
      ccText: 'samir@cutcompress.com, infra@cutcompress.com',
      subject: 'AWS Monthly Cost & CloudFront Egress Alert (82% of Budget)',
      minsAgo: 78,
      bodyText: 'AWS Budget Notification:\n\nYour account has reached 82% of the monthly $150 threshold primarily due to S3 transfer and CloudFront distribution spikes.\n\nReview the attached cost breakdown PDF.',
      bodyHtml: buildDemoTemplate({
        brand: 'Amazon Web Services',
        accent: '#232f3e',
        badge: 'BUDGET ALERT',
        title: '82% of Monthly AWS Budget Reached',
        intro: '<p style="margin:0;">Your account has reached <strong>82% ($123.00 / $150.00)</strong> of the monthly budget threshold primarily due to S3 transfer and CloudFront egress.</p>',
        rows: [
          ['Current Spend', '$123.00'],
          ['Budget Limit', '$150.00'],
          ['Top Service', 'Amazon CloudFront ($68.40)'],
        ],
        ctaLabel: 'View Cost Explorer',
        ctaUrl: 'https://console.aws.amazon.com/cost-management/home',
      }),
      attachments: [
        { filename: 'aws_cost_usage_summary.pdf', size: 128400, mimeType: 'application/pdf', messageId: 'demo-4', attachmentId: '' },
      ],
      replies: [],
    }),
    makeDemoItem({
      id: 'demo-5',
      isUnread: false,
      senderName: 'Rohan Patel',
      senderEmail: 'rohan.patel@acmelogistics.in',
      toText: 'samir@cutcompress.com',
      ccText: 'dispatch@acmelogistics.in, warehouse@cutcompress.com',
      subject: 'Warehouse Dispatch Manifest — 42 Shipments Delayed in West Zone',
      minsAgo: 135,
      bodyText: 'Hi Team,\n\nDue to highway rerouting near Surat, 42 BlueDart & Delhivery AWB consignments will arrive 1 day later than scheduled. Manifest sheet attached.',
      attachments: [
        { filename: 'west_zone_dispatch_manifest.xlsx', size: 215040, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', messageId: 'demo-5', attachmentId: '' },
      ],
      replies: [
        {
          messageId: 'demo-5-r1',
          sentAt: now - 110 * 60 * 1000,
          fromEmail: 'samir@cutcompress.com',
          toText: 'rohan.patel@acmelogistics.in',
          ccText: 'dispatch@acmelogistics.in, warehouse@cutcompress.com',
          subject: 'Re: Warehouse Dispatch Manifest — 42 Shipments Delayed in West Zone',
          bodyText: 'Got it Rohan. We updated customer ETA alerts for all 42 AWB numbers. Send revised tracking export by 7 PM.',
          preview: 'Got it Rohan. We updated customer ETA alerts for all 42 AWB numbers. Send revised tracking export by 7 PM.',
        },
      ],
    }),
    makeDemoItem({
      id: 'demo-6',
      isUnread: false,
      senderName: 'GitHub Security',
      senderEmail: 'noreply@github.com',
      toText: 'samir@cutcompress.com',
      ccText: '—',
      subject: '[GitHub] Dependabot alert resolved in Email-nd-dataCalculations',
      minsAgo: 210,
      bodyText: 'All automated security checks passed on branch main. No vulnerable dependencies detected in static bundle.',
      attachments: [],
      replies: [],
    }),
    makeDemoItem({
      id: 'demo-7',
      isUnread: true,
      senderName: 'Priya Nair',
      senderEmail: 'priya.nair@gmail.com',
      toText: 'samir@cutcompress.com',
      ccText: 'support@cutcompress.com',
      subject: 'Enterprise Plan Demo Request & Custom Google Sheet Sync',
      minsAgo: 295,
      bodyText: 'Hi Samir,\n\nWe compare 9 vendor price sheets weekly and want to onboard 12 team members. Can we schedule a walkthrough tomorrow at 11 AM IST?',
      attachments: [
        { filename: 'sample_vendor_template.csv', size: 19450, mimeType: 'text/csv', messageId: 'demo-7', attachmentId: '' },
      ],
      replies: [
        {
          messageId: 'demo-7-r1',
          sentAt: now - 260 * 60 * 1000,
          fromEmail: 'samir@cutcompress.com',
          toText: 'priya.nair@gmail.com',
          ccText: 'support@cutcompress.com',
          subject: 'Re: Enterprise Plan Demo Request & Custom Google Sheet Sync',
          bodyText: 'Hi Priya, 11 AM IST works great! Sent a calendar invite and tested your sample CSV — works cleanly with 9-sheet VLOOKUP.',
          preview: 'Hi Priya, 11 AM IST works great! Sent a calendar invite and tested your sample CSV — works cleanly with 9-sheet VLOOKUP.',
        },
      ],
    }),
    makeDemoItem({
      id: 'demo-8',
      isUnread: false,
      senderName: 'Stripe Support',
      senderEmail: 'support@stripe.com',
      toText: 'accounts@cutcompress.com',
      ccText: 'samir@cutcompress.com',
      subject: 'Tax Residency & W-8BEN-E Verification Approved',
      minsAgo: 420,
      bodyText: 'Your updated tax verification form has been approved with no further action needed.',
      attachments: [
        { filename: 'approved_tax_certificate.pdf', size: 64100, mimeType: 'application/pdf', messageId: 'demo-8', attachmentId: '' },
      ],
      replies: [],
    }),
  ];
}

const DEMO_LIVE_EVENTS = [
  () => ({
    type: 'new',
    item: makeDemoItem({
      id: `demo-live-${Date.now()}`,
      isUnread: true,
      senderName: 'Vikram Singh',
      senderEmail: 'vikram@zohobooks.com',
      toText: 'accounts@cutcompress.com',
      ccText: 'samir@cutcompress.com, gst@zohobooks.com',
      subject: 'GSTR-2B Match Report Ready — 14 Mismatched Invoices',
      minsAgo: 0,
      bodyText: 'Hi Accounts,\n\nYour automated GSTR-2B reconciliation run finished. 14 vendor invoices require GSTIN review. Excel workbook attached.',
      attachments: [{ filename: 'gstr2b_mismatch_report.xlsx', size: 112800, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', messageId: 'live', attachmentId: '' }],
      replies: [],
    }),
  }),
  () => ({
    type: 'reply',
    targetId: 'demo-2',
    reply: {
      messageId: `demo-reply-${Date.now()}`,
      sentAt: Date.now(),
      fromEmail: 'samir@cutcompress.com',
      toText: 'billing@stripe.com',
      ccText: 'finance@cutcompress.com',
      subject: 'Re: Action Required: Webhook Retry Spike & Payout #ST-904',
      bodyText: 'Updated webhook worker timeout to 15s and reconciled payout #ST-904 CSV. Retry queue is back to 0.',
      preview: 'Updated webhook worker timeout to 15s and reconciled payout #ST-904 CSV. Retry queue is back to 0.',
    },
  }),
  () => ({
    type: 'new',
    item: makeDemoItem({
      id: `demo-live-${Date.now()}`,
      isUnread: true,
      senderName: 'Ananya Rao',
      senderEmail: 'ananya.rao@razorpay.com',
      toText: 'samir@cutcompress.com',
      ccText: 'finance@razorpay.com',
      subject: 'Instant Settlement Enabled for Merchant #M-9012',
      minsAgo: 0,
      bodyText: 'Hi Samir,\n\nInstant settlements are now live on your merchant account. Let us know once your first test payout completes.',
      attachments: [],
      replies: [],
    }),
  }),
  () => ({
    type: 'mark-read',
    targetId: 'demo-4',
  }),
];

function loadDemoInbox({ silent = false } = {}) {
  state.mode = 'demo';
  state.items = buildDemoInbox();
  state.historyId = 'demo-1000';
  state.mailboxTotals = null;
  state.lastSyncedAt = Date.now();
  state.selectedOrg = '';
  state.feedEvents = [];
  addFeedEvent('Demo Inbox Loaded', '8 multi-org threads with read/unread, CC, attachments & reply context');
  updateHeaderControls();
  renderAll();
  restartLiveTimer();
  if (!silent) toast('Loaded interactive Demo Inbox');
}

function simulateDemoLiveEvent() {
  if (state.mode !== 'demo') return;
  const builder = DEMO_LIVE_EVENTS[state.demoSimCursor % DEMO_LIVE_EVENTS.length];
  state.demoSimCursor++;
  const evt = builder();

  if (evt.type === 'new') {
    state.items.unshift(evt.item);
    state.flashThreadIds.add(evt.item.threadId);
    addFeedEvent(`New Email · ${evt.item.organisation}`, `${evt.item.senderName}: ${evt.item.subject}`, evt.item.threadId);
    toast(`New email from ${evt.item.organisation}`);
  } else if (evt.type === 'reply') {
    const target = state.items.find((x) => x.threadId === evt.targetId) || state.items.find((x) => x.repliesCount === 0);
    if (target) {
      target.replies.push(evt.reply);
      target.repliesCount = target.replies.length;
      target.replyContextPreview = evt.reply.preview;
      target.isUnread = false;
      target.lastActivityAt = evt.reply.sentAt;
      state.flashThreadIds.add(target.threadId);
      addFeedEvent(`Reply Sent (${target.repliesCount})`, `${target.subject} → "${evt.reply.preview.slice(0, 70)}…"`, target.threadId);
      toast(`Reply synced on "${target.subject.slice(0, 32)}…"`);
    }
  } else if (evt.type === 'mark-read') {
    const target = state.items.find((x) => x.isUnread) || state.items[0];
    if (target) {
      target.isUnread = !target.isUnread;
      state.flashThreadIds.add(target.threadId);
      addFeedEvent(target.isUnread ? 'Marked Unread' : 'Marked Read', `${target.senderName} · ${target.subject}`, target.threadId);
    }
  }

  state.lastSyncedAt = Date.now();
  renderAll();
  if (state.openThreadId) {
    const active = state.items.find((x) => x.threadId === state.openThreadId);
    if (active) openDrawer(active);
  }
}

function updateHeaderControls() {
  const auth = getGmailAuthState();
  const hasSession = auth.connected || auth.hasSession;
  const isGmail = state.mode === 'gmail' && hasSession;

  if (ui.gmailAuthBtn) {
    ui.gmailAuthBtn.disabled = !auth.configured;
    ui.gmailAuthBtn.textContent = hasSession ? 'Disconnect Gmail' : 'Connect your Gmail';
    ui.gmailAuthBtn.classList.toggle('btn--primary', !hasSession);
    ui.gmailAuthBtn.classList.toggle('is-active', hasSession);
  }
  if (ui.demoBtn) {
    ui.demoBtn.disabled = hasSession;
    ui.demoBtn.title = hasSession
      ? 'Disconnect Gmail first to load Demo Inbox'
      : 'Reload sample demo inbox';
  }
  if (ui.livePill) {
    ui.livePill.classList.toggle('is-live', auth.connected || (!hasSession && Boolean(ui.autoSyncCheck?.checked)));
  }
  if (ui.modeLabel) {
    if (auth.connected) {
      ui.modeLabel.textContent = `LIVE GMAIL · ${auth.email || 'Connected'}`;
    } else if (auth.needsRefresh) {
      ui.modeLabel.textContent = `CACHED GMAIL · ${auth.email || 'Connected'}`;
    } else {
      ui.modeLabel.textContent = 'DEMO INBOX';
    }
  }
  if (ui.simulateBtn) {
    ui.simulateBtn.hidden = isGmail || hasSession;
  }
  updateSyncStatusText();
}

function updateSyncStatusText() {
  if (!ui.syncStatus) return;
  if (state.syncing) {
    ui.syncStatus.textContent = 'Syncing with Gmail…';
    return;
  }
  const auth = getGmailAuthState();
  const timeStr = state.lastSyncedAt ? formatRelative(state.lastSyncedAt) : 'just now';
  if (auth.needsRefresh) {
    ui.syncStatus.textContent = `Showing cached Gmail (${timeStr}) · Click "Sync Now" to fetch new emails`;
    return;
  }
  const liveOn = Boolean(ui.autoSyncCheck?.checked);
  const secsLeft = liveOn && state.nextTickAt
    ? Math.max(0, Math.ceil((state.nextTickAt - Date.now()) / 1000))
    : 0;
  if (state.mode === 'gmail') {
    ui.syncStatus.textContent = liveOn
      ? `Last synced ${timeStr} · Next live check in ${secsLeft}s`
      : `Last synced ${timeStr} · Auto-sync paused`;
  } else {
    ui.syncStatus.textContent = liveOn
      ? `Demo live stream ON · Next simulated update in ${secsLeft}s`
      : `Demo mode · Click "Connect your Gmail" for live inbox`;
  }
}

function itemMatchesIntel(item, key) {
  if (!key) return true;
  const ins = getEmailInsights(item);
  if (key === 'links') return ins.links.length > 0;
  return ins.entities.some((e) => e.kind === key);
}

function getBucketKeyForTimestamp(ts, resolvedMode) {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  if (resolvedMode === 'hour') {
    return String(new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()).getTime());
  }
  return String(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime());
}

function getCrossFilteredItems({ skipTime = false, skipIntel = false, skipOrg = false, skipStatus = false } = {}) {
  const q = state.searchQuery.trim().toLowerCase();
  const resolvedMode = state.selectedTimeBucketKey
    ? buildTimeBuckets(state.items, state.timeMode).resolvedMode
    : 'day';

  return state.items.filter((item) => {
    if (!skipOrg && state.selectedOrg && item.domain !== state.selectedOrg) return false;
    if (!skipStatus) {
      if (state.readFilter === 'unread' && !item.isUnread) return false;
      if (state.readFilter === 'read' && item.isUnread) return false;
      if (state.replyFilter === 'replied' && item.repliesCount === 0) return false;
      if (state.replyFilter === 'unreplied' && item.repliesCount > 0) return false;
      if (state.attachFilter === 'with-files' && item.attachments.length === 0) return false;
      if (state.attachFilter === 'no-files' && item.attachments.length > 0) return false;
    }
    if (!skipTime && state.selectedTimeBucketKey) {
      if (getBucketKeyForTimestamp(item.receivedAt, resolvedMode) !== state.selectedTimeBucketKey) return false;
    }
    if (!skipIntel && state.selectedIntelKey) {
      if (!itemMatchesIntel(item, state.selectedIntelKey)) return false;
    }
    if (!q) return true;

    const { links, entities } = getEmailInsights(item);
    const hay = [
      item.senderName,
      item.senderEmail,
      item.organisation,
      item.domain,
      item.toText,
      item.ccText,
      item.subject,
      item.bodyText,
      item.attachments.map((a) => a.filename).join(' '),
      item.replies.map((r) => `${r.toText} ${r.ccText} ${r.bodyText}`).join(' '),
      links.map((l) => `${l.label} ${l.url}`).join(' '),
      entities.map((e) => `${e.label} ${e.value}`).join(' '),
    ].join('\n').toLowerCase();

    return hay.includes(q);
  });
}

function getFilteredItems() {
  return getCrossFilteredItems();
}

function computeOrganisationStats(items) {
  const map = new Map();
  for (const item of items) {
    const key = item.domain || 'unknown';
    let entry = map.get(key);
    if (!entry) {
      entry = {
        domain: key,
        orgName: item.organisation || key,
        total: 0,
        unread: 0,
        read: 0,
        repliedThreads: 0,
        repliesTotal: 0,
        attachments: 0,
      };
      map.set(key, entry);
    }
    entry.total++;
    if (item.isUnread) entry.unread++;
    else entry.read++;
    if (item.repliesCount > 0) {
      entry.repliedThreads++;
      entry.repliesTotal += item.repliesCount;
    }
    entry.attachments += item.attachments.length;
  }
  return Array.from(map.values()).sort((a, b) => b.total - a.total || b.unread - a.unread || a.orgName.localeCompare(b.orgName));
}

function renderKpis() {
  const kpiItems = getCrossFilteredItems({ skipStatus: false });
  const hasFilter = kpiItems.length !== state.items.length;
  const total = kpiItems.length;
  const unread = kpiItems.filter((x) => x.isUnread).length;
  const read = total - unread;
  const repliedThreads = kpiItems.filter((x) => x.repliesCount > 0).length;
  const totalReplies = kpiItems.reduce((acc, x) => acc + x.repliesCount, 0);
  const attachEmails = kpiItems.filter((x) => x.attachments.length > 0).length;
  const totalFiles = kpiItems.reduce((acc, x) => acc + x.attachments.length, 0);
  const orgs = computeOrganisationStats(kpiItems);

  const unreadPct = total ? Math.round((unread / total) * 100) : 0;
  const readPct = total ? Math.round((read / total) * 100) : 0;
  const replyPct = total ? Math.round((repliedThreads / total) * 100) : 0;
  const attachPct = total ? Math.round((attachEmails / total) * 100) : 0;

  ui.kpiTotal.textContent = total.toLocaleString();
  ui.kpiTotalMeta.textContent = hasFilter
    ? `Filtered of ${state.items.length.toLocaleString()} loaded`
    : (state.mailboxTotals?.messagesTotal
        ? `Inbox total: ${Number(state.mailboxTotals.messagesTotal).toLocaleString()}`
        : `${total} loaded threads`);
  ui.kpiUnread.textContent = unread.toLocaleString();
  if (ui.dockUnread) {
    ui.dockUnread.textContent = unread > 99 ? '99+' : String(unread);
    ui.dockUnread.hidden = unread === 0;
  }
  ui.kpiUnreadMeta.textContent = `${unreadPct}% unread`;
  ui.kpiRead.textContent = read.toLocaleString();
  ui.kpiReadMeta.textContent = `${readPct}% read`;
  ui.kpiReplies.textContent = totalReplies.toLocaleString();
  ui.kpiRepliesMeta.textContent = `${repliedThreads} thread${repliedThreads === 1 ? '' : 's'} (${replyPct}%)`;
  ui.kpiOrgs.textContent = orgs.length.toLocaleString();
  ui.kpiOrgsMeta.textContent = `${orgs.length} sender domain${orgs.length === 1 ? '' : 's'}`;
  ui.kpiAttach.textContent = attachEmails.toLocaleString();
  ui.kpiAttachMeta.textContent = `${totalFiles} file${totalFiles === 1 ? '' : 's'} (${attachPct}%)`;

  if (ui.kpiUnreadBar) ui.kpiUnreadBar.style.width = `${unreadPct}%`;
  if (ui.kpiReadBar) ui.kpiReadBar.style.width = `${readPct}%`;
  if (ui.kpiRepliesBar) ui.kpiRepliesBar.style.width = `${replyPct}%`;
  if (ui.kpiOrgsBar) ui.kpiOrgsBar.style.width = total ? `${Math.min(100, Math.max(12, Math.round((orgs.length / Math.max(1, total)) * 220)))}%` : '0%';
  if (ui.kpiAttachBar) ui.kpiAttachBar.style.width = `${attachPct}%`;

  let activeFilter = 'all';
  if (state.readFilter === 'unread') activeFilter = 'unread';
  else if (state.readFilter === 'read') activeFilter = 'read';
  else if (state.replyFilter === 'replied') activeFilter = 'replied';
  else if (state.attachFilter === 'with-files') activeFilter = 'attachments';

  for (const card of ui.kpiCards) {
    card.classList.toggle('is-active', card.dataset.kpiFilter === activeFilter);
  }
}

const INTEL_LABELS = {
  links: 'Has Links',
  email: 'Email IDs Inside',
  txn: 'Txn / Order / Ref IDs',
  doc: 'PAN / GSTIN / Docs',
  bank: 'Bank / IFSC / UPI',
  auth: 'User ID / Pass / OTP',
};

function renderActiveFilterStrip() {
  if (!ui.biFiltersBar || !ui.biFilterChips) return;
  const chips = [];
  if (state.selectedOrg) {
    const orgMatch = state.items.find((x) => x.domain === state.selectedOrg);
    chips.push({
      label: `Org: ${orgMatch?.organisation || state.selectedOrg}`,
      clear: () => { state.selectedOrg = ''; },
    });
  }
  if (state.readFilter !== 'all') {
    chips.push({
      label: `Status: ${state.readFilter === 'unread' ? 'Unread' : 'Read'}`,
      clear: () => { state.readFilter = 'all'; ui.readFilter.value = 'all'; },
    });
  }
  if (state.replyFilter !== 'all') {
    chips.push({
      label: `Reply: ${state.replyFilter === 'replied' ? 'Replied' : 'Pending'}`,
      clear: () => { state.replyFilter = 'all'; ui.replyFilter.value = 'all'; },
    });
  }
  if (state.attachFilter !== 'all') {
    chips.push({
      label: `Attachments: ${state.attachFilter === 'with-files' ? 'Has Files' : 'None'}`,
      clear: () => { state.attachFilter = 'all'; ui.attachFilter.value = 'all'; },
    });
  }
  if (state.selectedTimeBucketKey) {
    chips.push({
      label: `Time: ${state.selectedTimeBucketLabel || 'Selected Bucket'}`,
      clear: () => { state.selectedTimeBucketKey = ''; state.selectedTimeBucketLabel = ''; },
    });
  }
  if (state.selectedIntelKey) {
    chips.push({
      label: `Data: ${INTEL_LABELS[state.selectedIntelKey] || state.selectedIntelKey}`,
      clear: () => { state.selectedIntelKey = ''; },
    });
  }

  ui.biFiltersBar.hidden = chips.length === 0;
  ui.biFilterChips.replaceChildren(...chips.map((ch) =>
    el('button', {
      type: 'button',
      class: 'ed-filter-chip',
      text: `${ch.label} ×`,
      onclick: () => { ch.clear(); renderAll(); },
    }),
  ));
}

function renderVisualAnalytics() {
  renderActiveFilterStrip();

  for (const btn of ui.timeModeBtns) {
    btn.classList.toggle('is-active', btn.dataset.timeMode === state.timeMode);
  }

  renderDonutCharts(ui.chartDonuts, {
    items: getCrossFilteredItems({ skipStatus: true }),
    readFilter: state.readFilter,
    replyFilter: state.replyFilter,
    onFilterRead: (key) => {
      state.readFilter = state.readFilter === key ? 'all' : key;
      ui.readFilter.value = state.readFilter;
      renderAll();
    },
    onFilterReply: (key) => {
      state.replyFilter = state.replyFilter === key ? 'all' : key;
      ui.replyFilter.value = state.replyFilter;
      renderAll();
    },
  });

  renderTimelineChart(ui.chartTimeline, {
    items: getCrossFilteredItems({ skipTime: true }),
    timeMode: state.timeMode,
    selectedBucketKey: state.selectedTimeBucketKey,
    onSelectBucket: (bucket) => {
      if (state.selectedTimeBucketKey === bucket.key) {
        state.selectedTimeBucketKey = '';
        state.selectedTimeBucketLabel = '';
      } else {
        state.selectedTimeBucketKey = bucket.key;
        state.selectedTimeBucketLabel = bucket.label;
      }
      renderAll();
    },
  });

  renderIntelligenceChart(ui.chartIntel, {
    items: getCrossFilteredItems({ skipIntel: true }),
    getInsights: getEmailInsights,
    selectedIntelKey: state.selectedIntelKey,
    onSelectIntel: (key) => {
      state.selectedIntelKey = state.selectedIntelKey === key ? '' : key;
      renderAll();
    },
  });
}

function renderOrganisations() {
  const baseItems = getCrossFilteredItems({ skipOrg: true });
  const allOrgs = computeOrganisationStats(baseItems);
  const q = state.orgSearchQuery.trim().toLowerCase();
  const filteredOrgs = q
    ? allOrgs.filter((o) => o.orgName.toLowerCase().includes(q) || o.domain.toLowerCase().includes(q))
    : allOrgs;
  const maxCount = allOrgs[0]?.total || 1;

  ui.clearOrgBtn.hidden = !state.selectedOrg;
  const showChart = state.orgViewMode === 'chart' && !q;
  if (ui.orgModeChartBtn) ui.orgModeChartBtn.classList.toggle('is-active', showChart);
  if (ui.orgModeListBtn) ui.orgModeListBtn.classList.toggle('is-active', !showChart);
  if (ui.orgChart) ui.orgChart.hidden = !showChart;
  if (ui.orgList) ui.orgList.hidden = showChart;

  if (showChart) {
    renderOrgStackedChart(ui.orgChart, {
      orgs: filteredOrgs,
      selectedOrg: state.selectedOrg,
      onSelectOrg: (domain) => {
        state.selectedOrg = state.selectedOrg === domain ? '' : domain;
        renderAll();
      },
    });
    return;
  }

  if (!filteredOrgs.length) {
    ui.orgList.replaceChildren(el('p', { class: 'hint', text: 'No sender organisations match this filter.' }));
    return;
  }

  const list = el('div', { class: 'ed-org-list' }, filteredOrgs.map((org) => {
    const color = orgColor(org.orgName);
    const pct = Math.max(6, Math.round((org.total / maxCount) * 100));
    const isActive = state.selectedOrg === org.domain;
    return el('button', {
      type: 'button',
      class: `ed-org-row${isActive ? ' is-active' : ''}`,
      onclick: () => {
        state.selectedOrg = isActive ? '' : org.domain;
        renderAll();
      },
    }, [
      el('div', { class: 'ed-org-row__top' }, [
        el('div', { class: 'ed-org-row__name-wrap' }, [
          el('span', { class: 'ed-org-dot', style: `background: ${color}` }),
          el('span', { class: 'ed-org-row__name', text: org.orgName }),
          el('span', { class: 'ed-org-row__domain', text: org.domain }),
        ]),
        el('div', { class: 'ed-org-row__stats' }, [
          el('span', { class: 'ed-mini-pill', text: `${org.total} total` }),
          org.unread ? el('span', { class: 'ed-mini-pill ed-mini-pill--unread', text: `${org.unread} unread` }) : null,
          org.read ? el('span', { class: 'ed-mini-pill ed-mini-pill--read', text: `${org.read} read` }) : null,
          org.repliesTotal ? el('span', { class: 'ed-mini-pill ed-mini-pill--reply', text: `${org.repliesTotal} replies` }) : null,
        ]),
      ]),
      el('div', { class: 'ed-org-bar' }, [
        el('div', { class: 'ed-org-bar__fill', style: `width: ${pct}%; background: ${color}` }),
      ]),
    ]);
  }));
  ui.orgList.replaceChildren(list);
}

function renderLiveFeed() {
  ui.feedCount.textContent = `${state.feedEvents.length} event${state.feedEvents.length === 1 ? '' : 's'}`;
  if (!state.feedEvents.length) {
    ui.liveFeed.replaceChildren(el('p', { class: 'hint', text: 'Real-time sync events and new replies will appear here.' }));
    return;
  }
  const nodes = state.feedEvents.map((ev) => el('button', {
    type: 'button',
    class: `ed-feed-item${ev.threadId ? '' : ' ed-feed-item--static'}`,
    onclick: () => {
      if (!ev.threadId) return;
      const found = state.items.find((x) => x.threadId === ev.threadId);
      if (found) openDrawer(found);
    },
  }, [
    el('div', {}, [
      el('div', { class: 'ed-feed-item__title', text: ev.title }),
      el('div', { class: 'ed-feed-item__desc', text: ev.desc }),
    ]),
    el('span', { class: 'ed-feed-item__time', text: formatRelative(ev.ts) || 'now' }),
  ]));
  ui.liveFeed.replaceChildren(el('div', { class: 'ed-feed-list' }, nodes));
}

function slugifyFilename(raw) {
  return String(raw || 'email')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'email';
}

function escapeHtmlText(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function downloadEmailHtml(item) {
  if (!item) return;
  let htmlDoc = '';
  if (item.bodyHtml && item.bodyHtml.trim()) {
    let cidMap = new Map();
    if (state.mode === 'gmail' && item.inlineImages?.length) {
      try { cidMap = await resolveGmailInlineImages(item.inlineImages); } catch {}
    }
    htmlDoc = sanitizeEmailHtml(item.bodyHtml, cidMap);
  } else {
    htmlDoc = `<!doctype html>
<html><head><meta charset="utf-8"><title>${escapeHtmlText(item.subject)}</title></head>
<body style="font-family:Arial,sans-serif;padding:24px;line-height:1.6;color:#111827;">
  <h2 style="margin-top:0;">${escapeHtmlText(item.subject)}</h2>
  <p style="color:#475569;font-size:13px;"><strong>From:</strong> ${escapeHtmlText(item.senderName)} &lt;${escapeHtmlText(item.senderEmail)}&gt;<br>
  <strong>To:</strong> ${escapeHtmlText(item.toText)}<br>
  <strong>CC:</strong> ${escapeHtmlText(item.ccText)}<br>
  <strong>Received:</strong> ${escapeHtmlText(formatDateTime(item.receivedAt))}</p>
  <hr style="border:0;border-top:1px solid #e2e8f0;margin:16px 0;">
  <pre style="white-space:pre-wrap;font-family:inherit;">${escapeHtmlText(item.bodyText)}</pre>
</body></html>`;
  }
  const fname = `${slugifyFilename(`${item.organisation}-${item.subject}`)}.html`;
  download(fname, htmlDoc, 'text/html');
  toast(`Downloaded "${fname}"`);
}

function buildExportMatrix(rows) {
  const headers = [
    'Status', 'Sender Name', 'Sender Email', 'Organisation', 'To', 'CC',
    'Subject', 'Received Time', 'Inside Mail',
    'Links Count', 'Links Inside Mail',
    'Extracted IDs / Docs / Bank / Auth',
    'Attachments', 'Replies Count', 'Reply Context',
  ];
  const data = rows.map((item) => {
    const { links, entities } = getEmailInsights(item);
    return [
      item.isUnread ? 'Unread' : 'Read',
      item.senderName,
      item.senderEmail,
      item.organisation,
      item.toText,
      item.ccText,
      item.subject,
      formatDateTime(item.receivedAt),
      item.bodyText,
      String(links.length),
      links.map((l) => l.url).join('\n') || 'None',
      entities.map((e) => `${e.label}: ${e.value}`).join(' | ') || 'None',
      item.attachments.map((a) => a.filename).join('; ') || 'None',
      String(item.repliesCount),
      item.replies.map((r, i) => `[Reply #${i + 1} @ ${formatDateTime(r.sentAt)}]: ${r.bodyText}`).join(' | ') || 'No reply sent',
    ];
  });
  return { headers, data };
}

function exportRowsToCsv(rows, filename = 'email-dashboard-export.csv') {
  if (!rows.length) { toast('No rows to export'); return; }
  const { headers, data } = buildExportMatrix(rows);
  const esc = (v) => {
    const s = String(v ?? '');
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  download(filename, [headers, ...data].map((r) => r.map(esc).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
  toast(`Exported ${rows.length} row${rows.length === 1 ? '' : 's'} to CSV`);
}

function exportRowsToXlsx(rows, filename = 'email-dashboard-export.xlsx') {
  if (!rows.length) { toast('No rows to export'); return; }
  const { headers, data } = buildExportMatrix(rows);
  const sheetRows = [
    headers.map((h) => ({ value: h, style: S.HEADER })),
    ...data.map((r) => r.map((v, idx) => (
      (idx === 9 || idx === 13)
        ? { value: Number(v || 0), type: 'number', style: S.TEXT }
        : { value: v, style: [8, 10, 11, 14].includes(idx) ? S.WRAP : S.TEXT }
    ))),
  ];
  const widths = [12, 22, 28, 18, 24, 24, 34, 20, 44, 12, 42, 42, 26, 12, 38];
  downloadBlob(filename, buildWorkbook({ sheetName: 'Emails', rows: sheetRows, widths, table: true }));
  toast(`Exported ${rows.length} row${rows.length === 1 ? '' : 's'} to Excel (.xlsx)`);
}

function createPopupIconButton(title, onClick) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', 'M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7');
  svg.appendChild(p);

  return el('button', {
    type: 'button',
    class: 'ed-pop-btn',
    title,
    'aria-label': title,
    onclick: (e) => {
      e.stopPropagation();
      onClick();
    },
  }, [svg]);
}

let modalCopyText = '';

function openDetailPopup({ eyebrow, title, subtitle, copyTextStr = '', bodyNodes = [] }) {
  modalCopyText = copyTextStr;
  if (ui.modalEyebrow) ui.modalEyebrow.textContent = eyebrow || 'Details';
  if (ui.modalTitle) ui.modalTitle.textContent = title || 'Details';
  if (ui.modalSub) {
    ui.modalSub.textContent = subtitle || '';
    ui.modalSub.hidden = !subtitle;
  }
  if (ui.modalCopyAll) ui.modalCopyAll.hidden = !copyTextStr;
  ui.modalBody?.replaceChildren(...bodyNodes);
  if (ui.modalBackdrop) ui.modalBackdrop.hidden = false;
  if (ui.modal) ui.modal.hidden = false;
}

function closeDetailPopup() {
  if (ui.modalBackdrop) ui.modalBackdrop.hidden = true;
  if (ui.modal) ui.modal.hidden = true;
}

function openLinksPopup(item, links) {
  const copyAll = links.map((l) => l.url).join('\n');
  openDetailPopup({
    eyebrow: `${links.length} Link${links.length === 1 ? '' : 's'} Inside Mail`,
    title: item.subject,
    subtitle: `From: ${item.senderName} <${item.senderEmail}> · ${formatDateTime(item.receivedAt)}`,
    copyTextStr: copyAll,
    bodyNodes: links.map((lnk, idx) =>
      el('div', { class: 'ed-modal-card' }, [
        el('div', { class: 'ed-modal-card__main' }, [
          el('div', { class: 'ed-modal-card__title', text: `${idx + 1}. ${lnk.label || lnk.domain || 'Link'}` }),
          el('div', { class: 'ed-modal-card__url', text: lnk.url }),
        ]),
        el('div', { class: 'ed-modal-card__actions' }, [
          el('button', {
            type: 'button',
            class: 'btn btn--xs',
            text: 'Copy URL',
            onclick: () => copyText(lnk.url, 'Copied URL'),
          }),
          el('a', {
            class: 'btn btn--xs btn--primary',
            href: lnk.url,
            target: '_blank',
            rel: 'noopener noreferrer',
            text: 'Open ↗',
          }),
        ]),
      ]),
    ),
  });
}

function openEntitiesPopup(item, entities) {
  const copyAll = entities.map((e) => `${e.label}: ${e.value}`).join('\n');
  openDetailPopup({
    eyebrow: `${entities.length} Extracted Item${entities.length === 1 ? '' : 's'}`,
    title: item.subject,
    subtitle: `IDs, Documents, Bank & Credentials · ${item.senderName} (${item.organisation})`,
    copyTextStr: copyAll,
    bodyNodes: entities.map((ent) =>
      el('div', { class: 'ed-modal-card' }, [
        el('div', { class: 'ed-modal-card__main' }, [
          el('span', { class: `ed-entity-pill ed-entity-pill--${ent.kind}` }, [
            el('span', { class: 'ed-entity-pill__k', text: ent.label }),
            el('span', { class: 'ed-entity-pill__v', text: ent.value }),
          ]),
        ]),
        el('div', { class: 'ed-modal-card__actions' }, [
          el('button', {
            type: 'button',
            class: 'btn btn--xs btn--primary',
            text: 'Copy',
            onclick: () => copyText(ent.value, `Copied ${ent.label}: ${ent.value}`),
          }),
        ]),
      ]),
    ),
  });
}

function openRepliesPopup(item) {
  const copyAll = item.replies.map((r, i) => `Reply #${i + 1} (${formatDateTime(r.sentAt)}):\n${r.bodyText}`).join('\n\n');
  openDetailPopup({
    eyebrow: `${item.repliesCount} Sent Repl${item.repliesCount === 1 ? 'y' : 'ies'}`,
    title: item.subject,
    subtitle: `Thread with ${item.senderName} <${item.senderEmail}>`,
    copyTextStr: copyAll,
    bodyNodes: item.replies.map((rep, idx) =>
      el('div', { class: 'ed-reply-card' }, [
        el('div', { class: 'ed-reply-card__head' }, [
          el('strong', { text: `Reply #${idx + 1} · From ${rep.fromEmail || 'You'}` }),
          el('span', { text: `${formatDateTime(rep.sentAt)} · To: ${rep.toText || '—'}${rep.ccText ? ` · CC: ${rep.ccText}` : ''}` }),
        ]),
        el('div', { class: 'ed-reply-card__body', text: rep.bodyText || rep.preview || '(No text content)' }),
      ]),
    ),
  });
}

function renderTable() {
  const rows = getFilteredItems();
  ui.tableCount.textContent = `${rows.length.toLocaleString()} email${rows.length === 1 ? '' : 's'}`;

  if (state.selectedOrg) {
    const orgMatch = state.items.find((x) => x.domain === state.selectedOrg);
    ui.activeOrgPill.textContent = `Org: ${orgMatch?.organisation || state.selectedOrg} ×`;
    ui.activeOrgPill.hidden = false;
  } else {
    ui.activeOrgPill.hidden = true;
  }

  const visibleSet = new Set(state.visibleColumnIds);
  const activeCols = TABLE_COLUMNS.filter((c) => visibleSet.has(c.id));
  const hasRows = rows.length > 0;
  const hasVisibleCols = hasRows && activeCols.length > 0;

  ui.emptyState.hidden = hasVisibleCols;
  ui.tableWrap.hidden = !hasVisibleCols;
  if (ui.mobileInbox) ui.mobileInbox.hidden = !hasVisibleCols;
  if (!hasVisibleCols) {
    ui.thead?.replaceChildren();
    ui.tbody?.replaceChildren();
    ui.mobileInbox?.replaceChildren();
    return;
  }

  ui.thead?.replaceChildren(el('tr', {}, activeCols.map((c) => el('th', { text: c.label }))));

  const frag = document.createDocumentFragment();
  for (const item of rows) {
    const flashed = state.flashThreadIds.has(item.threadId);
    const color = orgColor(item.organisation);
    const { links, entities } = getEmailInsights(item);

    const cellBuilders = {
      status: () => el('td', {}, [
        el('span', { class: `ed-status-pill ${item.isUnread ? 'ed-status-pill--unread' : 'ed-status-pill--read'}` }, [
          el('span', { class: 'ed-status-dot' }),
          el('span', { text: item.isUnread ? 'Unread' : 'Read' }),
        ]),
      ]),
      sender: () => el('td', { class: 'ed-sender-cell' }, [
        el('div', { class: 'ed-sender-name', text: item.senderName }),
        el('div', { class: 'ed-sender-email', text: item.senderEmail || '—' }),
        el('span', { class: 'ed-org-badge' }, [
          el('span', { class: 'ed-org-dot', style: `background: ${color}` }),
          el('span', { text: item.organisation }),
        ]),
      ]),
      to: () => el('td', { class: 'ed-addr-cell', text: item.toText || '—' }),
      cc: () => el('td', { class: 'ed-addr-cell', text: item.ccText || '—' }),
      subject: () => el('td', { class: 'ed-subject-cell', text: item.subject }),
      time: () => el('td', { class: 'ed-time-cell' }, [
        el('span', { text: formatDateTime(item.receivedAt) }),
        el('span', { class: 'ed-time-rel', text: formatRelative(item.receivedAt) }),
      ]),
      body: () => el('td', { class: 'ed-preview-cell' }, [
        el('div', { class: 'ed-cell-head' }, [
          el('span', { class: 'hint', text: `${(item.bodyText || '').length.toLocaleString()} chars` }),
          createPopupIconButton('Open full email preview', () => openDrawer(item)),
        ]),
        el('div', { text: item.bodyPreview || '—' }),
      ]),
      links: () => {
        const previewLinks = links.slice(0, 3);
        const hiddenCount = Math.max(0, links.length - previewLinks.length);
        return el('td', { class: 'ed-links-cell' }, [
          el('div', { class: 'ed-cell-head' }, [
            el('span', { class: 'ed-links-count', text: `${links.length} Link${links.length === 1 ? '' : 's'}` }),
            links.length ? createPopupIconButton(`View all ${links.length} links in big popup`, () => openLinksPopup(item, links)) : null,
          ]),
          links.length
            ? el('div', { class: 'ed-links-list' }, [
                ...previewLinks.map((lnk) =>
                  el('a', {
                    class: 'ed-link-pill',
                    href: lnk.url,
                    target: '_blank',
                    rel: 'noopener noreferrer',
                    title: lnk.url,
                    text: `${lnk.domain || 'link'} · ${lnk.label}`,
                    onclick: (e) => e.stopPropagation(),
                  }),
                ),
                hiddenCount > 0
                  ? el('button', {
                      type: 'button',
                      class: 'ed-more-btn',
                      text: `+${hiddenCount} more · View Popup`,
                      onclick: (e) => {
                        e.stopPropagation();
                        openLinksPopup(item, links);
                      },
                    })
                  : null,
              ])
            : el('span', { class: 'ed-muted', text: 'No links' }),
        ]);
      },
      entities: () => {
        const previewEnts = entities.slice(0, 4);
        const hiddenEnts = Math.max(0, entities.length - previewEnts.length);
        return el('td', { class: 'ed-entities-cell' }, [
          entities.length
            ? el('div', { class: 'ed-cell-head' }, [
                el('span', { class: 'badge', text: `${entities.length} Found` }),
                createPopupIconButton(`View all ${entities.length} extracted details in big popup`, () => openEntitiesPopup(item, entities)),
              ])
            : null,
          entities.length
            ? el('div', { class: 'ed-entities-list' }, [
                ...previewEnts.map((ent) =>
                  el('button', {
                    type: 'button',
                    class: `ed-entity-pill ed-entity-pill--${ent.kind}`,
                    title: `Click to copy ${ent.label}: ${ent.value}`,
                    onclick: (e) => {
                      e.stopPropagation();
                      copyText(ent.value, `Copied ${ent.label}: ${ent.value}`);
                    },
                  }, [
                    el('span', { class: 'ed-entity-pill__k', text: ent.label }),
                    el('span', { class: 'ed-entity-pill__v', text: ent.value }),
                  ]),
                ),
                hiddenEnts > 0
                  ? el('button', {
                      type: 'button',
                      class: 'ed-more-btn',
                      text: `+${hiddenEnts} more · View Popup`,
                      onclick: (e) => {
                        e.stopPropagation();
                        openEntitiesPopup(item, entities);
                      },
                    })
                  : null,
              ])
            : el('span', { class: 'ed-muted', text: 'None detected' }),
        ]);
      },
      attachments: () => el('td', { class: 'ed-attach-cell' }, [
        item.attachments.length
          ? el('div', { class: 'ed-attach-list' }, item.attachments.map((att) =>
              el('span', {
                class: 'ed-attach-chip',
                title: `${att.filename}${att.size ? ` (${formatBytes(att.size)})` : ''}`,
                text: `${att.filename}${att.size ? ` · ${formatBytes(att.size)}` : ''}`,
              }),
            ))
          : el('span', { class: 'ed-muted', text: 'None' }),
      ]),
      replies: () => el('td', {}, [
        el('span', {
          class: `ed-reply-badge ${item.repliesCount > 0 ? 'ed-reply-badge--yes' : 'ed-reply-badge--no'}`,
          text: item.repliesCount > 0 ? `${item.repliesCount} Repl${item.repliesCount === 1 ? 'y' : 'ies'}` : '0 Replies',
        }),
      ]),
      replyContext: () => {
        const latestReply = item.replies[item.replies.length - 1];
        return el('td', { class: 'ed-reply-context-cell' }, [
          latestReply
            ? el('div', { class: 'ed-reply-snippet' }, [
                el('div', { class: 'ed-cell-head' }, [
                  el('span', {
                    class: 'ed-reply-meta',
                    text: `${formatDateTime(latestReply.sentAt)}${item.repliesCount > 1 ? ` · +${item.repliesCount - 1} earlier` : ''}`,
                  }),
                  createPopupIconButton('View all reply context in big popup', () => openRepliesPopup(item)),
                ]),
                el('div', { text: item.replyContextPreview || 'Sent reply' }),
              ])
            : el('span', { class: 'ed-muted', text: 'No reply sent yet' }),
        ]);
      },
      action: () => el('td', { class: 'ed-actions-cell' }, [
        el('div', { class: 'ed-row-actions' }, [
          createPopupIconButton('Open full email popup preview', () => openDrawer(item)),
          el('button', {
            type: 'button',
            class: 'btn btn--xs',
            title: 'Download email as HTML',
            text: 'HTML',
            onclick: (e) => {
              e.stopPropagation();
              downloadEmailHtml(item);
            },
          }),
          el('button', {
            type: 'button',
            class: 'btn btn--xs btn--primary',
            title: 'Export this email row to Excel (.xlsx)',
            text: 'Excel',
            onclick: (e) => {
              e.stopPropagation();
              exportRowsToXlsx([item], `${slugifyFilename(`${item.organisation}-${item.subject}`)}.xlsx`);
            },
          }),
        ]),
      ]),
    };

    const tr = el('tr', {
      class: `${item.isUnread ? 'is-unread' : ''}${flashed ? ' is-new-flash' : ''}`.trim(),
      onclick: () => openDrawer(item),
    }, activeCols.map((c) => cellBuilders[c.id]()));

    frag.appendChild(tr);
  }
  state.flashThreadIds.clear();
  ui.tbody.replaceChildren(frag);
  renderMobileInboxCards(rows);
}

function renderMobileInboxCards(rows) {
  if (!ui.mobileInbox) return;
  const frag = document.createDocumentFragment();
  for (const item of rows) {
    const color = orgColor(item.organisation);
    const { links, entities } = getEmailInsights(item);
    frag.appendChild(el('button', {
      type: 'button',
      class: `ed-m-mail${item.isUnread ? ' is-unread' : ''}`,
      onclick: () => openDrawer(item),
    }, [
      el('div', { class: 'ed-m-mail__avatar', style: `background: ${color}`, text: getInitials(item.senderName, item.senderEmail) }),
      el('div', { class: 'ed-m-mail__main' }, [
        el('div', { class: 'ed-m-mail__top' }, [
          el('span', { class: 'ed-m-mail__sender', text: item.senderName || item.senderEmail || 'Unknown' }),
          el('span', { class: 'ed-m-mail__time', text: formatRelative(item.receivedAt) }),
        ]),
        el('div', { class: 'ed-m-mail__subject', text: item.subject || '(No Subject)' }),
        el('div', { class: 'ed-m-mail__snippet', text: item.bodyPreview || '—' }),
        el('div', { class: 'ed-m-mail__chips' }, [
          el('span', { class: `ed-status-pill ${item.isUnread ? 'ed-status-pill--unread' : 'ed-status-pill--read'}`, text: item.isUnread ? 'Unread' : 'Read' }),
          el('span', { class: 'ed-org-badge', text: item.organisation }),
          item.repliesCount > 0 ? el('span', { class: 'ed-reply-badge ed-reply-badge--yes', text: `${item.repliesCount} Repl${item.repliesCount === 1 ? 'y' : 'ies'}` }) : null,
          item.attachments.length ? el('span', { class: 'badge', text: `${item.attachments.length} File${item.attachments.length === 1 ? '' : 's'}` }) : null,
          links.length ? el('span', { class: 'ed-links-count', text: `${links.length} Link${links.length === 1 ? '' : 's'}` }) : null,
          entities.length ? el('span', { class: 'badge', text: `${entities.length} IDs` }) : null,
        ]),
      ]),
    ]));
  }
  ui.mobileInbox.replaceChildren(frag);
}

function renderAll() {
  renderKpis();
  renderVisualAnalytics();
  renderOrganisations();
  renderLiveFeed();
  renderTable();
  updateSyncStatusText();
}

function getInitials(name, email) {
  const src = String(name || email || '?').trim();
  const parts = src.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

function sanitizeEmailHtml(rawHtml, cidMap = new Map()) {
  let html = String(rawHtml || '').trim();
  if (!html) return '';

  if (cidMap.size) {
    html = html.replace(/cid:([^"'\s)>]+)/gi, (full, cidKey) => {
      const cleanKey = cidKey.replace(/^<|>$/g, '');
      return cidMap.get(cleanKey) || cidMap.get(cidKey) || full;
    });
  }

  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script, iframe, frame, frameset, object, embed, applet, base, meta[http-equiv="refresh"], link[rel="import"]').forEach((node) => node.remove());

  for (const node of doc.querySelectorAll('*')) {
    for (const attr of Array.from(node.attributes)) {
      const attrName = attr.name.toLowerCase();
      const attrVal = String(attr.value || '').trim();
      if (attrName.startsWith('on')) {
        node.removeAttribute(attr.name);
        continue;
      }
      if (['href', 'src', 'action', 'formaction', 'poster'].includes(attrName)) {
        if (/^(javascript|vbscript|data:text\/html)/i.test(attrVal.replace(/\s+/g, ''))) {
          node.removeAttribute(attr.name);
        }
      }
    }
    if (node.tagName === 'A' && node.hasAttribute('href')) {
      node.setAttribute('target', '_blank');
      node.setAttribute('rel', 'noopener noreferrer');
    }
  }

  const headStyles = Array.from(doc.head?.querySelectorAll('style, link[rel="stylesheet"]') || [])
    .map((n) => n.outerHTML)
    .join('\n');
  const bodyStyle = doc.body?.getAttribute('style') || '';
  const bodyBg = doc.body?.getAttribute('bgcolor') || '';
  const bodyInner = doc.body?.innerHTML || '';

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    html, body {
      margin: 0;
      padding: 0;
      background: ${bodyBg || '#ffffff'};
      color: #111827;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      line-height: 1.5;
      overflow-wrap: anywhere;
    }
    img { max-width: 100%; height: auto; }
    table { max-width: 100%; }
  </style>
  ${headStyles}
</head>
<body${bodyStyle ? ` style="${bodyStyle.replace(/"/g, '&quot;')}"` : ''}>
  ${bodyInner}
</body>
</html>`;
}

function cleanupFrameMeasurements() {
  for (const fn of state.frameCleanups) {
    try { fn(); } catch {}
  }
  state.frameCleanups = [];
}

function measureAndSyncFrameHeight(iframeEl, sanitizedDoc, minH = 240) {
  if (!iframeEl || !sanitizedDoc) return;
  if (!state.fullHeightPreview) {
    iframeEl.classList.remove('is-full-height');
    iframeEl.style.height = '';
    return;
  }
  iframeEl.classList.add('is-full-height');

  const host = document.createElement('div');
  host.className = 'ed-mail-measure-host';
  const targetWidth = Math.max(320, iframeEl.parentElement?.clientWidth || (state.drawerExpanded ? 1080 : 760));
  host.style.width = `${targetWidth}px`;

  const shadow = host.attachShadow({ mode: 'open' });
  const parsed = new DOMParser().parseFromString(sanitizedDoc, 'text/html');
  const stylesHtml = Array.from(parsed.head?.querySelectorAll('style') || [])
    .map((s) => s.textContent.replace(/(^|[},;\s])(html|body)(?=[\s,{:.])/gi, '$1.ed-measure-root'))
    .join('\n');

  const styleEl = document.createElement('style');
  styleEl.textContent = `:host { display: block; width: 100%; } .ed-measure-root { display: block; width: 100%; overflow: hidden; } ${stylesHtml}`;

  const root = document.createElement('div');
  root.className = 'ed-measure-root';
  const bodyStyle = parsed.body?.getAttribute('style') || '';
  if (bodyStyle) root.setAttribute('style', bodyStyle);
  root.innerHTML = parsed.body?.innerHTML || '';

  shadow.append(styleEl, root);
  document.body.append(host);

  const syncHeight = () => {
    if (!state.fullHeightPreview || !host.isConnected) return;
    const w = iframeEl.parentElement?.clientWidth;
    if (w && w > 200) host.style.width = `${w}px`;
    const measured = Math.max(minH, Math.ceil(Math.max(root.scrollHeight, root.getBoundingClientRect().height)) + 28);
    iframeEl.style.height = `${measured}px`;
  };

  syncHeight();
  const rafId = requestAnimationFrame(syncHeight);
  const timerId = setTimeout(syncHeight, 180);

  let ro = null;
  if (typeof ResizeObserver === 'function') {
    ro = new ResizeObserver(syncHeight);
    ro.observe(root);
  }
  const onImgLoad = () => syncHeight();
  shadow.addEventListener('load', onImgLoad, true);

  state.frameCleanups.push(() => {
    cancelAnimationFrame(rafId);
    clearTimeout(timerId);
    ro?.disconnect();
    shadow.removeEventListener('load', onImgLoad, true);
    host.remove();
  });
}

function applyHeightMode() {
  const full = Boolean(state.fullHeightPreview);
  if (ui.heightToggleBtn) {
    ui.heightToggleBtn.classList.toggle('is-active', full);
    ui.heightToggleBtn.textContent = full ? 'Full Height' : 'Scroll Box';
  }
  cleanupFrameMeasurements();
  if (ui.drawerMailFrame) {
    if (full && ui.drawerMailFrame.srcdoc) {
      measureAndSyncFrameHeight(ui.drawerMailFrame, ui.drawerMailFrame.srcdoc, 260);
    } else {
      ui.drawerMailFrame.classList.remove('is-full-height');
      ui.drawerMailFrame.style.height = '';
    }
  }
  for (const repFrame of ui.drawerReplies?.querySelectorAll('.ed-reply-card__frame') || []) {
    if (full && repFrame.srcdoc) {
      measureAndSyncFrameHeight(repFrame, repFrame.srcdoc, 140);
    } else {
      repFrame.classList.remove('is-full-height');
      repFrame.style.height = '';
    }
  }
}

function applyDrawerViewMode(item) {
  const hasHtml = Boolean(item?.bodyHtml && item.bodyHtml.trim());
  const useRich = hasHtml && state.drawerViewMode === 'rich';
  if (ui.viewRichBtn) {
    ui.viewRichBtn.disabled = !hasHtml;
    ui.viewRichBtn.classList.toggle('is-active', useRich);
    ui.viewRichBtn.setAttribute('aria-selected', String(useRich));
  }
  if (ui.viewPlainBtn) {
    ui.viewPlainBtn.classList.toggle('is-active', !useRich);
    ui.viewPlainBtn.setAttribute('aria-selected', String(!useRich));
  }
  if (ui.heightToggleBtn) ui.heightToggleBtn.hidden = !useRich;
  if (ui.mailCanvas) ui.mailCanvas.hidden = !useRich;
  if (ui.drawerMailBody) ui.drawerMailBody.hidden = useRich;
}

function openDrawer(item) {
  cleanupFrameMeasurements();
  state.openThreadId = item.threadId;
  const hasHtml = Boolean(item.bodyHtml && item.bodyHtml.trim());
  state.drawerViewMode = hasHtml ? 'rich' : 'plain';

  ui.drawerOrg.textContent = `${item.organisation} (${item.domain})`;
  ui.drawerStatus.textContent = item.isUnread ? 'Unread' : 'Read';
  ui.drawerRepliesBadge.textContent = `${item.repliesCount} Repl${item.repliesCount === 1 ? 'y' : 'ies'} Sent`;
  if (ui.drawerAvatar) {
    ui.drawerAvatar.textContent = getInitials(item.senderName, item.senderEmail);
    ui.drawerAvatar.style.background = orgColor(item.organisation);
  }
  ui.drawerSubject.textContent = item.subject;
  if (ui.drawerSenderSub) {
    ui.drawerSenderSub.textContent = `${item.senderName}${item.senderEmail ? ` <${item.senderEmail}>` : ''} · ${formatDateTime(item.receivedAt)} (${formatRelative(item.receivedAt)})`;
  }

  const metaPairs = [
    ['From', `${item.senderName} <${item.senderEmail}>`],
    ['To', item.toText || '—'],
    ['CC', item.ccText || '—'],
    ['Received', `${formatDateTime(item.receivedAt)} (${formatRelative(item.receivedAt)})`],
  ];
  ui.drawerMeta.replaceChildren(...metaPairs.flatMap(([k, v]) => [
    el('span', { class: 'ed-drawer__meta-k', text: k }),
    el('span', { class: 'ed-drawer__meta-v', text: v }),
  ]));

  if (item.attachments.length) {
    ui.drawerAttachSec.hidden = false;
    ui.drawerAttachList.replaceChildren(...item.attachments.map((att) => {
      const canDownload = state.mode === 'gmail' && att.attachmentId && att.messageId;
      return el('button', {
        type: 'button',
        class: 'btn btn--sm',
        text: `${att.filename}${att.size ? ` (${formatBytes(att.size)})` : ''}${canDownload ? ' ↓' : ''}`,
        onclick: async () => {
          if (!canDownload) {
            toast(`Demo attachment: ${att.filename}`);
            return;
          }
          try {
            toast(`Downloading ${att.filename}…`);
            await downloadGmailAttachment(att.messageId, att.attachmentId, att.filename, att.mimeType);
          } catch (err) {
            toast(err?.message || 'Could not download attachment.');
          }
        },
      });
    }));
  } else {
    ui.drawerAttachSec.hidden = true;
    ui.drawerAttachList.replaceChildren();
  }

  const { links, entities } = getEmailInsights(item);
  if (ui.drawerEntitiesSec) {
    const hasInsights = links.length > 0 || entities.length > 0;
    ui.drawerEntitiesSec.hidden = !hasInsights;
    if (ui.drawerLinksWrap && ui.drawerLinksList) {
      ui.drawerLinksWrap.hidden = links.length === 0;
      ui.drawerLinksList.replaceChildren(...links.map((lnk) =>
        el('a', {
          class: 'ed-link-pill',
          href: lnk.url,
          target: '_blank',
          rel: 'noopener noreferrer',
          title: lnk.url,
          text: `${lnk.domain || 'link'} · ${lnk.label}`,
        }),
      ));
    }
    if (ui.drawerEntsWrap && ui.drawerEntitiesList) {
      ui.drawerEntsWrap.hidden = entities.length === 0;
      ui.drawerEntitiesList.replaceChildren(...entities.map((ent) =>
        el('button', {
          type: 'button',
          class: `ed-entity-pill ed-entity-pill--${ent.kind}`,
          title: `Click to copy ${ent.label}: ${ent.value}`,
          onclick: () => copyText(ent.value, `Copied ${ent.label}: ${ent.value}`),
        }, [
          el('span', { class: 'ed-entity-pill__k', text: ent.label }),
          el('span', { class: 'ed-entity-pill__v', text: ent.value }),
        ]),
      ));
    }
  }

  ui.drawerMailBody.textContent = item.bodyText || '(Empty message body)';
  if (hasHtml && ui.drawerMailFrame) {
    const cleanDoc = sanitizeEmailHtml(item.bodyHtml);
    ui.drawerMailFrame.srcdoc = cleanDoc;
    if (state.mode === 'gmail' && item.inlineImages?.length) {
      const currentTid = item.threadId;
      resolveGmailInlineImages(item.inlineImages).then((cidMap) => {
        if (state.openThreadId === currentTid && cidMap.size && ui.drawerMailFrame) {
          ui.drawerMailFrame.srcdoc = sanitizeEmailHtml(item.bodyHtml, cidMap);
          applyHeightMode();
        }
      });
    }
  } else if (ui.drawerMailFrame) {
    ui.drawerMailFrame.srcdoc = '';
  }
  applyDrawerViewMode(item);

  if (item.replies.length) {
    ui.drawerReplies.replaceChildren(...item.replies.map((rep, idx) => {
      const cardNodes = [
        el('div', { class: 'ed-reply-card__head' }, [
          el('strong', { text: `Reply #${idx + 1} · From ${rep.fromEmail || 'You'}` }),
          el('span', { text: `${formatDateTime(rep.sentAt)} · To: ${rep.toText || '—'}${rep.ccText ? ` · CC: ${rep.ccText}` : ''}` }),
        ]),
      ];
      if (rep.bodyHtml && rep.bodyHtml.trim()) {
        const repFrame = el('iframe', {
          class: 'ed-reply-card__frame',
          sandbox: 'allow-popups allow-popups-to-escape-sandbox',
          title: `Reply #${idx + 1} preview`,
        });
        repFrame.srcdoc = sanitizeEmailHtml(rep.bodyHtml);
        cardNodes.push(repFrame);
      } else {
        cardNodes.push(el('div', { class: 'ed-reply-card__body', text: rep.bodyText || rep.preview || '(No text content)' }));
      }
      return el('div', { class: 'ed-reply-card' }, cardNodes);
    }));
  } else {
    ui.drawerReplies.replaceChildren(el('p', { class: 'hint', text: 'No replies have been sent on this email thread yet.' }));
  }

  ui.drawerBackdrop.hidden = false;
  ui.drawer.hidden = false;
  ui.drawer.setAttribute('aria-hidden', 'false');
  applyHeightMode();
}

function closeDrawer() {
  cleanupFrameMeasurements();
  state.openThreadId = null;
  ui.drawerBackdrop.hidden = true;
  ui.drawer.hidden = true;
  ui.drawer.setAttribute('aria-hidden', 'true');
}

async function loadFullGmailSnapshot({ showToast = true } = {}) {
  if (state.syncing) return;
  state.syncing = true;
  showError('');
  updateSyncStatusText();
  try {
    const maxThreads = Number(ui.limitSelect?.value || 50);
    const snap = await fetchGmailInboxSnapshot({ maxThreads, query: 'in:inbox', existingItems: state.items });
    state.mode = 'gmail';
    state.items = snap.items;
    state.historyId = snap.historyId;
    state.mailboxTotals = snap.inboxLabel || snap.profile;
    state.lastSyncedAt = Date.now();
    state.selectedOrg = '';
    saveGmailInboxCache({
      email: snap.profile?.emailAddress || '',
      historyId: state.historyId,
      mailboxTotals: state.mailboxTotals,
      lastSyncedAt: state.lastSyncedAt,
      items: state.items,
    });
    addFeedEvent(
      `Gmail Synced · ${snap.profile?.emailAddress || ''}`,
      `Loaded ${snap.items.length} inbox threads (${snap.items.filter((x) => x.isUnread).length} unread)`,
    );
    updateHeaderControls();
    renderAll();
    restartLiveTimer();
    if (snap.partialQuotaError) {
      toast('Gmail rate limit reached — showing loaded & cached threads');
    } else if (showToast) {
      toast(`Synced ${snap.items.length} Gmail threads`);
    }
  } catch (err) {
    const msg = err?.message || 'Failed to sync Gmail inbox.';
    showError(msg);
    toast(msg);
    updateHeaderControls();
    if (err?.status === 401 || err?.code === 'AUTH_REQUIRED') stopLiveTimer();
  } finally {
    state.syncing = false;
    updateSyncStatusText();
  }
}

async function runIncrementalGmailSync({ manual = false } = {}) {
  if (state.syncing || state.mode !== 'gmail' || !getGmailAuthState().connected) return;
  state.syncing = true;
  updateSyncStatusText();
  try {
    const auth = getGmailAuthState();
    const res = await syncGmailHistory({ startHistoryId: state.historyId, myEmail: auth.email });
    if (res.needsFullRefresh) {
      state.syncing = false;
      await loadFullGmailSnapshot({ showToast: manual });
      return;
    }

    state.historyId = res.historyId || state.historyId;
    state.lastSyncedAt = Date.now();

    let changeCount = 0;
    if (res.removedThreadIds?.length) {
      const remSet = new Set(res.removedThreadIds);
      state.items = state.items.filter((x) => !remSet.has(x.threadId));
      changeCount += res.removedThreadIds.length;
    }

    for (const updated of res.updatedItems || []) {
      const idx = state.items.findIndex((x) => x.threadId === updated.threadId);
      state.flashThreadIds.add(updated.threadId);
      if (idx === -1) {
        state.items.unshift(updated);
        addFeedEvent(`New Email · ${updated.organisation}`, `${updated.senderName}: ${updated.subject}`, updated.threadId);
      } else {
        const prev = state.items[idx];
        state.items[idx] = updated;
        if (updated.repliesCount > prev.repliesCount) {
          addFeedEvent(`New Reply (${updated.repliesCount})`, `${updated.subject} → "${updated.replyContextPreview.slice(0, 70)}…"`, updated.threadId);
        } else if (updated.isUnread !== prev.isUnread) {
          addFeedEvent(updated.isUnread ? 'Marked Unread' : 'Marked Read', `${updated.senderName}: ${updated.subject}`, updated.threadId);
        } else {
          addFeedEvent(`Thread Updated · ${updated.organisation}`, updated.subject, updated.threadId);
        }
      }
      changeCount++;
    }

    if (changeCount > 0) {
      state.items.sort((a, b) => b.receivedAt - a.receivedAt);
      saveGmailInboxCache({
        email: auth.email || '',
        historyId: state.historyId,
        mailboxTotals: state.mailboxTotals,
        lastSyncedAt: state.lastSyncedAt,
        items: state.items,
      });
      renderAll();
      if (state.openThreadId) {
        const active = state.items.find((x) => x.threadId === state.openThreadId);
        if (active) openDrawer(active);
      }
      toast(`${changeCount} live Gmail update${changeCount === 1 ? '' : 's'} synced`);
    } else {
      if (manual) toast('Gmail inbox is up to date');
    }
  } catch (err) {
    if (err?.status === 401 || err?.code === 'AUTH_REQUIRED') {
      stopLiveTimer();
      updateHeaderControls();
      showError('Gmail access token expired — showing cached inbox. Click "Sync Now" to refresh or "Disconnect Gmail" to switch back.');
    } else if (manual) {
      const msg = err?.message || 'Live sync failed.';
      showError(msg);
      toast(msg);
    }
  } finally {
    state.syncing = false;
    updateSyncStatusText();
  }
}

function stopLiveTimer() {
  if (state.timerId) { clearInterval(state.timerId); state.timerId = null; }
  if (state.countdownId) { clearInterval(state.countdownId); state.countdownId = null; }
  state.nextTickAt = 0;
}

function restartLiveTimer() {
  stopLiveTimer();
  const enabled = Boolean(ui.autoSyncCheck?.checked);
  updateHeaderControls();
  if (!enabled) return;

  const intervalMs = Math.max(5, Number(ui.syncIntervalSelect?.value || 15)) * 1000;
  state.nextTickAt = Date.now() + intervalMs;

  state.timerId = setInterval(async () => {
    if (document.hidden) {
      state.nextTickAt = Date.now() + intervalMs;
      return;
    }
    if (state.mode === 'gmail' && getGmailAuthState().connected) {
      await runIncrementalGmailSync({ manual: false });
    } else if (state.mode === 'demo') {
      simulateDemoLiveEvent();
    }
    state.nextTickAt = Date.now() + intervalMs;
  }, intervalMs);

  state.countdownId = setInterval(updateSyncStatusText, 1000);
}

ui.gmailAuthBtn?.addEventListener('click', async () => {
  const auth = getGmailAuthState();
  if (auth.connected || auth.hasSession) {
    disconnectGmail();
    showError('');
    loadDemoInbox({ silent: true });
    toast('Disconnected Gmail · Demo Inbox enabled');
    return;
  }
  try {
    ui.gmailAuthBtn.disabled = true;
    showError('');
    await connectGmail({ forcePrompt: true });
    toast('Gmail connected — loading inbox…');
    await loadFullGmailSnapshot({ showToast: true });
  } catch (err) {
    const msg = err?.message || 'Gmail sign-in was cancelled.';
    showError(msg);
    toast(msg);
  } finally {
    updateHeaderControls();
  }
});

ui.demoBtn?.addEventListener('click', () => {
  if (getGmailAuthState().hasSession) {
    toast('Disconnect Gmail first to load Demo Inbox');
    return;
  }
  loadDemoInbox();
});
ui.simulateBtn?.addEventListener('click', simulateDemoLiveEvent);

ui.syncNowBtn?.addEventListener('click', async () => {
  const auth = getGmailAuthState();
  if (state.mode === 'gmail' && auth.connected) {
    await runIncrementalGmailSync({ manual: true });
    restartLiveTimer();
  } else if (state.mode === 'gmail' && auth.needsRefresh) {
    try {
      ui.syncNowBtn.disabled = true;
      showError('');
      await connectGmail({ forcePrompt: false });
      toast('Gmail refreshed — syncing latest emails…');
      await loadFullGmailSnapshot({ showToast: true });
    } catch (err) {
      const msg = err?.message || 'Could not refresh Gmail session.';
      showError(msg);
      toast(msg);
    } finally {
      if (ui.syncNowBtn) ui.syncNowBtn.disabled = false;
      updateHeaderControls();
    }
  } else {
    simulateDemoLiveEvent();
    restartLiveTimer();
  }
});

ui.autoSyncCheck?.addEventListener('change', restartLiveTimer);
ui.syncIntervalSelect?.addEventListener('change', restartLiveTimer);

ui.limitSelect?.addEventListener('change', () => {
  if (state.mode === 'gmail' && getGmailAuthState().connected) {
    loadFullGmailSnapshot({ showToast: true });
  }
});

ui.clearAllFiltersBtn?.addEventListener('click', () => {
  state.selectedOrg = '';
  state.selectedTimeBucketKey = '';
  state.selectedTimeBucketLabel = '';
  state.selectedIntelKey = '';
  state.readFilter = 'all';
  state.replyFilter = 'all';
  state.attachFilter = 'all';
  state.searchQuery = '';
  if (ui.readFilter) ui.readFilter.value = 'all';
  if (ui.replyFilter) ui.replyFilter.value = 'all';
  if (ui.attachFilter) ui.attachFilter.value = 'all';
  if (ui.searchInput) ui.searchInput.value = '';
  renderAll();
});

for (const btn of ui.timeModeBtns) {
  btn.addEventListener('click', () => {
    state.timeMode = btn.dataset.timeMode || 'auto';
    state.selectedTimeBucketKey = '';
    state.selectedTimeBucketLabel = '';
    renderAll();
  });
}

ui.orgModeChartBtn?.addEventListener('click', () => {
  state.orgViewMode = 'chart';
  renderOrganisations();
});
ui.orgModeListBtn?.addEventListener('click', () => {
  state.orgViewMode = 'list';
  renderOrganisations();
});

ui.orgSearch?.addEventListener('input', (e) => {
  state.orgSearchQuery = e.target.value;
  renderOrganisations();
});
ui.clearOrgBtn?.addEventListener('click', () => {
  state.selectedOrg = '';
  renderAll();
});
ui.activeOrgPill?.addEventListener('click', () => {
  state.selectedOrg = '';
  renderAll();
});

ui.searchInput?.addEventListener('input', (e) => {
  state.searchQuery = e.target.value;
  renderAll();
});
ui.readFilter?.addEventListener('change', (e) => {
  state.readFilter = e.target.value;
  renderAll();
});
ui.replyFilter?.addEventListener('change', (e) => {
  state.replyFilter = e.target.value;
  renderAll();
});
ui.attachFilter?.addEventListener('change', (e) => {
  state.attachFilter = e.target.value;
  renderAll();
});

for (const card of ui.kpiCards) {
  card.addEventListener('click', () => {
    const f = card.dataset.kpiFilter;
    state.readFilter = f === 'unread' ? 'unread' : f === 'read' ? 'read' : 'all';
    state.replyFilter = f === 'replied' ? 'replied' : 'all';
    state.attachFilter = f === 'attachments' ? 'with-files' : 'all';
    ui.readFilter.value = state.readFilter;
    ui.replyFilter.value = state.replyFilter;
    ui.attachFilter.value = state.attachFilter;
    renderAll();
  });
}

ui.exportCsvBtn?.addEventListener('click', () => exportRowsToCsv(getFilteredItems()));
ui.exportXlsxBtn?.addEventListener('click', () => exportRowsToXlsx(getFilteredItems()));
ui.tableExportCsvBtn?.addEventListener('click', () => {
  toggleEdActionsMenu(false);
  exportRowsToCsv(getFilteredItems());
});
ui.tableExportXlsxBtn?.addEventListener('click', () => {
  toggleEdActionsMenu(false);
  exportRowsToXlsx(getFilteredItems());
});

const toggleEdActionsMenu = (open) => {
  if (!ui.actionsWrap) return;
  const next = open !== undefined ? open : !ui.actionsWrap.classList.contains('is-open');
  ui.actionsWrap.classList.toggle('is-open', next);
  ui.actionsBtn?.setAttribute('aria-expanded', String(next));
};

ui.actionsBtn?.addEventListener('click', (e) => {
  e.stopPropagation();
  toggleEdActionsMenu();
});

document.addEventListener('pointerdown', (e) => {
  if (ui.actionsWrap?.classList.contains('is-open') && !ui.actionsWrap.contains(e.target)) {
    toggleEdActionsMenu(false);
  }
});

const toggleDrawerActionsMenu = (open) => {
  if (!ui.drawerActionsWrap) return;
  const next = open !== undefined ? open : !ui.drawerActionsWrap.classList.contains('is-open');
  ui.drawerActionsWrap.classList.toggle('is-open', next);
  ui.drawerActionsBtn?.setAttribute('aria-expanded', String(next));
};

ui.drawerActionsBtn?.addEventListener('click', (e) => {
  e.stopPropagation();
  toggleDrawerActionsMenu();
});

document.addEventListener('pointerdown', (e) => {
  if (ui.drawerActionsWrap?.classList.contains('is-open') && !ui.drawerActionsWrap.contains(e.target)) {
    toggleDrawerActionsMenu(false);
  }
});

ui.drawerDownloadHtml?.addEventListener('click', () => {
  toggleDrawerActionsMenu(false);
  const item = state.items.find((x) => x.threadId === state.openThreadId);
  if (item) downloadEmailHtml(item);
});
ui.drawerExportXlsx?.addEventListener('click', () => {
  toggleDrawerActionsMenu(false);
  const item = state.items.find((x) => x.threadId === state.openThreadId);
  if (item) exportRowsToXlsx([item], `${slugifyFilename(`${item.organisation}-${item.subject}`)}.xlsx`);
});

ui.drawerClose?.addEventListener('click', () => {
  toggleDrawerActionsMenu(false);
  closeDrawer();
});
ui.drawerBackdrop?.addEventListener('click', closeDrawer);
ui.modalClose?.addEventListener('click', closeDetailPopup);
ui.modalBackdrop?.addEventListener('click', closeDetailPopup);
ui.modalCopyAll?.addEventListener('click', () => {
  if (modalCopyText) copyText(modalCopyText, 'Copied all items');
});
ui.drawerExpand?.addEventListener('click', () => {
  state.drawerExpanded = !state.drawerExpanded;
  ui.drawer?.classList.toggle('is-expanded', state.drawerExpanded);
  if (ui.drawerExpand) ui.drawerExpand.textContent = state.drawerExpanded ? 'Compact' : 'Expand';
  if (state.openThreadId && state.fullHeightPreview) setTimeout(applyHeightMode, 200);
});
ui.heightToggleBtn?.addEventListener('click', () => {
  state.fullHeightPreview = !state.fullHeightPreview;
  applyHeightMode();
});
ui.viewRichBtn?.addEventListener('click', () => {
  const item = state.items.find((x) => x.threadId === state.openThreadId);
  if (!item?.bodyHtml) return;
  state.drawerViewMode = 'rich';
  applyDrawerViewMode(item);
  applyHeightMode();
});
ui.viewPlainBtn?.addEventListener('click', () => {
  const item = state.items.find((x) => x.threadId === state.openThreadId);
  if (!item) return;
  state.drawerViewMode = 'plain';
  applyDrawerViewMode(item);
});
window.addEventListener('resize', () => {
  if (state.openThreadId && state.fullHeightPreview) applyHeightMode();
}, { passive: true });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (ui.modal && !ui.modal.hidden) { closeDetailPopup(); return; }
    if (state.openThreadId) closeDrawer();
  }
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && ui.autoSyncCheck?.checked && state.mode === 'gmail' && getGmailAuthState().connected) {
    runIncrementalGmailSync({ manual: false });
  }
});

window.addEventListener('storage', (e) => {
  if (e.key !== GMAIL_SESSION_KEY) return;
  const auth = reloadGmailSessionFromStorage();
  if (!auth.hasSession && state.mode === 'gmail') {
    showError('');
    loadDemoInbox({ silent: true });
    toast('Gmail disconnected in another tab');
  } else if (auth.connected && state.mode !== 'gmail') {
    state.mode = 'gmail';
    updateHeaderControls();
    loadFullGmailSnapshot({ showToast: false });
  } else {
    updateHeaderControls();
  }
});

async function bootstrapDashboard() {
  const auth = getGmailAuthState();
  if (auth.hasSession) {
    state.mode = 'gmail';
    const cached = await loadGmailInboxCache();
    const hasCachedInbox = Boolean(
      cached &&
      Array.isArray(cached.items) &&
      cached.items.length > 0 &&
      (!cached.email || !auth.email || cached.email.toLowerCase() === auth.email.toLowerCase()),
    );
    if (hasCachedInbox) {
      state.items = cached.items;
      state.historyId = cached.historyId || '';
      state.mailboxTotals = cached.mailboxTotals || null;
      state.lastSyncedAt = cached.lastSyncedAt || Date.now();
      addFeedEvent(
        `Loaded Cached Gmail · ${cached.email || auth.email || ''}`,
        `${cached.items.length} threads restored from browser cache`,
      );
    }
    updateHeaderControls();
    renderAll();

    if (auth.connected) {
      if (hasCachedInbox && state.historyId) {
        restartLiveTimer();
        await runIncrementalGmailSync({ manual: false });
      } else {
        await loadFullGmailSnapshot({ showToast: false });
      }
    }
    return;
  }
  loadDemoInbox({ silent: true });
}

const emailPageEl = $('.page--email');
if (emailPageEl) emailPageEl.dataset.mobileView = 'cards';

enhanceSelect(ui.syncIntervalSelect, 'Refresh Interval');
enhanceSelect(ui.readFilter, 'Read Status');
enhanceSelect(ui.replyFilter, 'Reply Status');
enhanceSelect(ui.attachFilter, 'Attachment Filter');
enhanceSelect(ui.limitSelect, 'Fetch Limit');

ui.mobileViewSwitch?.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-ed-view]');
  if (!btn || !emailPageEl) return;
  emailPageEl.dataset.mobileView = btn.dataset.edView;
  for (const b of ui.mobileViewSwitch.querySelectorAll('[data-ed-view]')) {
    b.classList.toggle('is-active', b === btn);
  }
});

for (const dockBtn of document.querySelectorAll('.ed-mobile-dock [data-ed-jump]')) {
  dockBtn.addEventListener('click', () => {
    const target = document.getElementById(dockBtn.dataset.edJump);
    for (const b of document.querySelectorAll('.ed-mobile-dock [data-ed-jump]')) {
      b.classList.toggle('is-active', b === dockBtn);
    }
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

bootstrapDashboard();
