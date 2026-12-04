const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl(tag, attrs = {}, children = []) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v != null && v !== false) node.setAttribute(k, String(v));
  }
  for (const c of [].concat(children)) {
    if (c != null && c !== false) node.append(c);
  }
  return node;
}

function makeDiv(cls, text = '', children = []) {
  const d = document.createElement('div');
  if (cls) d.className = cls;
  if (text) d.textContent = text;
  for (const c of [].concat(children)) if (c) d.append(c);
  return d;
}

function buildRingSvg({ segments, centerValue, centerLabel, onSliceClick }) {
  const size = 132;
  const cx = 66;
  const cy = 66;
  const r = 46;
  const circ = 2 * Math.PI * r;
  const total = segments.reduce((s, seg) => s + seg.value, 0);

  const svg = svgEl('svg', {
    class: 'ed-ring-svg',
    viewBox: `0 0 ${size} ${size}`,
    role: 'img',
    'aria-label': `${centerLabel}: ${centerValue}`,
  });

  svg.appendChild(svgEl('circle', {
    cx, cy, r,
    fill: 'none',
    stroke: 'var(--bg-sunken)',
    'stroke-width': 15,
  }));

  if (total > 0) {
    let offset = 0;
    for (const seg of segments) {
      if (seg.value <= 0) continue;
      const len = (seg.value / total) * circ;
      const gap = segments.filter((s) => s.value > 0).length > 1 ? Math.min(2.5, len * 0.15) : 0;
      const arc = svgEl('circle', {
        class: `ed-ring-seg${seg.active ? ' is-active' : ''}`,
        cx, cy, r,
        fill: 'none',
        stroke: seg.color,
        'stroke-width': seg.active ? 18 : 15,
        'stroke-dasharray': `${Math.max(1, len - gap)} ${circ}`,
        'stroke-dashoffset': -offset,
        transform: `rotate(-90 ${cx} ${cy})`,
        style: onSliceClick ? 'cursor:pointer;' : null,
      }, [svgEl('title', {}, `${seg.label}: ${seg.value} (${Math.round((seg.value / total) * 100)}%)`)]);
      if (onSliceClick) {
        arc.addEventListener('click', () => onSliceClick(seg.key));
      }
      svg.appendChild(arc);
      offset += len;
    }
  }

  svg.appendChild(svgEl('text', {
    x: cx, y: cy - 2,
    'text-anchor': 'middle',
    class: 'ed-ring-val',
  }, String(centerValue)));

  svg.appendChild(svgEl('text', {
    x: cx, y: cy + 14,
    'text-anchor': 'middle',
    class: 'ed-ring-lbl',
  }, String(centerLabel)));

  return svg;
}

export function renderDonutCharts(mount, { items, readFilter, replyFilter, onFilterRead, onFilterReply }) {
  if (!mount) return;
  const total = items.length;
  const unread = items.filter((x) => x.isUnread).length;
  const read = total - unread;
  const replied = items.filter((x) => x.repliesCount > 0).length;
  const unreplied = total - replied;

  const readPct = total ? `${Math.round((read / total) * 100)}%` : '0%';
  const replyPct = total ? `${Math.round((replied / total) * 100)}%` : '0%';

  const makeLegend = (segs, clickFn) => makeDiv('ed-ring-legend', '', segs.map((s) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `ed-legend-item${s.active ? ' is-active' : ''}`;
    btn.onclick = () => clickFn(s.key);
    const dot = makeDiv('ed-legend-dot');
    dot.style.background = s.color;
    const lbl = makeDiv('ed-legend-lbl', s.label);
    const val = makeDiv('ed-legend-val', `${s.value} (${total ? Math.round((s.value / total) * 100) : 0}%)`);
    btn.append(dot, lbl, val);
    return btn;
  }));

  const readSegs = [
    { key: 'read', label: 'Read', value: read, color: '#10b981', active: readFilter === 'read' },
    { key: 'unread', label: 'Unread', value: unread, color: '#f59e0b', active: readFilter === 'unread' },
  ];
  const replySegs = [
    { key: 'replied', label: 'Replied', value: replied, color: '#0ea5e9', active: replyFilter === 'replied' },
    { key: 'unreplied', label: 'Pending', value: unreplied, color: '#64748b', active: replyFilter === 'unreplied' },
  ];

  const card1 = makeDiv('ed-ring-box', '', [
    makeDiv('ed-ring-box__title', 'Read vs Unread'),
    buildRingSvg({ segments: readSegs, centerValue: readPct, centerLabel: 'READ RATE', onSliceClick: onFilterRead }),
    makeLegend(readSegs, onFilterRead),
  ]);

  const card2 = makeDiv('ed-ring-box', '', [
    makeDiv('ed-ring-box__title', 'Reply Coverage'),
    buildRingSvg({ segments: replySegs, centerValue: replyPct, centerLabel: 'REPLIED', onSliceClick: onFilterReply }),
    makeLegend(replySegs, onFilterReply),
  ]);

  mount.replaceChildren(makeDiv('ed-donuts-wrap', '', [card1, card2]));
}

export function buildTimeBuckets(items, mode = 'auto') {
  if (!items.length) return { buckets: [], resolvedMode: 'day' };
  const dayKeys = new Set(items.map((x) => {
    const d = new Date(x.receivedAt);
    return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  }));
  const useHour = mode === 'hour' || (mode === 'auto' && dayKeys.size <= 2);

  const map = new Map();
  for (const item of items) {
    const d = new Date(item.receivedAt);
    if (Number.isNaN(d.getTime())) continue;
    let key, label, sortTs;
    if (useHour) {
      const hourDate = new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours());
      key = `${hourDate.getTime()}`;
      sortTs = hourDate.getTime();
      label = hourDate.toLocaleTimeString(undefined, { hour: 'numeric' });
      if (dayKeys.size > 1) {
        label = `${hourDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} ${label}`;
      }
    } else {
      const dayDate = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      key = `${dayDate.getTime()}`;
      sortTs = dayDate.getTime();
      label = dayDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    }
    let b = map.get(key);
    if (!b) {
      b = { key, label, sortTs, total: 0, read: 0, unread: 0, replied: 0 };
      map.set(key, b);
    }
    b.total++;
    if (item.isUnread) b.unread++;
    else b.read++;
    if (item.repliesCount > 0) b.replied++;
  }

  let buckets = Array.from(map.values()).sort((a, b) => a.sortTs - b.sortTs);
  if (buckets.length > 14) buckets = buckets.slice(-14);
  return { buckets, resolvedMode: useHour ? 'hour' : 'day' };
}

export function renderTimelineChart(mount, { items, timeMode = 'auto', selectedBucketKey = '', onSelectBucket }) {
  if (!mount) return;
  const { buckets } = buildTimeBuckets(items, timeMode);
  if (!buckets.length) {
    mount.replaceChildren(makeDiv('hint ed-chart-empty', 'No timeline data to visualize yet.'));
    return;
  }

  const W = 560;
  const H = 205;
  const padL = 34;
  const padR = 14;
  const padT = 18;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxVal = Math.max(1, ...buckets.map((b) => b.total));
  const yMax = maxVal <= 4 ? maxVal : Math.ceil(maxVal * 1.15);

  const svg = svgEl('svg', {
    class: 'ed-bar-svg',
    viewBox: `0 0 ${W} ${H}`,
    role: 'img',
    'aria-label': 'Email volume timeline chart',
  });

  // Gridlines + Y-axis labels
  const steps = 4;
  for (let i = 0; i <= steps; i++) {
    const val = Math.round((yMax / steps) * i);
    const y = padT + plotH - (val / yMax) * plotH;
    svg.appendChild(svgEl('line', {
      x1: padL, y1: y, x2: W - padR, y2: y,
      stroke: 'var(--border)',
      'stroke-dasharray': i === 0 ? null : '3 3',
    }));
    svg.appendChild(svgEl('text', {
      x: padL - 6, y: y + 3.5,
      'text-anchor': 'end',
      class: 'ed-axis-txt',
    }, String(val)));
  }

  const slotW = plotW / buckets.length;
  const barW = Math.min(34, Math.max(10, slotW * 0.56));
  const linePts = [];

  buckets.forEach((b, idx) => {
    const xCenter = padL + slotW * idx + slotW / 2;
    const x = xCenter - barW / 2;
    const readH = (b.read / yMax) * plotH;
    const unreadH = (b.unread / yMax) * plotH;
    const totalH = readH + unreadH;
    const yRead = padT + plotH - readH;
    const yUnread = yRead - unreadH;
    const isSel = selectedBucketKey === b.key;

    const g = svgEl('g', {
      class: `ed-col-group${isSel ? ' is-selected' : ''}`,
      style: 'cursor:pointer;',
    }, [
      svgEl('title', {}, `${b.label}\nTotal: ${b.total} · Read: ${b.read} · Unread: ${b.unread} · Replied: ${b.replied}`),
    ]);

    g.appendChild(svgEl('rect', {
      x: xCenter - slotW / 2,
      y: padT,
      width: slotW,
      height: plotH,
      fill: isSel ? 'var(--accent-soft)' : 'transparent',
      rx: 6,
    }));

    if (b.read > 0) {
      g.appendChild(svgEl('rect', {
        x, y: yRead, width: barW, height: Math.max(2, readH),
        fill: '#10b981',
        rx: b.unread === 0 ? 4 : 0,
      }));
    }
    if (b.unread > 0) {
      g.appendChild(svgEl('rect', {
        x, y: yUnread, width: barW, height: Math.max(2, unreadH),
        fill: '#f59e0b',
        rx: 4,
      }));
    }
    if (totalH > 0) {
      g.appendChild(svgEl('text', {
        x: xCenter,
        y: Math.max(11, padT + plotH - totalH - 5),
        'text-anchor': 'middle',
        class: 'ed-bar-val',
      }, String(b.total)));
    }

    const showLbl = buckets.length <= 8 || idx % Math.ceil(buckets.length / 8) === 0 || idx === buckets.length - 1;
    if (showLbl) {
      g.appendChild(svgEl('text', {
        x: xCenter,
        y: H - 11,
        'text-anchor': 'middle',
        class: 'ed-axis-txt',
      }, b.label));
    }

    const yRep = padT + plotH - (b.replied / yMax) * plotH;
    linePts.push({ x: xCenter, y: yRep, b });

    g.addEventListener('click', () => onSelectBucket?.(b));
    svg.appendChild(g);
  });

  if (linePts.length >= 2) {
    const pathD = linePts.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ');
    svg.appendChild(svgEl('path', {
      d: pathD,
      fill: 'none',
      stroke: '#0ea5e9',
      'stroke-width': 2.2,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'pointer-events': 'none',
    }));
  }
  for (const pt of linePts) {
    if (pt.b.replied <= 0) continue;
    svg.appendChild(svgEl('circle', {
      cx: pt.x, cy: pt.y, r: 3.6,
      fill: '#0ea5e9',
      stroke: 'var(--surface)',
      'stroke-width': 1.5,
      'pointer-events': 'none',
    }));
  }

  const makeLegendChip = (swatchCls, text) => {
    const item = makeDiv('ed-cl-item');
    item.append(makeDiv(`ed-cl-swatch ${swatchCls}`), document.createTextNode(text));
    return item;
  };
  const legend = makeDiv('ed-chart-legend', '', [
    makeLegendChip('ed-cl-swatch--read', 'Read'),
    makeLegendChip('ed-cl-swatch--unread', 'Unread'),
    makeLegendChip('ed-cl-swatch--reply', 'Replied (line)'),
  ]);

  mount.replaceChildren(svg, legend);
}

export function renderOrgStackedChart(mount, { orgs, selectedOrg = '', onSelectOrg }) {
  if (!mount) return;
  const top = orgs.slice(0, 7);
  if (!top.length) {
    mount.replaceChildren(makeDiv('hint ed-chart-empty', 'No sender organisations yet.'));
    return;
  }
  const maxVal = Math.max(1, ...top.map((o) => o.total));

  const chart = makeDiv('ed-org-chart', '', top.map((org) => {
    const isSel = selectedOrg === org.domain;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `ed-org-bar-btn${isSel ? ' is-active' : ''}`;
    btn.title = `${org.orgName} (${org.domain}) — ${org.total} total, ${org.read} read, ${org.unread} unread, ${org.repliesTotal} replies`;
    btn.onclick = () => onSelectOrg?.(org.domain);

    const lbl = makeDiv('ed-org-bar-lbl', org.orgName);
    const track = makeDiv('ed-org-bar-track');
    const readPct = (org.read / maxVal) * 100;
    const unreadPct = (org.unread / maxVal) * 100;

    if (org.read > 0) {
      const segR = makeDiv('ed-org-seg ed-org-seg--read');
      segR.style.width = `${Math.max(2, readPct)}%`;
      track.appendChild(segR);
    }
    if (org.unread > 0) {
      const segU = makeDiv('ed-org-seg ed-org-seg--unread');
      segU.style.width = `${Math.max(2, unreadPct)}%`;
      track.appendChild(segU);
    }

    const val = makeDiv('ed-org-bar-val', `${org.total}${org.repliesTotal ? ` · ${org.repliesTotal}↩` : ''}`);
    btn.append(lbl, track, val);
    return btn;
  }));

  const legend = makeDiv('ed-chart-legend ed-chart-legend--compact', '', [
    (() => { const d = makeDiv('ed-cl-item'); d.append(makeDiv('ed-cl-swatch ed-cl-swatch--read'), document.createTextNode('Read')); return d; })(),
    (() => { const d = makeDiv('ed-cl-item'); d.append(makeDiv('ed-cl-swatch ed-cl-swatch--unread'), document.createTextNode('Unread')); return d; })(),
    (() => { const d = makeDiv('ed-cl-item'); d.append(document.createTextNode('↩ Replies sent')); return d; })(),
  ]);

  mount.replaceChildren(chart, legend);
}

export function renderIntelligenceChart(mount, { items, getInsights, selectedIntelKey = '', onSelectIntel }) {
  if (!mount) return;
  const defs = [
    { key: 'links', label: 'Emails with Links', color: '#0ea5e9', test: (_item, ins) => ins.links.length > 0, sum: (_item, ins) => ins.links.length },
    { key: 'email', label: 'Email IDs Inside', color: '#06b6d4', test: (_item, ins) => ins.entities.some((e) => e.kind === 'email'), sum: (_item, ins) => ins.entities.filter((e) => e.kind === 'email').length },
    { key: 'txn', label: 'Txn / Order / Ref IDs', color: '#3b82f6', test: (_item, ins) => ins.entities.some((e) => e.kind === 'txn'), sum: (_item, ins) => ins.entities.filter((e) => e.kind === 'txn').length },
    { key: 'doc', label: 'PAN / GSTIN / Docs', color: '#f59e0b', test: (_item, ins) => ins.entities.some((e) => e.kind === 'doc'), sum: (_item, ins) => ins.entities.filter((e) => e.kind === 'doc').length },
    { key: 'bank', label: 'Bank / IFSC / UPI', color: '#10b981', test: (_item, ins) => ins.entities.some((e) => e.kind === 'bank'), sum: (_item, ins) => ins.entities.filter((e) => e.kind === 'bank').length },
    { key: 'auth', label: 'User ID / Pass / OTP', color: '#f43f5e', test: (_item, ins) => ins.entities.some((e) => e.kind === 'auth'), sum: (_item, ins) => ins.entities.filter((e) => e.kind === 'auth').length },
  ];

  const stats = defs.map((d) => {
    let emailsCount = 0;
    let totalFound = 0;
    for (const item of items) {
      const ins = getInsights(item);
      if (d.test(item, ins)) {
        emailsCount++;
        totalFound += d.sum(item, ins);
      }
    }
    return { ...d, emailsCount, totalFound };
  });

  const maxCount = Math.max(1, ...stats.map((s) => s.emailsCount));
  const list = makeDiv('ed-intel-bars', '', stats.map((st) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `ed-intel-row${selectedIntelKey === st.key ? ' is-active' : ''}`;
    btn.onclick = () => onSelectIntel?.(st.key);

    const top = makeDiv('ed-intel-row__top', '', [
      makeDiv('ed-intel-row__lbl', st.label),
      makeDiv('ed-intel-row__num', `${st.emailsCount} mails · ${st.totalFound} found`),
    ]);
    const track = makeDiv('ed-intel-track');
    const fill = makeDiv('ed-intel-fill');
    fill.style.width = st.emailsCount ? `${Math.max(5, Math.round((st.emailsCount / maxCount) * 100))}%` : '0%';
    fill.style.background = st.color;
    track.appendChild(fill);

    btn.append(top, track);
    return btn;
  }));

  mount.replaceChildren(list);
}
