{
/* swipe courier panel: shared delivery order pool, claim/release, strict forward one-step phase updates.
 * Server enforces COURIER role on every /api/courier/** endpoint; the UI also hides controls for non-couriers. */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tl = v => '₺' + Number(v || 0).toLocaleString('en-US', {minimumFractionDigits: Number(v || 0) % 1 ? 2 : 0, maximumFractionDigits: 2});
const fmtTime = ts => { try { return new Date(ts).toLocaleString('en-GB', {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'}); } catch (e) { return ''; } };
const backSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
const refreshSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>';
const SVC_LABEL = {food:'Food', express:'Express', market:'Market', water:'Water', flowers:'Flowers'};
const PAY_LABEL = {balance:'SwipeFinance balance', card:'Card', door:'Pay at door', cash:'Cash'};

let TAB = 'pool';
let DATA = {orders: [], counts: {pool: 0, mine: 0, history: 0}};
let LOADING = false;
let ERROR = '';
let FORBIDDEN = false;
const DRAFTS = {};
const BUSY = new Set();
let POLL = null;

const keyOf = o => o.userId + ':' + o.id;
const bar = (title, right='') => `<div class="bar"><a class="ic" href="/" aria-label="Back to swipe home">${backSvg}</a><h1 id="h1" tabindex="-1">${title}</h1>${right}</div>`;
const toast = m => API.toast(m);

const renderDenied = (signedOut) => {
  $('view').innerHTML = bar('Courier panel') + `<div class="pad" style="padding-top:24px">
    <div class="card">
      <small>Restricted</small>
      <b>${signedOut ? 'Courier sign-in required' : 'Courier access only'}</b>
      <p class="body" style="margin-top:6px">${signedOut
        ? 'Sign in with a courier account to view and update delivery orders.'
        : 'Only courier accounts can view or modify order phases in this panel.'}</p>
      <div style="display:grid;gap:8px;margin-top:12px">
        ${signedOut ? '<a class="btn primary" href="/account/?mode=signin&amp;next=%2Fcourier%2F">Sign in as courier</a>' : ''}
        <a class="btn ${signedOut ? 'secondary' : 'primary'}" href="/">Back to swipe home</a>
      </div>
    </div>
  </div>`;
};

const phaseBar = o => {
  const stages = o.stages || [];
  if (o.status === 'cancelled') return `<p class="body" style="color:var(--alert);margin:8px 0 0;font-weight:500">Order cancelled</p>`;
  return `<div style="display:grid;grid-template-columns:repeat(${Math.max(1, stages.length)},1fr);gap:4px;margin:10px 0 4px" aria-hidden="true">
    ${stages.map((_, i) => `<i style="display:block;height:4px;border-radius:2px;background:${i <= o.stageIndex ? 'var(--ink)' : 'var(--tile2)'}"></i>`).join('')}
  </div>
  <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;color:var(--mute)">
    <span>Phase ${o.stageIndex + 1} of ${stages.length} · <strong style="color:var(--ink)">${esc(o.stageLabel)}</strong></span>
    ${o.nextStageLabel ? `<span>Next: ${esc(o.nextStageLabel)}</span>` : '<span>Complete</span>'}
  </div>`;
};

const historyList = o => {
  const h = o.history || [];
  if (!h.length) return '';
  return `<details style="margin-top:10px;border-top:1px solid var(--line);padding-top:8px">
    <summary style="cursor:pointer;font-size:13px;font-weight:500;color:var(--mute)">Phase log (${h.length})</summary>
    <ul style="list-style:none;padding:8px 0 0;margin:0;display:grid;gap:6px;font-size:13px">
      ${h.map(p => `<li><b>${esc(p.stageLabel)}</b> <span class="mute">· ${esc(fmtTime(p.createdAt))}${p.courierName ? ' · ' + esc(p.courierName) : ''}</span>${p.note ? `<div style="color:var(--ink)">${esc(p.note)}</div>` : ''}</li>`).join('')}
    </ul>
  </details>`;
};

const orderCard = o => {
  const k = keyOf(o);
  const busy = BUSY.has(k);
  const items = (o.items || []).map(i => `${i.qty} × ${i.name}`).join(', ');
  const draft = DRAFTS[k] || '';
  const isMine = TAB === 'mine';
  const isPool = TAB === 'pool';
  const badgeColor = o.status === 'cancelled' ? 'var(--alert)' : o.deliveredAt ? 'var(--positive)' : 'var(--ink)';
  return `<article class="card" style="margin-top:12px" data-ok="${esc(k)}">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
      <div style="min-width:0">
        <small>${esc(SVC_LABEL[o.svc] || o.svc)} · ${esc(o.id)} · ${esc(fmtTime(o.placedAt))}</small>
        <b style="margin-top:2px">${esc(o.title)}</b>
      </div>
      <span style="flex:none;font:600 12px var(--font-body);color:${badgeColor};background:var(--tile);border-radius:8px;padding:4px 8px">${esc(o.status === 'cancelled' ? 'Cancelled' : o.stageLabel)}</span>
    </div>
    <div style="font-size:13px;color:var(--mute);margin-top:4px;display:grid;gap:2px">
      <div><strong style="color:var(--ink)">Customer:</strong> ${esc(o.customerName || 'Customer')}${o.mode === 'pickup' ? ' · Pickup' : ''}</div>
      ${o.address ? `<div><strong style="color:var(--ink)">Address:</strong> ${esc(o.address)}</div>` : ''}
      ${items ? `<div><strong style="color:var(--ink)">Items:</strong> ${esc(items)}</div>` : ''}
      <div><strong style="color:var(--ink)">Payment:</strong> ${tl(o.total)} · ${esc(PAY_LABEL[o.pay] || o.pay)}${o.pay === 'door' ? ' (collect at door)' : ''}</div>
      ${o.scheduled ? `<div><strong style="color:var(--ink)">Scheduled:</strong> ${esc(o.scheduled)}</div>` : ''}
      ${o.courierName && !isMine ? `<div><strong style="color:var(--ink)">Courier:</strong> ${esc(o.courierName)}</div>` : ''}
      ${o.deliveredAt ? `<div><strong style="color:var(--ink)">Delivered:</strong> ${esc(fmtTime(o.deliveredAt))}</div>` : ''}
    </div>
    ${phaseBar(o)}
    ${o.note ? `<p style="font-size:13px;background:var(--tile);border-radius:8px;padding:8px 10px;margin:8px 0 0"><strong style="font-weight:600">Last note:</strong> ${esc(o.note)}</p>` : ''}
    ${isPool ? `<button type="button" class="btn primary full" data-claim="${esc(k)}" style="margin-top:12px"${busy ? ' disabled' : ''}>${busy ? 'Claiming…' : 'Claim order'}</button>` : ''}
    ${isMine && o.nextStageIndex != null ? `
      <div class="field" style="margin-top:12px">
        <label for="note-${esc(o.id)}" style="font-size:13px">Phase note (optional)</label>
        <input id="note-${esc(o.id)}" class="inp" type="text" maxlength="400" data-note="${esc(k)}" value="${esc(draft)}" placeholder="e.g. Picked up, arriving in 10 min" autocomplete="off">
      </div>
      <div style="display:grid;gap:8px;margin-top:10px">
        <button type="button" class="btn primary full" data-advance="${esc(k)}" data-next="${o.nextStageIndex}"${busy ? ' disabled' : ''}>${busy ? 'Saving…' : 'Mark as ' + esc(o.nextStageLabel)}</button>
        <button type="button" class="btn secondary full" data-release="${esc(k)}"${busy ? ' disabled' : ''}>Release back to pool</button>
      </div>` : ''}
    ${historyList(o)}
  </article>`;
};

const render = () => {
  if (!API.signedIn()) return renderDenied(true);
  if (!API.isCourier() || FORBIDDEN) return renderDenied(false);
  const c = DATA.counts || {pool: 0, mine: 0, history: 0};
  const me = API.me();
  const list = DATA.orders || [];
  const emptyMsg = TAB === 'pool'
    ? 'No unassigned delivery orders right now.'
    : TAB === 'mine'
      ? 'You have not claimed any active orders yet.'
      : 'No delivered or cancelled orders yet.';
  $('view').innerHTML = bar('Courier panel', `<button type="button" class="ic" id="refreshBtn" aria-label="Refresh orders">${refreshSvg}</button>`) +
    `<div class="pad" style="padding-top:12px;padding-bottom:32px">
      <p class="body" style="margin-bottom:12px">Signed in as <strong>${esc(me.name)}</strong> · Phases move strictly forward one step at a time.</p>
      <div class="seg" role="tablist" aria-label="Order queues">
        <button type="button" role="tab" data-tab="pool" aria-pressed="${TAB === 'pool'}" aria-selected="${TAB === 'pool'}">Available (${c.pool})</button>
        <button type="button" role="tab" data-tab="mine" aria-pressed="${TAB === 'mine'}" aria-selected="${TAB === 'mine'}">Mine (${c.mine})</button>
        <button type="button" role="tab" data-tab="history" aria-pressed="${TAB === 'history'}" aria-selected="${TAB === 'history'}">History (${c.history})</button>
      </div>
      ${ERROR ? `<div class="card" style="margin-top:12px;border-color:var(--alert)"><p style="margin:0;color:var(--alert);font-size:14px">${esc(ERROR)}</p></div>` : ''}
      ${LOADING && !list.length ? '<p class="empty" style="margin-top:24px">Loading orders…</p>' : list.length ? list.map(orderCard).join('') : `<p class="empty" style="margin-top:24px">${emptyMsg}</p>`}
    </div>`;

  $('refreshBtn')?.addEventListener('click', () => load(true));
  document.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => {
    if (TAB === b.dataset.tab) return;
    TAB = b.dataset.tab;
    ERROR = '';
    render();
    load(true);
  }));
  document.querySelectorAll('[data-note]').forEach(inp => inp.addEventListener('input', () => {
    DRAFTS[inp.dataset.note] = inp.value;
  }));
  document.querySelectorAll('[data-claim]').forEach(b => b.addEventListener('click', () => act(b.dataset.claim, 'claim')));
  document.querySelectorAll('[data-release]').forEach(b => b.addEventListener('click', () => act(b.dataset.release, 'release')));
  document.querySelectorAll('[data-advance]').forEach(b => b.addEventListener('click', () => act(b.dataset.advance, 'phase', Number(b.dataset.next))));
};

const findOrder = k => (DATA.orders || []).find(o => keyOf(o) === k);

const act = async (k, action, nextStageIndex) => {
  const o = findOrder(k);
  if (!o || BUSY.has(k)) return;
  BUSY.add(k);
  ERROR = '';
  render();
  const base = `/api/courier/orders/${encodeURIComponent(o.userId)}/${encodeURIComponent(o.id)}`;
  try {
    if (action === 'claim') {
      await API.req('POST', base + '/claim', {});
      toast(`Claimed ${o.id}`);
      TAB = 'mine';
    } else if (action === 'release') {
      await API.req('POST', base + '/release', {});
      toast(`Released ${o.id} back to pool`);
    } else if (action === 'phase') {
      const note = (DRAFTS[k] || '').trim();
      const res = await API.req('POST', base + '/phase', {stageIndex: nextStageIndex, note});
      delete DRAFTS[k];
      toast(`${o.id}: ${res.stageLabel}`);
    }
  } catch (e) {
    if (e.status === 403) FORBIDDEN = true;
    ERROR = e.message || 'Could not update order.';
    toast(ERROR);
  } finally {
    BUSY.delete(k);
    await load(false);
  }
};

const load = async (showSpinner = false) => {
  if (!API.signedIn() || !API.isCourier() || FORBIDDEN) return render();
  if (LOADING) return;
  LOADING = showSpinner;
  if (showSpinner) render();
  try {
    const res = await API.req('GET', '/api/courier/orders?tab=' + encodeURIComponent(TAB), undefined, false);
    DATA = res;
    ERROR = '';
  } catch (e) {
    if (e.status === 403) FORBIDDEN = true;
    else ERROR = e.message || 'Could not load orders.';
  } finally {
    LOADING = false;
    render();
  }
};

const start = async () => {
  $('view').innerHTML = bar('Courier panel') + '<div class="pad"><p class="empty" style="margin-top:24px">Checking access…</p></div>';
  await API.whenReady();
  if (!API.signedIn() || !API.isCourier()) return render();
  await load(true);
  POLL = setInterval(() => {
    const active = document.activeElement;
    if (!document.hidden && !BUSY.size && !(active && active.matches('input[data-note]'))) load(false);
  }, 8000);
};

addEventListener('pagehide', () => clearInterval(POLL));
API.attach(() => ({}), () => {});
start();
}
