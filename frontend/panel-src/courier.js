/* swipe courier: packages to take, and the ones this courier has. Who it is for, where and what to collect come only with an own package. */
const ENDED = {delivered:'Delivered', undelivered:'Not delivered', rejected:'Rejected by the store', cancelled:'Cancelled'};
const packageCard = (o, col) => { const own = col === 'mine', past = col === 'history', making = o.status === 'accepted';
  return `<article class="card order" data-order="${esc(o.ref)}">
  <header><b>${esc(o.title)}</b>${past ? `<span class="stt${o.status === 'delivered' ? '' : ' rejected'}">${ENDED[o.status] || esc(o.status)}</span>` : since(o)}</header>
  <p class="sub">${own || past ? esc(o.id) + ' · ' : ''}${pl(+o.items || 0, 'item')}${own ? ` · ${o.status === 'picked_up' ? 'On the way' : making ? 'Being prepared' : 'Collect at the store'}` : making ? ' · Being prepared' : ''}</p>
  <p class="tags">${svcBadge(o)}${own && o.scheduled ? `<span class="badge oncit">For ${slot(o)}</span>` : ''}${o.leaveAtDoor && !past ? '<span class="badge q">Leave at the door</span>' : ''}</p>
  ${own && o.note ? `<p class="lnote" data-note>Note: ${esc(o.note)}</p>` : ''}${own && o.codeLocked ? '<p class="risk strong">Too many wrong codes. Call support to hand this package over.</p>' : ''}
  ${o.checkId && !past ? '<p class="risk strong">Check ID: something in this package is only for people of 18 and over.</p>' : ''}
  ${kv([!past && ['Store', esc(o.storeAddress || 'No address')], own && [o.svc === 'flowers' ? 'Recipient' : 'Customer', esc(o.customer || 'No name')], own && o.phone && ['Phone', `<a href="tel:${esc(String(o.phone).replace(/[^\d+]/g, ''))}">${esc(o.phone)}</a>`], own && ['Address', esc(o.address || 'No address')], own && ['Collect at the door', +o.collect > 0 ? `<b class="due">${tl(o.collect)}</b>` : 'Nothing, already paid'], own && +o.empties > 0 && ['Empty bottles to take back', +o.empties], past && o.status === 'undelivered' && ['Reason', ORDERS.WHY[o.reason] || esc(o.reason)], past && +o.cashCollected > 0 && ['Collected at the door', tl(o.cashCollected)], ['Placed', at(o.placedAt)]])}
  ${past ? '' : `<div class="acts">${!own ? btn(o, 'claim', 'Take package', 'primary') : making ? btn(o, 'release', 'Give back', 'secondary') + '<p class="wait">Pick it up once it is ready</p>' : o.status === 'ready' ? btn(o, 'release', 'Give back', 'secondary') + btn(o, 'pick-up', 'Picked up', 'primary') : btn(o, 'deliver', 'Delivered', 'primary', true)}</div>${own && o.status === 'picked_up' ? `<div class="acts">${btn(o, 'undelivered', 'Not delivered', 'secondary', true)}</div>` : ''}`}</article>`; };

/** A reason, then the button: two taps, as the customer gets the money back and it can not be undone. */
const askUndelivered = o => { let why = null;
  openSheet(`<h2 id="sheetT">Not delivered?</h2><p class="body">${esc(o.id)}. Choose the reason. The customer sees it${+o.collect > 0 ? ' and pays nothing' : ' and gets the money back'}. This can not be undone.</p>
  <div role="radiogroup" aria-labelledby="sheetT" style="margin-top:12px">${WHY.map(([k, t]) => `<button type="button" class="opt" role="radio" data-why="${k}" aria-checked="false"><span class="rd" aria-hidden="true"></span><span>${t}</span></button>`).join('')}</div><p class="err" id="whyErr" hidden></p>
  <div class="stack"><button type="button" class="btn primary" id="notGo">Not delivered</button><button type="button" class="btn secondary" data-close>Go back</button></div>`, btnSel(o.ref, 'undelivered'));
  const all = [...sheet.querySelectorAll('[data-why]')], err = $('whyErr'), b = $('notGo');
  all.forEach(x => x.addEventListener('click', () => { why = x.dataset.why; err.hidden = true; all.forEach(y => y.setAttribute('aria-checked', y === x)); }));
  b.addEventListener('click', async () => { if (b.getAttribute('aria-disabled')) return; if (!why) { err.textContent = 'Choose a reason.'; err.hidden = false; return; }
    b.setAttribute('aria-disabled', 'true'); const e = await act(o.ref, 'undelivered', {reason:why}); if (!b.isConnected) return; if (e && e.status === 0) b.removeAttribute('aria-disabled'); else closeSheet(); }); };
const over = o => !['accepted', 'ready', 'picked_up'].includes(o.status);

/* [D1, D2, M3] Delivered: the customer's code (not for a package left at the door), a seen ID, and the money at the door */
const askDeliver = o => {
  openSheet(`<h2 id="sheetT">Delivered?</h2><p class="body">${esc(o.id)} for ${esc(o.customer || 'No name')}.${+o.collect > 0 ? ` Collect ${tl(o.collect)} first.` : ''}${+o.empties > 0 ? ` Take back ${pl(+o.empties, 'empty bottle')}.` : ''} This can not be undone.</p>
  <form id="df" novalidate>${o.leaveAtDoor ? '<p class="body">Leave it at the door. No code is needed.</p>' : `<div class="field"><label for="code">Customer's 4-digit code</label><input id="code" class="inp" type="text" inputmode="numeric" autocomplete="off" maxlength="4" pattern="[0-9]{4}" aria-describedby="codeErr" aria-required="true"><p class="err" id="codeErr" hidden></p></div>`}
  ${o.checkId ? `<button type="button" class="opt" role="checkbox" id="idChecked" aria-checked="false" aria-describedby="idCheckedErr"><span class="rd" aria-hidden="true"></span><span>I checked their ID: they are 18 or over</span></button><p class="err" id="idCheckedErr" hidden></p>` : ''}
  <div class="stack"><button type="submit" class="btn primary" id="delGo">Yes, delivered</button><button type="button" class="btn secondary" data-close>Not yet</button></div></form>`, btnSel(o.ref, 'deliver'));
  const b = $('delGo'), id = $('idChecked'), code = $('code');
  id?.addEventListener('click', () => { id.setAttribute('aria-checked', id.getAttribute('aria-checked') !== 'true'); showErr('idChecked'); });
  code?.addEventListener('input', () => showErr('code'));
  $('df').addEventListener('submit', async e => { e.preventDefault(); if (b.getAttribute('aria-disabled')) return;
    const v = code ? code.value.trim() : null, seen = id ? id.getAttribute('aria-checked') === 'true' : false;
    if (code && !/^\d{4}$/.test(v)) { showErr('code', 'Ask the customer for their 4-digit code.'); return code.focus(); }
    if (id && !seen) { showErr('idChecked', 'Check their ID first.'); return id.focus(); }
    b.setAttribute('aria-disabled', 'true'); const err = await act(o.ref, 'deliver', {code:v, idChecked:seen}); if (!b.isConnected) return; b.removeAttribute('aria-disabled');
    if (err && err.code === 'wrong_code' && code) { showErr('code', err.message); code.select(); }
    else if (err && err.field === 'idChecked' && id) { showErr('idChecked', err.message); id.focus(); }
    else if (!err || err.status !== 0) closeSheet(); }); };

/* [K1] the shift: only on shift does a courier see and take packages */
let SHIFT_BUSY = false;
const shiftCard = s => !s ? '' : `<div class="card head" id="shift"><p class="body"><b>${s.online ? 'You are on shift' : 'You are off shift'}</b><br>${s.online ? `${s.packages} of ${s.max} packages. New ones show here.` : 'Start your shift to see packages and take them.'}</p>
  <button type="button" class="btn ${s.online ? 'secondary' : 'primary'} full" id="shiftGo"${SHIFT_BUSY ? ' aria-disabled="true"' : ''}>${s.online ? 'End shift' : 'Start shift'}</button></div>`;
document.addEventListener('click', async e => { if (e.target.id !== 'shiftGo' || SHIFT_BUSY || !AUTH || !DATA) return; const on = !DATA[2].online;
  SHIFT_BUSY = true; stop(); paint(true);
  try { const r = await req('POST', '/api/courier/shift', {body:{on}, token:AUTH.token, key:newKey()}); DATA = [DATA[0], on ? DATA[1] : [], r, DATA[3]]; say(on ? 'Shift started' : 'Shift ended'); }
  catch (er) { if (!ended(er)) say(er.message); }
  SHIFT_BUSY = false; paint(true); ask(); });
/** What this courier took at the door today, in Istanbul */
const cashToday = list => list.filter(o => o.status === 'delivered' && +o.cashCollected > 0 && o.statusAt && dayNo(Date.parse(o.statusAt)) === dayNo(now())).reduce((a, o) => a + +o.cashCollected, 0);

start({role:'courier', name:'Courier panel', title:'swipe courier', key:'swipe.courier.auth', api:'/api/courier/orders', paths:['/api/courier/orders?open=1', '/api/courier/orders/available', '/api/courier/shift'],
  more:pastPage('/api/courier/orders'),
  head:k => !DATA ? '' : k === 'available' ? shiftCard(DATA[2]) : k === 'history' ? `<p class="body head" id="cash">Collected at the door today: <b>${tl(cashToday(C.sort(DATA).history))}</b></p>` : '',
  intro:'Sign in to take packages and deliver them.', hidden:0,
  tabs:[['available', 'Available', I.box, 'No packages to take right now.'], ['mine', 'Mine', I.truck, 'You have no packages.'], ['history', 'History', I.list, 'No past deliveries.']],
  sort:([own, free, shift, first]) => ({available:free.filter(f => !own.some(o => o.ref === f.ref)), mine:own.filter(o => !over(o)).reverse(), history:past(first, own.filter(over))}),
  apply:([own, free, shift, first], o, step) => step === 'claim' ? [[o, ...own.filter(x => x.ref !== o.ref)], free.filter(x => x.ref !== o.ref), shift, first] : step === 'release' ? [own.filter(x => x.ref !== o.ref), [...free, o], shift, first] : [replace(own, o), free, shift, first],
  quiet:e => (e.code === 'wrong_code' || e.field === 'idChecked') && !sheet.inert,
  card:packageCard,
  done:{claim:'Package is yours', release:'Package given back', 'pick-up':'Package picked up', deliver:'Package delivered', undelivered:'Marked as not delivered'},
  ask:{undelivered:askUndelivered, deliver:askDeliver}});
