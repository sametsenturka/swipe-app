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
/* swipe admin: applications, who owns which store, who has a role, and what was done. Of orders it only gets counts. */
Object.assign(I, {doc:'<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>', shop:'<path d="M4 10l1.5-5h13L20 10M5 10v10h14V10M4 10h16"/><path d="M10 20v-5h4v5"/>',
  alert:'<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/>', people:'<circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0M16 5.2a3.2 3.2 0 0 1 0 5.6M18 14.6a6 6 0 0 1 3 5.4"/>'});
const KIND = {seller:'Seller', courier:'Courier', admin:'Admin', customer:'Customer'};
const API_ = '/api/admin/', LISTS = ['applications', 'stores', 'people', 'log', 'stuck'];
let Q = ''; // the email looked for in People
const tag = (t, q = true) => `<span class="badge${q ? ' q' : ''}">${t}</span>`;
const row = (k, v) => v ? [k, esc(v)] : null;

/* ── cards ── */
const appCard = a => `<article class="card order" data-order="${esc(a.ref)}"><header><b>${esc(a.name)}</b><span class="ago" data-since="${esc(a.createdAt)}"></span></header>
  <p class="sub">${esc(a.email)}</p><p class="tags">${tag(KIND[a.kind])}</p>
  ${kv([row('Store they want', a.wanted), row('Note', a.note)])}
  <div class="acts">${btn(a, 'reject', 'Reject', 'secondary', true)}${btn(a, 'approve', 'Approve', 'primary', true)}</div></article>`;
const storeCard = s => `<article class="card order" data-order="${esc(s.ref)}"><header><b>${esc(s.name)}</b>${svcBadge(s)}</header>
  <p class="sub">${s.ownerId ? `${esc(s.owner)} · ${esc(s.ownerEmail)}` : 'No owner'}</p>
  ${!s.ownerId && s.waiting ? `<p class="risk strong">${pl(+s.waiting, 'order')} waiting and nobody can accept ${+s.waiting === 1 ? 'it' : 'them'}.</p>` : ''}
  ${kv([['Waiting for an answer', +s.waiting || 0], ['Open orders', +s.open || 0]])}
  <div class="acts">${s.ownerId ? btn(s, 'remove', 'Remove<span class="vh"> owner</span>', 'secondary', true) + btn(s, 'assign', 'Change<span class="vh"> owner</span>', 'secondary', true) : btn(s, 'assign', 'Assign owner', 'primary', true)}</div></article>`;
const personCard = p => `<article class="card order" data-order="${esc(p.ref)}"><header><b>${esc(p.name)}</b>${tag(KIND[p.role] || esc(p.role))}</header>
  <p class="sub">${esc(p.email)}</p>
  ${p.role === 'seller' ? kv([['Stores', p.stores ? esc(p.stores) : 'None']]) : p.role === 'courier' ? kv([['Packages with them', +p.packages || 0]]) : ''}
  ${p.role === 'admin' ? '<p class="sub">This role can only be changed in the database.</p>' : p.role === 'customer' ? '' : `<div class="acts">${btn(p, 'revoke', 'Remove role', 'secondary', true)}</div>`}</article>`;
/* [T4] orders that wait longer than they should: only to look at, then call the store or a courier */
const WHY_STUCK = {no_answer:'No answer from the store', late:'Later than the store said', no_courier:'Ready, no courier'};
const stuckCard = o => `<article class="card order" data-order="${esc(o.ref)}"><header><b>${esc(o.id)}</b><span class="stt rejected">${WHY_STUCK[o.why] || esc(o.why)}</span></header>
  <p class="sub">${esc(o.title)}</p><p class="tags">${svcBadge(o)}</p>
  ${kv([['Since', `<span class="ago" data-since="${esc(o.since)}"></span>`], ['Store owner', o.owner ? esc(o.owner) : 'None'], ['Placed', at(o.placedAt)]])}</article>`;
const DID = {approved:'Approved', rejected:'Rejected', owner_set:'Owner assigned', owner_changed:'Owner changed', owner_removed:'Owner removed', role_removed:'Role removed'};
const logCard = l => `<article class="card order" data-log="${esc(l.ref)}"><header><b>${DID[l.action] || esc(l.action)}</b><span class="stt">${esc(at(l.at))}</span></header>
  ${kv([row('By', l.admin), row('Person', l.person), row('Store', l.place), row('Detail', l.detail)])}</article>`;

/* ── sheets ── */
/** One form for all: sends it, shows what is wrong with a field under it, and asks once more when there are open orders. */
const form = (o, step, {title, text = '', field = '', id, yes, body, check, again}) => {
  let sure = false;
  openSheet(`<h2 id="sheetT">${title}</h2>${text ? `<p class="body">${text}</p>` : ''}<form id="af" novalidate>${field}<p class="risk strong" id="warn" role="alert" hidden></p>
    <div class="stack"><button type="submit" class="btn primary" id="yes">${yes}</button><button type="button" class="btn secondary" data-close>Go back</button></div></form>`, btnSel(o.ref, step));
  const b = $('yes'), warn = $('warn');
  // Another answer in the form needs a new look at the warning.
  const changed = () => { sure = false; warn.hidden = true; b.textContent = yes; if (id) showErr(id); };
  $('af').addEventListener('input', changed);
  $('af').addEventListener('submit', async e => { e.preventDefault(); if (b.getAttribute('aria-disabled')) return;
    const bad = check && check(); if (bad) { showErr(id, bad); return $(id).focus(); }
    b.setAttribute('aria-disabled', 'true'); const err = await act(o.ref, step, {...(body ? body() : {}), ...(again ? {confirm:sure} : {})});
    if (!b.isConnected || sheet.inert) return; b.removeAttribute('aria-disabled');
    if (err && err.code === 'open_orders') { sure = true; warn.textContent = err.message; warn.hidden = false; b.textContent = again; b.focus(); }
    else if (err && err.field && id) { showErr(id, err.message); $(id).focus(); }
    else if (!err || err.status !== 0) closeSheet(); }); };
const fieldOf = (id, label, input) => `<div class="field"><label for="${id}">${label}</label>${input}<p class="err" id="${id}Err" hidden></p></div>`;
const told = id => `id="${id}" aria-describedby="${id}Err" aria-required="true"`;

const askApprove = a => { const who = `${esc(a.name)} · ${esc(a.email)}`;
  if (a.kind !== 'seller') return form(a, 'approve', {title:'Make this person a courier?', text:`${who}. They can take packages at once.`, yes:'Approve', body:() => ({place:null})});
  const free = DATA[1].filter(s => !s.ownerId), group = (label, list) => list.length ? `<optgroup label="${label}">${list.map(s => `<option value="${esc(s.ref)}">${esc(s.name)}${s.svc === 'market' ? '' : ' · ' + ORDERS.name(s.svc)}</option>`).join('')}</optgroup>` : '';
  form(a, 'approve', {title:'Make this person a seller?', text:`${who}. They asked for: ${esc(a.wanted)}.${free.length ? '' : ' Every store has an owner. Remove one in Stores first.'}`, id:'place', yes:'Approve',
    field:fieldOf('place', 'Store they get', `<select ${told('place')} class="inp"><option value="">Choose a store</option>${group('Stores', free.filter(s => s.svc !== 'market'))}${group('Market sellers', free.filter(s => s.svc === 'market'))}</select>`),
    check:() => $('place').value ? '' : 'Choose the store this person gets.', body:() => ({place:$('place').value})}); };
const askReject = a => form(a, 'reject', {title:'Reject this application?', text:`${esc(a.name)} · ${esc(a.email)}. They see your reason and can apply again.`, id:'reason', yes:'Reject application',
  field:fieldOf('reason', 'Reason', `<textarea ${told('reason')} class="giftmsg" maxlength="200"></textarea>`),
  check:() => $('reason').value.trim() ? '' : 'Write a reason. The person sees it.', body:() => ({reason:$('reason').value.trim()})});
const askAssign = s => form(s, 'assign', {title:s.ownerId ? 'Change the owner?' : 'Assign an owner', text:`${esc(s.name)}.${s.ownerId ? ` ${esc(s.ownerEmail)} loses access to it at once.` : ''} The new owner must already be a seller.`, id:'owner', yes:s.ownerId ? 'Change owner' : 'Assign owner', again:'Change anyway',
  field:fieldOf('owner', 'Email of the seller', `<input ${told('owner')} class="inp" type="text" inputmode="email" autocapitalize="off" autocomplete="off" spellcheck="false" list="sellers"><datalist id="sellers">${DATA[2].filter(p => p.role === 'seller').map(p => `<option value="${esc(p.email)}">${esc(p.name)}</option>`).join('')}</datalist>`),
  check:() => mailOk($('owner').value) ? '' : 'Enter an email like name@example.com.', body:() => ({email:$('owner').value.trim(), was:s.ownerId})});
const askRemove = s => form(s, 'remove', {title:'Remove the owner?', text:`${esc(s.ownerEmail)} loses access to ${esc(s.name)} at once. They stay a seller.`, yes:'Remove owner', again:'Remove anyway', body:() => ({was:s.ownerId})});
const askRevoke = p => form(p, 'revoke', {title:'Remove this role?', text:`${esc(p.email)} becomes a customer again and their ${p.role} panel closes.${p.stores ? ` These stores lose their owner: ${esc(p.stores)}.` : ''}`, yes:'Remove role', again:'Remove anyway'});

/* ── finding a person ── */
const mailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
const searchBox = () => `<form id="pf" class="head" novalidate role="search"><div class="field"><label for="q">Find a person</label><span class="hint" id="qHint">Enter the whole email. Customers are only found this way.</span>
  <div class="find"><input id="q" data-keep class="inp" type="text" inputmode="email" autocapitalize="off" autocomplete="off" spellcheck="false" aria-describedby="qHint qErr"><button type="submit" class="btn secondary" id="find">Find</button></div><p class="err" id="qErr" hidden></p></div>
  ${Q ? `<div class="found"><p class="body" id="foundT" role="status">${DATA[5] && DATA[5].for === Q ? DATA[5].length ? 'Found' : `No account with ${esc(Q)}` : 'Looking'}</p><button type="button" class="btn quiet" id="clearQ">Show everyone with a role</button></div>` : ''}</form>`;
document.addEventListener('submit', e => { if (e.target.id !== 'pf') return; e.preventDefault(); const v = $('q').value.trim();
  if (!mailOk(v)) { showErr('q', 'Enter an email like name@example.com.'); return $('q').focus(); }
  showErr('q'); Q = v; stop(); paint(true); ask(); });
document.addEventListener('click', e => { if (e.target.id !== 'clearQ') return; Q = ''; $('q').value = ''; paint(true); $('q').focus(); });

start({role:'admin', a:'an', gone:'', name:'Admin panel', title:'swipe admin', key:'swipe.admin.auth', paths:LISTS.map(l => API_ + l), loading:'Loading',
  path:step => API_ + (step === 'approve' || step === 'reject' ? 'applications' : step === 'revoke' ? 'people' : 'stores'),
  more:async (token, ctrl) => { const q = Q, r = q ? await req('POST', API_ + 'people/search', {body:{email:q}, token, ctrl}) : []; r.for = q; return r; },
  reset:() => { Q = ''; },
  intro:'Sign in to answer applications and look after stores and roles.', hidden:0,
  tabs:[['applications', 'Applications', I.doc, 'No applications are waiting.'], ['stuck', 'Stuck', I.alert, 'Nothing is waiting too long.'], ['stores', 'Stores', I.shop, 'No stores.'], ['people', 'People', I.people, ''], ['log', 'Log', I.list, 'Nothing was done yet.']],
  sort:([applications, stores, people, log, stuck, found]) => ({applications, stuck, stores, people:Q ? found && found.for === Q ? found : [] : people, log}),
  // Stores: how many without an owner have orders nobody can accept
  count:(k, c) => k === 'applications' || k === 'stuck' ? c[k].length : k === 'stores' ? c.stores.filter(s => !s.ownerId && s.waiting).length : 0,
  waiting:d => d[0].length,
  head:k => k === 'people' ? searchBox() : '',
  apply:(d, o, step) => { const n = [...d]; if (step === 'approve' || step === 'reject') n[0] = d[0].filter(a => a.ref !== o.ref); else if (step === 'revoke') { n[2] = d[2].filter(p => p.ref !== o.ref); n[5] = replace(d[5], o); n[5].for = d[5].for; } else n[1] = replace(d[1], o); return n; },
  card:(o, k) => ({applications:appCard, stuck:stuckCard, stores:storeCard, people:personCard, log:logCard})[k](o),
  quiet:e => e.code === 'open_orders' || (!!e.field && !sheet.inert),
  done:{approve:'Application approved', reject:'Application rejected', assign:'Owner saved', remove:'Owner removed', revoke:'Role removed'},
  ask:{approve:askApprove, reject:askReject, assign:askAssign, remove:askRemove, revoke:askRevoke}});
}
