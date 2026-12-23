{
/* swipe panels: what the seller's, the courier's and the admin's page share. Sign in, asking the server, buttons, sheets, drawing.
 * Not on api.js: that one uses the customer's session and may open a guest account. Each panel has a session key of its own,
 * so a customer, a seller, a courier and an admin can be open in one browser.
 * Names, notes, addresses and options are typed by other people: everything goes through esc(). */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ico = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const I = {
  bell:'<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>', food:'<path d="M5 11a7 7 0 0 1 14 0zM4 13h16M5 16h14a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z"/>',
  box:'<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/>', truck:'<path d="M3 6h11v10H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/>',
  list:'<path d="M6 4h12v16l-3-2-3 2-3-2-3 2z"/><path d="M9 9h6M9 13h6"/>', x:'<path d="M6 6l12 12M18 6L6 18"/>'};
const tl = v => '₺' + (+v || 0).toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2});
const pl = (n, one) => n + ' ' + one + (n === 1 ? '' : 's');

/* ── time: the server's clock, shown in Istanbul ── */
let SKEW = 0;
const now = () => Date.now() + SKEW, DAY = 864e5, ist = t => new Date(t + 3 * 3600e3), dayNo = ORDERS.day;
const MON = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const dayText = n => { const off = n - dayNo(now()), d = new Date(n * DAY); return off === 0 ? 'Today' : off === 1 ? 'Tomorrow' : off === -1 ? 'Yesterday' : d.getUTCDate() + ' ' + MON[d.getUTCMonth()]; };
const at = iso => { const t = Date.parse(iso); return isNaN(t) ? '' : dayText(dayNo(t)) + ' ' + ist(t).toISOString().slice(11, 16); };
/** "tomorrow 10:00–12:00": how long a delivery time lasts depends on the service. */
const slot = o => ORDERS.when(o.svc, Date.parse(o.placedAt), o.scheduled, now()) ?? esc(o.scheduled);
const ago = iso => { const m = Math.max(0, Math.floor((now() - Date.parse(iso)) / 60000)), h = Math.floor(m / 60); return m < 1 ? 'Just now' : m < 60 ? m + ' min ago' : h < 48 ? `${h} h ${m % 60} min ago` : Math.floor(h / 24) + ' days ago'; };
const since = o => `<span class="ago" data-since="${esc(o.placedAt)}"></span>`; // filled by clock(), so time passing draws nothing again
const clock = () => document.querySelectorAll('[data-since]').forEach(e => { const t = ago(e.dataset.since); if (e.textContent !== t) e.textContent = t; });

/* ── session ── */
let C, AUTH = null, DATA = null, OFF = '', NOTICE = '', EMAIL = '';
const readAuth = () => { try { const a = JSON.parse(localStorage.getItem(C.key) || 'null'); return a && a.token ? a : null; } catch (e) { return null; } };
const forget = notice => { stop(); const mine = readAuth(); if (AUTH && mine && mine.token === AUTH.token) localStorage.removeItem(C.key);
  AUTH = null; DATA = null; OFF = ''; NOTICE = notice || ''; Object.keys(DRAFT).forEach(k => delete DRAFT[k]); OLDER.list = []; OLDER.end = false; C.reset && C.reset(); closeSheet(); paint(true); };
const wrongRole = () => `This account is not ${C.a || 'a'} ${C.role} account. Sign in with the email that has ${C.role} access.`;
/** The role was there when this person signed in and is gone now. */
const roleGone = () => `This account is not ${C.a || 'a'} ${C.role} account any more, so this panel was closed.${C.gone ?? ' You can apply again in your swipe account.'}`;

/* ── HTTP ── */
async function req(method, path, {body, key, token, ctrl = new AbortController()} = {}) {
  const h = {Accept:'application/json'}; if (token) h.Authorization = 'Bearer ' + token; if (key) h['Idempotency-Key'] = key; if (body) h['Content-Type'] = 'application/json';
  const late = setTimeout(() => ctrl.abort(), 15000); let r, j;
  try { r = await fetch(path, {method, headers:h, body:body && JSON.stringify(body), signal:ctrl.signal, cache:'no-store'}); j = await r.text(); }
  catch (e) { throw {status:0, message:'No connection. Check your internet and try again.'}; }
  finally { clearTimeout(late); }
  const d = Date.parse(r.headers.get('date')); if (d && Math.abs(d - now()) > 5000) SKEW = d - Date.now();
  try { j = j ? JSON.parse(j) : {}; } catch (e) { if (r.ok) throw {status:0, message:'Something went wrong. Try again.'}; j = {}; }
  if (!r.ok) throw {status:r.status, code:j.code, field:j.field, message:j.detail || 'Something went wrong. Try again.'};
  return j;
}
const load = async (token, ctrl) => { const out = []; for (const p of C.paths) out.push(await req('GET', p, {token, ctrl})); if (C.more) out.push(await C.more(token, ctrl)); return out; }; // one after the other
/** True when the error ended the session here. */
const ended = e => { if (e.status === 401) forget('Your session has ended. Sign in again.'); else if (e.code === 'wrong_role') forget(roleGone()); else return false; return true; };

/* ── asking: 5 s after the last answer; hidden pages ask every C.hidden ms, or not at all when that is 0 ── */
const EVERY = 5000;
let timer = 0, asking = null, acting = 0;
const stop = () => { clearTimeout(timer); const c = asking; asking = null; c && c.abort(); };
const plan = () => { clearTimeout(timer); const ms = document.hidden ? C.hidden : EVERY; if (AUTH && ms && !acting) timer = setTimeout(ask, ms); };
async function ask() {
  clearTimeout(timer);
  if (!AUTH || asking || acting || (document.hidden && !C.hidden)) return;
  const ctrl = asking = new AbortController();
  try { const d = await load(AUTH.token, ctrl); if (asking !== ctrl) return; DATA = d; OFF = ''; paint(); }
  catch (e) { if (asking !== ctrl || ended(e)) return; OFF = e.status ? e.message : 'No connection. Trying again.'; paint(); }
  finally { if (asking === ctrl) { asking = null; plan(); } }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { stop(); clock(); ask(); } else if (!C.hidden) stop(); else if (!asking) plan(); });
addEventListener('pageshow', e => { if (e.persisted) { stop(); ask(); } });
addEventListener('storage', e => { if (e.key !== C.key && e.key !== null) return; const a = readAuth(); // signed in or out in another tab of this panel
  if ((a && a.token) === (AUTH && AUTH.token)) return; stop(); closeSheet(); AUTH = a; DATA = null; NOTICE = ''; paint(true); ask(); });

/* ── buttons: one action per order at a time, actions one after the other ── */
const BUSY = new Set(), DRAFT = {}; let queue = Promise.resolve();
const newKey = () => crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2); // no randomUUID over plain http
/** Resolves to null when it worked, else to the error. The answer that was on its way is dropped: it may be older than this step. */
function act(ref, step, body) {
  if (BUSY.has(ref) || !AUTH) return Promise.resolve({busy:true});
  const token = AUTH.token, key = newKey(), path = `${C.path ? C.path(step) : C.api}/${encodeURIComponent(ref)}/${step}`;
  BUSY.add(ref); acting++; stop(); paint(true);
  const send = () => req('POST', path, {body, key, token});
  const run = async () => { let err = null;
    try { let o; try { o = await send(); } catch (e) { if (e.status !== 0) throw e; o = await send(); } // lost answer: same key, so it counts once
      if (AUTH && AUTH.token === token && DATA) DATA = C.apply(DATA, o, step); say(C.done[step]); }
    catch (e) { err = e; if (!(AUTH && AUTH.token === token) || !ended(e) && !(C.quiet && C.quiet(e))) say(e.message); }
    BUSY.delete(ref); acting--; paint(true); if (!acting) ask();
    return err; };
  return queue = queue.then(run);
}
const replace = (list, o) => list.map(x => x.ref === o.ref ? o : x);

/* ── toast and sheet ── */
const toast = $('toast'); let tt;
const say = m => { toast.textContent = m; toast.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('on'), 4500); };
const sheet = $('sheet'), scrim = $('scrim'), tabbar = $('tabbar'); let opener = null; sheet.inert = true;
const openSheet = (html, sel) => { opener = sel; sheet.innerHTML = `<div class="grab"></div>${html}<button type="button" class="ic sheetx" data-close aria-label="Close">${ico(I.x)}</button>`;
  $('view').inert = tabbar.inert = true; sheet.inert = false; sheet.classList.add('on'); scrim.classList.add('on'); sheet.setAttribute('aria-hidden', 'false'); sheet.querySelector('textarea,input,select,button').focus(); };
const closeSheet = () => { if (sheet.inert) return; $('view').inert = tabbar.inert = false; sheet.inert = true; sheet.classList.remove('on'); scrim.classList.remove('on'); sheet.setAttribute('aria-hidden', 'true');
  (opener && document.querySelector(opener) || $('h1'))?.focus({preventScroll:true}); };
scrim.addEventListener('click', closeSheet);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
sheet.addEventListener('keydown', e => { if (e.key !== 'Tab') return; const f = [...sheet.querySelectorAll('button,textarea,input,select')], i = f.indexOf(document.activeElement);
  if (e.shiftKey && i <= 0) { f[f.length - 1].focus(); e.preventDefault(); } else if (!e.shiftKey && i === f.length - 1) { f[0].focus(); e.preventDefault(); } });
/** A step that can not be undone asks once more. The sheet stays until the server has answered. */
const confirmStep = (o, step, title, text, yes, body, line) => { openSheet(`<h2 id="sheetT">${title}</h2><p class="body">${text}</p><div class="stack"><button type="button" class="btn primary" id="yes">${yes}</button><button type="button" class="btn secondary" data-close>Not yet</button></div>`, btnSel(o.ref, step, line));
  const b = $('yes'); b.addEventListener('click', async () => { if (b.getAttribute('aria-disabled')) return; b.setAttribute('aria-disabled', 'true'); const e = await act(o.ref, step, body); if (!b.isConnected) return; if (e && e.status === 0) b.removeAttribute('aria-disabled'); else closeSheet(); }); };

/* ── drawing ── */
const btnSel = (ref, step, line) => `[data-ref="${CSS.escape(ref)}"][data-step="${step}"]${line == null ? '' : `[data-line="${CSS.escape(line)}"]`}`;
const svcBadge = o => ORDERS.name(o.svc) ? `<span class="badge q" data-svc>${ORDERS.name(o.svc)}</span>` : '';
const due = o => (+o.total || 0) - (+o.refunded || 0); // what is left of the total after items that were out of stock
const WHY = Object.entries(ORDERS.WHY);
const btn = (o, step, label, cls, dialog, line) => `<button type="button" class="btn ${cls}" data-ref="${esc(o.ref)}" data-step="${step}"${line == null ? '' : ` data-line="${esc(line)}"`}${dialog ? ' aria-haspopup="dialog"' : ''}${BUSY.has(o.ref) ? ' aria-disabled="true"' : ''}>${label}</button>`;
const kv = rows => `<dl class="kv">${rows.filter(Boolean).map(r => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join('')}</dl>`;
const tabNow = () => { const h = location.hash.slice(1); return C.tabs.some(t => t[0] === h) ? h : C.tabs[0][0]; };
const section = (k, list) => { const t = C.tabs.find(x => x[0] === k); return `<section class="col" data-col="${k}" aria-label="${t[1]}">${C.head ? C.head(k) : ''}${list.length ? list.map(o => C.card(o, k)).join('') : `<p class="empty">${t[3]}</p>`}${k === 'history' && OLDER.path ? olderBtn(list) : ''}</section>`; };

/* ── [E2] past orders: the first page comes with every answer, older pages when asked ── */
const OLDER = {path:'', list:[], end:false, busy:false};
const pastPage = path => { OLDER.path = path; return (token, ctrl) => req('GET', path + '?limit=50', {token, ctrl}); };
/** The first page and the older ones, each order once. */
const past = (first, ended) => { const seen = new Set(), out = []; for (const o of [...ended, ...first, ...OLDER.list]) if (!seen.has(o.ref)) { seen.add(o.ref); out.push(o); } return out.sort((a, b) => Date.parse(b.placedAt) - Date.parse(a.placedAt)); };
const olderBtn = list => OLDER.end || list.length < 50 ? '' : `<button type="button" class="btn secondary full" id="older"${OLDER.busy ? ' aria-disabled="true"' : ''}>${OLDER.busy ? 'Loading' : 'Show older'}</button>`;
document.addEventListener('click', async e => { if (e.target.id !== 'older' || OLDER.busy || !AUTH) return; const all = C.sort(DATA).history, last = all[all.length - 1];
  OLDER.busy = true; paint(true);
  try { const r = await req('GET', `${OLDER.path}?limit=50&before=${encodeURIComponent(last.placedAt)}`, {token:AUTH.token}); OLDER.list.push(...r); OLDER.end = r.length < 50; }
  catch (er) { if (!ended(er)) say(er.message); }
  OLDER.busy = false; paint(true); });
const SAMPLE = '<p class="note">Design sample: stores, prices and people are example values.</p>';
const signInPage = () => `<div class="login"><span class="logo">swipe<i aria-hidden="true"></i></span><h1 id="h1" class="big" tabindex="-1">${C.name}</h1><p class="body">${C.intro}</p>
  ${NOTICE ? `<p class="risk strong" role="alert" id="notice">${esc(NOTICE)}</p>` : ''}
  <form id="f" novalidate><div class="field"><label for="email">Email</label><input id="email" class="inp" type="email" autocomplete="username" inputmode="email" autocapitalize="off" aria-describedby="emailErr" value="${esc(EMAIL)}"><p class="err" id="emailErr" hidden></p></div>
  <div class="field"><label for="password">Password</label><input id="password" class="inp" type="password" autocomplete="current-password" aria-describedby="passwordErr"><p class="err" id="passwordErr" hidden></p></div>
  <button type="submit" class="btn primary full" id="go">Sign in</button></form></div>${SAMPLE}`;
const page = () => { const tab = tabNow(), cols = DATA && C.sort(DATA), t = C.tabs.find(x => x[0] === tab);
  return `<div class="top"><div><span class="logo">swipe<i aria-hidden="true"></i> ${C.role}</span><h1 id="h1" tabindex="-1">${t[1]}</h1></div><button type="button" class="btn quiet" id="out">Sign out</button></div>
  <p class="who">${esc(AUTH.name)} · ${esc(AUTH.email)}</p>${OFF ? `<p class="offline" role="status">${esc(OFF)}</p>` : ''}
  ${cols ? `<div class="cols">${section(tab, cols[tab])}</div>` : `<p class="empty">${C.loading || 'Loading orders'}</p>`}
  ${SAMPLE}`; };
const nav = () => { const tab = tabNow(), cols = DATA && C.sort(DATA);
  return C.tabs.map(([k, l, i]) => { const n = !cols ? 0 : C.count ? C.count(k, cols) : k !== 'history' ? cols[k].length : 0; return `<button type="button" data-tab="${k}"${k === tab ? ' aria-current="page"' : ''}>${ico(i)}<span>${l}${n ? `<span class="cnt">${n}</span>` : ''}</span></button>`; }).join(''); };
let drawn = null, drawnNav = null, press = false, missed = false;
/** Draws only when the page would look different. An answer that lands while a finger is down waits, so the tap is not lost. */
function paint(force) {
  if (press && !force) { missed = true; return; }
  document.title = (AUTH && DATA && C.waiting && C.waiting(DATA) ? `(${C.waiting(DATA)}) ` : '') + C.title;
  const html = AUTH ? page() : signInPage(), bar = AUTH ? nav() : '', v = $('view');
  if (bar !== drawnNav) { const f = tabbar.contains(document.activeElement) && document.activeElement.dataset.tab; tabbar.innerHTML = drawnNav = bar; tabbar.hidden = !bar; tabbar.style.gridTemplateColumns = `repeat(${tabbar.children.length || 1},1fr)`; if (f) tabbar.querySelector(`[data-tab="${f}"]`)?.focus(); }
  if (html === drawn) return clock();
  const f = document.activeElement, inside = v.contains(f), sel = inside && (f.id ? '#' + f.id : f.dataset.step ? btnSel(f.dataset.ref, f.dataset.step, f.dataset.line) : null);
  const typed = [...v.querySelectorAll('[data-keep]')].map(x => [x.id, x.value, x.selectionStart, x.selectionEnd]); // a new list must not empty a field
  drawn = html; v.className = AUTH ? 'tabs' : ''; v.innerHTML = html; clock();
  typed.forEach(([id, value, a, b]) => { const x = $(id); if (x) { x.value = value; x.setSelectionRange(a, b); } });
  if (inside) (sel && document.querySelector(sel) || $('h1')).focus({preventScroll:true});
  if (!AUTH) $('f').addEventListener('submit', signIn);
}
for (const [ev, down] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false]]) addEventListener(ev, () => { if (down) press = true; else setTimeout(() => { press = false; if (missed) { missed = false; paint(); } }, 50); }, true);

/* ── sign in and out ── */
const showErr = (id, msg) => { const e = $(id + 'Err'); e.textContent = msg || ''; e.hidden = !msg; msg ? $(id).setAttribute('aria-invalid', 'true') : $(id).removeAttribute('aria-invalid'); };
async function signIn(e) { e.preventDefault(); const go = $('go'); if (go.disabled) return;
  const email = $('email').value.trim(), password = $('password').value; showErr('email'); showErr('password');
  if (!password) showErr('password', 'Enter your password.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showErr('email', 'Enter an email like name@example.com.'); return $('email').focus(); }
  if (!password) return $('password').focus();
  EMAIL = email; go.disabled = true;
  try { const j = await req('POST', '/api/auth/login', {body:{email, password}});
    // The list itself tells whether the role is right. A wrong one is not kept, and not signed out on the server: that would end the person's other sessions.
    const d = await load(j.token); AUTH = {token:j.token, name:j.user.name, email:j.user.email}; localStorage.setItem(C.key, JSON.stringify(AUTH));
    DATA = d; NOTICE = ''; paint(true); $('h1').focus(); plan(); }
  catch (er) { if (er.code === 'wrong_role') { NOTICE = wrongRole(); drawn = null; paint(true); $('email').focus(); return; }
    go.disabled = false; const k = er.field === 'email' ? 'email' : er.field === 'password' ? 'password' : ''; if (k) { showErr(k, er.message); $(k).focus(); } else say(er.message); } }
/** Ends every session of this account on the server, like the other apps. */
const signOut = async () => { const token = AUTH.token; forget(); await queue; try { await req('POST', '/api/auth/logout', {token}); } catch (e) { if (e.status === 0) say('Signed out on this device. The server could not be reached.'); } };

/* ── clicks ── */
let last = {t:-1e9, x:0, y:0};
document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.close != null) return closeSheet();
  if (d.tab) { if (tabNow() !== d.tab) location.hash = d.tab; return; }
  if (b.id === 'out') return signOut();
  if (!d.step) return;
  // The second tap of a double tap would land on the next card, which has just moved up into this place.
  const again = e.timeStamp - last.t < 600 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 30; if (again) return;
  last = {t:e.timeStamp, x:e.clientX, y:e.clientY};
  if (BUSY.has(d.ref)) return;
  const o = DATA && DATA.flat().find(x => x.ref === d.ref); if (o) (C.ask[d.step] || (() => act(o.ref, d.step)))(o, d); });
addEventListener('hashchange', () => { closeSheet(); paint(true); scrollTo(0, 0); $('h1').focus({preventScroll:true}); });
setInterval(() => { if (!document.hidden) clock(); }, 10000);
const start = config => { C = config; AUTH = readAuth(); paint(true); ask(); if (AUTH && !asking) plan(); };
/* swipe courier: packages to take, and the ones this courier has. Who it is for, where and what to collect come only with an own package. */
const ENDED = {delivered:'Delivered', undelivered:'Not delivered', rejected:'Rejected by the store', cancelled:'Cancelled'};
const packageCard = (o, col) => { const own = col === 'mine', past = col === 'history', making = o.status === 'accepted';
  return `<article class="card order" data-order="${esc(o.ref)}">
  <header><b>${esc(o.title)}</b>${past ? `<span class="stt${o.status === 'delivered' ? '' : ' rejected'}">${ENDED[o.status] || esc(o.status)}</span>` : since(o)}</header>
  <p class="sub">${own || past ? esc(o.id) + ' · ' : ''}${pl(+o.items || 0, 'item')}${own ? ` · ${o.status === 'picked_up' ? 'On the way' : making ? 'Being prepared' : 'Collect at the store'}` : making ? ' · Being prepared' : ''}</p>
  <p class="tags">${svcBadge(o)}${own && o.scheduled ? `<span class="badge oncit">For ${slot(o)}</span>` : ''}${o.leaveAtDoor && !past ? '<span class="badge q">Leave at the door</span>' : ''}</p>
  ${own && o.note ? `<p class="lnote" data-note>Note: ${esc(o.note)}</p>` : ''}${own && o.codeLocked ? '<p class="risk strong">Too many wrong codes. Call support to hand this package over.</p>' : ''}
  ${o.checkId && !past ? '<p class="risk strong">Check ID: something in this package is only for people of 18 and over.</p>' : ''}
  ${kv([!past && ['Store', esc(o.storeAddress || 'No address')], own && [o.svc === 'flowers' ? 'Recipient' : 'Customer', esc(o.customer || 'No name')], own && o.phone && ['Phone', `<a href="tel:${esc(String(o.phone).replace(/[^\d+]/g, ''))}">${esc(o.phone)}</a>`], own && ['Address', esc(o.address || 'No address')], own && ['Collect at the door', +o.collect > 0 ? `<b class="due">${tl(o.collect)}</b>` : 'Nothing, already paid'], own && +o.empties > 0 && ['Empty bottles to take back', +o.empties], past && o.status === 'undelivered' && ['Reason', ORDERS.WHY[o.reason] || esc(o.reason)], past && +o.cashCollected > 0 && ['Collected at the door', tl(o.cashCollected)], ['Placed', at(o.placedAt)]])}
  ${past ? '' : `<div class="acts">${!own ? btn(o, 'claim', 'Take package', 'primary') : making ? btn(o, 'release', 'Give back', 'secondary') + '<p class="wait">Pick it up once it is ready</p>' : o.status === 'ready' ? btn(o, 'release', 'Give back', 'secondary') + btn(o, 'pick-up', 'Picked up', 'primary') : btn(o, 'deliver', 'Delivered', 'primary', true)}</div>${own && o.status === 'picked_up' ? `<div class="acts">${btn(o, 'undelivered', 'Not delivered', 'secondary', true)}</div>` : ''}`}</article>`; };

/** A reason, then the button: two taps, as the customer gets the money back and it can not be undone. */
const askUndelivered = o => { let why = null;
  openSheet(`<h2 id="sheetT">Not delivered?</h2><p class="body">${esc(o.id)}. Choose the reason. The customer sees it${+o.collect > 0 ? ' and pays nothing' : ' and gets the money back'}. This can not be undone.</p>
  <div role="radiogroup" aria-labelledby="sheetT" style="margin-top:12px">${WHY.map(([k, t]) => `<button type="button" class="opt" role="radio" data-why="${k}" aria-checked="false"><span class="rd" aria-hidden="true"></span><span>${t}</span></button>`).join('')}</div><p class="err" id="whyErr" hidden></p>
  <div class="stack"><button type="button" class="btn primary" id="notGo">Not delivered</button><button type="button" class="btn secondary" data-close>Go back</button></div>`, btnSel(o.ref, 'undelivered'));
  const all = [...sheet.querySelectorAll('[data-why]')], err = $('whyErr'), b = $('notGo');
  all.forEach(x => x.addEventListener('click', () => { why = x.dataset.why; err.hidden = true; all.forEach(y => y.setAttribute('aria-checked', y === x)); }));
  b.addEventListener('click', async () => { if (b.getAttribute('aria-disabled')) return; if (!why) { err.textContent = 'Choose a reason.'; err.hidden = false; return; }
    b.setAttribute('aria-disabled', 'true'); const e = await act(o.ref, 'undelivered', {reason:why}); if (!b.isConnected) return; if (e && e.status === 0) b.removeAttribute('aria-disabled'); else closeSheet(); }); };
const over = o => !['accepted', 'ready', 'picked_up'].includes(o.status);

/* [D1, D2, M3] Delivered: the customer's code (not for a package left at the door), a seen ID, and the money at the door */
const askDeliver = o => {
  openSheet(`<h2 id="sheetT">Delivered?</h2><p class="body">${esc(o.id)} for ${esc(o.customer || 'No name')}.${+o.collect > 0 ? ` Collect ${tl(o.collect)} first.` : ''}${+o.empties > 0 ? ` Take back ${pl(+o.empties, 'empty bottle')}.` : ''} This can not be undone.</p>
  <form id="df" novalidate>${o.leaveAtDoor ? '<p class="body">Leave it at the door. No code is needed.</p>' : `<div class="field"><label for="code">Customer's 4-digit code</label><input id="code" class="inp" type="text" inputmode="numeric" autocomplete="off" maxlength="4" pattern="[0-9]{4}" aria-describedby="codeErr" aria-required="true"><p class="err" id="codeErr" hidden></p></div>`}
  ${o.checkId ? `<button type="button" class="opt" role="checkbox" id="idChecked" aria-checked="false" aria-describedby="idCheckedErr"><span class="rd" aria-hidden="true"></span><span>I checked their ID: they are 18 or over</span></button><p class="err" id="idCheckedErr" hidden></p>` : ''}
  <div class="stack"><button type="submit" class="btn primary" id="delGo">Yes, delivered</button><button type="button" class="btn secondary" data-close>Not yet</button></div></form>`, btnSel(o.ref, 'deliver'));
  const b = $('delGo'), id = $('idChecked'), code = $('code');
  id?.addEventListener('click', () => { id.setAttribute('aria-checked', id.getAttribute('aria-checked') !== 'true'); showErr('idChecked'); });
  code?.addEventListener('input', () => showErr('code'));
  $('df').addEventListener('submit', async e => { e.preventDefault(); if (b.getAttribute('aria-disabled')) return;
    const v = code ? code.value.trim() : null, seen = id ? id.getAttribute('aria-checked') === 'true' : false;
    if (code && !/^\d{4}$/.test(v)) { showErr('code', 'Ask the customer for their 4-digit code.'); return code.focus(); }
    if (id && !seen) { showErr('idChecked', 'Check their ID first.'); return id.focus(); }
    b.setAttribute('aria-disabled', 'true'); const err = await act(o.ref, 'deliver', {code:v, idChecked:seen}); if (!b.isConnected) return; b.removeAttribute('aria-disabled');
    if (err && err.code === 'wrong_code' && code) { showErr('code', err.message); code.select(); }
    else if (err && err.field === 'idChecked' && id) { showErr('idChecked', err.message); id.focus(); }
    else if (!err || err.status !== 0) closeSheet(); }); };

/* [K1] the shift: only on shift does a courier see and take packages */
let SHIFT_BUSY = false;
const shiftCard = s => !s ? '' : `<div class="card head" id="shift"><p class="body"><b>${s.online ? 'You are on shift' : 'You are off shift'}</b><br>${s.online ? `${s.packages} of ${s.max} packages. New ones show here.` : 'Start your shift to see packages and take them.'}</p>
  <button type="button" class="btn ${s.online ? 'secondary' : 'primary'} full" id="shiftGo"${SHIFT_BUSY ? ' aria-disabled="true"' : ''}>${s.online ? 'End shift' : 'Start shift'}</button></div>`;
document.addEventListener('click', async e => { if (e.target.id !== 'shiftGo' || SHIFT_BUSY || !AUTH || !DATA) return; const on = !DATA[2].online;
  SHIFT_BUSY = true; stop(); paint(true);
  try { const r = await req('POST', '/api/courier/shift', {body:{on}, token:AUTH.token, key:newKey()}); DATA = [DATA[0], on ? DATA[1] : [], r, DATA[3]]; say(on ? 'Shift started' : 'Shift ended'); }
  catch (er) { if (!ended(er)) say(er.message); }
  SHIFT_BUSY = false; paint(true); ask(); });
/** What this courier took at the door today, in Istanbul */
const cashToday = list => list.filter(o => o.status === 'delivered' && +o.cashCollected > 0 && o.statusAt && dayNo(Date.parse(o.statusAt)) === dayNo(now())).reduce((a, o) => a + +o.cashCollected, 0);

start({role:'courier', name:'Courier panel', title:'swipe courier', key:'swipe.courier.auth', api:'/api/courier/orders', paths:['/api/courier/orders?open=1', '/api/courier/orders/available', '/api/courier/shift'],
  more:pastPage('/api/courier/orders'),
  head:k => !DATA ? '' : k === 'available' ? shiftCard(DATA[2]) : k === 'history' ? `<p class="body head" id="cash">Collected at the door today: <b>${tl(cashToday(C.sort(DATA).history))}</b></p>` : '',
  intro:'Sign in to take packages and deliver them.', hidden:0,
  tabs:[['available', 'Available', I.box, 'No packages to take right now.'], ['mine', 'Mine', I.truck, 'You have no packages.'], ['history', 'History', I.list, 'No past deliveries.']],
  sort:([own, free, shift, first]) => ({available:free.filter(f => !own.some(o => o.ref === f.ref)), mine:own.filter(o => !over(o)).reverse(), history:past(first, own.filter(over))}),
  apply:([own, free, shift, first], o, step) => step === 'claim' ? [[o, ...own.filter(x => x.ref !== o.ref)], free.filter(x => x.ref !== o.ref), shift, first] : step === 'release' ? [own.filter(x => x.ref !== o.ref), [...free, o], shift, first] : [replace(own, o), free, shift, first],
  quiet:e => (e.code === 'wrong_code' || e.field === 'idChecked') && !sheet.inert,
  card:packageCard,
  done:{claim:'Package is yours', release:'Package given back', 'pick-up':'Package picked up', deliver:'Package delivered', undelivered:'Marked as not delivered'},
  ask:{undelivered:askUndelivered, deliver:askDeliver}});
}
