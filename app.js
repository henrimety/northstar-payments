/* ============================================================
   NorthStar Payments — Merchant App prototype
   Client-side demo only. No card data, no network payments.
   ============================================================ */

const KEY = 'northstar_merchant_app_v1';
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

const money = (n, d = 2) => '$' + Number(n || 0).toLocaleString('en-US', {
  minimumFractionDigits: d, maximumFractionDigits: d
});
const money0 = (n) => money(n, 0);
const money2 = (n) => money(n, 2);

const feeFor = (amount) => {
  const a = Math.max(0, Number(amount) || 0);
  return Math.round((a * 0.0025 + 0.10) * 100) / 100;
};

const calcEstimate = (volume, avg, rate) => {
  const v = Math.max(0, Number(volume) || 0);
  const a = Math.max(1, Number(avg) || 0);
  const r = Math.max(0, Number(rate) || 0);
  const ours = v * 0.0205 + (v / a) * 0.10;
  const current = v * r / 100;
  const monthly = Math.max(0, current - ours);
  return {
    volume: v,
    ours,
    current,
    monthly,
    annual: monthly * 12,
    northstarEffective: (0.0025 + 0.10 / a) * 100
  };
};

const isToday = (ts) => {
  const d = new Date(ts), n = new Date();
  return d.getFullYear() === n.getFullYear() &&
    d.getMonth() === n.getMonth() &&
    d.getDate() === n.getDate();
};

const fullDate = (ts) => new Date(ts).toLocaleString('en-US', {
  month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
});

const timeAgo = (ts) => {
  const s = Math.max(0, Math.floor((Date.now() - Number(ts || 0)) / 1000));
  if (s < 60) return 'Just now';
  const m = Math.floor(s / 60);
  if (m < 60) return m + 'm ago';
  const h = Math.floor(m / 60);
  if (h < 24) return h + 'h ago';
  const d = Math.floor(h / 24);
  if (d < 7) return d + 'd ago';
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

const statusLabel = (s) => ({
  settled: 'Settled', pending: 'Pending', processing: 'Processing', failed: 'Failed'
}[s] || 'Pending');

const statusDotClass = (s) => ({
  settled: 'confirmed', pending: 'received', processing: 'received', failed: 'failed'
}[s] || 'received');

/* ---------- demo data ---------- */
const demoPayments = () => {
  const now = Date.now(), m = 60000, h = 3600000;
  return [
    { id: 'PAY-10482', customer: 'Cafe counter', desc: 'In-person · 4 items', amount: 48.20, method: 'Tap', status: 'settled', created: now - 6 * m },
    { id: 'PAY-10481', customer: 'Online order', desc: 'Bean subscription · 2 boxes', amount: 126.00, method: 'Card', status: 'settled', created: now - 24 * m },
    { id: 'PAY-10480', customer: 'Market stall', desc: 'Tap to pay · lunch', amount: 22.50, method: 'Tap', status: 'pending', created: now - 5 * m },
    { id: 'PAY-10479', customer: 'Lunch rush', desc: 'In-person · 6 items', amount: 67.40, method: 'Card', status: 'settled', created: now - 30 * h },
    { id: 'PAY-10478', customer: 'Wholesale account', desc: 'Invoice · 12 cases', amount: 312.75, method: 'Card', status: 'settled', created: now - (2 * 24 * h + 14 * m) },
    { id: 'PAY-10477', customer: 'New customer', desc: 'Declined · card limit', amount: 35.00, method: 'Card', status: 'failed', created: now - (3 * 24 * h + 9 * m) },
    { id: 'PAY-10476', customer: 'Weekly order', desc: 'Coffee beans · 3 bags', amount: 89.10, method: 'Card', status: 'settled', created: now - (4 * 24 * h + 16 * m) },
    { id: 'PAY-10475', customer: 'Wholesale account', desc: 'Invoice · 6 cases', amount: 210.00, method: 'Card', status: 'settled', created: now - (5 * 24 * h + 11 * m) },
    { id: 'PAY-10474', customer: 'Market stall', desc: 'Card · 2 items', amount: 175.20, method: 'Card', status: 'settled', created: now - (6 * 24 * h + 8 * m) },
    { id: 'PAY-10473', customer: 'Cafe counter', desc: 'In-person · 2 items', amount: 45.60, method: 'Tap', status: 'settled', created: now - (25 * h + 18 * m) }
  ];
};

const defaultState = () => ({
  payments: demoPayments(),
  chat: [
    {
      w: 'cc',
      t: 'Good to see you. I can explain rates, review a statement, create a test payment, or walk you through funding. Where would you like to start?',
      qr: ['Pricing', 'Statement review', 'New payment', 'Funding']
    }
  ],
  prefs: { alerts: true, statements: true, fraud: true, receipts: true, twoFA: false }
});

const load = () => {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultState();
    const s = JSON.parse(raw);
    if (!s || !Array.isArray(s.payments) || !Array.isArray(s.chat)) return defaultState();
    return {
      payments: s.payments
        .filter((p) => p && typeof p.id === 'string')
        .map((p) => ({
          id: String(p.id),
          customer: String(p.customer || '').slice(0, 80),
          desc: String(p.desc || '').slice(0, 120),
          amount: Math.max(0, Number(p.amount) || 0),
          method: ['Card', 'Tap', 'Invoice'].includes(p.method) ? p.method : 'Card',
          status: ['settled', 'pending', 'processing', 'failed'].includes(p.status) ? p.status : 'pending',
          created: Number(p.created) || Date.now()
        }))
        .map((p) => {
          if (p.status === 'processing' && Date.now() - p.created > 12000) p.status = 'settled';
          return p;
        }),
      chat: s.chat
        .filter((m) => m && typeof m.t === 'string' && !m.typing)
        .map((m) => ({
          w: m.w === 'me' ? 'me' : 'cc',
          t: m.t.slice(0, 2000),
          qr: Array.isArray(m.qr) ? m.qr.slice(0, 4).map(String) : undefined
        })),
      prefs: {
        alerts: true, statements: true, fraud: true, receipts: true, twoFA: false,
        ...(s.prefs && typeof s.prefs === 'object' ? s.prefs : {})
      }
    };
  } catch (e) {
    return defaultState();
  }
};

let store = load();
const estimate = { volume: 40000, avg: 45, rate: 3.10 };
let tab = 'overview';
let paymentFilter = 'all';
let newPayMethod = 'Card';
let resetArmed = false;
let chatTyping = false;
let toastTimer = null;

const phone = document.getElementById('phone');
const content = document.getElementById('content');
const tabbar = document.getElementById('tabbar');
const toastEl = document.getElementById('toast');

const save = () => {
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* demo storage is best-effort */ }
};

const toast = (msg) => {
  if (!toastEl) return;
  toastEl.innerHTML = `${ICONS.check}<span>${esc(msg)}</span>`;
  toastEl.classList.add('in');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('in'), 2600);
};

const go = (id) => {
  if (!SCREENS[id]) return;
  tab = id;
  closeSheet();
  render();
};

const closeSheet = (instant) => {
  const b = phone.querySelector('.backdrop');
  const s = phone.querySelector('.sheet');
  if (!b && !s) return;
  if (instant) {
    if (b) b.remove();
    if (s) s.remove();
    return;
  }
  if (b) b.classList.remove('in');
  if (s) s.classList.remove('in');
  setTimeout(() => {
    if (b && b.parentNode) b.remove();
    if (s && s.parentNode) s.remove();
  }, 320);
};

const openSheet = (html) => {
  closeSheet(true);
  const backdrop = document.createElement('div');
  backdrop.className = 'backdrop';
  backdrop.dataset.act = 'close-sheet';
  backdrop.setAttribute('aria-hidden', 'false');
  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.innerHTML = `<div class="grab"></div><div class="sheet-scroll">${html}</div>`;
  phone.appendChild(backdrop);
  phone.appendChild(sheet);
  requestAnimationFrame(() => {
    backdrop.classList.add('in');
    sheet.classList.add('in');
  });
  setTimeout(() => {
    const f = sheet.querySelector('input, textarea, button');
    if (f) f.focus();
  }, 90);
};

const postRender = () => {
  $$('.bar').forEach((el) => {
    const h = Number(el.dataset.h);
    if (Number.isFinite(h)) el.style.height = h + '%';
  });
  $$('.compare-bar.north span').forEach((el) => {
    const w = Number(el.dataset.w);
    if (Number.isFinite(w)) el.style.width = w + '%';
  });
};

const scrollChat = () => {
  const el = document.getElementById('chat-scroll');
  if (el) el.scrollTop = el.scrollHeight;
};

/* ---------- icons ---------- */
const ICONS = {
  home: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1Z"/></svg>',
  payments: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/></svg>',
  doc: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>',
  chat: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-8 8H7l-3 3V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8Z"/></svg>',
  person: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
  bell: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>',
  plus: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 13 4 4L19 7"/></svg>',
  x: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  chevL: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg>',
  chevR: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m10 6 6 6-6 6"/></svg>',
  send: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>',
  copy: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
  spark: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8Z"/></svg>',
  shield: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 5 6v6c0 4 3 7 7 9 4-2 7-5 7-9V6Z"/><path d="m9 12 2 2 4-4"/></svg>',
  info: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
  quote: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11H5v6h6v-6H7.5c0-2 1-3 2-4M20 11h-4v6h4v-6h-1.5c0-2 1-3 2-4"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  lock: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  terminal: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 10 3 3-3 3M13 16h4"/></svg>',
  phone: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3h3l2 5-2 1.5a12 12 0 0 0 5.7 5.7L18 13l5 2v3a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2Z"/></svg>',
  receipt: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-2-1.5L14 21l-2-1.5L10 21l-2-1.5L6 21Z"/><path d="M9 8h6M9 12h6"/></svg>',
  wallet: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M16 14h2"/></svg>',
  card: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h3"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3-6.7M21 3v6h-6"/></svg>'
};

/* ---------- screens ---------- */
const heroHTML = () => {
  const today = new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  return `<section class="hero" aria-label="Merchant overview">
    <img src="hero.webp" alt="A café owner helping a customer pay at the counter">
    <div class="scrim"></div>
    <span class="wchip"><span class="dot"></span>Demo · 98.2% success</span>
    <div class="hero-tx">
      <div class="hero-eyebrow">${today} · Merchant App</div>
      <div class="hero-mark">Good afternoon.</div>
      <div class="hero-sub">NorthStar Payments · Interchange-plus</div>
    </div>
  </section>`;
};

const overviewHTML = () => {
  const e = estimate;
  const c = calcEstimate(e.volume, e.avg, e.rate);
  const t = todayTotals();
  const recent = store.payments.slice().sort((a, b) => b.created - a.created).slice(0, 4);
  return `<header class="shead">
      <div class="wordmark">NorthStar</div>
      <button class="iconbtn" data-act="open-inbox" aria-label="Notifications">${ICONS.bell}</button>
    </header>
    ${heroHTML()}
    <div class="stack mt14">
      <section class="card savings" aria-label="Estimated annual savings">
        <div class="savings-top">
          <div>
            <p class="eyebrow">See what you could save</p>
            <div class="savings-value">$<span id="ov-save">${Math.round(c.annual).toLocaleString('en-US')}</span> <small>/ year</small></div>
          </div>
          <span class="tag">Interchange-plus</span>
        </div>
        <div class="mini-grid">
          <label class="field"><span>Monthly volume</span><input id="ov-vol" type="number" min="0" step="100" value="${e.volume}" inputmode="numeric" aria-label="Monthly card volume"></label>
          <label class="field"><span>Average sale</span><input id="ov-avg" type="number" min="1" step="0.01" value="${e.avg}" inputmode="decimal" aria-label="Average sale amount"></label>
          <label class="field"><span>Your current rate (%)</span><input id="ov-rate" type="number" min="0" step="0.01" value="${e.rate}" inputmode="decimal" aria-label="Current effective rate"></label>
        </div>
        <div class="savings-foot">
          <span class="savings-copy">You'd pay <b id="ov-ours">${money0(c.ours)}</b>/mo with NorthStar vs <b id="ov-current">${money0(c.current)}</b>/mo now.</span>
          <button class="btn btn-g btn-s" data-act="open-review">Full review</button>
        </div>
      </section>

      <div class="quickgrid">
        <button class="quick" data-act="open-review"><span class="quick-ic">${ICONS.doc}</span><span class="quick-t"><strong>Review statement</strong><span>See NorthStar pricing</span></span></button>
        <button class="quick" data-act="new-payment"><span class="quick-ic">${ICONS.payments}</span><span class="quick-t"><strong>New payment</strong><span>Create a test payment</span></span></button>
        <button class="quick" data-act="tab" data-arg="concierge"><span class="quick-ic">${ICONS.chat}</span><span class="quick-t"><strong>Ask concierge</strong><span>Rates, fees, funding</span></span></button>
        <button class="quick" data-act="tab" data-arg="payments"><span class="quick-ic">${ICONS.wallet}</span><span class="quick-t"><strong>View ledger</strong><span>Payments and status</span></span></button>
      </div>

      <section class="card health">
        <div class="card-head">
          <p class="seclab">Processing health</p>
          <span class="chip"><span class="chip-dot"></span>All normal</span>
        </div>
        <div class="statgrid">
          <div class="stat"><span class="stat-value">98.2%</span><span class="stat-label">Success rate · 30 days</span></div>
          <div class="stat"><span class="stat-value">1.2d</span><span class="stat-label">Average funding</span></div>
          <div class="stat"><span class="stat-value">${money0(t.settledVolume)}</span><span class="stat-label">Settled today</span></div>
          <div class="stat"><span class="stat-value">${money2(t.pendingVolume)}</span><span class="stat-label">Pending today</span></div>
        </div>
      </section>

      <p class="seclab mt4">Recent payments</p>
      <section class="card paylist">
        ${recent.length ? recent.map(payRowHTML).join('') : `<div class="empty"><h3>No payments yet</h3><p>Create a test payment to see the ledger fill in.</p></div>`}
        <div class="card-foot">
          <button class="linkbtn" data-act="tab" data-arg="payments">View all payments ${ICONS.arrow}</button>
        </div>
      </section>
    </div>`;
};

const paymentsHTML = () => {
  const t = todayTotals();
  const counts = paymentCounts();
  const list = filteredPayments();
  const days = last7();
  return `<header class="shead">
      <div class="wordmark">Payments</div>
      <span class="chip"><span class="chip-dot"></span>Demo data</span>
    </header>
    <section class="card summary-card mt12">
      <div class="summary-top">
        <div>
          <p class="eyebrow tight">Today</p>
          <div class="summary-big">${t.count} <span>payments</span></div>
        </div>
        <button class="btn btn-p btn-s" data-act="new-payment">${ICONS.plus} New payment</button>
      </div>
      <div class="statgrid">
        <div class="stat"><span class="stat-value">${money2(t.settledVolume)}</span><span class="stat-label">Settled today</span></div>
        <div class="stat"><span class="stat-value">${money2(t.pendingVolume)}</span><span class="stat-label">Pending today</span></div>
        <div class="stat"><span class="stat-value">${t.failedCount}</span><span class="stat-label">Failed today</span></div>
        <div class="stat"><span class="stat-value">${t.count}</span><span class="stat-label">Payments today</span></div>
      </div>
    </section>

    <section class="card chart mt12">
      <div class="chart-head"><strong>Last 7 days</strong><span class="fine">Demo volume</span></div>
      <div class="chart-bars">
        ${days.map((d) => `<div class="bar-col"><div class="bar ${d.today ? 'today' : ''}" data-h="${d.h}"></div></div>`).join('')}
      </div>
      <div class="chart-labels">${days.map((d) => `<span>${d.label}</span>`).join('')}</div>
    </section>

    <div class="filter-row mt12" role="group" aria-label="Filter payments">
      <button class="chip ${paymentFilter === 'all' ? 'on' : ''}" data-act="filter" data-arg="all">All (${counts.all})</button>
      <button class="chip ${paymentFilter === 'settled' ? 'on' : ''}" data-act="filter" data-arg="settled">Settled (${counts.settled})</button>
      <button class="chip ${paymentFilter === 'pending' ? 'on' : ''}" data-act="filter" data-arg="pending">Pending (${counts.pending})</button>
      <button class="chip ${paymentFilter === 'failed' ? 'on' : ''}" data-act="filter" data-arg="failed">Failed (${counts.failed})</button>
    </div>

    <section class="card paylist mt12">
      ${list.length ? list.map(payRowHTML).join('') : `<div class="empty"><h3>No ${paymentFilter} payments</h3><p>Try another filter, or create a test payment.</p></div>`}
    </section>
    <p class="fine center mt12">Demo data. New test payments settle after a few seconds.</p>`;
};

const statementHTML = () => {
  const e = estimate;
  const c = calcEstimate(e.volume, e.avg, e.rate);
  const pct = c.current > 0 ? Math.max(0, Math.min(100, (c.ours / c.current) * 100)) : 0;
  return `<header class="shead">
      <div class="wordmark">Statement</div>
      <span class="chip"><span class="chip-dot"></span>Interchange-plus</span>
    </header>
    <section class="card statement-hero mt12">
      <p class="eyebrow">Your current effective rate</p>
      <div class="rate-row"><span class="rate-big">${e.rate.toFixed(2)}%</span><span class="rate-note">effective rate</span></div>
      <p class="sub">On <b>${money0(e.volume)}</b>/month with <b>${money0(e.avg)}</b> average sales.</p>
      <div class="compare">
        <div class="compare-row"><span>Now</span><b>${money2(c.current)}/mo</b></div>
        <div class="compare-bar"><span></span></div>
        <div class="compare-row"><span>NorthStar</span><b>${money2(c.ours)}/mo</b></div>
        <div class="compare-bar north"><span data-w="${pct}"></span></div>
      </div>
      <div class="savings-line"><span>Estimated annual savings</span><b>${money0(c.annual)}</b></div>
      <button class="btn btn-p btn-full" data-act="open-review">Review your statement</button>
    </section>

    <p class="seclab">What's included</p>
    <section class="card">
      <ul class="checklist">
        <li>Interchange-plus: you see the network cost plus our 0.25% markup.</li>
        <li>No statement fee, PCI penalty, or early termination on standard accounts.</li>
        <li>1–2 business day funding on most deposits.</li>
        <li>One published pricing structure — no hidden add-ons.</li>
        <li>A human concierge for questions and statement reviews.</li>
      </ul>
    </section>

    <p class="seclab">How the math works</p>
    <section class="card math">
      <div class="row"><span class="rl">Current effective rate<small>The rate you're paying today</small></span><span class="rs">${e.rate.toFixed(2)}%</span></div>
      <div class="row"><span class="rl">Interchange + network<small>The cost you see through interchange-plus</small></span><span class="rs">1.80%</span></div>
      <div class="row"><span class="rl">NorthStar markup<small>Our fixed, published markup</small></span><span class="rs">0.25%</span></div>
      <div class="row"><span class="rl">Per-transaction fee<small>On every card, tap, and invoice</small></span><span class="rs">$0.10</span></div>
      <div class="row"><span class="rl">NorthStar effective rate<small>On ${money0(e.avg)} average tickets</small></span><span class="rs">${c.northstarEffective.toFixed(2)}%</span></div>
      <div class="row"><span class="rl">Monthly cost<small>${money0(e.volume)}/month volume</small></span><span class="rs">${money2(c.current)} → ${money2(c.ours)}</span></div>
    </section>
    <p class="fine center mt12">Estimate only. Actual rates depend on your statement and card mix.</p>`;
};

const chatMsgHTML = (m) => {
  if (m.w === 'me') return `<div class="msg me"><span class="m-av">${ICONS.person}</span><div class="m-bub">${esc(m.t)}</div></div>`;
  return `<div class="msg"><span class="m-av">${ICONS.spark}</span><div class="m-bub">${esc(m.t)}</div></div>`;
};

const chatHTML = () => {
  const last = store.chat[store.chat.length - 1];
  const qr = !chatTyping && last && Array.isArray(last.qr) ? last.qr : [];
  return `<header class="shead">
      <div class="wordmark">Concierge</div>
      <span class="chip"><span class="chip-dot"></span>Demo assistant</span>
    </header>
    <div class="chatwrap">
      <div class="chat-scroll" id="chat-scroll">
        ${store.chat.map(chatMsgHTML).join('')}
        ${chatTyping ? `<div class="msg"><span class="m-av">${ICONS.spark}</span><div class="m-bub"><span class="typing"><i></i><i></i><i></i></span></div></div>` : ''}
      </div>
      ${qr.length ? `<div class="qrrow">${qr.map((q) => `<button class="qr" data-act="chat-quick" data-arg="${esc(q)}">${esc(q)}</button>`).join('')}</div>` : ''}
      <div class="chatbar">
        <input id="chat-in" type="text" placeholder="Ask about rates, payments, or funding..." aria-label="Message your concierge" ${chatTyping ? 'disabled' : ''}>
        <button class="send" data-act="chat-send" aria-label="Send message" ${chatTyping ? 'disabled' : ''}>${ICONS.send}</button>
      </div>
    </div>`;
};

const accountHTML = () => `<header class="shead">
    <div class="wordmark">Account</div>
    <button class="iconbtn" data-act="open-inbox" aria-label="Notifications">${ICONS.info}</button>
  </header>
  <section class="card prof mt12">
    <span class="avatar">N</span>
    <div>
      <h3>Acme Coffee Co.</h3>
      <span class="pt"><span class="chip-dot"></span>Demo merchant · Pro</span>
      <p class="pm">Decatur, GA · Merchant ID NS-10482</p>
    </div>
  </section>

  <p class="seclab">Business snapshot</p>
  <section class="card">
    <div class="row"><span class="rl">Current effective rate<small>On your latest statement</small></span><span class="rs">${estimate.rate.toFixed(2)}%</span></div>
    <div class="row"><span class="rl">NorthStar effective<small>On ${money0(estimate.avg)} average tickets</small></span><span class="rs">${((0.0025 + 0.10 / estimate.avg) * 100).toFixed(2)}%</span></div>
    <div class="row"><span class="rl">Funding<small>Standard accounts</small></span><span class="rs">1–2 days</span></div>
    <div class="row"><span class="rl">Plan<small>Everything around the payment</small></span><span class="rs">Pro</span></div>
  </section>

  <p class="seclab">Connected terminals</p>
  <section class="card">
    <div class="row"><span class="rl"><span class="term-ic">${ICONS.terminal}</span>Countertop terminal<small>Online · last check-in 2m ago</small></span><span class="rs"><span class="dot confirmed"></span>Online</span></div>
    <div class="row"><span class="rl"><span class="term-ic">${ICONS.terminal}</span>Handheld terminal<small>Online · battery 72%</small></span><span class="rs"><span class="dot confirmed"></span>Online</span></div>
    <div class="row"><span class="rl"><span class="term-ic">${ICONS.phone}</span>Mobile app<small>Signed in on this device</small></span><span class="rs"><span class="dot confirmed"></span>Online</span></div>
  </section>

  <p class="seclab">Preferences</p>
  <section class="card">
    <div class="switchrow"><span class="sl">Payment alerts<small>Settlements, declines, and refunds</small></span><label class="sw"><input type="checkbox" data-pref="alerts" ${store.prefs.alerts ? 'checked' : ''} aria-label="Payment alerts"><i></i></label></div>
    <div class="switchrow"><span class="sl">Statement summaries<small>A monthly plain-language recap</small></span><label class="sw"><input type="checkbox" data-pref="statements" ${store.prefs.statements ? 'checked' : ''} aria-label="Statement summaries"><i></i></label></div>
    <div class="switchrow"><span class="sl">Fraud alerts<small>Unusual activity and disputes</small></span><label class="sw"><input type="checkbox" data-pref="fraud" ${store.prefs.fraud ? 'checked' : ''} aria-label="Fraud alerts"><i></i></label></div>
    <div class="switchrow"><span class="sl">Email receipts<small>A copy after every settled payment</small></span><label class="sw"><input type="checkbox" data-pref="receipts" ${store.prefs.receipts ? 'checked' : ''} aria-label="Email receipts"><i></i></label></div>
  </section>

  <p class="seclab">Security</p>
  <section class="card">
    <div class="switchrow"><span class="sl">Two-factor authentication<small>Recommended for owner accounts</small></span><label class="sw"><input type="checkbox" data-pref="twoFA" ${store.prefs.twoFA ? 'checked' : ''} aria-label="Two-factor authentication"><i></i></label></div>
    <div class="row"><span class="rl">Active sessions<small>This device · Chrome on Windows</small></span><span class="rs">2</span></div>
  </section>

  <button class="btn btn-g btn-full side-reset" data-act="reset" id="resetbtn">Reset prototype</button>
  <p class="fine center mt12">NORTHSTAR MERCHANT APP · PROTOTYPE 1.0</p>`;

const SCREENS = { overview: overviewHTML, payments: paymentsHTML, statement: statementHTML, concierge: chatHTML, account: accountHTML };

/* ---------- calculations / data helpers ---------- */
const todayTotals = () => {
  const list = store.payments.filter((p) => isToday(p.created));
  const settled = list.filter((p) => p.status === 'settled');
  const pending = list.filter((p) => p.status === 'pending' || p.status === 'processing');
  const failed = list.filter((p) => p.status === 'failed');
  const sum = (arr) => arr.reduce((a, p) => a + (p.status === 'failed' ? 0 : Number(p.amount) || 0), 0);
  return {
    count: list.length,
    settledCount: settled.length,
    pendingCount: pending.length,
    failedCount: failed.length,
    settledVolume: sum(settled),
    pendingVolume: sum(pending),
    failedVolume: sum(failed),
    volume: sum(list)
  };
};

const paymentCounts = () => ({
  all: store.payments.length,
  settled: store.payments.filter((p) => p.status === 'settled').length,
  pending: store.payments.filter((p) => p.status === 'pending' || p.status === 'processing').length,
  failed: store.payments.filter((p) => p.status === 'failed').length
});

const filteredPayments = () => {
  const f = paymentFilter;
  return store.payments
    .filter((p) => f === 'all' ? true : f === 'pending' ? (p.status === 'pending' || p.status === 'processing') : p.status === f)
    .sort((a, b) => b.created - a.created);
};

const last7 = () => {
  const todayKey = new Date().setHours(0, 0, 0, 0);
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    days.push({
      key: d.getTime(),
      label: d.toLocaleDateString('en-US', { weekday: 'short' }),
      total: 0,
      today: d.getTime() === todayKey
    });
  }
  store.payments.forEach((p) => {
    if (p.status === 'failed') return;
    const d = new Date(p.created);
    d.setHours(0, 0, 0, 0);
    const day = days.find((x) => x.key === d.getTime());
    if (day) day.total += Number(p.amount) || 0;
  });
  const max = Math.max(1, ...days.map((d) => d.total));
  return days.map((d) => ({ ...d, h: Math.max(6, Math.round((d.total / max) * 100)) }));
};

const payRowHTML = (p) => `<button class="payrow" data-act="open-payment" data-arg="${esc(p.id)}">
    <span class="pay-dot ${statusDotClass(p.status)}"></span>
    <span class="pay-main">
      <span class="pay-title">${esc(p.customer)}</span>
      <span class="pay-sub">${esc(p.desc)} · ${timeAgo(p.created)}</span>
    </span>
    <span class="pay-right">
      <span class="pay-amount">${money(p.amount)}</span>
      <span class="pay-status"><span class="dot ${statusDotClass(p.status)}"></span>${statusLabel(p.status)}</span>
    </span>
  </button>`;

const paymentTimeline = (p) => {
  if (p.status === 'failed') {
    return `<div class="tl-step done"><b>Payment requested</b>${fullDate(p.created)}</div>
      <div class="tl-step done"><b>Declined by issuer</b>No funds moved.</div>`;
  }
  const steps = [`<div class="tl-step done"><b>Payment requested</b>${fullDate(p.created)}</div>`];
  if (p.status === 'settled' || p.status === 'processing') {
    steps.push(`<div class="tl-step done"><b>Processing</b>Finalizing with the network.</div>`);
  }
  if (p.status === 'settled') {
    steps.push(`<div class="tl-step done"><b>Settled</b>Funds are available to your merchant account.</div>`);
  } else if (p.status === 'pending') {
    steps.push(`<div class="tl-step act"><b>Pending settlement</b>Awaiting the network.</div>`);
  } else if (p.status === 'processing') {
    steps.push(`<div class="tl-step act"><b>Processing</b>Finalizing with the network.</div>`);
  }
  return steps.join('');
};

/* ---------- render ---------- */
const render = () => {
  const tabs = [
    { id: 'overview', label: 'Overview', icon: 'home' },
    { id: 'payments', label: 'Payments', icon: 'payments' },
    { id: 'statement', label: 'Statement', icon: 'doc' },
    { id: 'concierge', label: 'Concierge', icon: 'chat' },
    { id: 'account', label: 'Account', icon: 'person' }
  ];
  tabbar.innerHTML = tabs.map((t) =>
    `<button class="tab ${tab === t.id ? 'on' : ''}" data-act="tab" data-arg="${t.id}" aria-current="${tab === t.id ? 'page' : 'false'}"><span class="ti">${ICONS[t.icon]}</span>${t.label}</button>`
  ).join('');
  content.innerHTML = SCREENS[tab]();
  postRender();
  content.scrollTop = 0;
  if (tab === 'concierge') setTimeout(scrollChat, 30);
};

/* ---------- sheets ---------- */
const openReview = () => {
  const e = estimate;
  openSheet(`
    <div class="flow-head">
      <button class="iconbtn" data-act="close-sheet" aria-label="Close">${ICONS.x}</button>
      <h2>Statement review</h2>
      <span class="fh-spacer"></span>
    </div>
    <form class="review-form" data-form="statement-review">
      <p class="sh-sub left">Use your last statement. No account numbers needed.</p>
      <label class="field"><span>Monthly card volume ($)</span><input id="rv-volume" name="volume" type="number" min="0" step="100" value="${e.volume}" required inputmode="numeric"></label>
      <label class="field"><span>Average sale ($)</span><input id="rv-avg" name="avg" type="number" min="1" step="0.01" value="${e.avg}" required inputmode="decimal"></label>
      <label class="field"><span>Current effective rate (%)</span><input id="rv-rate" name="rate" type="number" min="0" step="0.01" value="${e.rate}" required inputmode="decimal"></label>
      <div class="live-summary" id="rv-summary"></div>
      <button class="btn btn-p btn-full" type="submit">Request statement review</button>
      <p class="fine">Prototype: no email is sent. You'll see a confirmation here.</p>
    </form>`);
  updateReviewSummary();
};

const openNewPayment = () => {
  newPayMethod = 'Card';
  openSheet(`
    <div class="flow-head">
      <button class="iconbtn" data-act="close-sheet" aria-label="Close">${ICONS.x}</button>
      <h2>New payment</h2>
      <span class="fh-spacer"></span>
    </div>
    <form class="newpay" data-form="new-payment">
      <p class="sh-sub left">Demo test payment. No card details are collected.</p>
      <label class="field"><span>Customer / label</span><input name="customer" id="np-customer" type="text" placeholder="e.g. Cafe counter" maxlength="80" required></label>
      <label class="field"><span>Amount (USD)</span><input name="amount" id="np-amount" type="number" min="0.01" step="0.01" placeholder="0.00" required inputmode="decimal"></label>
      <label class="field"><span>Description</span><input name="description" id="np-desc" type="text" placeholder="e.g. Lunch for two" maxlength="120"></label>
      <div class="field"><span>Method</span>
        <div class="method-grid">
          <button type="button" class="method on" data-act="np-method" data-arg="Card" aria-pressed="true">Card</button>
          <button type="button" class="method" data-act="np-method" data-arg="Tap" aria-pressed="false">Tap</button>
          <button type="button" class="method" data-act="np-method" data-arg="Invoice" aria-pressed="false">Invoice</button>
        </div>
      </div>
      <div class="live-summary" id="np-summary"></div>
      <button class="btn btn-p btn-full" type="submit">Create test payment</button>
      <p class="fine">This is a prototype. The payment settles in a few seconds; no money moves.</p>
    </form>`);
  updateNewPaySummary();
  setTimeout(() => { const el = document.getElementById('np-customer'); if (el) el.focus(); }, 90);
};

const openPayment = (id) => {
  const p = store.payments.find((x) => x.id === id);
  if (!p) return;
  const fee = p.status === 'failed' ? 0 : feeFor(p.amount);
  const net = p.status === 'failed' ? 0 : Math.round((p.amount - fee) * 100) / 100;
  openSheet(`
    <div class="flow-head">
      <button class="iconbtn" data-act="close-sheet" aria-label="Close">${ICONS.x}</button>
      <h2>Payment</h2>
      <span class="fh-spacer"></span>
    </div>
    <div class="card mt12">
      <div class="pd-status"><span class="dot ${statusDotClass(p.status)}"></span>${statusLabel(p.status)}<span class="pd-id">${esc(p.id)}</span></div>
      <p class="pd-note">${p.status === 'failed' ? 'This payment was declined. No funds moved.' : p.status === 'pending' ? 'This payment is awaiting settlement.' : p.status === 'processing' ? 'This payment is being finalized.' : 'Funds have been settled to your account.'}</p>
      <div class="rev-line"><span>Customer</span><b>${esc(p.customer)}</b></div>
      <div class="rev-line"><span>Description</span><b>${esc(p.desc)}</b></div>
      <div class="rev-line"><span>Method</span><b>${esc(p.method)}</b></div>
      <div class="rev-line"><span>Amount</span><b>${money2(p.amount)}</b></div>
      <div class="rev-line"><span>NorthStar fee</span><b>${money2(fee)}</b></div>
      <div class="rev-line total"><span>Net to merchant</span><b>${money2(net)}</b></div>
      <div class="rev-line"><span>Created</span><b>${fullDate(p.created)}</b></div>
    </div>
    <div class="timeline">${paymentTimeline(p)}</div>
    <button class="btn btn-g btn-full mt14" data-act="copy-id" data-arg="${esc(p.id)}">${ICONS.copy} Copy payment ID</button>
    <button class="btn btn-p btn-full mt12" data-act="close-sheet">Done</button>`);
};

const showReviewConfirmation = (c, code) => {
  openSheet(`
    <div class="flow-head">
      <button class="iconbtn" data-act="close-sheet" aria-label="Close">${ICONS.x}</button>
      <h2>Confirmation</h2>
      <span class="fh-spacer"></span>
    </div>
    <div class="done-wrap">
      <span class="done-ic">${ICONS.check}</span>
      <h3>Review requested</h3>
      <p>We'll compare your statement line by line and reply within one business day.</p>
      <div class="done-code">${esc(code)}</div>
      <div class="live-summary">
        <div class="live-row"><span>Monthly volume</span><b>${money0(c.volume)}</b></div>
        <div class="live-row"><span>Current monthly cost</span><b>${money2(c.current)}</b></div>
        <div class="live-row"><span>NorthStar monthly cost</span><b>${money2(c.ours)}</b></div>
        <div class="live-row total"><span>Estimated annual savings</span><b>${money0(c.annual)}</b></div>
      </div>
      <p class="fine">Prototype: no email was sent. In a live account, this would open a review task for a teammate.</p>
    </div>
    <button class="btn btn-p btn-full sheet-actions" data-act="done-review">Done</button>`);
};

/* ---------- forms ---------- */
const updateNewPaySummary = () => {
  const amount = Math.max(0, Number(document.getElementById('np-amount')?.value) || 0);
  const fee = amount > 0 ? feeFor(amount) : 0;
  const net = Math.round((amount - fee) * 100) / 100;
  const el = document.getElementById('np-summary');
  if (el) el.innerHTML = `<div class="live-row"><span>Amount</span><b>${money2(amount)}</b></div>
    <div class="live-row"><span>NorthStar fee 0.25% + $0.10</span><b>${money2(fee)}</b></div>
    <div class="live-row total"><span>Net to you</span><b>${money2(net)}</b></div>`;
};

const updateReviewSummary = () => {
  const volume = Number(document.getElementById('rv-volume')?.value) || 0;
  const avg = Number(document.getElementById('rv-avg')?.value) || 1;
  const rate = Number(document.getElementById('rv-rate')?.value) || 0;
  const c = calcEstimate(volume, avg, rate);
  const el = document.getElementById('rv-summary');
  if (el) el.innerHTML = `<div class="live-row"><span>Current monthly cost</span><b>${money2(c.current)}</b></div>
    <div class="live-row"><span>NorthStar monthly cost</span><b>${money2(c.ours)}</b></div>
    <div class="live-row"><span>Monthly savings</span><b>${money2(c.monthly)}</b></div>
    <div class="live-row total"><span>Estimated annual savings</span><b>${money0(c.annual)}</b></div>`;
};

const updateEstimateFromInputs = () => {
  const v = Number(document.getElementById('ov-vol')?.value);
  const a = Number(document.getElementById('ov-avg')?.value);
  const r = Number(document.getElementById('ov-rate')?.value);
  if (Number.isFinite(v) && v >= 0) estimate.volume = v;
  if (Number.isFinite(a) && a > 0) estimate.avg = a;
  if (Number.isFinite(r) && r >= 0) estimate.rate = r;
};

const updateOverviewOutputs = () => {
  const v = Number(document.getElementById('ov-vol')?.value);
  const a = Number(document.getElementById('ov-avg')?.value);
  const r = Number(document.getElementById('ov-rate')?.value);
  const c = calcEstimate(v, a, r);
  const saveEl = document.getElementById('ov-save');
  const oursEl = document.getElementById('ov-ours');
  const currentEl = document.getElementById('ov-current');
  if (saveEl) saveEl.textContent = Math.round(c.annual).toLocaleString('en-US');
  if (oursEl) oursEl.textContent = money0(c.ours);
  if (currentEl) currentEl.textContent = money0(c.current);
};

const setMethod = (m) => {
  newPayMethod = m;
  $$('.method').forEach((b) => {
    const on = b.dataset.arg === m;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
  });
};

const handleNewPayment = (form) => {
  const fd = new FormData(form);
  const customer = String(fd.get('customer') || '').trim();
  const description = String(fd.get('description') || '').trim();
  const amount = Math.round((Number(fd.get('amount') || 0)) * 100) / 100;
  if (!customer || !(amount > 0)) {
    toast('Add a customer and an amount.');
    return;
  }
  let id = 'PAY-' + (10483 + Math.floor(Math.random() * 900));
  while (store.payments.some((p) => p.id === id)) id = 'PAY-' + (10483 + Math.floor(Math.random() * 900));
  const p = {
    id, customer, desc: description || 'Test payment', amount,
    method: newPayMethod, status: 'processing', created: Date.now()
  };
  store.payments.unshift(p);
  save();
  closeSheet();
  go('payments');
  toast('Payment processing · ' + id);
  setTimeout(() => {
    p.status = 'settled';
    save();
    if (tab === 'payments') render();
    toast('Payment settled · ' + id);
  }, 2600);
};

const handleReview = (form) => {
  const fd = new FormData(form);
  const volume = Math.max(0, Number(fd.get('volume') || 0));
  const avg = Math.max(1, Number(fd.get('avg') || 1));
  const rate = Math.max(0, Number(fd.get('rate') || 0));
  const c = calcEstimate(volume, avg, rate);
  Object.assign(estimate, { volume, avg, rate });
  render();
  const code = 'NS-' + String(Date.now()).slice(-6) + '-' + String(Math.floor(Math.random() * 90) + 10);
  showReviewConfirmation(c, code);
};

/* ---------- chat ---------- */
const assistantReply = (raw) => {
  const t = raw.toLowerCase();
  if (/^(hi|hello|hey|yo|good (morning|afternoon|evening))\b/.test(t)) {
    return { text: 'Good to see you. I can explain pricing, review a statement, create a test payment, or walk you through funding. Where would you like to start?', qr: ['Pricing', 'Statement review', 'New payment', 'Funding'] };
  }
  if (/(price|cost|pricing|how much|rate|fee|fees|interchange|markup)/.test(t)) {
    return { text: 'NorthStar is 0.25% plus $0.10 per transaction, on top of interchange. Standard accounts include no statement fee, no PCI penalty, and no early termination. There is no lock-in.', qr: ['What is included?', 'Statement review'] };
  }
  if (/(statement|review|savings?)/.test(t)) {
    return { text: 'I can start a statement review. Send your monthly card volume, average sale, and current effective rate — no account numbers needed. I will compare what NorthStar would cost.', qr: ['Pricing', 'Funding'], action: 'statement' };
  }
  if (/(payment|charge|new payment|test payment)/.test(t)) {
    return { text: 'I can create a test payment. It is demo-only — no card details are collected — and it settles in a few seconds so you can see the status and fee breakdown.', qr: ['Funding', 'Statement review'], action: 'new-payment' };
  }
  if (/(fund|settle|settlement|deposit|payout)/.test(t)) {
    return { text: 'Standard accounts are funded in 1–2 business days on most deposits. You will see the exact timing on your statement and in the payment ledger.', qr: ['Pricing', 'New payment'] };
  }
  if (/(human|support|person|call|front desk|someone)/.test(t)) {
    return { text: 'This prototype does not connect to a live agent. For a live account, our concierge follows up within one business day; I can help with the most common questions in the meantime.', qr: ['Statement review', 'New payment'] };
  }
  if (/(refund|dispute|chargeback)/.test(t)) {
    return { text: 'Refunds and disputes are handled through your account team. I can help you locate the payment and the next step; this prototype does not file a dispute.', qr: ['Statement review', 'Funding'] };
  }
  if (/(thank|thanks|cheers)/.test(t)) {
    return { text: 'Anytime. Want to look at pricing, a statement review, or a test payment?', qr: ['Pricing', 'New payment'] };
  }
  if (/(help|what can|what do|options)/.test(t)) {
    return { text: 'I can help with pricing, statement reviews, test payments, funding timing, and refund/dispute steps. Try one of those, or ask me something specific.', qr: ['Pricing', 'Statement review', 'New payment', 'Funding'] };
  }
  return { text: 'I can help with pricing, statement reviews, test payments, funding timing, and refund/dispute steps. Try one of those, or ask me something specific.', qr: ['Pricing', 'Statement review', 'New payment', 'Funding'] };
};

const chatSend = (text) => {
  if (chatTyping) return;
  const input = document.getElementById('chat-in');
  const msg = (text ?? (input ? input.value : '')).trim();
  if (!msg) return;
  if (input) input.value = '';
  store.chat.push({ w: 'me', t: msg });
  chatTyping = true;
  render();
  setTimeout(() => {
    const reply = assistantReply(msg);
    const m = { w: 'cc', t: reply.text };
    if (reply.qr) m.qr = reply.qr;
    store.chat.push(m);
    chatTyping = false;
    save();
    render();
    scrollChat();
    if (reply.action === 'statement') setTimeout(() => go('statement'), 1100);
    else if (reply.action === 'new-payment') setTimeout(() => { go('payments'); setTimeout(openNewPayment, 350); }, 1100);
  }, 900);
};

/* ---------- actions ---------- */
const copyId = async (id) => {
  try {
    await navigator.clipboard.writeText(id);
    toast('Copied ' + id);
  } catch (e) {
    toast('Copy unavailable in this browser');
  }
};

const resetPrototype = () => {
  const btn = document.getElementById('resetbtn');
  if (!resetArmed) {
    resetArmed = true;
    if (btn) btn.textContent = 'Click again to reset';
    setTimeout(() => {
      resetArmed = false;
      const b = document.getElementById('resetbtn');
      if (b) b.textContent = 'Reset prototype';
    }, 4000);
    return;
  }
  try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
  store = defaultState();
  paymentFilter = 'all';
  estimate.volume = 40000;
  estimate.avg = 45;
  estimate.rate = 3.10;
  newPayMethod = 'Card';
  chatTyping = false;
  resetArmed = false;
  save();
  go('overview');
  toast('Prototype reset to demo data.');
};

/* ---------- events ---------- */
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const act = t.dataset.act;
  const arg = t.dataset.arg;
  if (act === 'tab') { go(arg); return; }
  if (act === 'close-sheet') { closeSheet(); return; }
  if (act === 'new-payment') { openNewPayment(); return; }
  if (act === 'open-review') { openReview(); return; }
  if (act === 'open-payment') { openPayment(arg); return; }
  if (act === 'filter') { paymentFilter = arg; render(); return; }
  if (act === 'chat-send') { chatSend(); return; }
  if (act === 'chat-quick') { chatSend(arg); return; }
  if (act === 'np-method') { setMethod(arg); return; }
  if (act === 'copy-id') { copyId(arg); return; }
  if (act === 'done-review') {
    closeSheet();
    if (tab === 'overview' || tab === 'statement') render();
    toast('Statement review requested.');
    return;
  }
  if (act === 'reset') { resetPrototype(); return; }
  if (act === 'open-inbox') { toast('Demo inbox — no messages yet.'); return; }
});

document.addEventListener('submit', (e) => {
  const form = e.target.closest('form[data-form]');
  if (!form) return;
  e.preventDefault();
  if (form.dataset.form === 'new-payment') handleNewPayment(form);
  else if (form.dataset.form === 'statement-review') handleReview(form);
});

document.addEventListener('input', (e) => {
  const id = e.target.id;
  if (id === 'ov-vol' || id === 'ov-avg' || id === 'ov-rate') {
    updateEstimateFromInputs();
    updateOverviewOutputs();
  }
  if (id === 'rv-volume' || id === 'rv-avg' || id === 'rv-rate') updateReviewSummary();
  if (id === 'np-amount') updateNewPaySummary();
});

document.addEventListener('change', (e) => {
  const input = e.target.closest('input[data-pref]');
  if (!input) return;
  const key = input.dataset.pref;
  store.prefs[key] = input.checked;
  save();
  toast(`${key === 'twoFA' ? 'Two-factor authentication' : 'Preference'} ${input.checked ? 'on' : 'off'}.`);
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && phone.querySelector('.backdrop')) {
    closeSheet();
    return;
  }
  if (e.key === 'Enter') {
    const input = document.getElementById('chat-in');
    if (input && document.activeElement === input) {
      e.preventDefault();
      chatSend();
    }
  }
});

/* ---------- boot ---------- */
const tickClock = () => {
  const el = document.getElementById('clock');
  if (el) el.textContent = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
};
tickClock();
setInterval(tickClock, 30000);
render();
