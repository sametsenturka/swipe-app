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
const pcard = it => `<div class="pc"><button type="button" class="open" data-item="${it.id}" aria-haspopup="dialog"><span class="ph2" aria-hidden="true">${it.was ? `<span class="badge">−${Math.round((1 - it.price / it.was) * 100)}%</span>` : ''}${it.age ? '<span class="badge q">18+</span>' : ''}${esc(it.n)}${API.pic(it.id)}</span><span><b>${tl(it.price)}</b>${it.was ? `<span class="vh">, was </span><span class="was">${tl(it.was)}</span>` : ''}</span><span class="nm">${esc(it.n)}</span><small>${esc(it.unit)}${it.info && it.info.find(r => r[0].startsWith('Price per')) ? ' · ' + it.info.find(r => r[0].startsWith('Price per'))[1] + '/' + it.info.find(r => r[0].startsWith('Price per'))[0].slice(10) : ''}</small>${few(it)}</button>${addCtl(it)}</div>`;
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
