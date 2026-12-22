import { formatEUR, formatEURSmart } from './store.js';
import { getBucketIcon } from './icons.js';

function createSVGEl(tag, attrs = {}) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

/**
 * Renders a minimalist, interactive SVG month-to-month bar chart.
 * mode: 'total' | 'variable' | 'fixed'
 */
export function renderMonthlyBarChart(container, series, selectedMonth, mode, onSelectMonth) {
  container.innerHTML = '';

  const width = 345;
  const height = 216;
  const padTop = 30;
  const padBottom = 34;
  const padLeft = 8;
  const padRight = 8;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const getValue = (item) => {
    if (mode === 'variable') return item.variableTotal;
    if (mode === 'fixed') return item.fixedTotal;
    return item.total;
  };

  const values = series.map(getValue);
  const rawMax = Math.max(...values, 0);
  const maxVal = rawMax > 0 ? rawMax * 1.16 : 100;

  const svg = createSVGEl('svg', {
    viewBox: `0 0 ${width} ${height}`,
    class: 'trend-svg',
    role: 'img',
    'aria-label': 'Monthly spending chart',
  });

  const baseY = padTop + chartH;
  const midY = padTop + chartH * 0.5;

  svg.appendChild(createSVGEl('line', {
    x1: padLeft,
    y1: midY,
    x2: width - padRight,
    y2: midY,
    stroke: 'rgba(0,0,0,0.05)',
    'stroke-width': 1,
    'stroke-dasharray': '3 4',
  }));

  svg.appendChild(createSVGEl('line', {
    x1: padLeft,
    y1: baseY,
    x2: width - padRight,
    y2: baseY,
    stroke: 'rgba(0,0,0,0.08)',
    'stroke-width': 1,
  }));

  const count = series.length || 1;
  const slotW = chartW / count;
  const barW = Math.min(34, slotW * 0.56);

  series.forEach((item, idx) => {
    const val = getValue(item);
    const isSelected = item.monthKey === selectedMonth;
    const cx = padLeft + slotW * idx + slotW / 2;
    const x = cx - barW / 2;

    const group = createSVGEl('g', {
      class: `bar-col ${isSelected ? 'is-selected' : ''}`,
      tabindex: '0',
      role: 'button',
      'aria-label': `${item.label}: ${formatEUR(val)}`,
    });

    group.appendChild(createSVGEl('rect', {
      x: padLeft + slotW * idx,
      y: 0,
      width: slotW,
      height,
      fill: 'transparent',
    }));

    if (isSelected) {
      group.appendChild(createSVGEl('rect', {
        x: cx - 22,
        y: baseY + 8,
        width: 44,
        height: 22,
        rx: 11,
        fill: '#0A0A0A',
      }));
    }

    if (val <= 0) {
      group.appendChild(createSVGEl('rect', {
        x,
        y: baseY - 3,
        width: barW,
        height: 3,
        rx: 1.5,
        fill: 'rgba(0,0,0,0.08)',
      }));
    } else if (mode === 'total') {
      const totalH = Math.max(8, (item.total / maxVal) * chartH);
      const fixedH = item.fixedTotal > 0 ? Math.max(4, (item.fixedTotal / maxVal) * chartH) : 0;
      const gap = fixedH > 0 && item.variableTotal > 0 ? 2.5 : 0;
      const varH = item.variableTotal > 0 ? Math.max(4, totalH - fixedH - gap) : 0;

      const opacity = isSelected ? '1' : '0.42';

      if (fixedH > 0) {
        group.appendChild(createSVGEl('rect', {
          x,
          y: baseY - fixedH,
          width: barW,
          height: fixedH,
          rx: 5,
          fill: isSelected ? '#D8D8DF' : '#E6E6EB',
        }));
      }

      if (varH > 0) {
        const varY = baseY - fixedH - gap - varH;
        group.appendChild(createSVGEl('rect', {
          x,
          y: varY,
          width: barW,
          height: varH,
          rx: 6,
          fill: '#0A0A0A',
          opacity,
        }));
      }
    } else if (mode === 'variable') {
      const h = Math.max(6, (val / maxVal) * chartH);
      group.appendChild(createSVGEl('rect', {
        x,
        y: baseY - h,
        width: barW,
        height: h,
        rx: 7,
        fill: '#0A0A0A',
        opacity: isSelected ? '1' : '0.32',
      }));
    } else {
      const h = Math.max(6, (val / maxVal) * chartH);
      group.appendChild(createSVGEl('rect', {
        x,
        y: baseY - h,
        width: barW,
        height: h,
        rx: 7,
        fill: isSelected ? '#2C2C2E' : '#CFCFD6',
      }));
    }

    if (val > 0) {
      const topBarY = baseY - Math.max(8, (val / maxVal) * chartH);
      const labelEl = createSVGEl('text', {
        x: cx,
        y: Math.max(14, topBarY - 8),
        'text-anchor': 'middle',
        class: `bar-value ${isSelected ? 'is-selected' : ''}`,
      });
      labelEl.textContent = formatEURSmart(val).replace(/\.(\d{2})$/, '');
      group.appendChild(labelEl);
    }

    const monthEl = createSVGEl('text', {
      x: cx,
      y: baseY + 23,
      'text-anchor': 'middle',
      class: `bar-month ${isSelected ? 'is-selected' : ''}`,
    });
    monthEl.textContent = item.shortLabel;
    group.appendChild(monthEl);

    const select = () => {
      if (typeof onSelectMonth === 'function') onSelectMonth(item.monthKey);
    };
    group.addEventListener('click', select);
    group.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        select();
      }
    });

    svg.appendChild(group);
  });

  container.appendChild(svg);
}

/**
 * Renders the minimalist horizontal proportion breakdown for a month with crisp icons.
 * Includes expandable Food subcategories (Groceries, Eating Out, Delivery).
 */
export function renderBucketBreakdown(container, summary, state, expandedFood, onToggleFood) {
  container.innerHTML = '';

  const rows = [];

  rows.push({
    id: 'fixed',
    name: 'Fixed Costs',
    amount: summary.fixedTotal,
    isFixed: true,
    hasSubs: false,
  });

  state.buckets.forEach((b) => {
    rows.push({
      id: b.id,
      name: b.name,
      amount: summary.byBucket[b.id] || 0,
      isFixed: false,
      hasSubs: b.id === 'food' && Array.isArray(b.subcategories) && b.subcategories.length > 0,
      subcategories: b.subcategories || [],
    });
  });

  const denom = summary.total > 0 ? summary.total : 1;

  const listEl = document.createElement('div');
  listEl.className = 'breakdown-list';

  rows.forEach((row) => {
    const pct = summary.total > 0 ? (row.amount / denom) * 100 : 0;

    const itemEl = document.createElement('div');
    itemEl.className = `breakdown-item ${row.hasSubs ? 'is-expandable' : ''}`;

    const head = document.createElement(row.hasSubs ? 'button' : 'div');
    if (row.hasSubs) head.type = 'button';
    head.className = 'breakdown-row';

    const left = document.createElement('div');
    left.className = 'breakdown-left';

    const iconEl = document.createElement('span');
    iconEl.className = 'breakdown-icon';
    iconEl.innerHTML = getBucketIcon(row.id, 15);
    left.appendChild(iconEl);

    const nameEl = document.createElement('span');
    nameEl.className = 'breakdown-name';
    nameEl.textContent = row.name;
    left.appendChild(nameEl);

    if (row.hasSubs) {
      const chev = document.createElement('span');
      chev.className = `breakdown-chevron ${expandedFood ? 'is-open' : ''}`;
      chev.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`;
      left.appendChild(chev);
    }

    const right = document.createElement('div');
    right.className = 'breakdown-right';
    const amtEl = document.createElement('span');
    amtEl.className = 'breakdown-amount tabular';
    amtEl.textContent = formatEUR(row.amount);
    const pctEl = document.createElement('span');
    pctEl.className = 'breakdown-pct tabular';
    pctEl.textContent = summary.total > 0 ? `${Math.round(pct)}%` : '0%';
    right.appendChild(amtEl);
    right.appendChild(pctEl);

    head.appendChild(left);
    head.appendChild(right);

    const track = document.createElement('div');
    track.className = 'breakdown-track';
    const fill = document.createElement('div');
    fill.className = `breakdown-fill ${row.isFixed ? 'is-fixed' : ''}`;
    fill.style.width = `${Math.max(row.amount > 0 ? 2 : 0, Math.min(100, pct))}%`;
    track.appendChild(fill);

    itemEl.appendChild(head);
    itemEl.appendChild(track);

    if (row.hasSubs) {
      head.addEventListener('click', () => {
        if (typeof onToggleFood === 'function') onToggleFood();
      });

      const subWrap = document.createElement('div');
      subWrap.className = `breakdown-subs ${expandedFood ? 'is-open' : ''}`;
      const foodTotal = row.amount > 0 ? row.amount : 1;

      row.subcategories.forEach((sub) => {
        const subAmt = summary.foodSubtotals[sub.id] || 0;
        const subPct = row.amount > 0 ? (subAmt / foodTotal) * 100 : 0;

        const sRow = document.createElement('div');
        sRow.className = 'breakdown-sub-row';

        const sTop = document.createElement('div');
        sTop.className = 'breakdown-sub-top';

        const sLeft = document.createElement('span');
        sLeft.className = 'breakdown-sub-left';
        const sIcon = document.createElement('span');
        sIcon.className = 'breakdown-sub-icon';
        sIcon.innerHTML = getBucketIcon(sub.id, 13);
        const sName = document.createElement('span');
        sName.className = 'breakdown-sub-name';
        sName.textContent = sub.name;
        sLeft.append(sIcon, sName);

        const sAmt = document.createElement('span');
        sAmt.className = 'breakdown-sub-amt tabular';
        sAmt.textContent = formatEUR(subAmt);
        sTop.append(sLeft, sAmt);

        const sTrack = document.createElement('div');
        sTrack.className = 'breakdown-sub-track';
        const sFill = document.createElement('div');
        sFill.className = 'breakdown-sub-fill';
        sFill.style.width = `${Math.max(subAmt > 0 ? 2 : 0, Math.min(100, subPct))}%`;
        sTrack.appendChild(sFill);

        sRow.appendChild(sTop);
        sRow.appendChild(sTrack);
        subWrap.appendChild(sRow);
      });

      itemEl.appendChild(subWrap);
    }

    listEl.appendChild(itemEl);
  });

  container.appendChild(listEl);
}
