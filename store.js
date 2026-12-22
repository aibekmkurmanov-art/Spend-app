const STORAGE_KEY = 'spend_pwa_v5';
const LEGACY_V4_KEY = 'spend_pwa_v4';

export const START_MONTH = '2027-01';
export const START_DATE = '2027-01-01';

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const DEFAULT_BUCKETS = [
  {
    id: 'food',
    name: 'Food',
    builtin: true,
    subcategories: [
      { id: 'groceries', name: 'Groceries' },
      { id: 'eating_out', name: 'Eating Out' },
      { id: 'delivery', name: 'Delivery' },
    ],
  },
  { id: 'clothes', name: 'Clothes', builtin: true, subcategories: [] },
  { id: 'care', name: 'Care', builtin: true, subcategories: [] },
  { id: 'going_out', name: 'Going Out', builtin: true, subcategories: [] },
  { id: 'transport', name: 'Transport', builtin: true, subcategories: [] },
  { id: 'other', name: 'Other', builtin: true, subcategories: [] },
];

export function roundMoney(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

export function generateId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function getCurrentMonthKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getEffectiveCurrentMonth() {
  const real = getCurrentMonthKey();
  return real < START_MONTH ? START_MONTH : real;
}

export function getMaxNavigableMonth(state) {
  let maxMonth = shiftMonth(getEffectiveCurrentMonth(), 1);
  if (state && Array.isArray(state.expenses)) {
    state.expenses.forEach((e) => {
      if (e && e.month && e.month > maxMonth) maxMonth = e.month;
    });
  }
  return maxMonth;
}

export function defaultDateForMonth(monthKey) {
  const safeMonth = monthKey < START_MONTH ? START_MONTH : monthKey;
  if (safeMonth === getCurrentMonthKey() && getTodayISO() >= START_DATE) return getTodayISO();
  return `${safeMonth}-01`;
}

export function shiftMonth(monthKey, delta) {
  const [yStr, mStr] = monthKey.split('-');
  const d = new Date(Number(yStr), Number(mStr) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthLabel(monthKey) {
  const [yStr, mStr] = monthKey.split('-');
  const mIdx = Number(mStr) - 1;
  return `${FULL_MONTHS[mIdx] || mStr} ${yStr}`;
}

export function formatShortMonth(monthKey) {
  const [, mStr] = monthKey.split('-');
  return SHORT_MONTHS[Number(mStr) - 1] || mStr;
}

export function formatEUR(amount, { compact = false } = {}) {
  const val = roundMoney(amount);
  const abs = Math.abs(val);
  const sign = val < 0 ? '−' : '';

  if (compact) {
    if (abs >= 1000) {
      const k = abs / 1000;
      const formatted = k % 1 === 0 ? k.toFixed(0) : k.toFixed(1).replace(/\.0$/, '');
      return `${sign}€${formatted}k`;
    }
    return `${sign}€${Math.round(abs)}`;
  }

  const formatted = new Intl.NumberFormat('en-IE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(abs);
  return `${sign}€${formatted}`;
}

export function formatEURSmart(amount) {
  const val = roundMoney(amount);
  const abs = Math.abs(val);
  const sign = val < 0 ? '−' : '';
  const hasCents = Math.round(abs * 100) % 100 !== 0;
  const formatted = new Intl.NumberFormat('en-IE', {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(abs);
  return `${sign}€${formatted}`;
}

export function formatDateShort(isoDate) {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  return `${d} ${SHORT_MONTHS[m - 1]}`;
}

function cloneDefaultBuckets() {
  return DEFAULT_BUCKETS.map((b) => ({
    ...b,
    subcategories: b.subcategories.map((s) => ({ ...s })),
  }));
}

function createEmptyState({ isDemo = false } = {}) {
  return {
    version: 5,
    isDemo,
    demoBannerDismissed: false,
    buckets: cloneDefaultBuckets(),
    fixedTemplates: [],
    expenses: [],
    incomes: {},
    defaultIncome: 0,
    materializedMonths: {},
  };
}

function normalizeBuckets(rawBuckets) {
  if (!Array.isArray(rawBuckets) || rawBuckets.length === 0) return cloneDefaultBuckets();
  const filtered = rawBuckets.filter((b) => b && b.id && b.id !== 'everyday');
  const byId = new Map(filtered.map((b) => [b.id, b]));
  const defaults = cloneDefaultBuckets();
  const builtinIds = new Set(defaults.map((d) => d.id));

  // Keep builtin order with 'other' strictly last among builtins, then any custom buckets
  const ordered = [];
  defaults.forEach((def) => {
    if (def.id === 'other') return;
    ordered.push(byId.get(def.id) || def);
  });
  filtered.forEach((b) => {
    if (!builtinIds.has(b.id)) ordered.push(b);
  });
  ordered.push(byId.get('other') || defaults[defaults.length - 1]);

  return ordered;
}

function normalizeFixedTemplates(rawTemplates) {
  if (!Array.isArray(rawTemplates)) return [];
  return rawTemplates.map((t) => ({
    ...t,
    kind: t && t.kind === 'subscription' ? 'subscription' : 'bill',
  }));
}

function normalizeExpenses(rawExpenses) {
  if (!Array.isArray(rawExpenses)) return [];
  return rawExpenses.map((e) => {
    const next = e && e.bucketId === 'everyday'
      ? { ...e, bucketId: 'other', subBucketId: null }
      : { ...e };
    if (next.type === 'fixed' && next.kind !== 'subscription' && next.kind !== 'bill') {
      next.kind = 'bill';
    }
    return next;
  });
}

export function seedDemoData() {
  // All demo data starts in January 2027
  const m3 = '2027-01';
  const m2 = '2027-02';
  const m1 = '2027-03';
  const m0 = '2027-04';

  const fixedTemplates = [
    { id: 'fx_rent', name: 'Rent', amount: 550.00, kind: 'bill', active: true, createdMonth: m3 },
    { id: 'fx_ins', name: 'Health Insurance', amount: 115.00, kind: 'bill', active: true, createdMonth: m3 },
    { id: 'fx_home_net', name: 'Home Internet', amount: 29.99, kind: 'bill', active: true, createdMonth: m3 },
    { id: 'fx_mobile', name: 'Mobile Plan', amount: 14.99, kind: 'bill', active: true, createdMonth: m3 },
    { id: 'fx_spotify', name: 'Spotify Student', amount: 5.99, kind: 'subscription', active: true, createdMonth: m3 },
    { id: 'fx_icloud', name: 'iCloud+', amount: 2.99, kind: 'subscription', active: true, createdMonth: m3 },
  ];

  const incomes = {
    [m3]: 1200,
    [m2]: 1250,
    [m1]: 1250,
    [m0]: 1250,
  };

  const expenses = [];
  const materializedMonths = {};

  [m3, m2, m1, m0].forEach((mk) => {
    materializedMonths[mk] = true;
    fixedTemplates.forEach((tpl, idx) => {
      expenses.push({
        id: `exp_fx_${mk}_${tpl.id}`,
        type: 'fixed',
        kind: tpl.kind,
        amount: tpl.amount,
        date: `${mk}-01`,
        month: mk,
        bucketId: 'fixed',
        subBucketId: null,
        note: tpl.name,
        templateId: tpl.id,
        createdAt: `${mk}-01T08:00:0${idx}.000Z`,
      });
    });
  });

  const makeDay = (mk, day) => {
    const [y, m] = mk.split('-').map(Number);
    const maxDay = new Date(y, m, 0).getDate();
    const safeDay = Math.max(1, Math.min(day, maxDay));
    return `${mk}-${String(safeDay).padStart(2, '0')}`;
  };

  const addVar = (mk, day, bucketId, subBucketId, amount, note, seq) => {
    const date = makeDay(mk, day);
    expenses.push({
      id: `exp_demo_${mk}_${seq}`,
      type: 'variable',
      amount: roundMoney(amount),
      date,
      month: mk,
      bucketId,
      subBucketId: subBucketId || null,
      note: note || '',
      templateId: null,
      createdAt: `${date}T${String(10 + (seq % 11)).padStart(2, '0')}:15:00.000Z`,
    });
  };

  // Month -3
  addVar(m3, 3, 'food', 'groceries', 44.60, 'Weekly groceries', 1);
  addVar(m3, 7, 'food', 'eating_out', 16.50, 'Lunch with friends', 2);
  addVar(m3, 10, 'care', null, 18.40, 'Pharmacy & soap', 3);
  addVar(m3, 12, 'food', 'groceries', 38.20, 'Lidl run', 4);
  addVar(m3, 14, 'transport', null, 12.60, 'Uber home', 5);
  addVar(m3, 15, 'food', 'delivery', 19.90, 'Late-night ramen', 6);
  addVar(m3, 18, 'going_out', null, 24.00, 'Drinks & bar', 7);
  addVar(m3, 19, 'clothes', null, 69.00, 'Sneakers sale', 8);
  addVar(m3, 21, 'food', 'groceries', 41.30, 'Fresh produce & pasta', 9);
  addVar(m3, 25, 'food', 'eating_out', 22.80, 'Coffee & dinner', 10);
  addVar(m3, 27, 'other', null, 14.00, 'Print credits & notes', 11);

  // Month -2
  addVar(m2, 2, 'food', 'groceries', 49.80, 'Supermarket haul', 1);
  addVar(m2, 6, 'food', 'eating_out', 14.20, 'Campus cafe', 2);
  addVar(m2, 9, 'food', 'delivery', 24.50, 'Pizza night', 3);
  addVar(m2, 11, 'transport', null, 19.50, 'Regional train', 4);
  addVar(m2, 13, 'food', 'groceries', 46.10, 'Weekly food shop', 5);
  addVar(m2, 16, 'care', null, 27.90, 'Haircut', 6);
  addVar(m2, 19, 'going_out', null, 28.50, 'Cinema & drinks', 7);
  addVar(m2, 20, 'clothes', null, 89.50, 'Winter jacket', 8);
  addVar(m2, 22, 'food', 'eating_out', 28.00, 'Burger spot', 9);
  addVar(m2, 24, 'food', 'groceries', 51.40, 'Groceries & snacks', 10);
  addVar(m2, 26, 'food', 'delivery', 18.70, 'Sushi box', 11);
  addVar(m2, 28, 'other', null, 34.00, 'Birthday gift', 12);

  // Month -1
  addVar(m1, 3, 'food', 'groceries', 42.30, 'Weekly groceries', 1);
  addVar(m1, 5, 'care', null, 15.60, 'Skincare & shampoo', 2);
  addVar(m1, 8, 'food', 'eating_out', 13.40, 'Ramen bar', 3);
  addVar(m1, 11, 'food', 'groceries', 37.90, 'REWE essentials', 4);
  addVar(m1, 13, 'transport', null, 8.40, 'E-scooter rides', 5);
  addVar(m1, 15, 'food', 'delivery', 16.80, 'Thai curry', 6);
  addVar(m1, 18, 'going_out', null, 21.50, 'Cinema night', 7);
  addVar(m1, 22, 'food', 'groceries', 44.10, 'Groceries', 8);
  addVar(m1, 25, 'food', 'eating_out', 19.60, 'Brunch', 9);
  addVar(m1, 28, 'clothes', null, 39.90, 'Basic hoodie', 10);

  // Current month
  addVar(m0, 2, 'food', 'groceries', 46.80, 'Supermarket', 1);
  addVar(m0, 5, 'food', 'eating_out', 15.40, 'Pasta lunch', 2);
  addVar(m0, 7, 'care', null, 22.50, 'Pharmacy & vitamins', 3);
  addVar(m0, 9, 'transport', null, 14.20, 'Uber home', 4);
  addVar(m0, 10, 'food', 'delivery', 21.90, 'Indian takeout', 5);
  addVar(m0, 12, 'food', 'groceries', 39.20, 'Fruits & chicken', 6);
  addVar(m0, 14, 'going_out', null, 26.00, 'Rooftop drinks', 7);
  addVar(m0, 15, 'clothes', null, 54.00, 'Knit sweater', 8);
  addVar(m0, 18, 'food', 'eating_out', 18.60, 'Coffee & bagel', 9);
  addVar(m0, 20, 'food', 'groceries', 34.12, 'Quick grocery run', 10);
  addVar(m0, 21, 'other', null, 12.00, 'Study notebook', 11);

  return {
    version: 5,
    isDemo: true,
    demoBannerDismissed: false,
    buckets: cloneDefaultBuckets(),
    fixedTemplates,
    expenses,
    incomes,
    defaultIncome: 1250,
    materializedMonths,
  };
}

function migrateLegacyV4(parsed) {
  return {
    version: 5,
    isDemo: false,
    demoBannerDismissed: true,
    buckets: normalizeBuckets(parsed.buckets),
    fixedTemplates: normalizeFixedTemplates(parsed.fixedTemplates),
    expenses: normalizeExpenses(parsed.expenses),
    incomes: parsed.incomes && typeof parsed.incomes === 'object' ? parsed.incomes : {},
    defaultIncome: roundMoney(parsed.defaultIncome || 0),
    materializedMonths: parsed.materializedMonths && typeof parsed.materializedMonths === 'object'
      ? parsed.materializedMonths
      : {},
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          version: 5,
          isDemo: Boolean(parsed.isDemo),
          demoBannerDismissed: Boolean(parsed.demoBannerDismissed),
          buckets: normalizeBuckets(parsed.buckets),
          fixedTemplates: normalizeFixedTemplates(parsed.fixedTemplates),
          expenses: normalizeExpenses(parsed.expenses),
          incomes: parsed.incomes && typeof parsed.incomes === 'object' ? parsed.incomes : {},
          defaultIncome: roundMoney(parsed.defaultIncome || 0),
          materializedMonths: parsed.materializedMonths && typeof parsed.materializedMonths === 'object'
            ? parsed.materializedMonths
            : {},
        };
      }
    }

    // Seamless migration of real (non-demo) user data from v4
    const legacyRaw = localStorage.getItem(LEGACY_V4_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      if (legacy && typeof legacy === 'object' && legacy.isDemo === false) {
        const migrated = migrateLegacyV4(legacy);
        saveState(migrated);
        return migrated;
      }
    }

    const seeded = seedDemoData();
    saveState(seeded);
    return seeded;
  } catch {
    const seeded = seedDemoData();
    saveState(seeded);
    return seeded;
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('Failed to save state:', err);
  }
}

export function clearAllData() {
  const empty = createEmptyState({ isDemo: false });
  saveState(empty);
  return empty;
}

export function resetToDemo() {
  const seeded = seedDemoData();
  saveState(seeded);
  return seeded;
}

export function getMonthIncome(state, monthKey) {
  if (state.incomes && Object.prototype.hasOwnProperty.call(state.incomes, monthKey)) {
    return roundMoney(state.incomes[monthKey]);
  }
  return roundMoney(state.defaultIncome || 0);
}

export function setMonthIncome(state, monthKey, amount, { applyToFuture = false } = {}) {
  const clean = roundMoney(Math.max(0, amount));
  if (!state.incomes || typeof state.incomes !== 'object') {
    state.incomes = {};
  }
  state.incomes[monthKey] = clean;

  if (applyToFuture) {
    state.defaultIncome = clean;
    Object.keys(state.incomes).forEach((k) => {
      if (k > monthKey) delete state.incomes[k];
    });
  }

  saveState(state);
  return clean;
}

export function ensureFixedCostsForMonth(state, monthKey) {
  if (!monthKey || state.materializedMonths[monthKey]) return false;

  const activeTemplates = state.fixedTemplates.filter(
    (tpl) => tpl.active && (!tpl.createdMonth || tpl.createdMonth <= monthKey)
  );

  let changed = false;
  if (activeTemplates.length > 0) {
    activeTemplates.forEach((tpl) => {
      const exists = state.expenses.some(
        (e) => e.type === 'fixed' && e.month === monthKey && e.templateId === tpl.id
      );
      if (!exists) {
        state.expenses.push({
          id: generateId('exp_fx'),
          type: 'fixed',
          kind: tpl.kind === 'subscription' ? 'subscription' : 'bill',
          amount: roundMoney(tpl.amount),
          date: `${monthKey}-01`,
          month: monthKey,
          bucketId: 'fixed',
          subBucketId: null,
          note: tpl.name,
          templateId: tpl.id,
          createdAt: new Date().toISOString(),
        });
      }
    });
    state.materializedMonths[monthKey] = true;
    changed = true;
  }

  if (changed) saveState(state);
  return changed;
}

export function addVariableExpense(state, { amount, bucketId, subBucketId, note, date }) {
  const safeDate = date || getTodayISO();
  const month = safeDate.slice(0, 7);
  const expense = {
    id: generateId('exp'),
    type: 'variable',
    amount: roundMoney(amount),
    date: safeDate,
    month,
    bucketId,
    subBucketId: subBucketId || null,
    note: (note || '').trim(),
    templateId: null,
    createdAt: new Date().toISOString(),
  };
  state.expenses.push(expense);
  saveState(state);
  return expense;
}

export function updateVariableExpense(state, id, { amount, bucketId, subBucketId, note, date }) {
  const idx = state.expenses.findIndex((e) => e.id === id);
  if (idx === -1) return null;
  const current = state.expenses[idx];
  const safeDate = date || current.date;
  state.expenses[idx] = {
    ...current,
    amount: roundMoney(amount),
    bucketId,
    subBucketId: subBucketId || null,
    note: (note || '').trim(),
    date: safeDate,
    month: safeDate.slice(0, 7),
  };
  saveState(state);
  return state.expenses[idx];
}

export function deleteExpense(state, id) {
  state.expenses = state.expenses.filter((e) => e.id !== id);
  saveState(state);
}

export function addFixedTemplate(state, { name, amount, kind = 'bill' }) {
  const currentMonth = getEffectiveCurrentMonth();
  const safeKind = kind === 'subscription' ? 'subscription' : 'bill';
  const tpl = {
    id: generateId('fx'),
    name: (name || '').trim(),
    amount: roundMoney(amount),
    kind: safeKind,
    active: true,
    createdMonth: currentMonth,
  };
  state.fixedTemplates.push(tpl);

  state.expenses.push({
    id: generateId('exp_fx'),
    type: 'fixed',
    kind: safeKind,
    amount: tpl.amount,
    date: `${currentMonth}-01`,
    month: currentMonth,
    bucketId: 'fixed',
    subBucketId: null,
    note: tpl.name,
    templateId: tpl.id,
    createdAt: new Date().toISOString(),
  });
  state.materializedMonths[currentMonth] = true;

  saveState(state);
  return tpl;
}

export function updateFixedTemplate(state, id, { name, amount, active, kind }) {
  const idx = state.fixedTemplates.findIndex((t) => t.id === id);
  if (idx === -1) return null;

  const prev = state.fixedTemplates[idx];
  const nextKind = kind !== undefined
    ? (kind === 'subscription' ? 'subscription' : 'bill')
    : (prev.kind === 'subscription' ? 'subscription' : 'bill');

  const next = {
    ...prev,
    name: name !== undefined ? name.trim() : prev.name,
    amount: amount !== undefined ? roundMoney(amount) : prev.amount,
    kind: nextKind,
    active: active !== undefined ? Boolean(active) : prev.active,
  };
  state.fixedTemplates[idx] = next;

  const currentMonth = getEffectiveCurrentMonth();
  const existingIdx = state.expenses.findIndex(
    (e) => e.type === 'fixed' && e.month === currentMonth && e.templateId === id
  );

  if (next.active) {
    if (existingIdx !== -1) {
      state.expenses[existingIdx] = {
        ...state.expenses[existingIdx],
        amount: next.amount,
        note: next.name,
        kind: next.kind,
      };
    } else if (state.materializedMonths[currentMonth] || prev.active !== next.active) {
      state.expenses.push({
        id: generateId('exp_fx'),
        type: 'fixed',
        kind: next.kind,
        amount: next.amount,
        date: `${currentMonth}-01`,
        month: currentMonth,
        bucketId: 'fixed',
        subBucketId: null,
        note: next.name,
        templateId: next.id,
        createdAt: new Date().toISOString(),
      });
    }
  } else if (existingIdx !== -1) {
    state.expenses.splice(existingIdx, 1);
  }

  saveState(state);
  return next;
}

export function toggleFixedTemplate(state, id) {
  const tpl = state.fixedTemplates.find((t) => t.id === id);
  if (!tpl) return null;
  return updateFixedTemplate(state, id, { active: !tpl.active });
}

export function deleteFixedTemplate(state, id) {
  state.fixedTemplates = state.fixedTemplates.filter((t) => t.id !== id);
  const currentMonth = getEffectiveCurrentMonth();
  state.expenses = state.expenses.filter(
    (e) => !(e.type === 'fixed' && e.month === currentMonth && e.templateId === id)
  );
  saveState(state);
}

export function addCustomBucket(state, name) {
  const clean = (name || '').trim();
  if (!clean) return null;
  const slug = clean.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const id = state.buckets.some((b) => b.id === slug) || !slug ? generateId('bkt') : slug;
  const bucket = { id, name: clean, builtin: false, subcategories: [] };
  state.buckets.push(bucket);
  saveState(state);
  return bucket;
}

export function deleteCustomBucket(state, bucketId) {
  const target = state.buckets.find((b) => b.id === bucketId);
  if (!target || target.builtin) return false;
  state.expenses.forEach((e) => {
    if (e.bucketId === bucketId) {
      e.bucketId = 'other';
      e.subBucketId = null;
    }
  });
  state.buckets = state.buckets.filter((b) => b.id !== bucketId);
  saveState(state);
  return true;
}

export function getBucketById(state, bucketId) {
  return state.buckets.find((b) => b.id === bucketId) || null;
}

export function getSubBucketName(state, bucketId, subBucketId) {
  if (!subBucketId) return null;
  const bucket = getBucketById(state, bucketId);
  if (!bucket || !bucket.subcategories) return null;
  const sub = bucket.subcategories.find((s) => s.id === subBucketId);
  return sub ? sub.name : null;
}

export function getFixedTotalsByKind(state) {
  let bills = 0;
  let subscriptions = 0;
  state.fixedTemplates
    .filter((t) => t.active)
    .forEach((t) => {
      if (t.kind === 'subscription') subscriptions += Number(t.amount || 0);
      else bills += Number(t.amount || 0);
    });
  bills = roundMoney(bills);
  subscriptions = roundMoney(subscriptions);
  return { bills, subscriptions, total: roundMoney(bills + subscriptions) };
}

export function getActiveFixedMonthlyTotal(state) {
  return getFixedTotalsByKind(state).total;
}

export function getMonthSummary(state, monthKey) {
  const monthExpenses = state.expenses.filter((e) => e.month === monthKey);
  const fixedExpenses = monthExpenses
    .filter((e) => e.type === 'fixed')
    .sort((a, b) => {
      const ka = a.kind === 'subscription' ? 1 : 0;
      const kb = b.kind === 'subscription' ? 1 : 0;
      if (ka !== kb) return ka - kb;
      return a.note.localeCompare(b.note);
    });
  const variableExpenses = monthExpenses
    .filter((e) => e.type === 'variable')
    .sort((a, b) => {
      if (b.date !== a.date) return b.date.localeCompare(a.date);
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });

  const fixedTotal = roundMoney(fixedExpenses.reduce((s, e) => s + Number(e.amount || 0), 0));
  const variableTotal = roundMoney(variableExpenses.reduce((s, e) => s + Number(e.amount || 0), 0));
  const total = roundMoney(fixedTotal + variableTotal);
  const income = getMonthIncome(state, monthKey);
  const remaining = roundMoney(income - total);

  const byBucket = {};
  state.buckets.forEach((b) => {
    byBucket[b.id] = 0;
  });
  variableExpenses.forEach((e) => {
    const id = byBucket[e.bucketId] !== undefined ? e.bucketId : 'other';
    byBucket[id] = roundMoney((byBucket[id] || 0) + Number(e.amount || 0));
  });

  const foodBucket = state.buckets.find((b) => b.id === 'food');
  const foodSubtotals = {};
  if (foodBucket) {
    foodBucket.subcategories.forEach((sub) => {
      foodSubtotals[sub.id] = 0;
    });
    variableExpenses
      .filter((e) => e.bucketId === 'food')
      .forEach((e) => {
        const sid = e.subBucketId || 'groceries';
        foodSubtotals[sid] = roundMoney((foodSubtotals[sid] || 0) + Number(e.amount || 0));
      });
  }

  return {
    monthKey,
    total,
    fixedTotal,
    variableTotal,
    income,
    remaining,
    byBucket,
    foodSubtotals,
    fixedExpenses,
    variableExpenses,
  };
}

export function getMonthlySeries(state, endMonthKey, count = 6) {
  const monthsWithData = new Set(state.expenses.map((e) => e.month));
  const rawStart = shiftMonth(endMonthKey, -(count - 1));
  const startMonth = rawStart < START_MONTH ? START_MONTH : rawStart;
  const series = [];
  for (let i = 0; i < count; i++) {
    const mk = shiftMonth(startMonth, i);
    const summary = getMonthSummary(state, mk);
    series.push({
      monthKey: mk,
      shortLabel: formatShortMonth(mk),
      label: formatMonthLabel(mk),
      total: summary.total,
      fixedTotal: summary.fixedTotal,
      variableTotal: summary.variableTotal,
      income: summary.income,
      remaining: summary.remaining,
      hasData: monthsWithData.has(mk),
    });
  }
  return series;
}

export function exportToCSV(state) {
  const header = ['Date', 'Month', 'Type', 'Bucket', 'Subcategory', 'Note', 'Amount (EUR)'];
  const rows = [...state.expenses]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((e) => {
      const bucketName = e.type === 'fixed'
        ? (e.kind === 'subscription' ? 'Subscription' : 'Fixed Bill')
        : (getBucketById(state, e.bucketId)?.name || 'Other');
      const subName = e.type === 'fixed' ? '' : (getSubBucketName(state, e.bucketId, e.subBucketId) || '');
      return [
        e.date,
        e.month,
        e.type,
        bucketName,
        subName,
        e.note || '',
        roundMoney(e.amount).toFixed(2),
      ].map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',');
    });
  return [header.join(','), ...rows].join('\n');
}

export function exportToJSON(state) {
  return JSON.stringify(state, null, 2);
}

export function importFromJSON(jsonText) {
  const parsed = JSON.parse(jsonText);
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.expenses)) {
    throw new Error('Invalid backup file format.');
  }
  const normalized = {
    version: 5,
    isDemo: false,
    demoBannerDismissed: true,
    buckets: normalizeBuckets(parsed.buckets),
    fixedTemplates: normalizeFixedTemplates(parsed.fixedTemplates),
    expenses: normalizeExpenses(parsed.expenses),
    incomes: parsed.incomes && typeof parsed.incomes === 'object' ? parsed.incomes : {},
    defaultIncome: roundMoney(parsed.defaultIncome || 0),
    materializedMonths: parsed.materializedMonths && typeof parsed.materializedMonths === 'object'
      ? parsed.materializedMonths
      : {},
  };
  saveState(normalized);
  return normalized;
}
