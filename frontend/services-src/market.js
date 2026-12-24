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
const mcard = it => `<div class="pc"><button type="button" class="open" data-go="product/${it.id}"><span class="ph2" aria-hidden="true">${it.was && !it.out ? `<span class="badge">−${Math.round((1 - it.price / it.was) * 100)}%</span>` : ''}${it.out ? '<span class="badge q">Sold out</span>' : ''}${esc(it.n)}${API.pic(it.id)}</span><span><b>${tl0(it.price)}</b>${it.was ? `<span class="vh">, was </span><span class="was">${tl0(it.was)}</span>` : ''}</span><span class="nm">${esc(it.n)}</span><small>★ ${it.r} (${it.rc.toLocaleString('en-US')}) · ${SELLERS[it.seller].n}</small>${few(it)}</button></div>`;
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
  <p class="body" style="margin-top:4px">Or 3 × ${tl(it.price / 3)} with no interest on the card</p>${few(it) && `<p class="body"><b>Only ${it.stock} left</b></p>`}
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
  </div>${note()}<div class="dock"><span class="tot2"><small>${it.price >= 500 ? 'Free shipping' : '+ shipping'}</small><b>${tl0(it.price)}</b></span><button type="button" class="btn primary" data-madd="${id}"${it.out ? ' disabled' : ''}>${it.out ? 'Sold out' : 'Add to basket'}</button></div>`; };
on('mv', (id, t) => { MSEL[id][t.dataset.g] = t.dataset.v; rerender(); });
on('mtab', v => { MTAB = v; rerender(); });
on('madd', id => { const it = ITEMS[id], sel = MSEL[id] || {}; const miss = (it.opts || []).filter(g => !sel[g.n]); if (miss.length) { miss.forEach(g => showErr('mv-' + g.n, `Choose a ${g.n.toLowerCase()}.`)); return $('mv-' + miss[0].n + 'Err').scrollIntoView({block:'center'}); } if (addLine(id, 1, {...sel})) say('Added to basket'); rerender(); });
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
