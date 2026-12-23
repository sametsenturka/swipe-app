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
