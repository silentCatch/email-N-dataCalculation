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
        el('button', { type: 'button', class: 'ms__done-btn', text: 'Done', onclick: () => this.close() }),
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
    const rect = this.control.getBoundingClientRect();
    const alignLeft = rect.right < 330 || rect.left < 180;
    this.panel.style.left = alignLeft ? '0' : 'auto';
    this.panel.style.right = alignLeft ? 'auto' : '0';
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
