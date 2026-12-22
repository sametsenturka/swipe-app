/* Activity, one search, account, addresses, swipe+, notifications */
let ACTF = 'all';
R.orders = () => { const L = S.orders.filter(o => ACTF === 'all' || o.svc === ACTF); const act = L.filter(o => !orderDone(o) || o.sched && o.status !== 'cancelled'), past = L.filter(o => !act.includes(o));
  const row = o => { const c = SVC[o.svc]; const st = o.status === 'cancelled' ? 'Cancelled' : o.sched ? 'Scheduled' : orderDone(o) ? (o.svc === 'ride' ? 'Completed' : 'Delivered') : c.stages[orderStage(o)]?.[0] || 'Finding driver';
    return `<button type="button" class="row" data-go="track/${o.id}"><span class="tk" aria-hidden="true">${ico(I[o.svc])}</span><span class="main"><b>${esc(o.title)}</b><small>${c.name} · ${new Date(o.at + 3 * 3600e3).toISOString().slice(5, 10).split('-').reverse().join('/')} · ${o.id}</small></span><span class="val"><b>${tl(o.total)}</b><small class="stt ${o.status === 'cancelled' ? 'cancelled' : orderDone(o) ? 'filled' : 'open'}">${st}</small></span></button>`; };
  return top('Activity') + `<div class="pad"><div class="chips" role="group" aria-label="Filter by service" style="margin-top:8px">${[['all', 'All'], ...SVC_ORDER.map(k => [k, SVC[k].name])].map(([k, l]) => `<button type="button" class="chip" data-actf="${k}" aria-pressed="${ACTF === k}">${l}</button>`).join('')}</div>
  ${act.length ? `<div class="sh"><h2>In progress</h2></div><div class="list">${act.map(row).join('')}</div>` : ''}
  <div class="sh"><h2>Past</h2></div><div class="list">${past.map(row).join('') || '<p class="empty">Your orders and trips from every swipe service show up here.</p>'}</div></div>${note()}`; };
on('actf', v => { ACTF = v; rerender(); });
after.orders = () => { syncAllOrders().then(ch => { if (ch) rerender(); }); };

/* one search across services (Uber "one search") */
let QS = '';
R.search = () => top('Search') + `<div class="pad"><div class="field" style="margin-top:8px"><label for="qs" class="vh">Search swipe</label><input id="qs" class="inp" type="search" placeholder="Food, groceries, products, places" value="${esc(QS)}" autocomplete="off"></div><div id="qres" aria-live="polite"></div></div>${note()}`;
const paintSearch = () => { const q = QS.trim().toLowerCase(); const box = $('qres'); if (!box) return;
  if (!q) { box.innerHTML = `<div class="sh"><h2>Popular</h2></div><div class="wrapchips">${['Burger', 'Milk', 'Earbuds', 'Roses', 'Airport', 'Water'].map(t => `<button type="button" class="chip" data-qs="${t}">${t}</button>`).join('')}</div>`; return; }
  const st = Object.values(STORES).filter(s => (s.n + ' ' + (s.cuisine || '')).toLowerCase().includes(q));
  const it = Object.values(ITEMS).filter(i => (i.n + ' ' + (i.d || '')).toLowerCase().includes(q)).slice(0, 12);
  const pl2 = Object.keys(PLACES).filter(p => p.toLowerCase().includes(q) && !['Current location', 'Home', 'Work'].includes(p));
  const grp = (t, html) => html ? `<div class="sh"><h2>${t}</h2></div><div class="list">${html}</div>` : '';
  box.innerHTML = grp('Stores', st.map(storeRow).join('')) + grp('Products and dishes', it.map(i => { const s = STORES[i.store]; return `<button type="button" class="row" data-go="${s.svc === 'market' ? 'product/' + i.id : 'store/' + s.id}"><span class="tk" aria-hidden="true">${ico(I[s.svc])}</span><span class="main"><b>${esc(i.n)}</b><small>${SVC[s.svc].name} · ${esc(s.svc === 'market' ? SELLERS[i.seller].n : s.n)}</small></span><span class="val"><b>${tl(i.price)}</b></span></button>`; }).join('')) +
    grp('Rides', pl2.map(p => `<button type="button" class="row" data-rto2="${esc(p)}"><span class="tk" aria-hidden="true">${ico(I.ride)}</span><span class="main"><b>Ride to ${esc(p)}</b><small>From ${tl0(fare(RIDES[0]))}</small></span></button>`).join('')) ||
    `<p class="empty">No results for “${esc(QS)}”. Check the spelling or try a shorter word.</p>`; };
let qT; after.search = () => { const q = $('qs'); paintSearch(); q.addEventListener('input', () => { QS = q.value; clearTimeout(qT); qT = setTimeout(paintSearch, 200); }); };
on('qs', v => { QS = v; rerender(); });
on('rto2', v => { S.ride.to = v; save(); go('ride'); });

/* account */
const ME = () => { const u = API.me(); return u && !u.guest ? u : null; };
R.account = () => top('Account') + `<div class="pad"><div class="card" style="margin-top:8px"><small>${ME() ? 'Signed in as ' + esc(ME().email) : 'Not signed in'}</small><b>${ME() ? esc(ME().name) : 'Guest'}</b><small class="d">${S.points.toLocaleString('en-US')} points · worth ${tl(S.points / 100)} on any order</small></div>
  <div class="list" style="margin-top:12px"><a class="row" href="/account/?mode=signin&amp;next=%2Fservices%2F%23account"><span class="tk" aria-hidden="true">${ico(I.user)}</span><span class="main"><b>${ME() ? 'Sign-in details' : 'Sign in or create an account'}</b><small>${ME() ? 'See your email or sign out' : 'With an email and password'}</small></span></a>${API.isCourier() ? `<a class="row" href="/courier/"><span class="tk" aria-hidden="true">${ico(I.express)}</span><span class="main"><b>Courier panel</b><small>Claim delivery orders and update order phases</small></span></a>` : ''}</div>
  <div class="sh"><h2>Membership and money</h2></div><div class="list">
  <button type="button" class="row" data-go="plus"><span class="tk" aria-hidden="true">${ico(I.star)}</span><span class="main"><b>swipe+</b><small>${S.plus ? 'Member · renews 18 January' : 'Free for 30 days, then ₺99 a month'}</small></span></button>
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

R.plus = () => bar('swipe+') + `<div class="pad"><h2 class="h">${S.plus ? 'You are a member' : 'One membership for every service'}</h2><p class="body">${S.plus ? 'Renews 18 January for ₺99. Cancel any time; benefits last to the end of the month.' : 'Free for 30 days, then ₺99 a month. Cancel any time in two taps.'}</p>
  ${kvl([['Food', 'Free delivery over ₺300'], ['Express', 'Free delivery over ₺250'], ['Market', 'Free shipping on every order'], ['Water and flowers', 'Free delivery'], ['Ride', '5% back in points'], ['Points', '5% back instead of 2% when you pay with SwipeFinance']])}
  <p class="body" style="margin-top:12px">Saved so far: ${tl(S.orders.reduce((a, o) => a + (S.plus && o.del === 0 && STORES[o.store]?.fee ? STORES[o.store].fee : 0), 0))}.</p></div>${note()}
  <div class="dock">${S.plus ? '<button type="button" class="btn secondary" data-plus="0">Cancel membership</button>' : '<button type="button" class="btn primary" data-plus="1">Start free trial</button>'}</div>`;
on('plus', async v => { if (v === '1') { if (!(await API.cmd('/api/services/plus', {on:true}, (f, m) => say(m)))) return; S.plus = true; save(); say('Welcome to swipe+. Free until 18 January'); return rerender(); }
  openSheet(`<h2 id="sheetT">Cancel swipe+?</h2><p class="body">You keep the benefits until 18 January. After that delivery fees apply again.</p><div style="display:grid;gap:8px;margin-top:12px"><button type="button" class="btn primary" data-pluscancel>Cancel membership</button><button type="button" class="btn secondary" data-close>Keep swipe+</button></div>`); });
on('pluscancel', async () => { if (!(await API.cmd('/api/services/plus', {on:false}, (f, m) => { closeSheet(); say(m); }))) return; S.plus = false; save(); closeSheet(); say('Membership cancelled'); rerender(); });

R.inbox = () => bar('Notifications', unread() ? `<button class="btn quiet" type="button" data-readall style="min-height:44px;padding:0 12px;font-size:14px">Mark all read</button>` : '') + `<div class="pad"><div class="list" style="margin-top:12px">${S.inbox.map(n => `<button type="button" class="row" data-note="${n.id}"><span class="main"><b>${n.read ? '' : '<i class="udot" aria-hidden="true"></i>'}${esc(n.t)}${n.read ? '' : '<span class="vh">, unread</span>'}</b><small>${esc(n.d)}</small></span></button>`).join('') || '<p class="empty">No notifications.</p>'}</div></div>${note()}`;
on('readall', () => { S.inbox.forEach(n => n.read = true); save(); rerender(); });
on('note', id => { const n = S.inbox.find(x => x.id === id); n.read = true; save(); go(n.go); });
