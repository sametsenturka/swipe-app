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
