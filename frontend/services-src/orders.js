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
