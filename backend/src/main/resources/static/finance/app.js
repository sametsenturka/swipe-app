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

/* SwipeFinance account — benchmarks: Papara, Enpara, Revolut, Monzo, Wise */
I.qr = '<rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2"/>';
I.send = '<path d="M5 12h13M13 6l6 6-6 6"/>'; I.req = '<path d="M19 12H6M11 6l-5 6 5 6"/>'; I.bill = '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>';
I.vault = '<rect x="3" y="5" width="18" height="15" rx="2"/><circle cx="12" cy="12.5" r="3.5"/><path d="M12 9v1M12 15v1M3 9h2M3 16h2"/>'; I.pie = '<path d="M12 3v9h9a9 9 0 1 1-9-9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>';
I.fx = '<path d="M4 8h13l-3-3M20 16H7l3 3"/>'; I.eye = '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>';
I.snow = '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9 4l3 2 3-2M9 20l3-2 3 2"/>'; I.bolt = '<path d="M13 3L5 13h6l-1 8 8-10h-6z"/>'; I.phone2 = '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>';
I.wifi = '<path d="M5 12a10 10 0 0 1 14 0M8 15a6 6 0 0 1 8 0"/><circle cx="12" cy="18" r="1"/>'; I.gas = '<path d="M12 3c3 4 5 6 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-6 1-9z"/>';

/* ───────── state ───────── */
const DEF = {activated:false, hide:false, acct:'TRY', bal:{TRY:12480.50, USD:310.25, EUR:0, XAU:2.35}, theme:'light', inbox:[{id:'n1', t:'Electricity bill due in 3 days', d:'Enerjisa · ₺684.20 · turn on auto-pay', go:'bill/elec', read:false}],
  vaults:[{id:'v1', n:'Holiday in Bodrum', goal:30000, have:11250, date:'June 2027', round:true}, {id:'v2', n:'Emergency fund', goal:50000, have:20400, date:'', round:false}],
  budgets:{Groceries:4000, 'Eating out':3000, Transport:1500}, cards:[{id:'c1', kind:'physical', n:'Debit card', last:'4417', frozen:false, online:true, contactless:true, atm:true, abroad:false, limit:15000},
  {id:'c2', kind:'virtual', n:'Online shopping', last:'9023', frozen:false, online:true, contactless:false, atm:false, abroad:true, limit:5000}],
  bills:[{id:'elec', n:'Electricity', co:'Enerjisa', no:'4002 1187 33', due:684.20, auto:false, ico:'bolt'}, {id:'gas', n:'Natural gas', co:'İGDAŞ', no:'7713 0042', due:1240.75, auto:true, ico:'gas'}, {id:'water', n:'Water', co:'İSKİ', no:'90 112 664', due:312.40, auto:false, ico:'water'}, {id:'net', n:'Internet', co:'Türk Telekom', no:'8501 2297', due:499.00, auto:true, ico:'wifi'}],
  sched:[{id:'s1', to:'Ahmet Y. (rent)', amt:25000, every:'Monthly on the 1st', next:'1 January'}],
  people:[{id:'elif', n:'Elif Kaya', s:'swipe user · @elif'}, {id:'mert', n:'Mert Aydın', s:'swipe user · @mert'}, {id:'deniz', n:'Deniz Yılmaz', s:'Bank account · TR33 …4410', iban:'TR330006100519786457841326'}],
  tx:[['t1', 'swipe express', 'Groceries', -412.30, 'Yesterday 19:42', 'c1'], ['t2', 'Elif Kaya', 'Transfers', 500, 'Mon 21:10', ''], ['t3', 'swipe ride', 'Transport', -286, 'Mon 08:55', 'c1'], ['t4', 'Netflix', 'Subscriptions', -229.99, 'Sun 00:01', 'c2'], ['t5', 'Burger Yard', 'Eating out', -640, 'Sat 20:31', 'c1'], ['t6', 'Salary · Northwind Ltd', 'Income', 68500, '15 December', ''], ['t7', 'Spotify', 'Subscriptions', -99.99, '14 December', 'c2'], ['t8', 'Migros', 'Groceries', -1185.60, '13 December', 'c1'], ['t9', 'İstanbulkart top-up', 'Transport', -400, '12 December', 'c1'], ['t10', 'Moda Kahve', 'Eating out', -270, '12 December', 'c1']].map(([id, m, cat, v, when, card]) => ({id, m, cat, v, when, card})),
  points:1840, roundups:184.30, sim:{}};
let S = (() => { try { const s = JSON.parse(localStorage.getItem('swipe.fin2') || 'null'); return s ? Object.assign(structuredClone(DEF), s) : structuredClone(DEF); } catch (e) { return structuredClone(DEF); } })();
const save = () => { API.fix(S); try { localStorage.setItem('swipe.fin2', JSON.stringify(S)); } catch (e) {} };
{ const q = new URLSearchParams(location.search); if (q.get('demo') === 'on') S.activated = true; if (['light', 'dark', 'device'].includes(q.get('theme'))) S.theme = q.get('theme'); }
const mq = matchMedia('(prefers-color-scheme: dark)');
const applyTheme = () => { document.documentElement.dataset.theme = S.theme === 'dark' || (S.theme === 'device' && mq.matches) ? 'dark' : 'light'; };
applyTheme();
const CUR = {TRY:['₺', 'Turkish lira'], USD:['$', 'US dollar'], EUR:['€', 'Euro'], XAU:['', 'Gold, grams']};
const RATE = {TRY:1, USD:42.85, EUR:50.10, XAU:3720}; // ₺ per unit, sample
const amt = (v, c='TRY') => c === 'XAU' ? nf(v, 3) + ' g' : (v < 0 ? '−' : '') + CUR[c][0] + nf(v);
const samt = v => (v < 0 ? '−' : '+') + '₺' + nf(v);
const hideOr = s => S.hide ? '•••' : s;
const ADDR = () => ({label:'Home', area:'Moda, Kadıköy'});
const ibanOk = s => { const v = s.replace(/\s+/g, '').toUpperCase(); if (!/^TR\d{24}$/.test(v)) return false; const r = v.slice(4) + v.slice(0, 4); const n = r.replace(/[A-Z]/g, c => c.charCodeAt(0) - 55); let m = 0; for (const d of n) m = (m * 10 + +d) % 97; return m === 1; };
const fmtIban = s => s.replace(/\s+/g, '').replace(/(.{4})/g, '$1 ').trim();
const addTx = (m, cat, v, card='') => { S.tx.unshift({id:'t' + Date.now(), m, cat, v, at:Date.now(), when:'Just now', card}); };

/* gate: account must be opened first */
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
const TABS = [['home', 'Home', I.home], ['payments', 'Payments', I.send], ['cards', 'Cards', I.card], ['insights', 'Spending', I.pie]];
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
const SHEETS = {}, RADIO = {}; on('sheet', k => SHEETS[k] && SHEETS[k]()); on('r', (g, t) => { if (!t.disabled && RADIO[g]) RADIO[g](t.dataset.v, t); });
const GATED = r => !S.activated && !['intro', 'verify', 'ready'].includes(r);
const _render = render;

/* ───────── onboarding (kept from the first flow) ───────── */
let OB = {step:0};
R.intro = () => `<div class="pad" style="padding-top:calc(16px + env(safe-area-inset-top))"><div class="brand">${toHome()}<img class="appicon" src="/img/apps/finance.svg" alt="" width="40" height="40"><span class="nm">SwipeFinance</span></div><h1 id="h1" tabindex="-1" class="h" style="font:600 30px/1.1 var(--font-display);letter-spacing:-.03em;margin:32px 0 8px">Your everyday current account</h1>
  <p class="body">Free debit card, instant transfers with FAST, bills, savings and 2% back in points on swipe orders.</p>${kvl([['Monthly fee', '₺0'], ['Transfers with FAST', 'Free, 24/7'], ['Card abroad', 'No FX fee up to ₺25,000 a month'], ['Your money', 'Kept at partner banks; e-money is not covered by deposit insurance']])}
  <label class="check" style="margin-top:12px"><input type="checkbox" id="obAg"><span>I have read the framework agreement and the privacy notice.</span></label><p class="err" id="obAgErr" hidden></p></div>${note('Design sample: balances, rates, people and companies are example values.')}
  <div class="dock"><button type="button" class="btn primary" id="obGo">Open my account</button></div>`;
after.intro = () => $('obGo').addEventListener('click', () => { if (!$('obAg').checked) return showErr('obAg', 'Tick to accept before you continue.'); go('verify'); });
R.verify = () => bar('Check your identity') + `<div class="pad"><div class="steps" role="img" aria-label="Step ${OB.step + 1} of 2"><i class="on"></i><i class="${OB.step ? 'on' : ''}"></i></div>
  ${OB.step === 0 ? `<h2 class="h">Scan your ID card</h2><p class="body">Hold the chip of your Turkish ID card to the back of your phone. We read it with NFC; nothing is stored on this phone.</p>
    <div class="field"><label for="tc">T.C. identity number</label><input id="tc" class="inp" inputmode="numeric" maxlength="11" autocomplete="off"><p class="err" id="tcErr" hidden></p></div>` :
    `<h2 class="h">Take a short video selfie</h2><p class="body">Look at the camera and turn your head slowly. This proves it is you holding the ID.</p>`}</div>${note()}
  <div class="dock"><button type="button" class="btn primary" id="vGo">${OB.step === 0 ? 'Scan ID card' : 'Start video'}</button></div>`;
const tcOk = s => { if (!/^[1-9]\d{10}$/.test(s)) return false; const d = s.split('').map(Number); const o = d[0] + d[2] + d[4] + d[6] + d[8], e = d[1] + d[3] + d[5] + d[7]; return ((o * 7 - e) % 10 + 10) % 10 === d[9] && d.slice(0, 10).reduce((a, b) => a + b, 0) % 10 === d[10]; };
STEPBACK.verify = () => OB.step > 0 && (OB.step = 0, true);
after.verify = () => $('vGo').addEventListener('click', async () => { if (OB.step === 0) { const v = $('tc').value.trim(); if (!tcOk(v)) return showErr('tc', 'This identity number is not valid. Check the 11 digits.'); OB.tc = v; OB.step = 1; return rerender(); }
  const vb = $('vGo'); vb.disabled = true; const ok = await API.cmd('/api/finance/verify', {nationalId:OB.tc}, (f, m) => { OB.step = 0; rerender(); showErr('tc', m); }); if (!ok) return; OB = {step:0}; S.activated = true; save(); go('ready'); });
R.ready = () => `<div class="pad done"><span class="tick" aria-hidden="true">${ico(I.check, 2.2)}</span><h1 id="h1" tabindex="-1" class="h" style="margin-top:0">Your account is open</h1><p class="body">Your virtual card works now; the physical card arrives in 2 working days. Your IBAN is ready to share.</p>
  ${kvl([['IBAN', 'TR12 0020 6001 2345 6789 0123 45'], ['Card', 'Virtual, ending 9023']])}</div>${note()}<div class="dock"><button type="button" class="btn primary" data-go="home">Go to my account</button></div>`;

/* ───────── home ───────── */
const holder = () => { const u = API.me(); return u && !u.guest ? u.name : 'Guest'; }; const recent = t => !t.at || t.at > Date.now() - 30 * 864e5; /* spending is over the last 30 days */ const spentMonth = cat => -S.tx.filter(t => t.v < 0 && recent(t) && (!cat || t.cat === cat)).reduce((a, t) => a + t.v, 0);
R.home = () => { const c = S.acct; const total = Object.entries(S.bal).reduce((a, [k, v]) => a + v * RATE[k], 0);
  return top('Home', 'SwipeFinance', `<button class="ic" type="button" data-go="profile" aria-label="Profile and settings">${ico(I.user)}</button>`) + `<section class="band" aria-label="Balance"><div class="ph" style="padding-top:8px">
  <div class="k"><span class="kv1">${CUR[c][1]} account <button type="button" class="eye" data-hide aria-pressed="${S.hide}" aria-label="${S.hide ? 'Show balances' : 'Hide balances'}">${ico(S.hide ? '<path d="M3 3l18 18"/><path d="M10.6 6.1A10 10 0 0 1 12 6c6.5 0 10 6 10 6a17 17 0 0 1-3.2 3.9M6.6 6.6C3.7 8.4 2 12 2 12s3.5 6 10 6c1.8 0 3.3-.4 4.6-1"/>' : I.eye)}</button></span></div>
  <p class="big">${hideOr(amt(S.bal[c], c))}</p><p class="meta"><span>All accounts ${hideOr('₺' + nf(total))}</span><span>IBAN TR12 …0123 45</span></p>
  <div class="chips" role="group" aria-label="Accounts" style="margin-top:12px">${Object.keys(S.bal).map(k => `<button type="button" class="chip" data-acct="${k}" aria-pressed="${c === k}">${CUR[k][1]}<small>${hideOr(amt(S.bal[k], k))}</small></button>`).join('')}</div></div></section>
  <div class="pad"><div class="tiles" style="grid-template-columns:repeat(4,minmax(0,1fr))">${[['addmoney', I.plus, 'Add money', 1], ['send', I.send, 'Send'], ['request', I.req, 'Request'], ['qr', I.qr, 'Pay by QR']].map(([g, i, l, hi]) => `<button type="button" class="qa${hi ? ' hi' : ''}" data-go="${g}"><span class="bx">${ico(i)}</span>${l}</button>`).join('')}</div>
  <div class="tiles" style="grid-template-columns:repeat(4,minmax(0,1fr));margin-top:8px">${[['bills', I.bill, 'Bills'], ['fx', I.fx, 'Exchange'], ['vaults', I.vault, 'Savings'], ['insights', I.pie, 'Spending']].map(([g, i, l]) => `<button type="button" class="qa" data-go="${g}"><span class="bx">${ico(i)}</span>${l}</button>`).join('')}</div>
  <div class="sh"><h2>This month</h2><button class="more" type="button" data-go="insights">Details</button></div>
  <div class="bars">${Object.entries(S.budgets).map(([k, b]) => { const s = spentMonth(k); return `<div><span>${k}</span><span class="bt" role="img" aria-label="${k}: ${'₺' + nf(s)} of ${'₺' + nf(b)} budget"><i style="width:${Math.min(100, s / b * 100)}%;background:var(--${s > b ? 'alert' : 'ink'})"></i></span><b>${hideOr('₺' + nf(s, 0))}</b></div>`; }).join('')}</div>
  <div class="sh"><h2>Savings</h2><button class="more" type="button" data-go="vaults">All</button></div><div class="list">${S.vaults.map(vaultRow).join('')}</div>
  <div class="sh"><h2>Recent</h2><button class="more" type="button" data-go="txs">All</button></div><div class="list">${S.tx.slice(0, 5).map(txRow).join('')}</div></div>${note('Design sample: balances, rates, people and companies are example values.')}`; };
const txRow = t => `<button type="button" class="row" data-go="tx/${t.id}"><span class="tk" aria-hidden="true">${esc(t.m.replace(/^swipe /, '').slice(0, 2).toUpperCase())}</span><span class="main"><b>${esc(t.m)}</b><small>${esc(t.cat)} · ${esc(t.when)}</small></span><span class="val"><b class="${t.v > 0 ? 'gain' : ''}">${hideOr(samt(t.v))}</b></span></button>`;
const vaultRow = v => `<button type="button" class="row" data-go="vault/${v.id}"><span class="tk" aria-hidden="true">${ico(I.vault)}</span><span class="main"><b>${esc(v.n)}</b><small>${hideOr('₺' + nf(v.have, 0))} of ₺${nf(v.goal, 0)}${v.date ? ' · by ' + esc(v.date) : ''}</small><span class="bt" style="display:block;margin-top:6px" aria-hidden="true"><i style="width:${Math.min(100, v.have / v.goal * 100)}%;background:var(--ink)"></i></span></span><span class="val"><small>${Math.round(v.have / v.goal * 100)}%</small></span></button>`;
on('acct', k => { S.acct = k; save(); rerender(); });
on('hide', () => { S.hide = !S.hide; save(); rerender(); });

/* ───────── payments tab ───────── */
R.payments = () => top('Payments', 'SwipeFinance') + `<div class="pad"><div class="list" style="margin-top:8px">${[['send', I.send, 'Send money', 'To swipe users instantly, to any IBAN with FAST'], ['request', I.req, 'Request money', 'Send a link; they pay by swipe or card'], ['split', I.users, 'Split a bill', 'Share a payment with friends'], ['bills', I.bill, 'Bills and top-ups', 'Electricity, gas, water, internet, mobile'], ['qr', I.qr, 'Pay by QR', 'At shops that show a TR Karekod'], ['scheduled', I.clock, 'Scheduled transfers', pl(S.sched.length, 'active order', 'active orders')]].map(([g, i, t, d]) => `<button type="button" class="row" data-go="${g}"><span class="tk" aria-hidden="true">${ico(i)}</span><span class="main"><b>${t}</b><small>${d}</small></span></button>`).join('')}</div>
  <div class="sh"><h2>People</h2></div><div class="list">${S.people.map(p => `<button type="button" class="row" data-go="amount/${p.id}"><span class="tk" aria-hidden="true">${p.n.split(' ').map(w => w[0]).join('')}</span><span class="main"><b>${esc(p.n)}</b><small>${esc(p.s)}</small></span></button>`).join('')}</div></div>${note()}`;
R.send = () => bar('Send money') + `<div class="pad"><div class="sh"><h2>Recent</h2></div><div class="list">${S.people.map(p => `<button type="button" class="row" data-go="amount/${p.id}"><span class="tk" aria-hidden="true">${p.n.split(' ').map(w => w[0]).join('')}</span><span class="main"><b>${esc(p.n)}</b><small>${esc(p.s)}</small></span></button>`).join('')}</div>
  <div class="sh"><h2>New recipient</h2></div><div class="field"><label for="nIban">IBAN</label><input id="nIban" class="inp" autocomplete="off" autocapitalize="characters" placeholder="TR00 0000 0000 0000 0000 0000 00" aria-describedby="nIbanErr"><p class="err" id="nIbanErr" hidden></p></div>
  <div class="field"><label for="nName">Name on the account</label><span class="hint">We check it matches the bank’s records.</span><input id="nName" class="inp" autocomplete="off"><p class="err" id="nNameErr" hidden></p></div><button type="button" class="btn secondary full" id="nGo">Continue</button></div>${note()}`;
after.send = () => { $('nIban').addEventListener('blur', e => { e.target.value = fmtIban(e.target.value.toUpperCase()); });
  $('nGo').addEventListener('click', () => { const iban = $('nIban').value, nm = $('nName').value.trim(); let bad = 0; showErr('nIban', ''); showErr('nName', '');
    if (!ibanOk(iban)) { showErr('nIban', 'This IBAN is not valid. It starts with TR and has 26 characters.'); bad = 1; $('nIban').focus(); }
    if (nm.split(/\s+/).length < 2) { showErr('nName', 'Enter the first and last name.'); if (!bad) $('nName').focus(); bad = 1; }
    if (bad) return; const id = 'p' + Date.now(); S.people.push({id, n:nm, s:'Bank account · ' + fmtIban(iban).slice(0, 4) + ' …' + iban.replace(/\s/g, '').slice(-4), iban}); save(); go('amount/' + id); }); };
let TF = {};
R.amount = pid => { const p = S.people.find(x => x.id === pid); if (!p) return bar('Send') + '<p class="empty">Recipient not found.</p>'; TF = TF.pid === pid ? TF : {pid, amt:'', note:'', when:'now'};
  return bar('Send to ' + esc(p.n.split(' ')[0])) + `<div class="pad"><p class="body" style="margin-top:16px">${esc(p.s)}${p.iban ? ' · FAST, arrives in seconds' : ' · instant and free'}</p>
  <div class="field"><label for="tAmt">Amount</label><div class="amtin"><span aria-hidden="true">₺</span><input id="tAmt" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(TF.amt)}" aria-describedby="tAmtErr tAmtHint"></div><span class="hint" id="tAmtHint" style="margin-top:6px">Available ₺${nf(S.bal.TRY)} · FAST limit ₺100,000 per transfer</span><p class="err" id="tAmtErr" hidden></p></div>
  <div class="field"><label for="tNote">Description</label><input id="tNote" class="inp" maxlength="60" value="${esc(TF.note)}" placeholder="For example: dinner"></div>
  <div class="field"><span class="lbl" id="twl">When</span><div class="seg" role="group" aria-labelledby="twl">${[['now', 'Now'], ['monthly', 'Every month']].map(([k, l]) => `<button type="button" data-tw="${k}" aria-pressed="${TF.when === k}">${l}</button>`).join('')}</div></div></div>${note()}
  <div class="dock"><button type="button" class="btn primary" id="tGo">Review</button></div>`; };
on('tw', v => { TF.amt = $('tAmt').value; TF.note = $('tNote').value; TF.when = v; rerender(); });
after.amount = pid => { $('tGo').addEventListener('click', () => { TF.amt = $('tAmt').value; TF.note = $('tNote').value; const v = +TF.amt.replace(/,/g, ''); const p = S.people.find(x => x.id === pid);
  if (!v || v <= 0) return showErr('tAmt', 'Enter an amount.'); if (v > S.bal.TRY) return showErr('tAmt', 'More than your balance of ₺' + nf(S.bal.TRY) + '.'); if (v > 100000) return showErr('tAmt', 'FAST transfers are limited to ₺100,000. Split it or use EFT.');
  openSheet(`<h2 id="sheetT">Check and send</h2>${kvl([['To', esc(p.n)], ['Account', esc(p.s)], ['Amount', '₺' + nf(v)], ['Fee', '₺0.00'], ['Description', esc(TF.note || '—')], ['When', TF.when === 'now' ? 'Now' : 'Every month from today']])}
    ${v >= 20000 && p.iban ? '<p class="risk strong">Large transfer to a new account. Fraudsters often pose as banks, police or sellers. If someone asked you to move money urgently, stop.</p>' : ''}
    <div style="display:grid;gap:8px;margin-top:12px"><button type="button" class="btn primary" id="tYes">Send ₺${nf(v)}</button><button type="button" class="btn secondary" data-close>Edit</button></div>`);
  $('tYes').onclick = async () => { const tb = $('tYes'); tb.disabled = true; const srv = await API.cmd('/api/finance/transfers', {toName:p.n, iban:p.iban || null, amount:v, note:TF.note || ''}, showErr); if (!srv) { tb.disabled = false; closeSheet(); return; } S.bal.TRY -= v; addTx(p.n, 'Transfers', -v); if (TF.when === 'monthly') S.sched.push({id:'s' + Date.now(), to:p.n, amt:v, every:'Monthly', next:'19 January'}); save(); closeSheet(); TF = {}; go('sent/' + pid + '/' + v); }; }); };
R.sent = (pid, v) => { const p = S.people.find(x => x.id === pid); return `<div class="pad done"><span class="tick" aria-hidden="true">${ico(I.check, 2.2)}</span><h1 id="h1" tabindex="-1" class="h" style="margin-top:0">Sent ₺${nf(+v)}</h1><p class="body">${esc(p.n)} has it now. Reference ${'FST' + String(Date.now()).slice(-8)}.</p>
  <div style="display:grid;gap:8px"><button type="button" class="btn secondary" data-msg="Receipt saved as PDF">Save receipt</button></div></div>${note()}<div class="dock"><button type="button" class="btn primary" data-go="home">Done</button></div>`; };
R.request = () => bar('Request money') + `<div class="pad"><div class="field" style="margin-top:16px"><label for="rqAmt">Amount</label><div class="amtin"><span aria-hidden="true">₺</span><input id="rqAmt" inputmode="decimal" placeholder="0" autocomplete="off"></div><p class="err" id="rqAmtErr" hidden></p></div>
  <div class="field"><label for="rqFor">What for</label><input id="rqFor" class="inp" maxlength="60"></div><p class="body">You get a link and a QR code. Anyone can pay it with swipe or a bank card; it expires in 7 days.</p></div>${note()}<div class="dock"><button type="button" class="btn primary" id="rqGo">Create link</button></div>`;
after.request = () => $('rqGo').addEventListener('click', () => { const v = +$('rqAmt').value; if (!v || v <= 0) return showErr('rqAmt', 'Enter an amount.'); openSheet(`<h2 id="sheetT">Link ready</h2><p class="body">swipe.app/pay/sm-${String(Date.now()).slice(-5)} · ₺${nf(v)}</p><div style="display:grid;gap:8px;margin-top:12px"><button type="button" class="btn primary" data-msg="Link copied">Copy link</button><button type="button" class="btn secondary" data-close>Done</button></div>`); });
let SP = {who:['elif', 'mert'], tx:'t5'};
R.split = () => { const t = S.tx.find(x => x.id === SP.tx); const n = SP.who.length + 1; return bar('Split a bill') + `<div class="pad"><div class="sh"><h2>Payment</h2></div><div class="list">${txRow(t)}</div><div class="sh"><h2>With</h2></div>
  ${S.people.filter(p => !p.iban).map(p => `<label class="check" style="border-bottom:1px solid var(--line);margin:0"><input type="checkbox" data-spw="${p.id}"${SP.who.includes(p.id) ? ' checked' : ''}><span>${esc(p.n)}</span></label>`).join('')}
  ${kvl([['Total', '₺' + nf(-t.v)], ['Each person, you included', '₺' + nf(-t.v / n)], ['You get back', '₺' + nf(-t.v / n * (n - 1)), 1]])}</div>${note()}<div class="dock"><button type="button" class="btn primary" id="spGo"${SP.who.length ? '' : ' disabled'}>Send ${pl(SP.who.length, 'request')}</button></div>`; };
after.split = () => { document.querySelectorAll('[data-spw]').forEach(c => c.addEventListener('change', () => { const i = SP.who.indexOf(c.dataset.spw); c.checked ? i < 0 && SP.who.push(c.dataset.spw) : SP.who.splice(i, 1); rerender(); }));
  $('spGo').addEventListener('click', () => { say('Requests sent. You get a notification when they pay'); go('payments'); }); };
on('split', id => { SP.tx = id; go('split'); });

/* bills (Papara / Enpara fatura) */
R.bills = () => bar('Bills and top-ups') + `<div class="pad"><div class="list" style="margin-top:12px">${S.bills.map(b => `<button type="button" class="row" data-go="bill/${b.id}"><span class="tk" aria-hidden="true">${ico(I[b.ico])}</span><span class="main"><b>${b.n}</b><small>${esc(b.co)} · ${b.auto ? 'Auto-pay on' : 'Due in 3 days'}</small></span><span class="val"><b>₺${nf(b.due)}</b></span></button>`).join('')}</div>
  <div class="sh"><h2>Mobile top-up</h2></div><div class="field"><label for="tuNo">Phone number</label><input id="tuNo" class="inp" type="tel" inputmode="tel" placeholder="05xx xxx xx xx" autocomplete="tel"><p class="err" id="tuNoErr" hidden></p></div>
  <div class="chips" role="group" aria-label="Top-up amount">${[100, 250, 500].map(v => `<button type="button" class="chip" data-tu="${v}">₺${v}</button>`).join('')}</div>
  <button type="button" class="btn secondary full" id="addBill" style="margin-top:20px">${ico(I.plus)}Add a bill</button></div>${note()}`;
on('tu', async v => { const n = $('tuNo').value.replace(/\s/g, ''); if (!/^05\d{9}$/.test(n)) return showErr('tuNo', 'Enter a mobile number like 0532 123 45 67.'); if (!(await API.cmd('/api/finance/topups', {number:n, amount:+v}, showErr))) return; S.bal.TRY -= +v; addTx('Mobile top-up', 'Bills', -v); save(); say(`₺${v} top-up sent to ${n.slice(0, 4)} … ${n.slice(-2)}`); rerender(); });
after.bills = () => $('addBill').addEventListener('click', () => openSheet(`<h2 id="sheetT">Add a bill</h2><div class="field" style="margin-top:12px"><label for="abCo">Company</label><span class="selw"><select id="abCo" class="inp">${['AYEDAŞ', 'Turkcell Superonline', 'Vodafone home internet', 'Kadıköy municipality, property tax'].map(c => `<option>${c}</option>`).join('')}</select></span></div><div class="field"><label for="abNo">Subscriber number</label><input id="abNo" class="inp" inputmode="numeric" autocomplete="off"><p class="err" id="abNoErr" hidden></p></div><button type="button" class="btn primary full" id="abGo">Find my bill</button>`) || ($('abGo').onclick = () => { if ($('abNo').value.trim().length < 6) return showErr('abNo', 'Enter the subscriber number on your bill.'); closeSheet(); say('No unpaid bill found. We will tell you when one arrives'); }));
R.bill = id => { const b = S.bills.find(x => x.id === id); return bar(b.n) + `<div class="pad"><h2 class="h">₺${nf(b.due)}</h2><p class="body">${esc(b.co)} · subscriber ${b.no}</p>${kvl([['Period', 'November'], ['Due date', '22 December'], ['Last paid', '₺' + nf(b.due * 0.92) + ' on 21 November']])}
  ${sw('auto', 'Auto-pay', 'We pay it on the due date and tell you the day before', b.auto).replace('data-sw="auto"', `data-bauto="${id}"`)}</div>${note()}
  <div class="dock"><button type="button" class="btn primary" id="bPay"${b.due ? '' : ' disabled'}>${b.due ? 'Pay ₺' + nf(b.due) : 'Paid'}</button></div>`; };
on('bauto', id => { const b = S.bills.find(x => x.id === id); b.auto = !b.auto; save(); say(b.auto ? 'Auto-pay on' : 'Auto-pay off'); rerender(); });
after.bill = id => $('bPay').addEventListener('click', async () => { const b = S.bills.find(x => x.id === id); if (b.due > S.bal.TRY) return say('Not enough balance'); if (!(await API.cmd('/api/finance/bills/' + id + '/pay', {}, showErr))) return; S.bal.TRY -= b.due; addTx(b.co, 'Bills', -b.due); b.due = 0; save(); say('Paid. Receipt in your transactions'); rerender(); });

/* QR (TR Karekod) */
R.qr = () => bar('Pay by QR') + `<div class="pad"><div class="card" style="margin-top:16px;aspect-ratio:1/1;display:grid;place-items:center;background:var(--tile);border:0"><span class="body" style="margin:0;text-align:center">Camera preview<br>Point at the QR code on the till</span></div>
  <button type="button" class="btn primary full" id="qrScan" style="margin-top:12px">Simulate a scan</button><p class="body" style="margin-top:12px">Works with TR Karekod at any shop. You always see the shop name and amount before paying.</p></div>${note()}`;
after.qr = () => $('qrScan').addEventListener('click', () => { openSheet(`<h2 id="sheetT">Pay Moda Kahve?</h2>${kvl([['Shop', 'Moda Kahve, Kadıköy'], ['Amount', '₺185.00'], ['From', 'Turkish lira account']])}<div style="display:grid;gap:8px;margin-top:12px"><button type="button" class="btn primary" id="qrPay">Pay ₺185.00</button><button type="button" class="btn secondary" data-close>Cancel</button></div>`);
  $('qrPay').onclick = async () => { if (!(await API.cmd('/api/finance/qr', {merchant:'Moda Kahve', amount:185}, showErr))) return; S.bal.TRY -= 185; addTx('Moda Kahve', 'Eating out', -185); save(); closeSheet(); say('Paid ₺185.00 to Moda Kahve'); go('home'); }; });
R.scheduled = () => bar('Scheduled transfers') + `<div class="pad"><div class="list" style="margin-top:12px">${S.sched.map(s => `<div class="row"><span class="tk" aria-hidden="true">${ico(I.clock)}</span><span class="main"><b>${esc(s.to)}</b><small>₺${nf(s.amt)} · ${esc(s.every)} · next ${esc(s.next)}</small></span><button class="ic" type="button" data-schdel="${s.id}" aria-label="Stop transfer to ${esc(lcfirst(s.to))}">${ico(I.x)}</button></div>`).join('') || '<p class="empty">No scheduled transfers.</p>'}</div><p class="body" style="margin-top:12px">Set one up from Send money by choosing “Every month”.</p></div>${note()}`;
const lcfirst = s => s;
on('schdel', id => { openSheet(`<h2 id="sheetT">Stop this transfer?</h2><p class="body">Future payments stop. Payments already sent stay sent.</p><div style="display:grid;gap:8px;margin-top:12px"><button type="button" class="btn primary" data-schyes="${id}">Stop transfer</button><button type="button" class="btn secondary" data-close>Keep it</button></div>`); });
on('schyes', id => { S.sched = S.sched.filter(s => s.id !== id); save(); closeSheet(); say('Scheduled transfer stopped'); rerender(); });

/* add money */
R.addmoney = () => bar('Add money') + `<div class="pad"><div class="sh"><h2>From another bank</h2></div><p class="body">Send with FAST or EFT to your IBAN. It arrives in seconds, 24/7.</p>${kvl([['Name', esc(holder())], ['IBAN', 'TR12 0020 6001 2345 6789 0123 45'], ['Bank', 'SwipeFinance via partner bank']])}<button type="button" class="btn secondary full" data-msg="IBAN copied" style="margin-top:12px">Copy IBAN</button>
  <div class="sh"><h2>With a debit card</h2></div><div class="field"><label for="amC">Amount</label><input id="amC" class="inp" inputmode="decimal" placeholder="₺0" autocomplete="off"><p class="err" id="amCErr" hidden></p></div><p class="body">Free from Turkish debit cards. Credit cards are not accepted.</p><button type="button" class="btn primary full" id="amGo">Add from card ending 7731</button></div>${note()}`;
after.addmoney = () => $('amGo').addEventListener('click', async () => { const v = +$('amC').value.replace(/[₺,]/g, ''); if (!v || v <= 0) return showErr('amC', 'Enter an amount.'); if (v > 50000) return showErr('amC', 'Up to ₺50,000 a day by card.'); if (!(await API.cmd('/api/finance/add-money', {amount:v}, showErr))) return; S.bal.TRY += v; addTx('Top-up from card', 'Transfers', v); save(); say('₺' + nf(v) + ' added'); go('home'); });

/* exchange: lira, dollars, euros, gold */
let FXS = {from:'TRY', to:'USD', amt:''};
R.fx = () => { const spread = FXS.to === 'XAU' || FXS.from === 'XAU' ? 0.01 : 0.002; const v = +FXS.amt || 0; const out = v * RATE[FXS.from] / RATE[FXS.to] * (1 - spread);
  return bar('Exchange') + `<div class="pad"><p class="body" style="margin-top:16px">Rates update every 15 seconds while markets are open. You see the final amount before you confirm.</p>
  <div class="field"><label for="fxFrom">From</label><span class="selw"><select id="fxFrom" class="inp">${Object.keys(S.bal).map(k => `<option value="${k}"${FXS.from === k ? ' selected' : ''}>${CUR[k][1]} · ${amt(S.bal[k], k)}</option>`).join('')}</select></span></div>
  <div class="field"><label for="fxAmt">Amount</label><input id="fxAmt" class="inp" inputmode="decimal" autocomplete="off" value="${esc(FXS.amt)}"><p class="err" id="fxAmtErr" hidden></p></div>
  <div class="field"><label for="fxTo">To</label><span class="selw"><select id="fxTo" class="inp">${Object.keys(S.bal).filter(k => k !== FXS.from).map(k => `<option value="${k}"${FXS.to === k ? ' selected' : ''}>${CUR[k][1]}</option>`).join('')}</select></span></div>
  ${kvl([['Rate', `${FXS.from === 'XAU' ? '1 g gold' : CUR[FXS.from][0] + '1'} = ${FXS.to === 'XAU' ? nf(RATE[FXS.from] / RATE[FXS.to], 4) + ' g gold' : CUR[FXS.to][0] + nf(RATE[FXS.from] / RATE[FXS.to], 4)}`], ['Spread', (spread * 100).toFixed(1) + '%, included'], ['You get', '<span id="fxOut">' + (v ? amt(out, FXS.to) : '—') + '</span>', 1]])}
  <p class="riskline" data-ds-risk>Exchange rates and gold prices move; converting back later can give you less.</p></div>${note('Design sample: rates are example values.')}<div class="dock"><button type="button" class="btn primary" id="fxGo">Exchange</button></div>`; };
after.fx = () => { $('fxFrom').addEventListener('change', e => { FXS.from = e.target.value; if (FXS.to === FXS.from) FXS.to = FXS.from === 'TRY' ? 'USD' : 'TRY'; FXS.amt = ''; rerender(); }); $('fxTo').addEventListener('change', e => { FXS.to = e.target.value; rerender(); });
  $('fxAmt').addEventListener('input', e => { FXS.amt = e.target.value; const sp = FXS.to === 'XAU' || FXS.from === 'XAU' ? 0.01 : 0.002; const v = +FXS.amt || 0; $('fxOut').textContent = v ? amt(v * RATE[FXS.from] / RATE[FXS.to] * (1 - sp), FXS.to) : '—'; });
  $('fxGo').addEventListener('click', async () => { const v = +FXS.amt; if (!v || v <= 0) return showErr('fxAmt', 'Enter an amount.'); if (v > S.bal[FXS.from]) return showErr('fxAmt', 'More than you have in this account.'); if (!(await API.cmd('/api/finance/exchange', {from:FXS.from, to:FXS.to, amount:v}, showErr))) return;
    const sp = FXS.to === 'XAU' || FXS.from === 'XAU' ? 0.01 : 0.002; const out = v * RATE[FXS.from] / RATE[FXS.to] * (1 - sp); S.bal[FXS.from] -= v; S.bal[FXS.to] += out; save(); say(`Exchanged. ${amt(out, FXS.to)} added`); FXS.amt = ''; S.acct = FXS.to; go('home'); }); };

/* savings vaults (Revolut / Monzo pots, Papara kumbara) */
R.vaults = () => bar('Savings') + `<div class="pad"><div class="card" style="margin-top:16px"><small>Interest</small><b>45.00% a year, paid every day</b><small class="d">Before tax. Withholding tax of 15% is taken on interest. The rate can change; we tell you 7 days before.</small></div>
  <div class="list" style="margin-top:12px">${S.vaults.map(vaultRow).join('')}</div>
  <div class="card" style="margin-top:16px"><small>Round-ups</small><b>₺${nf(S.roundups)} saved this year</b><small class="d">Card payments round up to the next ₺10 and the change goes to “${esc(S.vaults.find(v => v.round)?.n || 'a goal')}”.</small></div>
  <div class="sh"><h2>New goal</h2></div><div class="field"><label for="vgN">Name</label><input id="vgN" class="inp" maxlength="30" placeholder="For example: new laptop"><p class="err" id="vgNErr" hidden></p></div>
  <div class="field"><label for="vgT">Target</label><input id="vgT" class="inp" inputmode="numeric" placeholder="₺0" autocomplete="off"><p class="err" id="vgTErr" hidden></p></div><button type="button" class="btn secondary full" id="vgGo">Create goal</button></div>${note()}`;
after.vaults = () => $('vgGo').addEventListener('click', () => { const n = $('vgN').value.trim(), t = +$('vgT').value.replace(/[₺,]/g, ''); let bad = 0; showErr('vgN', ''); showErr('vgT', '');
  if (!n) { showErr('vgN', 'Enter a name.'); bad = 1; } if (!t || t < 100) { showErr('vgT', 'Enter a target of ₺100 or more.'); bad = 1; } if (bad) return; S.vaults.push({id:'v' + Date.now(), n, goal:t, have:0, date:'', round:false}); save(); say('Goal created'); rerender(); });
R.vault = id => { const v = S.vaults.find(x => x.id === id); return bar(esc(v.n)) + `<div class="pad"><p class="big" style="margin-top:16px">${hideOr('₺' + nf(v.have))}</p><p class="body">of ₺${nf(v.goal, 0)}${v.date ? ' by ' + esc(v.date) : ''} · earned ₺${nf(v.have * 0.45 / 365 * 30)} interest this month</p>
  <div class="bt" aria-hidden="true"><i style="width:${Math.min(100, v.have / v.goal * 100)}%;background:var(--ink)"></i></div>
  ${sw('round', 'Round-ups go here', 'Only one goal can receive round-ups', v.round).replace('data-sw="round"', `data-vround="${id}"`)}
  <div class="field" style="margin-top:16px"><label for="vAmt">Amount</label><input id="vAmt" class="inp" inputmode="decimal" placeholder="₺0" autocomplete="off"><p class="err" id="vAmtErr" hidden></p></div>
  <div class="dock2"><button type="button" class="btn secondary" data-vmove="out">Withdraw</button><button type="button" class="btn primary" data-vmove="in">Add</button></div></div>${note()}`; };
on('vround', id => { S.vaults.forEach(v => v.round = v.id === id ? !v.round : false); save(); rerender(); });
on('vmove', async dir => { const v = S.vaults.find(x => x.id === ROUTE.split('/')[1]); const a = +$('vAmt').value.replace(/[₺,]/g, ''); if (!a || a <= 0) return showErr('vAmt', 'Enter an amount.');
  if (dir === 'in' && a > S.bal.TRY) return showErr('vAmt', 'More than your balance.'); if (dir === 'out' && a > v.have) return showErr('vAmt', 'More than this goal holds.');
  if (!(await API.cmd('/api/finance/vaults/' + v.id + '/move', {dir, amount:a}, showErr))) return;
  v.have += dir === 'in' ? a : -a; S.bal.TRY += dir === 'in' ? -a : a; save(); say(dir === 'in' ? 'Added to ' + v.n : 'Moved to your main account'); rerender(); });

/* insights + budgets */
R.insights = () => { const cats = {}; S.tx.filter(t => t.v < 0 && recent(t)).forEach(t => cats[t.cat] = (cats[t.cat] || 0) - t.v); const tot = Object.values(cats).reduce((a, b) => a + b, 0); const mx = Math.max(...Object.values(cats));
  const subs = S.tx.filter(t => t.cat === 'Subscriptions' && recent(t));
  return top('Spending', 'SwipeFinance') + `<div class="pad"><p class="big" style="margin-top:8px">₺${nf(tot)}</p><p class="body">Spent in the last 30 days</p>
  <div class="bars" style="margin-top:12px">${Object.entries(cats).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div><span>${k}</span><span class="bt" aria-hidden="true"><i style="width:${v / mx * 100}%;background:var(--ink)"></i></span><b>₺${nf(v, 0)}</b></div>`).join('')}</div>
  <div class="sh"><h2>Budgets</h2></div>${Object.entries(S.budgets).map(([k, b]) => { const s = cats[k] || 0; return `<div class="field"><label for="bg-${k.replace(/\W/g, '')}">${k} · ₺${nf(s, 0)} spent${s > b ? ' · over budget' : ''}</label><input id="bg-${k.replace(/\W/g, '')}" class="inp" inputmode="numeric" value="${b}" data-budget="${esc(k)}" aria-describedby="bgh-${k.replace(/\W/g, '')}"><span class="hint" id="bgh-${k.replace(/\W/g, '')}" style="margin-top:6px">We notify you at 80% and 100%.</span></div>`; }).join('')}
  <div class="sh"><h2>Subscriptions we found</h2></div><div class="list">${subs.map(t => `<button type="button" class="row" data-go="tx/${t.id}"><span class="tk" aria-hidden="true">${esc(t.m.slice(0, 2).toUpperCase())}</span><span class="main"><b>${esc(t.m)}</b><small>Monthly · next around the same date</small></span><span class="val"><b>₺${nf(-t.v)}</b></span></button>`).join('')}</div>
  <p class="body" style="margin-top:12px">Cancel a subscription with the company. You can also block a merchant on the card.</p></div>${note()}`; };
after.insights = () => document.querySelectorAll('[data-budget]').forEach(i => i.addEventListener('change', () => { const v = +i.value; if (v > 0) { S.budgets[i.dataset.budget] = v; save(); say('Budget saved'); } }));

/* transactions */
let TXF = 'All';
R.txs = () => { const cats = ['All', ...new Set(S.tx.map(t => t.cat))]; const L = S.tx.filter(t => TXF === 'All' || t.cat === TXF);
  return bar('Transactions', `<button class="ic" type="button" data-sheet="stmt" aria-haspopup="dialog" aria-label="Download statement">${ico(I.doc)}</button>`) + `<div class="pad"><div class="chips" role="group" aria-label="Category" style="margin-top:12px">${cats.map(c => `<button type="button" class="chip" data-txf="${c}" aria-pressed="${TXF === c}">${c}</button>`).join('')}</div><div class="list" style="margin-top:8px">${L.map(txRow).join('')}</div></div>${note()}`; };
on('txf', v => { TXF = v; rerender(); });
SHEETS.stmt = () => openSheet(`<h2 id="sheetT">Statement</h2><div class="field" style="margin-top:12px"><label for="stP">Period</label><span class="selw"><select id="stP" class="inp"><option>December</option><option>November</option><option>Last 3 months</option><option>This year</option></select></span></div><div style="display:grid;gap:8px"><button type="button" class="btn primary" data-msg="Statement saved as PDF">Download PDF</button><button type="button" class="btn secondary" data-msg="Statement saved as a spreadsheet">Download for Excel</button></div>`);
R.tx = id => { const t = S.tx.find(x => x.id === id); if (!t) return bar('Transaction') + '<p class="empty">Not found.</p>'; const card = S.cards.find(c => c.id === t.card);
  return bar('Transaction') + `<div class="pad"><p class="big" style="margin-top:16px">${samt(t.v)}</p><p class="body">${esc(t.m)} · ${esc(t.when)}</p>
  ${kvl([['Status', 'Completed'], ['Category', `<span class="selw" style="display:inline-block;width:170px"><label class="vh" for="txCat">Category</label><select id="txCat" class="inp" style="min-height:44px">${['Groceries', 'Eating out', 'Transport', 'Subscriptions', 'Bills', 'Shopping', 'Transfers', 'Income'].map(c => `<option${c === t.cat ? ' selected' : ''}>${c}</option>`).join('')}</select></span>`], card ? ['Card', esc(card.n) + ' ending ' + card.last] : null, t.v < 0 && card ? ['Points earned', String(Math.floor(-t.v * 0.02))] : null, ['Reference', id.toUpperCase() + '-2026-12']])}
  ${t.v < 0 ? `<div class="list" style="margin-top:16px"><button type="button" class="row" data-split="${id}"><span class="tk" aria-hidden="true">${ico(I.users)}</span><span class="main"><b>Split this payment</b><small>Ask friends for their part</small></span></button>
  <button type="button" class="row" data-msg="Receipt photo attached"><span class="tk" aria-hidden="true">${ico(I.doc)}</span><span class="main"><b>Add a receipt</b><small>Keep a photo with this payment</small></span></button>
  ${card ? `<button type="button" class="row" data-dispute="${id}" aria-haspopup="dialog"><span class="tk" aria-hidden="true">${ico(I.shield)}</span><span class="main"><b>I don’t recognise this</b><small>Freeze the card and start a dispute</small></span></button>` : ''}</div>` : ''}</div>${note()}`; };
after.tx = id => $('txCat')?.addEventListener('change', e => { S.tx.find(x => x.id === id).cat = e.target.value; save(); say('Category changed'); });
on('dispute', id => { const t = S.tx.find(x => x.id === id); openSheet(`<h2 id="sheetT">Report this payment</h2><p class="body">${esc(t.m)} · ${samt(t.v)}. We freeze the card now so nothing else goes through, and open a dispute with the shop. Most are resolved in 10 working days.</p><div style="display:grid;gap:8px;margin-top:12px"><button type="button" class="btn primary" data-disyes="${id}">Freeze card and report</button><button type="button" class="btn secondary" data-close>Cancel</button></div>`); });
on('disyes', id => { const t = S.tx.find(x => x.id === id); const c = S.cards.find(x => x.id === t.card); c.frozen = true; save(); closeSheet(); say('Card frozen. Dispute opened, reference DS-' + id.toUpperCase()); go('cards'); });

/* cards */
R.cards = () => top('Cards', 'SwipeFinance') + `<div class="pad">${S.cards.map(c => `<button type="button" class="card panelcard" data-go="card/${c.id}" style="margin-top:12px;min-height:150px;position:relative"><small>${c.kind === 'virtual' ? 'Virtual card' : 'Debit card'} · Visa</small><b style="font:600 20px var(--font-display);letter-spacing:-.02em;margin-top:40px;color:inherit">•••• ${c.last}</b><small class="d">${esc(c.n)}${c.frozen ? ' · frozen' : ''}</small></button>`).join('')}
  <button type="button" class="btn secondary full" data-newcard style="margin-top:16px">${ico(I.plus)}New virtual card</button><p class="body" style="margin-top:12px">Virtual cards work at once for online shopping. A single-use card changes its number after each payment.</p></div>${note()}`;
on('newcard', () => openSheet(`<h2 id="sheetT">New virtual card</h2><div role="radiogroup" aria-labelledby="sheetT" style="margin-top:12px">${radio('nck', 'multi', NCK, 'Reusable', 'For subscriptions and shops you trust')}${radio('nck', 'single', NCK, 'Single use', 'New number after each payment; safest for new shops')}</div><button type="button" class="btn primary full" data-ncgo>Create card</button>`));
let NCK = 'multi';
RADIO.nck = v => { NCK = v; sheet.querySelectorAll('[data-r="nck"]').forEach(b => b.setAttribute('aria-checked', b.dataset.v === v)); };
on('ncgo', () => { const last = String(1000 + Math.floor(Math.random() * 9000)); S.cards.push({id:'c' + Date.now(), kind:'virtual', n:NCK === 'single' ? 'Single use' : 'Virtual card', last, frozen:false, online:true, contactless:false, atm:false, abroad:true, limit:5000}); save(); closeSheet(); say('Card ending ' + last + ' is ready'); rerender(); });
let SHOWC = null;
R.card = id => { const c = S.cards.find(x => x.id === id); if (!c) return bar('Card') + '<p class="empty">Card not found.</p>'; const shown = SHOWC === id;
  return bar(esc(c.n)) + `<div class="pad"><div class="card panelcard" style="margin-top:16px;min-height:170px"><small>${c.kind === 'virtual' ? 'Virtual' : 'Debit'} · Visa${c.frozen ? ' · frozen' : ''}</small><b style="font:600 20px var(--font-display);letter-spacing:.04em;margin-top:36px" aria-label="${shown ? 'Card number 4921 7310 0458 ' + c.last : 'Card number hidden, ends ' + c.last}">${shown ? '4921 7310 0458 ' + c.last : '•••• •••• •••• ' + c.last}</b><small class="d">${shown ? 'Expires 09/30 · CVV 482' : esc(holder())}</small></div>
  <div class="tiles" style="grid-template-columns:repeat(3,minmax(0,1fr))"><button type="button" class="qa${c.frozen ? ' hi' : ''}" data-cfreeze="${id}" aria-pressed="${c.frozen}"><span class="bx">${ico(I.snow)}</span>${c.frozen ? 'Unfreeze' : 'Freeze'}</button><button type="button" class="qa" data-cshow="${id}" aria-pressed="${shown}"><span class="bx">${ico(I.eye)}</span>${shown ? 'Hide details' : 'Show details'}</button><button type="button" class="qa" data-msg="Added to your phone wallet"><span class="bx">${ico(I.phone2)}</span>Add to wallet</button></div>
  <div class="sh"><h2>Controls</h2></div>${[['online', 'Online payments', 'Shops on the internet and in apps'], ['contactless', 'Contactless', 'Tap to pay up to ₺1,500 without PIN'], ['atm', 'Cash machines', 'Withdraw cash at any ATM'], ['abroad', 'Payments abroad', 'Turn on before you travel']].filter(([k]) => c.kind === 'physical' || k === 'online' || k === 'abroad').map(([k, l, d]) => sw(k, l, d, c[k]).replace(`data-sw="${k}"`, `data-cctl="${k}" data-card="${id}"`)).join('')}
  <div class="field" style="margin-top:16px"><label for="cLim">Monthly spending limit</label><input id="cLim" class="inp" inputmode="numeric" value="${c.limit}"><span class="hint" style="margin-top:6px">₺${nf(spentMonth(), 0)} spent this month</span><p class="err" id="cLimErr" hidden></p></div>
  <div class="list" style="margin-top:8px">${c.kind === 'physical' ? `<button type="button" class="row" data-cpin><span class="tk" aria-hidden="true">${ico(I.lock)}</span><span class="main"><b>Show PIN</b><small>After Face ID or your passcode</small></span></button><button type="button" class="row" data-clost="${id}" aria-haspopup="dialog"><span class="tk" aria-hidden="true">${ico(I.shield)}</span><span class="main"><b>Lost or stolen</b><small>Cancel this card and send a new one</small></span></button>` : `<button type="button" class="row" data-cdel="${id}" aria-haspopup="dialog"><span class="tk" aria-hidden="true">${ico(I.x)}</span><span class="main"><b>Delete card</b><small>Subscriptions on it stop working</small></span></button>`}</div></div>${note()}`; };
on('cfreeze', id => { const c = S.cards.find(x => x.id === id); c.frozen = !c.frozen; save(); say(c.frozen ? 'Card frozen. Payments are declined until you unfreeze' : 'Card unfrozen'); rerender(); });
on('cshow', id => { if (SHOWC === id) { SHOWC = null; return rerender(); } openSheet(`<h2 id="sheetT">Confirm it’s you</h2><p class="body">Use Face ID or your swipe passcode to see the card details.</p><div style="display:grid;gap:8px;margin-top:12px"><button type="button" class="btn primary" data-cshowyes="${id}">Confirm</button><button type="button" class="btn secondary" data-close>Cancel</button></div>`); });
on('cshowyes', id => { SHOWC = id; closeSheet(); rerender(); setTimeout(() => { if (SHOWC === id) { SHOWC = null; if (ROUTE === 'card/' + id) rerender(); } }, 30000); });
on('cctl', (k, t) => { const c = S.cards.find(x => x.id === t.dataset.card); c[k] = !c[k]; save(); rerender(); });
on('cpin', () => openSheet(`<h2 id="sheetT">Your PIN</h2><p class="big" style="letter-spacing:.3em;margin:12px 0">4 7 1 9</p><p class="body">Hidden again when you close this.</p><button type="button" class="btn primary full" data-close>Close</button>`));
on('clost', id => openSheet(`<h2 id="sheetT">Cancel this card?</h2><p class="body">It stops working at once and cannot be turned back on. A new card with a new number arrives in 2 working days; your virtual cards keep working.</p><div style="display:grid;gap:8px;margin-top:12px"><button type="button" class="btn primary" data-clostyes="${id}">Cancel and replace</button><button type="button" class="btn secondary" data-close>Keep card</button></div>`));
on('clostyes', id => { const c = S.cards.find(x => x.id === id); c.last = String(1000 + Math.floor(Math.random() * 9000)); c.frozen = false; save(); closeSheet(); say('Old card cancelled. New card ending ' + c.last + ' is on its way'); rerender(); });
on('cdel', id => openSheet(`<h2 id="sheetT">Delete this card?</h2><p class="body">Payments and subscriptions on it will be declined.</p><div style="display:grid;gap:8px;margin-top:12px"><button type="button" class="btn primary" data-cdelyes="${id}">Delete card</button><button type="button" class="btn secondary" data-close>Keep card</button></div>`));
on('cdelyes', id => { S.cards = S.cards.filter(c => c.id !== id); save(); closeSheet(); say('Card deleted'); go('cards'); });
after.card = id => $('cLim')?.addEventListener('change', e => { const v = +e.target.value; if (!v || v < 100) return showErr('cLim', 'Enter ₺100 or more.'); showErr('cLim', ''); S.cards.find(c => c.id === id).limit = v; save(); say('Limit saved'); });

/* profile */
R.profile = () => bar('Profile') + `<div class="pad">${kvl([['Name', esc(holder())], ['Phone', '0532 ••• •• 18'], ['IBAN', 'TR12 0020 6001 2345 6789 0123 45'], ['Points', S.points.toLocaleString('en-US') + ' · worth ₺' + nf(S.points / 100)]])}
  <div class="sh"><h2>Appearance</h2></div><div class="seg" role="group" aria-label="Appearance">${[['light', 'Light'], ['dark', 'Dark'], ['device', 'Match device']].map(([k, l]) => `<button type="button" data-theme-set="${k}" aria-pressed="${S.theme === k}">${l}</button>`).join('')}</div>
  <div class="sh"><h2>Security</h2></div><div class="list"><button type="button" class="row" data-msg="This phone is the only signed-in device"><span class="tk" aria-hidden="true">${ico(I.phone2)}</span><span class="main"><b>Signed-in devices</b><small>1 phone</small></span></button><button type="button" class="row" data-msg="Daily transfer limit is ₺250,000"><span class="tk" aria-hidden="true">${ico(I.lock)}</span><span class="main"><b>Limits</b><small>Transfers, card and cash</small></span></button></div>
  <div class="sh"><h2>Documents</h2></div><div class="list"><button type="button" class="row" data-sheet="stmt" aria-haspopup="dialog"><span class="tk" aria-hidden="true">${ico(I.doc)}</span><span class="main"><b>Statements</b><small>PDF or spreadsheet</small></span></button><button type="button" class="row" data-msg="Account confirmation letter saved"><span class="tk" aria-hidden="true">${ico(I.doc)}</span><span class="main"><b>Account confirmation letter</b><small>For visas and landlords</small></span></button></div>
  <div class="sh"><h2>More from swipe</h2></div><div class="list"><a class="row" href="/"><img class="appicon" src="/img/apps/services.svg" alt="" width="40" height="40"><span class="main"><b>All of swipe</b><small>Food, express, rides and more</small></span></a></div>
  <button type="button" class="btn secondary full" data-reset style="margin-top:20px">Reset demo</button></div>${note()}`;
on('themeSet', v => { S.theme = v; save(); applyTheme(); rerender(); });
on('reset', () => { S = structuredClone(DEF); save(); applyTheme(); say('Demo reset'); go('intro'); });
R.inbox = () => bar('Notifications') + `<div class="pad"><div class="list" style="margin-top:12px">${S.inbox.map(n => `<button type="button" class="row" data-note="${n.id}"><span class="main"><b>${n.read ? '' : '<i class="udot" aria-hidden="true"></i>'}${esc(n.t)}${n.read ? '' : '<span class="vh">, unread</span>'}</b><small>${esc(n.d)}</small></span></button>`).join('')}</div></div>${note()}`;
on('note', id => { const n = S.inbox.find(x => x.id === id); n.read = true; save(); go(n.go); });

/* gate + boot */
addEventListener('hashchange', () => { const r = (location.hash.slice(1) || 'home').split('/')[0]; if (GATED(r)) location.replace('#intro'); }, true);
/* On a new device the account's saved state arrives a moment later: then go to the page that was asked for. */
{ const want = location.hash.slice(1) || 'home'; if (GATED(want.split('/')[0]) || want === 'intro') { history.replaceState(null, '', '#intro'); API.whenReady().then(() => { if (S.activated && location.hash === '#intro') location.replace('#' + (want === 'intro' ? 'home' : want)); }); } }
{ const m = document.querySelector('meta[name="ds-proper-nouns"]'); m.content += ',Enerjisa,İGDAŞ,İSKİ,Türk,Telekom,Netflix,Spotify,Migros,Northwind,Ltd,Elif,Kaya,Mert,Aydın,Deniz,Yılmaz,Ahmet,Y,FAST,EFT,IBAN,TR,Karekod,Visa,Face,Kahve,Moda,Samet,AYEDAŞ,Turkcell,Superonline,Vodafone,Kadıköy,Bodrum,Excel,PDF,CVV,ATM,PIN,T.C,C';
  ['İstanbulkart','Burger','Yard','Green','Bowl','Bodrum','Getir','Swipe'].forEach(w => m.content += ',' + w); }
render(true);
API.attach(() => S, () => rerender());
}
