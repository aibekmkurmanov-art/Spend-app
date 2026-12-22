import {
  loadState,
  saveState,
  clearAllData,
  resetToDemo,
  START_MONTH,
  START_DATE,
  getEffectiveCurrentMonth,
  getMaxNavigableMonth,
  defaultDateForMonth,
  shiftMonth,
  formatMonthLabel,
  formatShortMonth,
  formatEUR,
  formatEURSmart,
  formatDateShort,
  getMonthIncome,
  setMonthIncome,
  ensureFixedCostsForMonth,
  addVariableExpense,
  updateVariableExpense,
  deleteExpense,
  addFixedTemplate,
  updateFixedTemplate,
  toggleFixedTemplate,
  deleteFixedTemplate,
  addCustomBucket,
  deleteCustomBucket,
  getBucketById,
  getSubBucketName,
  getActiveFixedMonthlyTotal,
  getFixedTotalsByKind,
  getMonthSummary,
  getMonthlySeries,
  exportToCSV,
  exportToJSON,
  importFromJSON,
} from './store.js';

import { getBucketIcon } from './icons.js';
import { renderMonthlyBarChart, renderBucketBreakdown } from './charts.js';

const ui = {
  state: loadState(),
  activeTab: 'overview',
  selectedMonth: getEffectiveCurrentMonth(),
  filterBucket: null,
  filterSub: null,
  foodExpandedTrends: true,
  fixedListExpanded: false,
  chartMode: 'total',
  // Sheet / modal state
  editingExpenseId: null,
  formBucketId: 'food',
  formSubId: 'groceries',
  editingFixedId: null,
  formFixedKind: 'bill',
  incomeApplyFuture: true,
  activeOverlayId: null,
  toastTimer: null,
};

// Elements
const viewRoot = document.getElementById('view-root');
const appScroll = document.getElementById('app-scroll');
const navTabs = Array.from(document.querySelectorAll('.nav-tab'));
const toastEl = document.getElementById('toast');
const previewDataToggle = document.getElementById('preview-data-toggle');

// Food modal elements
const foodModal = document.getElementById('food-modal');
const foodModalIcon = document.getElementById('food-modal-icon');
const foodModalTotal = document.getElementById('food-modal-total');
const foodModalOptions = document.getElementById('food-modal-options');
const foodModalFooterBtn = document.getElementById('food-modal-footer-btn');

// Income sheet elements
const incomeSheet = document.getElementById('income-sheet');
const incomeSheetTitle = document.getElementById('income-sheet-title');
const incomeForm = document.getElementById('income-form');
const incAmountInput = document.getElementById('inc-amount');
const incFutureToggle = document.getElementById('inc-future-toggle');
const incError = document.getElementById('inc-error');
const incClearBtn = document.getElementById('inc-clear-btn');

// Expense sheet elements
const expenseSheet = document.getElementById('expense-sheet');
const expenseForm = document.getElementById('expense-form');
const expenseSheetTitle = document.getElementById('expense-sheet-title');
const expAmountInput = document.getElementById('exp-amount');
const expBucketChips = document.getElementById('exp-bucket-chips');
const expSubWrap = document.getElementById('exp-sub-wrap');
const expSubChips = document.getElementById('exp-sub-chips');
const expNoteInput = document.getElementById('exp-note');
const expDateInput = document.getElementById('exp-date');
const expError = document.getElementById('exp-error');
const expSaveBtn = document.getElementById('exp-save-btn');
const expDeleteBtn = document.getElementById('exp-delete-btn');

// Fixed sheet elements
const fixedSheet = document.getElementById('fixed-sheet');
const fixedForm = document.getElementById('fixed-form');
const fixedSheetTitle = document.getElementById('fixed-sheet-title');
const fxAmountInput = document.getElementById('fx-amount');
const fxKindChips = document.getElementById('fx-kind-chips');
const fxNameInput = document.getElementById('fx-name');
const fxError = document.getElementById('fx-error');
const fxSaveBtn = document.getElementById('fx-save-btn');
const fxDeleteBtn = document.getElementById('fx-delete-btn');

// Search sheet elements
const searchSheet = document.getElementById('search-sheet');
const searchInput = document.getElementById('search-input');
const searchClearBtn = document.getElementById('search-clear-btn');
const searchSummary = document.getElementById('search-summary');
const searchResults = document.getElementById('search-results');

// Settings sheet elements
const settingsSheet = document.getElementById('settings-sheet');
const settingsBucketsList = document.getElementById('settings-buckets-list');
const addBucketForm = document.getElementById('add-bucket-form');
const newBucketNameInput = document.getElementById('new-bucket-name');
const importFileInput = document.getElementById('import-file-input');

ensureFixedCostsForMonth(ui.state, ui.selectedMonth);

function showToast(message, { undoAction = null, duration } = {}) {
  clearTimeout(ui.toastTimer);
  toastEl.innerHTML = '';

  const textSpan = document.createElement('span');
  textSpan.textContent = message;
  toastEl.appendChild(textSpan);

  if (typeof undoAction === 'function') {
    let undone = false;
    const undoBtn = document.createElement('button');
    undoBtn.type = 'button';
    undoBtn.className = 'toast-undo-btn';
    undoBtn.textContent = 'Undo';
    undoBtn.addEventListener('click', () => {
      if (undone) return;
      undone = true;
      undoAction();
      showToast('Restored', { duration: 1600 });
    });
    toastEl.appendChild(undoBtn);
  }

  toastEl.classList.add('is-visible');
  const timeout = duration !== undefined ? duration : (undoAction ? 5000 : 2100);
  ui.toastTimer = setTimeout(() => {
    toastEl.classList.remove('is-visible');
  }, timeout);
}

function parseAmount(raw) {
  const cleaned = String(raw || '')
    .trim()
    .replace(/\s+/g, '')
    .replace(',', '.');
  if (!cleaned) return NaN;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : NaN;
}

function formatHeroHTML(amount) {
  const formatted = formatEUR(amount);
  const dotIdx = formatted.lastIndexOf('.');
  if (dotIdx === -1) return formatted;
  const whole = formatted.slice(0, dotIdx);
  const cents = formatted.slice(dotIdx);
  return `${whole}<span class="cents">${cents}</span>`;
}

function escapeHTML(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function updatePreviewToggleLabel() {
  if (!previewDataToggle) return;
  previewDataToggle.textContent = ui.state.isDemo ? 'Start fresh' : 'Load sample';
}

function switchMonth(delta) {
  const next = shiftMonth(ui.selectedMonth, delta);
  const maxMonth = getMaxNavigableMonth(ui.state);
  if (next < START_MONTH || next > maxMonth) return;
  ui.selectedMonth = next;
  ensureFixedCostsForMonth(ui.state, ui.selectedMonth);
  ui.filterBucket = null;
  ui.filterSub = null;
  render();
}

function setActiveMonth(monthKey) {
  ui.selectedMonth = monthKey < START_MONTH ? START_MONTH : monthKey;
  ensureFixedCostsForMonth(ui.state, ui.selectedMonth);
  ui.filterBucket = null;
  ui.filterSub = null;
  render();
}

function setTab(tab) {
  if (ui.activeTab === tab) {
    appScroll.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  ui.activeTab = tab;
  appScroll.scrollTop = 0;
  render();
}

/* =========================================================
   OVERLAYS (SHEETS + FOOD POPUP MODAL)
   ========================================================= */

function closeAllOverlays() {
  [foodModal, incomeSheet, expenseSheet, fixedSheet, searchSheet, settingsSheet].forEach((el) => {
    el.classList.remove('is-open');
    el.setAttribute('aria-hidden', 'true');
  });
  ui.activeOverlayId = null;
}

function openOverlay(el) {
  closeAllOverlays();
  ui.activeOverlayId = el.id;
  el.classList.add('is-open');
  el.setAttribute('aria-hidden', 'false');
}

/* Food Subcategory Popup (ONLY shown when tapping Food bucket) */
function openFoodModal() {
  const summary = getMonthSummary(ui.state, ui.selectedMonth);
  const foodBucket = ui.state.buckets.find((b) => b.id === 'food');
  if (!foodBucket) return;

  foodModalIcon.innerHTML = getBucketIcon('food', 18);
  foodModalTotal.textContent = `${formatEUR(summary.byBucket.food || 0)} in ${formatShortMonth(ui.selectedMonth)}`;
  foodModalOptions.innerHTML = '';

  foodBucket.subcategories.forEach((sub) => {
    const isSelected = ui.filterBucket === 'food' && ui.filterSub === sub.id;
    const subAmt = summary.foodSubtotals[sub.id] || 0;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `modal-option ${isSelected ? 'is-selected' : ''}`;
    btn.innerHTML = `
      <div class="modal-option-left">
        <span class="modal-option-icon">${getBucketIcon(sub.id, 17)}</span>
        <span class="modal-option-name">${escapeHTML(sub.name)}</span>
      </div>
      <div class="modal-option-right">
        <span class="modal-option-amt tabular">${formatEUR(subAmt)}</span>
        <span class="modal-check" aria-hidden="true">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
        </span>
      </div>
    `;
    btn.addEventListener('click', () => {
      if (isSelected) {
        ui.filterBucket = null;
        ui.filterSub = null;
      } else {
        ui.filterBucket = 'food';
        ui.filterSub = sub.id;
      }
      closeAllOverlays();
      render();
    });
    foodModalOptions.appendChild(btn);
  });

  if (ui.filterBucket === 'food' && ui.filterSub === null) {
    foodModalFooterBtn.textContent = 'Clear filter';
    foodModalFooterBtn.onclick = () => {
      ui.filterBucket = null;
      ui.filterSub = null;
      closeAllOverlays();
      render();
    };
  } else {
    foodModalFooterBtn.textContent = 'All Food';
    foodModalFooterBtn.onclick = () => {
      ui.filterBucket = 'food';
      ui.filterSub = null;
      closeAllOverlays();
      render();
    };
  }

  openOverlay(foodModal);
}

function syncAmountWidth(inputEl) {
  if (!inputEl) return;
  const text = inputEl.value || inputEl.placeholder || '0.00';
  const dots = (text.match(/[.,]/g) || []).length;
  const others = text.length - dots;
  const ch = Math.max(2.4, others * 0.96 + dots * 0.4 + 0.25);
  inputEl.style.width = `${ch}ch`;
}

/* Monthly Income Sheet */
function openIncomeSheet() {
  const current = getMonthIncome(ui.state, ui.selectedMonth);
  incomeSheetTitle.textContent = `${formatShortMonth(ui.selectedMonth)} income`;
  incAmountInput.value = current > 0 ? Number(current).toFixed(2) : '';
  syncAmountWidth(incAmountInput);
  incError.textContent = '';
  ui.incomeApplyFuture = true;
  incFutureToggle.classList.add('is-on');
  incFutureToggle.setAttribute('aria-checked', 'true');
  incClearBtn.hidden = current <= 0;
  openOverlay(incomeSheet);
  setTimeout(() => incAmountInput.focus(), 180);
}

/* Expense Sheet */
function renderExpenseSheetChips() {
  expBucketChips.innerHTML = '';
  ui.state.buckets.forEach((b) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `glass-chip ${ui.formBucketId === b.id ? 'is-selected' : ''}`;
    btn.innerHTML = `
      <span class="glass-chip-icon">${getBucketIcon(b.id, 14)}</span>
      <span>${escapeHTML(b.name)}</span>
    `;
    btn.addEventListener('click', () => {
      ui.formBucketId = b.id;
      if (b.id === 'food' && !ui.formSubId) {
        ui.formSubId = b.subcategories[0]?.id || 'groceries';
      }
      renderExpenseSheetChips();
    });
    expBucketChips.appendChild(btn);
  });

  const foodBucket = ui.state.buckets.find((b) => b.id === 'food');
  const showSubs = ui.formBucketId === 'food' && foodBucket && foodBucket.subcategories.length > 0;
  expSubWrap.classList.toggle('is-open', Boolean(showSubs));

  expSubChips.innerHTML = '';
  if (showSubs) {
    foodBucket.subcategories.forEach((sub) => {
      const sBtn = document.createElement('button');
      sBtn.type = 'button';
      sBtn.className = `glass-chip is-sub ${ui.formSubId === sub.id ? 'is-selected' : ''}`;
      sBtn.innerHTML = `
        <span class="glass-chip-icon">${getBucketIcon(sub.id, 13)}</span>
        <span>${escapeHTML(sub.name)}</span>
      `;
      sBtn.addEventListener('click', () => {
        ui.formSubId = sub.id;
        renderExpenseSheetChips();
      });
      expSubChips.appendChild(sBtn);
    });
  }
}

function openAddExpenseSheet() {
  ui.editingExpenseId = null;
  expenseSheetTitle.textContent = 'Add expense';
  expSaveBtn.querySelector('span').textContent = 'Save expense';
  expDeleteBtn.hidden = true;
  expAmountInput.value = '';
  syncAmountWidth(expAmountInput);
  expNoteInput.value = '';
  expDateInput.value = defaultDateForMonth(ui.selectedMonth);
  expError.textContent = '';

  ui.formBucketId = ui.filterBucket || 'food';
  ui.formSubId = ui.formBucketId === 'food' ? (ui.filterSub || 'groceries') : null;

  renderExpenseSheetChips();
  openOverlay(expenseSheet);
  setTimeout(() => expAmountInput.focus(), 180);
}

function openEditExpenseSheet(expense) {
  ui.editingExpenseId = expense.id;
  expenseSheetTitle.textContent = 'Edit expense';
  expSaveBtn.querySelector('span').textContent = 'Update expense';
  expDeleteBtn.hidden = false;
  expAmountInput.value = Number(expense.amount).toFixed(2);
  syncAmountWidth(expAmountInput);
  expNoteInput.value = expense.note || '';
  expDateInput.value = expense.date || defaultDateForMonth(ui.selectedMonth);
  expError.textContent = '';

  ui.formBucketId = getBucketById(ui.state, expense.bucketId) ? expense.bucketId : 'other';
  ui.formSubId = ui.formBucketId === 'food' ? (expense.subBucketId || 'groceries') : null;

  renderExpenseSheetChips();
  openOverlay(expenseSheet);
}

function renderFixedKindChips() {
  if (!fxKindChips) return;
  fxKindChips.innerHTML = '';
  [
    { id: 'bill', label: 'Bill' },
    { id: 'subscription', label: 'Subscription' },
  ].forEach((opt) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `glass-chip ${ui.formFixedKind === opt.id ? 'is-selected' : ''}`;
    btn.innerHTML = `
      <span class="glass-chip-icon">${getBucketIcon(opt.id, 14)}</span>
      <span>${opt.label}</span>
    `;
    btn.addEventListener('click', () => {
      ui.formFixedKind = opt.id;
      renderFixedKindChips();
    });
    fxKindChips.appendChild(btn);
  });
}

function openAddFixedSheet() {
  ui.editingFixedId = null;
  ui.formFixedKind = 'bill';
  fixedSheetTitle.textContent = 'Add fixed cost';
  fxSaveBtn.querySelector('span').textContent = 'Save fixed cost';
  fxDeleteBtn.hidden = true;
  fxAmountInput.value = '';
  syncAmountWidth(fxAmountInput);
  fxNameInput.value = '';
  fxError.textContent = '';
  renderFixedKindChips();
  openOverlay(fixedSheet);
  setTimeout(() => fxAmountInput.focus(), 180);
}

function openEditFixedSheet(tpl) {
  ui.editingFixedId = tpl.id;
  ui.formFixedKind = tpl.kind === 'subscription' ? 'subscription' : 'bill';
  fixedSheetTitle.textContent = 'Edit fixed cost';
  fxSaveBtn.querySelector('span').textContent = 'Update fixed cost';
  fxDeleteBtn.hidden = false;
  fxAmountInput.value = Number(tpl.amount).toFixed(2);
  syncAmountWidth(fxAmountInput);
  fxNameInput.value = tpl.name || '';
  fxError.textContent = '';
  renderFixedKindChips();
  openOverlay(fixedSheet);
}

function renderSettingsBuckets() {
  settingsBucketsList.innerHTML = '';
  ui.state.buckets.forEach((b) => {
    const tag = document.createElement('div');
    tag.className = 'bucket-tag';
    const icon = document.createElement('span');
    icon.style.display = 'inline-flex';
    icon.innerHTML = getBucketIcon(b.id, 13);
    const label = document.createElement('span');
    label.textContent = b.id === 'food' ? `${b.name} (3)` : b.name;
    tag.append(icon, label);

    if (!b.builtin) {
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'bucket-tag-del';
      del.setAttribute('aria-label', `Delete ${b.name}`);
      del.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;
      del.addEventListener('click', () => {
        deleteCustomBucket(ui.state, b.id);
        if (ui.filterBucket === b.id) {
          ui.filterBucket = null;
          ui.filterSub = null;
        }
        renderSettingsBuckets();
        render();
        showToast(`Removed "${b.name}"`);
      });
      tag.appendChild(del);
    }

    settingsBucketsList.appendChild(tag);
  });
}

function buildSearchSuggestions() {
  const seen = new Set();
  const picks = [];
  const push = (label) => {
    const clean = String(label || '').trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    picks.push(clean);
  };

  // Prioritize frequent real notes & useful buckets/subcategories
  const freq = new Map();
  ui.state.expenses.forEach((e) => {
    if (e.note) {
      const k = e.note.trim();
      freq.set(k, (freq.get(k) || 0) + 1);
    }
  });
  [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .forEach(([note]) => push(note));

  ['Groceries', 'Delivery', 'Going Out', 'Transport', 'Clothes', 'Care'].forEach(push);
  return picks.slice(0, 6);
}

function renderSearchResults() {
  const rawQuery = searchInput.value || '';
  const trimmed = rawQuery.trim().toLowerCase();
  searchClearBtn.hidden = rawQuery.length === 0;
  searchResults.innerHTML = '';

  if (!trimmed) {
    searchSummary.textContent = 'Quick suggestions';
    const chips = document.createElement('div');
    chips.className = 'chip-group';
    buildSearchSuggestions().forEach((term) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'glass-chip is-sub';
      btn.innerHTML = `<span>${escapeHTML(term)}</span>`;
      btn.addEventListener('click', () => {
        searchInput.value = term;
        renderSearchResults();
        searchInput.focus();
      });
      chips.appendChild(btn);
    });
    searchResults.appendChild(chips);
    return;
  }

  const tokens = trimmed.split(/\s+/).filter(Boolean);
  const matches = ui.state.expenses
    .filter((e) => {
      const bucket = e.type === 'fixed' ? null : getBucketById(ui.state, e.bucketId);
      const bucketName = e.type === 'fixed' ? 'fixed' : (bucket ? bucket.name : 'other');
      const subName = e.type === 'fixed' ? '' : (getSubBucketName(ui.state, e.bucketId, e.subBucketId) || '');
      const kindWord = e.type === 'fixed' ? (e.kind === 'subscription' ? 'subscription fixed' : 'bill fixed') : '';
      const haystack = [
        e.note || '',
        bucketName,
        subName,
        kindWord,
        formatDateShort(e.date),
        formatMonthLabel(e.month),
      ].join(' ').toLowerCase();
      return tokens.every((tok) => haystack.includes(tok));
    })
    .sort((a, b) => {
      if (b.date !== a.date) return b.date.localeCompare(a.date);
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });

  if (matches.length === 0) {
    searchSummary.textContent = '0 matches';
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.innerHTML = `
      <p class="empty-state-title">No matches found</p>
      <p class="empty-state-sub">Try a note like <strong>Lidl</strong>, a bucket like <strong>Care</strong>, or a month like <strong>Feb</strong>.</p>
    `;
    searchResults.appendChild(empty);
    return;
  }

  const totalSum = matches.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const countLabel = matches.length === 1 ? '1 match' : `${matches.length} matches`;
  searchSummary.innerHTML = `<span>${countLabel}</span><span>${formatEUR(totalSum)}</span>`;

  const list = document.createElement('div');
  list.className = 'expense-list';

  matches.forEach((e) => {
    const isFixed = e.type === 'fixed';
    const bucket = isFixed ? null : getBucketById(ui.state, e.bucketId);
    const bucketName = isFixed
      ? (e.kind === 'subscription' ? 'Subscription' : 'Fixed Bill')
      : (bucket ? bucket.name : 'Other');
    const subName = isFixed ? null : getSubBucketName(ui.state, e.bucketId, e.subBucketId);
    const iconId = isFixed
      ? (e.kind === 'subscription' ? 'subscription' : 'bill')
      : (e.subBucketId || e.bucketId);
    const categoryLabel = subName ? `${bucketName} · ${subName}` : bucketName;
    const primaryTitle = e.note ? e.note : (subName || bucketName);
    const subtitle = `${e.note ? categoryLabel : (subName ? bucketName : categoryLabel)} · ${formatDateShort(e.date)}`;

    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'expense-row';
    row.innerHTML = `
      <div class="expense-main">
        <span class="expense-icon-badge">${getBucketIcon(iconId, 16)}</span>
        <div class="expense-left">
          <span class="expense-title">${escapeHTML(primaryTitle)}</span>
          <span class="expense-sub">${escapeHTML(subtitle)}</span>
        </div>
      </div>
      <span class="expense-amount tabular">${formatEUR(e.amount)}</span>
    `;
    row.addEventListener('click', () => {
      if (isFixed) {
        const tpl = ui.state.fixedTemplates.find((t) => t.id === e.templateId);
        if (tpl) {
          openEditFixedSheet(tpl);
        } else {
          closeAllOverlays();
          ui.activeTab = 'overview';
          setActiveMonth(e.month);
        }
      } else {
        openEditExpenseSheet(e);
      }
    });
    list.appendChild(row);
  });

  searchResults.appendChild(list);
}

function openSearchSheet() {
  searchInput.value = '';
  renderSearchResults();
  openOverlay(searchSheet);
  setTimeout(() => searchInput.focus(), 180);
}

function openSettingsSheet() {
  renderSettingsBuckets();
  openOverlay(settingsSheet);
}

/* =========================================================
   SHARED TOP BAR
   ========================================================= */

function createTopBar() {
  const bar = document.createElement('div');
  bar.className = 'top-bar';

  const switcher = document.createElement('div');
  switcher.className = 'glass-pill month-switcher';

  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.className = 'month-arrow';
  prevBtn.setAttribute('aria-label', 'Previous month');
  prevBtn.disabled = ui.selectedMonth <= START_MONTH;
  prevBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>`;
  prevBtn.addEventListener('click', () => switchMonth(-1));

  const label = document.createElement('span');
  label.className = 'month-label';
  label.textContent = formatMonthLabel(ui.selectedMonth);

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'month-arrow';
  nextBtn.setAttribute('aria-label', 'Next month');
  nextBtn.disabled = ui.selectedMonth >= getMaxNavigableMonth(ui.state);
  nextBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>`;
  nextBtn.addEventListener('click', () => switchMonth(1));

  switcher.append(prevBtn, label, nextBtn);

  const actions = document.createElement('div');
  actions.className = 'top-bar-actions';

  const searchBtn = document.createElement('button');
  searchBtn.type = 'button';
  searchBtn.className = 'glass-icon-btn';
  searchBtn.setAttribute('aria-label', 'Search expenses');
  searchBtn.innerHTML = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.2" y2="16.2"/></svg>`;
  searchBtn.addEventListener('click', openSearchSheet);

  const settingsBtn = document.createElement('button');
  settingsBtn.type = 'button';
  settingsBtn.className = 'glass-icon-btn';
  settingsBtn.setAttribute('aria-label', 'Settings and data');
  settingsBtn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`;
  settingsBtn.addEventListener('click', openSettingsSheet);

  actions.append(searchBtn, settingsBtn);
  bar.append(switcher, actions);
  return bar;
}

/* =========================================================
   VIEW 1: OVERVIEW
   ========================================================= */

function renderOverview(root) {
  const summary = getMonthSummary(ui.state, ui.selectedMonth);
  root.appendChild(createTopBar());

  // Subtle dismissible demo banner
  if (ui.state.isDemo && !ui.state.demoBannerDismissed) {
    const banner = document.createElement('div');
    banner.className = 'demo-banner';
    banner.innerHTML = `
      <span class="demo-banner-text">Sample data</span>
      <div class="demo-banner-actions">
        <button type="button" class="demo-clear-link" id="banner-clear-btn">Clear &amp; start fresh</button>
        <button type="button" class="demo-dismiss-btn" id="banner-dismiss-btn" aria-label="Dismiss banner">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
    `;
    banner.querySelector('#banner-clear-btn').addEventListener('click', () => {
      ui.state = clearAllData();
      ui.filterBucket = null;
      ui.filterSub = null;
      render();
      showToast('Started fresh');
    });
    banner.querySelector('#banner-dismiss-btn').addEventListener('click', () => {
      ui.state.demoBannerDismissed = true;
      saveState(ui.state);
      render();
    });
    root.appendChild(banner);
  }

  // Hero Total + Income Strip
  const hero = document.createElement('section');
  hero.className = 'hero-block';
  hero.innerHTML = `
    <div class="hero-kicker">Total spent</div>
    <h1 class="hero-amount">${formatHeroHTML(summary.total)}</h1>
    <div class="hero-split tabular">
      <span>Fixed <strong>${formatEUR(summary.fixedTotal)}</strong></span>
      <span class="hero-dot" aria-hidden="true">·</span>
      <span>Variable <strong>${formatEUR(summary.variableTotal)}</strong></span>
    </div>
  `;

  const incomeBar = document.createElement('button');
  incomeBar.type = 'button';
  incomeBar.className = 'glass-pill hero-income-bar';
  const hasIncome = summary.income > 0;
  const remClass = summary.remaining >= 0 ? 'is-pos' : 'is-neg';
  const remLabel = summary.remaining >= 0
    ? `Left ${formatEUR(summary.remaining)}`
    : `Over ${formatEUR(Math.abs(summary.remaining))}`;

  incomeBar.innerHTML = hasIncome
    ? `
      <span class="hero-income-left">
        ${getBucketIcon('income', 14)}
        <span>Income <strong class="tabular">${formatEURSmart(summary.income)}</strong></span>
      </span>
      <span class="hero-income-right tabular ${remClass}">
        <span>${remLabel}</span>
        <span class="hero-income-chev">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
        </span>
      </span>
    `
    : `
      <span class="hero-income-left">
        ${getBucketIcon('income', 14)}
        <span>Monthly income</span>
      </span>
      <span class="hero-income-right is-empty">
        <span>+ Set</span>
        <span class="hero-income-chev">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
        </span>
      </span>
    `;
  incomeBar.addEventListener('click', openIncomeSheet);
  hero.appendChild(incomeBar);
  root.appendChild(hero);

  // Authentic Light Liquid Glass CTA
  const cta = document.createElement('button');
  cta.type = 'button';
  cta.className = 'glass-cta cta-btn';
  cta.innerHTML = `
    <span class="cta-plus-badge" aria-hidden="true">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
    </span>
    <span>Add expense</span>
  `;
  cta.addEventListener('click', openAddExpenseSheet);
  root.appendChild(cta);

  // Compact 1-row Variable Buckets (Food, Clothes, Other + any custom)
  const bucketsSec = document.createElement('section');
  bucketsSec.className = 'section-block';
  const row = document.createElement('div');
  row.className = 'bucket-row';
  row.dataset.count = String(ui.state.buckets.length);

  ui.state.buckets.forEach((b) => {
    const isFood = b.id === 'food';
    const isActive = ui.filterBucket === b.id;
    const activeFoodSub = isFood && isActive && ui.filterSub
      ? getSubBucketName(ui.state, 'food', ui.filterSub)
      : null;

    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = `bucket-pill ${isActive ? 'is-active' : ''}`;
    pill.innerHTML = `
      <div class="bucket-pill-left">
        <span class="bucket-pill-icon">${getBucketIcon(b.id, 13)}</span>
        <div class="bucket-pill-text">
          <span class="bucket-pill-name">${escapeHTML(b.name)}</span>
          ${activeFoodSub ? `<span class="bucket-pill-sub">${escapeHTML(activeFoodSub)}</span>` : ''}
        </div>
      </div>
      <span class="bucket-pill-amount tabular">${formatEURSmart(summary.byBucket[b.id] || 0)}</span>
    `;

    pill.addEventListener('click', () => {
      if (isFood) {
        openFoodModal();
      } else {
        if (ui.filterBucket === b.id) {
          ui.filterBucket = null;
          ui.filterSub = null;
        } else {
          ui.filterBucket = b.id;
          ui.filterSub = null;
        }
        render();
      }
    });

    row.appendChild(pill);
  });

  bucketsSec.appendChild(row);
  root.appendChild(bucketsSec);

  // Clean Single-Line Transactions Section
  const listSec = document.createElement('section');
  listSec.className = 'section-block';
  const listHead = document.createElement('div');
  listHead.className = 'section-head';

  if (ui.filterBucket) {
    const bName = getBucketById(ui.state, ui.filterBucket)?.name || 'Bucket';
    const sName = ui.filterSub ? getSubBucketName(ui.state, ui.filterBucket, ui.filterSub) : null;
    const iconId = ui.filterSub || ui.filterBucket;
    const titleLabel = sName ? `${bName} · ${sName}` : bName;

    const titleEl = document.createElement('h2');
    titleEl.className = 'section-title';
    titleEl.innerHTML = `
      <span class="section-title-icon">${getBucketIcon(iconId, 14)}</span>
      <span>${escapeHTML(titleLabel)}</span>
    `;

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'clear-pill';
    clearBtn.innerHTML = `
      <span>Show all</span>
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
    `;
    clearBtn.addEventListener('click', () => {
      ui.filterBucket = null;
      ui.filterSub = null;
      render();
    });

    listHead.append(titleEl, clearBtn);
  } else {
    listHead.innerHTML = `<h2 class="section-title">Transactions</h2>`;
  }

  listSec.appendChild(listHead);

  // Collapsible Fixed Costs group (shown when unfiltered)
  if (!ui.filterBucket && summary.fixedExpenses.length > 0) {
    const group = document.createElement('div');
    group.className = 'fixed-group';

    const header = document.createElement('button');
    header.type = 'button';
    header.className = 'fixed-group-header';
    header.innerHTML = `
      <div class="fixed-group-left">
        <span class="fixed-group-icon">${getBucketIcon('fixed', 14)}</span>
        <span class="fixed-group-title">Fixed costs</span>
        <span class="fixed-group-badge">Auto · 1st</span>
      </div>
      <div class="fixed-group-right">
        <span class="fixed-group-total tabular">${formatEUR(summary.fixedTotal)}</span>
        <span class="breakdown-chevron ${ui.fixedListExpanded ? 'is-open' : ''}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
        </span>
      </div>
    `;
    header.addEventListener('click', () => {
      ui.fixedListExpanded = !ui.fixedListExpanded;
      render();
    });

    const body = document.createElement('div');
    body.className = `fixed-group-body ${ui.fixedListExpanded ? 'is-open' : ''}`;
    const inner = document.createElement('div');
    inner.className = 'fixed-group-inner';
    const list = document.createElement('div');
    list.className = 'fixed-group-list';

    summary.fixedExpenses.forEach((fx) => {
      const fxRow = document.createElement('div');
      fxRow.className = 'fixed-row';
      const kindLabel = fx.kind === 'subscription' ? 'Subscription' : 'Bill';
      fxRow.innerHTML = `
        <div>
          <div class="fixed-row-name">${escapeHTML(fx.note)}</div>
          <div class="fixed-row-sub">${formatDateShort(fx.date)} · ${kindLabel}</div>
        </div>
        <span class="fixed-row-amt tabular">${formatEUR(fx.amount)}</span>
      `;
      list.appendChild(fxRow);
    });

    inner.appendChild(list);
    body.appendChild(inner);
    group.append(header, body);
    listSec.appendChild(group);
  }

  // Variable Expenses List
  const filtered = summary.variableExpenses.filter((e) => {
    if (ui.filterBucket && e.bucketId !== ui.filterBucket) return false;
    if (ui.filterSub && e.subBucketId !== ui.filterSub) return false;
    return true;
  });

  if (filtered.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.innerHTML = ui.filterBucket
      ? `<p class="empty-state-title">Nothing here yet</p><p class="empty-state-sub">No expenses in this bucket for ${formatShortMonth(ui.selectedMonth)}.</p>`
      : `<p class="empty-state-title">No variable expenses yet</p><p class="empty-state-sub">Tap <strong>+ Add expense</strong> above to log your first purchase.</p>`;
    listSec.appendChild(empty);
  } else {
    const groups = new Map();
    filtered.forEach((e) => {
      const key = e.date || 'unknown';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(e);
    });

    groups.forEach((items, dateKey) => {
      const dateGroup = document.createElement('div');
      dateGroup.className = 'date-group';

      const divider = document.createElement('div');
      divider.className = 'date-divider';
      divider.innerHTML = `
        <span class="date-divider-label">${escapeHTML(formatDateShort(dateKey))}</span>
        <span class="date-divider-line" aria-hidden="true"></span>
      `;
      dateGroup.appendChild(divider);

      const list = document.createElement('div');
      list.className = 'expense-list';
      items.forEach((e) => {
        const bucket = getBucketById(ui.state, e.bucketId);
        const bucketName = bucket ? bucket.name : 'Other';
        const subName = getSubBucketName(ui.state, e.bucketId, e.subBucketId);
        const iconId = e.subBucketId || e.bucketId;
        const categoryLabel = subName ? `${bucketName} · ${subName}` : bucketName;
        const primaryTitle = e.note ? e.note : (subName || bucketName);
        const subtitle = e.note ? categoryLabel : (subName ? bucketName : '');

        const expRow = document.createElement('button');
        expRow.type = 'button';
        expRow.className = 'expense-row';
        expRow.innerHTML = `
          <div class="expense-main">
            <span class="expense-icon-badge">${getBucketIcon(iconId, 16)}</span>
            <div class="expense-left">
              <span class="expense-title">${escapeHTML(primaryTitle)}</span>
              ${subtitle ? `<span class="expense-sub">${escapeHTML(subtitle)}</span>` : ''}
            </div>
          </div>
          <span class="expense-amount tabular">${formatEUR(e.amount)}</span>
        `;
        expRow.addEventListener('click', () => openEditExpenseSheet(e));
        list.appendChild(expRow);
      });
      dateGroup.appendChild(list);
      listSec.appendChild(dateGroup);
    });
  }

  root.appendChild(listSec);
}

/* =========================================================
   VIEW 2: TRENDS
   ========================================================= */

function renderTrends(root) {
  const maxNav = getMaxNavigableMonth(ui.state);
  const seriesEnd = ui.selectedMonth > maxNav ? ui.selectedMonth : maxNav;
  const series = getMonthlySeries(ui.state, seriesEnd, 6);
  const summary = getMonthSummary(ui.state, ui.selectedMonth);

  const prevMonthKey = shiftMonth(ui.selectedMonth, -1);
  const hasPrevInScope = prevMonthKey >= START_MONTH;
  const prevSummary = hasPrevInScope ? getMonthSummary(ui.state, prevMonthKey) : null;

  const getModeValue = (s) => {
    if (ui.chartMode === 'variable') return s.variableTotal;
    if (ui.chartMode === 'fixed') return s.fixedTotal;
    return s.total;
  };

  const currentVal = getModeValue(summary);
  const prevVal = prevSummary ? getModeValue(prevSummary) : 0;
  const diff = currentVal - prevVal;

  const nonZeroMonths = series.filter((s) => getModeValue(s) > 0);
  const avgVal = nonZeroMonths.length
    ? nonZeroMonths.reduce((acc, s) => acc + getModeValue(s), 0) / nonZeroMonths.length
    : 0;

  const header = document.createElement('div');
  header.className = 'trends-header';

  let deltaHTML = '';
  if (hasPrevInScope && prevVal > 0) {
    const cls = diff < -0.01 ? 'is-down' : (diff > 0.01 ? 'is-up' : '');
    const sign = diff > 0.01 ? '+' : '';
    deltaHTML = `<span class="trends-delta tabular ${cls}">${sign}${formatEUR(diff)} vs ${formatShortMonth(prevMonthKey)}</span>`;
  }

  const modeLabel = ui.chartMode === 'variable' ? 'variable' : (ui.chartMode === 'fixed' ? 'fixed' : 'total');
  let incomeMetaHTML = '';
  if (summary.income > 0 && ui.chartMode === 'total') {
    const remCls = summary.remaining >= 0 ? 'is-pos' : 'is-neg';
    const remTxt = summary.remaining >= 0
      ? `Left ${formatEUR(summary.remaining)}`
      : `Over ${formatEUR(Math.abs(summary.remaining))}`;
    incomeMetaHTML = ` · <span class="${remCls}">${remTxt}</span>`;
  }

  header.innerHTML = `
    <h1 class="trends-title">Trends</h1>
    <div class="trends-hero">
      <span class="trends-big">${formatHeroHTML(currentVal)}</span>
      ${deltaHTML}
    </div>
    <div class="trends-submeta tabular">
      ${formatMonthLabel(ui.selectedMonth)} · Avg ${formatEUR(avgVal)}/mo (${modeLabel})${incomeMetaHTML}
    </div>
  `;
  root.appendChild(header);

  // Liquid Glass Segmented Control
  const seg = document.createElement('div');
  seg.className = 'glass-pill segmented';
  [
    { id: 'total', label: 'Total' },
    { id: 'variable', label: 'Variable' },
    { id: 'fixed', label: 'Fixed' },
  ].forEach((opt) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `seg-btn ${ui.chartMode === opt.id ? 'is-active' : ''}`;
    btn.textContent = opt.label;
    btn.addEventListener('click', () => {
      ui.chartMode = opt.id;
      render();
    });
    seg.appendChild(btn);
  });
  root.appendChild(seg);

  // Chart Card
  const card = document.createElement('div');
  card.className = 'chart-card';

  if (ui.chartMode === 'total') {
    const legend = document.createElement('div');
    legend.className = 'chart-legend';
    legend.innerHTML = `
      <span class="legend-item"><span class="legend-dot is-var"></span>Variable</span>
      <span class="legend-item"><span class="legend-dot is-fix"></span>Fixed</span>
    `;
    card.appendChild(legend);
  }

  const chartBox = document.createElement('div');
  renderMonthlyBarChart(chartBox, series, ui.selectedMonth, ui.chartMode, (mk) => {
    setActiveMonth(mk);
  });
  card.appendChild(chartBox);
  root.appendChild(card);

  // Selected Month Breakdown
  const breakdownSec = document.createElement('section');
  breakdownSec.className = 'section-block';
  const head = document.createElement('div');
  head.className = 'section-head';
  head.innerHTML = `
    <h2 class="section-title">${formatShortMonth(ui.selectedMonth)} breakdown</h2>
    <span class="section-meta">Tap Food for details</span>
  `;
  breakdownSec.appendChild(head);

  const bdBox = document.createElement('div');
  renderBucketBreakdown(bdBox, summary, ui.state, ui.foodExpandedTrends, () => {
    ui.foodExpandedTrends = !ui.foodExpandedTrends;
    render();
  });
  breakdownSec.appendChild(bdBox);
  root.appendChild(breakdownSec);
}

/* =========================================================
   VIEW 3: FIXED COSTS
   ========================================================= */

function renderFixed(root) {
  const totals = getFixedTotalsByKind(ui.state);
  const activeCount = ui.state.fixedTemplates.filter((t) => t.active).length;

  const header = document.createElement('div');
  header.className = 'fixed-header';
  header.innerHTML = `
    <h1 class="fixed-title">Fixed Costs</h1>
    <p class="fixed-subtitle">Automatically recorded on the 1st of every month.</p>
    <div class="fixed-total-card">
      <div class="fixed-total-label">Monthly total · ${activeCount} active</div>
      <div class="fixed-total-value">
        ${formatHeroHTML(totals.total)} <span class="fixed-total-unit">/ mo</span>
      </div>
      <div class="fixed-total-split tabular">
        <span>Bills <strong>${formatEUR(totals.bills)}</strong></span>
        <span class="hero-dot" aria-hidden="true">·</span>
        <span>Subscriptions <strong>${formatEUR(totals.subscriptions)}</strong></span>
      </div>
    </div>
  `;
  root.appendChild(header);

  const addBtn = document.createElement('button');
  addBtn.type = 'button';
  addBtn.className = 'glass-cta cta-btn';
  addBtn.style.marginBottom = '22px';
  addBtn.innerHTML = `
    <span class="cta-plus-badge" aria-hidden="true">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
    </span>
    <span>Add fixed cost</span>
  `;
  addBtn.addEventListener('click', openAddFixedSheet);
  root.appendChild(addBtn);

  if (ui.state.fixedTemplates.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.innerHTML = `
      <p class="empty-state-title">No fixed costs yet</p>
      <p class="empty-state-sub">Add rent, insurance, internet, or monthly subscriptions — they will be logged automatically on the 1st.</p>
    `;
    root.appendChild(empty);
    return;
  }

  const bills = ui.state.fixedTemplates.filter((t) => t.kind !== 'subscription');
  const subs = ui.state.fixedTemplates.filter((t) => t.kind === 'subscription');

  const renderGroup = (title, iconId, items, subtotal) => {
    if (items.length === 0) return;
    const sec = document.createElement('section');
    sec.className = 'fixed-group-sec';
    sec.innerHTML = `
      <div class="section-head">
        <h2 class="section-title">
          <span class="section-title-icon">${getBucketIcon(iconId, 14)}</span>
          <span>${title}</span>
        </h2>
        <span class="section-meta tabular">${formatEUR(subtotal)}</span>
      </div>
    `;

    const list = document.createElement('div');
    list.className = 'fixed-tpl-list';

    items.forEach((tpl) => {
      const row = document.createElement('div');
      row.className = `fixed-tpl-row ${tpl.active ? '' : 'is-paused'}`;

      const info = document.createElement('button');
      info.type = 'button';
      info.className = 'fixed-tpl-info';
      info.innerHTML = `
        <span class="fixed-tpl-name">${escapeHTML(tpl.name)}</span>
        <span class="fixed-tpl-meta">${tpl.active ? 'Auto-recorded on the 1st' : 'Paused'}</span>
      `;
      info.addEventListener('click', () => openEditFixedSheet(tpl));

      const right = document.createElement('div');
      right.className = 'fixed-tpl-right';

      const amt = document.createElement('span');
      amt.className = 'fixed-tpl-amt tabular';
      amt.textContent = formatEUR(tpl.amount);

      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = `toggle-switch ${tpl.active ? 'is-on' : ''}`;
      toggle.setAttribute('role', 'switch');
      toggle.setAttribute('aria-checked', String(tpl.active));
      toggle.setAttribute('aria-label', `Toggle ${tpl.name}`);
      toggle.addEventListener('click', () => {
        const updated = toggleFixedTemplate(ui.state, tpl.id);
        render();
        showToast(updated && updated.active ? `${updated.name} active` : `${tpl.name} paused`);
      });

      right.append(amt, toggle);
      row.append(info, right);
      list.appendChild(row);
    });

    sec.appendChild(list);
    root.appendChild(sec);
  };

  renderGroup('Bills', 'bill', bills, totals.bills);
  renderGroup('Subscriptions', 'subscription', subs, totals.subscriptions);
}

/* =========================================================
   MAIN RENDER
   ========================================================= */

function render() {
  navTabs.forEach((tab) => {
    tab.classList.toggle('is-active', tab.dataset.tab === ui.activeTab);
  });
  updatePreviewToggleLabel();

  const panel = document.createElement('div');
  panel.className = 'view-panel';

  if (ui.activeTab === 'overview') renderOverview(panel);
  else if (ui.activeTab === 'trends') renderTrends(panel);
  else if (ui.activeTab === 'fixed') renderFixed(panel);

  viewRoot.innerHTML = '';
  viewRoot.appendChild(panel);
}

/* =========================================================
   EVENT BINDINGS
   ========================================================= */

navTabs.forEach((btn) => {
  btn.addEventListener('click', () => setTab(btn.dataset.tab));
});

document.querySelectorAll('[data-close-sheet], [data-close-modal]').forEach((btn) => {
  btn.addEventListener('click', closeAllOverlays);
});

[foodModal, incomeSheet, expenseSheet, fixedSheet, searchSheet, settingsSheet].forEach((backdrop) => {
  backdrop.addEventListener('click', (ev) => {
    if (ev.target === backdrop) closeAllOverlays();
  });
});

document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && ui.activeOverlayId) {
    closeAllOverlays();
  }
});

// Search bindings
searchInput.addEventListener('input', renderSearchResults);
searchClearBtn.addEventListener('click', () => {
  searchInput.value = '';
  renderSearchResults();
  searchInput.focus();
});

// Desktop preview toggle
if (previewDataToggle) {
  previewDataToggle.addEventListener('click', () => {
    if (ui.state.isDemo) {
      ui.state = clearAllData();
      showToast('Started fresh');
    } else {
      ui.state = resetToDemo();
      showToast('Sample data loaded');
    }
    ui.selectedMonth = getEffectiveCurrentMonth();
    ui.filterBucket = null;
    ui.filterSub = null;
    render();
  });
}

[expAmountInput, fxAmountInput, incAmountInput].forEach((el) => {
  el.addEventListener('input', () => syncAmountWidth(el));
});

// Income form bindings
incFutureToggle.addEventListener('click', () => {
  ui.incomeApplyFuture = !ui.incomeApplyFuture;
  incFutureToggle.classList.toggle('is-on', ui.incomeApplyFuture);
  incFutureToggle.setAttribute('aria-checked', String(ui.incomeApplyFuture));
});

incomeForm.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const amount = parseAmount(incAmountInput.value);
  if (!Number.isFinite(amount) || amount < 0) {
    incError.textContent = 'Enter a valid amount (0 or higher).';
    incAmountInput.focus();
    return;
  }
  setMonthIncome(ui.state, ui.selectedMonth, amount, { applyToFuture: ui.incomeApplyFuture });
  closeAllOverlays();
  render();
  showToast(amount > 0 ? `Income set to ${formatEUR(amount)}` : 'Income cleared');
});

incClearBtn.addEventListener('click', () => {
  setMonthIncome(ui.state, ui.selectedMonth, 0, { applyToFuture: ui.incomeApplyFuture });
  closeAllOverlays();
  render();
  showToast('Income cleared');
});

// Expense Form submit / delete
expenseForm.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const amount = parseAmount(expAmountInput.value);
  if (!Number.isFinite(amount) || amount <= 0) {
    expError.textContent = 'Enter an amount greater than 0.';
    expAmountInput.focus();
    return;
  }

  const bucketId = ui.formBucketId || 'other';
  const subBucketId = bucketId === 'food' ? (ui.formSubId || 'groceries') : null;
  const note = expNoteInput.value.trim();
  const date = expDateInput.value || defaultDateForMonth(ui.selectedMonth);
  if (date < START_DATE) {
    expError.textContent = 'Date must be January 2027 or later.';
    expDateInput.focus();
    return;
  }

  if (ui.editingExpenseId) {
    updateVariableExpense(ui.state, ui.editingExpenseId, { amount, bucketId, subBucketId, note, date });
    showToast('Expense updated');
  } else {
    addVariableExpense(ui.state, { amount, bucketId, subBucketId, note, date });
    ui.selectedMonth = date.slice(0, 7);
    ensureFixedCostsForMonth(ui.state, ui.selectedMonth);
    showToast(`Added ${formatEUR(amount)}`);
  }

  closeAllOverlays();
  render();
});

expDeleteBtn.addEventListener('click', () => {
  if (!ui.editingExpenseId) return;
  const target = ui.state.expenses.find((e) => e.id === ui.editingExpenseId);
  const snap = target ? { ...target } : null;
  deleteExpense(ui.state, ui.editingExpenseId);
  closeAllOverlays();
  render();
  if (snap) {
    showToast('Expense deleted', {
      undoAction: () => {
        if (!ui.state.expenses.some((e) => e.id === snap.id)) {
          ui.state.expenses.push(snap);
          saveState(ui.state);
        }
        render();
      },
    });
  } else {
    showToast('Expense deleted');
  }
});

// Fixed Form submit / delete
fixedForm.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const amount = parseAmount(fxAmountInput.value);
  const name = fxNameInput.value.trim();
  if (!Number.isFinite(amount) || amount <= 0) {
    fxError.textContent = 'Enter an amount greater than 0.';
    fxAmountInput.focus();
    return;
  }
  if (!name) {
    fxError.textContent = 'Enter a name (e.g. Rent).';
    fxNameInput.focus();
    return;
  }

  if (ui.editingFixedId) {
    updateFixedTemplate(ui.state, ui.editingFixedId, { name, amount, kind: ui.formFixedKind });
    showToast('Fixed cost updated');
  } else {
    addFixedTemplate(ui.state, { name, amount, kind: ui.formFixedKind });
    showToast(`Added ${name}`);
  }

  closeAllOverlays();
  render();
});

fxDeleteBtn.addEventListener('click', () => {
  if (!ui.editingFixedId) return;
  const tplTarget = ui.state.fixedTemplates.find((t) => t.id === ui.editingFixedId);
  const tplSnap = tplTarget ? { ...tplTarget } : null;
  const effMonth = getEffectiveCurrentMonth();
  const removedExps = ui.state.expenses
    .filter((e) => e.type === 'fixed' && e.month === effMonth && e.templateId === ui.editingFixedId)
    .map((e) => ({ ...e }));

  deleteFixedTemplate(ui.state, ui.editingFixedId);
  closeAllOverlays();
  render();

  if (tplSnap) {
    showToast('Fixed cost deleted', {
      undoAction: () => {
        if (!ui.state.fixedTemplates.some((t) => t.id === tplSnap.id)) {
          ui.state.fixedTemplates.push(tplSnap);
        }
        removedExps.forEach((exp) => {
          if (!ui.state.expenses.some((e) => e.id === exp.id)) {
            ui.state.expenses.push(exp);
          }
        });
        saveState(ui.state);
        render();
      },
    });
  } else {
    showToast('Fixed cost deleted');
  }
});

// Settings actions
addBucketForm.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const name = newBucketNameInput.value.trim();
  if (!name) return;
  const added = addCustomBucket(ui.state, name);
  if (added) {
    newBucketNameInput.value = '';
    renderSettingsBuckets();
    render();
    showToast(`Added "${added.name}"`);
  }
});

document.getElementById('btn-export-csv').addEventListener('click', () => {
  const csv = exportToCSV(ui.state);
  downloadFile(csv, `spend-expenses-${getEffectiveCurrentMonth()}.csv`, 'text/csv;charset=utf-8');
  showToast('CSV exported');
});

document.getElementById('btn-export-json').addEventListener('click', () => {
  const json = exportToJSON(ui.state);
  downloadFile(json, `spend-backup-${getEffectiveCurrentMonth()}.json`, 'application/json');
  showToast('Backup saved');
});

document.getElementById('btn-import-json').addEventListener('click', () => {
  importFileInput.click();
});

importFileInput.addEventListener('change', async (ev) => {
  const file = ev.target.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    ui.state = importFromJSON(text);
    ui.selectedMonth = getEffectiveCurrentMonth();
    ensureFixedCostsForMonth(ui.state, ui.selectedMonth);
    ui.filterBucket = null;
    ui.filterSub = null;
    closeAllOverlays();
    render();
    showToast('Backup restored');
  } catch {
    showToast('Invalid JSON backup file');
  } finally {
    importFileInput.value = '';
  }
});

document.getElementById('btn-load-demo').addEventListener('click', () => {
  ui.state = resetToDemo();
  ui.selectedMonth = getEffectiveCurrentMonth();
  ui.filterBucket = null;
  ui.filterSub = null;
  closeAllOverlays();
  render();
  showToast('Sample data loaded');
});

document.getElementById('btn-clear-all').addEventListener('click', () => {
  if (!confirm('Clear all expenses and fixed costs? You can export a backup first.')) return;
  ui.state = clearAllData();
  ui.selectedMonth = getEffectiveCurrentMonth();
  ui.filterBucket = null;
  ui.filterSub = null;
  closeAllOverlays();
  render();
  showToast('All data cleared');
});

// Register Service Worker for offline PWA support
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('Service worker registration skipped:', err);
    });
  });
}

// Initial render
render();
