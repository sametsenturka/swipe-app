/* swipe seller: the orders of the stores this person owns. */
const PAY = {balance:'Paid from balance', card:'Paid by card', door:'Pays at the door'};
const STATUS = {picked_up:'With courier', delivered:'Delivered', rejected:'Rejected', undelivered:'Not delivered', cancelled:'Cancelled by customer'};
const opts = l => Object.entries(l.opts || {}).map(([k, v]) => [k, [].concat(v).filter(x => x != null && x !== '').join(', ')]).filter(x => x[1]).map(([k, v]) => `<small>${esc(k)}: ${esc(v)}</small>`).join('');
const who = o => o.anonymous ? 'Anonymous sender' : esc(o.customer);
const REPL = {best:'best match', refund:'refund the item'};
/** Items can be taken out while the order is being prepared; the last one can not, then the order is rejected. */
const lineRow = (o, l, left) => { const out = l.out != null; return `<li${out ? ' class="out"' : ''}><span class="q">${+l.qty || 0}×</span><span><b>${esc(l.name)}</b>${opts(l)}${l.note ? `<span class="lnote">Note: ${esc(l.note)}</span>` : ''}${out ? `<small>Out of stock · ${tl(l.out)} ${o.pay === 'door' ? 'off the total' : 'refunded'}</small>` : REPL[l.repl] ? `<small>If out of stock: ${REPL[l.repl]}</small>` : ''}${!out && o.status === 'accepted' && left > 1 ? btn(o, 'out-of-stock', `Out of stock<span class="vh">: ${esc(l.name)}</span>`, 'quiet small', true, l.k) : ''}</span></li>`; };
const buttons = o => o.status === 'placed' ? btn(o, 'reject', 'Reject', 'secondary', true) + btn(o, 'accept', 'Accept', 'primary')
  : o.status === 'accepted' ? btn(o, 'reject', 'Reject', 'secondary', true) + btn(o, 'ready', 'Ready', 'primary')
  : o.status === 'ready' ? o.mode === 'pickup' ? btn(o, 'hand-over', 'Handed over', 'primary', true) : '<p class="wait">Waiting for a courier</p>' : '';
const orderCard = (o, col) => `<article class="card order" data-order="${esc(o.ref)}">
  <header><b>${esc(o.id)}</b>${col === 'history' ? `<span class="stt ${['rejected', 'cancelled', 'undelivered'].includes(o.status) ? 'rejected' : ''}">${o.status === 'delivered' && o.mode === 'pickup' ? 'Picked up' : STATUS[o.status] || esc(o.status)}</span>` : since(o)}</header>
  <p class="sub">${esc(o.title)} · ${who(o)}</p>
  <p class="tags">${svcBadge(o)}<span class="badge${o.mode === 'pickup' ? '' : ' q'}">${o.mode === 'pickup' ? 'Pickup' : 'Delivery'}</span>${o.scheduled ? `<span class="badge oncit">For ${slot(o)}</span>` : ''}</p>
  <ul class="lines">${(o.lines || []).map(l => lineRow(o, l, o.lines.filter(x => x.out == null).length)).join('')}</ul>
  ${o.cardMessage ? `<p class="lnote" data-card>Card message: ${esc(o.cardMessage)}</p>` : ''}
  ${kv([['Total', tl(o.total)], +o.refunded > 0 && [o.pay === 'door' ? 'Off the total' : 'Refunded', '−' + tl(o.refunded)], +o.refunded > 0 && ['New total', tl(due(o))], o.reason && ['Reason', o.status === 'undelivered' ? ORDERS.WHY[o.reason] || esc(o.reason) : esc(o.reason)], ['Payment', PAY[o.pay] || esc(o.pay)], ['Placed', at(o.placedAt)]])}
  ${col === 'history' ? '' : `<div class="acts">${buttons(o)}</div>`}</article>`;

const askReject = o => { openSheet(`<h2 id="sheetT">Reject this order?</h2><p class="body">${esc(o.id)} · ${tl(due(o))}. The customer sees your reason${o.pay === 'balance' ? ' and gets the money back' : ''}.</p>
  <form id="rf" novalidate><div class="field"><label for="reason">Reason</label><textarea id="reason" class="giftmsg" maxlength="200" aria-describedby="reasonErr" aria-required="true">${esc(DRAFT[o.ref])}</textarea><p class="err" id="reasonErr" hidden></p></div>
  <div class="stack"><button type="submit" class="btn primary" id="rejGo">Reject order</button><button type="button" class="btn secondary" data-close>Keep order</button></div></form>`, btnSel(o.ref, 'reject'));
  const r = $('reason'), go = $('rejGo'); r.addEventListener('input', () => { DRAFT[o.ref] = r.value; showErr('reason'); });
  $('rf').addEventListener('submit', async e => { e.preventDefault(); if (go.getAttribute('aria-disabled')) return; const reason = r.value.trim();
    if (!reason) { showErr('reason', 'Write a reason for the customer.'); return r.focus(); }
    go.setAttribute('aria-disabled', 'true'); const err = await act(o.ref, 'reject', {reason}); if (!err) delete DRAFT[o.ref]; if (!r.isConnected) return;
    if (err && (err.status === 0 || err.status >= 422)) { go.removeAttribute('aria-disabled'); showErr('reason', err.message); } else closeSheet(); }); };

const askOut = (o, d) => { const l = o.lines.find(x => x.k === d.line); if (!l) return;
  confirmStep(o, 'out-of-stock', 'Out of stock?', `${+l.qty || 0} × ${esc(l.name)} is taken out of ${esc(o.id)}. ${o.pay === 'door' ? 'The customer pays that much less at the door.' : 'The customer gets the money for it back.'} This can not be undone.`, 'Yes, out of stock', {line:l.k}, l.k); };

start({role:'seller', name:'Seller panel', title:'swipe seller', key:'swipe.seller.auth', api:'/api/seller/orders', paths:['/api/seller/orders'], board:'Orders',
  intro:'Sign in to see and answer the orders of your stores.',
  hidden:30000, // a new order must show in the tab's title while the seller is on another tab
  waiting:([all]) => all.filter(o => o.status === 'placed').length,
  tabs:[['new', 'New', I.bell, 'No new orders.'], ['preparing', 'Preparing', I.food, 'Nothing is being prepared.'], ['ready', 'Ready', I.box, 'Nothing is ready yet.'], ['history', 'History', I.list, 'No past orders.']],
  sort:([all]) => { const of = s => all.filter(o => o.status === s).reverse(); // the server gives the newest first; the longest wait goes on top
    return {new:of('placed'), preparing:of('accepted'), ready:of('ready'), history:all.filter(o => !['placed', 'accepted', 'ready'].includes(o.status))}; },
  apply:([all], o) => [replace(all, o)], card:orderCard,
  done:{accept:'Order accepted', reject:'Order rejected', ready:'Order is ready', 'out-of-stock':'Item taken out', 'hand-over':'Order handed over'},
  ask:{reject:askReject, 'out-of-stock':askOut, 'hand-over':o => confirmStep(o, 'hand-over', 'Handed over?', `${esc(o.id)} for ${who(o)}.${o.pay === 'door' ? ` Take ${tl(due(o))} first.` : ''} This can not be undone.`, 'Yes, handed over')}});
