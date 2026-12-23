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
  return bar('Flowers', `<button class="ic" type="button" data-go="cart/c-flora" aria-label="Basket, ${cartCount('c-flora')} items">${ico(I.express)}</button>`) + `<div class="pad">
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
