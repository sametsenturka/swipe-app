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
/* How many of each item are left. Asked again whenever a page opens or the tab comes back, so what sold out meanwhile shows as sold out. */
let stockSeen = '';
async function loadStock() {
  if (!API.online) return;
  let left; try { left = await API.req('GET', '/api/catalog/stock'); } catch (e) { return; } // the server checks again when the order is placed
  const seen = JSON.stringify(left); if (seen === stockSeen) return; stockSeen = seen;
  Object.values(ITEMS).forEach(it => { if (it.id in left) { it.stock = left[it.id]; it.out = it.stock ? 0 : 1; } });
  if (!sheet.classList.contains('on') && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) rerender(); // never while someone types
}
addEventListener('hashchange', loadStock); document.addEventListener('visibilitychange', () => { if (!document.hidden) loadStock(); });
API.whenReady().then(loadStock);
