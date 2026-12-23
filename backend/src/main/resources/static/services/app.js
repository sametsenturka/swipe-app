{
/* swipe services — core: helpers, state, shared commerce engine (stores, items, cart, checkout, tracking, rating, help) */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ico = (p, w=1.8) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const I = {
  back:'<path d="M15 5l-7 7 7 7"/>', star:'<path d="M12 4l2.4 5 5.4.6-4 3.7 1.1 5.3L12 16l-4.9 2.6L8.2 13.3l-4-3.7 5.4-.6z"/>',
  bell:'<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>', share:'<path d="M12 4v12M7 9l5-5 5 5"/><path d="M5 14v5h14v-5"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', minus:'<path d="M5 12h14"/>', repeat:'<path d="M4 12a7 7 0 0 1 12-5l2 2M20 12a7 7 0 0 1-12 5l-2-2"/><path d="M18 4v5h-5M6 20v-5h5"/>',
  cal:'<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>', search:'<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
  home:'<path d="M3 11l9-7 9 7v9h-6v-6H9v6H3z"/>', list:'<path d="M6 4h12v16l-3-2-3 2-3-2-3 2z"/><path d="M9 9h6M9 13h6"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>', doc:'<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 13h5M10 17h5"/>',
  shield:'<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z"/>', check:'<path d="M5 12l5 5 9-10"/>', card:'<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18"/>',
  lock:'<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', clock:'<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  pin:'<path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>', chat:'<path d="M5 5h14v10H9l-4 4z"/>',
  phone:'<path d="M6 3h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 4 5a2 2 0 0 1 2-2z"/>', heart:'<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
  tag:'<path d="M4 4h8l8 8-8 8-8-8z"/><circle cx="8.5" cy="8.5" r="1.3"/>', help:'<circle cx="12" cy="12" r="8"/><path d="M9.8 9.5a2.3 2.3 0 1 1 3 2.2c-.6.2-.8.7-.8 1.3M12 16.5v.1"/>',
  x:'<path d="M6 6l12 12M18 6L6 18"/>', filter:'<path d="M4 6h16M7 12h10M10 18h4"/>', gift:'<rect x="4" y="9" width="16" height="11" rx="1"/><path d="M4 13h16M12 9v11M12 9c-2-4-6-3-5 0M12 9c2-4 6-3 5 0"/>',
  camera:'<rect x="3" y="7" width="18" height="13" rx="2"/><circle cx="12" cy="13.5" r="3.5"/><path d="M9 7l1.5-3h3L15 7"/>', users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.7-3.5 3.3-5.5 6.5-5.5s5.8 2 6.5 5.5M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.8c1.8.7 3 2.5 3.5 5.2"/>',
  box:'<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/>', truck:'<path d="M3 6h11v10H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/>',
  return:'<path d="M9 14l-5-5 5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>', wallet:'<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M16 12.5h2M3 9h18"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>',
  express:'<path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  market:'<path d="M4 9l1.5-5h13L20 9"/><path d="M4 9h16v2a2.7 2.7 0 0 1-5.3 0 2.7 2.7 0 0 1-5.4 0A2.7 2.7 0 0 1 4 11z"/><path d="M5 13v7h14v-7M10 20v-4h4v4"/>',
  food:'<path d="M5 11a7 7 0 0 1 14 0zM4 13h16M5 16h14a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z"/>',
  ride:'<path d="M5 15l2-6h10l2 6v4H5z"/><circle cx="8" cy="19" r="1.5"/><circle cx="16" cy="19" r="1.5"/>',
  water:'<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  flowers:'<circle cx="12" cy="8" r="3"/><path d="M12 11v10M12 16c-3 0-5-2-5-4M12 18c3 0 5-2 5-4"/>'
};
const nf = (v, dp=2) => Math.abs(v).toLocaleString('en-US', {minimumFractionDigits:dp, maximumFractionDigits:dp});
const tl = (v, dp=2) => (v < 0 ? '−' : '') + '₺' + nf(v, dp);
const tl0 = v => tl(v, Number.isInteger(+v) ? 0 : 2);
const pl = (n, one, many) => n + ' ' + (n === 1 ? one : (many || one + 's'));
const NOW = () => Date.now();
const hm = t => new Date(t + 3 * 3600e3).toISOString().slice(11, 16); // Istanbul time
const DAYN = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const MON = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const dayLabel = off => { const d = new Date(NOW() + 3 * 3600e3 + off * 864e5); return off === 0 ? 'Today' : off === 1 ? 'Tomorrow' : DAYN[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MON[d.getUTCMonth()]; };
const rid = p => p + '-' + Math.floor(NOW() / 1000 % 1e6).toString().padStart(6, '0');

/* ───────── state ───────── */
const ADDRS0 = [
  {id:'home', label:'Home', line:'Moda Caddesi 41, flat 6', area:'Moda, Kadıköy', note:'Buzzer 6, third floor'},
  {id:'work', label:'Work', line:'Büyükdere Caddesi 185, floor 12', area:'Levent, Beşiktaş', note:'Leave at reception'}];
const DEF = {
  addr:'home', addrs:ADDRS0, pay:'balance', balance:12480.50, points:1840, plus:false, plusTrial:true,
  carts:{}, orders:[], favs:[], favItems:[], alerts:[], reminders:[{id:'r1', who:'Mum', what:'Birthday', date:'14 January'}],
  lists:{'Weekly basics':['milk','bread','eggs','bananas']}, waterSub:null, deposit:{own:1},
  ride:{from:'Current location', to:'', stops:[], type:'swipe', when:'now', pay:'balance', women:false, quiet:false},
  rides:[], places:[{l:'Home', a:'Moda, Kadıköy'}, {l:'Work', a:'Levent, Beşiktaş'}, {l:'Sabiha Gökçen Airport', a:'Pendik, İstanbul'}],
  theme:'light', inbox:[],
  /* notifications come from real events, such as an order being placed;
     the samples n1 and n2 of earlier versions are dropped when a saved copy is read */
  notif:{orders:true, offers:false, rides:true}, repl:'best', utensils:false, sim:{noCouriers:false}
};
let S = (() => { try { const s = JSON.parse(localStorage.getItem('swipe.svc') || 'null'); return s ? Object.assign(structuredClone(DEF), s) : structuredClone(DEF); } catch (e) { return structuredClone(DEF); } })(); S.inbox = S.inbox.filter(x => x.id !== 'n1' && x.id !== 'n2');
const save = () => { API.fix(S); try { localStorage.setItem('swipe.svc', JSON.stringify(S)); } catch (e) {} };
{ const q = new URLSearchParams(location.search); if (q.get('plus') === '1') S.plus = true; if (['light','dark','device'].includes(q.get('theme'))) S.theme = q.get('theme'); if (q.get('sim') === 'nocouriers') S.sim.noCouriers = true; }
const mq = matchMedia('(prefers-color-scheme: dark)');
const applyTheme = () => { document.documentElement.dataset.theme = S.theme === 'dark' || (S.theme === 'device' && mq.matches) ? 'dark' : 'light'; };
mq.addEventListener?.('change', applyTheme); applyTheme();
const ADDR = () => S.addrs.find(a => a.id === S.addr) || S.addrs[0];
const PAYS = () => [['balance', 'SwipeFinance balance', tl(S.balance)], ['card', 'Debit card ending 4417', 'SwipeFinance Visa'], ['door', 'Pay at the door', 'Card or cash to the courier']];

/* ───────── catalogue registry: each service module adds stores and items ───────── */
const SVC = {};      // svc id -> config
const STORES = {};   // store id -> store
const ITEMS = {};    // item id -> item
const addStore = s => { STORES[s.id] = s; (s.items || []).forEach(it => { it.store = s.id; ITEMS[it.id] = it; }); delete s.items; };
const storeItems = id => Object.values(ITEMS).filter(i => i.store === id);
const isOpen = st => !st.closed;

/* ───────── cart ───────── */
const cartOf = id => S.carts[id] || (S.carts[id] = []);
const lineKey = (itemId, opts, note) => itemId + '|' + JSON.stringify(opts || {}) + '|' + (note || '');
const unitPrice = l => { const it = ITEMS[l.item]; let p = it.price; for (const [g, v] of Object.entries(l.opts || {})) { const grp = (it.opts || []).find(o => o.n === g); if (!grp) continue; for (const c of [].concat(v)) { const ch = grp.c.find(x => x[0] === c); if (ch) p += ch[1] || 0; } } return p; };
const cartCount = id => (S.carts[id] || []).reduce((a, l) => a + l.q, 0);
const cartSub = id => (S.carts[id] || []).reduce((a, l) => a + unitPrice(l) * l.q, 0);
const qtyIn = (store, item) => (S.carts[store] || []).filter(l => l.item === item).reduce((a, l) => a + l.q, 0);
const addLine = (itemId, q=1, opts={}, note='') => { const it = ITEMS[itemId], c = cartOf(it.store), k = lineKey(itemId, opts, note); const l = c.find(x => x.k === k);
  if (l) l.q += q; else c.push({k, item:itemId, q, opts, note, repl:replOf(S.repl)}); if (it.max) { const tot = qtyIn(it.store, itemId); if (tot > it.max) { (l || c[c.length - 1]).q -= tot - it.max; say(`Up to ${it.max} per order`); } } save(); };
const setQty = (store, k, q) => { const c = cartOf(store), l = c.find(x => x.k === k); if (!l) return; l.q = q; if (q <= 0) c.splice(c.indexOf(l), 1); if (!c.length) delete S.carts[store]; save(); };
const stepItem = (itemId, d) => { const it = ITEMS[itemId]; const c = cartOf(it.store); const l = [...c].reverse().find(x => x.item === itemId);
  if (d > 0) return addLine(itemId, 1); if (l) setQty(it.store, l.k, l.q - 1); };
const fees = st => { const cfg = SVC[st.svc]; const sub = cartSub(st.id); const plusFree = S.plus && cfg.plusFreeOver != null && sub >= cfg.plusFreeOver;
  let del = st.pickup ? 0 : plusFree ? 0 : (st.fee || 0);
  if (cfg.perSeller && !plusFree) { const by = {}; (S.carts[st.id] || []).forEach(l => { const k = ITEMS[l.item].seller; by[k] = (by[k] || 0) + unitPrice(l) * l.q; }); del = Object.values(by).filter(v => v < cfg.perSeller[0]).length * cfg.perSeller[1]; } const small = st.min && sub < st.min && cfg.smallOrder ? Math.max(0, cfg.smallOrder) : 0;
  const service = cfg.serviceFee ? Math.round(sub * cfg.serviceFee * 100) / 100 : 0; const bag = cfg.bag && sub ? cfg.bag : 0, dep = cfg.deposit ? cfg.deposit(st) : 0; const D = st.deal, off = D && sub >= D.min ? Math.round(sub * D.pct) / 100 : 0; return {sub, del, small, service, bag, dep, plusFree, off, offGap:D && sub > 0 && sub < D.min ? Math.round((D.min - sub) * 100) / 100 : 0}; }; const offRow = (n, v) => v ? [esc(n) + ' offer', '−' + tl(v)] : null; /* the bigger of the store offer and the promo code counts, never both */ const oneOff = f => { const p = CO.promoOk ? Math.min(CO.promoOk.v, f.sub * 0.5) : 0; return f.off >= p ? [0, f.off] : [p, 0]; };

/* ───────── orders: stages advance with time so tracking is live without a server ───────── */
const STAGE_MS = 18000;
const orderStage = o => o.status === 'cancelled' ? -1 : o.srv ? ORDERS.step(o.svc, o.mode, o.srv.status) : Math.min(SVC[o.svc].stages.length - 1, Math.floor((NOW() - o.at) / (o.stageMs || STAGE_MS)));
const orderDone = o => o.status === 'cancelled' || (o.srv ? ORDERS.ended(o.srv.status) : orderStage(o) >= SVC[o.svc].stages.length - 1);
const activeOrders = () => S.orders.filter(o => !orderDone(o) && (!o.sched || o.srv && o.srv.status !== 'placed')), orderOff = o => o.status === 'cancelled' || ORDERS.failed(o.srv?.status); /* o.srv: an order's real status, see orders.js */
const etaMin = o => { const st = SVC[o.svc].stages.length - 1, left = Math.max(0, st * (o.stageMs || STAGE_MS) - (NOW() - o.at)); return Math.max(1, Math.round(o.etaMin * left / (st * (o.stageMs || STAGE_MS)))); }; const tagOf = k => API.tag(k, {stores:Object.values(STORES), items:Object.values(ITEMS)});

/* ───────── UI building blocks ───────── */
const toast = $('toast'); let tt;
const say = m => { toast.textContent = m; toast.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('on'), 4000); };
const sheet = $('sheet'), scrim = $('scrim'); let lastFocus; sheet.inert = true;
const openSheet = html => { lastFocus = document.activeElement; sheet.innerHTML = '<div class="grab"></div>' + html + `<button type="button" class="ic sheetx" data-close aria-label="Close">${ico('<path d="M6 6l12 12M18 6L6 18"/>', 2)}</button>`; $('view').inert = true; $('tabbar').inert = true;
  sheet.inert = false; sheet.classList.add('on'); scrim.classList.add('on'); sheet.setAttribute('aria-hidden', 'false'); const f = sheet.querySelector('button,input,textarea,select'); f && f.focus(); };
const closeSheet = () => { $('view').inert = false; $('tabbar').inert = false; sheet.inert = true; sheet.classList.remove('on'); scrim.classList.remove('on'); sheet.setAttribute('aria-hidden', 'true'); lastFocus && document.contains(lastFocus) && lastFocus.focus(); };
scrim.addEventListener('click', closeSheet);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheet.classList.contains('on')) closeSheet(); });
sheet.addEventListener('keydown', e => { if (e.key !== 'Tab') return; const f = [...sheet.querySelectorAll('button:not(:disabled),input,textarea,select')]; const i = f.indexOf(document.activeElement);
  if (e.shiftKey && i <= 0) { f[f.length - 1].focus(); e.preventDefault(); } else if (!e.shiftKey && i === f.length - 1) { f[0].focus(); e.preventDefault(); } });

const unread = () => S.inbox.filter(n => !n.read).length;
const bar = (title, right='') => `<div class="bar"><button class="ic" type="button" data-back aria-label="Back">${ico(I.back, 2)}</button><h1 id="h1" tabindex="-1">${title}</h1>${right}</div>`;
const bellBtn = () => `<button class="ic bell" type="button" data-go="inbox" aria-label="Notifications${unread() ? ', ' + unread() + ' unread' : ''}">${ico(I.bell)}${unread() ? '<em aria-hidden="true"></em>' : ''}</button>`;
const toHome = () => `<a class="ic" href="/" aria-label="Back to swipe home" style="margin-left:-12px">${ico(I.back, 2)}</a>`; const top = (title, sub='swipe', right='') => sub !== 'swipe' ? `<div class="top"><div class="brand">${toHome()}<img class="appicon" src="/img/apps/finance.svg" alt="" width="40" height="40"><div><span class="nm">${sub}</span><h1 id="h1" tabindex="-1">${title}</h1></div></div><div class="topr">${right}${bellBtn()}</div></div>` : `<div class="top"><div style="display:flex;align-items:center;gap:8px"><a class="ic" href="/" aria-label="Back to swipe home">${ico(I.back, 2)}</a><div><span class="logo">swipe<i aria-hidden="true"></i></span><h1 id="h1" tabindex="-1">${title}</h1></div></div><div class="topr">${right}${bellBtn()}</div></div>`;
const addrBtn = () => `<button type="button" class="addr" data-sheet="addr" aria-haspopup="dialog" aria-label="Deliver to ${esc(ADDR().label)}, ${esc(ADDR().area)}; change address"><small>Deliver to</small><b>${esc(ADDR().label)} · ${esc(ADDR().area)}</b></button>`;
const note = t => `<p class="note">${t || 'Design sample: stores, prices, times and people are example values.'}</p>`;
const stars = r => `<span aria-label="Rated ${r.toFixed(1)} out of 5">★ ${r.toFixed(1)}</span>`;
const qtyCtl = (itemId, q, name) => `<div class="qty"><button type="button" data-step="${itemId}" data-d="-1" aria-label="Remove one ${esc(lcf(name))}">${ico(q > 1 ? I.minus : I.x, 2)}</button><output aria-live="polite" aria-label="${q} in cart">${q}</output><button type="button" data-step="${itemId}" data-d="1" aria-label="Add one more ${esc(lcf(name))}">${ico(I.plus, 2)}</button></div>`;
const addCtl = (it) => { const q = qtyIn(it.store, it.id); if (it.out) return `<span class="badge q">Sold out</span>`;
  return it.opts && it.opts.length ? `<button type="button" class="add" data-item="${it.id}" aria-haspopup="dialog" aria-label="Choose options for ${esc(lcf(it.n))}">${ico(I.plus, 2)}</button>` : q ? qtyCtl(it.id, q, it.n) : `<button type="button" class="add" data-step="${it.id}" data-d="1" aria-label="Add ${esc(lcf(it.n))}">${ico(I.plus, 2)}</button>`; };
const thumb = (it, cls='thumb') => `<span class="${cls}" aria-hidden="true">${esc(it.th || it.n.split(' ').slice(0, 2).join(' '))}${API.pic(it.id)}</span>`;
const kvl = rows => `<dl class="kv">${rows.filter(Boolean).map(r => `<div${r[2] ? ' class="tot"' : ''}><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join('')}</dl>`;
const radio = (grp, v, cur, label, sub='', extra='') => `<button type="button" class="opt" role="radio" data-r="${grp}" data-v="${esc(v)}" aria-checked="${cur === v}"${extra}><span class="rd" aria-hidden="true"></span><span style="flex:1"><b style="display:block;font-weight:500">${label}</b>${sub ? `<small style="display:block;color:var(--mute);font-size:13px">${sub}</small>` : ''}</span></button>`;
const sw = (k, label, sub, on) => `<button type="button" class="sw" role="switch" data-sw="${k}" aria-checked="${!!on}"><span><b>${label}</b><small>${sub}</small></span><span class="tg" aria-hidden="true"></span></button>`;
const slotRow = (id, opts, cur) => `<div class="slots" role="group" aria-label="${id}">${opts.map(([v, l, s, dis]) => `<button type="button" data-slot="${esc(v)}" aria-pressed="${cur === v}"${dis ? ' disabled' : ''}>${l}${s ? `<small>${s}</small>` : ''}</button>`).join('')}</div>`;
const showErr = (id, msg) => { const e = $(id + 'Err'), i = $(id); if (!e) return; e.textContent = msg || ''; e.hidden = !msg; if (i) msg ? i.setAttribute('aria-invalid', 'true') : i.removeAttribute('aria-invalid'); };
const storeRow = st => { const cfg = SVC[st.svc]; const sub = [st.rating ? '★ ' + st.rating.toFixed(1) + ` (${st.reviews.toLocaleString('en-US')})` : '', st.cuisine, st.eta ? st.eta[0] + '–' + st.eta[1] + ' min' : '', st.fee === 0 || (S.plus && cfg.plusFreeOver != null) ? 'Free delivery' + (st.fee && S.plus ? ' with swipe+' : '') : tl0(st.fee) + ' delivery'].filter(Boolean).join(' · ');
  return `<button type="button" class="store${st.closed ? ' closed' : ''}" data-go="store/${st.id}"><span class="lg" aria-hidden="true">${esc(st.mono || st.n.slice(0, 2))}${API.pic(st.id)}</span><span class="main"><b>${esc(st.n)}</b><small>${sub}</small>${typeof noOrders === 'function' && noOrders(st) ? '<small>Not taking orders right now</small>' : st.closed ? `<small>Closed · opens ${st.closed}</small>` : st.offer ? `<span class="of">${esc(st.offer)}</span>` : ''}</span>${S.favs.includes(st.id) ? '<span class="vh">Saved</span>' : ''}</button>`; };
const PN = new Set(); // proper nouns, filled at boot
const lcf = n => { const w = n.split(' ')[0].replace(/[^\wÇĞİÖŞÜçğıöşü]/g, ''); return PN.has(w) ? n : n[0].toLowerCase() + n.slice(1); };
const riskLine = txt => `<p class="riskline" data-ds-risk>${txt}</p>`;

/* ───────── router ───────── */
const R = {}, after = {}; let ROUTE = '';
const TABS = [['home', 'Home', I.home], ['search', 'Search', I.search], ['orders', 'Activity', I.list], ['account', 'Account', I.user]];
const tabbar = $('tabbar');
tabbar.innerHTML = TABS.map(([k, l, i]) => `<button type="button" data-go="${k}">${ico(i)}${l}</button>`).join('');
let TICK;
const render = (focus=true) => { const parts = (location.hash.slice(1) || 'home').split('/'); let [r, ...args] = parts; if (!R[r]) { r = 'home'; args = []; }
  const isTab = TABS.some(t => t[0] === r); const v = $('view');
  v.innerHTML = R[r](...args.map(decodeURIComponent)); v.className = (isTab ? 'tabs' : '') + (focus && r !== ROUTE.split('/')[0] ? ' enter' : '');
  tabbar.hidden = !isTab; tabbar.querySelectorAll('button').forEach(b => b.dataset.go === r ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  clearInterval(TICK); after[r] && after[r](...args.map(decodeURIComponent));
  if (focus) { scrollTo(0, 0); const h = $('h1'); h && h.focus({preventScroll:true}); }
  ROUTE = parts.join('/'); };
const go = to => { if (location.hash === '#' + to) render(true); else location.hash = to; };
addEventListener('hashchange', () => { if (sheet.classList.contains('on')) closeSheet(); render(true); });
const rerender = () => { const y = scrollY; const f = document.activeElement; let sel = null;
  if (f && f !== document.body && !sheet.contains(f)) { if (f.id) sel = '#' + f.id; else if (f.dataset && Object.keys(f.dataset).length) { const ks = Object.keys(f.dataset); sel = ks.map(k => `[data-${k.replace(/[A-Z]/g, m => '-' + m.toLowerCase())}="${CSS.escape(f.dataset[k])}"]`).join(''); } }
  render(false); scrollTo(0, y); if (sel) { const n = document.querySelector(sel); n && n.focus({preventScroll:true}); } };

/* click handlers: modules register with on('data-key', fn) */
const STEPBACK = {}; // screens with steps: go one step back, true when there was one
const H = [];
const on = (key, fn) => H.push([key, fn]);
document.addEventListener('click', e => { const t = e.target.closest('button,a'); if (!t) return; const d = t.dataset;
  if (d.go != null) { e.preventDefault(); if (sheet.contains(t)) closeSheet(); return go(d.go); }
  if (d.back != null) return STEPBACK[ROUTE.split('/')[0]]?.() ? rerender() : history.length > 1 ? history.back() : go('home');
  if (d.close != null) return closeSheet();
  if (d.msg) return say(d.msg);
  for (const [k, fn] of H) if (d[k] != null) { const r = fn(d[k], t, e); if (r !== false) return; } });

/* ───────── shared screens ───────── */
/* the basket button at the top right: the number is what is in all baskets together. On a page of one store it opens that store's
   basket. Elsewhere, or when that store's is empty and another is not, it opens the only full one, or a list to choose from. */
const fullCarts = () => Object.keys(S.carts).filter(id => STORES[id] && cartCount(id));
const basketBtn = (store='') => { const L = fullCarts(), n = L.reduce((a, id) => a + cartCount(id), 0), sheetNext = !(store && (cartCount(store) || !L.length)) && L.length !== 1;
  return `<button class="ic bskt" type="button" data-basket="${store}"${sheetNext ? ' aria-haspopup="dialog"' : ''} aria-label="Basket, ${n ? pl(n, 'item') : 'empty'}">${ico(I.express)}${n ? `<em aria-hidden="true">${n > 99 ? '99+' : n}</em>` : ''}</button>`; };
on('basket', store => { const L = fullCarts(); if (store && (cartCount(store) || !L.length)) return go('cart/' + store); if (L.length === 1) return go('cart/' + L[0]);
  openSheet(L.length ? `<h2 id="sheetT">Your baskets</h2><p class="body">Each store has a basket of its own.</p><div class="list">${L.map(id => { const st = STORES[id]; return `<button type="button" class="row" data-go="cart/${id}"><span class="tk" aria-hidden="true">${ico(I[st.svc])}</span><span class="main"><b>${esc(st.n)}</b><small>${SVC[st.svc].name} · ${pl(cartCount(id), 'item')}</small></span><span class="val"><b>${tl(cartSub(id))}</b></span></button>`; }).join('')}</div>`
    : '<h2 id="sheetT">Your baskets</h2><p class="empty">Nothing here yet. What you add in a store shows up here.</p>'); });
/* an address that leads nowhere: an old link, or an order this account does not have */
const notFound = (title, text) => bar(title) + `<div class="pad"><p class="empty">${text}</p><button type="button" class="btn secondary full" data-go="home">Back to services</button></div>`;
const NO_ORDER = 'This order is no longer available.';
/* storeRow without an opening time, as there is no real one. Not changed in storeRow itself: SwipeFinance is cut from those lines. */
const storeLine = st => storeRow(st).replace(/ · opens [^<]*/, '');

const SVC_ORDER = ['food', 'express', 'market', 'ride', 'water', 'flowers'];
R.home = () => { const lo = justFailed() || activeOrders()[0];
  return `<div class="hdr"><div style="display:flex;justify-content:space-between;align-items:flex-start"><div style="display:flex;align-items:flex-start;gap:8px"><a class="ic" href="/" aria-label="Back to swipe home">${ico(I.back, 2)}</a><div><span class="logo">swipe<i aria-hidden="true"></i></span>${addrBtn()}</div></div><div class="topr">${basketBtn()}${bellBtn()}</div></div>
  <h1 id="h1" tabindex="-1" class="vh">swipe services</h1>
  <button type="button" class="searchbtn" data-go="search">${ico(I.search)}Search food, groceries, products, rides</button>
  ${lo ? liveCard(lo) : ''}
  <div class="svcgrid">${SVC_ORDER.map((k, i) => { const c = SVC[k]; return `<button type="button" class="svc${i < 2 ? '' : ''}" data-go="${c.home}">${ico(I[k])}<span><b>${c.name}</b><small>${c.tag()}</small></span></button>`; }).join('')}</div>
  ${S.plus ? `<button type="button" class="plus" data-go="plus"><span class="pl">swipe+<i aria-hidden="true"></i></span><span><b>Member</b>Free delivery on food and express, 5% back on rides</span></button>` : `<button type="button" class="plus" data-go="plus"><span class="pl">swipe+<i aria-hidden="true"></i></span><span><b>Try swipe+ free for 30 days</b>Free delivery, member prices and 5% back on rides. ₺99 a month after, cancel any time.</span></button>`}
  ${reorderRows() ? `<div class="sh"><h2>Order again</h2><button class="more" type="button" data-go="orders">All</button></div>
  <div class="list">${reorderRows()}</div>` : ''}
  <div class="sh"><h2>Money</h2></div>
  <div class="list"><a class="row" href="/finance/"><img class="appicon" src="/img/apps/finance.svg" alt="" width="40" height="40"><span class="main"><b>SwipeFinance</b><small>Balance ${tl(S.balance)} · pays for every swipe service</small></span></a>
  <a class="row" href="/invest/"><img class="appicon" src="/img/apps/invest.svg" alt="" width="40" height="40"><span class="main"><b>SwipeInvest</b><small>Shares, funds and options</small></span></a><a class="row" href="/crypto/"><img class="appicon" src="/img/apps/crypto.svg" alt="" width="40" height="40"><span class="main"><b>SwipeCrypto</b><small>Coins, staking and transfers</small></span></a></div>
  ${riskLine('Crypto prices move fast and are not protected by deposit insurance; you can lose all the money you put in.')}</div>${note()}`; };
const liveCard = o => { const c = SVC[o.svc], st = orderStage(o), n = c.stages.length;
  return `<button type="button" class="live" data-go="track/${o.id}"><small>${c.name} · ${esc(o.title)}</small><b>${o.srv ? realHead(o) + (realMin(o) ? ' · ' + realMin(o) + ' min' : '') : c.stages[st][0] + (o.svc === 'market' ? '' : ' · ' + etaMin(o) + ' min')}</b><span class="pg" aria-hidden="true">${c.stages.map((_, i) => `<i class="${i <= st ? 'on' : ''}"></i>`).join('')}</span>${restOf(o) ? `<small data-rest style="margin-top:8px">${esc(restOf(o))}</small>` : ''}${st < 0 ? '' : `<span class="vh">Step ${st + 1} of ${n}</span>`}</button>`; };
const reorderRows = () => { const done = S.orders.filter(o => orderDone(o) && !orderOff(o) && o.lines).slice(0, 3);
  /* finished orders only; the section is hidden when there are none */
  const rows = done.map(o => [o.svc, o.store, STORES[o.store].n, o.lines.map(l => ITEMS[l.item].n).slice(0, 2).join(', ') + ' · ' + tl0(o.total)]);
  return rows.map(([svc, sid, n, d]) => `<button type="button" class="row" data-go="store/${sid}"><span class="tk" aria-hidden="true">${ico(I[svc])}</span><span class="main"><b>${esc(n)}</b><small>${esc(d)}</small></span></button>`).join(''); };

/* [O4] stores that do not take orders now, from the server: paused by their seller, or nobody runs them */
const CLOSED = new Set();
const noOrders = st => CLOSED.has(st.id);
API.whenReady().then(() => API.req('GET', '/api/catalog/closed').then(r => { CLOSED.clear(); (r.stores || []).forEach(x => CLOSED.add(x)); if (CLOSED.size) rerender(); }).catch(() => {}));
/* store page (generic; services can override the body with cfg.storeBody) */
R.store = id => { const st = STORES[id]; if (!st) return bar('Store') + '<p class="empty">This store is not available.</p>';
  const cfg = SVC[st.svc]; if (cfg.storeView) return cfg.storeView(st);
  return genericStore(st); };
const genericStore = st => { const cfg = SVC[st.svc]; const items = storeItems(st.id); const secs = [...new Set(items.map(i => i.sec))];
  const fav = S.favs.includes(st.id);
  return bar(esc(st.n), `<button class="ic" type="button" data-fav="${st.id}" aria-pressed="${fav}" aria-label="${fav ? 'Remove from saved' : 'Save store'}">${ico(I.heart)}</button><button class="ic" type="button" data-msg="Link copied" aria-label="Share">${ico(I.share)}</button>${basketBtn(st.id)}`) +
  `<div class="shead"><div style="display:flex;gap:14px;align-items:center"><span class="lg" aria-hidden="true">${esc(st.mono || st.n.slice(0, 2))}${API.pic(st.id)}</span><div><h2 class="h" style="margin:0">${esc(st.n)}</h2><p class="body" style="margin:2px 0 0">${esc([st.cuisine, st.area].filter(Boolean).join(' · '))}</p></div></div>
  <div class="facts"><div><small>Rating</small><b>${st.rating ? '★ ' + st.rating.toFixed(1) : 'New'}</b></div><div><small>${st.pickup ? 'Ready in' : 'Delivery'}</small><b>${st.eta[0]}–${st.eta[1]} min</b></div><div><small>Fee</small><b>${st.pickup ? 'None' : fees(st).plusFree || st.fee === 0 ? 'Free' : tl0(st.fee)}</b></div></div>
  ${noOrders(st) ? '<p class="risk strong">Not taking orders right now. Try again later.</p>' : st.closed ? `<p class="risk strong">Closed now. You can schedule an order for later.</p>` : ''}
  ${cfg.storeExtras ? cfg.storeExtras(st) : ''}
  <div class="chips" role="group" aria-label="Menu sections" style="margin-top:16px">${secs.map(s => `<button type="button" class="chip" data-jump="${esc(s)}">${esc(s)}</button>`).join('')}</div></div>
  <div class="pad">${secs.map(s => `<div class="sh" id="sec-${esc(s).replace(/\W/g, '')}"><h2>${esc(s)}</h2></div>${items.filter(i => i.sec === s).map(itemRow).join('')}`).join('')}
  <div class="sh"><h2>About</h2></div>${kvl([['Address', esc(st.addr || st.area || '')], st.closed && !st.hours ? null : ['Hours', esc(st.hours || '10:00–23:00')], st.min ? ['Minimum order', tl0(st.min) + (cfg.smallOrder ? `, or ${tl0(cfg.smallOrder)} small-order fee` : '')] : null, st.svc === 'food' ? ['Allergens', 'Ask the store about allergens before you order; dishes may contain traces.'] : null])}</div>
  ${note()}${cartDock(st)}`; };
const itemRow = it => `<div class="item"><button type="button" class="open" data-item="${it.id}" aria-haspopup="dialog"><b>${esc(it.n)}</b>${it.d ? `<small>${esc(it.d)}</small>` : ''}<span>${tl(it.price)}${it.was ? `<span class="vh">, was </span><s class="mute" style="font-weight:400;margin-left:6px">${tl(it.was)}</s>` : ''}</span>${it.pop ? ' <span class="tag">Popular</span>' : ''}${(it.tags || []).map(t => ` <span class="tag">${t}</span>`).join('')}${it.rate ? `<small>Liked by ${it.rate}%</small>` : ''}</button><span class="side">${thumb(it)}${addCtl(it)}</span></div>`;
const cartDock = st => { const n = cartCount(st.id); if (!n) return ''; const cfg = SVC[st.svc], sub = cartSub(st.id);
  return `<div class="dock" style="flex-direction:column">${st.min && cfg.minBar ? `<div class="mincart">${sub >= st.min ? 'Minimum reached' : `Add ${tl(st.min - sub)} more to reach the ${tl0(st.min)} minimum`}<div class="bt"><i style="width:${Math.min(100, sub / st.min * 100)}%;background:var(--ink)"></i></div></div>` : ''}<button type="button" class="btn primary full cartbtn" data-go="cart/${st.id}"><span>${pl(n, 'item')}</span>View basket<b>${tl(sub)}</b></button></div>`; };

/* item sheet with options, required groups, notes */
const itemSheet = id => { const it = ITEMS[id]; const st = STORES[it.store]; const cfg = SVC[st.svc]; let sel = {}; (it.opts || []).forEach(g => { if (g.req && g.c.length && g.def) sel[g.n] = g.def; });
  const paint = () => { const groups = (it.opts || []).map(g => { const multi = g.max > 1; return `<fieldset style="border:0;padding:0;margin:16px 0 0"><legend style="font:600 15px var(--font-body);padding:0;display:flex;gap:8px;align-items:center;width:100%">${esc(g.n)}<span class="tag">${g.req ? 'Required' : multi ? 'Up to ' + g.max : 'Optional'}</span></legend>
      ${g.c.map(([l, p]) => { const on = multi ? (sel[g.n] || []).includes(l) : sel[g.n] === l; return multi ? `<label class="check" style="border-bottom:1px solid var(--line);margin:0"><input type="checkbox" data-og="${esc(g.n)}" data-ov="${esc(l)}"${on ? ' checked' : ''}><span style="flex:1">${esc(l)}</span><span class="mute">${p ? '+' + tl(p) : ''}</span></label>` : `<button type="button" class="opt" role="radio" data-og="${esc(g.n)}" data-ov="${esc(l)}" aria-checked="${on}"><span class="rd" aria-hidden="true"></span><span style="flex:1">${esc(l)}</span><span class="mute">${p ? '+' + tl(p) : ''}</span></button>`; }).join('')}<p class="err" id="og-${esc(g.n).replace(/\W/g, '')}Err" hidden></p></fieldset>`; }).join('');
    const unit = unitPrice({item:id, opts:sel});
    openSheet(`${API.pic(it.id) ? `<span class="shot" aria-hidden="true">${API.pic(it.id)}</span>` : ''}<h2 id="sheetT">${esc(it.n)}</h2><p class="body" style="margin:4px 0 0">${esc(it.d || '')}</p>
      ${it.info ? kvl(it.info) : ''}${it.age ? '<p class="risk strong">Age 18 and over. The courier checks ID at the door and takes the item back if it cannot be checked.</p>' : ''}${groups}
      ${cfg.itemNote !== false ? `<div class="field" style="margin-top:16px"><label for="iNote">Note for the store</label><input id="iNote" class="inp" maxlength="80" placeholder="${cfg.notePh || 'For example: no onions'}" autocomplete="off"></div>` : ''}
      <div style="display:flex;gap:8px;align-items:center;margin-top:16px"><div class="stepper" style="flex:none;width:150px"><button type="button" id="iMinus" aria-label="One fewer">−</button><output id="iQ" aria-live="polite">1</output><button type="button" id="iPlus" aria-label="One more">+</button></div>
      <button type="button" class="btn primary" style="flex:1" id="iAdd">Add · <span id="iTot">${tl(unit)}</span></button></div>`);
    let q = 1; const upd = () => { $('iQ').textContent = q; $('iTot').textContent = tl(unitPrice({item:id, opts:sel}) * q); };
    $('iMinus').onclick = () => { q = Math.max(1, q - 1); upd(); }; $('iPlus').onclick = () => { q = Math.min(it.max || 20, q + 1); upd(); };
    sheet.querySelectorAll('[data-og]').forEach(b => b.addEventListener(b.tagName === 'INPUT' ? 'change' : 'click', () => { const g = it.opts.find(x => x.n === b.dataset.og); const v = b.dataset.ov;
      if (g.max > 1) { const a = sel[g.n] || (sel[g.n] = []); const i = a.indexOf(v); if (i < 0) { if (a.length >= g.max) { b.checked = false; return say(`Choose up to ${g.max}`); } a.push(v); } else a.splice(i, 1); }
      else { sel[g.n] = v; sheet.querySelectorAll(`[data-og="${CSS.escape(g.n)}"]`).forEach(x => x.setAttribute('aria-checked', x.dataset.ov === v)); }
      showErr('og-' + g.n.replace(/\W/g, ''), ''); upd(); }));
    $('iAdd').onclick = () => { const miss = (it.opts || []).filter(g => g.req && !sel[g.n]); if (miss.length) { miss.forEach(g => showErr('og-' + g.n.replace(/\W/g, ''), `Choose ${g.n.toLowerCase()}.`)); return; }
      if (st.closed && !cfg.allowClosed) { /* allowed: scheduled later */ }
      addLine(id, q, sel, ($('iNote')?.value || '').trim()); closeSheet(); say(`Added ${q} × ${it.n}`); rerender(); }; };
  paint(); };
on('item', id => itemSheet(id));
on('step', (id, t) => { stepItem(id, +t.dataset.d); rerender(); });
on('fav', id => { const i = S.favs.indexOf(id); i < 0 ? S.favs.push(id) : S.favs.splice(i, 1); save(); say(i < 0 ? 'Saved' : 'Removed from saved'); rerender(); });
on('jump', s => { const el = $('sec-' + s.replace(/\W/g, '')); if (el) { el.scrollIntoView({block:'start'}); scrollBy(0, -64); } });

/* address sheet */
on('sheet', k => SHEETS[k] && SHEETS[k]());
const SHEETS = {};
SHEETS.addr = () => { openSheet(`<h2 id="sheetT">Deliver to</h2><div role="radiogroup" aria-labelledby="sheetT" style="margin-top:12px">${S.addrs.map(a => radio('addr', a.id, S.addr, esc(a.label) + ' · ' + esc(a.area), esc(a.line))).join('')}</div><button type="button" class="btn secondary full" data-go="addresses">Manage addresses</button>`); };
on('r', (g, t) => { if (t.disabled) return; if (RADIO[g]) RADIO[g](t.dataset.v, t); });
const RADIO = {};
RADIO.addr = v => { S.addr = v; save(); closeSheet(); say('Delivering to ' + ADDR().label); rerender(); };
RADIO.pay = v => { S.pay = v; save(); rerender(); };
/* what to do when an item is out of stock: for every item, or for one in the basket. "Ask me later" is gone; whoever had it gets a refund. */
RADIO.repl = v => { S.repl = v; Object.keys(S.carts).filter(id => SVC[STORES[id]?.svc]?.replacements).forEach(id => S.carts[id].forEach(l => { l.repl = v; })); save(); rerender(); };
let RL = null;
on('lrepl', (k, t) => { const l = cartOf(t.dataset.s).find(x => x.k === k); if (!l) return; RL = l; openSheet(`<h2 id="sheetT">If ${esc(lcf(ITEMS[l.item].n))} is out of stock</h2><div role="radiogroup" aria-labelledby="sheetT" style="margin-top:12px">${Object.entries(REPL).map(([v, n]) => radio('lrepl', v, replOf(l.repl), n, REPL_D[v])).join('')}</div>`); });
RADIO.lrepl = v => { if (RL) RL.repl = v; save(); closeSheet(); rerender(); };
on('sw', k => { const path = k.split('.'); let o = S; for (const p of path.slice(0, -1)) o = o[p]; o[path.at(-1)] = !o[path.at(-1)]; save(); rerender(); });

/* basket */
R.cart = id => { const st = STORES[id]; if (!st) return notFound('Basket', 'This basket is not available.'); const cfg = SVC[st.svc]; const c = S.carts[id] || [];
  if (!c.length) return bar('Basket') + `<div class="pad"><p class="empty">Your basket at ${esc(st.n)} is empty.</p><button type="button" class="btn secondary full" data-go="store/${id}">Back to ${esc(st.n)}</button></div>${note()}`;
  const f = fees(st), tot = f.sub + f.del + f.small + f.service + f.bag + f.dep - f.off;
  return bar('Basket') + `<div class="pad"><h2 class="h">${esc(st.n)}</h2><p class="body">${pl(cartCount(id), 'item')} · ${st.pickup ? 'Pickup' : 'Delivery to ' + (cfg.recipient ? 'the recipient' : esc(ADDR().label))}</p>
  <div class="list">${c.map(l => { const it = ITEMS[l.item]; const o = Object.entries(l.opts || {}).map(([g, v]) => [].concat(v).join(', ')).filter(Boolean).join(' · ');
    return `<div class="line"><span class="main"><b>${esc(it.n)}</b>${o ? `<small>${esc(o)}</small>` : ''}${l.note ? `<small>Note: ${esc(l.note)}</small>` : ''}</span><div class="qty"><button type="button" data-lq="${esc(l.k)}" data-s="${id}" data-d="-1" aria-label="Remove one ${esc(lcf(it.n))}">${ico(l.q > 1 ? I.minus : I.x, 2)}</button><output aria-label="${l.q} in basket">${l.q}</output><button type="button" data-lq="${esc(l.k)}" data-s="${id}" data-d="1" aria-label="Add one more ${esc(lcf(it.n))}">${ico(I.plus, 2)}</button></div><span class="pr">${tl(unitPrice(l) * l.q)}</span>${cfg.replacements ? `<span class="under"><button type="button" class="btn quiet" data-lrepl="${esc(l.k)}" data-s="${id}" aria-haspopup="dialog" aria-label="If ${esc(lcf(it.n))} is out of stock: ${lcf(REPL[replOf(l.repl || S.repl)])}; change" style="min-height:44px;padding:0 12px;font-size:13px">If out of stock: ${lcf(REPL[replOf(l.repl || S.repl)])}</button></span>` : ''}</div>`; }).join('')}</div>
  ${cfg.cartExtras ? cfg.cartExtras(st) : ''}
  ${st.min && f.sub < st.min ? `<p class="risk">${cfg.smallOrder ? `Below the ${tl0(st.min)} minimum: a ${tl0(cfg.smallOrder)} small-order fee applies, or add ${tl(st.min - f.sub)} more.` : `The minimum order here is ${tl0(st.min)}. Add ${tl(st.min - f.sub)} more to continue.`}</p>` : ''}
  <div class="sh"><h2>Summary</h2></div>${kvl([['Items', tl(f.sub)], st.pickup ? ['Pickup', 'Free'] : ['Delivery', f.plusFree ? 'Free with swipe+' : f.del ? tl(f.del) : 'Free'], f.small ? ['Small-order fee', tl(f.small)] : null, f.service ? ['Service fee', tl(f.service)] : null, f.bag ? ['Bags', tl(f.bag)] : null, depRow(f.dep), offRow(st.n, f.off), ['Total', tl(tot), 1]])}${f.offGap ? `<p class="body gain" style="margin-top:8px">Add ${tl(f.offGap)} more for ${st.deal.pct}% off your items.</p>` : ''}
  ${!S.plus && cfg.plusFreeOver != null && st.fee ? `<p class="body" style="margin-top:12px">With swipe+ delivery is free on orders over ${tl0(cfg.plusFreeOver)}. <button type="button" class="btn quiet" data-go="plus" style="min-height:44px;padding:0 12px;font-size:14px;margin-left:4px">See swipe+</button></p>` : ''}
  <button type="button" class="btn secondary full" data-go="store/${id}" style="margin-top:12px">Add more items</button></div>${note()}
  <div class="dock"><button type="button" class="btn primary" data-go="checkout/${id}"${st.min && f.sub < st.min && !cfg.smallOrder ? ' disabled aria-describedby="minWhy"' : ''}>Go to checkout</button>${st.min && f.sub < st.min && !cfg.smallOrder ? '<span class="vh" id="minWhy">Minimum order not reached</span>' : ''}</div>`; };
on('lq', (k, t) => { const l = cartOf(t.dataset.s).find(x => x.k === k); if (!l) return; setQty(t.dataset.s, k, l.q + +t.dataset.d); rerender(); });
const REPL = {best:'Best match', refund:'Refund the item'}, REPL_D = {best:'We pick the closest product and price', refund:'We leave it out and refund it'};
const replOf = v => v === 'best' ? 'best' : 'refund';
const depRow = v => v ? ['Bottle deposit', tl(v)] : null;

/* checkout: shared shape, services add their own blocks */
let CO = {};
R.checkout = id => { const st = STORES[id]; if (!st) return notFound('Checkout', 'This basket is not available.'); const cfg = SVC[st.svc]; if (!cartCount(id)) { location.replace('#cart/' + id); return ''; }
  CO = CO.store === id ? CO : {store:id, when:st.closed ? 'later' : 'now', slot:null, tip:cfg.tips ? cfg.tips[1] : 0, promo:'', promoOk:null, mode:st.pickup ? 'pickup' : 'delivery', dropoff:'door', extra:{}};
  const f = fees(st); const [promo, off] = oneOff(f); const del = CO.mode === 'pickup' ? 0 : f.del;
  const tot = f.sub + del + f.small + f.service + f.bag + f.dep + (CO.tip || 0) - promo - off;
  const dock = `<div class="dock"><span class="tot2"><small>Total</small><b>${tl(tot)}</b></span><button type="button" class="btn primary" id="place">${cfg.placeLabel || 'Place order'}</button></div>`;
  return bar('Checkout') + `<div class="pad">
  ${cfg.modes ? `<div class="seg" role="group" aria-label="How you get it" style="margin-top:16px">${cfg.modes.map(([k, l]) => `<button type="button" data-mode="${k}" aria-pressed="${CO.mode === k}">${l}</button>`).join('')}</div>` : ''}
  ${CO.mode === 'pickup' ? `<div class="sh"><h2>Pick up from</h2></div><div class="list"><div class="row"><span class="tk" aria-hidden="true">${ico(I.pin)}</span><span class="main"><b>${esc(st.n)}</b><small>${esc(st.addr || st.area)} · ready in ${st.eta[0]} min</small></span></div></div>` :
    cfg.recipient ? '' : `<div class="sh"><h2>Deliver to</h2></div><div class="list"><button type="button" class="row" data-sheet="addr" aria-haspopup="dialog"><span class="tk" aria-hidden="true">${ico(I.pin)}</span><span class="main"><b>${esc(ADDR().label)} · ${esc(ADDR().area)}</b><small>${esc(ADDR().line)}${ADDR().note ? ' · ' + esc(ADDR().note) : ''}</small></span><span class="mute" style="font-size:14px">Change</span></button></div>
    ${cfg.dropoff || ORDERS.has(st.svc) ? `<div class="field" style="margin-top:12px"><span class="lbl" id="dol">Drop-off</span><div role="radiogroup" aria-labelledby="dol">${radio('drop', 'door', CO.dropoff, 'Hand it to me', ORDERS.has(st.svc) ? 'You tell the courier your 4-digit code' : '')}${radio('drop', 'leave', CO.dropoff, 'Leave at the door', ORDERS.has(st.svc) ? 'No code needed. Not for orders paid at the door or with items for 18 and over' : 'The courier sends a photo')}</div><p class="err" id="doorErr" hidden></p></div>` : ''}
    ${ORDERS.has(st.svc) ? `<div class="field"><label for="dnote">Note for the courier (optional)</label><textarea id="dnote" class="giftmsg" maxlength="200" placeholder="For example: ring twice, 3rd floor" aria-describedby="dnoteErr">${esc(CO.dnote || '')}</textarea><p class="err" id="dnoteErr" hidden></p></div>` : ''}
    ${st.svc === 'food' ? `<div class="chips" role="group" aria-label="Cutlery"><button type="button" class="chip" data-cut="1" aria-pressed="${!!CO.cutlery}">Send cutlery</button></div>` : ''}`}
  ${cfg.timing !== false ? `<div class="sh"><h2>When</h2></div><div class="seg" role="group" aria-label="When"><button type="button" data-when="now" aria-pressed="${CO.when === 'now'}"${st.closed ? ' disabled' : ''}>${st.closed ? 'Closed now' : 'Now · ' + st.eta[0] + '–' + st.eta[1] + ' min'}</button><button type="button" data-when="later" aria-pressed="${CO.when === 'later'}">Schedule</button></div>
    ${CO.when === 'later' ? `<div style="margin-top:12px">${slotRow('Delivery time', (cfg.slots || defaultSlots)(st), CO.slot)}<p class="err" id="slotErr" hidden></p></div>` : ''}` : ''}
  ${cfg.checkoutExtras ? cfg.checkoutExtras(st) : ''}
  ${cfg.tips && CO.mode !== 'pickup' ? `<div class="sh"><h2>Tip for the ${cfg.who || 'courier'}</h2></div><p class="body">All of the tip goes to them. You can change it for an hour after delivery.</p><div class="chips" role="group" aria-label="Tip">${cfg.tips.map(v => `<button type="button" class="chip" data-tip="${v}" aria-pressed="${CO.tip === v}">${v ? tl0(v) : 'No tip'}</button>`).join('')}</div>` : ''}
  <div class="sh"><h2>Payment</h2></div><div role="radiogroup" aria-label="Payment">${PAYS().filter(p => p[0] !== 'door' || cfg.payAtDoor).map(([k, l, s]) => radio('pay', k, S.pay, l, s)).join('')}</div>
  <p class="err" id="payErr" hidden></p>
  <div class="field" style="margin-top:8px"><label for="promo">Promo code</label><div style="display:flex;gap:8px"><input id="promo" class="inp" autocomplete="off" autocapitalize="characters" value="${esc(CO.promo)}" aria-describedby="promoErr"><button type="button" class="btn secondary" id="promoGo">Apply</button></div><p class="err" id="promoErr" hidden></p>${CO.promoOk ? `<p class="body gain" style="margin:6px 0 0">${off ? `${esc(st.n)}’s ${st.deal.pct}% offer takes off more, so it is used instead. Your code stays unused for another order.` : `${esc(CO.promoOk.l)} applied`}</p>` : '<span class="hint" style="margin-top:6px">Try SWIPE50 for ₺50 off your first order in this service.</span>'}</div>
  <div class="sh"><h2>Summary</h2></div>${kvl([['Items', tl(f.sub)], CO.mode === 'pickup' ? null : ['Delivery', f.plusFree ? 'Free with swipe+' : del ? tl(del) : 'Free'], f.small ? ['Small-order fee', tl(f.small)] : null, f.service ? ['Service fee', tl(f.service)] : null, f.bag ? ['Bags', tl(f.bag)] : null, depRow(f.dep), CO.tip ? ['Tip', tl(CO.tip)] : null, promo ? ['Promo', '−' + tl(promo)] : null, offRow(st.n, off), ['Total', tl(tot), 1]])}
  ${S.pay === 'balance' ? `<p class="body" style="margin-top:8px">You earn ${Math.floor(tot * (S.plus ? 0.05 : 0.02))} points with this order.</p>` : ''}
  ${cfg.legal ? `<p class="body" style="margin-top:8px">${cfg.legal}</p>` : ''}</div>${note()}${dock}`; };
const defaultSlots = st => { const out = []; for (let d = 0; d < 2; d++) for (const h of [12, 14, 16, 18, 20, 22]) { const past = d === 0 && h <= +hm(NOW()).slice(0, 2) + 1; out.push([d + '-' + h, dayLabel(d) === 'Today' ? 'Today' : 'Tomorrow', `${h}:00–${h + 1}:00`, past]); } return out.map(([v, a, b, dis]) => [v, b, a, dis]); };
on('mode', v => { CO.mode = v; rerender(); });
on('when', v => { CO.when = v; if (v === 'now') CO.slot = null; rerender(); });
on('slot', v => { CO.slot = v; rerender(); });
on('tip', v => { CO.tip = +v; rerender(); });
RADIO.drop = v => { CO.dropoff = v; rerender(); };
on('cut', () => { CO.cutlery = !CO.cutlery; rerender(); });
after.checkout = id => { const st = STORES[id]; if (!st) return; const cfg = SVC[st.svc];
  $('promo')?.addEventListener('input', e => { CO.promo = e.target.value.toUpperCase(); });
  $('dnote')?.addEventListener('input', e => { CO.dnote = e.target.value; });
  $('promoGo')?.addEventListener('click', () => { const v = CO.promo.trim(); if (!v) return showErr('promo', 'Enter a code.'); if (v !== 'SWIPE50') { CO.promoOk = null; return showErr('promo', 'This code is not valid or has expired.'); } if (S.orders.some(o => o.svc === st.svc && o.promo && o.srv?.status !== 'rejected')) return showErr('promo', 'This code is for your first order in this service.'); CO.promoOk = {v:50, l:'₺50 off'}; rerender(); });
  cfg.afterCheckout && cfg.afterCheckout(st);
  $('place').addEventListener('click', async () => { if (CO.when === 'later' && !CO.slot && cfg.timing !== false) { showErr('slot', 'Choose a time.'); return $('slotErr').scrollIntoView({block:'center'}); }
    if (cfg.validate) { const bad = cfg.validate(st); if (bad) return; }
    const f = fees(st); const [promo, off] = oneOff(f); const del = CO.mode === 'pickup' ? 0 : f.del;
    const tot = f.sub + del + f.small + f.service + f.bag + f.dep + (CO.tip || 0) - promo - off;
    if (S.pay === 'balance' && tot > S.balance) return showErr('pay', 'Not enough balance. Choose the card or add money in SwipeFinance.');
    if (S.sim.noCouriers && CO.mode !== 'pickup' && CO.when === 'now') { openSheet(`<h2 id="sheetT">No couriers nearby right now</h2><p class="body">Demand is high in ${esc(ADDR().area)}. Nothing was charged. You can schedule for later or pick it up yourself.</p><div style="display:grid;gap:8px;margin-top:12px"><button type="button" class="btn primary" data-close>Choose a time</button></div>`); return; }
    const oid = rid(cfg.prefix || 'S'), pb = $('place'); pb.disabled = true;
    const srv = await API.cmd('/api/services/orders', {id:oid, store:id, lines:S.carts[id].map(l => ({k:l.k, item:l.item, q:l.q, opts:l.opts || {}, note:l.note || '', ...(cfg.replacements ? {repl:replOf(l.repl || S.repl)} : {})})), mode:CO.mode, tip:CO.tip || 0,
      promoCode:CO.promoOk ? CO.promo.trim() : null, pay:S.pay, sched:CO.when === 'later' ? CO.slot : null, plus:!!S.plus, total:Math.round(tot * 100) / 100,
      extra:ORDERS.has(st.svc) && CO.mode !== 'pickup' ? {...CO.extra, dnote:(CO.dnote || '').trim(), door:!cfg.recipient && CO.dropoff === 'leave', cutlery:!!CO.cutlery} : CO.extra,
      ...(ORDERS.has(st.svc) && !cfg.recipient && CO.mode !== 'pickup' ? {address:[ADDR().line, ADDR().area, ADDR().note].filter(Boolean).join(', ')} : {})}, showErr);
    pb.disabled = false; if (!srv) return;
    if (S.pay === 'balance') S.balance -= tot;
    /* a market basket comes back as one package per seller, each an order of its own with the server's amounts */
    const own = p => p ? {id:p.id, title:p.title, seller:p.seller, group:srv.group, lines:structuredClone(S.carts[id].filter(l => ITEMS[l.item].seller === p.seller)), sub:+p.sub, del:+p.delivery, promo:+p.promo, off:+p.discount, total:+p.total} : {};
    const placed = (srv.packages || [null]).map(p => { const o = {id:oid, svc:st.svc, store:id, title:st.n, lines:structuredClone(S.carts[id]), sub:f.sub, del, fees:f.small + f.service + f.bag, deposit:f.dep, tip:CO.tip || 0, promo, off, total:tot,
      at:NOW(), etaMin:st.eta[1], mode:CO.mode, pay:S.pay, sched:CO.when === 'later' ? CO.slot : null, addr:cfg.recipient ? CO.extra.ad : ADDR().label + ', ' + ADDR().area, status:'placed', extra:structuredClone(CO.extra), stageMs:cfg.stageMs, ...own(p)};
      if (ORDERS.has(st.svc) && srv.ref) o.srv = realOf({status:'placed', empties:CO.extra.empties, address:cfg.recipient ? CO.extra.ad.trim() : null}); return o; }), o = placed[0];
    S.points += Math.floor(tot * (S.plus ? 0.05 : 0.02)); S.orders.unshift(...placed); delete S.carts[id];
    S.inbox.unshift({id:'n' + NOW(), t:`${cfg.name}: order placed`, d:`${placed.length > 1 ? placed.length + ' packages: ' : ''}${placed.map(x => x.title).join(', ')} · ${tl(tot)}`, go:'track/' + o.id, read:false}); save(); CO = {}; location.hash = 'track/' + o.id; }); };

/* tracking */
R.track = id => { const o = S.orders.find(x => x.id === id); if (!o) return bar('Order') + '<p class="empty">This order is no longer available.</p>';
  const cfg = SVC[o.svc]; if (cfg.trackView) return cfg.trackView(o); const st = orderStage(o); const done = orderDone(o);
  const head = o.srv ? realHead(o) : o.status === 'cancelled' ? 'Cancelled' : o.sched ? 'Scheduled' : cfg.stages[st][0];
  const sub = o.srv ? realSub(o) : o.status === 'cancelled' ? 'Your money is back in your SwipeFinance balance.' : o.sched ? `For ${realSlot(o)}. We remind you an hour before.` : done ? cfg.doneText(o) : cfg.stages[st][1] + (o.svc === 'market' ? '' : ` · about ${etaMin(o)} min`);
  return bar(o.svc === 'market' ? 'Order details' : 'Your order', `<button class="ic" type="button" data-go="help/${o.id}" aria-label="Help with this order">${ico(I.help)}</button>`) +
  `<div class="pad"><h2 class="h" aria-live="polite" id="tHead">${head}</h2><p class="body" id="tSub">${sub}</p>
  ${!done && (!o.sched || o.srv && o.srv.status !== 'placed') ? `<ol class="tl">${(o.srv ? realStages(o) : cfg.stages).map((s, i) => `<li class="${i <= st ? 'done' : ''}"><b>${s[0]}</b><small>${i < st ? 'Done' : i === st ? 'Now' : 'Next'}</small></li>`).join('')}</ol>` : ''}
  ${codeCard(o)}${packCard(o)}${outNote(o)}${cfg.trackExtras ? cfg.trackExtras(o, st) : ''}
  <div class="sh"><h2>${esc(o.title)}</h2></div>${kvl([['Order number', o.id], ...(o.lines || []).map(l => [esc(l.q + ' × ' + ITEMS[l.item].n), tl(unitPrice(l) * l.q)]), o.del ? ['Delivery', tl(o.del)] : null, o.fees ? ['Fees', tl(o.fees)] : null, depRow(o.deposit), o.tip ? ['Tip', tl(o.tip)] : null, o.promo ? ['Promo', '−' + tl(o.promo)] : null, offRow(o.title, o.off), ...outRows(o), ['Paid with', PAYS().find(p => p[0] === o.pay)[1]], ['Total', tl(nowTotal(o)), 1]])}
  ${done && !orderOff(o) ? `<div class="dock2"><button type="button" class="btn secondary" data-go="help/${o.id}">Report<span class="vh"> a problem</span></button>${o.rated ? '' : `<button type="button" class="btn primary" data-go="rate/${o.id}">Rate order</button>`}</div>` : ''}
  ${(o.srv ? o.srv.status === 'placed' : !done && (st === 0 || o.sched)) ? `<button type="button" class="btn secondary full" id="cancelBtn" aria-haspopup="dialog" style="margin-top:16px">Cancel order</button>` : ''}
  ${done && o.lines ? `<button type="button" class="btn quiet full" data-reorder="${o.id}" style="margin-top:8px">Order again</button>` : ''}</div>${note()}`; };
after.track = id => { const o = S.orders.find(x => x.id === id); if (!o) return; if (SVC[o.svc].trackView) return SVC[o.svc].afterTrack(o); let last = orderStage(o);
  if (o.srv) followReal(o); else TICK = setInterval(() => { const s = orderStage(o); if (s !== last) { last = s; rerender(); } else { const e = $('tSub'); if (e && !orderDone(o) && !o.sched && o.svc !== 'market') e.textContent = SVC[o.svc].stages[s][1] + ` · about ${etaMin(o)} min`; } }, 3000);
  $('cancelBtn')?.addEventListener('click', () => { openSheet(`<h2 id="sheetT">Cancel this order?</h2><p class="body">${esc(o.title)} · ${tl(o.total)}. ${o.sched ? 'Nothing has been prepared yet.' : 'The store has not started on it yet, so you get all of it back.'}${packs(o).length > 1 ? ' Your other packages are not cancelled.' : ''} The money goes back to where you paid from.</p><div style="display:grid;gap:8px;margin-top:12px"><button type="button" class="btn primary" id="cYes">Cancel order</button><button type="button" class="btn secondary" data-close>Keep order</button></div>`);
    $('cYes').addEventListener('click', async () => { if (!(await API.cmd('/api/services/orders/' + o.id + '/cancel', {}, showErr, {softMissing:true}))) { if (o.srv) { closeSheet(); askReal(o.id); } return; } o.status = 'cancelled'; if (o.srv) realCancelled(o); if (o.pay === 'balance') S.balance += o.total; save(); closeSheet(); say('Order cancelled. ' + (o.srv ? realRefund(o) : tl(o.total) + ' refunded')); rerender(); }); });
  SVC[o.svc].afterTrack && SVC[o.svc].afterTrack(o); };
on('reorder', id => { const o = S.orders.find(x => x.id === id); o.lines.forEach(l => addLine(l.item, l.q, l.opts, l.note)); say('Added to your basket'); go('cart/' + o.store); });

/* rating */
let RT = {};
R.rate = id => { const o = S.orders.find(x => x.id === id); if (!o) return notFound('Rate your order', NO_ORDER); const cfg = SVC[o.svc]; RT = RT.id === id ? RT : {id, s:0, c:0, tags:[], items:{}};
  const starRow = (k, label) => `<div class="field"><span class="lbl" id="l-${k}">${label}</span><div class="stars" role="radiogroup" aria-labelledby="l-${k}">${[1, 2, 3, 4, 5].map(n => `<button type="button" role="radio" data-star="${k}" data-n="${n}" aria-checked="${RT[k] >= n}" aria-label="${n} star${n > 1 ? 's' : ''}">${ico(I.star)}</button>`).join('')}</div></div>`;
  return bar('Rate your order') + `<div class="pad"><h2 class="h">How was ${esc(o.title)}?</h2><p class="body">Ratings are public without your name. Tips can still be changed for an hour.</p>
  ${starRow('s', cfg.rateStore || 'The store')}${o.mode !== 'pickup' && cfg.rateCourier !== false ? starRow('c', 'The courier') : ''}
  ${RT.s && RT.s < 4 ? `<div class="field"><span class="lbl" id="tl">What went wrong?</span><div class="wrapchips" role="group" aria-labelledby="tl">${(cfg.badTags || ['Cold or late', 'Missing item', 'Wrong item', 'Packaging']).map(t => `<button type="button" class="chip" data-rtag="${t}" aria-pressed="${RT.tags.includes(t)}">${t}</button>`).join('')}</div></div>` : ''}
  ${o.lines ? `<div class="sh"><h2>Items</h2></div>${o.lines.map(l => `<div class="line"><span class="main"><b>${esc(ITEMS[l.item].n)}</b></span><div class="chips" role="group" aria-label="Rate ${esc(ITEMS[l.item].n)}" style="margin:0;padding:0"><button type="button" class="chip" data-ritem="${l.item}" data-v="1" aria-pressed="${RT.items[l.item] === 1}">Liked it</button><button type="button" class="chip" data-ritem="${l.item}" data-v="0" aria-pressed="${RT.items[l.item] === 0}">Not for me</button></div></div>`).join('')}` : ''}
  <div class="field" style="margin-top:16px"><label for="rTxt">Comment (optional)</label><textarea id="rTxt" class="giftmsg" maxlength="300" style="min-height:90px" aria-describedby="commentErr"></textarea><p class="err" id="commentErr" hidden></p></div><p class="err" id="rateErr" hidden></p></div>${note()}
  <div class="dock"><button type="button" class="btn primary" id="rateGo">Send rating</button></div>`; };
on('star', (k, t) => { RT[k] = +t.dataset.n; rerender(); });
on('rtag', v => { const i = RT.tags.indexOf(v); i < 0 ? RT.tags.push(v) : RT.tags.splice(i, 1); rerender(); });
on('ritem', (k, t) => { RT.items[k] = +t.dataset.v; rerender(); });
after.rate = id => { const b = $('rateGo'); b?.addEventListener('click', async () => { if (!RT.s) return showErr('rate', 'Choose stars for the store first.'); const o = S.orders.find(x => x.id === id);
  if (o.srv) { // [C3] once per order, on the server; the store sees its stars
    b.disabled = true; const r = await API.cmd('/api/services/orders/' + encodeURIComponent(id) + '/rating', {store:RT.s, courier:RT.c || null, comment:$('rTxt').value.trim() || null}, showErr, {soft:false}); b.disabled = false;
    if (!r) return; }
  o.rated = {...RT, txt:$('rTxt').value}; save(); RT = {}; say('Thanks, your rating was sent'); go('track/' + id); }); };

/* help: report an issue per item, instant refund to balance (Uber Eats / Getir style) */
let HP = {};
R.help = id => { const o = S.orders.find(x => x.id === id); if (!o) return notFound('Help with this order', NO_ORDER); HP = HP.id === id ? HP : {id, kind:null, items:{}};
  if (o.srv && o.srv.status !== 'delivered') return helpLater(o);
  const kinds = SVC[o.svc].helpKinds || [['missing', 'Missing item'], ['wrong', 'Wrong item'], ['quality', 'Quality or damaged'], ['late', 'Very late'], ['other', 'Something else']];
  return bar('Help with this order') + `<div class="pad"><h2 class="h">What went wrong?</h2><p class="body">${esc(o.title)} · ${o.id}</p><div role="radiogroup" aria-label="Problem">${kinds.map(([k, l]) => radio('hk', k, HP.kind, l)).join('')}</div>
  ${HP.kind && HP.kind !== 'late' && HP.kind !== 'other' && o.lines ? `<div class="sh"><h2>Which items?</h2></div>${o.lines.filter(l => !outOf(o, l)).map(l => `<label class="check" style="border-bottom:1px solid var(--line);margin:0"><input type="checkbox" data-hi="${l.k ? esc(l.k) : l.item}"${HP.items[l.k] ? ' checked' : ''}><span style="flex:1">${esc(l.q + ' × ' + ITEMS[l.item].n)}</span><span class="mute">${tl(unitPrice(l) * l.q)}</span></label>`).join('')}` : ''}
  ${HP.kind === 'other' || HP.kind === 'late' ? `<div class="field" style="margin-top:12px"><label for="hTxt">Tell us more</label><textarea id="hTxt" class="giftmsg" maxlength="400"></textarea></div>` : ''}
  <p class="err" id="helpErr" hidden></p>
  <div class="sh"><h2>Other help</h2></div><div class="list"><button type="button" class="row" data-sheet="chat"><span class="tk" aria-hidden="true">${ico(I.chat)}</span><span class="main"><b>Chat with support</b><small>Usually answers in 2 minutes, 24/7</small></span></button></div></div>${note()}
  <div class="dock"><button type="button" class="btn primary" id="helpGo">Send</button></div>`; };
RADIO.hk = v => { HP.kind = v; rerender(); };
after.help = id => { sheet.dataset.ctx = id; document.querySelectorAll('[data-hi]').forEach(c => c.addEventListener('change', () => { HP.items[c.dataset.hi] = c.checked; }));
  $('helpGo')?.addEventListener('click', async () => { const o = S.orders.find(x => x.id === id); if (!HP.kind) return showErr('help', 'Choose what went wrong.');
    const sel = (o.lines || []).filter(l => HP.items[l.k]); if (['missing', 'wrong', 'quality'].includes(HP.kind) && !sel.length) return showErr('help', 'Choose at least one item.');
    const amt = HP.kind === 'late' ? Math.min(o.del || 0, o.total) : sel.reduce((a, l) => a + unitPrice(l) * l.q, 0);
    const srv = await API.cmd('/api/services/orders/' + o.id + '/refund', {kind:HP.kind, lines:sel.map(l => l.k)}, showErr, {softMissing:true}); if (!srv) return;
    /* money goes back the way it was paid: balance now, card in 3–5 working days, cash at the door through support */
    const to = srv.to || (o.pay === 'balance' ? 'balance' : o.pay === 'card' ? 'card' : 'support'); const got = srv.refunded != null ? +srv.refunded : amt;
    if (got > 0) { if (to === 'balance') S.balance += got; o.refund = (o.refund || 0) + got; }
    const msg = to === 'balance' ? `${tl(got)} is back in your SwipeFinance balance now.` : to === 'card' ? `${tl(got)} goes back to your card in 3–5 working days.` : `Support will call you to return ${tl(got)} paid in cash.`;
    save(); openSheet(`<h2 id="sheetT">${got > 0 ? (to === 'balance' ? 'Refund sent' : 'Refund on its way') : 'We got your message'}</h2><p class="body">${got > 0 ? msg + ' You do not need to send anything back.' : 'Support will reply in the app within a few minutes.'}</p><button type="button" class="btn primary full" data-go="track/${id}" style="margin-top:12px">Done</button>`); HP = {}; }); };
SHEETS.chat = () => { const msgs = [['them', 'Hi, this is Deniz from swipe support. How can I help?']];
  const paint = () => { openSheet(`<h2 id="sheetT">Support chat</h2><div class="chat" aria-live="polite">${msgs.map(([w, t]) => `<p class="${w === 'me' ? 'me' : ''}"><small>${w === 'me' ? 'You' : 'Support'}</small>${esc(t)}</p>`).join('')}</div><div style="display:flex;gap:8px"><input id="cMsg" class="inp" aria-label="Message" autocomplete="off"><button type="button" class="btn primary" id="cSend">Send</button></div>`);
    $('cSend').onclick = () => { const v = $('cMsg').value.trim(); if (!v) return; msgs.push(['me', v], ['them', 'Thanks. I am checking this with the store now and will update you here.']); paint(); $('cMsg').focus(); }; };
  paint(); };

/* driver chat (ride) */
const courierChat = (name, presets) => { const msgs = [['them', presets[0]]];
  const paint = () => { openSheet(`<h2 id="sheetT">Message ${esc(name)}</h2><p class="body">Your number stays hidden. Messages are kept for 30 days for safety.</p><div class="chat" aria-live="polite">${msgs.map(([w, t]) => `<p class="${w === 'me' ? 'me' : ''}"><small>${w === 'me' ? 'You' : esc(name)}</small>${esc(t)}</p>`).join('')}</div>
    <div class="wrapchips" role="group" aria-label="Quick replies" style="margin-bottom:8px">${presets.slice(1).map(p => `<button type="button" class="chip" data-qr="${esc(p)}">${esc(p)}</button>`).join('')}</div>
    <div style="display:flex;gap:8px"><input id="cMsg" class="inp" aria-label="Message" autocomplete="off"><button type="button" class="btn primary" id="cSend">Send</button></div>`);
    const send = v => { if (!v) return; msgs.push(['me', v], ['them', 'OK, got it 👍'.replace(' 👍', '') ]); paint(); $('cMsg').focus(); };
    $('cSend').onclick = () => send($('cMsg').value.trim()); sheet.querySelectorAll('[data-qr]').forEach(b => b.onclick = () => send(b.dataset.qr)); };
  paint(); };
/* ───────── the real status of an order: food, express, water, flowers, market ─────────
   o.srv = {status, reason, courier, deliveredAt, refunded, out, empties, address} is the server's word on it, kept with the order so
   every screen says the same and the last known status stays when the connection drops. Orders the server does not know (samples
   from ?demo=full, the offline prototype) have no o.srv and go on with the timer, like rides.
   The words of each service are in SVC[..].real; what the swipe home and the panels share is in /js/orders.js.
   reason, courier and address are written by people: always through esc(). */
const realOf = j => ({status:j.status, reason:j.reason ?? null, courier:j.courier ?? null, deliveredAt:j.deliveredAt ? new Date(j.deliveredAt).getTime() : null, refunded:+j.refunded || 0,
  out:(j.out || []).map(x => ({k:x.k, amount:+x.amount})), empties:+j.empties || 0, address:j.address ?? null,
  code:j.code ?? null, eta:j.eta ? new Date(j.eta).getTime() : null, late:!!j.late, leaveAtDoor:!!j.leaveAtDoor, rated:!!j.rated});
const realStages = o => o.mode === 'pickup' ? [['Order sent'], ['Preparing'], ['Ready to collect'], ['Picked up']] : SVC[o.svc].stages;
const realSlot = o => ORDERS.when(o.svc, o.at, o.sched, NOW()) ?? esc(o.sched);
const realHead = o => { const s = o.srv.status; return s === 'cancelled' ? 'Cancelled' : ORDERS.failed(s) ? ORDERS.failedHead(s) : o.sched && s === 'placed' ? 'Scheduled' : o.sched && s === 'accepted' ? 'Accepted for ' + realSlot(o) : realStages(o)[orderStage(o)][0]; };
/* minutes left by the store's own estimate; 0 when it is planned for later or the estimate has passed. Market takes days, so it shows none. */
const realMin = o => o.sched || o.svc === 'market' || orderDone(o) || o.srv.status === 'ready' && o.mode === 'pickup' ? 0
  : o.srv.eta ? Math.max(1, Math.ceil((o.srv.eta - NOW()) / 60000)) : Math.max(0, Math.ceil(o.etaMin - (NOW() - o.at) / 60000));
const backTo = (o, v) => o.pay === 'balance' ? tl(v) + ' is back in your SwipeFinance balance.' : tl(v) + ' goes back to your card in 3–5 working days.';
const realRefund = o => o.pay === 'door' ? 'You were not charged.' : backTo(o, o.total - (o.srv.refunded || 0));
const realSub = o => { const s = o.srv, c = SVC[o.svc].real, who = s.courier && esc(s.courier), slot = o.sched ? 'For ' + realSlot(o) + '. ' : '';
  if (s.status === 'rejected') return `${s.reason ? `${c.who} said: “${esc(s.reason)}”. ` : c.who + ' could not take your order. '}${realRefund(o)}`;
  if (s.status === 'undelivered') return `The courier could not deliver your order. ${ORDERS.WHY[s.reason] ? ORDERS.WHY[s.reason] + '. ' : ''}${realRefund(o)}`;
  if (s.status === 'cancelled') return (s.reason ? esc(s.reason) + ' ' : '') + realRefund(o);
  if (s.status === 'delivered') return (o.mode === 'pickup' ? 'Picked up' : 'Delivered' + (c.to ? c.to(o) : '')) + (s.deliveredAt ? ' at ' + hm(s.deliveredAt) : '') + '.' + (c.end || '');
  const t = s.status === 'placed' ? c.placed : s.status === 'accepted' ? (o.sched ? c.who + ' has accepted your order' : c.working) :
    s.status === 'picked_up' ? (who ? who + ' has your order' : 'Your courier picked it up') : o.mode === 'pickup' ? 'Your order is waiting for you at the restaurant' : who ? c.packed + '. ' + who + ' is coming to collect it' : c.packed + ' and waiting for a courier';
  return (s.status === 'accepted' ? '' : slot) + t + (s.late ? ` · running late, now about ${hm(s.eta)}` : s.eta && !o.sched ? ` · arrives about ${hm(s.eta)}` : realMin(o) ? ` · about ${realMin(o)} min` : o.sched ? '.' : ''); };
/* [D1] the code the courier asks for at the door, while the order is on its way */
const codeCard = o => !o.srv || !o.srv.code || orderDone(o) ? '' : `<div class="card" id="codeCard" style="margin-bottom:12px"><small>Delivery code</small><b style="font-size:28px;letter-spacing:6px">${esc(o.srv.code)}</b><small class="d">Tell it to the courier when they hand over your order. Nobody from swipe asks for it by phone.</small></div>`;
/* the courier's card, in the step before the last one */
const onTheWay = (o, st) => { if (orderDone(o) || st !== realStages(o).length - 2) return ''; const n = esc(o.srv?.courier || '');
  return `<div class="card" style="margin-bottom:12px"><div class="driver"><span class="av" aria-hidden="true">${n ? esc([...o.srv.courier][0]) : ico(I.user)}</span><div style="flex:1"><b style="margin:0">${n || 'Your courier'}</b><small class="d">On the way</small></div></div></div>`; };

/* items the store took out because it did not have them */
const outOf = (o, l) => o.srv?.out?.find(x => x.k === l.k);
const outSum = o => (o.srv?.out || []).reduce((a, x) => a + x.amount, 0);
const nowTotal = o => o.total - outSum(o);
const outRows = o => (o.lines || []).filter(l => outOf(o, l)).map(l => ['Out of stock: ' + esc(ITEMS[l.item].n), '−' + tl(outOf(o, l).amount)]);
const outNote = o => { const L = (o.lines || []).filter(l => outOf(o, l)); if (!L.length || orderOff(o)) return ''; const v = outSum(o);
  return `<div class="card" id="outNote" style="margin-bottom:12px"><small>Out of stock</small><b>${L.map(l => esc(l.q + ' × ' + ITEMS[l.item].n)).join(', ')}</b><small class="d">${o.pay === 'door' ? (orderDone(o) ? 'You paid ' : 'You pay ') + tl(v) + ' less at the door.' : backTo(o, v)}</small></div>`; };

/* the packages of one market basket: each has a seller, a status and money of its own */
const packs = o => ORDERS.packages(o, S.orders);
const packNo = o => { const L = packs(o); return L.length > 1 ? `package ${L.indexOf(o) + 1} of ${L.length}` : ''; };
const statusOf = o => o.srv ? o.srv.status : o.status;
const restOf = o => orderOff(o) ? ORDERS.rest(o, S.orders, statusOf) : '';
const packCard = o => { const L = packs(o), rest = restOf(o); if (L.length < 2) return '';
  return `${rest ? `<p class="risk strong" id="restNote">Only the package from ${esc(o.title)} was ${o.srv?.status === 'undelivered' ? 'not delivered' : statusOf(o)}. ${esc(rest)}</p>` : ''}
  <div class="sh"><h2>One purchase, ${L.length} packages</h2></div><div class="list" id="packs">${L.map((x, i) => { const main = `<span class="main"><b>${esc(x.title)}</b><small>Package ${i + 1} of ${L.length}${x === o ? ' · this one' : ''}</small></span><span class="val"><b>${tl(nowTotal(x))}</b><small class="stt ${orderOff(x) ? 'cancelled' : orderDone(x) ? 'filled' : 'open'}">${realHead(x)}</small></span>`;
    return x === o ? `<div class="row" data-pack="${x.id}">${main}</div>` : `<button type="button" class="row" data-pack="${x.id}" data-go="track/${x.id}">${main}</button>`; }).join('')}</div>
  <p class="body" style="margin-top:8px">Paid together: ${tl(L.reduce((a, x) => a + x.total, 0))}. Each seller sends its own package.</p>`; };

/* help before the order is there: the server refunds only delivered orders */
const helpLater = o => bar('Help with this order') + `<div class="pad"><h2 class="h">${orderOff(o) ? realHead(o) : 'Not delivered yet'}</h2><p class="body">${esc(o.title)} · ${o.id}</p>
  <p class="body">${orderOff(o) ? realSub(o) : 'You can report a missing or wrong item here once your order is delivered.' + (o.srv.status === 'placed' ? ` Until ${lcf(SVC[o.svc].real.who)} accepts it, you can cancel it on the order page.` : '')}</p>
  <div class="sh"><h2>Other help</h2></div><div class="list"><button type="button" class="row" data-sheet="chat"><span class="tk" aria-hidden="true">${ico(I.chat)}</span><span class="main"><b>Chat with support</b><small>Usually answers in 2 minutes, 24/7</small></span></button></div></div>${note()}`;

/* asking the server: every 4 seconds on the tracking page, every 15 on Home and Activity while an order is open.
   One request at a time, none while the page is hidden, and nothing is saved or repainted unless something changed. */
let asking = false, realGen = 0;
const openReal = () => S.orders.some(o => o.srv && !orderDone(o));
/* told once per order, see ORDERS.failedNote. rejAt is when the customer's app first heard that the order failed; the home cards
   show it for two minutes from then. */
const tellFailed = (o, status) => { o.rejAt = NOW(); const n = ORDERS.failedNote(o, status, restOf(o)); if (!S.inbox.some(x => x.id === n.id)) S.inbox.unshift(n); };
const justFailed = () => S.orders.find(o => ORDERS.failed(o.srv?.status) && NOW() - (o.rejAt || 0) < 120000);
/* [C4] one note per order and step, so another tab, a reload or the other page can not repeat it */
const STEP_NOTES = {accepted:['acc-', o => `${SVC[o.svc].name}: ${o.title} accepted your order`, s => s.eta ? `Arrives about ${hm(s.eta)}` : 'It is being prepared'],
  picked_up:['way-', o => `${SVC[o.svc].name}: your order is on the way`, s => (s.courier ? esc(s.courier) + ' is bringing it' : 'Your courier is bringing it') + (s.code && !s.leaveAtDoor ? `. Your code is ${s.code}` : '')],
  delivered:['del-', o => `${SVC[o.svc].name}: delivered`, () => 'Enjoy. You can rate your order'],
  cancelled:['exp-', o => `${SVC[o.svc].name}: order cancelled`, s => (s.reason ? s.reason + ' ' : '') + 'Your money is on its way back']};
const tellStep = (o, was, n) => { const add = x => { if (!S.inbox.some(y => y.id === x.id)) S.inbox.unshift(x); };
  const k = STEP_NOTES[n.status]; if (k && was.status !== n.status && (n.status !== 'cancelled' || n.reason)) add({id:k[0] + o.id, t:k[1](o), d:k[2](n), go:'track/' + o.id, read:false});
  if (n.late && !was.late) add({id:'late-' + o.id, t:`${SVC[o.svc].name}: running late`, d:n.eta ? `${o.title} needs more time. New time about ${hm(n.eta)}` : `${o.title} needs more time`, go:'track/' + o.id, read:false}); };
const takeReal = rows => { const ids = [], failed = []; let money = false;
  for (const j of rows) { const o = ORDERS.has(j.svc) && S.orders.find(x => x.id === j.id); if (!o) continue;
    const n = realOf(j), was = o.srv && realOf(o.srv);
    if (was && JSON.stringify(was) === JSON.stringify(n)) continue;
    o.srv = n; o.status = n.status === 'cancelled' ? 'cancelled' : 'placed'; ids.push(o.id);
    if (ORDERS.failed(n.status) && was?.status !== n.status) failed.push(o);
    if (was) tellStep(o, was, n);
    if (n.rated && !o.rated) o.rated = true;
    if (was && (was.refunded !== n.refunded || was.status !== n.status && (ORDERS.failed(n.status) || n.status === 'cancelled'))) money = true; }
  failed.forEach(o => tellFailed(o, o.srv.status)); // after the loop: the note also says how the other packages are
  return {ids, money}; };
const askReal = async id => { if (asking || !API.online || !API.ready || document.hidden) return; asking = true; const gen = realGen;
  try { const r = await API.req('GET', '/api/services/orders' + (id ? '/' + encodeURIComponent(id) : '')); if (gen !== realGen) return; // answered before a step of our own went through
    const {ids, money} = takeReal([].concat(r)); if (!ids.length) return;
    if (money) await API.req('GET', '/api/state/svc').then(s => { API.overlay = {...API.overlay, balances:s.balances}; }).catch(() => {}); // the refund
    save(); const [r0, arg] = (location.hash.slice(1) || 'home').split('/');
    if (['home', 'orders', 'inbox'].includes(r0) || ['track', 'help'].includes(r0) && ids.includes(decodeURIComponent(arg || '')) || r0 === 'track' && packs(S.orders.find(x => x.id === decodeURIComponent(arg || '')) || {}).some(x => ids.includes(x.id))) rerender(); // other screens may hold typed text
  } catch (e) { /* no connection: the last known status stays */ } finally { asking = false; } };
const realCancelled = o => { realGen++; o.srv.status = 'cancelled'; };
/* the page of one package also shows the others, so it asks for all of them */
const askFor = o => askReal(packs(o).length > 1 ? null : o.id);
const followReal = o => { if (packs(o).every(orderDone)) return; let shown = realSub(o); askFor(o);
  TICK = setInterval(() => { askFor(o); const t = realSub(o), e = $('tSub'); if (e && t !== shown) { shown = t; e.innerHTML = t; } }, 4000); };
const onLists = () => ['home', 'orders'].includes(ROUTE.split('/')[0]);
setInterval(() => { if (onLists() && openReal()) askReal(); }, 15000);
setInterval(() => { const c = ROUTE === 'home' && document.querySelector('.live'); if (c && !justFailed() && S.orders.some(o => 'track/' + o.id === c.dataset.go && ORDERS.failed(o.srv?.status))) rerender(); }, 5000); // its two minutes are over
addEventListener('hashchange', () => { if (onLists() && openReal()) askReal(); });
document.addEventListener('visibilitychange', () => { if (document.hidden || !openReal()) return; if (onLists()) askReal(); else if (ROUTE.startsWith('track/')) { const o = S.orders.find(x => x.id === decodeURIComponent(ROUTE.slice(6))); if (o) askFor(o); } });
API.whenReady().then(() => { if (S.orders.some(o => ORDERS.has(o.svc) && !(o.srv && orderDone(o)))) askReal(); });
/* swipe food — benchmarks: Uber Eats, DoorDash, Yemeksepeti, Getir Yemek */
SVC.food = {name:'Food', home:'food', prefix:'F', tag:() => tagOf('food'), plusFreeOver:300, smallOrder:25, serviceFee:0.02, tips:[0, 20, 40, 60], payAtDoor:true,
  modes:[['delivery', 'Delivery'], ['pickup', 'Pickup']], dropoff:true, notePh:'For example: no onions, sauce on the side',
  stages:[['Order sent', 'Waiting for the restaurant to accept'], ['Preparing', 'The restaurant is cooking your order'], ['On the way', 'Your courier picked it up'], ['Delivered', 'Enjoy your meal']],
  doneText:o => o.mode === 'pickup' ? 'Picked up. Enjoy your meal.' : 'Delivered at ' + hm(o.at + 3 * STAGE_MS) + '.', badTags:['Cold or late', 'Missing item', 'Wrong item', 'Taste', 'Packaging', 'Portion size'],
  legal:'Allergy? Tell the restaurant in the item note and check with them; we cannot promise any dish is free from allergens.',
  cartExtras:st => `<div class="sh"><h2>Extras</h2></div>${sw('utensils', 'Cutlery and napkins', 'Off by default to cut waste', S.utensils)}
    <button type="button" class="row" data-go="group/${st.id}"><span class="tk" aria-hidden="true">${ico(I.users)}</span><span class="main"><b>${GROUP && GROUP.store === st.id ? 'Group order is open' : 'Start a group order'}</b><small>${GROUP && GROUP.store === st.id ? pl(GROUP.people.length, 'person', 'people') + ' added items' : 'Share a link, everyone adds their own food'}</small></span></button>`,
  trackExtras:(o, st) => orderOff(o) ? '' : o.mode === 'pickup' ? `<div class="card" style="margin-bottom:12px"><small>Pick up at</small><b>${esc(STORES[o.store].n)}</b><small class="d">${esc(STORES[o.store].addr)}. Show order number ${o.id.slice(-4)} at the counter.</small></div>` :
    onTheWay(o, st) || (o.extra.dropPhoto || (orderDone(o) && o.dropoff === 'leave') ? '<p class="body">Left at the door. Photo sent to your notifications.</p>' : ''),
  real:{who:'The restaurant', placed:'Waiting for the restaurant to accept', working:'The restaurant is cooking your order', packed:'Packed', end:' Enjoy your meal.'}
};
let GROUP = null;

addStore({id:'b-burger', svc:'food', n:'Burger Yard', mono:'BY', cuisine:'Burgers', area:'Moda', addr:'Moda Caddesi 12, Kadıköy', rating:4.7, reviews:2841, eta:[20, 30], fee:29, min:200, price:2, diet:['halal'], offer:'20% off orders over ₺500', deal:{pct:20, min:500}, pickup:false, hours:'11:00–01:00', items:[
  {id:'f1', sec:'Popular', n:'Smash burger', d:'Two smashed beef patties, cheddar, pickles, house sauce', price:385, pop:1, rate:96, opts:[{n:'Side', req:1, c:[['No side', 0], ['Fries', 65], ['Sweet potato fries', 85]]}, {n:'Extras', max:3, c:[['Extra patty', 110], ['Bacon (beef)', 60], ['Jalapeños', 20]]}]},
  {id:'f2', sec:'Popular', n:'Chicken burger', d:'Crispy chicken thigh, slaw, honey mustard', price:345, rate:92, opts:[{n:'Side', req:1, c:[['No side', 0], ['Fries', 65]]}]},
  {id:'f3', sec:'Burgers', n:'Mushroom swiss', d:'Beef patty, sautéed mushrooms, swiss cheese', price:410, rate:90},
  {id:'f4', sec:'Burgers', n:'Plant burger', d:'Pea-protein patty, vegan cheese, tomato, lettuce', price:395, tags:['Vegan'], rate:88},
  {id:'f5', sec:'Sides', n:'Fries', d:'Skin-on, sea salt', price:95, tags:['Vegan']},
  {id:'f6', sec:'Drinks', n:'Ayran', d:'300 ml', price:45},
  {id:'f7', sec:'Drinks', n:'Lemonade', d:'Homemade, 330 ml', price:75, tags:['Vegan']}]});
addStore({id:'b-doner', svc:'food', n:'Ocakbaşı Kadıköy', mono:'OK', cuisine:'Turkish · Kebab', area:'Kadıköy', addr:'Serasker Caddesi 7, Kadıköy', rating:4.8, reviews:6120, eta:[25, 35], fee:0, min:150, price:2, diet:['halal'], hours:'10:00–02:00', items:[
  {id:'f10', sec:'Popular', n:'Chicken döner wrap', d:'Lavash, tomato, pickles, garlic sauce', price:245, pop:1, rate:97, opts:[{n:'Size', req:1, def:'Regular', c:[['Regular', 0], ['Large', 60]]}]},
  {id:'f11', sec:'Popular', n:'Adana kebab portion', d:'Spicy minced lamb, bulgur, grilled pepper, onion salad', price:465, rate:95},
  {id:'f12', sec:'Kebabs', n:'Urfa kebab portion', d:'Mild minced lamb, bulgur, grilled tomato', price:465},
  {id:'f13', sec:'Kebabs', n:'Lahmacun', d:'Thin crust, minced meat, with parsley and lemon', price:120, rate:94},
  {id:'f14', sec:'Starters', n:'Mercimek soup', d:'Red lentil soup with lemon', price:110, tags:['Vegan']},
  {id:'f15', sec:'Desserts', n:'Künefe', d:'Hot shredded pastry with cheese and syrup', price:210, tags:['Vegetarian']}]});
addStore({id:'b-green', svc:'food', n:'Green Bowl', mono:'GB', cuisine:'Healthy · Bowls', area:'Moda', addr:'Bahariye Caddesi 30, Kadıköy', rating:4.6, reviews:1310, eta:[15, 25], fee:35, min:180, price:2, diet:['vegan', 'vegetarian', 'glutenfree'], items:[
  {id:'f20', sec:'Bowls', n:'Falafel bowl', d:'Falafel, hummus, quinoa, pickled cabbage, tahini', price:320, tags:['Vegan'], pop:1, info:[['Energy', '640 kcal'], ['Protein', '22 g']]},
  {id:'f21', sec:'Bowls', n:'Salmon poke', d:'Salmon, rice, edamame, mango, sesame', price:465, info:[['Energy', '710 kcal'], ['Protein', '38 g']]},
  {id:'f22', sec:'Bowls', n:'Chicken caesar bowl', d:'Grilled chicken, romaine, parmesan, gluten-free croutons', price:355, tags:['Gluten-free'], info:[['Energy', '580 kcal']]},
  {id:'f23', sec:'Drinks', n:'Cold-pressed green juice', d:'Apple, celery, ginger, 330 ml', price:140, tags:['Vegan']}]});
addStore({id:'b-pizza', svc:'food', n:'Forno Napoli', mono:'FN', cuisine:'Pizza · Italian', area:'Caferağa', addr:'Moda Caddesi 88, Kadıköy', rating:4.5, reviews:3402, eta:[30, 40], fee:39, min:250, price:3, diet:['vegetarian'], offer:'Free tiramisu over ₺700', items:[
  {id:'f30', sec:'Pizza', n:'Margherita', d:'San Marzano tomato, fior di latte, basil', price:360, tags:['Vegetarian'], pop:1, opts:[{n:'Size', req:1, def:'32 cm', c:[['32 cm', 0], ['40 cm', 120]]}, {n:'Extras', max:4, c:[['Burrata', 140], ['Spicy salami', 90], ['Mushrooms', 50], ['Olives', 40]]}]},
  {id:'f31', sec:'Pizza', n:'Diavola', d:'Tomato, mozzarella, spicy beef salami', price:420, opts:[{n:'Size', req:1, def:'32 cm', c:[['32 cm', 0], ['40 cm', 120]]}]},
  {id:'f32', sec:'Pasta', n:'Cacio e pepe', d:'Tonnarelli, pecorino, black pepper', price:330, tags:['Vegetarian']},
  {id:'f33', sec:'Desserts', n:'Tiramisu', d:'Mascarpone, espresso, cocoa', price:190, tags:['Vegetarian']}]});
addStore({id:'b-sushi', svc:'food', n:'Kaito Sushi', mono:'KS', cuisine:'Sushi · Japanese', area:'Acıbadem', addr:'Acıbadem Caddesi 51, Kadıköy', rating:4.4, reviews:980, eta:[35, 50], fee:45, min:400, price:3, diet:[], closed:true, items:[
  {id:'f40', sec:'Rolls', n:'Salmon avocado roll', d:'8 pieces', price:420}, {id:'f41', sec:'Rolls', n:'Vegetable roll', d:'8 pieces, cucumber, avocado, carrot', price:290, tags:['Vegan']},
  {id:'f42', sec:'Sets', n:'Sushi set for two', d:'24 pieces, miso soup ×2', price:1250}]});
addStore({id:'b-cafe', svc:'food', n:'Moda Kahve', mono:'MK', cuisine:'Coffee · Breakfast', area:'Moda', addr:'Şair Nefi Sokak 3, Kadıköy', rating:4.9, reviews:742, eta:[10, 20], fee:19, min:100, price:1, diet:['vegetarian'], pickup:false, items:[
  {id:'f50', sec:'Coffee', n:'Flat white', d:'Double ristretto, steamed milk', price:135, opts:[{n:'Milk', req:1, def:'Whole milk', c:[['Whole milk', 0], ['Oat milk', 20], ['Lactose-free', 15]]}, {n:'Size', req:1, def:'Regular', c:[['Regular', 0], ['Large', 25]]}]},
  {id:'f51', sec:'Coffee', n:'Turkish coffee', d:'With lokum', price:95},
  {id:'f52', sec:'Breakfast', n:'Menemen', d:'Eggs, tomato, pepper, with bread', price:220, tags:['Vegetarian'], pop:1},
  {id:'f53', sec:'Breakfast', n:'Simit and cheese plate', d:'Simit, white cheese, olives, tomato', price:195, tags:['Vegetarian']}]});

let FF = {q:'', cui:'All', sort:'rec', diet:[], free:false, top:false, fast:false, offers:false, pickup:false};
const CUISINES = ['All', 'Burgers', 'Turkish', 'Pizza', 'Healthy', 'Sushi', 'Coffee'];
const foodList = () => { let L = Object.values(STORES).filter(s => s.svc === 'food');
  if (FF.cui !== 'All') L = L.filter(s => s.cuisine.includes(FF.cui));
  if (FF.diet.length) L = L.filter(s => FF.diet.every(d => s.diet.includes(d)));
  if (FF.free) L = L.filter(s => s.fee === 0 || S.plus); if (FF.top) L = L.filter(s => s.rating >= 4.5); if (FF.fast) L = L.filter(s => s.eta[1] <= 30); if (FF.offers) L = L.filter(s => s.offer);
  const k = {rec:s => -(s.rating * 100 - s.eta[0]), rating:s => -s.rating, time:s => s.eta[0], fee:s => s.fee}[FF.sort]; L.sort((a, b) => (a.closed ? 1 : 0) - (b.closed ? 1 : 0) || k(a) - k(b)); return L; };
R.food = () => { const L = foodList(); const nf = [FF.free, FF.top, FF.fast, FF.offers].filter(Boolean).length + FF.diet.length;
  return bar('Food', `<button class="ic" type="button" data-go="search" aria-label="Search food">${ico(I.search)}</button>${basketBtn()}`) + `<div class="pad"><div style="margin-top:12px">${addrBtn()}</div>
  <button type="button" class="card" data-go="whattoeat" style="margin-top:12px"><small>Not sure? · generated suggestion</small><b>What should I eat?</b><small class="d">Three picks from your past orders and today's top-rated dishes nearby.</small></button>
  <div class="chips" role="group" aria-label="Cuisine" style="margin-top:16px">${CUISINES.map(c => `<button type="button" class="chip" data-cui="${c}" aria-pressed="${FF.cui === c}">${c}</button>`).join('')}</div>
  <div class="chips" role="group" aria-label="Quick filters" style="margin-top:8px"><button type="button" class="chip" data-sheet="ffilter" aria-haspopup="dialog">${ico(I.filter)}<span class="vh">All filters</span> Filters${nf ? `<span class="cnt">${nf}</span>` : ''}</button>
  ${[['free', 'Free delivery'], ['top', 'Rated 4.5+'], ['fast', 'Under 30 min'], ['offers', 'Offers']].map(([k, l]) => `<button type="button" class="chip" data-ff="${k}" aria-pressed="${FF[k]}">${l}</button>`).join('')}</div>
  <div class="sh"><h2>${L.length ? pl(L.length, 'restaurant') : 'No restaurants'}</h2><label class="vh" for="fSort">Sort by</label><span class="selw" style="width:190px"><select id="fSort" class="inp" style="min-height:44px">${[['rec', 'Recommended'], ['rating', 'Rating'], ['time', 'Delivery time'], ['fee', 'Delivery fee']].map(([k, l]) => `<option value="${k}"${FF.sort === k ? ' selected' : ''}>${l}</option>`).join('')}</select></span></div>
  <div class="list">${L.map(storeLine).join('') || '<p class="empty">Nothing matches these filters. <button type="button" class="btn quiet" data-ffreset style="min-height:44px;margin-left:6px">Clear filters</button></p>'}</div></div>${note()}`; };
after.food = () => { $('fSort').addEventListener('change', e => { FF.sort = e.target.value; rerender(); }); };
on('cui', v => { FF.cui = v; rerender(); });
on('ff', k => { FF[k] = !FF[k]; rerender(); });
on('ffreset', () => { FF = {...FF, diet:[], free:false, top:false, fast:false, offers:false, cui:'All'}; rerender(); });
SHEETS.ffilter = () => { const D = [['vegan', 'Vegan'], ['vegetarian', 'Vegetarian'], ['glutenfree', 'Gluten-free'], ['halal', 'Halal']];
  openSheet(`<h2 id="sheetT">Filters</h2><div class="field" style="margin-top:12px"><span class="lbl" id="dietl">Dietary</span><div class="wrapchips" role="group" aria-labelledby="dietl">${D.map(([k, l]) => `<button type="button" class="chip" data-fdiet="${k}" aria-pressed="${FF.diet.includes(k)}">${l}</button>`).join('')}</div></div>
  <p class="body">Dietary labels come from the restaurant. Check allergens with them if it matters for your health.</p><div style="display:grid;gap:8px;margin-top:12px"><button type="button" class="btn primary" data-fapply>Show restaurants</button><button type="button" class="btn secondary" data-ffreset>Clear all</button></div>`); };
on('fdiet', (k, t) => { const i = FF.diet.indexOf(k); i < 0 ? FF.diet.push(k) : FF.diet.splice(i, 1); t.setAttribute('aria-pressed', i < 0); });
on('fapply', () => { closeSheet(); rerender(); });

/* group order (Uber Eats / DoorDash) */
R.group = id => { const st = STORES[id]; if (!st) return notFound('Group order', 'This store is not available.'); if (!GROUP || GROUP.store !== id) GROUP = {store:id, people:[{n:'You', items:cartCount(id)}, {n:'Elif', items:2, sum:575}, {n:'Can', items:1, sum:385}], limit:0, deadline:'19:30'};
  return bar('Group order') + `<div class="pad"><h2 class="h">${esc(st.n)}</h2><p class="body">Everyone adds their own food to one basket. You pay and place the order.</p>
  <div class="card"><small>Invite link</small><b style="word-break:break-all">swipe.app/g/${id.slice(2)}-7Q4</b><button type="button" class="btn secondary full" data-msg="Link copied" style="margin-top:8px">Copy link</button></div>
  <div class="sh"><h2>People</h2></div><div class="list">${GROUP.people.map(p => `<div class="row"><span class="tk" aria-hidden="true">${p.n[0]}</span><span class="main"><b>${p.n}</b><small>${p.n === 'You' ? pl(cartCount(id), 'item') + ' · ' + tl(cartSub(id)) : pl(p.items, 'item') + ' · ' + tl(p.sum) + ' · ready'}</small></span></div>`).join('')}</div>
  <div class="field" style="margin-top:16px"><label for="gLim">Spending limit per person (optional)</label><input id="gLim" class="inp" inputmode="numeric" placeholder="No limit" value="${GROUP.limit || ''}"></div>
  <div class="field"><label for="gDl">Order by</label><span class="selw"><select id="gDl" class="inp">${['19:00', '19:30', '20:00', '20:30', '21:00'].map(t => `<option${GROUP.deadline === t ? ' selected' : ''}>${t}</option>`).join('')}</select></span></div>
  <p class="body">Each person can pay you back through SwipeFinance after the order.</p></div>${note()}
  <div class="dock"><button type="button" class="btn secondary" data-go="store/${id}">Add my items</button><button type="button" class="btn primary" data-gplace="${id}">Review<span class="vh"> group</span> basket</button></div>`; };
on('gplace', id => { GROUP.people.filter(p => p.n !== 'You').forEach((p, i) => addLine(p.n === 'Elif' ? (STORES[id].svc === 'food' ? storeItems(id)[1].id : storeItems(id)[0].id) : storeItems(id)[0].id, 1, {}, 'For ' + p.n)); GROUP.people.forEach(p => { if (p.n !== 'You') p.items = 0; }); say('Everyone’s items are in the basket'); go('cart/' + id); });

/* AI suggestion (Getir "Ne Yesem") — labelled as generated */
R.whattoeat = () => { const picks = [['f52', 'You often order breakfast on Saturdays.'], ['f20', 'Top-rated vegan dish within 25 minutes.'], ['f10', 'Most reordered dish near you this week.']];
  return bar('What should I eat?', basketBtn()) + `<div class="pad"><div class="ai" style="margin-top:16px"><small class="mute" style="font-size:12px">Generated suggestion · can be wrong · not health advice</small>
  <ul>${picks.map(([id, why]) => `<li><b>${esc(ITEMS[id].n)}</b> from ${esc(STORES[ITEMS[id].store].n)}. ${why}</li>`).join('')}</ul><p class="src">Based on your orders in swipe and public ratings. Turn this off in Account › Privacy.</p></div>
  <div class="list" style="margin-top:16px">${picks.map(([id]) => { const it = ITEMS[id]; return `<button type="button" class="row" data-go="store/${it.store}"><span class="tk" aria-hidden="true">${ico(I.food)}</span><span class="main"><b>${esc(it.n)}</b><small>${esc(STORES[it.store].n)} · ${tl(it.price)}</small></span></button>`; }).join('')}</div></div>${note()}`; };
/* swipe express — benchmarks: Getir, Getir Büyük, Instacart, Gopuff */
SVC.express = {name:'Express', home:'store/x-swipe', prefix:'X', tag:() => tagOf('express'), plusFreeOver:250, smallOrder:30, bag:4, replacements:true, minBar:true, tips:[0, 15, 30, 45], itemNote:false, stageMs:12000,
  real:{who:'The store', placed:'Waiting for the store to accept', working:'We are picking your items', packed:'Packed'},
  stages:[['Order received', 'We are picking your items'], ['Packed', 'Checked and bagged'], ['On the way', 'Your courier is on the way'], ['Delivered', 'At your door']],
  doneText:o => 'Delivered at ' + hm(o.at + 3 * 12000) + '.',
  badTags:['Missing item', 'Damaged', 'Short expiry date', 'Wrong replacement', 'Late'],
  checkoutExtras:st => { const age = (S.carts[st.id] || []).some(l => ITEMS[l.item].age); return `<div class="sh"><h2>If something is out of stock</h2></div><div role="radiogroup" aria-label="Replacements">${Object.entries(REPL).map(([k, l]) => radio('repl', k, replOf(S.repl), l, REPL_D[k])).join('')}</div><p class="body">This is for every item. You can also choose per item in the basket.</p>${age ? '<p class="risk strong">Your basket has items for 18 and over. Have your ID ready; the courier checks it at the door.</p>' : ''}`; },
  cartExtras:st => `<div class="sh"><h2>Bags</h2></div><p class="body">Paper bags, ₺4 per order. Leave a note if you want no bags and we pack in a box.</p>`,
  trackExtras:(o, st) => onTheWay(o, st)
};
const P = (id, sec, n, price, unit, extra={}) => ({id, sec, n, price, unit, th:extra.th, ...extra, d:extra.d || unit});
addStore({id:'x-swipe', svc:'express', n:'swipe express', mono:'sx', cuisine:'Groceries in minutes', area:'Moda store', addr:'Moda store, Kadıköy', rating:4.8, reviews:18420, eta:[10, 15], fee:19, min:150, hours:'Open 24 hours', items:[
  P('x1', 'Fruit and vegetables', 'Bananas', 74.9, '1 kg', {info:[['Origin', 'Türkiye, Anamur'], ['Price per kg', '₺74.90']], sub:'Bananas, imported'}),
  P('x2', 'Fruit and vegetables', 'Tomatoes', 49.9, '1 kg', {was:64.9, info:[['Origin', 'Antalya'], ['Price per kg', '₺49.90']]}),
  P('x3', 'Fruit and vegetables', 'Avocado', 39.9, '1 piece', {info:[['Origin', 'Mersin']]}),
  P('x4', 'Fruit and vegetables', 'Lemons', 29.9, '500 g', {info:[['Price per kg', '₺59.80']]}),
  P('x10', 'Dairy and eggs', 'Whole milk', 42.5, '1 L', {info:[['Brand', 'Sütaş'], ['Price per litre', '₺42.50'], ['Best before', 'At least 5 days']], sub:'Whole milk, another brand'}),
  P('x11', 'Dairy and eggs', 'Free-range eggs', 119.9, '15 pieces', {info:[['Size', 'Medium'], ['Price per egg', '₺7.99']]}),
  P('x12', 'Dairy and eggs', 'White cheese', 189.9, '500 g', {info:[['Price per kg', '₺379.80'], ['Allergens', 'Milk']]}),
  P('x13', 'Dairy and eggs', 'Strained yoghurt', 79.9, '750 g', {info:[['Price per kg', '₺106.53'], ['Allergens', 'Milk']]}),
  P('x20', 'Bakery', 'Sourdough bread', 64.9, '700 g', {info:[['Baked', 'This morning'], ['Allergens', 'Wheat gluten']]}),
  P('x21', 'Bakery', 'Simit', 15, '1 piece', {info:[['Allergens', 'Wheat gluten, sesame']]}),
  P('x30', 'Drinks', 'Sparkling water', 59.9, '6 × 200 ml', {info:[['Price per litre', '₺49.92']]}),
  P('x31', 'Drinks', 'Cold brew coffee', 69.9, '250 ml', {out:1}),
  P('x32', 'Drinks', 'Red wine', 449.9, '750 ml', {age:1, info:[['Region', 'Thrace'], ['Alcohol', '13.5%']], max:6}),
  P('x40', 'Household', 'Dishwasher tablets', 249.9, '40 pieces', {was:299.9, info:[['Price per wash', '₺6.25']]}),
  P('x41', 'Household', 'Kitchen roll', 89.9, '4 rolls'),
  P('x50', 'Baby', 'Nappies, size 4', 389.9, '44 pieces', {info:[['Price per nappy', '₺8.86']]}),
  P('x60', 'Pet', 'Cat food, chicken', 34.9, '85 g', {info:[['Price per kg', '₺410.59']]})]});
const AISLES = [...new Set(storeItems('x-swipe').map(i => i.sec))];
let XA = 'All';
SVC.express.storeView = st => { const items = storeItems(st.id).filter(i => XA === 'All' || i.sec === XA); const deals = storeItems(st.id).filter(i => i.was);
  return bar(esc(st.n), `<button class="ic" type="button" data-go="search" aria-label="Search groceries">${ico(I.search)}</button>${basketBtn(st.id)}`) + `<div class="pad"><div style="margin-top:12px;display:flex;justify-content:space-between;align-items:center">${addrBtn()}<span class="status open"><i aria-hidden="true"></i>${st.eta[0]}–${st.eta[1]} min</span></div>
  <div class="tiles" style="grid-template-columns:repeat(3,minmax(0,1fr))"><button type="button" class="qa" data-go="xlist"><span class="bx">${ico(I.camera)}</span>Photo of my list</button><button type="button" class="qa" data-go="xready"><span class="bx">${ico(I.repeat)}</span>Ready basket</button><button type="button" class="qa" data-go="xlists"><span class="bx">${ico(I.list)}</span>My lists</button></div>
  ${deals.length && XA === 'All' ? `<div class="sh"><h2>Deals this week</h2></div><div class="pgrid">${deals.map(pcard).join('')}</div>` : ''}
  <div class="chips" role="group" aria-label="Aisles" style="margin-top:20px">${['All', ...AISLES].map(a => `<button type="button" class="chip" data-xa="${esc(a)}" aria-pressed="${XA === a}">${esc(a)}</button>`).join('')}</div>
  ${(XA === 'All' ? AISLES : [XA]).map(a => `<div class="sh"><h2>${esc(a)}</h2></div><div class="pgrid">${items.filter(i => i.sec === a).map(pcard).join('')}</div>`).join('')}
  </div>${note('Design sample: products, prices and stock are example values.')}${cartDock(st)}`; };
const pcard = it => `<div class="pc"><button type="button" class="open" data-item="${it.id}" aria-haspopup="dialog"><span class="ph2" aria-hidden="true">${it.was ? `<span class="badge">−${Math.round((1 - it.price / it.was) * 100)}%</span>` : ''}${it.age ? '<span class="badge q">18+</span>' : ''}${esc(it.n)}${API.pic(it.id)}</span><span><b>${tl(it.price)}</b>${it.was ? `<span class="vh">, was </span><span class="was">${tl(it.was)}</span>` : ''}</span><span class="nm">${esc(it.n)}</span><small>${esc(it.unit)}${it.info && it.info.find(r => r[0].startsWith('Price per')) ? ' · ' + it.info.find(r => r[0].startsWith('Price per'))[1] + '/' + it.info.find(r => r[0].startsWith('Price per'))[0].slice(10) : ''}</small></button>${addCtl(it)}</div>`;
on('xa', v => { XA = v; rerender(); });

/* per-item replacement choice in the basket */
SVC.express.cartExtras = st => `<div class="sh"><h2>Replacements</h2></div><div role="radiogroup" aria-label="If something is out of stock">${Object.entries(REPL).map(([k, l]) => radio('repl', k, replOf(S.repl), l)).join('')}</div><div class="sh"><h2>Bags</h2></div><p class="body">Paper bags, ₺4 per order.</p>`;

/* photo of a paper list -> basket (Getir "Alışveriş Listem"), labelled as generated */
let XL = null;
R.xlist = () => bar('Photo of my list') + `<div class="pad"><h2 class="h">Turn a paper list into a basket</h2><p class="body">Take a photo of your list. We read it and choose products you bought before; you check everything before it goes in the basket.</p>
  ${XL ? `<div class="ai"><small class="mute" style="font-size:12px">Read from your photo · generated · check before adding</small><div class="list" style="margin-top:8px">${XL.map((r, i) => `<label class="check" style="border-bottom:1px solid var(--line);margin:0"><input type="checkbox" data-xl="${i}"${r.on ? ' checked' : ''}><span style="flex:1">“${esc(r.w)}” → ${esc(ITEMS[r.id].n)}, ${esc(ITEMS[r.id].unit)}</span><span class="mute">${tl(ITEMS[r.id].price)}</span></label>`).join('')}</div><p class="src">Could not read: “kahve filtresi”. Search for it yourself.</p></div>` :
  `<button type="button" class="btn primary full" id="xShot" style="margin-top:16px">${ico(I.camera)}Take a photo</button><button type="button" class="btn secondary full" id="xShot2" style="margin-top:8px">Choose from photos</button>`}</div>${note()}
  ${XL ? `<div class="dock"><button type="button" class="btn secondary" data-xlreset>Start again</button><button type="button" class="btn primary" data-xladd>Add ${XL.filter(r => r.on).length} to basket</button></div>` : ''}`;
after.xlist = () => { const run = () => { $('view').querySelector('.pad').insertAdjacentHTML('beforeend', '<p class="body" role="status">Reading your list…</p>'); setTimeout(() => { XL = [['süt', 'x10'], ['ekmek', 'x20'], ['yumurta', 'x11'], ['domates', 'x2'], ['muz', 'x1']].map(([w, id]) => ({w, id, on:true})); rerender(); }, 700); };
  $('xShot')?.addEventListener('click', run); $('xShot2')?.addEventListener('click', run);
  document.querySelectorAll('[data-xl]').forEach(c => c.addEventListener('change', () => { XL[+c.dataset.xl].on = c.checked; rerender(); })); };
on('xlreset', () => { XL = null; rerender(); });
on('xladd', () => { XL.filter(r => r.on).forEach(r => addLine(r.id, 1)); const n = XL.filter(r => r.on).length; XL = null; say(pl(n, 'item') + ' added'); go('cart/x-swipe'); });

/* ready basket from history (Getir "Hazır Sepet") */
R.xready = () => { const rows = [['x10', 2], ['x20', 1], ['x11', 1], ['x1', 1], ['x13', 1]];
  return bar('Ready basket') + `<div class="pad"><h2 class="h">Your usual weekly shop</h2><p class="body">Built from what you bought in the last 8 weeks. Change anything before adding.</p><p class="body" style="margin:0"><b>Generated from your orders.</b> Check it before adding.</p>
  <div class="list" style="margin-top:12px">${rows.map(([id, q]) => `<div class="line"><span class="main"><b>${esc(ITEMS[id].n)}</b><small>${esc(ITEMS[id].unit)} · usually ${q}</small></span><span class="pr">${tl(ITEMS[id].price * q)}</span></div>`).join('')}</div>
  ${kvl([['Total', tl(rows.reduce((a, [id, q]) => a + ITEMS[id].price * q, 0)), 1]])}</div>${note()}<div class="dock"><button type="button" class="btn primary" data-xready>Add all to basket</button></div>`; };
on('xready', () => { [['x10', 2], ['x20', 1], ['x11', 1], ['x1', 1], ['x13', 1]].forEach(([id, q]) => addLine(id, q)); say('Added 5 products'); go('cart/x-swipe'); });

/* saved shopping lists (Instacart) */
R.xlists = () => bar('My lists') + `<div class="pad">${Object.entries(S.lists).map(([n, words]) => `<div class="sh"><h2>${esc(n)}</h2><button type="button" class="more" data-xlistadd="${esc(n)}">Add all</button></div><p class="body">${esc(words.join(', '))}</p>`).join('')}
  <div class="field" style="margin-top:16px"><label for="nl">New list</label><input id="nl" class="inp" maxlength="30" placeholder="For example: Sunday breakfast"></div><button type="button" class="btn secondary full" id="nlGo">Create list</button><p class="err" id="nlErr" hidden></p></div>${note()}`;
after.xlists = () => { $('nlGo').addEventListener('click', () => { const v = $('nl').value.trim(); if (!v) return showErr('nl', 'Enter a name.'); if (S.lists[v]) return showErr('nl', 'You already have a list with that name.'); S.lists[v] = []; save(); rerender(); }); };
on('xlistadd', n => { const map = {milk:'x10', bread:'x20', eggs:'x11', bananas:'x1'}; let k = 0; S.lists[n].forEach(w => { if (map[w]) { addLine(map[w], 1); k++; } }); say(k ? pl(k, 'item') + ' added' : 'Nothing to add yet'); if (k) go('cart/x-swipe'); });
/* swipe market — benchmarks: Trendyol, Hepsiburada, Amazon */
SVC.market = {name:'Market', home:'mhome', prefix:'M', tag:() => tagOf('market'), plusFreeOver:0, timing:false, itemNote:false, stageMs:25000, rateStore:'The product and seller', rateCourier:false,
  real:{who:'The seller', placed:'Waiting for the seller to accept', working:'The seller is preparing your package', packed:'Packed'},
  stages:[['Order sent', 'Waiting for the seller to accept'], ['Preparing', 'The seller is preparing your package'], ['On the way', 'Your courier has your package'], ['Delivered', 'At your door']],
  doneText:o => 'Delivered.',
  helpKinds:[['damaged', 'Arrived damaged'], ['wrong', 'Wrong product or size'], ['missing', 'Missing item'], ['late', 'Arrived late'], ['other', 'Something else']],
  checkoutExtras:st => { const f = fees(st); return `<div class="sh"><h2>Installments</h2></div><p class="body">On a credit card you can pay in installments. Prices below include the bank’s interest.</p>
    <div role="radiogroup" aria-label="Installments">${[[1, 'Single payment', tl(f.sub)], [3, '3 installments', '3 × ' + tl(f.sub / 3) + ' · no interest'], [6, '6 installments', '6 × ' + tl(f.sub * 1.09 / 6) + ' · total ' + tl(f.sub * 1.09)]].map(([k, l, s]) => radio('inst', String(k), String(CO.extra.inst || 1), l, s, S.pay !== 'card' && k > 1 ? ' disabled' : '')).join('')}</div>
    ${S.pay !== 'card' ? '<p class="body">Installments need the card.</p>' : ''}
    <div class="sh"><h2>Delivery</h2></div><p class="body">${mDelivery()}. Shipping is free from each seller over ₺500; otherwise ₺49.99 per seller.${sellersIn(st) > 1 ? ` This order comes in ${sellersIn(st)} packages, one from each seller.` : ''}</p>`; },
  trackExtras:o => canReturn(o) ? `<p class="body">Free returns until ${returnUntil(o)}.</p><button type="button" class="btn secondary full" data-go="mreturn/${o.id}" style="margin-bottom:12px">${ico(I.return)}Return an item</button>` : ''
};
const sellersIn = st => new Set((S.carts[st.id] || []).map(l => ITEMS[l.item].seller)).size;
/* 15 days from the delivery; from the order when the time of delivery is not known */
const returnLeft = o => ORDERS.day(o.srv?.deliveredAt || o.at) + 15 - ORDERS.day(NOW());
const returnUntil = o => dayLabel(returnLeft(o));
const canReturn = o => orderDone(o) && !orderOff(o) && returnLeft(o) >= 0;
const mDelivery = () => 'Arrives ' + dayLabel(2) + ' to ' + ADDR().label;
const SELLERS = {nw:{n:'Northwind Audio', r:9.6, f:'12.4k'}, ka:{n:'Kadıköy Textile', r:9.2, f:'3.1k'}, ev:{n:'Evim Home', r:8.9, f:'8.8k'}, sp:{n:'Peak Sports', r:9.4, f:'5.2k'}, bk:{n:'Kitapçı', r:9.8, f:'21k'}};
const MP = (id, cat, n, price, sel, x={}) => ({id, sec:cat, n, price, seller:sel, ...x});
addStore({id:'m-market', svc:'market', n:'swipe market', mono:'sm', cuisine:'Marketplace', area:'5 sellers', rating:4.6, reviews:51000, eta:[1440, 2880], fee:0, items:[
  MP('m1', 'Electronics', 'Wireless earbuds Pro 2', 1899, 'nw', {was:2399, r:4.6, rc:3812, other:[['ev', 1949], ['sp', 2049]], opts:[{n:'Colour', req:1, c:[['Black', 0], ['White', 0], ['Sand', 0]]}], spec:[['Battery', 'Up to 30 hours with case'], ['Noise cancelling', 'Yes'], ['Warranty', '2 years, Türkiye distributor']], hist:[2399, 2399, 2199, 2299, 1999, 1899]}),
  MP('m2', 'Electronics', 'Phone charger 30 W', 449, 'nw', {r:4.7, rc:1204, spec:[['Ports', 'USB-C'], ['Warranty', '2 years']]}),
  MP('m3', 'Fashion', 'Cotton crew-neck t-shirt', 299, 'ka', {was:399, r:4.4, rc:9870, opts:[{n:'Size', req:1, c:[['XS', 0], ['S', 0], ['M', 0], ['L', 0], ['XL', 0]]}, {n:'Colour', req:1, c:[['Ecru', 0], ['Navy', 0], ['Black', 0]]}], spec:[['Material', '100% organic cotton'], ['Fit', 'Regular'], ['Model wears', 'M, height 1.82 m']], fit:'Fits true to size (78% of reviews)'}),
  MP('m4', 'Fashion', 'Running shoes', 2499, 'sp', {r:4.5, rc:2210, opts:[{n:'Size', req:1, c:[['40', 0], ['41', 0], ['42', 0], ['43', 0], ['44', 0]]}], spec:[['Drop', '8 mm'], ['Weight', '260 g, size 42']], fit:'Runs half a size small (61% of reviews)', soldOut:['40']}),
  MP('m5', 'Home', 'Linen duvet cover set', 1290, 'ev', {r:4.3, rc:640, opts:[{n:'Size', req:1, c:[['Single', 0], ['Double', 300]]}], spec:[['Material', 'Washed linen'], ['Includes', 'Duvet cover, 2 pillowcases']]}),
  MP('m6', 'Home', 'Cast iron pan 28 cm', 1590, 'ev', {was:1890, r:4.8, rc:1980, spec:[['Hobs', 'All, including induction'], ['Warranty', '10 years']]}),
  MP('m7', 'Sports', 'Yoga mat 6 mm', 690, 'sp', {r:4.6, rc:3302}),
  MP('m8', 'Books', 'The pragmatic programmer', 520, 'bk', {r:4.9, rc:412, spec:[['Language', 'English'], ['Pages', '352']]})]});
const MCATS = ['Electronics', 'Fashion', 'Home', 'Sports', 'Books'];
let MF = {cat:'All', sort:'rec', free:false, r4:false, max:''};
R.mhome = () => { const deals = storeItems('m-market').filter(i => i.was);
  return bar('Market', `<button class="ic" type="button" data-go="mfavs" aria-label="Saved items">${ico(I.heart)}</button>${basketBtn('m-market')}`) +
  `<div class="pad"><button type="button" class="searchbtn" data-go="search">${ico(I.search)}Search products and brands</button>
  <div class="tiles" style="grid-template-columns:repeat(3,minmax(0,1fr))"><button type="button" class="qa" data-go="mcoupons"><span class="bx">${ico(I.tag)}</span>Coupons</button><button type="button" class="qa" data-go="mfavs"><span class="bx">${ico(I.heart)}</span>Saved</button><button type="button" class="qa" data-go="orders"><span class="bx">${ico(I.box)}</span>Orders and returns</button></div>
  <div class="sh"><h2>Flash deals</h2></div><div class="pgrid">${deals.map(mcard).join('')}</div>
  <div class="sh"><h2>Categories</h2></div><div class="list">${MCATS.map(c => `<button type="button" class="row" data-go="mcat/${c}"><span class="tk" aria-hidden="true">${ico(I.box)}</span><span class="main"><b>${c}</b><small>${pl(storeItems('m-market').filter(i => i.sec === c).length, 'product')} shown</small></span></button>`).join('')}</div>
  <div class="sh"><h2>Sellers you follow</h2></div><div class="list">${['nw', 'bk'].map(k => `<button type="button" class="row" data-go="mseller/${k}"><span class="tk" aria-hidden="true">${SELLERS[k].n.slice(0, 2)}</span><span class="main"><b>${SELLERS[k].n}</b><small>Seller score ${SELLERS[k].r} · ${SELLERS[k].f} followers</small></span></button>`).join('')}</div></div>${note()}`; };
const mcard = it => `<div class="pc"><button type="button" class="open" data-go="product/${it.id}"><span class="ph2" aria-hidden="true">${it.was ? `<span class="badge">−${Math.round((1 - it.price / it.was) * 100)}%</span>` : ''}${esc(it.n)}${API.pic(it.id)}</span><span><b>${tl0(it.price)}</b>${it.was ? `<span class="vh">, was </span><span class="was">${tl0(it.was)}</span>` : ''}</span><span class="nm">${esc(it.n)}</span><small>★ ${it.r} (${it.rc.toLocaleString('en-US')}) · ${SELLERS[it.seller].n}</small></button></div>`;
R.mcat = c => { MF.cat = c; let L = storeItems('m-market').filter(i => i.sec === c); if (MF.r4) L = L.filter(i => i.r >= 4.5); if (MF.max) L = L.filter(i => i.price <= +MF.max);
  L.sort({rec:(a, b) => b.rc - a.rc, low:(a, b) => a.price - b.price, high:(a, b) => b.price - a.price, rating:(a, b) => b.r - a.r}[MF.sort]);
  return bar(esc(c), basketBtn('m-market')) + `<div class="pad"><div class="chips" role="group" aria-label="Filters" style="margin-top:12px"><button type="button" class="chip" data-mf="r4" aria-pressed="${MF.r4}">Rated 4.5+</button>${[1000, 2000].map(v => `<button type="button" class="chip" data-mmax="${v}" aria-pressed="${+MF.max === v}">Under ${tl0(v)}</button>`).join('')}</div>
  <div class="sh"><h2>${pl(L.length, 'product')}</h2><label class="vh" for="mSort">Sort by</label><span class="selw" style="width:170px"><select id="mSort" class="inp" style="min-height:44px">${[['rec', 'Most reviewed'], ['low', 'Price, low to high'], ['high', 'Price, high to low'], ['rating', 'Rating']].map(([k, l]) => `<option value="${k}"${MF.sort === k ? ' selected' : ''}>${l}</option>`).join('')}</select></span></div>
  <div class="pgrid">${L.map(mcard).join('') || '<p class="empty">No products match.</p>'}</div></div>${note()}`; };
after.mcat = () => { $('mSort').addEventListener('change', e => { MF.sort = e.target.value; rerender(); }); };
on('mf', k => { MF[k] = !MF[k]; rerender(); });
on('mmax', v => { MF.max = +MF.max === +v ? '' : v; rerender(); });

/* product page */
let MSEL = {}, MTAB = 'reviews';
R.product = id => { const it = ITEMS[id]; if (!it) return bar('Product') + '<p class="empty">This product is no longer sold.</p>'; const sel = MSEL[id] || (MSEL[id] = {}); const s = SELLERS[it.seller]; const fav = S.favItems.includes(id); const al = S.alerts.find(a => a.id === id);
  const hist = it.hist ? `<div class="sh"><h2>Price history</h2></div><div class="bars" role="img" aria-label="Price over the last 6 months: ${it.hist.map(tl0).join(', ')}">${it.hist.map((v, i) => `<div><span>${['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][i]}</span><span class="bt"><i style="width:${v / Math.max(...it.hist) * 100}%;background:var(--${i === 5 ? 'ink' : 'tile2'})"></i></span><b>${tl0(v)}</b></div>`).join('')}</div><p class="body">Lowest in 6 months. Prices are shown as the seller set them.</p>` : '';
  return bar(esc(s.n), `<button class="ic" type="button" data-mfav="${id}" aria-pressed="${fav}" aria-label="${fav ? 'Remove from saved' : 'Save'}">${ico(I.heart)}</button><button class="ic" type="button" data-msg="Link copied" aria-label="Share">${ico(I.share)}</button>${basketBtn('m-market')}`) +
  `<div class="pc" style="padding:0 20px"><span class="ph2" aria-hidden="true" style="margin-top:12px;aspect-ratio:4/3">${esc(it.n)}${API.pic(it.id)}</span></div>
  <div class="pad"><h2 class="h" style="font-size:22px">${esc(it.n)}</h2><p class="body">★ ${it.r} · ${it.rc.toLocaleString('en-US')} ratings · sold by <button type="button" class="btn quiet" data-go="mseller/${it.seller}" style="min-height:44px;padding:0 10px;font-size:14px">${s.n} · ${s.r}</button></p>
  <p class="big" style="font-size:28px">${tl(it.price)}${it.was ? `<span class="vh">, was </span><s class="mute" style="font-size:16px;font-weight:400;margin-left:8px">${tl(it.was)}</s>` : ''}</p>
  <p class="body" style="margin-top:4px">Or 3 × ${tl(it.price / 3)} with no interest on the card</p>
  ${(it.opts || []).map(g => `<div class="field"><span class="lbl" id="v-${g.n}">${g.n}${sel[g.n] ? ': ' + esc(sel[g.n]) : ''}</span><div class="swatch" role="group" aria-labelledby="v-${g.n}">${g.c.map(([l]) => `<button type="button" data-mv="${id}" data-g="${g.n}" data-v="${l}" aria-pressed="${sel[g.n] === l}"${(it.soldOut || []).includes(l) ? ' disabled aria-label="' + l + ', sold out"' : ''}>${l}</button>`).join('')}</div>${g.n === 'Size' && it.fit ? `<span class="hint" style="margin-top:6px">${it.fit}</span>` : ''}<p class="err" id="mv-${g.n}Err" hidden></p></div>`).join('')}
  ${kvl([['Delivery', mDelivery()], ['Shipping', it.price >= 500 ? 'Free' : '₺49.99, free over ₺500 from this seller'], ['Returns', 'Free within 15 days; courier picks it up'], ['Warranty', (it.spec || []).find(r => r[0] === 'Warranty')?.[1] || 'Seller warranty']])}
  <button type="button" class="btn secondary full" data-malert="${id}" style="margin-top:12px">${ico(I.bell)}${al ? 'Price alert on · below ' + tl0(al.below) : 'Tell me when the price drops'}</button>
  ${it.other ? `<div class="sh"><h2>Other sellers</h2></div><div class="list">${it.other.map(([k, p]) => `<div class="row"><span class="main"><b>${SELLERS[k].n}</b><small>Seller score ${SELLERS[k].r} · arrives ${dayLabel(3)}</small></span><span class="val"><b>${tl0(p)}</b></span></div>`).join('')}</div>` : ''}
  ${hist}
  ${it.spec ? `<div class="sh"><h2>Details</h2></div>${kvl(it.spec)}` : ''}
  <div class="seg" role="group" aria-label="Reviews and questions" style="margin-top:24px"><button type="button" data-mtab="reviews" aria-pressed="${MTAB === 'reviews'}">Reviews</button><button type="button" data-mtab="qa" aria-pressed="${MTAB === 'qa'}">Questions</button></div>
  ${MTAB === 'reviews' ? `<div class="anrow" style="margin-top:12px"><b>★ ${it.r}</b><span class="bar2"><i style="width:${it.r / 5 * 100}%"></i></span><span class="mute">${it.rc}</span></div>
    ${[['Ayşe K.', 5, 'Exactly as described, arrived in two days.', 'Verified purchase · Black'], ['Mert T.', 4, 'Good value. The case feels a bit light.', 'Verified purchase · White'], ['Zeynep A.', 2, 'Left earbud stopped charging after a week; seller replaced it quickly.', 'Verified purchase']].map(([n, r, t, s]) => `<div class="rev"><b>${'★'.repeat(r)}<span class="vh">${r} out of 5</span></b> <small>${n} · ${s}</small><p>${t}</p></div>`).join('')}
    <button type="button" class="btn quiet full" data-msg="Only buyers can review, after delivery" style="margin-top:12px">Write a review</button>` :
    `${[['Does it work with Android?', 'Yes, with any Bluetooth 5 device.', 'Answered by the seller'], ['Is there a Türkiye warranty?', 'Yes, 2 years with the distributor.', 'Answered by the seller']].map(([q, a, by]) => `<div class="qa2"><p><b>Q:</b> ${q}</p><p>${a} <small>${by}</small></p></div>`).join('')}
    <div class="field" style="margin-top:12px"><label for="mq">Ask the seller</label><input id="mq" class="inp" maxlength="200"></div><button type="button" class="btn secondary full" id="mqGo">Send question</button><p class="err" id="mqErr" hidden></p>`}
  </div>${note()}<div class="dock"><span class="tot2"><small>${it.price >= 500 ? 'Free shipping' : '+ shipping'}</small><b>${tl0(it.price)}</b></span><button type="button" class="btn primary" data-madd="${id}">Add to basket</button></div>`; };
on('mv', (id, t) => { MSEL[id][t.dataset.g] = t.dataset.v; rerender(); });
on('mtab', v => { MTAB = v; rerender(); });
on('madd', id => { const it = ITEMS[id], sel = MSEL[id] || {}; const miss = (it.opts || []).filter(g => !sel[g.n]); if (miss.length) { miss.forEach(g => showErr('mv-' + g.n, `Choose a ${g.n.toLowerCase()}.`)); return $('mv-' + miss[0].n + 'Err').scrollIntoView({block:'center'}); } addLine(id, 1, {...sel}); say('Added to basket'); rerender(); });
on('mfav', id => { const i = S.favItems.indexOf(id); i < 0 ? S.favItems.push(id) : S.favItems.splice(i, 1); save(); say(i < 0 ? 'Saved' : 'Removed from saved'); rerender(); });
on('malert', id => { const it = ITEMS[id]; const al = S.alerts.find(a => a.id === id);
  openSheet(`<h2 id="sheetT">Price alert</h2><p class="body">We notify you when ${esc(it.n)} drops below your price. Now ${tl0(it.price)}.</p><div class="field"><label for="alv">Notify me below</label><input id="alv" class="inp" inputmode="numeric" value="${al ? al.below : Math.round(it.price * 0.9)}"><p class="err" id="alvErr" hidden></p></div><div style="display:grid;gap:8px"><button type="button" class="btn primary" id="alGo">Save alert</button>${al ? '<button type="button" class="btn secondary" id="alDel">Turn off</button>' : ''}</div>`);
  $('alGo').onclick = () => { const v = +$('alv').value; if (!v || v >= it.price) return showErr('alv', 'Enter a price below ' + tl0(it.price) + '.'); S.alerts = S.alerts.filter(a => a.id !== id); S.alerts.push({id, below:v}); save(); closeSheet(); say('Alert saved'); rerender(); };
  $('alDel') && ($('alDel').onclick = () => { S.alerts = S.alerts.filter(a => a.id !== id); save(); closeSheet(); rerender(); }); });
after.product = id => { $('mqGo')?.addEventListener('click', () => { const v = $('mq').value.trim(); if (v.length < 10) return showErr('mq', 'Write at least 10 characters.'); $('mq').value = ''; showErr('mq', ''); say('Sent. Sellers usually answer within a day'); }); };
R.mfavs = () => { const L = S.favItems.map(i => ITEMS[i]).filter(Boolean); return bar('Saved items', basketBtn('m-market')) + `<div class="pad">${L.length ? `<div class="pgrid">${L.map(mcard).join('')}</div>` : '<p class="empty">Tap the heart on a product to save it. We tell you when its price drops.</p>'}
  ${S.alerts.length ? `<div class="sh"><h2>Price alerts</h2></div><div class="list">${S.alerts.map(a => `<button type="button" class="row" data-go="product/${a.id}"><span class="main"><b>${esc(ITEMS[a.id].n)}</b><small>Below ${tl0(a.below)} · now ${tl0(ITEMS[a.id].price)}</small></span></button>`).join('')}</div>` : ''}</div>${note()}`; };
R.mseller = k => { const s = SELLERS[k]; if (!s) return notFound('Seller', 'This seller is not available.'); const L = storeItems('m-market').filter(i => i.seller === k);
  return bar(s.n, basketBtn('m-market')) + `<div class="pad"><div class="facts"><div><small>Seller score</small><b>${s.r} / 10</b></div><div><small>Followers</small><b>${s.f}</b></div><div><small>Ships in</small><b>1 day</b></div></div>
  <button type="button" class="btn secondary full" data-msg="Following ${s.n}" style="margin-top:12px">Follow</button><div class="sh"><h2>Products</h2></div><div class="pgrid">${L.map(mcard).join('')}</div></div>${note()}`; };
R.mcoupons = () => bar('Coupons') + `<div class="pad">${[['₺100 off electronics', 'Orders over ₺1,500 · until 31 December', 'nw'], ['15% off fashion', 'Up to ₺300 · Kadıköy Textile · until 25 December', 'ka']].map(([t, d]) => `<div class="card" style="margin-top:12px"><b>${t}</b><small class="d">${d}</small><button type="button" class="btn secondary" data-msg="Coupon saved; it applies at checkout" style="margin-top:8px">Collect</button></div>`).join('')}</div>${note()}`;
SVC.market.cartExtras = st => { const by = {}; (S.carts[st.id] || []).forEach(l => { const k = ITEMS[l.item].seller; by[k] = (by[k] || 0) + unitPrice(l) * l.q; });
  return `<div class="sh"><h2>Shipping by seller</h2></div>${kvl(Object.entries(by).map(([k, v]) => [SELLERS[k].n, v >= 500 || S.plus ? 'Free' : '₺49.99']))}`; };
RADIO.inst = v => { CO.extra.inst = +v; rerender(); };
SVC.market.perSeller = [500, 49.99];
SVC.market.storeView = () => R.mhome();

/* returns (Trendyol "Kolay iade") */
let RET = {};
R.mreturn = id => { const o = S.orders.find(x => x.id === id); if (!o || !canReturn(o)) return bar('Return an item') + `<div class="pad"><p class="empty">${!o ? 'This order is no longer available.' : orderDone(o) && !orderOff(o) ? 'The 15 days for returning this package are over.' : orderOff(o) ? 'This package never arrived, so there is nothing to return.' : 'You can return an item once this package is delivered.'}</p></div>${note()}`;
  RET = RET.id === id ? RET : {id, items:{}, why:null, how:'pickup'};
  return bar('Return an item') + `<div class="pad"><h2 class="h">Which item?</h2><p class="body">Free returns until ${returnUntil(o)}. Refund goes back to how you paid within 1 day of the seller receiving it.</p>
  ${o.lines.filter(l => !outOf(o, l)).map(l => `<label class="check" style="border-bottom:1px solid var(--line);margin:0"><input type="checkbox" data-ret="${esc(l.k)}"${RET.items[l.k] ? ' checked' : ''}><span style="flex:1">${esc(ITEMS[l.item].n)}${Object.values(l.opts || {}).length ? ' · ' + esc(Object.values(l.opts).join(', ')) : ''}</span><span class="mute">${tl(unitPrice(l) * l.q)}</span></label>`).join('')}
  <div class="field" style="margin-top:16px"><label for="rWhy">Reason</label><span class="selw"><select id="rWhy" class="inp"><option value="">Choose a reason</option>${['Too small', 'Too big', 'Not as described', 'Damaged or faulty', 'Changed my mind'].map(r => `<option${RET.why === r ? ' selected' : ''}>${r}</option>`).join('')}</select></span><p class="err" id="rWhyErr" hidden></p></div>
  <div class="field"><span class="lbl" id="hl">How to send it</span><div role="radiogroup" aria-labelledby="hl">${radio('rhow', 'pickup', RET.how, 'Courier picks it up', 'Tomorrow 09:00–18:00 from ' + esc(ADDR().label))}${radio('rhow', 'drop', RET.how, 'Drop it at a cargo point', 'Show a code; nearest point 300 m away')}</div></div>
  <p class="err" id="retErr" hidden></p></div>${note()}<div class="dock"><button type="button" class="btn primary" id="retGo">Create return</button></div>`; };
RADIO.rhow = v => { RET.how = v; rerender(); };
after.mreturn = id => { if (!$('retGo')) return; document.querySelectorAll('[data-ret]').forEach(c => c.addEventListener('change', () => { RET.items[c.dataset.ret] = c.checked; }));
  $('rWhy').addEventListener('change', e => { RET.why = e.target.value; });
  $('retGo').addEventListener('click', () => { if (!Object.values(RET.items).some(Boolean)) return showErr('ret', 'Choose at least one item.'); if (!RET.why) return showErr('rWhy', 'Choose a reason.');
    const o = S.orders.find(x => x.id === id); o.ret = {how:RET.how, code:'IAD-' + id.slice(-4)}; save();
    openSheet(`<h2 id="sheetT">Return created</h2><p class="body">${RET.how === 'pickup' ? 'A courier comes tomorrow between 09:00 and 18:00. Pack the item; no label needed.' : 'Show this code at the cargo point:'}</p>${RET.how === 'drop' ? `<p class="big" style="margin:8px 0">${o.ret.code}</p>` : ''}<button type="button" class="btn primary full" data-go="track/${id}" style="margin-top:12px">Done</button>`); RET = {}; }); };
/* swipe water — benchmarks: GetirSu, BiSU, İsteGelsin water */
SVC.water = {name:'Water', home:'water', prefix:'W', tag:() => tagOf('water'), plusFreeOver:0, payAtDoor:true, itemNote:false, stageMs:15000, tips:[0, 10, 20],
  stages:[['Order sent', 'The dealer is confirming'], ['On the way', 'Your water is on the way'], ['Delivered', 'Delivered and empties collected']],
  doneText:o => 'Delivered. ' + (o.extra.empties ? pl(o.extra.empties, 'empty bottle') + ' taken back.' : ''),
  real:{who:'The dealer', placed:'Waiting for the dealer to accept', working:'The dealer has accepted and is getting your water ready', packed:'Your water is ready'},
  slots:st => [0, 1].flatMap(d => ORDERS.HOURS.water.map(([a, b]) => [d + '-' + a, `${a}:00–${b}:00`, d ? 'Tomorrow' : 'Today', !d && a <= +hm(NOW()).slice(0, 2)])),
  deposit:st => (bottles(st) - emptiesOf(st)) * 150, // the server works it out again (Pricing.java)
  checkoutExtras:st => { const n = bottles(st), emp = CO.extra.empties = emptiesOf(st); if (!n) return '';
    return `<div class="sh"><h2>Empty bottles</h2></div><p class="body">Give back an empty 19 L bottle of any brand and you pay no deposit for that one. For each bottle without an empty you pay ₺150. Give it back empty with your next order and you pay no deposit for that bottle then.</p>
    <div class="field"><span class="lbl" id="emptl">Empties I can give back</span><div class="stepper" style="width:180px" role="group" aria-labelledby="emptl"><button type="button" data-empt="-1" aria-label="One fewer empty">−</button><output aria-live="polite">${emp}</output><button type="button" data-empt="1" aria-label="One more empty"${emp >= n ? ' disabled' : ''}>+</button></div></div>
    ${kvl([['Deposit for new bottles', tl((n - emp) * 150)]])}`; },
  trackExtras:(o, st) => onTheWay(o, st) + (o.srv?.empties && !orderDone(o) ? `<div class="card" style="margin-bottom:12px"><small>Empty bottles</small><b>Have ${pl(o.srv.empties, 'empty bottle')} ready</b><small class="d">The courier takes them when your water arrives.</small></div>` : '')
};
/* 19 L bottles in the basket, and how many empties go back for them: never more than there are bottles */
const bottles = st => (S.carts[st.id] || []).filter(l => ITEMS[l.item].carboy).reduce((a, l) => a + l.q, 0);
const emptiesOf = st => Math.min(bottles(st), CO.store === st.id && CO.extra.empties != null ? CO.extra.empties : S.deposit.own);
addStore({id:'w-erikli', svc:'water', n:'Erikli dealer, Moda', mono:'Er', cuisine:'Spring water · pH 7.3', area:'Moda', addr:'Moda dealer', rating:4.7, reviews:2210, eta:[30, 60], fee:0, min:0, ph:7.3, hours:'08:00–23:00', items:[
  {id:'w1', sec:'Carboys', n:'Erikli 19 L carboy', d:'Spring water, pH 7.3', price:145, carboy:1, info:[['pH', '7.3'], ['Source', 'Uludağ, Bursa']]},
  {id:'w2', sec:'Bottles', n:'Erikli 5 L', d:'4 bottles', price:139},
  {id:'w3', sec:'Bottles', n:'Erikli 0.5 L', d:'12 bottles', price:99},
  {id:'w4', sec:'Equipment', n:'Electric dispenser pump', d:'USB rechargeable, fits all carboys', price:349}]});
addStore({id:'w-hayat', svc:'water', n:'Hayat dealer, Kadıköy', mono:'Ha', cuisine:'Spring water · pH 7.8', area:'Kadıköy', addr:'Kadıköy dealer', rating:4.5, reviews:1680, eta:[45, 90], fee:0, min:0, ph:7.8, items:[
  {id:'w10', sec:'Carboys', n:'Hayat 19 L carboy', d:'Spring water, pH 7.8', price:125, carboy:1, info:[['pH', '7.8'], ['Source', 'Kocaeli']]},
  {id:'w11', sec:'Bottles', n:'Hayat 5 L', d:'4 bottles', price:119}]});
addStore({id:'w-sirma', svc:'water', n:'Sırma dealer, Acıbadem', mono:'Sı', cuisine:'Natural mineral · pH 8.1', area:'Acıbadem', addr:'Acıbadem dealer', rating:4.6, reviews:940, eta:[60, 120], fee:0, min:0, ph:8.1, items:[
  {id:'w20', sec:'Carboys', n:'Sırma 19 L carboy', d:'pH 8.1', price:155, carboy:1, info:[['pH', '8.1'], ['Source', 'Sakarya']]}, {id:'w21', sec:'Bottles', n:'Sırma 1.5 L', d:'6 bottles', price:84}]});
let WS = 'price';
R.water = () => { const L = Object.values(STORES).filter(s => s.svc === 'water'); const c19 = s => storeItems(s.id).find(i => i.carboy).price;
  L.sort({price:(a, b) => c19(a) - c19(b), ph:(a, b) => b.ph - a.ph, time:(a, b) => a.eta[0] - b.eta[0], rating:(a, b) => b.rating - a.rating}[WS]);
  return bar('Water', basketBtn()) + `<div class="pad"><div style="margin-top:12px">${addrBtn()}</div>
  ${S.waterSub ? `<button type="button" class="card" data-go="wsub" style="margin-top:12px"><small>Subscription</small><b>${S.waterSub.q} × ${esc(ITEMS[S.waterSub.item].n)}</b><small class="d">Every ${S.waterSub.every === 7 ? 'week' : S.waterSub.every + ' days'} on ${S.waterSub.day} · next ${dayLabel(2)}</small></button>` :
    `<button type="button" class="card" data-go="wsub" style="margin-top:12px"><small>Never run out</small><b>Set up a water subscription</b><small class="d">Choose a day; we bring water and take empties every week or two. Skip or pause any time.</small></button>`}
  <div class="sh"><h2>Compare 19 L carboys</h2></div>
  <div class="chips" role="group" aria-label="Sort">${[['price', 'Lowest price'], ['ph', 'Highest pH'], ['time', 'Fastest'], ['rating', 'Best rated']].map(([k, l]) => `<button type="button" class="chip" data-ws="${k}" aria-pressed="${WS === k}">${l}</button>`).join('')}</div>
  <div class="list" style="margin-top:8px">${L.map(s => `<button type="button" class="store" data-go="store/${s.id}"><span class="lg" aria-hidden="true">${s.mono}${API.pic(s.id)}</span><span class="main"><b>${esc(s.n)}</b><small>pH ${s.ph} · ★ ${s.rating} · ${s.eta[0]}–${s.eta[1]} min</small></span><span class="val"><b>${tl0(c19(s))}</b><small>19 L</small></span></button>`).join('')}</div>
  ${kvl([['Your empties at home', pl(S.deposit.own, 'bottle')], ['Payment', 'Online or at the door']])}</div>${note()}`; };
on('ws', v => { WS = v; rerender(); });
on('empt', d => { CO.extra.empties = Math.max(0, emptiesOf(STORES[CO.store]) + +d); rerender(); });
let WSUB = null;
R.wsub = () => { WSUB = WSUB || (S.waterSub ? {...S.waterSub} : {item:'w1', q:2, every:7, day:'Saturday', slot:'10-12'});
  return bar('Water subscription') + `<div class="pad"><h2 class="h">${S.waterSub ? 'Your subscription' : 'Set up a subscription'}</h2><p class="body">Billed on each delivery, not in advance. Skip, pause or cancel any time.</p>
  <div class="field"><label for="wsItem">Water</label><span class="selw"><select id="wsItem" class="inp">${Object.values(ITEMS).filter(i => i.carboy).map(i => `<option value="${i.id}"${WSUB.item === i.id ? ' selected' : ''}>${esc(i.n)} · ${tl0(i.price)}</option>`).join('')}</select></span></div>
  <div class="field"><span class="lbl" id="wsq">Bottles each time</span><div class="stepper" style="width:180px" role="group" aria-labelledby="wsq"><button type="button" data-wsq="-1" aria-label="One fewer bottle">−</button><output aria-live="polite">${WSUB.q}</output><button type="button" data-wsq="1" aria-label="One more bottle">+</button></div></div>
  <div class="field"><span class="lbl" id="wse">How often</span><div class="seg" role="group" aria-labelledby="wse">${[[7, 'Every week'], [14, 'Every 2 weeks'], [28, 'Every 4 weeks']].map(([v, l]) => `<button type="button" data-wse="${v}" aria-pressed="${WSUB.every === v}">${l}</button>`).join('')}</div></div>
  <div class="field"><label for="wsDay">Day</label><span class="selw"><select id="wsDay" class="inp">${['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(d => `<option${WSUB.day === d ? ' selected' : ''}>${d}</option>`).join('')}</select></span></div>
  ${kvl([['Each delivery', tl(ITEMS[WSUB.item].price * WSUB.q)], ['First delivery', dayLabel(2)]])}
  ${S.waterSub ? `<div class="dock2"><button type="button" class="btn secondary" data-msg="Next delivery skipped">Skip next</button><button type="button" class="btn secondary" data-wcancel>Cancel subscription</button></div>` : ''}</div>${note()}
  <div class="dock"><button type="button" class="btn primary" data-wsave>${S.waterSub ? 'Save changes' : 'Start subscription'}</button></div>`; };
after.wsub = () => { $('wsItem').addEventListener('change', e => { WSUB.item = e.target.value; rerender(); }); $('wsDay').addEventListener('change', e => { WSUB.day = e.target.value; }); };
on('wsq', d => { WSUB.q = Math.max(1, Math.min(6, WSUB.q + +d)); rerender(); });
on('wse', v => { WSUB.every = +v; rerender(); });
on('wsave', () => { S.waterSub = {...WSUB}; save(); WSUB = null; say('Subscription saved. First delivery ' + dayLabel(2).toLowerCase()); go('water'); });
on('wcancel', () => { openSheet(`<h2 id="sheetT">Cancel your subscription?</h2><p class="body">No more automatic deliveries. Your empties stay with you; return them with any order.</p><div style="display:grid;gap:8px;margin-top:12px"><button type="button" class="btn primary" data-wcyes>Cancel subscription</button><button type="button" class="btn secondary" data-close>Keep it</button></div>`); });
on('wcyes', () => { S.waterSub = null; WSUB = null; save(); closeSheet(); say('Subscription cancelled'); go('water'); });
/* swipe flowers — benchmarks: Çiçeksepeti, Bloom & Wild, Interflora */
SVC.flowers = {name:'Flowers', home:'flowers', prefix:'C', tag:() => tagOf('flowers'), plusFreeOver:0, itemNote:false, stageMs:20000, recipient:true, placeLabel:'Pay and send',
  stages:[['Order received', 'The florist has your order'], ['Being arranged', 'Your bouquet is being made'], ['On the way', 'With the courier'], ['Delivered', 'Delivered to the recipient']],
  doneText:o => `Delivered to ${esc(o.extra.to || 'the recipient')}.`,
  real:{who:'The florist', placed:'Waiting for the florist to accept', working:'Your bouquet is being made', packed:'Your bouquet is ready', to:o => ' to ' + esc(o.extra.to || 'the recipient')},
  slots:st => [0, 1, 2].flatMap(d => ORDERS.HOURS.flowers.map(([a, b]) => [d + '-' + a, `${a}:00–${b}:00`, dayLabel(d), (!d && a + 1 <= +hm(NOW()).slice(0, 2)) || (!d && +hm(NOW()).slice(0, 2) >= 17)])),
  checkoutExtras:st => { const e = CO.extra; e.anon = e.anon || false;
    return `<div class="sh"><h2>Recipient</h2></div><div class="field"><label for="fTo">Name</label><input id="fTo" class="inp" autocomplete="off" value="${esc(e.to || '')}"><p class="err" id="fToErr" hidden></p></div>
    <div class="field"><label for="fPh">Phone</label><span class="hint">Only for the courier, if nobody answers the door.</span><input id="fPh" class="inp" type="tel" inputmode="tel" autocomplete="off" value="${esc(e.ph || '')}" placeholder="05xx xxx xx xx"><p class="err" id="fPhErr" hidden></p></div>
    <div class="field"><label for="fAd">Their address</label><input id="fAd" class="inp" autocomplete="off" value="${esc(e.ad || '')}" placeholder="Street, number, flat, district"><p class="err" id="fAdErr" hidden></p></div>
    <div class="sh"><h2>Card message</h2></div><div class="field"><label for="fMsg" class="vh">Card message</label><textarea id="fMsg" class="giftmsg" maxlength="200" aria-describedby="fMsgC">${esc(e.msg || '')}</textarea><span class="hint" id="fMsgC" style="margin-top:6px">${(e.msg || '').length} of 200 characters · printed on a card</span></div>
    ${sw('anon', 'Send anonymously', 'Your name is not on the card or the delivery note', e.anon).replace('data-sw="anon"', 'data-fanon')}
    <p class="body">Same-day delivery for orders before 17:00. You can change the address until the courier picks the flowers up.</p>`; },
  afterCheckout:st => { [['fTo', 'to'], ['fPh', 'ph'], ['fAd', 'ad'], ['fMsg', 'msg']].forEach(([id, k]) => $(id).addEventListener('input', e => { CO.extra[k] = e.target.value; if (id === 'fMsg') $('fMsgC').textContent = e.target.value.length + ' of 200 characters · printed on a card'; })); },
  validate:st => { const e = CO.extra; let bad = 0; const chk = (id, ok, m) => { showErr(id, ok ? '' : m); if (!ok && !bad) { bad = 1; $(id).focus(); } };
    chk('fTo', (e.to || '').trim().length >= 2, 'Enter the recipient’s name.'); chk('fPh', /^0?5\d{2}\s?\d{3}\s?\d{2}\s?\d{2}$/.test((e.ph || '').trim()), 'Enter a mobile number like 0532 123 45 67.'); chk('fAd', (e.ad || '').trim().length >= 8, 'Enter the full address.');
    return bad; },
  trackExtras:(o, st) => onTheWay(o, st) + `<div class="card" style="margin-bottom:12px"><small>To ${esc(o.extra.to || '')}${o.extra.anon ? ' · anonymous' : ''}</small><b>${esc(o.srv?.address || o.extra.ad || '')}</b><small class="d">“${esc(o.extra.msg || 'No message')}”</small>${o.srv && ['placed', 'accepted', 'ready'].includes(o.srv.status) ? `<button type="button" class="btn secondary" data-faddr="${o.id}" aria-haspopup="dialog" style="margin-top:8px">Change address</button>` : ''}</div>`
};
on('faddr', id => { const o = S.orders.find(x => x.id === id);
  openSheet(`<h2 id="sheetT">Change address</h2><p class="body">Possible until the courier has picked the flowers up. The delivery time stays the same.</p><div class="field" style="margin-top:12px"><label for="address">Their address</label><input id="address" class="inp" autocomplete="off" maxlength="300" aria-describedby="addressErr" value="${esc(o.srv.address || o.extra.ad || '')}"><p class="err" id="addressErr" hidden></p></div>
  <button type="button" class="btn primary full" id="faGo">Save address</button>`);
  $('faGo').addEventListener('click', async () => { const v = $('address').value.trim(), b = $('faGo'); if (v.length < 8) { showErr('address', 'Enter the full address.'); return $('address').focus(); }
    b.disabled = true; const r = await API.cmd('/api/services/orders/' + id + '/address', {address:v}, showErr); b.disabled = false;
    if (!r?.status) { if ($('addressErr')?.hidden !== false) { closeSheet(); askReal(id); } return; } // too late: the toast says why, the page catches up
    realGen++; o.srv = realOf(r); o.extra.ad = o.srv.address; save(); closeSheet(); say('Address changed'); rerender(); }); });
SVC.flowers.timing = true;
addStore({id:'c-flora', svc:'flowers', n:'Atelier Flora', mono:'AF', cuisine:'Florist', area:'Moda', addr:'Moda florist', rating:4.8, reviews:3120, eta:[120, 240], fee:0, min:0, items:[
  {id:'c1', sec:'Bouquets', n:'Seasonal tulip bouquet', d:'15 tulips, mixed colours', price:890, occ:['birthday', 'thanks', 'love'], opts:[{n:'Size', req:1, def:'Standard', c:[['Standard', 0], ['Large, 25 stems', 450]]}, {n:'Add a gift', max:3, c:[['Chocolate box', 290], ['Glass vase', 220], ['Balloon', 120]]}], pop:1},
  {id:'c2', sec:'Bouquets', n:'White roses', d:'12 long-stem roses', price:1290, occ:['love', 'sorry', 'anniversary'], opts:[{n:'Size', req:1, def:'12 roses', c:[['12 roses', 0], ['24 roses', 1100]]}, {n:'Add a gift', max:3, c:[['Chocolate box', 290], ['Glass vase', 220]]}]},
  {id:'c3', sec:'Plants', n:'Orchid, two stems', d:'White phalaenopsis in a ceramic pot', price:1490, occ:['newhome', 'thanks', 'birthday', 'getwell']},
  {id:'c4', sec:'Plants', n:'Monstera in a pot', d:'60 cm, easy care', price:990, occ:['newhome']},
  {id:'c5', sec:'Bouquets', n:'Get well soon bouquet', d:'Yellow gerberas and daisies', price:740, occ:['getwell']},
  {id:'c6', sec:'Edible', n:'Fruit and chocolate arrangement', d:'Strawberries dipped in chocolate', price:1150, occ:['birthday', 'love'], info:[['Allergens', 'Milk, soy, may contain nuts']]}]});
let GF = {who:'', occ:'', max:''};
const OCC = [['birthday', 'Birthday'], ['love', 'Love'], ['anniversary', 'Anniversary'], ['thanks', 'Thank you'], ['newhome', 'New home'], ['getwell', 'Get well'], ['sorry', 'Sorry']];
R.flowers = () => { const st = STORES['c-flora']; const L = storeItems('c-flora').filter(i => (!GF.occ || i.occ.includes(GF.occ)) && (!GF.max || i.price <= +GF.max)); const cut = +hm(NOW()).slice(0, 2) < 17;
  return bar('Flowers', basketBtn('c-flora')) + `<div class="pad">
  <p class="body" style="margin-top:12px">${cut ? 'Order before 17:00 for delivery today.' : 'Same-day orders closed at 17:00. Delivery from tomorrow morning.'}</p>
  <div class="card"><small>Gift finder</small><b>Find the right gift</b>
  <div class="field" style="margin-top:8px"><span class="lbl" id="occl">Occasion</span><div class="wrapchips" role="group" aria-labelledby="occl">${OCC.map(([k, l]) => `<button type="button" class="chip" data-gocc="${k}" aria-pressed="${GF.occ === k}">${l}</button>`).join('')}</div></div>
  <div class="field" style="margin:0"><span class="lbl" id="budl">Budget</span><div class="wrapchips" role="group" aria-labelledby="budl">${[['800', 'Up to ₺800'], ['1200', 'Up to ₺1,200'], ['', 'Any']].map(([v, l]) => `<button type="button" class="chip" data-gmax="${v}" aria-pressed="${GF.max === v}">${l}</button>`).join('')}</div></div></div>
  <div class="sh"><h2>${GF.occ || GF.max ? pl(L.length, 'match', 'matches') : 'All gifts'}</h2></div><div class="pgrid">${L.map(it => `<div class="pc"><button type="button" class="open" data-item="${it.id}" aria-haspopup="dialog"><span class="ph2" aria-hidden="true">${esc(it.n)}${API.pic(it.id)}</span><b>${tl0(it.price)}</b><span class="nm">${esc(it.n)}</span><small>${esc(it.d)}</small></button></div>`).join('') || '<p class="empty">Nothing in this budget. Try another.</p>'}</div>
  <div class="sh"><h2>Reminders</h2><button type="button" class="more" data-sheet="rem" aria-haspopup="dialog">Add</button></div>
  <div class="list">${S.reminders.map(r => `<div class="row"><span class="tk" aria-hidden="true">${ico(I.cal)}</span><span class="main"><b>${esc(r.who)} · ${esc(r.what)}</b><small>${esc(r.date)} · we remind you 3 days before</small></span><button class="ic" type="button" data-remdel="${r.id}" aria-label="Delete reminder for ${esc(r.who)}">${ico(I.x)}</button></div>`).join('') || '<p class="empty">No reminders yet.</p>'}</div></div>${note()}${cartDock(st)}`; };
on('gocc', v => { GF.occ = GF.occ === v ? '' : v; rerender(); });
on('gmax', v => { GF.max = v; rerender(); });
on('fanon', () => { CO.extra.anon = !CO.extra.anon; rerender(); });
on('remdel', id => { S.reminders = S.reminders.filter(r => r.id !== id); save(); rerender(); });
SHEETS.rem = () => { openSheet(`<h2 id="sheetT">New reminder</h2><div class="field" style="margin-top:12px"><label for="rmWho">Who</label><input id="rmWho" class="inp" autocomplete="off"><p class="err" id="rmWhoErr" hidden></p></div>
  <div class="field"><label for="rmWhat">Occasion</label><span class="selw"><select id="rmWhat" class="inp">${OCC.map(([, l]) => `<option>${l}</option>`).join('')}</select></span></div>
  <div class="field"><label for="rmDate">Date</label><input id="rmDate" class="inp" type="date"><p class="err" id="rmDateErr" hidden></p></div><button type="button" class="btn primary full" id="rmGo">Save reminder</button>`);
  $('rmGo').onclick = () => { const w = $('rmWho').value.trim(), d = $('rmDate').value; if (!w) return showErr('rmWho', 'Enter a name.'); if (!d) return showErr('rmDate', 'Choose a date.');
    const dt = new Date(d); S.reminders.push({id:'r' + NOW(), who:w, what:$('rmWhat').value, date:dt.getUTCDate() + ' ' + MON[dt.getUTCMonth()]}); save(); closeSheet(); say('Reminder saved'); rerender(); }; };
/* swipe ride — benchmarks: Uber, BiTaksi, Bolt, Lyft */
const RIDES = [
  {k:'swipe', n:'Ride', d:'Everyday cars, 4 seats', mult:1, eta:4, seats:4},
  {k:'comfort', n:'Comfort', d:'Newer cars, more legroom, top drivers', mult:1.35, eta:6, seats:4},
  {k:'xl', n:'XL', d:'Up to 6 people and luggage', mult:1.7, eta:9, seats:6},
  {k:'taxi', n:'Taxi', d:'Yellow taxi, metered fare estimated', mult:0.95, eta:3, seats:4, meter:true},
  {k:'wait', n:'Wait and save', d:'Pick-up in 10–20 min for a lower price', mult:0.82, eta:15, seats:4},
  {k:'assist', n:'Assist', d:'Drivers trained to help people who use a walker or wheelchair', mult:1, eta:11, seats:4}];
const PLACES = {'Current location':[0, 0], 'Home':[0, 0], 'Moda, Kadıköy':[0, 0], 'Work':[9, 14], 'Levent, Beşiktaş':[9, 14], 'Sabiha Gökçen Airport':[22, 38], 'Pendik, İstanbul':[22, 38], 'Taksim Square':[7, 12], 'Bağdat Caddesi':[4, 6], 'Üsküdar ferry pier':[5, 9]};
const km = (a, b) => { const p = PLACES[a] || [3, 5], q = PLACES[b] || [6, 10]; return Math.max(2.5, Math.hypot(p[0] - q[0], p[1] - q[1]) * 0.9 + 1.5); };
const pathKm = (from, stops, to) => { const pts = [from, ...stops, to]; let d = 0; for (let i = 1; i < pts.length; i++) d += km(pts[i - 1], pts[i]); return d; };
const routeKm = () => pathKm(S.ride.from, S.ride.stops, S.ride.to);
/* The server prices every ride with the same formula and refuses a different price, so this is only the quote. */
const fareFor = (mult, from, stops, to) => { const d = pathKm(from, stops, to), t = d * 3.2 + 6; return Math.round((45 + d * 24 + t * 3.5 + stops.length * 25) * mult / 5) * 5; };
const fare = r => fareFor(r.mult, S.ride.from, S.ride.stops, S.ride.to);
SVC.ride = {name:'Ride', home:'ride', prefix:'R', tag:() => API.tag('ride', {ride:{minFare:Math.min(...RIDES.map(r => fareFor(r.mult, 'Home', [], 'Home')))}}), rateStore:'The driver', rateCourier:false, stageMs:15000,
  stages:[['Driver on the way', ''], ['Driver arrived', ''], ['On your trip', ''], ['Arrived', '']],
  doneText:o => 'Arrived at ' + esc(o.extra.to) + '.', badTags:['Unsafe driving', 'Route', 'Car cleanliness', 'Rude', 'Late pick-up'],
  helpKinds:[['lost', 'I lost an item'], ['fare', 'Fare is wrong'], ['safety', 'Safety concern'], ['route', 'Driver took a bad route'], ['other', 'Something else']],
  trackView:o => rideTrip(o), afterTrack:o => afterRide(o)
};
R.ride = () => { const r = S.ride; const ready = !!r.to; const sel = RIDES.find(x => x.k === r.type);
  return bar('Ride', `<button class="ic" type="button" data-go="rplaces" aria-label="Saved places">${ico(I.pin)}</button>`) + `<div class="map" aria-hidden="true">${mapSvg(ready)}</div><div class="pad">
  <div class="route"><div class="pt"><button type="button" class="where" data-rwhere="from" aria-haspopup="dialog"><small>Pick-up</small>${esc(r.from)}</button></div>
  ${r.stops.map((s, i) => `<div class="pt stop"><button type="button" class="where" data-rwhere="stop${i}" aria-haspopup="dialog"><small>Stop ${i + 1}</small>${esc(s)}</button><button class="ic" type="button" data-rstopdel="${i}" aria-label="Remove stop ${i + 1}">${ico(I.x)}</button></div>`).join('')}
  <div class="pt to"><button type="button" class="where" data-rwhere="to" aria-haspopup="dialog"><small>Drop-off</small>${r.to ? esc(r.to) : '<span class="mute">Where to?</span>'}</button>${r.stops.length < 2 && r.to ? `<button class="ic" type="button" data-rstop aria-label="Add a stop">${ico(I.plus)}</button>` : ''}</div></div>
  <div class="seg" role="group" aria-label="When" style="margin-top:12px"><button type="button" data-rwhen="now" aria-pressed="${r.when === 'now'}">Now</button><button type="button" data-rwhen="later" aria-pressed="${r.when !== 'now'}">${r.when !== 'now' ? 'Reserved · ' + esc(r.when) : 'Reserve'}</button></div>
  ${!ready ? `<div class="sh"><h2>Saved places</h2></div><div class="list">${S.places.map(p => `<button type="button" class="row" data-rto="${esc(p.l)}"><span class="tk" aria-hidden="true">${ico(I.pin)}</span><span class="main"><b>${esc(p.l)}</b><small>${esc(p.a)}</small></span></button>`).join('')}</div>
    <div class="sh"><h2>Recent trips</h2></div><div class="list">${(S.orders.filter(o => o.svc === 'ride').slice(0, 3).map(o => [o.extra.to, o.total]).concat(S.orders.some(o => o.svc === 'ride') ? [] : [['Taksim Square', 286]])).map(([t, p]) => `<button type="button" class="row" data-rto="${esc(t)}"><span class="tk" aria-hidden="true">${ico(I.clock)}</span><span class="main"><b>${esc(t)}</b><small>Last fare ${tl0(p)}</small></span></button>`).join('')}</div>` :
  `<div class="sh"><h2>Choose a ride</h2><span class="mute" style="font-size:13px">${routeKm().toFixed(1)} km · ${Math.round(routeKm() * 3.2 + 6)} min</span></div>
  <div role="radiogroup" aria-label="Ride type">${RIDES.map(x => `<button type="button" class="ride" role="radio" data-rtype="${x.k}" aria-checked="${r.type === x.k}"><span class="tk" aria-hidden="true">${ico(x.k === 'assist' ? I.users : I.ride)}</span><span class="main"><b>${x.n} <span class="mute" style="font-weight:400;font-size:13px">· ${x.seats} seats</span></b><small>${x.d} · ${r.when === 'now' ? x.eta + ' min away' : 'reserved'}</small></span><span class="pr">${x.meter ? '~' : ''}${tl0(fare(x))}<small>${x.meter ? 'meter' : 'fixed price'}</small></span></button>`).join('')}</div>
  <div class="sh"><h2>Preferences</h2></div>
  ${sw('ride.women', 'Women drivers preferred', 'For women riders; we match when one is nearby, otherwise we ask you first', r.women)}${sw('ride.quiet', 'Quiet ride', 'Comfort only; the driver knows you prefer not to chat', r.quiet)}
  <div class="sh"><h2>Payment</h2></div><div role="radiogroup" aria-label="Payment">${PAYS().filter(p => p[0] !== 'door').map(([k, l, s]) => radio('pay', k, S.pay, l, s)).concat(radio('pay', 'cash', S.pay, 'Cash', 'Taxi only')).join('')}</div>
  <button type="button" class="row" data-sheet="split" aria-haspopup="dialog" style="margin-top:4px"><span class="tk" aria-hidden="true">${ico(I.users)}</span><span class="main"><b>Split the fare</b><small>${r.split ? 'With ' + r.split.join(', ') : 'Each person pays their part after the trip'}</small></span></button>
  <p class="err" id="rideErr" hidden></p>`}</div>${note('Design sample: drivers, cars, prices and times are example values.')}
  ${ready ? `<div class="dock"><button type="button" class="btn primary" id="rReq">${r.when === 'now' ? 'Request ' + sel.n : 'Reserve ' + sel.n} · ${tl0(fare(sel))}</button></div>` : ''}`; };
const mapSvg = ready => `<svg viewBox="0 0 400 180" preserveAspectRatio="xMidYMid slice"><g stroke="var(--tile2)" stroke-width="10" fill="none"><path d="M-10 60h420M-10 130h420M80-10v200M210-10v200M330-10v200"/></g><g stroke="var(--line)" stroke-width="4"><path d="M-10 95h420M145-10v200M270-10v200"/></g>${ready ? '<path d="M80 130 L145 95 L270 95 L330 60" stroke="var(--ink)" stroke-width="3" fill="none"/><circle cx="80" cy="130" r="6" fill="var(--ink)"/><rect x="324" y="54" width="12" height="12" fill="var(--ink)"/>' : '<circle cx="200" cy="95" r="7" fill="var(--ink)"/><circle cx="200" cy="95" r="16" fill="none" stroke="var(--ink)" stroke-width="1.5"/>'}</svg>`;
on('rtype', v => { S.ride.type = v; save(); rerender(); });
on('rto', v => { S.ride.to = v; save(); rerender(); });
on('rstop', () => { S.ride.stops.push('Bağdat Caddesi'); save(); rerender(); });
on('rstopdel', i => { S.ride.stops.splice(+i, 1); save(); rerender(); });
on('rwhen', v => { if (v === 'now') { S.ride.when = 'now'; save(); return rerender(); }
  openSheet(`<h2 id="sheetT">Reserve a ride</h2><p class="body">Book up to 30 days ahead. The driver is confirmed an hour before; free to cancel until then. Your price is locked when you book.</p>${slotRow('Pick-up time', [0, 1].flatMap(d => [6, 9, 14, 18].map(h => [`${d ? 'Tomorrow' : 'Today'} ${h}:00`, `${h}:00`, d ? 'Tomorrow' : 'Today', !d && h <= +hm(NOW()).slice(0, 2) + 1])), S.ride.when).replaceAll('data-slot', 'data-rslot')}<button type="button" class="btn primary full" data-close style="margin-top:12px">Done</button>`); });
on('rslot', v => { S.ride.when = v; save(); sheet.querySelectorAll('[data-rslot]').forEach(b => b.setAttribute('aria-pressed', b.dataset.rslot === v)); render(false); });
on('rwhere', k => { const all = Object.keys(PLACES).filter(p => !['Home', 'Work', 'Pendik, İstanbul', 'Moda, Kadıköy', 'Levent, Beşiktaş'].includes(p));
  openSheet(`<h2 id="sheetT">${k === 'from' ? 'Pick-up' : k === 'to' ? 'Where to?' : 'Stop'}</h2><div class="field" style="margin-top:12px"><label for="wq" class="vh">Search places</label><input id="wq" class="inp" placeholder="Search a place or address" autocomplete="off"></div><div class="list" id="wres">${all.map(p => `<button type="button" class="row" data-wpick="${esc(p)}" data-k="${k}"><span class="tk" aria-hidden="true">${ico(I.pin)}</span><span class="main"><b>${esc(p)}</b></span></button>`).join('')}</div>`);
  $('wq').addEventListener('input', e => { const q = e.target.value.toLowerCase(); $('wres').querySelectorAll('[data-wpick]').forEach(b => b.hidden = !b.dataset.wpick.toLowerCase().includes(q)); }); });
on('wpick', (v, t) => { const k = t.dataset.k; if (k === 'from') S.ride.from = v; else if (k === 'to') S.ride.to = v; else S.ride.stops[+k.slice(4)] = v; save(); closeSheet(); rerender(); });
SHEETS.split = () => { const fr = ['Elif', 'Can', 'Deniz']; const cur = S.ride.split || [];
  openSheet(`<h2 id="sheetT">Split the fare</h2><p class="body">They get a request in swipe and pay their part to your SwipeFinance balance.</p>${fr.map(n => `<label class="check" style="border-bottom:1px solid var(--line);margin:0"><input type="checkbox" data-splitp="${n}"${cur.includes(n) ? ' checked' : ''}><span>${n}</span></label>`).join('')}<button type="button" class="btn primary full" id="spGo" style="margin-top:12px">Save</button>`);
  $('spGo').onclick = () => { const sel = [...sheet.querySelectorAll('[data-splitp]')].filter(c => c.checked).map(c => c.dataset.splitp); S.ride.split = sel.length ? sel : null; save(); closeSheet(); rerender(); }; };
RADIO.pay = v => { S.pay = v; save(); rerender(); };
after.ride = () => { $('rReq')?.addEventListener('click', async () => { const r = S.ride, x = RIDES.find(y => y.k === r.type);
  if (S.pay === 'cash' && x.k !== 'taxi') return showErr('ride', 'Cash is for taxis only. Choose another way to pay.');
  if (r.from === r.to) return showErr('ride', 'Pick-up and drop-off are the same place.');
  const f = fare(x); if (S.pay === 'balance' && f > S.balance) return showErr('ride', 'Not enough balance. Choose the card.');
  const oid = rid('R');
  if (!(await API.cmd('/api/services/rides', {id:oid, type:x.k, from:r.from, to:r.to, stops:[...r.stops], pay:S.pay, sched:r.when === 'now' ? null : r.when, fare:f}, showErr))) return;
  const o = {id:oid, svc:'ride', store:null, title:x.n + ' to ' + r.to, total:f, at:NOW() + 6000, pay:S.pay, mode:'ride', sched:r.when === 'now' ? null : r.when, status:'placed', stageMs:15000,
    extra:{type:x.k, from:r.from, to:r.to, stops:[...r.stops], km:routeKm(), pin:String(1000 + Math.floor(Math.random() * 9000)), driver:{n:'Murat', car:'Toyota Corolla, grey', plate:'34 SWP 271', r:4.92, trips:'3,410'}, split:r.split, women:r.women}};
  if (S.pay === 'balance') S.balance -= f; S.points += Math.floor(f * (S.plus ? 0.05 : 0.02)); S.orders.unshift(o); r.to = ''; r.stops = []; r.split = null; save(); go('track/' + o.id); }); };

/* trip screen */
const rideTrip = o => { const e = o.extra; const searching = NOW() < o.at && o.status !== 'cancelled'; const st = searching ? -1 : orderStage(o); const done = orderDone(o) && !searching;
  if (o.sched) return bar('Reserved ride') + `<div class="pad"><h2 class="h">${esc(o.sched)}</h2><p class="body">${esc(e.from)} to ${esc(e.to)} · ${tl0(o.total)} locked. We confirm your driver an hour before.</p>${o.status === 'cancelled' ? '<p class="body loss">Cancelled. Refunded.</p>' : '<button type="button" class="btn secondary full" id="cancelBtn" aria-haspopup="dialog">Cancel reservation</button>'}</div>${note()}`;
  const head = o.status === 'cancelled' ? 'Cancelled' : searching ? 'Finding your driver' : done ? 'You have arrived' : ['Driver on the way', 'Your driver is here', 'On your trip'][st];
  const sub = o.status === 'cancelled' ? 'You were not charged.' : searching ? 'Usually under a minute' : done ? `${tl0(o.total)} paid · ${e.km.toFixed(1)} km` : st === 0 ? `Arrives in ${Math.max(1, Math.ceil((o.at + 15000 - NOW()) / 4000))} min` : st === 1 ? 'Free waiting time: 2 minutes, then ₺4 a minute' : `Arriving at ${hm(NOW() + 14 * 60000)}`;
  return bar(done ? 'Trip receipt' : 'Your ride', `<button class="ic" type="button" data-go="help/${o.id}" aria-label="Help with this ride">${ico(I.help)}</button>`) + (!done ? `<div class="map" aria-hidden="true">${mapSvg(true)}</div>` : '') +
  `<div class="pad"><h2 class="h" aria-live="polite">${head}</h2><p class="body" id="rSub">${sub}</p>
  ${!searching && !done && o.status !== 'cancelled' ? `<div class="card"><div class="driver"><span class="av" aria-hidden="true">${e.driver.n[0]}</span><div style="flex:1"><b style="margin:0">${e.driver.n} · ★ ${e.driver.r}</b><small class="d">${e.driver.car} · ${e.driver.trips} trips</small><span class="plate" aria-label="Plate ${e.driver.plate}">${e.driver.plate}</span></div></div>
    <div style="display:flex;gap:8px;margin-top:12px"><button type="button" class="btn secondary" style="flex:1" id="chatD" aria-haspopup="dialog">${ico(I.chat)}Message</button><button type="button" class="btn secondary" style="flex:1" data-msg="Calling ${e.driver.n} through a hidden number">${ico(I.phone)}Call</button></div></div>
    ${st <= 1 ? `<div class="sh"><h2>Your PIN</h2></div><p class="body">Tell the driver this PIN before you get in. The trip only starts when it matches.</p><div class="pin" role="img" aria-label="PIN ${e.pin.split('').join(' ')}">${e.pin.split('').map(d => `<span aria-hidden="true">${d}</span>`).join('')}</div>` : ''}
    <div class="sh"><h2>Safety</h2></div><div class="list"><button type="button" class="row" data-sheet="safety" aria-haspopup="dialog"><span class="tk" aria-hidden="true">${ico(I.shield)}</span><span class="main"><b>Safety tools</b><small>Emergency call, share your trip, report</small></span></button>
    <button type="button" class="row" data-msg="Trip link sent to Elif. It stops working when you arrive"><span class="tk" aria-hidden="true">${ico(I.share)}</span><span class="main"><b>Share trip status</b><small>Live location, driver and car, until you arrive</small></span></button>
    ${st === 2 ? `<button type="button" class="row" data-rchange="${o.id}" aria-haspopup="dialog"><span class="tk" aria-hidden="true">${ico(I.pin)}</span><span class="main"><b>Change destination</b><small>You see the new price before it changes</small></span></button>` : ''}</div>` : ''}
  ${done ? kvl([['From', esc(e.from)], ...e.stops.map((s, i) => ['Stop ' + (i + 1), esc(s)]), ['To', esc(e.to)], ['Distance', e.km.toFixed(1) + ' km'], ['Driver', e.driver.n + ' · ' + e.driver.plate], ['Paid with', S.pay === 'cash' ? 'Cash' : (PAYS().find(p => p[0] === o.pay) || ['', 'Cash'])[1]], e.split ? ['Split with', e.split.join(', ')] : null, o.tip ? ['Tip', tl(o.tip)] : null, ['Total', tl(o.total + (o.tip || 0)), 1]]) : ''}
  ${done ? `<div class="dock2">${o.rated ? '' : `<button type="button" class="btn primary" data-go="rate/${o.id}">Rate and tip</button>`}<button type="button" class="btn secondary" data-msg="Receipt sent to your e-mail">E-mail receipt</button></div><button type="button" class="btn quiet full" data-go="help/${o.id}" style="margin-top:8px">Lost an item?</button>` : ''}
  ${(searching || st === 0) && o.status !== 'cancelled' ? `<button type="button" class="btn secondary full" id="cancelBtn" aria-haspopup="dialog" style="margin-top:16px">Cancel ride</button>` : ''}</div>${note('Design sample: drivers, cars, prices and times are example values.')}`; };
const afterRide = o => { let last = -2; TICK = setInterval(() => { const s = NOW() < o.at ? -1 : orderStage(o); if (s !== last) { if (last !== -2) rerender(); last = s; } }, 1500);
  $('chatD')?.addEventListener('click', () => courierChat(o.extra.driver.n, ['I am on my way to you.', 'I am at the main entrance', 'I am coming down', 'Please wait 2 minutes']));
  $('cancelBtn')?.addEventListener('click', () => { const free = NOW() < o.at + 120000; openSheet(`<h2 id="sheetT">Cancel this ride?</h2><p class="body">${free ? 'Free to cancel now.' : 'The driver has been on the way for over 2 minutes, so a ₺40 fee applies.'}</p><div style="display:grid;gap:8px;margin-top:12px"><button type="button" class="btn primary" id="cYes">Cancel ride</button><button type="button" class="btn secondary" data-close>Keep ride</button></div>`);
    $('cYes').onclick = async () => { if (!(await API.cmd('/api/services/orders/' + o.id + '/cancel', {}, showErr, {softMissing:true}))) return; o.status = 'cancelled'; if (o.pay === 'balance') S.balance += o.total - (free ? 0 : 40); save(); closeSheet(); say(free ? 'Ride cancelled' : 'Ride cancelled. ₺40 fee'); rerender(); }; }); };
SHEETS.safety = () => openSheet(`<h2 id="sheetT">Safety tools</h2><div style="display:grid;gap:8px;margin-top:12px"><a class="btn primary" href="tel:112">${ico(I.phone)}Call 112 emergency</a><p class="body" style="margin:0">Your live location, car and plate are shown on screen to read to the operator.</p>
  <button type="button" class="btn secondary" data-msg="Trip shared with your trusted contacts">Share with trusted contacts</button><button type="button" class="btn secondary" data-msg="Our safety team will call you in a few minutes">Report a safety issue</button><button type="button" class="btn quiet" data-close>Close</button></div>`);
on('rchange', id => { const o = S.orders.find(x => x.id === id); const nt = 'Sabiha Gökçen Airport'; const nf = fareFor(RIDES.find(x => x.k === o.extra.type).mult, o.extra.from, o.extra.stops || [], nt);
  openSheet(`<h2 id="sheetT">Change destination</h2><p class="body">New drop-off: ${nt}. New price ${tl0(nf)} (was ${tl0(o.total)}).</p><div style="display:grid;gap:8px;margin-top:12px"><button type="button" class="btn primary" id="chYes">Change to ${nt}</button><button type="button" class="btn secondary" data-close>Keep ${esc(o.extra.to)}</button></div>`);
  $('chYes').onclick = async () => { const srv = await API.cmd('/api/services/rides/' + o.id + '/change', {to:nt}, showErr, {softMissing:true}); if (!srv) return; const f2 = srv.fare != null ? +srv.fare : nf; if (o.pay === 'balance') S.balance -= f2 - o.total; o.total = f2; o.extra.to = nt; o.title = RIDES.find(x => x.k === o.extra.type).n + ' to ' + nt; save(); closeSheet(); say('Destination changed'); rerender(); }; });
R.rplaces = () => bar('Saved places') + `<div class="pad"><div class="list" style="margin-top:12px">${S.places.map((p, i) => `<div class="row"><span class="tk" aria-hidden="true">${ico(I.pin)}</span><span class="main"><b>${esc(p.l)}</b><small>${esc(p.a)}</small></span>${i > 1 ? `<button class="ic" type="button" data-pdel="${i}" aria-label="Delete ${esc(p.l)}">${ico(I.x)}</button>` : ''}</div>`).join('')}</div>
  <div class="field" style="margin-top:16px"><label for="npl">Add a place</label><span class="selw"><select id="npl" class="inp"><option value="">Choose</option>${Object.keys(PLACES).filter(p => !S.places.some(x => x.l === p) && !['Current location', 'Home', 'Work'].includes(p)).map(p => `<option>${esc(p)}</option>`).join('')}</select></span></div><button type="button" class="btn secondary full" id="nplGo">Save place</button></div>${note()}`;
after.rplaces = () => { $('nplGo').addEventListener('click', () => { const v = $('npl').value; if (!v) return; S.places.push({l:v, a:'İstanbul'}); save(); rerender(); }); };
on('pdel', i => { S.places.splice(+i, 1); save(); rerender(); });
/* rating a ride: add tip on the rating screen */
const _rate = R.rate;
R.rate = id => { const o = S.orders.find(x => x.id === id); const html = _rate(id); if (o?.svc !== 'ride') return html;
  return html.replace('<div class="field" style="margin-top:16px"><label for="rTxt">', `<div class="sh"><h2>Tip ${esc(o.extra.driver.n)}</h2></div><div class="chips" role="group" aria-label="Tip">${[0, 20, 40, 60].map(v => `<button type="button" class="chip" data-rtip="${v}" aria-pressed="${(RT.tip || 0) === v}">${v ? tl0(v) : 'No tip'}</button>`).join('')}</div><div class="field" style="margin-top:16px"><label for="rTxt">`); };
on('rtip', v => { RT.tip = +v; rerender(); });
const _afterRate = after.rate;
after.rate = id => { _afterRate(id); const o = S.orders.find(x => x.id === id); if (o?.svc !== 'ride') return;
  $('rateGo').addEventListener('click', async () => { const t = (o.rated && o.rated.tip) || 0; if (t && !o.tip) { if (!(await API.cmd('/api/services/rides/' + o.id + '/change', {tip:t}, showErr, {softMissing:true}))) return; o.tip = t; if (o.pay === 'balance') S.balance -= t; save(); } }); };
/* Activity, one search, account, addresses, swipe+, notifications */
let ACTF = 'all';
R.orders = () => { const L = S.orders.filter(o => ACTF === 'all' || o.svc === ACTF); const act = L.filter(o => !orderDone(o) || o.sched && !o.srv && o.status !== 'cancelled'), past = L.filter(o => !act.includes(o));
  const row = o => { const c = SVC[o.svc]; const st = o.srv ? (o.sched && o.srv.status === 'accepted' ? 'Accepted' : realHead(o)) : o.status === 'cancelled' ? 'Cancelled' : o.sched ? 'Scheduled' : orderDone(o) ? (o.svc === 'ride' ? 'Completed' : 'Delivered') : c.stages[orderStage(o)]?.[0] || 'Finding driver';
    return `<button type="button" class="row" data-go="track/${o.id}"><span class="tk" aria-hidden="true">${ico(I[o.svc])}</span><span class="main"><b>${esc(o.title)}</b><small>${c.name} · ${new Date(o.at + 3 * 3600e3).toISOString().slice(5, 10).split('-').reverse().join('/')} · ${o.id}${packNo(o) && ' · ' + packNo(o)}${o.srv && o.sched && !orderDone(o) ? ' · for ' + realSlot(o) : ''}</small></span><span class="val"><b>${tl(nowTotal(o))}</b><small class="stt ${orderOff(o) ? 'cancelled' : orderDone(o) ? 'filled' : 'open'}">${st}</small></span></button>`; };
  return top('Activity') + `<div class="pad"><div class="chips" role="group" aria-label="Filter by service" style="margin-top:8px">${[['all', 'All'], ...SVC_ORDER.map(k => [k, SVC[k].name])].map(([k, l]) => `<button type="button" class="chip" data-actf="${k}" aria-pressed="${ACTF === k}">${l}</button>`).join('')}</div>
  ${act.length ? `<div class="sh"><h2>In progress</h2></div><div class="list">${act.map(row).join('')}</div>` : ''}
  <div class="sh"><h2>Past</h2></div><div class="list">${past.map(row).join('') || '<p class="empty">Your orders and trips from every swipe service show up here.</p>'}</div></div>${note()}`; };
on('actf', v => { ACTF = v; rerender(); });

/* one search across services (Uber "one search") */
let QS = '';
R.search = () => top('Search') + `<div class="pad"><div class="field" style="margin-top:8px"><label for="qs" class="vh">Search swipe</label><input id="qs" class="inp" type="search" placeholder="Food, groceries, products, places" value="${esc(QS)}" autocomplete="off"></div><div id="qres" aria-live="polite"></div></div>${note()}`;
const paintSearch = () => { const q = QS.trim().toLowerCase(); const box = $('qres'); if (!box) return;
  if (!q) { box.innerHTML = `<div class="sh"><h2>Popular</h2></div><div class="wrapchips">${['Burger', 'Milk', 'Earbuds', 'Roses', 'Airport', 'Water'].map(t => `<button type="button" class="chip" data-qs="${t}">${t}</button>`).join('')}</div>`; return; }
  const st = Object.values(STORES).filter(s => (s.n + ' ' + (s.cuisine || '')).toLowerCase().includes(q));
  const it = Object.values(ITEMS).filter(i => (i.n + ' ' + (i.d || '')).toLowerCase().includes(q)).slice(0, 12);
  const pl2 = Object.keys(PLACES).filter(p => p.toLowerCase().includes(q) && !['Current location', 'Home', 'Work'].includes(p));
  const grp = (t, html) => html ? `<div class="sh"><h2>${t}</h2></div><div class="list">${html}</div>` : '';
  box.innerHTML = grp('Stores', st.map(storeLine).join('')) + grp('Products and dishes', it.map(i => { const s = STORES[i.store]; return `<button type="button" class="row" data-go="${s.svc === 'market' ? 'product/' + i.id : 'store/' + s.id}"><span class="tk" aria-hidden="true">${ico(I[s.svc])}</span><span class="main"><b>${esc(i.n)}</b><small>${SVC[s.svc].name} · ${esc(s.svc === 'market' ? SELLERS[i.seller].n : s.n)}</small></span><span class="val"><b>${tl(i.price)}</b></span></button>`; }).join('')) +
    grp('Rides', pl2.map(p => `<button type="button" class="row" data-rto2="${esc(p)}"><span class="tk" aria-hidden="true">${ico(I.ride)}</span><span class="main"><b>Ride to ${esc(p)}</b><small>From ${tl0(fare(RIDES[0]))}</small></span></button>`).join('')) ||
    `<p class="empty">No results for “${esc(QS)}”. Check the spelling or try a shorter word.</p>`; };
let qT; after.search = () => { const q = $('qs'); paintSearch(); q.addEventListener('input', () => { QS = q.value; clearTimeout(qT); qT = setTimeout(paintSearch, 200); }); };
on('qs', v => { QS = v; rerender(); });
on('rto2', v => { S.ride.to = v; save(); go('ride'); });

/* account */
const ME = () => { const u = API.me(); return u && !u.guest ? u : null; };
R.account = () => top('Account') + `<div class="pad"><div class="card" style="margin-top:8px"><small>${ME() ? 'Signed in as ' + esc(ME().email) : 'Not signed in'}</small><b>${ME() ? esc(ME().name) : 'Guest'}</b><small class="d">${S.points.toLocaleString('en-US')} points · worth ${tl(S.points / 100)} on any order</small></div>
  <div class="list" style="margin-top:12px"><a class="row" href="/account/?mode=signin&amp;next=%2Fservices%2F%23account"><span class="tk" aria-hidden="true">${ico(I.user)}</span><span class="main"><b>${ME() ? 'Sign-in details' : 'Sign in or create an account'}</b><small>${ME() ? 'See your email or sign out' : 'With an email and password'}</small></span></a></div>
  <div class="sh"><h2>Membership and money</h2></div><div class="list">
  <button type="button" class="row" data-go="plus"><span class="tk" aria-hidden="true">${ico(I.star)}</span><span class="main"><b>swipe+</b><small>${S.plus ? 'Member' : 'Free for 30 days, then ₺99 a month'}</small></span></button>
  <a class="row" href="/finance/"><span class="tk" aria-hidden="true">${ico(I.wallet)}</span><span class="main"><b>SwipeFinance balance</b><small>${tl(S.balance)} · add money, cards, transfers</small></span></a></div>
  <div class="sh"><h2>Delivery</h2></div><div class="list"><button type="button" class="row" data-go="addresses"><span class="tk" aria-hidden="true">${ico(I.pin)}</span><span class="main"><b>Addresses</b><small>${S.addrs.length} saved</small></span></button>
  <button type="button" class="row" data-go="rplaces"><span class="tk" aria-hidden="true">${ico(I.ride)}</span><span class="main"><b>Ride places</b><small>${S.places.length} saved</small></span></button>
  <button type="button" class="row" data-go="water"><span class="tk" aria-hidden="true">${ico(I.water)}</span><span class="main"><b>Water subscription</b><small>${S.waterSub ? 'On' : 'Off'}</small></span></button></div>
  <div class="sh"><h2>Notifications</h2></div>${sw('notif.orders', 'Order and delivery updates', 'Needed to know when your courier arrives', S.notif.orders)}${sw('notif.rides', 'Ride updates', 'Driver arriving, trip shared', S.notif.rides)}${sw('notif.offers', 'Offers', 'At most one a day', S.notif.offers)}
  <div class="sh"><h2>Appearance</h2></div><div class="seg" role="group" aria-label="Appearance">${[['light', 'Light'], ['dark', 'Dark'], ['device', 'Match device']].map(([k, l]) => `<button type="button" data-theme-set="${k}" aria-pressed="${S.theme === k}">${l}</button>`).join('')}</div>
  <div class="sh"><h2>Help</h2></div><div class="list"><button type="button" class="row" data-sheet="chat" aria-haspopup="dialog"><span class="tk" aria-hidden="true">${ico(I.chat)}</span><span class="main"><b>Chat with support</b><small>24/7, in Turkish and English</small></span></button></div>
  <div class="sh"><h2>Demo states</h2></div>${sw('sim.noCouriers', 'No couriers nearby', 'Delivery orders for now are refused', S.sim.noCouriers)}
  <button type="button" class="btn secondary full" data-reset style="margin-top:16px">Reset demo</button></div>${note()}`;
on('themeSet', v => { S.theme = v; save(); applyTheme(); rerender(); });
on('reset', () => { S = structuredClone(DEF); save(); applyTheme(); say('Demo reset'); go('home'); });

R.addresses = () => bar('Addresses') + `<div class="pad"><div class="list" style="margin-top:12px">${S.addrs.map(a => `<div class="row"><span class="tk" aria-hidden="true">${ico(I.pin)}</span><span class="main"><b>${esc(a.label)} · ${esc(a.area)}</b><small>${esc(a.line)}${a.note ? ' · ' + esc(a.note) : ''}</small></span>${S.addrs.length > 1 ? `<button class="ic" type="button" data-adel="${a.id}" aria-label="Delete ${esc(a.label)}">${ico(I.x)}</button>` : ''}</div>`).join('')}</div>
  <div class="sh"><h2>Add an address</h2></div>
  <div class="field"><label for="aL">Name</label><input id="aL" class="inp" placeholder="For example: Mum’s house" autocomplete="off"><p class="err" id="aLErr" hidden></p></div>
  <div class="field"><label for="aS">Street and number</label><input id="aS" class="inp" autocomplete="address-line1"><p class="err" id="aSErr" hidden></p></div>
  <div class="field"><label for="aA">Neighbourhood and district</label><input id="aA" class="inp" autocomplete="address-level2" placeholder="For example: Moda, Kadıköy"><p class="err" id="aAErr" hidden></p></div>
  <div class="field"><label for="aN">Directions for the courier (optional)</label><input id="aN" class="inp" autocomplete="off"></div>
  <button type="button" class="btn primary full" id="aGo">Save address</button></div>${note()}`;
after.addresses = () => { $('aGo').addEventListener('click', () => { const v = id => $(id).value.trim(); let bad = 0;
  [['aL', v('aL').length >= 2, 'Enter a name.'], ['aS', v('aS').length >= 5, 'Enter the street and number.'], ['aA', v('aA').length >= 3, 'Enter the neighbourhood and district.']].forEach(([id, ok, m]) => { showErr(id, ok ? '' : m); if (!ok && !bad) { bad = 1; $(id).focus(); } });
  if (bad) return; const id = 'a' + NOW(); S.addrs.push({id, label:v('aL'), line:v('aS'), area:v('aA'), note:v('aN')}); S.addr = id; save(); say('Address saved and selected'); rerender(); }); };
on('adel', id => { S.addrs = S.addrs.filter(a => a.id !== id); if (S.addr === id) S.addr = S.addrs[0].id; save(); rerender(); });

R.plus = () => bar('swipe+') + `<div class="pad"><h2 class="h">${S.plus ? 'You are a member' : 'One membership for every service'}</h2><p class="body">${S.plus ? '₺99 a month. Cancel any time.' : 'Free for 30 days, then ₺99 a month. Cancel any time in two taps.'}</p>
  ${kvl([['Food', 'Free delivery over ₺300'], ['Express', 'Free delivery over ₺250'], ['Market', 'Free shipping on every order'], ['Water and flowers', 'Free delivery'], ['Ride', '5% back in points'], ['Points', '5% back instead of 2% when you pay with SwipeFinance']])}
  <p class="body" style="margin-top:12px">Saved so far: ${tl(S.orders.reduce((a, o) => a + (S.plus && o.del === 0 && STORES[o.store]?.fee ? STORES[o.store].fee : 0), 0))}.</p></div>${note()}
  <div class="dock">${S.plus ? '<button type="button" class="btn secondary" data-plus="0">Cancel membership</button>' : '<button type="button" class="btn primary" data-plus="1">Start free trial</button>'}</div>`;
on('plus', async v => { if (v === '1') { if (!(await API.cmd('/api/services/plus', {on:true}, (f, m) => say(m)))) return; S.plus = true; save(); say('Welcome to swipe+. Your first 30 days are free'); return rerender(); }
  openSheet(`<h2 id="sheetT">Cancel swipe+?</h2><p class="body">Delivery fees apply again from your next order.</p><div style="display:grid;gap:8px;margin-top:12px"><button type="button" class="btn primary" data-pluscancel>Cancel membership</button><button type="button" class="btn secondary" data-close>Keep swipe+</button></div>`); });
on('pluscancel', async () => { if (!(await API.cmd('/api/services/plus', {on:false}, (f, m) => { closeSheet(); say(m); }))) return; S.plus = false; save(); closeSheet(); say('Membership cancelled'); rerender(); });

R.inbox = () => bar('Notifications', unread() ? `<button class="btn quiet" type="button" data-readall style="min-height:44px;padding:0 12px;font-size:14px">Mark all read</button>` : '') + `<div class="pad"><div class="list" style="margin-top:12px">${S.inbox.map(n => `<button type="button" class="row" data-note="${n.id}"><span class="main"><b>${n.read ? '' : '<i class="udot" aria-hidden="true"></i>'}${esc(n.t)}${n.read ? '' : '<span class="vh">, unread</span>'}</b><small>${esc(n.d)}</small></span></button>`).join('') || '<p class="empty">No notifications.</p>'}</div></div>${note()}`;
on('readall', () => { S.inbox.forEach(n => n.read = true); save(); rerender(); });
on('note', id => { const n = S.inbox.find(x => x.id === id); n.read = true; save(); go(n.go); });
/* proper nouns for the sentence-case check: store, seller and product brand names */
{ const m = document.querySelector('meta[name="ds-proper-nouns"]'); const extra = new Set();
  const add = t => String(t).split(/[\s,·]+/).forEach(w => { if (/^[A-ZÇĞİÖŞÜ]/.test(w)) extra.add(w.replace(/[^\wÇĞİÖŞÜçğıöşü]/g, '')); });
  Object.values(STORES).forEach(s => add(s.n)); Object.values(SELLERS).forEach(s => add(s.n)); Object.keys(PLACES).forEach(add); S.addrs.forEach(a => { add(a.label); add(a.area); });
  ['Erikli', 'Hayat', 'Sırma', 'Sütaş', 'Mum', 'Elif', 'Can', 'Deniz', 'Murat', 'Samet', 'Ayşe', 'Mert', 'Zeynep', 'Q', 'Android', 'Bluetooth', 'XL', 'XS', 'S', 'M', 'L', 'Comfort', 'Assist', 'Ride', 'Taxi', 'Express', 'Food', 'Market', 'Water', 'Flowers', 'Activity', 'Search', 'Home', 'Pro', 'USB', 'C'].forEach(w => extra.add(w));
  extra.forEach(w => PN.add(w));
  m.content += ',' + [...extra].filter(Boolean).join(','); }
/* ?demo=full seeds baskets and orders in every state, for demos and tests */
if (new URLSearchParams(location.search).get('demo') === 'full' && !S.orders.length) {
  addLine('f1', 1, {Side:'Fries'}); addLine('f5', 2); addLine('x10', 2); addLine('x32', 1); addLine('x2', 1); addLine('m3', 1, {Size:'M', Colour:'Navy'}); addLine('m1', 1, {Colour:'Black'}); addLine('c1', 1, {Size:'Standard'});
  const L = (store, ids) => ids.map(([id, q, o]) => ({k:lineKey(id, o || {}, ''), item:id, q, opts:o || {}, note:''}));
  const mk = (id, svc, store, lines, total, ago, extra={}) => ({id, svc, store, title:store ? STORES[store].n : '', lines, sub:total, del:0, fees:0, tip:0, promo:0, total, at:NOW() - ago, etaMin:STORES[store]?.eta?.[1] || 20, mode:'delivery', pay:'balance', sched:null, addr:'Home, Moda', status:'placed', extra, stageMs:SVC[svc].stageMs});
  S.orders = [
    mk('F-100201', 'food', 'b-doner', L('b-doner', [['f10', 2, {Size:'Regular'}], ['f14', 1]]), 600, 20000),
    mk('X-100188', 'express', 'x-swipe', L('x-swipe', [['x10', 2], ['x20', 1], ['x11', 1]]), 289.8, 864e5),
    mk('M-100150', 'market', 'm-market', L('m-market', [['m6', 1]]), 1590, 4 * 864e5),
    mk('C-100120', 'flowers', 'c-flora', L('c-flora', [['c3', 1]]), 1490, 6 * 864e5, {to:'Ayşe Demir', ad:'Bağdat Caddesi 210, Suadiye', msg:'Happy birthday!'}),
    {id:'R-100099', svc:'ride', store:null, title:'Comfort to Taksim Square', total:340, at:NOW() - 864e5 * 2, pay:'balance', mode:'ride', sched:null, status:'placed', stageMs:15000, extra:{type:'comfort', from:'Current location', to:'Taksim Square', stops:[], km:12.4, pin:'4821', driver:{n:'Murat', car:'Toyota Corolla, grey', plate:'34 SWP 271', r:4.92, trips:'3,410'}}},
    {id:'R-100300', svc:'ride', store:null, title:'Ride to Work', total:265, at:NOW() - 20000, pay:'balance', mode:'ride', sched:null, status:'placed', stageMs:600000, extra:{type:'swipe', from:'Current location', to:'Work', stops:[], km:11.2, pin:'7302', driver:{n:'Murat', car:'Toyota Corolla, grey', plate:'34 SWP 271', r:4.92, trips:'3,410'}}}];
  S.orders[0].stageMs = 600000; save(); }
render(true);
API.attach(() => S, () => rerender());
}
