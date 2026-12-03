# Clone Blueprint: Current Navbar + Data Calculation Feature

Is single file me **CutCompress** ke:
1. **Current Sticky Glass Navbar** (exact `More Tools` dropdown, pill bar, theme switcher + right-click quick themes, mobile drawer)
2. **Data Calculation** feature (compare 2–12 Excel `.xlsx`/`.csv` & Google Spreadsheets across tabs/columns with VLOOKUP, HLOOKUP, Email Match, Date Match, Amount Diff, Status Result Column & Show Columns selector)

dono ko **kisi bhi dusre repo (vanilla HTML/CSS/JS static site)** me zero-dependency clone karne ke liye:
- **Part 1:** AI Prompt & Complete Feature Requirements (taaki aap AI agent ko de kar ya manually customize karke bana sakein)
- **Part 2:** Exact Production Code — Current Navbar (`CSS`, `JS`, `theme-boot.js`)
- **Part 3:** Exact Production Code — Data Calculation (`HTML`, `CSS`, `data-calculation.js`, `multiselect.js`, `xlsx-reader.js`, `xlsx.js`, Google Sheets Reader)
- **Part 4:** New Repo Folder Structure & Setup Checklist

---

## PART 1 — Master Prompt & Feature Requirements

Aap niche diya gaya prompt seedha kisi bhi coding AI (ya apne new repo ke README/spec) me paste kar sakte hain:

```text
Build a 100% client-side, zero-dependency (no npm runtime packages, works under strict CSP `script-src 'self'`) web app featuring:
1) The exact CutCompress sticky frosted-glass Navbar (`core.js` + `app.css`), and
2) The "Data Calculation" multi-sheet & Excel comparison tool (`data-calculation.html` + `data-calculation.css` + `data-calculation.js` + `xlsx-reader.js` + `xlsx.js` + `multiselect.js`).

### A. Navbar Requirements
1. Sticky frosted-glass header (`.nav`, height 56px, `z-index: 1000`, `backdrop-filter: saturate(180%) blur(16px)`).
2. Left brand link (`.nav__brand`) with logo image (dark theme automatically inverts via `filter: brightness(0) invert(1)`).
3. Center pill container (`.nav__links`):
   - Renders primary links directly inside a rounded pill (`border-radius: 999px`).
   - Renders overflow tools inside a `"More Tools"` dropdown button (`.nav__dropdown-btn`) with grid icon + chevron that opens `.nav__dropdown-menu` showing each tool's icon box, title, and tagline.
   - Highlights active route via `aria-current="page"`.
4. Right controls (`.nav__end`):
   - Theme toggle (`#theme-toggle`) switching `light`/`dark` (`data-theme` on `<html>`, persisted in `localStorage`), plus right-click / mobile long-press context menu (`.theme-dropdown-menu`) for quick presets & Settings link.
   - Optional account slot (`#nav-auth`).
5. Responsive mobile drawer (`<= 1024px`):
   - Hides inline pill bar and shows a 3-dot toggle (`.nav__toggle`).
   - Opens `.nav__center--open` dropdown card (auto-flips upward `.nav__center--up` if viewport space below < 280px).
   - Closes on Escape, outside click, or link click (ignoring clicks on `.nav__dropdown-btn`).

### B. Data Calculation Feature Requirements
1. Sources Grid (Step 1):
   - Default 2 source cards (`Sheet / File 1`, `Sheet / File 2`), add/remove dynamically between `MIN_SOURCES = 2` and `MAX_SOURCES = 12` (`+ Add More File / Sheet`).
   - Each card has a color-coded badge (`S1..S12`), editable source label, row/col status badge, remove button (`×`, hidden when only 2 left), URL bar (`Paste Google Spreadsheet URL or CSV/XLSX link` + `Load URL`), drag-and-drop / `Upload File` zone accepting `.xlsx,.xlsm,.csv,.tsv,.txt`, and 2 selectors (`Tab / Sheet Name` & `Compare Column (Key)` — each having both `<select>` dropdown + `<input>` + `<datalist>` so users can pick OR type column name / Excel letter like `A`, `B` / 1-based column number).
   - Support reading multi-tab `.xlsx` locally in-browser via native `DecompressionStream('deflate-raw')` + `DOMParser` (`xlsx-reader.js`) with Excel date serial detection (`xl/styles.xml`).
   - Support reading Google Spreadsheets both publicly (no login via `https://docs.google.com/spreadsheets/d/{id}/gviz/tq?tqx=out:csv`) and privately via Google Identity Services OAuth (`https://www.googleapis.com/auth/spreadsheets.readonly`).
2. Compare Conditions & Calculation Rules (Step 2):
   - Formula / Compare Preset dropdown (`#dc-preset`):
     1. `all-union` — Custom Multi-Sheet Compare (FULL OUTER JOIN)
     2. `vlookup` — VLOOKUP (`=IFERROR(VLOOKUP(S1[Key], S2:SN, ColIndex, FALSE), "Not Found")`)
     3. `hlookup` — HLOOKUP Horizontal / Transposed Compare (`transposeSheetTable`)
     4. `status-check` — Status Check (`Completed` / `Pending`)
     5. `email-match` — Email Match & Reconciliation (auto-picks email column, case-insensitive + trim)
     6. `date-match` — Date Match & Normalize (auto-picks date column, normalizes ISO `YYYY-MM-DD`, `DD/MM/YYYY`, `DD-MMM-YYYY`)
     7. `amount-diff` — Amount / Price Reconciliation (auto-picks amount/price/total column, computes Sum & Spread Max-Min)
     8. `only-missing` — Missing / Gap Finder (rows only in Source 1)
     9. `duplicates` — Duplicate Key Finder (COUNTIF > 1 inside any source)
   - Result Column Format selector (`#dc-result-format`): `Match / Mismatch`, `Completed / Pending`, `TRUE / FALSE`, `Yes / No`, `Found / Not Found`, `Detailed (Matched All / Partial / Only in S1)`, and `Custom Labels…` (reveals `#dc-custom-pass` & `#dc-custom-fail` inputs). Changing Result Format updates the table live without needing to re-run compare.
   - Live formula hint strip (`#dc-formula-hint`) showing the Excel formula equivalent.
   - Compare Condition (`#dc-condition`): `all-union`, `match-all`, `missing-any`, `only-s1`, `vlookup-s1`, `value-diff`, `duplicates`.
   - Value / Calc Column (`#dc-calc-col` with shared columns `<datalist>`) + Matching Rules checkboxes (`Ignore Case`, `Trim Spaces`, `Numeric (001 = 1)`, `Normalize Dates`, `HLOOKUP Transpose`).
   - `Compare Now` CTA button (plus `Ctrl/Cmd + Enter` shortcut), `Load 3-Sheet Demo` button, `Connect Google` button, and `Reset All` button.
3. Bottom Results Table View (Step 3):
   - Toolbar with searchable MultiSelect `"Show Columns"` dropdown (`#dc-show-cols-mount`), live text search (`#dc-result-search`), status filter (`#dc-status-filter`), and export buttons: `Copy TSV`, `CSV`, `Excel (.xlsx)` (built client-side with `xlsx.js`).
   - Clickable summary stats strip (`All Keys`, `Matched All`, `Partial Match`, `Single Source`, `Value Diffs`, `Duplicates`) synced with status filter.
   - Sticky table header (`1,500`-row DOM render cap for smoothness while exports include all filtered rows), source color tags (`S1`, `S2`, ...), highlighted diff cells (`.dc-cell-diff`), muted missing cells (`.dc-cell-missing`), and status pills (`.dc-badge`).
```

---

## PART 2 — Exact Current Navbar Code

### 2.1 `assets/js/theme-boot.js` (FOUC guard — load sync in `<head>`)

```js
(function () {
  var THEME_KEY = 'devkit:theme';
  var CUSTOM_THEME_KEY = 'devkit:custom_theme';

  try {
    var savedTheme = localStorage.getItem(THEME_KEY) || localStorage.getItem('theme');
    var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var theme = savedTheme || (prefersDark ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', theme);

    var rawCustom = localStorage.getItem(CUSTOM_THEME_KEY);
    if (rawCustom) {
      var customCfg = JSON.parse(rawCustom);
      if (customCfg && customCfg.presetId) {
        document.documentElement.setAttribute('data-theme-preset', customCfg.presetId);
      }
    }
  } catch (e) {}
})();
```

### 2.2 Navbar + Base Design System CSS (from `assets/css/app.css`)

```css
/* === Theme Variables === */
:root {
  color-scheme: light;
  --bg: #f8fafc;
  --bg-soft: #f1f5f9;
  --bg-sunken: #e2e8f0;
  --surface: #ffffff;
  --surface-2: #f8fafc;
  --overlay: #ffffff;
  --border: #e2e8f0;
  --border-strong: #cbd5e1;
  --text: #0f172a;
  --text-muted: #475569;
  --text-faint: #94a3b8;
  --accent: #4f46e5;
  --accent-hover: #4338ca;
  --accent-soft: #eef2ff;
  --accent-contrast: #ffffff;
  --success: #059669;
  --success-soft: #ecfdf5;
  --danger: #dc2626;
  --danger-soft: #fef2f2;
  --warn: #d97706;
  --warn-soft: #fffbeb;
  --shadow-sm: 0 1px 3px rgba(15, 23, 42, .05), 0 1px 2px rgba(15, 23, 42, .03);
  --shadow-md: 0 4px 16px -2px rgba(15, 23, 42, .08), 0 2px 6px -2px rgba(15, 23, 42, .04);
  --shadow-lg: 0 20px 36px -4px rgba(15, 23, 42, .12), 0 8px 16px -4px rgba(15, 23, 42, .06);
  --radius-sm: 8px;
  --radius: 12px;
  --radius-lg: 16px;
  --nav-h: 56px;
  --mono: ui-monospace, "SF Mono", "Cascadia Code", "JetBrains Mono", Consolas, monospace;
  --sans: "Inter", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
}

:root[data-theme="dark"] {
  color-scheme: dark;
  --bg: #090a10;
  --bg-soft: #0f121d;
  --bg-sunken: #06070a;
  --surface: #121626;
  --surface-2: #181d30;
  --overlay: #141829;
  --border: rgba(255, 255, 255, 0.08);
  --border-strong: rgba(255, 255, 255, 0.16);
  --text: #f8fafc;
  --text-muted: #94a3b8;
  --text-faint: #64748b;
  --accent: #6366f1;
  --accent-hover: #818cf8;
  --accent-soft: rgba(99, 102, 241, 0.16);
  --accent-contrast: #ffffff;
  --success: #10b981;
  --success-soft: rgba(16, 185, 129, 0.14);
  --danger: #f43f5e;
  --danger-soft: rgba(244, 63, 94, 0.14);
  --warn: #f59e0b;
  --warn-soft: rgba(245, 158, 11, 0.14);
  --shadow-sm: 0 1px 3px rgba(0, 0, 0, .5);
  --shadow-md: 0 4px 20px -2px rgba(0, 0, 0, .7), 0 2px 6px -2px rgba(0, 0, 0, .4);
  --shadow-lg: 0 24px 48px -8px rgba(0, 0, 0, .9), 0 8px 20px -4px rgba(0, 0, 0, .55);
}

[data-theme="dark"] body.brand-dark {
  --bg: #0B0D14;
  --bg-soft: #101522;
  --bg-sunken: #0B0D14;
  --surface: #151A28;
  --surface-2: #101522;
  --overlay: #151A28;
  --border: #252D3D;
  --border-strong: #252D3D;
  --text: #C5CEDB;
  --text-muted: #8B95A7;
  --text-faint: #667085;
}

body {
  margin: 0;
  font-family: var(--sans);
  background: var(--bg);
  color: var(--text);
}

/* === Exact Navbar Styles === */
.nav {
  position: sticky !important;
  top: 0 !important;
  z-index: 1000 !important;
  height: var(--nav-h);
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 0 24px;
  background: color-mix(in srgb, var(--bg) 92%, transparent);
  backdrop-filter: saturate(180%) blur(16px);
  -webkit-backdrop-filter: saturate(180%) blur(16px);
  border-bottom: 1px solid var(--border);
}

[data-theme="dark"] .nav {
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.04);
}

.nav__brand {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  font-weight: 650;
  font-size: 15px;
  letter-spacing: -.02em;
  color: var(--text);
  text-decoration: none;
  flex: 0 0 auto;
}
.nav__brand:hover { text-decoration: none; }

.nav__mark {
  height: 35px;
  width: auto;
  aspect-ratio: 3231 / 976;
  object-fit: contain;
  border-radius: 6px;
  padding: 3px 6px;
  background: transparent;
  flex: 0 0 auto;
  transition: transform .15s ease;
}
.nav__brand:hover .nav__mark { transform: scale(1.02); }
[data-theme="dark"] .nav__mark {
  background: transparent;
  filter: brightness(0) invert(1);
  box-shadow: none;
}

.nav__center {
  flex: 1 1 auto;
  display: flex;
  justify-content: center;
  min-width: 0;
}

.nav__end { flex: 0 0 auto; display: flex; align-items: center; gap: 8px; margin-left: auto; }

.nav__links {
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 6px 12px;
  border-radius: 999px;
  background: var(--bg-soft);
  border: 1px solid var(--border);
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.04);
  max-width: 100%;
  overflow: visible;
}

[data-theme="dark"] .nav__links {
  background: rgba(255, 255, 255, 0.04);
  border-color: rgba(255, 255, 255, 0.08);
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.25);
}

.nav__link {
  padding: 6px 14px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 550;
  color: var(--text-muted);
  white-space: nowrap;
  text-decoration: none;
  transition: color .15s ease, background .15s ease, box-shadow .15s ease;
}
.nav__link:hover {
  color: var(--text);
  background: rgba(15, 23, 42, 0.07);
  text-decoration: none;
}
[data-theme="dark"] .nav__link:hover {
  color: #f1f5f9;
  background: rgba(255, 255, 255, 0.09);
}
.nav__link[aria-current="page"] {
  color: var(--accent-contrast, #fff);
  background: var(--accent);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.18);
  border: 1px solid var(--accent);
  padding: 5px 13px;
}
[data-theme="dark"] .nav__link[aria-current="page"] {
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.4);
}

.nav__dropdown {
  position: relative;
  display: inline-flex;
}

.nav__dropdown-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: transparent;
  border: 0;
  cursor: pointer;
  font-family: inherit;
}

.nav__dropdown-chev {
  transition: transform .18s cubic-bezier(0.16, 1, 0.3, 1);
}
.nav__dropdown--open .nav__dropdown-chev {
  transform: rotate(180deg);
}

.nav__dropdown-menu {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 70;
  min-width: 260px;
  padding: 6px;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  background: var(--overlay);
  box-shadow: var(--shadow-lg);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  display: flex;
  flex-direction: column;
  gap: 4px;
}
[data-theme="dark"] .nav__dropdown-menu {
  box-shadow: 0 16px 36px -4px rgba(0, 0, 0, 0.8), inset 0 1px 0 rgba(255, 255, 255, 0.08);
}
.nav__dropdown-menu[hidden] { display: none; }

.nav__dropdown-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: var(--radius-sm);
  color: var(--text);
  text-decoration: none;
  transition: background .12s;
}
.nav__dropdown-item:hover {
  background: rgba(15, 23, 42, 0.07);
  text-decoration: none;
}
[data-theme="dark"] .nav__dropdown-item:hover {
  background: rgba(255, 255, 255, 0.08);
}
.nav__dropdown-item[aria-current="page"] {
  background: var(--surface);
  border: 1px solid var(--border);
}

.nav__dropdown-icon {
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  border-radius: var(--radius-sm);
  background: var(--bg-soft);
  color: var(--accent);
  flex: 0 0 auto;
}
.nav__dropdown-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.nav__dropdown-title {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.2;
  color: var(--text);
}
.nav__dropdown-desc {
  font-size: 11.5px;
  color: var(--text-muted);
  line-height: 1.25;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.icon-btn {
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  border-radius: var(--btn-radius, var(--radius-sm));
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text-muted);
  cursor: pointer;
  transition: color .12s, border-color .12s, background .12s;
}
.icon-btn:hover { color: var(--text); border-color: var(--border-strong); }
.icon-btn svg { width: 16px; height: 16px; }

.nav-auth { position: relative; display: inline-flex; }
.nav__toggle { display: none; }

/* Theme Toggle Context Dropdown Menu */
.theme-dropdown-menu {
  position: fixed;
  z-index: 10050;
  min-width: 205px;
  background: var(--surface);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius);
  padding: 6px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.28), 0 2px 6px rgba(0, 0, 0, 0.1);
  font-family: var(--sans);
  user-select: none;
}
.theme-dropdown-menu__header {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-faint);
  padding: 6px 10px 4px;
}
.theme-dropdown-menu__item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 10px;
  border-radius: var(--radius-sm);
  border: 0;
  background: transparent;
  color: var(--text);
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  text-decoration: none;
  cursor: pointer;
  box-sizing: border-box;
  transition: background 0.12s, color 0.12s;
}
.theme-dropdown-menu__item:hover { background: var(--bg-soft); color: var(--accent); }
.theme-dropdown-menu__icon { display: inline-flex; align-items: center; justify-content: center; width: 18px; height: 18px; }
.theme-dropdown-menu__icon svg { width: 16px; height: 16px; display: block; }
.theme-dropdown-menu__label { flex: 1 1 auto; text-align: left; }
.theme-dropdown-menu__divider { height: 1px; background: var(--border); margin: 4px 6px; }

/* Mobile Responsive Navbar */
@media (max-width: 1024px) {
  .nav__toggle {
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    color: var(--text);
    border-radius: var(--radius-sm);
    border: 1px solid var(--border);
    background: var(--surface);
    transition: all .15s ease;
  }
  .nav__toggle:hover { color: var(--accent); border-color: var(--accent); }
  .nav__toggle[aria-expanded="true"] { background: var(--bg-soft); border-color: var(--border-strong); color: var(--text); }
  .nav__end { margin-left: auto; }

  .nav__center {
    position: absolute;
    top: calc(100% + 8px);
    right: 12px;
    left: auto;
    width: min(280px, calc(100vw - 24px));
    max-height: calc(100dvh - 64px);
    display: flex;
    flex-direction: column;
    opacity: 0;
    visibility: hidden;
    transform: translateY(-6px) scale(.97);
    transform-origin: top right;
    transition: opacity .18s ease, transform .18s ease, visibility .18s;
    z-index: 1000;
  }
  .nav__center--up {
    top: auto;
    bottom: calc(100% + 8px);
    transform-origin: bottom right;
    transform: translateY(6px) scale(.97);
  }
  .nav__center--open { opacity: 1; visibility: visible; transform: translateY(0) scale(1); }

  .nav__links {
    width: 100%;
    max-height: calc(100dvh - 72px);
    flex-direction: column;
    align-items: stretch;
    gap: 4px;
    padding: 8px;
    border-radius: var(--radius);
    background: var(--surface) !important;
    border: 1px solid var(--border-strong) !important;
    box-shadow: 0 16px 36px -4px rgba(0, 0, 0, 0.45), var(--shadow-lg) !important;
    backdrop-filter: blur(24px);
    -webkit-backdrop-filter: blur(24px);
    overflow-y: auto;
    overflow-x: hidden;
    overscroll-behavior: contain;
  }
  [data-theme="dark"] .nav__links {
    background: #141829 !important;
    border-color: rgba(255, 255, 255, 0.14) !important;
    box-shadow: 0 20px 48px -6px rgba(0, 0, 0, 0.95), inset 0 1px 0 rgba(255, 255, 255, 0.08) !important;
  }

  .nav__link { padding: 10px 14px; border-radius: var(--radius-sm); font-size: 13.5px; }
  .nav__link[aria-current="page"] { padding: 10px 14px; }
  .nav__dropdown { width: 100%; flex-direction: column; }
  .nav__dropdown-btn { width: 100%; justify-content: space-between; padding: 10px 14px; border-radius: var(--radius-sm); font-size: 13.5px; }
  .nav__dropdown-menu {
    position: static;
    transform: none;
    box-shadow: none;
    border: 1px solid var(--border);
    background: var(--bg-soft);
    margin-top: 4px;
    width: 100%;
    min-width: 0;
    border-radius: var(--radius-sm);
    padding: 6px;
  }
  [data-theme="dark"] .nav__dropdown-menu {
    background: #0d101d;
    border-color: rgba(255, 255, 255, 0.08);
  }
}
```

### 2.3 Shared Base UI Styles Used by Data Calculation + MultiSelect (from `assets/css/app.css`)

```css
/* Cards, Badges, Inputs, Buttons, Alerts */
.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  position: relative;
}
[data-theme="dark"] .card {
  background: linear-gradient(180deg, #131726 0%, #0e1220 100%);
  border-color: rgba(255, 255, 255, 0.09);
  box-shadow: inset 0 1px 0 0 rgba(255, 255, 255, 0.08), 0 6px 24px -4px rgba(0, 0, 0, 0.55);
}
.card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 13px 18px;
  border-bottom: 1px solid var(--border);
  flex-wrap: wrap;
  background: var(--bg-soft);
  border-top-left-radius: inherit;
  border-top-right-radius: inherit;
}
[data-theme="dark"] .card__head {
  background: rgba(255, 255, 255, 0.03);
  border-bottom-color: rgba(255, 255, 255, 0.08);
}
.card__title { font-size: 13.5px; font-weight: 650; letter-spacing: -.01em; color: var(--text); display: inline-flex; align-items: center; gap: 6px; }
.card__step {
  display: inline-flex; align-items: center; justify-content: center;
  width: 20px; height: 20px; border-radius: 5px;
  background: var(--accent-soft); color: var(--accent);
  font-size: 11px; font-weight: 750;
  border: 1px solid color-mix(in srgb, var(--accent) 30%, transparent);
  flex: 0 0 auto;
}
.card__body { padding: 18px; }
.row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.gap-2 { gap: 8px; }
.align-center { align-items: center; }
.mt-2 { margin-top: 8px; }

.btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 7px;
  height: 34px; padding: 0 14px;
  border-radius: var(--btn-radius, var(--radius-sm));
  border: 1px solid var(--border);
  background: var(--surface); color: var(--text);
  font: inherit; font-size: 13px; font-weight: var(--btn-weight, 550);
  cursor: pointer; white-space: nowrap; box-shadow: var(--shadow-sm);
}
.btn:hover { background: var(--bg-soft); border-color: var(--border-strong); box-shadow: var(--shadow-md); }
.btn:disabled { opacity: .45; cursor: not-allowed; box-shadow: none; }
.btn--primary {
  background: var(--btn-bg, linear-gradient(135deg, var(--accent) 0%, color-mix(in srgb, var(--accent) 82%, #000) 100%));
  border-color: var(--accent); color: var(--accent-contrast);
}
.btn--danger { color: var(--danger); border-color: color-mix(in srgb, var(--danger) 30%, var(--border)); }
.btn--danger:hover { background: var(--danger); border-color: var(--danger); color: #fff; }
.btn--sm { height: 28px; padding: 0 10px; font-size: 12px; }

.label { font-size: 12px; font-weight: 600; color: var(--text-muted); }
.hint { font-size: 12px; color: var(--text-faint); }
.input, .select {
  width: 100%; padding: 8px 12px; border-radius: var(--radius-sm);
  border: 1px solid var(--border); background: var(--surface); color: var(--text);
  font: inherit; font-size: 13px; box-sizing: border-box;
}
.input:focus, .select:focus { outline: none; border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
.input::placeholder { color: var(--text-faint); }
.badge {
  display: inline-flex; align-items: center; gap: 5px;
  padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 600;
  background: var(--bg-soft); color: var(--text-muted); border: 1px solid var(--border);
}
.badge--accent { background: var(--accent-soft); color: var(--accent); border-color: color-mix(in srgb, var(--accent) 30%, transparent); }
.alert { padding: 9px 12px; border-radius: var(--radius-sm); font-size: 12.5px; }
.alert--error { background: var(--danger-soft); color: var(--danger); }
.alert[hidden] { display: none; }

/* MultiSelect Compact */
.ms { position: relative; }
.ms--compact { display: inline-flex; position: relative; vertical-align: middle; z-index: 50; }
.ms__control, .ms--compact .ms__control {
  display: flex; align-items: center; gap: 7px; min-width: 140px; max-width: 260px; height: 32px;
  padding: 4px 10px; border-radius: var(--radius-sm); border: 1px solid var(--border);
  background: var(--surface); color: var(--text); font: inherit; font-size: 12px; font-weight: 550; cursor: pointer;
}
.ms__value { flex: 1 1 auto; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text-muted); text-align: left; }
.ms__value--filled { color: var(--text); font-weight: 600; }
.ms__count { font-size: 10.5px; font-weight: 700; padding: 1px 7px; border-radius: 999px; background: var(--accent-soft); color: var(--accent); }
.ms__chev { width: 14px; height: 14px; color: var(--text-faint); flex: 0 0 auto; }
.ms__panel {
  position: absolute; right: 0; left: auto; top: calc(100% + 6px); width: 310px;
  max-width: min(310px, calc(100vw - 32px)); border-radius: var(--radius);
  border: 1px solid var(--border-strong); background: var(--surface);
  box-shadow: var(--shadow-lg); z-index: 200; overflow: hidden; display: none;
}
.ms__panel--open { display: block; }
.ms__search { width: 100%; padding: 8px 12px; border: 0; border-bottom: 1px solid var(--border); background: transparent; color: var(--text); font: inherit; font-size: 12.5px; box-sizing: border-box; }
.ms__actions { display: flex; gap: 6px; padding: 6px 10px; border-bottom: 1px solid var(--border); background: var(--bg-soft); }
.ms__actions button { border: 1px solid var(--border); background: var(--surface); color: var(--text-muted); font-size: 11.5px; font-weight: 600; padding: 2px 7px; border-radius: 4px; cursor: pointer; }
.ms__list { max-height: 290px; overflow-y: auto; padding: 6px; }
.ms__opt { display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: var(--radius-sm); cursor: pointer; font-size: 12.5px; }
.ms__opt:hover, .ms__opt[data-active="true"] { background: var(--bg-soft); }
.ms__opt-text { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ms__opt-meta { font-family: var(--mono); font-size: 10.5px; color: var(--text-faint); padding: 1px 5px; border-radius: 4px; background: var(--bg-sunken); }
```

### 2.4 Navbar + Core Runtime (`assets/js/core.js`)

```js
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k === 'dataset') Object.assign(node.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') {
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
export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem(THEME_KEY, theme); } catch {}
}
export function currentTheme() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function themeToggle(base = '') {
  const btn = el('button', {
    class: 'icon-btn',
    type: 'button',
    id: 'theme-toggle',
    title: 'Toggle theme',
    'aria-label': 'Toggle colour theme',
  });
  const paint = () => btn.replaceChildren(icon(currentTheme() === 'dark' ? 'sun' : 'moon'));
  btn.addEventListener('click', () => {
    applyTheme(currentTheme() === 'dark' ? 'light' : 'dark');
    paint();
  });
  paint();
  return btn;
}

export const TOOLS = [
  { id: 'data-calculation', href: 'data-calculation.html', name: 'Data Calculation', icon: 'compare', tagline: 'Compare 2–12 sheets & Excel', more: true },
  { id: 'column-extractor', href: 'column-extractor.html', name: 'Column Extractor', icon: 'table', tagline: 'Table code → custom columns', more: true },
  { id: 'comma-separator', href: 'comma-separator.html', name: 'Comma Separator', icon: 'split', tagline: 'List → delimited string' },
  { id: 'json-formatter', href: 'json-formatter.html', name: 'JSON Formatter', icon: 'sliders', tagline: 'Format · validate · minify' },
  { id: 'json-extractor', href: 'json-extractor.html', name: 'JSON Extractor', icon: 'braces', tagline: 'JSON → table', more: true },
  { id: 'code-preview', href: 'code-preview.html', name: 'Live Code Preview', icon: 'code', tagline: 'HTML · CSS · JS' },
  { id: 'bug-sheet', href: 'bug-sheet.html', name: 'Bug Sheet', icon: 'bug', tagline: 'Your own tracker · account', more: true },
  { id: 'uuid-generator', href: 'uuid-generator.html', name: 'UUID Generator', icon: 'fingerprint', tagline: 'v4 · v7 · v1 · bulk · decode', more: true },
  { id: 'image-compressor', href: 'image-compressor.html', name: 'Image Compressor', icon: 'image', tagline: 'Reduce KB / MB · resize · optimize', more: true },
  { id: 'pdf-studio', href: 'pdf-studio.html', name: 'PDF Studio', icon: 'file-text', tagline: 'Edit · merge · compress · OCR', more: true },
  { id: 'ss-capture', href: 'https://ss-capture.cutcompress.com/', name: 'ss-capture', icon: 'video', tagline: 'Local screenshot & screen recording' },
  { id: 'theme-settings', href: 'theme-settings.html', name: 'Settings', icon: 'sliders', tagline: 'Colors · buttons · typography', more: true },
];

export function mountNav(activeId, base = '', { authSlot = true, navLinks = true } = {}) {
  // Note: Update `src` & `alt` to your brand logo in the new repo
  const brand = el('a', { class: 'nav__brand', href: `${base}index.html` }, [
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
      ...(t.href.startsWith('http') ? { target: '_blank', rel: 'noopener' } : {}),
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
          ...(t.href.startsWith('http') ? { target: '_blank', rel: 'noopener' } : {}),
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
  const node = el('div', { class: 'toast', text: message });
  toastHost.append(node);
  setTimeout(() => node.remove(), 2000);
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
```

---

## PART 3 — Exact Data Calculation Code

### 3.1 `tools/data-calculation.html`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' https://accounts.google.com; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' https://www.googleapis.com https://sheets.googleapis.com https://accounts.google.com https://docs.google.com https://*.googleusercontent.com; object-src 'none'; frame-src https://accounts.google.com; base-uri 'none'; form-action 'none';">
  <title>Data Calculation — Compare 2–12 Excel &amp; Google Sheets</title>
  <script src="../assets/js/theme-boot.js"></script>
  <link rel="stylesheet" href="../assets/css/app.css">
  <link rel="stylesheet" href="../assets/css/data-calculation.css">
  <script type="module" src="../assets/js/data-calculation.js"></script>
</head>
<body class="brand-dark">
  <main class="page page--calc">
    <div class="calc-head">
      <div class="calc-head__left">
        <div class="page-head__eyebrow">
          <span class="badge badge--accent">DATA CALCULATION</span>
          <span class="hint">2 to 12 Spreadsheets &middot; Excel (.xlsx / .csv) &amp; Google Sheets</span>
        </div>
        <h1>Data Calculation</h1>
        <p class="calc-head__sub">Load 2 to 12 Excel files, CSVs, or Google Spreadsheets, choose each sheet&rsquo;s tab and compare column, apply conditions, and inspect every match, mismatch, or numeric diff in one table.</p>
      </div>
      <div class="calc-head__actions">
        <button class="btn btn--sm" type="button" id="dc-sample-btn" title="Load a 3-sheet comparison demo">Load 3-Sheet Demo</button>
        <button class="btn btn--sm" type="button" id="dc-google-auth-btn" title="Connect Google to read private or shared Google Spreadsheets">Connect Google</button>
        <button class="btn btn--sm btn--danger" type="button" id="dc-reset-btn">Reset All</button>
      </div>
    </div>

    <!-- 1. Sources Grid (2 default, up to 12 max) -->
    <section class="card calc-section" aria-labelledby="dc-sources-title">
      <div class="card__head calc-section__head">
        <div class="row gap-2 align-center">
          <span class="card__title" id="dc-sources-title">
            <span class="card__step">1</span>
            Sheets &amp; Excel Sources
          </span>
          <span class="badge" id="dc-source-count">2 / 12 Sources</span>
        </div>
        <div class="row gap-2 align-center">
          <button class="btn btn--sm btn--primary" type="button" id="dc-add-source-btn">+ Add More File / Sheet</button>
        </div>
      </div>
      <div class="card__body">
        <div class="dc-sources-grid" id="dc-sources-grid"></div>
      </div>
    </section>

    <!-- 2. Compare Conditions & Calculate Bar -->
    <section class="card calc-section calc-cond-card" aria-labelledby="dc-cond-title">
      <div class="card__head calc-section__head">
        <div class="row gap-2 align-center">
          <span class="card__title" id="dc-cond-title">
            <span class="card__step">2</span>
            Compare Conditions &amp; Calculation Rules
          </span>
        </div>
        <span class="hint" id="dc-ready-hint">Load at least 2 sources and pick their compare columns</span>
      </div>
      <div class="card__body dc-cond-body">
        <div class="dc-presets-row">
          <div class="dc-field">
            <label class="label" for="dc-preset">Formula / Compare Preset</label>
            <select class="select" id="dc-preset">
              <option value="all-union">Custom Multi-Sheet Compare (All Rows)</option>
              <option value="vlookup">VLOOKUP — Lookup S1 Key &amp; Fetch Columns from S2..N</option>
              <option value="hlookup">HLOOKUP — Horizontal / Transposed Sheet Compare</option>
              <option value="status-check">Status Check (Completed / Pending)</option>
              <option value="email-match">Email Match &amp; Reconciliation (Case-Insensitive)</option>
              <option value="date-match">Date Match &amp; Normalize (YYYY-MM-DD / DD-MM-YYYY)</option>
              <option value="amount-diff">Amount / Price Reconciliation (Sum &amp; Diff Calc)</option>
              <option value="only-missing">Missing / Gap Finder (Only in S1 / Unmatched)</option>
              <option value="duplicates">Duplicate Key Finder (Inside &amp; Across Sheets)</option>
            </select>
          </div>

          <div class="dc-field">
            <label class="label" for="dc-result-format">Result Column Format</label>
            <select class="select" id="dc-result-format">
              <option value="match-mismatch">Match / Mismatch</option>
              <option value="completed-pending">Completed / Pending</option>
              <option value="true-false">TRUE / FALSE</option>
              <option value="yes-no">Yes / No</option>
              <option value="found-missing">Found / Not Found</option>
              <option value="detailed">Detailed (Matched All / Partial / Only in S1)</option>
              <option value="custom">Custom Labels…</option>
            </select>
          </div>

          <div class="dc-field dc-custom-labels" id="dc-custom-labels" hidden>
            <label class="label" for="dc-custom-pass">Match / Miss Labels</label>
            <div class="dc-custom-labels__pair">
              <input class="input" id="dc-custom-pass" type="text" value="Matched" placeholder="When matched" aria-label="Matched label">
              <input class="input" id="dc-custom-fail" type="text" value="Pending" placeholder="When unmatched" aria-label="Unmatched label">
            </div>
          </div>
        </div>

        <div class="dc-formula-hint" id="dc-formula-hint"></div>

        <div class="dc-cond-grid">
          <div class="dc-field">
            <label class="label" for="dc-condition">Compare Condition</label>
            <select class="select" id="dc-condition">
              <option value="all-union">All Rows / Full Comparison (Union across all sources)</option>
              <option value="match-all">Matched in All Sources (Intersection)</option>
              <option value="missing-any">Missing / Partial (Not present in all sources)</option>
              <option value="only-s1">Only in Source 1 (Missing from Sources 2..N)</option>
              <option value="vlookup-s1">VLOOKUP Left Join (Keep All Source 1 Rows + Lookup S2..N)</option>
              <option value="value-diff">Value / Numeric Diff Mismatch (Same Key, Different Values)</option>
              <option value="duplicates">Duplicates Found Inside Sources</option>
            </select>
          </div>

          <div class="dc-field">
            <label class="label" for="dc-calc-col">Value / Calc Column to Compare (Optional)</label>
            <input class="input" id="dc-calc-col" type="text" list="dc-shared-cols-list" placeholder="Auto or e.g. Amount, Price, Status, Date" autocomplete="off">
            <datalist id="dc-shared-cols-list"></datalist>
          </div>

          <div class="dc-field dc-field--checks">
            <span class="label">Matching Rules</span>
            <div class="dc-check-row">
              <label class="check"><input type="checkbox" id="dc-opt-ignore-case" checked> <span>Ignore Case</span></label>
              <label class="check"><input type="checkbox" id="dc-opt-trim" checked> <span>Trim Spaces</span></label>
              <label class="check"><input type="checkbox" id="dc-opt-num-eq"> <span>Numeric (001 = 1)</span></label>
              <label class="check"><input type="checkbox" id="dc-opt-date-norm"> <span>Normalize Dates</span></label>
              <label class="check"><input type="checkbox" id="dc-opt-horizontal"> <span>HLOOKUP Transpose</span></label>
            </div>
          </div>

          <div class="dc-field dc-field--cta">
            <button class="btn btn--primary dc-compare-btn" type="button" id="dc-compare-btn">Compare Now</button>
          </div>
        </div>
        <div class="alert alert--error mt-2" id="dc-compare-error" hidden></div>
      </div>
    </section>

    <!-- 3. Bottom Results Table View -->
    <section class="card calc-section calc-results-card" id="dc-results-section" aria-labelledby="dc-results-title">
      <div class="card__head calc-section__head dc-results-head">
        <div class="row gap-2 align-center">
          <span class="card__title" id="dc-results-title">
            <span class="card__step">3</span>
            Comparison Result Table
          </span>
          <span class="badge" id="dc-result-count">0 rows</span>
        </div>

        <div class="dc-results-toolbar">
          <div class="dc-show-cols-wrap" title="Choose which columns to display in the table">
            <span class="dc-toolbar-label">Show Columns:</span>
            <div id="dc-show-cols-mount" class="ms--compact"></div>
          </div>
          <input class="input input--sm dc-search-input" id="dc-result-search" type="search" placeholder="Search results..." autocomplete="off">
          <select class="select select--sm dc-filter-select" id="dc-status-filter" aria-label="Filter by match status">
            <option value="all">All Statuses</option>
            <option value="matched-all">Matched All</option>
            <option value="partial">Partial Match</option>
            <option value="only-one">Single Source Only</option>
            <option value="diff">Value Diff</option>
            <option value="dup">Has Duplicates</option>
          </select>
          <button class="btn btn--sm" type="button" id="dc-copy-btn" disabled>Copy TSV</button>
          <button class="btn btn--sm" type="button" id="dc-export-csv-btn" disabled>CSV</button>
          <button class="btn btn--sm btn--primary" type="button" id="dc-export-xlsx-btn" disabled>Excel (.xlsx)</button>
        </div>
      </div>

      <div class="card__body dc-results-body">
        <div class="dc-stats-strip" id="dc-stats-strip" hidden></div>

        <div class="dc-empty-state" id="dc-empty-state">
          <p class="dc-empty-state__title">Ready to Compare</p>
          <p class="hint">Upload Excel/CSV files or paste Google Spreadsheet URLs above, confirm each sheet&rsquo;s tab and compare column, then click <strong>Compare Now</strong> (or try <strong>Load 3-Sheet Demo</strong>).</p>
        </div>

        <div class="dc-table-wrap" id="dc-table-wrap" hidden>
          <table class="data dc-table" id="dc-result-table">
            <thead id="dc-result-thead"></thead>
            <tbody id="dc-result-tbody"></tbody>
          </table>
        </div>
      </div>
    </section>
  </main>
</body>
</html>
```

### 3.2 `assets/css/data-calculation.css`

```css
.page--calc {
  max-width: 1460px;
  margin: 0 auto;
  padding: 20px 22px 44px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.calc-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 14px;
}
.calc-head__left h1 { margin: 6px 0 4px; font-size: clamp(22px, 2.5vw, 30px); }
.calc-head__sub { margin: 0; color: var(--text-muted); font-size: 13.5px; max-width: 780px; }
.calc-head__actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.calc-section__head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }

.dc-sources-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(340px, 1fr));
  gap: 14px;
}
.dc-source-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 13px 14px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: var(--bg-soft);
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}
.dc-source-card.is-dragover { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
.dc-source-card.is-loaded { border-color: color-mix(in srgb, var(--src-color, var(--accent)) 45%, var(--border)); }

.dc-src-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.dc-src-title-wrap { display: flex; align-items: center; gap: 8px; min-width: 0; flex: 1 1 auto; }
.dc-src-pill {
  flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center;
  min-width: 30px; height: 22px; padding: 0 7px; border-radius: 999px;
  font-size: 11px; font-weight: 700; color: #fff; background: var(--src-color, var(--accent));
}
.dc-src-name {
  border: 1px solid transparent; background: transparent; color: var(--text);
  font-size: 13.5px; font-weight: 650; padding: 2px 6px; border-radius: 6px; min-width: 0; width: 100%;
}
.dc-src-name:hover, .dc-src-name:focus { border-color: var(--border); background: var(--surface); outline: none; }

.dc-src-meta { display: flex; align-items: center; gap: 6px; flex: 0 0 auto; }
.dc-src-status {
  font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 999px;
  border: 1px solid var(--border); color: var(--text-muted); background: var(--surface); white-space: nowrap;
}
.dc-src-status.is-ok { color: #10b981; border-color: rgba(16, 185, 129, 0.4); background: rgba(16, 185, 129, 0.12); }
.dc-src-status.is-err { color: var(--danger); border-color: color-mix(in srgb, var(--danger) 45%, transparent); background: color-mix(in srgb, var(--danger) 12%, transparent); }
.dc-src-remove {
  width: 24px; height: 24px; border-radius: 6px; border: 1px solid var(--border);
  background: var(--surface); color: var(--text-muted); cursor: pointer;
  display: inline-grid; place-items: center; font-size: 15px; line-height: 1;
}
.dc-src-remove:hover { color: #fff; background: var(--danger); border-color: var(--danger); }

.dc-url-row { display: flex; gap: 6px; align-items: center; }
.dc-url-row .input { flex: 1 1 auto; min-width: 0; font-size: 12.5px; padding: 6px 9px; }

.dc-drop-row {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 7px 10px; border-radius: 8px; border: 1px dashed var(--border-strong);
  background: var(--surface); font-size: 12px; color: var(--text-muted);
}
.dc-drop-row__label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dc-file-input { display: none; }

.dc-src-selectors { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.dc-src-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.dc-src-field label { font-size: 11px; font-weight: 650; color: var(--text-muted); }
.dc-combo { display: flex; flex-direction: column; gap: 4px; }
.dc-combo .input, .dc-combo .select { font-size: 12.5px; padding: 5px 8px; width: 100%; min-width: 0; }
.dc-src-error {
  font-size: 12px; color: var(--danger);
  background: color-mix(in srgb, var(--danger) 10%, transparent);
  border: 1px solid color-mix(in srgb, var(--danger) 30%, transparent);
  border-radius: 6px; padding: 6px 8px;
}
.dc-src-error[hidden] { display: none; }

.dc-cond-body { display: flex; flex-direction: column; gap: 10px; }
.dc-presets-row { display: grid; grid-template-columns: minmax(260px, 1.4fr) minmax(220px, 1fr) auto; gap: 12px; align-items: end; }
.dc-custom-labels[hidden] { display: none; }
.dc-custom-labels__pair { display: flex; gap: 6px; }
.dc-custom-labels__pair .input { width: 118px; font-size: 12.5px; padding: 6px 8px; }
.dc-formula-hint {
  font-family: var(--mono, Consolas, monospace);
  font-size: 11.5px; color: var(--text-muted);
  background: var(--bg-soft); border: 1px solid var(--border);
  border-left: 3px solid var(--accent); border-radius: 7px; padding: 6px 10px;
}
.dc-cond-grid { display: grid; grid-template-columns: minmax(240px, 1.3fr) minmax(200px, 1fr) auto auto; gap: 12px; align-items: end; }
.dc-field { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.dc-check-row {
  display: flex; flex-wrap: wrap; gap: 10px 14px; align-items: center;
  min-height: 36px; padding: 4px 10px; border-radius: 8px;
  border: 1px solid var(--border); background: var(--bg-soft); font-size: 12.5px;
}
.dc-check-row .check { display: inline-flex; align-items: center; gap: 5px; cursor: pointer; margin: 0; }
.dc-compare-btn { min-height: 38px; padding: 0 22px; font-weight: 700; font-size: 13.5px; white-space: nowrap; }

.dc-results-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.dc-show-cols-wrap { display: inline-flex; align-items: center; gap: 6px; }
.dc-toolbar-label { font-size: 12px; font-weight: 600; color: var(--text-muted); white-space: nowrap; }
.dc-show-cols-wrap .ms__control { min-width: 190px; max-width: 260px; }
.dc-search-input { width: 185px; padding: 5px 9px; font-size: 12.5px; }
.dc-filter-select { width: auto; min-width: 145px; padding: 5px 9px; font-size: 12.5px; }

.dc-stats-strip { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
.dc-stat-pill {
  display: inline-flex; align-items: center; gap: 6px; padding: 5px 11px;
  border-radius: 999px; border: 1px solid var(--border); background: var(--bg-soft);
  color: var(--text); font-size: 12px; font-weight: 600; cursor: pointer;
}
.dc-stat-pill:hover, .dc-stat-pill.is-active { border-color: var(--accent); background: var(--accent-soft); }
.dc-stat-pill__num { font-weight: 750; font-variant-numeric: tabular-nums; }

.dc-empty-state { text-align: center; padding: 36px 16px; border: 1px dashed var(--border); border-radius: 10px; background: var(--bg-soft); }
.dc-empty-state__title { margin: 0 0 6px; font-size: 15px; font-weight: 700; }

.dc-table-wrap { width: 100%; max-height: 62vh; overflow: auto; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); }
.dc-table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
.dc-table th {
  position: sticky; top: 0; z-index: 3; background: var(--bg-soft);
  border-bottom: 1px solid var(--border); padding: 8px 10px; text-align: left; font-weight: 700; white-space: nowrap;
}
.dc-table td {
  padding: 7px 10px; border-bottom: 1px solid color-mix(in srgb, var(--border) 60%, transparent);
  vertical-align: top; max-width: 280px; overflow-wrap: anywhere;
}
.dc-table tbody tr:hover td { background: color-mix(in srgb, var(--accent) 6%, transparent); }

.dc-src-tag { display: inline-block; font-size: 10px; font-weight: 700; padding: 1px 5px; border-radius: 4px; color: #fff; margin-right: 5px; vertical-align: middle; }
.dc-badge { display: inline-flex; align-items: center; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; white-space: nowrap; }
.dc-badge--matched { color: #10b981; background: rgba(16, 185, 129, 0.14); border: 1px solid rgba(16, 185, 129, 0.35); }
.dc-badge--partial { color: #f59e0b; background: rgba(245, 158, 11, 0.14); border: 1px solid rgba(245, 158, 11, 0.35); }
.dc-badge--only { color: #ef4444; background: rgba(239, 68, 68, 0.14); border: 1px solid rgba(239, 68, 68, 0.35); }
.dc-badge--diff { color: #a855f7; background: rgba(168, 85, 247, 0.14); border: 1px solid rgba(168, 85, 247, 0.35); }

.dc-cell-missing { color: var(--text-faint); font-style: italic; }
.dc-cell-diff { background: rgba(245, 158, 11, 0.12) !important; font-weight: 600; }
.dc-cell-num { font-variant-numeric: tabular-nums; }

@media (max-width: 1020px) {
  .dc-presets-row { grid-template-columns: 1fr 1fr; }
  .dc-cond-grid { grid-template-columns: 1fr 1fr; }
  .dc-field--cta { grid-column: 1 / -1; }
  .dc-compare-btn { width: 100%; }
}
@media (max-width: 640px) {
  .page--calc { padding: 14px 12px 32px; }
  .dc-sources-grid, .dc-presets-row, .dc-cond-grid, .dc-src-selectors { grid-template-columns: 1fr; }
  .dc-search-input { width: 100%; }
}
```

### 3.3 `assets/js/multiselect.js`

```js
import { el, icon } from './core.js';

export class MultiSelect {
  constructor(mount, opts = {}) {
    this.opts = { placeholder: 'Select…', noun: 'selected', ...opts };
    this.options = [];
    this.selected = new Set();
    this.query = '';
    this.activeIndex = -1;
    this.open = false;

    this.root = el('div', { class: 'ms' });
    this.valueEl = el('span', { class: 'ms__value' });
    this.countEl = el('span', { class: 'ms__count', hidden: true });
    this.control = el('button', {
      class: 'ms__control',
      type: 'button',
      'aria-haspopup': 'listbox',
      'aria-expanded': 'false',
      onclick: () => this.toggle(),
      onkeydown: (e) => this.onControlKey(e),
    }, [this.valueEl, this.countEl, (() => {
      const c = icon('chevron', 14);
      c.classList.add('ms__chev');
      return c;
    })()]);

    this.search = el('input', {
      class: 'ms__search',
      type: 'text',
      placeholder: 'Search fields…',
      'aria-label': 'Search options',
      autocomplete: 'off',
      oninput: (e) => {
        this.query = e.target.value.toLowerCase();
        this.activeIndex = -1;
        this.renderList();
      },
      onkeydown: (e) => this.onSearchKey(e),
    });

    this.list = el('div', { class: 'ms__list', role: 'listbox', 'aria-multiselectable': 'true' });
    this.panel = el('div', { class: 'ms__panel' }, [
      this.search,
      el('div', { class: 'ms__actions' }, [
        el('button', { type: 'button', text: 'Select all', onclick: () => this.selectAll(true) }),
        el('button', { type: 'button', text: 'Clear', onclick: () => this.selectAll(false) }),
      ]),
      this.list,
    ]);

    this.root.append(this.control, this.panel);
    mount.replaceChildren(this.root);

    this.onDocPointer = (e) => { if (this.open && !this.root.contains(e.target)) this.close(); };
    document.addEventListener('pointerdown', this.onDocPointer);
    this.renderSummary();
  }

  setOptions(options, { keepSelection = false, selectAll = false } = {}) {
    this.options = options;
    const valid = new Set(options.map((o) => o.value));
    this.selected = keepSelection
      ? new Set([...this.selected].filter((v) => valid.has(v)))
      : new Set(selectAll ? options.map((o) => o.value) : []);
    this.query = '';
    this.search.value = '';
    this.renderList();
    this.renderSummary();
    this.emit();
  }

  getSelected() { return this.options.filter((o) => this.selected.has(o.value)).map((o) => o.value); }
  setSelected(values) {
    const valid = new Set(this.options.map((o) => o.value));
    this.selected = new Set(values.filter((v) => valid.has(v)));
    this.renderList();
    this.renderSummary();
    this.emit();
  }
  emit() { this.opts.onChange?.(this.getSelected()); }
  toggle() { this.open ? this.close() : this.openPanel(); }
  openPanel() {
    this.open = true;
    this.panel.classList.add('ms__panel--open');
    this.control.setAttribute('aria-expanded', 'true');
    this.search.focus();
  }
  close() {
    this.open = false;
    this.panel.classList.remove('ms__panel--open');
    this.control.setAttribute('aria-expanded', 'false');
    this.activeIndex = -1;
  }
  onControlKey(e) {
    if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.openPanel(); }
  }
  onSearchKey(e) {
    const visible = this.visibleOptions();
    if (e.key === 'Escape') { e.preventDefault(); this.close(); this.control.focus(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); this.activeIndex = Math.min(this.activeIndex + 1, visible.length - 1); this.renderList(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); this.activeIndex = Math.max(this.activeIndex - 1, 0); this.renderList(); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      const opt = visible[this.activeIndex] ?? (visible.length === 1 ? visible[0] : null);
      if (opt) this.toggleValue(opt.value);
    }
  }
  toggleValue(value) {
    this.selected.has(value) ? this.selected.delete(value) : this.selected.add(value);
    this.renderList();
    this.renderSummary();
    this.emit();
  }
  selectAll(on) {
    for (const o of this.visibleOptions()) on ? this.selected.add(o.value) : this.selected.delete(o.value);
    this.renderList();
    this.renderSummary();
    this.emit();
  }
  visibleOptions() { return this.query ? this.options.filter((o) => o.label.toLowerCase().includes(this.query)) : this.options; }
  renderSummary() {
    const n = this.selected.size;
    const { placeholder, noun } = this.opts;
    if (n === 0) {
      this.valueEl.textContent = placeholder;
      this.valueEl.classList.remove('ms__value--filled');
      this.countEl.hidden = true;
    } else {
      const names = this.getSelected().map((v) => this.options.find((o) => o.value === v)?.label ?? v);
      this.valueEl.textContent = n <= 2 ? names.join(', ') : `${n} ${noun}`;
      this.valueEl.classList.add('ms__value--filled');
      this.countEl.textContent = String(n);
      this.countEl.hidden = false;
    }
  }
  renderList() {
    const visible = this.visibleOptions();
    if (!visible.length) {
      this.list.replaceChildren(el('div', { class: 'ms__empty', text: this.options.length ? 'No matching fields' : 'Nothing to select yet' }));
      return;
    }
    this.list.replaceChildren(...visible.map((o, i) => el('label', {
      class: 'ms__opt',
      role: 'option',
      'aria-selected': this.selected.has(o.value) ? 'true' : 'false',
      dataset: { active: String(i === this.activeIndex) },
      onclick: (e) => { e.preventDefault(); this.toggleValue(o.value); },
    }, [
      el('input', { type: 'checkbox', checked: this.selected.has(o.value), tabIndex: -1 }),
      el('span', { class: 'ms__opt-text', text: o.label, title: o.label }),
      o.meta ? el('span', { class: 'ms__opt-meta', text: o.meta }) : null,
    ])));
  }
}
```

### 3.4 `assets/js/xlsx-reader.js` (Zero-dependency `.xlsx` ZIP/XML + CSV/TSV parser)

```js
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
```

### 3.5 `assets/js/xlsx.js` (Zero-dependency Excel `.xlsx` Exporter)

```js
const enc = new TextEncoder();

let CRC_TABLE = null;
function crcTable() {
  if (CRC_TABLE) return CRC_TABLE;
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c >>> 0;
  }
  CRC_TABLE = t;
  return t;
}

function crc32(buf) {
  const t = crcTable();
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) c = t[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

const u16 = (n) => [n & 0xFF, (n >>> 8) & 0xFF];
const u32 = (n) => [n & 0xFF, (n >>> 8) & 0xFF, (n >>> 16) & 0xFF, (n >>> 24) & 0xFF];

function dosStamp(d = new Date()) {
  const time = ((d.getHours() & 31) << 11) | ((d.getMinutes() & 63) << 5) | ((d.getSeconds() / 2) & 31);
  const date = (((d.getFullYear() - 1980) & 127) << 9) | (((d.getMonth() + 1) & 15) << 5) | (d.getDate() & 31);
  return { time, date };
}

function concat(chunks) {
  const total = chunks.reduce((n, c) => n + c.length, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) { out.set(c, at); at += c.length; }
  return out;
}

export function zip(files) {
  const { time, date } = dosStamp();
  const local = [];
  const central = [];
  let offset = 0;

  for (const file of files) {
    const name = enc.encode(file.name);
    const crc = crc32(file.data);
    const size = file.data.length;

    const header = Uint8Array.from([
      ...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0),
      ...u16(time), ...u16(date),
      ...u32(crc), ...u32(size), ...u32(size),
      ...u16(name.length), ...u16(0),
    ]);
    local.push(header, name, file.data);

    central.push(Uint8Array.from([
      ...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0),
      ...u16(time), ...u16(date),
      ...u32(crc), ...u32(size), ...u32(size),
      ...u16(name.length), ...u16(0), ...u16(0),
      ...u16(0), ...u16(0), ...u32(0),
      ...u32(offset),
    ]), name);

    offset += header.length + name.length + size;
  }

  const cd = concat(central);
  const end = Uint8Array.from([
    ...u32(0x06054b50), ...u16(0), ...u16(0),
    ...u16(files.length), ...u16(files.length),
    ...u32(cd.length), ...u32(offset), ...u16(0),
  ]);
  return concat([...local, cd, end]);
}

export function xmlEscape(value) {
  return String(value ?? '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const part = (name, xml) => ({ name, data: enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${xml}`) });

export function colLetter(index) {
  let n = index, out = '';
  do {
    out = String.fromCharCode(65 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return out;
}

const ref = (row, col) => `${colLetter(col)}${row + 1}`;

export function excelSerial(date) {
  const ms = date.getTime() - date.getTimezoneOffset() * 60000;
  return ms / 86400000 + 25569;
}

export const S = {
  DEFAULT: 0, HEADER: 1, TEXT: 2, WRAP: 3, LINK: 4, RED: 5,
  AMBER: 6, GREEN: 7, ACCENT: 8, BOLD: 9, DATE: 10, MUTED: 11,
};

const STYLES_XML = `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="8">
<font><sz val="11"/><color theme="1"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font>
<font><b/><sz val="11"/><color theme="1"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font>
<font><u/><sz val="11"/><color rgb="FF0563C1"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font>
<font><b/><sz val="11"/><color rgb="FF9C0006"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font>
<font><b/><sz val="11"/><color rgb="FF9C6500"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font>
<font><b/><sz val="11"/><color rgb="FF006100"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font>
<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font>
<font><sz val="11"/><color rgb="FF6B7280"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font>
</fonts>
<fills count="7">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFFFC7CE"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFFFEB9C"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFC6EFCE"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF5B5BD6"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFE0E7FF"/><bgColor indexed="64"/></patternFill></fill>
</fills>
<borders count="2">
<border><left/><right/><top/><bottom/><diagonal/></border>
<border>
<left style="thin"><color rgb="FFD9DCE3"/></left>
<right style="thin"><color rgb="FFD9DCE3"/></right>
<top style="thin"><color rgb="FFD9DCE3"/></top>
<bottom style="thin"><color rgb="FFD9DCE3"/></bottom>
<diagonal/>
</border>
</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="12">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="6" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="0" fontId="2" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="4" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="5" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="1" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="14" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="top"/></xf>
<xf numFmtId="0" fontId="7" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
<dxfs count="0"/>
<tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/>
</styleSheet>`;

function cellXml(cell, rowIndex, colIndex) {
  const at = ref(rowIndex, colIndex);
  const s = cell.style ?? S.TEXT;
  if (cell.type === 'date' && cell.value instanceof Date) return `<c r="${at}" s="${s}"><v>${excelSerial(cell.value)}</v></c>`;
  if (cell.type === 'number' && cell.value !== '' && cell.value != null) return `<c r="${at}" s="${s}"><v>${Number(cell.value)}</v></c>`;
  const text = String(cell.value ?? '');
  if (text === '') return `<c r="${at}" s="${s}"/>`;
  return `<c r="${at}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(text)}</t></is></c>`;
}

export function buildWorkbook({ sheetName = 'Sheet1', rows = [], widths = [], table = true, validations = [] }) {
  const colCount = rows.reduce((n, r) => Math.max(n, r.length), 1);
  const rowCount = Math.max(rows.length, 1);
  const range = `A1:${colLetter(colCount - 1)}${rowCount}`;
  const validationLastRow = Math.max(rowCount, 1) + 200;

  const links = [];
  for (const [r, row] of rows.entries()) {
    for (const [c, cell] of row.entries()) {
      if (cell?.link) links.push({ ref: ref(r, c), target: cell.link, id: `rId${links.length + 1}` });
    }
  }
  const tableRelId = `rId${links.length + 1}`;
  const colsXml = widths.length ? `<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` : '';
  const rowsXml = rows.map((row, r) => `<row r="${r + 1}"${r === 0 ? ' ht="26" customHeight="1"' : ''}>${row.map((cell, c) => cellXml(cell ?? {}, r, c)).join('')}</row>`).join('');
  const linksXml = links.length ? `<hyperlinks>${links.map((l) => `<hyperlink ref="${l.ref}" r:id="${l.id}"/>`).join('')}</hyperlinks>` : '';

  const dvEntries = validations.map((v) => ({ ...v, formula: `"${v.options.join(',')}"` })).filter((v) => v.options.length && v.formula.length <= 255);
  const dataValidationsXml = dvEntries.length
    ? `<dataValidations count="${dvEntries.length}">${dvEntries.map((v) => {
      const col = colLetter(v.colIndex);
      return `<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1" sqref="${col}2:${col}${validationLastRow}"><formula1>${xmlEscape(v.formula)}</formula1></dataValidation>`;
    }).join('')}</dataValidations>`
    : '';

  const sheetXml = `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<dimension ref="${range}"/>
<sheetViews><sheetView tabSelected="1" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="15"/>
${colsXml}
<sheetData>${rowsXml}</sheetData>
${dataValidationsXml}
${linksXml}
<pageMargins left="0.4" right="0.4" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>
<pageSetup orientation="landscape" fitToWidth="1" paperSize="9"/>
${table ? `<tableParts count="1"><tablePart r:id="${tableRelId}"/></tableParts>` : ''}
</worksheet>`;

  const sheetRels = `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${links.map((l) => `<Relationship Id="${l.id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${xmlEscape(l.target)}" TargetMode="External"/>`).join('\n')}
${table ? `<Relationship Id="${tableRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/table" Target="../tables/table1.xml"/>` : ''}
</Relationships>`;

  const headers = [];
  for (let c = 0; c < colCount; c++) {
    let name = String(rows[0]?.[c]?.value ?? '').trim() || `Column ${c + 1}`;
    let n = 2;
    while (headers.includes(name)) name = `${rows[0]?.[c]?.value ?? 'Column'} ${n++}`;
    headers.push(name);
  }

  const tableXml = `<table xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" id="1" name="DataTable" displayName="DataTable" ref="${range}" totalsRowShown="0" headerRowCount="1">
<autoFilter ref="${range}"/>
<tableColumns count="${colCount}">${headers.map((h, i) => `<tableColumn id="${i + 1}" name="${xmlEscape(h)}"/>`).join('')}</tableColumns>
<tableStyleInfo name="TableStyleLight8" showFirstColumn="0" showLastColumn="0" showRowStripes="1" showColumnStripes="0"/>
</table>`;

  const files = [
    part('[Content_Types].xml', `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-officedocument.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
${table ? '<Override PartName="/xl/tables/table1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml"/>' : ''}
</Types>`),
    part('_rels/.rels', `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`),
    part('xl/workbook.xml', `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets><sheet name="${xmlEscape(sheetName.slice(0, 31))}" sheetId="1" r:id="rId1"/></sheets>
</workbook>`),
    part('xl/_rels/workbook.xml.rels', `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`),
    part('xl/styles.xml', STYLES_XML),
    part('xl/worksheets/sheet1.xml', sheetXml),
  ];

  if (links.length || table) files.push(part('xl/worksheets/_rels/sheet1.xml.rels', sheetRels));
  if (table) files.push(part('xl/tables/table1.xml', tableXml));

  return new Blob([zip(files)], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}
```

### 3.6 `assets/js/config.js` & `assets/js/google-sheets.js` (Encrypted OAuth Config + Google Sheets Reader)

#### `assets/js/config.js`

```js
/**
 * Encrypted Google OAuth Client ID (PBKDF2 SHA-256 + AES-256-GCM).
 * Resolved automatically in memory when a user clicks Connect with Google.
 * Each visitor signs in with their own Google account and reads/saves from
 * their own Google Drive / Google Sheets.
 */
const GOOGLE_CLIENT_RE = /^[\w-]+\.apps\.googleusercontent\.com$/;
const OAUTH_KEY_PARTS = ['02', '05'];

export const ENCRYPTED_GOOGLE_CLIENT_ID = {
  v: 1,
  salt: 'Rji5MhG6HefNGSMRi4Bp/Q==',
  iv: 'jeUQsbl5lbH00k0N',
  ct: 'kObW7vuDZKwvZLG81CxUrXOmBwrppwk1Q6qSjp8WaIIGToTUDyWpoxh5T04iPz0dH7WR0k73t1yVCP2nLTAwL9O5Mwr5ut161N/ziJmSVn3iqpqV4+lG8Q==',
};

let resolvedClientId = '';
const b64ToBytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

export async function resolveGoogleClientId() {
  if (resolvedClientId) return resolvedClientId;
  if (!globalThis.crypto?.subtle) {
    throw new Error('Web Crypto API is unavailable in this browser.');
  }
  const enc = new TextEncoder();
  const keyMat = await crypto.subtle.importKey(
    'raw',
    enc.encode(OAUTH_KEY_PARTS.join('')),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  const key = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: b64ToBytes(ENCRYPTED_GOOGLE_CLIENT_ID.salt),
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMat,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );
  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: b64ToBytes(ENCRYPTED_GOOGLE_CLIENT_ID.iv) },
    key,
    b64ToBytes(ENCRYPTED_GOOGLE_CLIENT_ID.ct),
  );
  const clientId = new TextDecoder().decode(plainBuf).trim();
  if (!GOOGLE_CLIENT_RE.test(clientId)) {
    throw new Error('Invalid Google OAuth Client ID.');
  }
  resolvedClientId = clientId;
  return clientId;
}

export const GOOGLE_CLIENT_ID = '';

export const isGoogleConfigured = () =>
  Boolean(ENCRYPTED_GOOGLE_CLIENT_ID?.ct && ENCRYPTED_GOOGLE_CLIENT_ID?.salt && ENCRYPTED_GOOGLE_CLIENT_ID?.iv);
```

#### `assets/js/google-sheets.js`

```js
import { isGoogleConfigured, resolveGoogleClientId } from './config.js';

const GIS_SRC = 'https://accounts.google.com/gsi/client';
const READ_SCOPE = 'https://www.googleapis.com/auth/spreadsheets.readonly';
const SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets';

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

let readTokenClient = null;
let cachedReadToken = null;

export function parseGoogleSpreadsheetUrl(rawInput) {
  const txt = String(rawInput || '').trim();
  if (!txt) return null;
  const idMatch = /\/spreadsheets\/d\/([a-zA-Z0-9-_]{15,})/.exec(txt);
  const gidMatch = /[?&#]gid=(\d+)/.exec(txt);
  if (idMatch) return { spreadsheetId: idMatch[1], gid: gidMatch ? gidMatch[1] : '' };
  if (/^[a-zA-Z0-9-_]{20,}$/.test(txt)) return { spreadsheetId: txt, gid: '' };
  return null;
}

async function readAccessToken({ forcePrompt = false, allowPrompt = true } = {}) {
  if (!forcePrompt && cachedReadToken && Date.now() < cachedReadToken.expires_at - 30_000) {
    return cachedReadToken.access_token;
  }
  if (!allowPrompt) {
    throw Object.assign(new Error('Connect with Google to read private or shared Spreadsheets.'), { code: 'AUTH_REQUIRED' });
  }

  const [clientId] = await Promise.all([resolveGoogleClientId(), loadGis()]);
  readTokenClient ??= google.accounts.oauth2.initTokenClient({
    client_id: clientId,
    scope: READ_SCOPE,
    callback: () => {},
  });

  return new Promise((resolve, reject) => {
    readTokenClient.callback = (resp) => {
      if (resp.error) return reject(new Error(resp.error_description || resp.error));
      cachedReadToken = {
        access_token: resp.access_token,
        expires_at: Date.now() + (resp.expires_in ?? 3600) * 1000,
      };
      resolve(resp.access_token);
    };
    readTokenClient.error_callback = (err) => reject(new Error(err?.message || 'Google sign-in was cancelled.'));
    readTokenClient.requestAccessToken({ prompt: forcePrompt ? 'consent' : (cachedReadToken ? '' : 'consent') });
  });
}

export function getGoogleReadAuthState() {
  const connected = !!(cachedReadToken && Date.now() < cachedReadToken.expires_at - 30_000);
  return { configured: isGoogleConfigured(), connected };
}

export async function connectGoogleSheetsReader({ forcePrompt = false } = {}) {
  if (!isGoogleConfigured()) throw new Error('Google Sheets integration is not configured.');
  const token = await readAccessToken({ forcePrompt, allowPrompt: true });
  return { token, connected: true };
}

export function disconnectGoogleSheetsReader() {
  if (cachedReadToken?.access_token && window.google?.accounts?.oauth2?.revoke) {
    try { google.accounts.oauth2.revoke(cachedReadToken.access_token); } catch {}
  }
  cachedReadToken = null;
}

export async function readGoogleSpreadsheetMeta(spreadsheetId, { allowPrompt = false } = {}) {
  const token = await readAccessToken({ allowPrompt });
  const url = `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}?fields=properties.title,sheets(properties(sheetId,title))`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error?.message || `Could not open Google Spreadsheet (${res.status}).`);
  return {
    title: data?.properties?.title || 'Google Spreadsheet',
    tabs: (data?.sheets || []).map((s) => ({
      sheetId: String(s.properties?.sheetId ?? ''),
      title: s.properties?.title || 'Sheet1',
    })),
  };
}

export async function readGoogleSpreadsheetValues(spreadsheetId, sheetTitle, { allowPrompt = false } = {}) {
  const token = await readAccessToken({ allowPrompt });
  const safeTab = `'${String(sheetTitle || 'Sheet1').replace(/'/g, "''")}'!A1:ZZ25000`;
  const url = `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(safeTab)}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error?.message || `Could not read tab "${sheetTitle}" (${res.status}).`);
  return Array.isArray(data?.values) ? data.values : [];
}

export async function tryFetchPublicGoogleCsv(spreadsheetId, { gid = '', sheetTitle = '' } = {}) {
  const params = new URLSearchParams({ tqx: 'out:csv' });
  if (sheetTitle) params.set('sheet', sheetTitle);
  else if (gid) params.set('gid', gid);
  const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(spreadsheetId)}/gviz/tq?${params}`;
  let res;
  try {
    res = await fetch(url, { mode: 'cors' });
  } catch {
    throw Object.assign(new Error('Browser could not read sheet directly — connect Google or upload .xlsx/.csv.'), { code: 'AUTH_REQUIRED' });
  }
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (!res.ok || ct.includes('text/html')) {
    throw Object.assign(new Error('This Google Sheet requires Google Sign-In (or "Anyone with the link" access).'), { code: 'AUTH_REQUIRED' });
  }
  return await res.text();
}
```

### 3.7 `assets/js/data-calculation.js` (Complete Logic — Comparison Engine + Presets + Export)

```js
import { $, el, initPage, copyText, download, downloadBlob, toast } from './core.js';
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
  tryFetchPublicGoogleCsv,
} from './google-sheets.js';

initPage({ active: 'data-calculation', base: '../' });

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
  emptyState: $('#dc-empty-state'),
  tableWrap: $('#dc-table-wrap'),
  thead: $('#dc-result-thead'),
  tbody: $('#dc-result-tbody'),
};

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
  if (src.tabs.length && src.sheetData.has(src.tabs[0].name)) return src.tabs[0].name;
  return src.sheetData.keys().next().value || '';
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
  const loadedCount = state.sources.filter((s) => getSourceTable(s) !== null).length;
  ui.sourceCount.textContent = `${state.sources.length} / ${MAX_SOURCES} Sources`;
  ui.addSourceBtn.disabled = state.sources.length >= MAX_SOURCES;
  ui.readyHint.textContent = loadedCount < 2
    ? `Load ${2 - loadedCount} more source${2 - loadedCount === 1 ? '' : 's'} to compare`
    : `${loadedCount} sources ready · Pick condition & click Compare Now`;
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
      src.spreadsheetId = gInfo.spreadsheetId;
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
        const csvText = await tryFetchPublicGoogleCsv(gInfo.spreadsheetId, { gid: gInfo.gid, sheetTitle: src.selectedTab || '' });
        const tabName = src.selectedTab || (gInfo.gid ? `gid:${gInfo.gid}` : 'Sheet1');
        src.tabs = [{ name: tabName, sheetId: gInfo.gid || tabName }];
        src.sheetData.set(tabName, normalizeHeaderRow(parseDelimitedText(csvText)));
        src.selectedTab = tabName;
        src.fileName = `Google Sheet (${gInfo.spreadsheetId.slice(0, 8)}…)`;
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
    const activeTab = getActiveTabName(src);
    const tabListId = `dc-tabs-${src.uid}`;
    const colListId = `dc-cols-${src.uid}`;

    const fileInput = el('input', {
      type: 'file', class: 'dc-file-input', accept: '.xlsx,.xlsm,.csv,.tsv,.txt',
      onchange: (e) => { const f = e.target.files?.[0]; if (f) loadUploadedFile(src, f); e.target.value = ''; },
    });
    const urlInput = el('input', {
      type: 'text', class: 'input', placeholder: 'Paste Google Spreadsheet URL or CSV/XLSX link...', value: src.url,
      oninput: (e) => { src.url = e.target.value; },
      onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); loadSourceUrl(src, { allowPrompt: getGoogleReadAuthState().connected }); } },
    });
    const tabInput = el('input', {
      type: 'text', class: 'input', list: tabListId, placeholder: 'Tab name (e.g. Sheet1)', value: src.selectedTab || activeTab,
      oninput: (e) => {
        src.selectedTab = e.target.value;
        if (src.sheetData.has(src.selectedTab)) { autoPickKeyColumn(src); renderSourcesGrid(); updateReadyStatus(); }
      },
      onchange: (e) => {
        const nextTab = e.target.value.trim();
        src.selectedTab = nextTab;
        if (src.kind === 'gsheet' && src.spreadsheetId && nextTab) fetchGoogleTab(src, nextTab, { allowPrompt: getGoogleReadAuthState().connected });
        else if (src.sheetData.has(nextTab)) { autoPickKeyColumn(src); renderSourcesGrid(); updateReadyStatus(); }
      },
    });
    const tabDatalist = el('datalist', { id: tabListId }, src.tabs.map((t) => el('option', { value: t.name })));
    const tabSelect = src.tabs.length > 1 ? el('select', {
      class: 'select', 'aria-label': `Select tab for ${src.label}`,
      onchange: (e) => {
        src.selectedTab = e.target.value;
        if (src.kind === 'gsheet' && src.spreadsheetId && !src.sheetData.has(src.selectedTab)) fetchGoogleTab(src, src.selectedTab, { allowPrompt: getGoogleReadAuthState().connected });
        else { autoPickKeyColumn(src); renderSourcesGrid(); updateReadyStatus(); }
      },
    }, src.tabs.map((t) => el('option', { value: t.name, text: t.name, selected: t.name === (src.selectedTab || activeTab) ? '' : null }))) : null;

    const colInput = el('input', {
      type: 'text', class: 'input', list: colListId, placeholder: 'Compare column (e.g. Email, ID, A)', value: src.keyColumn,
      oninput: (e) => { src.keyColumn = e.target.value; },
      onchange: (e) => { src.keyColumn = e.target.value.trim(); },
    });
    const colDatalist = el('datalist', { id: colListId }, (tbl?.headers || []).map((h, ci) => el('option', { value: h, text: `${h} (${colIndexToLetter(ci)})` })));
    const colSelect = tbl?.headers?.length ? el('select', {
      class: 'select', 'aria-label': `Select compare column for ${src.label}`,
      onchange: (e) => { src.keyColumn = e.target.value; colInput.value = src.keyColumn; },
    }, tbl.headers.map((h) => el('option', { value: h, text: h, selected: h.toLowerCase() === src.keyColumn.toLowerCase() ? '' : null }))) : null;

    const statusText = src.loading ? 'Loading…' : src.error ? 'Error' : tbl ? `${tbl.dataRows.length.toLocaleString()} rows · ${tbl.headers.length} cols` : 'Not loaded';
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
        el('button', { type: 'button', class: 'btn btn--sm', text: src.loading ? 'Loading…' : 'Load URL', disabled: src.loading ? '' : null, onclick: () => loadSourceUrl(src, { allowPrompt: getGoogleReadAuthState().connected }) }),
      ]),
      el('div', { class: 'dc-drop-row' }, [
        el('span', { class: 'dc-drop-row__label', text: src.fileName ? `Loaded: ${src.fileName}` : 'Drop .xlsx / .csv here or choose file' }),
        fileInput,
        el('button', { type: 'button', class: 'btn btn--sm', text: 'Upload File', onclick: () => fileInput.click() }),
      ]),
      el('div', { class: 'dc-src-selectors' }, [
        el('div', { class: 'dc-src-field' }, [el('label', { text: 'Tab / Sheet Name' }), el('div', { class: 'dc-combo' }, [tabSelect, tabInput, tabDatalist])]),
        el('div', { class: 'dc-src-field' }, [el('label', { text: 'Compare Column (Key)' }), el('div', { class: 'dc-combo' }, [colSelect, colInput, colDatalist])]),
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
    const keyIdx = resolveColumnIndex(tbl.headers, src.keyColumn.trim() || tbl.headers[0] || '');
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
  ui.resultCount.textContent = `${filteredRows.length.toLocaleString()} row${filteredRows.length === 1 ? '' : 's'}`;
  const canExport = state.hasRunCompare && filteredRows.length > 0 && activeCols.length > 0;
  ui.copyBtn.disabled = !canExport;
  ui.exportCsvBtn.disabled = !canExport;
  ui.exportXlsxBtn.disabled = !canExport;
  if (!hasData) return;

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
  if (filteredRows.length > MAX_RENDER) ui.resultCount.textContent = `Showing ${MAX_RENDER.toLocaleString()} of ${filteredRows.length.toLocaleString()} rows`;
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
    const pendingAuthSources = state.sources.filter((s) => s.needsGoogleAuth && s.url.trim());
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

applyPresetConfig(ui.presetSelect?.value || 'all-union');
updateGoogleAuthButton();
renderSourcesGrid();
updateReadyStatus();
renderResultTable();
```

---

## PART 4 — Setup Checklist in Another Repo

1. Create folder structure:
   ```text
   _headers                      (Cloudflare Pages COOP: same-origin-allow-popups + security headers)
   index.html
   tools/
     data-calculation.html
   assets/
     images/logo-blu-trans.png   (your navbar logo)
     css/
       app.css                   (Part 2.2 + 2.3 styles)
       data-calculation.css      (Part 3.2 styles)
     js/
       theme-boot.js             (Part 2.1)
       core.js                   (Part 2.4 — exports $, el, icon, mountNav, initPage, toast, etc.)
       config.js                 (Part 3.6 — encrypted OAuth client ID + resolveGoogleClientId)
       multiselect.js            (Part 3.3)
       xlsx-reader.js            (Part 3.4)
       xlsx.js                   (copy assets/js/xlsx.js from this repo for native .xlsx export)
       google-sheets.js          (Part 3.6)
       data-calculation.js       (Part 3.7)
   ```
2. Update `TOOLS` inside `core.js` so `mainTools` (`!t.more`) and `More Tools` dropdown (`t.more`) point to your new repo's tool filenames/routes.
3. For private Google Spreadsheets in the new repo:
   - Use `assets/js/config.js` (or generate a new encrypted payload via `GOOGLE_AUTH_CONFIG_PORTABLE.md`), enable **Google Sheets API** in Google Cloud Console, and add your new domain/localhost to **Authorized JavaScript origins**.
   - Public Google Sheets ("Anyone with the link") work out of the box with **zero OAuth setup** via `tryFetchPublicGoogleCsv`.
4. Ensure CSP `<meta>` on every HTML page includes `https://accounts.google.com` in `script-src`/`frame-src` and `https://sheets.googleapis.com https://docs.google.com https://*.googleusercontent.com` in `connect-src`.
