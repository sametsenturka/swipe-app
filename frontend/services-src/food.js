/* swipe food — benchmarks: Uber Eats, DoorDash, Yemeksepeti, Getir Yemek */
SVC.food = {name:'Food', home:'food', prefix:'F', tag:() => tagOf('food'), plusFreeOver:300, smallOrder:25, serviceFee:0.02, tips:[0, 20, 40, 60], payAtDoor:true,
  modes:[['delivery', 'Delivery'], ['pickup', 'Pickup']], dropoff:true, notePh:'For example: no onions, sauce on the side',
  stages:[['Order sent', 'Waiting for the restaurant to accept'], ['Preparing', 'The restaurant is cooking your order'], ['On the way', 'Your courier picked it up'], ['Delivered', 'Enjoy your meal']],
  doneText:o => o.mode === 'pickup' ? 'Picked up. Enjoy your meal.' : 'Delivered at ' + hm(o.at + 3 * STAGE_MS) + '.', badTags:['Cold or late', 'Missing item', 'Wrong item', 'Taste', 'Packaging', 'Portion size'],
  legal:'Allergy? Tell the restaurant in the item note and check with them; we cannot promise any dish is free from allergens.',
  cartExtras:st => `<div class="sh"><h2>Extras</h2></div>${sw('utensils', 'Cutlery and napkins', 'Off by default to cut waste', S.utensils)}
    <button type="button" class="row" data-go="group/${st.id}"><span class="tk" aria-hidden="true">${ico(I.users)}</span><span class="main"><b>${GROUP && GROUP.store === st.id ? 'Group order is open' : 'Start a group order'}</b><small>${GROUP && GROUP.store === st.id ? pl(GROUP.people.length, 'person', 'people') + ' added items' : 'Share a link, everyone adds their own food'}</small></span></button>`,
  trackExtras:(o, st) => orderOff(o) ? '' : o.mode === 'pickup' ? `<div class="card" style="margin-bottom:12px"><small>Pick up at</small><b>${esc(STORES[o.store].n)}</b><small class="d">${esc(STORES[o.store].addr)}. Show order number ${o.id.slice(-4)} at the counter.</small></div>` :
    st >= 2 && !orderDone(o) ? foodCourier(o) : o.extra.dropPhoto || (orderDone(o) && o.dropoff === 'leave') ? '<p class="body">Left at the door. Photo sent to your notifications.</p>' : ''
};
const courierCard = (n, v, r) => `<div class="card" style="margin-bottom:12px"><div class="driver"><span class="av" aria-hidden="true">${n[0]}</span><div style="flex:1"><b style="margin:0">${n}</b><small class="d">${v} · ★ ${r}</small></div>
  <button class="ic" type="button" id="chatC" aria-haspopup="dialog" aria-label="Message ${n}">${ico(I.chat)}</button><button class="ic" type="button" data-msg="Calling ${n} through a hidden number" aria-label="Call ${n}">${ico(I.phone)}</button></div></div>`;
let GROUP = null;

/* ───────── the real status of a food order ─────────
   o.srv = {status, reason, courier, deliveredAt, refunded} is the server's word on it, kept with the order so every screen says
   the same and the last known status stays when the connection drops. Orders the server does not know (samples from
   ?demo=full, the offline prototype) have no o.srv and go on with the timer, like the other services.
   reason and courier are written by other people: always through esc(). */
const foodStages = o => o.mode === 'pickup' ? [['Order sent'], ['Preparing'], ['Ready to collect'], ['Picked up']] : SVC.food.stages;
const foodStage = o => ({placed:0, accepted:1, ready:o.mode === 'pickup' ? 2 : 1, picked_up:2, delivered:3})[o.srv.status] ?? -1;
const dayNo = t => Math.floor((t + 3 * 3600e3) / 864e5); // Istanbul days
/* the slot was chosen on the day of the order, so "tomorrow" becomes "today" a day later */
const foodSlot = o => { const [d, h] = String(o.sched).split('-'); if (!/^\d+$/.test(d) || !/^\d+$/.test(h)) return esc(o.sched);
  const off = dayNo(o.at) + +d - dayNo(NOW()); return `${off === 0 ? 'today' : off === 1 ? 'tomorrow' : dayLabel(off)} ${h}:00–${+h + 1}:00`; };
const foodHead = o => { const s = o.srv.status; return s === 'cancelled' ? 'Cancelled' : s === 'rejected' ? 'Rejected' : o.sched && s === 'placed' ? 'Scheduled' : o.sched && s === 'accepted' ? 'Accepted for ' + foodSlot(o) : foodStages(o)[foodStage(o)][0]; };
/* minutes left by the store's own estimate; 0 when it is planned for later or the estimate has passed */
const foodMin = o => o.sched || orderDone(o) || o.srv.status === 'ready' && o.mode === 'pickup' ? 0 : Math.max(0, Math.ceil(o.etaMin - (NOW() - o.at) / 60000));
const foodRefund = o => { const v = tl(o.total - (o.srv.refunded || 0)); return o.pay === 'balance' ? v + ' is back in your SwipeFinance balance.' : o.pay === 'card' ? v + ' goes back to your card in 3–5 working days.' : 'You were not charged.'; };
const foodSub = o => { const s = o.srv, who = s.courier && esc(s.courier), slot = o.sched ? 'For ' + foodSlot(o) + '. ' : '';
  if (s.status === 'rejected') return `${s.reason ? `The restaurant said: “${esc(s.reason)}”. ` : 'The restaurant could not take your order. '}${foodRefund(o)}`;
  if (s.status === 'cancelled') return foodRefund(o);
  if (s.status === 'delivered') return (o.mode === 'pickup' ? 'Picked up' : 'Delivered') + (s.deliveredAt ? ' at ' + hm(s.deliveredAt) : '') + '. Enjoy your meal.';
  const t = s.status === 'placed' ? 'Waiting for the restaurant to accept' : s.status === 'accepted' ? (o.sched ? 'The restaurant has accepted your order' : 'The restaurant is cooking your order') :
    s.status === 'picked_up' ? (who ? who + ' has your order' : 'Your courier picked it up') : o.mode === 'pickup' ? 'Your order is waiting for you at the restaurant' : who ? 'Packed. ' + who + ' is coming to collect it' : 'Packed and waiting for a courier';
  return (s.status === 'accepted' ? '' : slot) + t + (foodMin(o) ? ` · about ${foodMin(o)} min` : o.sched ? '.' : ''); };
const foodCourier = o => { const n = esc(o.srv?.courier || ''); return `<div class="card" style="margin-bottom:12px"><div class="driver"><span class="av" aria-hidden="true">${n ? esc([...o.srv.courier][0]) : ico(I.user)}</span><div style="flex:1"><b style="margin:0">${n || 'Your courier'}</b><small class="d">On the way to you</small></div></div></div>`; };
/* help before the food is there: the server refunds only delivered orders */
const foodHelpLater = o => bar('Help with this order') + `<div class="pad"><h2 class="h">${orderOff(o) ? foodHead(o) : 'Not delivered yet'}</h2><p class="body">${esc(o.title)} · ${o.id}</p>
  <p class="body">${orderOff(o) ? foodSub(o) : 'You can report a missing or wrong item here once your order is delivered.' + (o.srv.status === 'placed' ? ' Until the restaurant accepts it, you can cancel it on the order page.' : '')}</p>
  <div class="sh"><h2>Other help</h2></div><div class="list"><button type="button" class="row" data-sheet="chat"><span class="tk" aria-hidden="true">${ico(I.chat)}</span><span class="main"><b>Chat with support</b><small>Usually answers in 2 minutes, 24/7</small></span></button></div></div>${note()}`;

/* asking the server: every 4 seconds on the tracking page, every 15 on Home and Activity while a food order is open.
   One request at a time, none while the page is hidden, and nothing is saved or repainted unless something changed. */
let asking = false, foodGen = 0;
const openFood = () => S.orders.some(o => o.srv && !orderDone(o));
/* a rejection is told once per order: the id is the order's own, so a reload, another tab or the swipe home can not repeat it.
   rejAt is when the customer's app first heard; the home cards show the rejection for two minutes from then. */
const tellRejected = o => { o.rejAt = NOW(); const id = 'rej-' + o.id; if (!S.inbox.some(n => n.id === id)) S.inbox.unshift({id, t:'Food: order rejected', d:`${o.title} · see why and where your money is`, go:'track/' + o.id, read:false}); };
const justRejected = () => S.orders.find(o => o.srv?.status === 'rejected' && NOW() - (o.rejAt || 0) < 120000);
const takeFood = rows => { const ids = []; let money = false;
  for (const j of rows) { const o = j.svc === 'food' && S.orders.find(x => x.id === j.id); if (!o) continue;
    const n = {status:j.status, reason:j.reason ?? null, courier:j.courier ?? null, deliveredAt:j.deliveredAt ? Date.parse(j.deliveredAt) : null, refunded:+j.refunded || 0}, was = o.srv;
    if (was && Object.keys(n).every(k => (was[k] ?? null) === n[k])) continue;
    o.srv = n; o.status = n.status === 'cancelled' ? 'cancelled' : 'placed'; ids.push(o.id);
    if (n.status === 'rejected' && was?.status !== 'rejected') tellRejected(o);
    if (was && was.status !== n.status && ['rejected', 'cancelled'].includes(n.status)) money = true; }
  return {ids, money}; };
const askFood = async id => { if (asking || !API.online || !API.ready || document.hidden) return; asking = true; const gen = foodGen;
  try { const r = await API.req('GET', '/api/services/orders' + (id ? '/' + encodeURIComponent(id) : '')); if (gen !== foodGen) return; // answered before a cancel went through
    const {ids, money} = takeFood([].concat(r)); if (!ids.length) return;
    if (money) await API.req('GET', '/api/state/svc').then(s => { API.overlay = {...API.overlay, balances:s.balances}; }).catch(() => {}); // the refund
    save(); const [r0, arg] = (location.hash.slice(1) || 'home').split('/');
    if (['home', 'orders', 'inbox'].includes(r0) || ['track', 'help'].includes(r0) && ids.includes(decodeURIComponent(arg || ''))) rerender(); // other screens may hold typed text
  } catch (e) { /* no connection: the last known status stays */ } finally { asking = false; } };
const foodCancelled = o => { foodGen++; o.srv.status = 'cancelled'; };
const followFood = o => { if (orderDone(o)) return; let shown = foodSub(o); askFood(o.id);
  TICK = setInterval(() => { askFood(o.id); const t = foodSub(o), e = $('tSub'); if (e && t !== shown) { shown = t; e.innerHTML = t; } }, 4000); };
const onLists = () => ['home', 'orders'].includes(ROUTE.split('/')[0]);
setInterval(() => { if (onLists() && openFood()) askFood(); }, 15000);
setInterval(() => { const c = ROUTE === 'home' && document.querySelector('.live'); if (c && !justRejected() && S.orders.some(o => 'track/' + o.id === c.dataset.go && o.srv?.status === 'rejected')) rerender(); }, 5000); // its two minutes are over
addEventListener('hashchange', () => { if (onLists() && openFood()) askFood(); });
document.addEventListener('visibilitychange', () => { if (document.hidden || !openFood()) return; if (onLists()) askFood(); else if (ROUTE.startsWith('track/')) askFood(decodeURIComponent(ROUTE.slice(6))); });
API.whenReady().then(() => { if (S.orders.some(o => o.svc === 'food' && !(o.srv && orderDone(o)))) askFood(); });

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
addStore({id:'b-sushi', svc:'food', n:'Kaito Sushi', mono:'KS', cuisine:'Sushi · Japanese', area:'Acıbadem', addr:'Acıbadem Caddesi 51, Kadıköy', rating:4.4, reviews:980, eta:[35, 50], fee:45, min:400, price:3, diet:[], closed:'today at 12:00', items:[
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
  return bar('Food', `<button class="ic" type="button" data-go="search" aria-label="Search food">${ico(I.search)}</button>`) + `<div class="pad"><div style="margin-top:12px">${addrBtn()}</div>
  <button type="button" class="card" data-go="whattoeat" style="margin-top:12px"><small>Not sure? · generated suggestion</small><b>What should I eat?</b><small class="d">Three picks from your past orders and today's top-rated dishes nearby.</small></button>
  <div class="chips" role="group" aria-label="Cuisine" style="margin-top:16px">${CUISINES.map(c => `<button type="button" class="chip" data-cui="${c}" aria-pressed="${FF.cui === c}">${c}</button>`).join('')}</div>
  <div class="chips" role="group" aria-label="Quick filters" style="margin-top:8px"><button type="button" class="chip" data-sheet="ffilter" aria-haspopup="dialog">${ico(I.filter)}<span class="vh">All filters</span> Filters${nf ? `<span class="cnt">${nf}</span>` : ''}</button>
  ${[['free', 'Free delivery'], ['top', 'Rated 4.5+'], ['fast', 'Under 30 min'], ['offers', 'Offers']].map(([k, l]) => `<button type="button" class="chip" data-ff="${k}" aria-pressed="${FF[k]}">${l}</button>`).join('')}</div>
  <div class="sh"><h2>${L.length ? pl(L.length, 'restaurant') : 'No restaurants'}</h2><label class="vh" for="fSort">Sort by</label><span class="selw" style="width:190px"><select id="fSort" class="inp" style="min-height:44px">${[['rec', 'Recommended'], ['rating', 'Rating'], ['time', 'Delivery time'], ['fee', 'Delivery fee']].map(([k, l]) => `<option value="${k}"${FF.sort === k ? ' selected' : ''}>${l}</option>`).join('')}</select></span></div>
  <div class="list">${L.map(storeRow).join('') || '<p class="empty">Nothing matches these filters. <button type="button" class="btn quiet" data-ffreset style="min-height:44px;margin-left:6px">Clear filters</button></p>'}</div></div>${note()}`; };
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
R.group = id => { const st = STORES[id]; if (!GROUP || GROUP.store !== id) GROUP = {store:id, people:[{n:'You', items:cartCount(id)}, {n:'Elif', items:2, sum:575}, {n:'Can', items:1, sum:385}], limit:0, deadline:'19:30'};
  return bar('Group order') + `<div class="pad"><h2 class="h">${esc(st.n)}</h2><p class="body">Everyone adds their own food to one basket. You pay and place the order.</p>
  <div class="card"><small>Invite link</small><b style="word-break:break-all">swipe.app/g/${id.slice(2)}-7Q4</b><button type="button" class="btn secondary full" data-msg="Link copied" style="margin-top:8px">Copy link</button></div>
  <div class="sh"><h2>People</h2></div><div class="list">${GROUP.people.map(p => `<div class="row"><span class="tk" aria-hidden="true">${p.n[0]}</span><span class="main"><b>${p.n}</b><small>${p.n === 'You' ? pl(cartCount(id), 'item') + ' · ' + tl(cartSub(id)) : pl(p.items, 'item') + ' · ' + tl(p.sum) + ' · ready'}</small></span></div>`).join('')}</div>
  <div class="field" style="margin-top:16px"><label for="gLim">Spending limit per person (optional)</label><input id="gLim" class="inp" inputmode="numeric" placeholder="No limit" value="${GROUP.limit || ''}"></div>
  <div class="field"><label for="gDl">Order by</label><span class="selw"><select id="gDl" class="inp">${['19:00', '19:30', '20:00', '20:30', '21:00'].map(t => `<option${GROUP.deadline === t ? ' selected' : ''}>${t}</option>`).join('')}</select></span></div>
  <p class="body">Each person can pay you back through SwipeFinance after the order.</p></div>${note()}
  <div class="dock"><button type="button" class="btn secondary" data-go="store/${id}">Add my items</button><button type="button" class="btn primary" data-gplace="${id}">Review group basket</button></div>`; };
on('gplace', id => { GROUP.people.filter(p => p.n !== 'You').forEach((p, i) => addLine(p.n === 'Elif' ? (STORES[id].svc === 'food' ? storeItems(id)[1].id : storeItems(id)[0].id) : storeItems(id)[0].id, 1, {}, 'For ' + p.n)); GROUP.people.forEach(p => { if (p.n !== 'You') p.items = 0; }); say('Everyone’s items are in the basket'); go('cart/' + id); });

/* AI suggestion (Getir "Ne Yesem") — labelled as generated */
R.whattoeat = () => { const picks = [['f52', 'You often order breakfast on Saturdays.'], ['f20', 'Top-rated vegan dish within 25 minutes.'], ['f10', 'Most reordered dish near you this week.']];
  return bar('What should I eat?') + `<div class="pad"><div class="ai" style="margin-top:16px"><small class="mute" style="font-size:12px">Generated suggestion · can be wrong · not health advice</small>
  <ul>${picks.map(([id, why]) => `<li><b>${esc(ITEMS[id].n)}</b> from ${esc(STORES[ITEMS[id].store].n)}. ${why}</li>`).join('')}</ul><p class="src">Based on your orders in swipe and public ratings. Turn this off in Account › Privacy.</p></div>
  <div class="list" style="margin-top:16px">${picks.map(([id]) => { const it = ITEMS[id]; return `<button type="button" class="row" data-go="store/${it.store}"><span class="tk" aria-hidden="true">${ico(I.food)}</span><span class="main"><b>${esc(it.n)}</b><small>${esc(STORES[it.store].n)} · ${tl(it.price)}</small></span></button>`; }).join('')}</div></div>${note()}`; };
