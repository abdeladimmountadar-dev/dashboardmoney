(() => {
'use strict';

const STORE_KEY = 'mmp_data_v1';
const SESSION_KEY = 'mmp_session';
const USER = 'abd el adim', PASS = 'abdou.2005';

const CATS = {
  income:     { label: 'Income',     color: '#38bdf8', icon: '⇩' },
  savings:    { label: 'Savings',    color: '#4f8cff', icon: '❖' },
  investment: { label: 'Investment', color: '#818cf8', icon: '↗' },
  consuming:  { label: 'Consuming',  color: '#fb7185', icon: '🛒' },
  sada9a:     { label: 'Sada9a',     color: '#f5c451', icon: '☪' }
};
const KEYS = Object.keys(CATS);
const DONUT_KEYS = KEYS.filter(k => k !== 'income'); // Income is excluded from the donut

const $ = (id) => document.getElementById(id);
const $$ = (s) => document.querySelectorAll(s);
const fmt = (n) => Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

/* ---------- Data ---------- */
// Structure: { transactions: [{id, category, amount, date, created}] }
// Balances are always derived from transactions, so they can never drift.
let data = load();
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(STORE_KEY));
    if (d && Array.isArray(d.transactions)) return d;
  } catch (e) {}
  return { transactions: [] };
}
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(data)); } catch (e) { toast('Storage is full or unavailable'); }
}
function sumBy(list) {
  const t = Object.fromEntries(KEYS.map(k => [k, 0]));
  list.forEach(x => { if (t[x.category] !== undefined) t[x.category] += x.amount; });
  return t;
}
const balances = () => { const t = sumBy(data.transactions); t.total = t.savings; return t; };
const sorted = (list) => [...list].sort((a, b) => b.date.localeCompare(a.date) || b.created - a.created);

/* ---------- Helpers ---------- */
let toastTimer;
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.hidden = true, 2400);
}
function showErr(el, msg) { el.textContent = msg; el.hidden = !msg; }
function countUp(el, to) {
  const start = performance.now(), dur = 900;
  const step = (now) => {
    const p = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - p, 3);
    el.firstChild.nodeValue = fmt(to * e);
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function validate(category, amount, date) {
  if (!KEYS.includes(category)) return 'Choose a category.';
  if (!isFinite(amount) || amount <= 0) return 'Enter an amount greater than 0.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(new Date(date))) return 'Choose a valid date.';
  return '';
}
function doughnutChart(canvas, tot) {
  const sum = DONUT_KEYS.reduce((s, k) => s + tot[k], 0);
  const any = sum > 0;
  return new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels: DONUT_KEYS.map(k => CATS[k].label),
      datasets: [{
        data: any ? DONUT_KEYS.map(k => tot[k]) : [1],
        backgroundColor: any ? DONUT_KEYS.map(k => CATS[k].color) : ['#1a2440'],
        borderColor: '#0d1322', borderWidth: 4, borderRadius: 6, hoverOffset: 14
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '70%',
      animation: { animateRotate: true, duration: 1300 },
      plugins: {
        legend: { position: 'bottom', labels: { color: '#8391b0', padding: 16 } },
        tooltip: { enabled: any, callbacks: { label: c => ` ${c.label}: ${fmt(c.parsed)} DH` } }
      }
    },
    plugins: [{
      id: 'centerText',
      afterDraw(chart) {
        const a = chart.chartArea, x = (a.left + a.right) / 2, y = (a.top + a.bottom) / 2, c = chart.ctx;
        c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = '#8391b0'; c.font = '500 12px Inter, sans-serif'; c.fillText('Total (no income)', x, y - 14);
        c.fillStyle = '#ffffff'; c.font = '700 20px Sora, sans-serif'; c.fillText(fmt(sum) + ' DH', x, y + 12);
        c.restore();
      }
    }]
  });
}
function barsHtml(tot) {
  const max = Math.max(1, ...KEYS.map(k => tot[k]));
  return KEYS.map(k => `
    <div class="bar-row" style="--c:${CATS[k].color}">
      <div class="bar-head"><span>${CATS[k].label}</span><b>${fmt(tot[k])} DH</b></div>
      <div class="bar-track"><div class="bar-fill" data-w="${(tot[k] / max * 100).toFixed(1)}"></div></div>
    </div>`).join('');
}
function animateBars(sel) {
  requestAnimationFrame(() => requestAnimationFrame(() => $$(sel + ' .bar-fill').forEach(b => b.style.width = b.dataset.w + '%')));
}

/* ---------- Auth ---------- */
function showApp(on) {
  $('loginView').hidden = on; $('appView').hidden = !on;
  if (on) { renderAll(); navigate('dashboard'); }
}
$('loginForm').addEventListener('submit', (e) => {
  e.preventDefault();
  if ($('loginUser').value.trim().toLowerCase() === USER && $('loginPass').value === PASS) {
    sessionStorage.setItem(SESSION_KEY, '1');
    showErr($('loginError'), ''); $('loginForm').reset(); showApp(true);
  } else {
    showErr($('loginError'), 'Incorrect username or password.');
    const c = $('loginForm'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake');
  }
});
$('logoutBtn').addEventListener('click', () => { sessionStorage.removeItem(SESSION_KEY); showApp(false); });

/* ---------- Navigation ---------- */
const titles = { dashboard: 'Dashboard', add: 'Add Amount', history: 'History', reports: 'Reports & Analytics' };
function navigate(page) {
  $$('.page').forEach(p => p.hidden = p.id !== 'page-' + page);
  $$('.nav').forEach(n => n.classList.toggle('active', n.dataset.page === page));
  $('pageTitle').textContent = titles[page];
  $('sidebar').classList.remove('open');
  if (page === 'dashboard') renderDashboard();
  if (page === 'reports') renderReport();
  if (page === 'history') renderHistory();
}
$$('.nav').forEach(n => n.addEventListener('click', () => navigate(n.dataset.page)));
$('menuBtn').addEventListener('click', () => $('sidebar').classList.toggle('open'));

/* ---------- Dashboard ---------- */
let balanceChart, dashDoughnut;
function renderDashboard() {
  const b = balances();
  const items = [
    ['total', 'Total Balance', '◈', '#4f8cff', b.total, 'Equals Savings'],
    ['income', 'Income', CATS.income.icon, CATS.income.color, b.income],
    ['savings', 'Savings', CATS.savings.icon, CATS.savings.color, b.savings],
    ['investment', 'Investment', CATS.investment.icon, CATS.investment.color, b.investment],
    ['consuming', 'Consuming', CATS.consuming.icon, CATS.consuming.color, b.consuming],
    ['sada9a', 'Sada9a', CATS.sada9a.icon, CATS.sada9a.color, b.sada9a]
  ];
  $('cards').innerHTML = items.map((c, i) => `
    <div class="card ${c[0] === 'total' ? 'total' : ''}" style="--c:${c[3]};--i:${i}">
      <div class="ico">${c[2]}</div><div class="lbl">${c[1]}</div>
      <div class="val"><span class="num">0</span><small>DH</small></div>
      ${c[5] ? `<span class="tag">${c[5]}</span>` : ''}
    </div>`).join('');
  $$('#cards .num').forEach((el, i) => countUp(el, items[i][4]));

  // Savings history: running total by date
  const sv = data.transactions.filter(t => t.category === 'savings').sort((a, b) => a.date.localeCompare(b.date) || a.created - b.created);
  const labels = [], vals = []; let run = 0;
  sv.forEach(t => { run += t.amount; if (labels[labels.length - 1] === t.date) vals[vals.length - 1] = run; else { labels.push(t.date); vals.push(run); } });
  if (balanceChart) balanceChart.destroy();
  const ctx = $('balanceChart').getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 340); g.addColorStop(0, 'rgba(79,140,255,.45)'); g.addColorStop(1, 'rgba(79,140,255,0)');
  balanceChart = new Chart(ctx, {
    type: 'line',
    data: { labels, datasets: [{ label: 'Total Balance (= Savings)', data: vals, borderColor: '#4f8cff', backgroundColor: g, fill: true, tension: .4, pointRadius: 4, pointBackgroundColor: '#4f8cff' }] },
    options: {
      responsive: true, maintainAspectRatio: false, animation: { duration: 1200, easing: 'easeOutQuart' },
      plugins: { legend: { labels: { color: '#8391b0' } }, tooltip: { callbacks: { label: c => fmt(c.parsed.y) + ' DH' } } },
      scales: { x: { ticks: { color: '#8391b0' }, grid: { display: false } }, y: { ticks: { color: '#ffffff' }, grid: { color: '#1a2440' }, beginAtZero: true } }
    }
  });

  // Donut (no income) + activity bars (all transactions)
  const tot = sumBy(data.transactions);
  $('dashBars').innerHTML = barsHtml(tot); animateBars('#dashBars');
  if (dashDoughnut) dashDoughnut.destroy();
  dashDoughnut = doughnutChart($('dashDoughnut'), tot);
}

/* ---------- Add ---------- */
$('addDate').value = today();
$('addForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const category = $('addCategory').value;
  const amount = parseFloat($('addAmount').value);
  const date = $('addDate').value;
  const err = validate(category, amount, date);
  showErr($('addError'), err); if (err) return;
  data.transactions.push({ id: Date.now() + '-' + Math.random().toString(36).slice(2, 7), category, amount: Math.round(amount * 100) / 100, date, created: Date.now() });
  save(); renderAll();
  $('addAmount').value = ''; $('addDate').value = today();
  if (category === 'sada9a') $('sadaModal').hidden = false;
  else toast(`${CATS[category].label}: ${fmt(amount)} DH added`);
});
$('sadaClose').addEventListener('click', () => $('sadaModal').hidden = true);
$('sadaModal').addEventListener('click', (e) => { if (e.target.id === 'sadaModal') $('sadaModal').hidden = true; });

/* ---------- History ---------- */
let pendingDelete = null, editingId = null;
function renderHistory() {
  const list = sorted(data.transactions);
  $('historyBody').innerHTML = list.length ? list.map(t => `
    <tr><td><span class="chip" style="--c:${CATS[t.category].color}"><i></i>${CATS[t.category].label}</span></td>
    <td>${fmt(t.amount)} DH</td><td>${t.date}</td>
    <td><div class="actions">
      <button class="edit" data-id="${t.id}">Edit</button>
      <button class="del" data-id="${t.id}">Delete</button>
    </div></td></tr>`).join('')
    : '<tr><td colspan="4" class="empty">No transactions yet. Add your first amount to see it here.</td></tr>';
}
$('historyBody').addEventListener('click', (e) => {
  const d = e.target.closest('.del');
  if (d) { pendingDelete = d.dataset.id; $('confirmModal').hidden = false; return; }
  const ed = e.target.closest('.edit');
  if (ed) {
    const t = data.transactions.find(x => x.id === ed.dataset.id); if (!t) return;
    editingId = t.id;
    $('editCategory').value = t.category;
    $('editAmount').value = t.amount;
    $('editDate').value = t.date;
    showErr($('editError'), '');
    $('editModal').hidden = false;
  }
});
$('editCancel').addEventListener('click', () => { editingId = null; $('editModal').hidden = true; });
$('editSave').addEventListener('click', () => {
  const t = data.transactions.find(x => x.id === editingId); if (!t) return;
  const category = $('editCategory').value;
  const amount = parseFloat($('editAmount').value);
  const date = $('editDate').value;
  const err = validate(category, amount, date);
  showErr($('editError'), err); if (err) return;
  t.category = category; t.amount = Math.round(amount * 100) / 100; t.date = date;
  editingId = null; $('editModal').hidden = true;
  save(); renderAll(); toast('Transaction updated');
});
$('confirmNo').addEventListener('click', () => { pendingDelete = null; $('confirmModal').hidden = true; });
$('confirmYes').addEventListener('click', () => {
  data.transactions = data.transactions.filter(t => t.id !== pendingDelete); // balances are derived, so this reverses it
  pendingDelete = null; $('confirmModal').hidden = true;
  save(); renderAll(); toast('Transaction deleted');
});

/* ---------- Reports ---------- */
let mode = 'daily', doughnut;
$('repDay').value = today();
$('repStart').value = today(); $('repEnd').value = today();
$('repMonth').value = today().slice(0, 7);

function getPeriod() {
  let from, to, label;
  if (mode === 'daily') {
    from = to = $('repDay').value; label = 'Daily report: ' + from;
    if (!from) return { error: 'Select a date.' };
  } else if (mode === 'weekly') {
    from = $('repStart').value; to = $('repEnd').value;
    if (!from || !to) return { error: 'Select both a start and an end date.' };
    if (from > to) return { error: 'The start date must be on or before the end date.' };
    label = `Custom range: ${from} to ${to}`;
  } else {
    const m = $('repMonth').value; if (!m) return { error: 'Select a month.' };
    from = m + '-01'; to = m + '-31'; label = 'Monthly report: ' + m;
  }
  return { from, to, label };
}
function periodTx() {
  const p = getPeriod(); if (p.error) return { p, list: [] };
  return { p, list: sorted(data.transactions.filter(t => t.date >= p.from && t.date <= p.to)) };
}
function renderReport() {
  const { p, list } = periodTx();
  showErr($('repError'), p.error || '');
  $('repPeriod').textContent = p.error ? '' : p.label;
  const tot = sumBy(list);
  $('repBody').innerHTML = list.length ? list.map(t => `
    <tr><td><span class="chip" style="--c:${CATS[t.category].color}"><i></i>${CATS[t.category].label}</span></td><td>${fmt(t.amount)} DH</td><td>${t.date}</td></tr>`).join('')
    : '<tr><td colspan="3" class="empty">No transactions in this period.</td></tr>';
  $('bars').innerHTML = barsHtml(tot); animateBars('#bars');
  if (doughnut) doughnut.destroy();
  doughnut = doughnutChart($('doughnutChart'), tot);
}
$$('.tab').forEach(t => t.addEventListener('click', () => {
  mode = t.dataset.mode;
  $$('.tab').forEach(x => x.classList.toggle('active', x === t));
  $('fDay').hidden = mode !== 'daily';
  $('fStart').hidden = $('fEnd').hidden = mode !== 'weekly';
  $('fMonth').hidden = mode !== 'monthly';
  renderReport();
}));
['repDay', 'repStart', 'repEnd', 'repMonth'].forEach(id => $(id).addEventListener('change', renderReport));

/* ---------- PDF ---------- */
function buildPdf() {
  const { p, list } = periodTx();
  if (p.error) { toast(p.error); return null; }
  if (!window.jspdf) { toast('PDF library failed to load. Check your connection.'); return null; }
  const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth(), b = balances(), tot = sumBy(list);
  doc.setFillColor(5, 7, 13); doc.rect(0, 0, W, 30, 'F');
  doc.setTextColor(79, 140, 255); doc.setFontSize(20); doc.text('Money Manager Pro', 14, 15);
  doc.setFontSize(10); doc.setTextColor(200, 215, 240); doc.text(p.label, 14, 23); doc.text('Generated: ' + today(), W - 14, 23, { align: 'right' });
  doc.setTextColor(30, 30, 30); doc.setFontSize(13); doc.text('Current balance summary', 14, 40);
  doc.autoTable({ startY: 43, head: [['Total Balance', 'Income', 'Savings', 'Investment', 'Consuming', 'Sada9a']],
    body: [[b.total, b.income, b.savings, b.investment, b.consuming, b.sada9a].map(v => fmt(v) + ' DH')],
    headStyles: { fillColor: [37, 99, 235] }, styles: { fontSize: 8.5, halign: 'center' } });
  let y = doc.lastAutoTable.finalY + 10;
  doc.setFontSize(13); doc.text('Category totals for the period', 14, y);
  doc.autoTable({ startY: y + 3, head: [['Category', 'Total']], body: KEYS.map(k => [CATS[k].label, fmt(tot[k]) + ' DH']),
    headStyles: { fillColor: [37, 99, 235] }, margin: { right: 110 } });
  try { // Doughnut chart image beside the totals table
    const cv = $('doughnutChart'), tmp = document.createElement('canvas');
    tmp.width = cv.width; tmp.height = cv.height; const c = tmp.getContext('2d');
    c.fillStyle = '#0d1322'; c.fillRect(0, 0, tmp.width, tmp.height); c.drawImage(cv, 0, 0);
    doc.addImage(tmp.toDataURL('image/png'), 'PNG', 108, y + 1, 88, 88 * cv.height / cv.width);
  } catch (e) {}
  y = Math.max(doc.lastAutoTable.finalY, y + 80) + 10;
  doc.setFontSize(13); doc.text('Transaction history', 14, y);
  doc.autoTable({ startY: y + 3, head: [['Category', 'Amount', 'Date']],
    body: list.length ? list.map(t => [CATS[t.category].label, fmt(t.amount) + ' DH', t.date]) : [['No transactions in this period', '', '']],
    headStyles: { fillColor: [37, 99, 235] }, alternateRowStyles: { fillColor: [238, 243, 255] } });
  return doc;
}
$('pdfDownload').addEventListener('click', () => { const d = buildPdf(); if (d) { d.save('money-manager-report.pdf'); toast('PDF downloaded'); } });
$('pdfPrint').addEventListener('click', () => {
  const d = buildPdf(); if (!d) return;
  d.autoPrint();
  const url = d.output('bloburl');
  const w = window.open(url, '_blank');
  if (!w) { d.save('money-manager-report.pdf'); toast('Pop-up blocked. PDF downloaded instead.'); }
});

/* ---------- Init ---------- */
function renderAll() {
  renderDashboard(); renderHistory();
  if (!$('page-reports').hidden) renderReport();
}
$('todayLabel').textContent = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
showApp(sessionStorage.getItem(SESSION_KEY) === '1');
})();