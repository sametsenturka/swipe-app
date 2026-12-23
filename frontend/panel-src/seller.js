/* swipe seller: food orders of the stores this person owns. */
const PAY = {balance:'Paid from balance', card:'Paid by card', door:'Pays at the door'};
const STATUS = {picked_up:'With courier', delivered:'Delivered', rejected:'Rejected', cancelled:'Cancelled by customer'};
const opts = l => Object.entries(l.opts || {}).map(([k, v]) => [k, [].concat(v).filter(x => x != null && x !== '').join(', ')]).filter(x => x[1]).map(([k, v]) => `<small>${esc(k)}: ${esc(v)}</small>`).join('');
const buttons = o => o.status === 'placed' ? btn(o, 'reject', 'Reject', 'secondary', true) + btn(o, 'accept', 'Accept', 'primary')
  : o.status === 'accepted' ? btn(o, 'reject', 'Reject', 'secondary', true) + btn(o, 'ready', 'Ready', 'primary')
  : o.status === 'ready' ? o.mode === 'pickup' ? btn(o, 'hand-over', 'Handed over', 'primary', true) : '<p class="wait">Waiting for a courier</p>' : '';
const orderCard = (o, col) => `<article class="card order" data-order="${esc(o.ref)}">
  <header><b>${esc(o.id)}</b>${col === 'history' ? `<span class="stt ${o.status === 'rejected' || o.status === 'cancelled' ? 'rejected' : ''}">${o.status === 'delivered' && o.mode === 'pickup' ? 'Picked up' : STATUS[o.status] || esc(o.status)}</span>` : since(o)}</header>
  <p class="sub">${esc(o.title)} · ${esc(o.customer)}</p>
  <p class="tags"><span class="badge${o.mode === 'pickup' ? '' : ' q'}">${o.mode === 'pickup' ? 'Pickup' : 'Delivery'}</span>${o.scheduled ? `<span class="badge oncit">For ${slot(o)}</span>` : ''}</p>
  <ul class="lines">${(o.lines || []).map(l => `<li><span class="q">${+l.qty || 0}×</span><span><b>${esc(l.name)}</b>${opts(l)}${l.note ? `<span class="lnote">Note: ${esc(l.note)}</span>` : ''}</span></li>`).join('')}</ul>
  ${kv([['Total', tl(o.total)], ['Payment', PAY[o.pay] || esc(o.pay)], ['Placed', at(o.placedAt)]])}
  ${col === 'history' ? '' : `<div class="acts">${buttons(o)}</div>`}</article>`;

const askReject = o => { openSheet(`<h2 id="sheetT">Reject this order?</h2><p class="body">${esc(o.id)} · ${tl(o.total)}. The customer sees your reason${o.pay === 'balance' ? ' and gets the money back' : ''}.</p>
  <form id="rf" novalidate><div class="field"><label for="reason">Reason</label><textarea id="reason" class="giftmsg" maxlength="200" aria-describedby="reasonErr" aria-required="true">${esc(DRAFT[o.ref])}</textarea><p class="err" id="reasonErr" hidden></p></div>
  <div class="stack"><button type="submit" class="btn primary" id="rejGo">Reject order</button><button type="button" class="btn secondary" data-close>Keep order</button></div></form>`, btnSel(o.ref, 'reject'));
  const r = $('reason'), go = $('rejGo'); r.addEventListener('input', () => { DRAFT[o.ref] = r.value; showErr('reason'); });
  $('rf').addEventListener('submit', async e => { e.preventDefault(); if (go.getAttribute('aria-disabled')) return; const reason = r.value.trim();
    if (!reason) { showErr('reason', 'Write a reason for the customer.'); return r.focus(); }
    go.setAttribute('aria-disabled', 'true'); const err = await act(o.ref, 'reject', {reason}); if (!err) delete DRAFT[o.ref]; if (!r.isConnected) return;
    if (err && (err.status === 0 || err.status >= 422)) { go.removeAttribute('aria-disabled'); showErr('reason', err.message); } else closeSheet(); }); };

start({role:'seller', name:'Seller panel', title:'swipe seller', key:'swipe.seller.auth', api:'/api/seller/orders', paths:['/api/seller/orders'], board:'Orders',
  intro:'Sign in to see and answer the orders of your restaurant.',
  hidden:30000, // a new order must show in the tab's title while the seller is on another tab
  waiting:([all]) => all.filter(o => o.status === 'placed').length,
  tabs:[['new', 'New', I.bell, 'No new orders.'], ['preparing', 'Preparing', I.food, 'Nothing is being prepared.'], ['ready', 'Ready', I.box, 'Nothing is ready yet.'], ['history', 'History', I.list, 'No past orders.']],
  sort:([all]) => { const of = s => all.filter(o => o.status === s).reverse(); // the server gives the newest first; the longest wait goes on top
    return {new:of('placed'), preparing:of('accepted'), ready:of('ready'), history:all.filter(o => !['placed', 'accepted', 'ready'].includes(o.status))}; },
  apply:([all], o) => [replace(all, o)], card:orderCard,
  done:{accept:'Order accepted', reject:'Order rejected', ready:'Order is ready', 'hand-over':'Order handed over'},
  ask:{reject:askReject, 'hand-over':o => confirmStep(o, 'hand-over', 'Handed over?', `${esc(o.id)} for ${esc(o.customer)}.${o.pay === 'door' ? ` Take ${tl(o.total)} first.` : ''} This can not be undone.`, 'Yes, handed over')}});
