export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k === 'dataset') Object.assign(node.dataset, v);
    else if (k === 'style') {
      if (typeof v === 'string') {
        for (const decl of v.split(';')) {
          const idx = decl.indexOf(':');
          if (idx > 0) node.style.setProperty(decl.slice(0, idx).trim(), decl.slice(idx + 1).trim());
        }
      } else if (typeof v === 'object') {
        for (const [prop, val] of Object.entries(v)) {
          if (val != null) node.style.setProperty(prop, String(val));
        }
      }
    } else if (k.startsWith('on') && typeof v === 'function') {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (k in node && k !== 'list' && k !== 'type' && k !== 'size') {
      node[k] = v;
    } else {
      node.setAttribute(k, v === true ? '' : String(v));
    }
  }
  for (const c of [].concat(children)) {
    if (c == null || c === false) continue;
    node.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return node;
}

const ICON_PATHS = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  chevron: '<path d="M6 9l6 6 6-6"/>',
  split: '<path d="M8 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3M16 3h3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-3M12 3v18"/>',
  braces: '<path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5a2 2 0 0 0 2 2h1M16 3h1a2 2 0 0 1 2 2v5a2 2 0 0 0 2 2 2 2 0 0 0-2 2v5a2 2 0 0 1-2 2h-1"/>',
  code: '<path d="M16 18l6-6-6-6M8 6l-6 6 6 6"/>',
  bug: '<path d="M8 2l1.9 1.9M16 2l-1.9 1.9M9 7h6a4 4 0 0 1 4 4v3a7 7 0 0 1-14 0v-3a4 4 0 0 1 4-4zM3 13h2M19 13h2M4 8l2 1M20 8l-2 1M4 18l2-1M20 18l-2-1M12 10v9"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  video: '<rect x="2" y="5" width="14" height="14" rx="2"/><path d="M22 8l-6 4 6 4V8z"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1.5 14h5M9.5 8h5M17.5 16h5"/>',
  table: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
  dots: '<circle cx="12" cy="5" r="1.75"/><circle cx="12" cy="12" r="1.75"/><circle cx="12" cy="19" r="1.75"/>',
  fingerprint: '<path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4"/><path d="M14 13.12c0 2.38 0 6.38-1 8.88"/><path d="M2 16h.01"/><path d="M21.8 16c.2-2 .131-5.354 0-6"/><path d="M9 6.8a6 6 0 0 1 9 5.2v2"/><path d="M5 14.5a8 8 0 0 1 12-6.5"/><path d="M7 11.5a4 4 0 0 1 6.5-3"/>',
  image: '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  'file-text': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M16 13H8M16 17H8M10 9H8"/>',
  compare: '<rect x="2" y="4" width="8" height="16" rx="1.5"/><rect x="14" y="4" width="8" height="16" rx="1.5"/><path d="M10 9h4M10 15h4"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  receipt: '<path d="M4 2v20l3-2 3 2 3-2 3 2 3-2 3 2V2l-3 2-3-2-3 2-3-2-3 2-3-2z"/><path d="M8 7h8M8 11h8M8 15h5"/>',
};

export function icon(name, size = 16) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', size);
  svg.setAttribute('height', size);
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = ICON_PATHS[name] || '';
  return svg;
}

const THEME_KEY = 'devkit:theme';
const CUSTOM_THEME_KEY = 'devkit:custom_theme';

export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem(THEME_KEY, theme); } catch {}
}
export function currentTheme() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function applyThemePreset(presetId) {
  if (!presetId || presetId === 'indigo') {
    delete document.documentElement.dataset.themePreset;
    try { localStorage.removeItem(CUSTOM_THEME_KEY); } catch {}
    return;
  }
  document.documentElement.dataset.themePreset = presetId;
  try { localStorage.setItem(CUSTOM_THEME_KEY, JSON.stringify({ presetId })); } catch {}
}

function currentThemePreset() {
  return document.documentElement.dataset.themePreset || 'indigo';
}

const THEME_PRESETS = [
  { id: 'indigo', label: 'Indigo (Default)', color: '#6366f1' },
  { id: 'emerald', label: 'Emerald', color: '#059669' },
  { id: 'sky', label: 'Ocean Sky', color: '#0284c7' },
  { id: 'rose', label: 'Rose', color: '#e11d48' },
  { id: 'amber', label: 'Amber', color: '#d97706' },
];

function openThemeContextMenu(x, y, onThemeChanged, base = '') {
  document.querySelectorAll('.theme-dropdown-menu').forEach((m) => m.remove());
  const theme = currentTheme();
  const preset = currentThemePreset();

  const menu = el('div', { class: 'theme-dropdown-menu', role: 'menu' }, [
    el('div', { class: 'theme-dropdown-menu__header', text: 'Appearance' }),
    el('button', {
      type: 'button',
      class: `theme-dropdown-menu__item${theme === 'light' ? ' is-active' : ''}`,
      onclick: () => { applyTheme('light'); onThemeChanged(); menu.remove(); },
    }, [el('span', { class: 'theme-dropdown-menu__icon' }, [icon('sun', 15)]), el('span', { class: 'theme-dropdown-menu__label', text: 'Light Mode' })]),
    el('button', {
      type: 'button',
      class: `theme-dropdown-menu__item${theme === 'dark' ? ' is-active' : ''}`,
      onclick: () => { applyTheme('dark'); onThemeChanged(); menu.remove(); },
    }, [el('span', { class: 'theme-dropdown-menu__icon' }, [icon('moon', 15)]), el('span', { class: 'theme-dropdown-menu__label', text: 'Dark Mode' })]),
    el('div', { class: 'theme-dropdown-menu__divider' }),
    el('div', { class: 'theme-dropdown-menu__header', text: 'Accent Preset' }),
    ...THEME_PRESETS.map((p) => el('button', {
      type: 'button',
      class: `theme-dropdown-menu__item${preset === p.id ? ' is-active' : ''}`,
      onclick: () => { applyThemePreset(p.id); menu.remove(); },
    }, [
      el('span', { class: 'theme-dropdown-menu__icon' }, [el('span', { class: 'theme-dropdown-menu__swatch', style: `background: ${p.color}` })]),
      el('span', { class: 'theme-dropdown-menu__label', text: p.label }),
    ])),
    el('div', { class: 'theme-dropdown-menu__divider' }),
    el('a', {
      class: 'theme-dropdown-menu__item',
      href: '/',
    }, [
      el('span', { class: 'theme-dropdown-menu__icon' }, [icon('sliders', 15)]),
      el('span', { class: 'theme-dropdown-menu__label', text: 'Data Calculation' }),
    ]),
  ]);

  document.body.append(menu);
  const rect = menu.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  menu.style.left = `${Math.max(8, Math.min(x, vw - rect.width - 8))}px`;
  menu.style.top = `${Math.max(8, Math.min(y, vh - rect.height - 8))}px`;

  const close = (ev) => {
    if (!menu.contains(ev.target)) {
      menu.remove();
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', onEsc);
    }
  };
  const onEsc = (ev) => {
    if (ev.key === 'Escape') {
      menu.remove();
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', onEsc);
    }
  };
  setTimeout(() => {
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', onEsc);
  }, 0);
}

function themeToggle(base = '') {
  const btn = el('button', {
    class: 'icon-btn',
    type: 'button',
    id: 'theme-toggle',
    title: 'Toggle theme (right-click for presets)',
    'aria-label': 'Toggle colour theme',
  });
  const paint = () => btn.replaceChildren(icon(currentTheme() === 'dark' ? 'sun' : 'moon'));
  btn.addEventListener('click', () => {
    applyTheme(currentTheme() === 'dark' ? 'light' : 'dark');
    paint();
  });
  btn.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    openThemeContextMenu(e.clientX, e.clientY, paint, base);
  });
  let pressTimer = null;
  btn.addEventListener('touchstart', (e) => {
    const t = e.touches?.[0];
    if (!t) return;
    pressTimer = setTimeout(() => {
      openThemeContextMenu(t.clientX, t.clientY, paint, base);
    }, 520);
  }, { passive: true });
  btn.addEventListener('touchend', () => clearTimeout(pressTimer));
  btn.addEventListener('touchmove', () => clearTimeout(pressTimer));
  paint();
  return btn;
}

export const HOME_URL = 'https://cutcompress.com/index-nuron';

export const TOOLS = [
  { id: 'data-calculation', href: '/', name: 'Data Calculation', icon: 'compare', tagline: 'Compare 2–12 sheets & Excel', more: true },
  { id: 'email-dashboard', href: 'email-dashboard.html', name: 'Email Dashboard', icon: 'mail', tagline: 'Gmail analytics · org counts · replies', more: true },
  { id: 'invoice-generator', href: 'invoice-generator.html', name: 'Invoice Generator', icon: 'receipt', tagline: 'Invoice · PO · Receipt A4 & PDF studio', more: true },
  { id: 'column-extractor', href: 'https://cutcompress.com/tools/column-extractor', name: 'Column Extractor', icon: 'table', tagline: 'Table code → custom columns', more: true },
  { id: 'comma-separator', href: 'https://cutcompress.com/tools/comma-separator', name: 'Comma Separator', icon: 'split', tagline: 'List → delimited string' },
  { id: 'json-formatter', href: 'https://cutcompress.com/tools/json-formatter', name: 'JSON Formatter', icon: 'sliders', tagline: 'Format · validate · minify' },
  { id: 'json-extractor', href: 'https://cutcompress.com/tools/json-extractor', name: 'JSON Extractor', icon: 'braces', tagline: 'JSON → table', more: true },
  { id: 'code-preview', href: 'https://cutcompress.com/tools/code-preview', name: 'Live Code Preview', icon: 'code', tagline: 'HTML · CSS · JS' },
  { id: 'bug-sheet', href: 'https://cutcompress.com/tools/bug-sheet', name: 'Bug Sheet', icon: 'bug', tagline: 'Your own tracker · account', more: true },
  { id: 'uuid-generator', href: 'https://cutcompress.com/tools/uuid-generator', name: 'UUID Generator', icon: 'fingerprint', tagline: 'v4 · v7 · v1 · bulk · decode', more: true },
  { id: 'image-compressor', href: 'https://cutcompress.com/tools/image-compressor', name: 'Image Compressor', icon: 'image', tagline: 'Reduce KB / MB · resize · optimize', more: true },
  { id: 'pdf-studio', href: 'https://cutcompress.com/tools/pdf-studio', name: 'PDF Studio', icon: 'file-text', tagline: 'Edit · merge · compress · OCR', more: true },
  { id: 'ss-capture', href: 'https://ss-capture.cutcompress.com/', name: 'ss-capture', icon: 'video', tagline: 'Local screenshot & screen recording' },
  { id: 'theme-settings', href: 'https://cutcompress.com/tools/theme-settings', name: 'Settings', icon: 'sliders', tagline: 'Colors · buttons · typography', more: true },
];

export function mountNav(activeId, base = '', { authSlot = true, navLinks = true } = {}) {
  const brand = el('a', { class: 'nav__brand', href: HOME_URL }, [
    el('img', {
      class: 'nav__mark',
      src: `${base}assets/images/logo-blu-trans.png`,
      alt: 'CutCompress',
      width: 116,
      height: 35,
    }),
  ]);

  const end = [themeToggle(base)];
  if (authSlot) end.push(el('div', { class: 'nav-auth', id: 'nav-auth' }));

  if (navLinks) {
    const navTools = TOOLS.filter((t) => t.id !== 'theme-settings');
    const mainTools = navTools.filter((t) => !t.more);
    const moreTools = navTools.filter((t) => t.more);

    const mainNodes = mainTools.map((t) => el('a', {
      class: 'nav__link',
      href: (t.href.startsWith('http') || t.href.startsWith('/')) ? t.href : `${base}tools/${t.href}`,
      text: t.name,
      'aria-current': t.id === activeId ? 'page' : null,
    }));

    let moreWrap = null;
    if (moreTools.length > 0) {
      const isMoreActive = moreTools.some((t) => t.id === activeId);
      const moreBtn = el('button', {
        class: 'nav__link nav__dropdown-btn',
        type: 'button',
        'aria-haspopup': 'menu',
        'aria-expanded': 'false',
        'aria-current': isMoreActive ? 'page' : null,
      }, [
        icon('grid', 14),
        el('span', { text: 'More Tools' }),
        (() => { const c = icon('chevron', 12); c.classList.add('nav__dropdown-chev'); return c; })(),
      ]);

      const moreMenu = el('div', { class: 'nav__dropdown-menu', hidden: true, role: 'menu' },
        moreTools.map((t) => el('a', {
          class: 'nav__dropdown-item',
          href: (t.href.startsWith('http') || t.href.startsWith('/')) ? t.href : `${base}tools/${t.href}`,
          'aria-current': t.id === activeId ? 'page' : null,
          role: 'menuitem',
        }, [
          el('span', { class: 'nav__dropdown-icon' }, [icon(t.icon, 16)]),
          el('div', { class: 'nav__dropdown-body' }, [
            el('span', { class: 'nav__dropdown-title', text: t.name }),
            t.tagline ? el('span', { class: 'nav__dropdown-desc', text: t.tagline }) : null,
          ]),
        ])));

      moreWrap = el('div', { class: 'nav__dropdown' }, [moreBtn, moreMenu]);
      const toggleMoreMenu = (open) => {
        const next = open !== undefined ? open : moreMenu.hidden;
        moreMenu.hidden = !next;
        moreBtn.setAttribute('aria-expanded', String(next));
        moreWrap.classList.toggle('nav__dropdown--open', next);
      };
      moreBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleMoreMenu(); });
      document.addEventListener('click', (e) => { if (!moreWrap.contains(e.target)) toggleMoreMenu(false); });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !moreMenu.hidden) { toggleMoreMenu(false); moreBtn.focus(); }
      });
    }

    const links = el('nav', { class: 'nav__links', 'aria-label': 'Tools' }, [
      ...mainNodes,
      ...(moreWrap ? [moreWrap] : []),
    ]);
    const center = el('div', { class: 'nav__center' }, [links]);
    const menuToggle = el('button', {
      class: 'nav__toggle icon-btn',
      type: 'button',
      title: 'Navigation menu',
      'aria-label': 'Navigation menu',
      'aria-expanded': 'false',
    }, [icon('dots', 18)]);

    const updateMenuPosition = () => {
      const r = menuToggle.getBoundingClientRect();
      const vh = window.innerHeight || document.documentElement.clientHeight;
      const openUp = (vh - r.bottom) < 280 && r.top > (vh - r.bottom);
      center.classList.toggle('nav__center--up', openUp);
      const avail = openUp ? Math.max(160, r.top - 16) : Math.max(160, (vh - r.bottom) - 16);
      center.style.maxHeight = `${avail}px`;
      links.style.maxHeight = `${avail}px`;
    };
    const isOpen = () => center.classList.contains('nav__center--open');
    const setMenu = (open) => {
      if (open) updateMenuPosition();
      center.classList.toggle('nav__center--open', open);
      menuToggle.setAttribute('aria-expanded', String(open));
      menuToggle.replaceChildren(icon(open ? 'close' : 'dots', 18));
    };

    menuToggle.addEventListener('click', (e) => { e.stopPropagation(); setMenu(!isOpen()); });
    links.addEventListener('click', (e) => { if (!e.target.closest('.nav__dropdown-btn')) setMenu(false); });
    window.addEventListener('resize', () => { if (isOpen()) updateMenuPosition(); }, { passive: true });
    document.addEventListener('click', (e) => { if (isOpen() && !center.contains(e.target)) setMenu(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen()) { setMenu(false); menuToggle.focus(); } });

    end.push(menuToggle);
    document.body.prepend(el('header', { class: 'nav' }, [brand, center, el('div', { class: 'nav__end' }, end)]));
    return;
  }

  document.body.prepend(el('header', { class: 'nav' }, [brand, el('div', { class: 'nav__end' }, end)]));
}

let toastHost;
export function toast(message) {
  if (!toastHost) {
    toastHost = el('div', { class: 'toast-host', 'aria-live': 'polite' });
    document.body.append(toastHost);
  }
  const node = el('div', { class: 'toast' }, [
    el('span', { class: 'toast__msg', text: message }),
    el('span', { class: 'toast__track', 'aria-hidden': 'true' }, [
      el('span', { class: 'toast__bar' }),
    ]),
  ]);
  toastHost.append(node);
  setTimeout(() => node.remove(), 2400);
}

export function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function download(filename, text, mime = 'text/plain') {
  downloadBlob(filename, new Blob([text], { type: `${mime};charset=utf-8` }));
}

export async function copyText(text, label = 'Copied to clipboard') {
  try {
    await navigator.clipboard.writeText(text);
    toast(label);
  } catch {
    const ta = el('textarea', { value: text, class: 'offscreen' });
    document.body.append(ta);
    ta.select();
    try { document.execCommand('copy'); toast(label); } catch { toast('Copy failed'); }
    ta.remove();
  }
}

export function initPage({ active = 'home', base = '', authSlot = true, navLinks = true } = {}) {
  mountNav(active, base, { authSlot, navLinks });
}

export function enhanceSelect(selectEl, title = '') {
  if (!selectEl || selectEl.dataset.enhanced === '1') return;
  selectEl.dataset.enhanced = '1';

  const wrap = el('div', { class: 'app-select' });
  if (selectEl.classList.contains('ed-interval-select')) wrap.style.width = 'auto';

  const valSpan = el('span', { class: 'app-select__val' });
  const chev = icon('chevron', 14);
  chev.classList.add('app-select__chev');
  const btn = el('button', {
    type: 'button',
    class: 'app-select__btn',
    'aria-haspopup': 'listbox',
    'aria-expanded': 'false',
    'aria-label': selectEl.getAttribute('aria-label') || title || 'Select option',
  }, [valSpan, chev]);

  const backdrop = el('div', { class: 'app-select__backdrop' });
  const closeBtn = el('button', { type: 'button', class: 'btn btn--xs', text: 'Done' });
  const head = el('div', { class: 'app-select__head' }, [
    el('span', { class: 'app-select__title', text: title || selectEl.getAttribute('aria-label') || 'Choose Option' }),
    closeBtn,
  ]);
  const menu = el('div', { class: 'app-select__menu', role: 'listbox' }, [head]);
  const listWrap = el('div', { class: 'app-select__list' });
  menu.append(listWrap);

  selectEl.parentNode.insertBefore(wrap, selectEl);
  selectEl.classList.add('app-select-native');
  selectEl.tabIndex = -1;
  wrap.append(selectEl, btn, backdrop, menu);

  const protoDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  const setOpen = (open) => {
    if (open) {
      document.querySelectorAll('.app-select.is-open').forEach((other) => {
        if (other !== wrap) other.classList.remove('is-open');
      });
    }
    wrap.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
  };

  const renderMenu = () => {
    const curVal = protoDesc.get.call(selectEl);
    const opts = Array.from(selectEl.options);
    const activeOpt = opts.find((o) => o.value === curVal) || opts[0];
    valSpan.textContent = activeOpt ? activeOpt.textContent : '';

    listWrap.replaceChildren(...opts.map((opt) =>
      el('button', {
        type: 'button',
        role: 'option',
        class: `app-select__opt${opt.value === curVal ? ' is-selected' : ''}`,
        'aria-selected': String(opt.value === curVal),
        onclick: () => {
          if (protoDesc.get.call(selectEl) !== opt.value) {
            protoDesc.set.call(selectEl, opt.value);
            selectEl.dispatchEvent(new Event('change', { bubbles: true }));
          }
          renderMenu();
          setOpen(false);
        },
      }, [
        el('span', { text: opt.textContent }),
        el('span', { class: 'app-select__check', text: '✓' }),
      ]),
    ));
  };

  Object.defineProperty(selectEl, 'value', {
    configurable: true,
    get() { return protoDesc.get.call(this); },
    set(v) {
      protoDesc.set.call(this, v);
      renderMenu();
    },
  });

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    renderMenu();
    setOpen(!wrap.classList.contains('is-open'));
  });
  backdrop.addEventListener('click', () => setOpen(false));
  closeBtn.addEventListener('click', () => setOpen(false));
  document.addEventListener('pointerdown', (e) => {
    if (wrap.classList.contains('is-open') && !wrap.contains(e.target)) setOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && wrap.classList.contains('is-open')) {
      setOpen(false);
      btn.focus();
    }
  });
  selectEl.addEventListener('change', renderMenu);
  renderMenu();
}
