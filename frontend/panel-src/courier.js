/* swipe courier: packages to take, and the ones this courier has. Who it is for, where and what to collect come only with an own package. */
const packageCard = (o, col) => { const own = col === 'mine', past = col === 'history';
  return `<article class="card order" data-order="${esc(o.ref)}">
  <header><b>${esc(o.title)}</b>${past ? (o.status === 'undelivered' ? '<span class="stt rejected">Not delivered</span>' : '<span class="stt">Delivered</span>') : since(o)}</header>
  <p class="sub">${own || past ? esc(o.id) + ' · ' : ''}${pl(+o.items || 0, 'item')}${own ? ` · ${o.status === 'picked_up' ? 'On the way' : 'Collect at the store'}` : ''}</p>
  <p class="tags">${svcBadge(o)}${own && o.scheduled ? `<span class="badge oncit">For ${slot(o)}</span>` : ''}</p>
  ${o.checkId && !past ? '<p class="risk strong">Check ID: something in this package is only for people of 18 and over.</p>' : ''}
  ${kv([!past && ['Store', esc(o.storeAddress || 'No address')], own && [o.svc === 'flowers' ? 'Recipient' : 'Customer', esc(o.customer || 'No name')], own && o.phone && ['Phone', `<a href="tel:${esc(String(o.phone).replace(/[^\d+]/g, ''))}">${esc(o.phone)}</a>`], own && ['Address', esc(o.address || 'No address')], own && ['Collect at the door', +o.collect > 0 ? `<b class="due">${tl(o.collect)}</b>` : 'Nothing, already paid'], own && +o.empties > 0 && ['Empty bottles to take back', +o.empties], past && o.status === 'undelivered' && ['Reason', ORDERS.WHY[o.reason] || esc(o.reason)], ['Placed', at(o.placedAt)]])}
  ${past ? '' : `<div class="acts">${!own ? btn(o, 'claim', 'Take package', 'primary') : o.status === 'ready' ? btn(o, 'release', 'Give back', 'secondary') + btn(o, 'pick-up', 'Picked up', 'primary') : btn(o, 'deliver', 'Delivered', 'primary', true)}</div>${own && o.status !== 'ready' ? `<div class="acts">${btn(o, 'undelivered', 'Not delivered', 'secondary', true)}</div>` : ''}`}</article>`; };

/** A reason, then the button: two taps, as the customer gets the money back and it can not be undone. */
const askUndelivered = o => { let why = null;
  openSheet(`<h2 id="sheetT">Not delivered?</h2><p class="body">${esc(o.id)}. Choose the reason. The customer sees it${+o.collect > 0 ? ' and pays nothing' : ' and gets the money back'}. This can not be undone.</p>
  <div role="radiogroup" aria-labelledby="sheetT" style="margin-top:12px">${WHY.map(([k, t]) => `<button type="button" class="opt" role="radio" data-why="${k}" aria-checked="false"><span class="rd" aria-hidden="true"></span><span>${t}</span></button>`).join('')}</div><p class="err" id="whyErr" hidden></p>
  <div class="stack"><button type="button" class="btn primary" id="notGo">Not delivered</button><button type="button" class="btn secondary" data-close>Go back</button></div>`, btnSel(o.ref, 'undelivered'));
  const all = [...sheet.querySelectorAll('[data-why]')], err = $('whyErr'), b = $('notGo');
  all.forEach(x => x.addEventListener('click', () => { why = x.dataset.why; err.hidden = true; all.forEach(y => y.setAttribute('aria-checked', y === x)); }));
  b.addEventListener('click', async () => { if (b.getAttribute('aria-disabled')) return; if (!why) { err.textContent = 'Choose a reason.'; err.hidden = false; return; }
    b.setAttribute('aria-disabled', 'true'); const e = await act(o.ref, 'undelivered', {reason:why}); if (!b.isConnected) return; if (e && e.status === 0) b.removeAttribute('aria-disabled'); else closeSheet(); }); };
const over = o => o.status === 'delivered' || o.status === 'undelivered';

start({role:'courier', name:'Courier panel', title:'swipe courier', key:'swipe.courier.auth', api:'/api/courier/orders', paths:['/api/courier/orders', '/api/courier/orders/available'], board:'Packages',
  intro:'Sign in to take packages and deliver them.', hidden:0,
  tabs:[['available', 'Available', I.box, 'No packages to take right now.'], ['mine', 'Mine', I.truck, 'You have no packages.'], ['history', 'History', I.list, 'No past deliveries.']],
  sort:([own, free]) => ({available:free.filter(f => !own.some(o => o.ref === f.ref)), mine:own.filter(o => !over(o)).reverse(), history:own.filter(over)}),
  apply:([own, free], o, step) => step === 'claim' ? [[o, ...own.filter(x => x.ref !== o.ref)], free.filter(x => x.ref !== o.ref)] : step === 'release' ? [own.filter(x => x.ref !== o.ref), [...free, o]] : [replace(own, o), free],
  card:packageCard,
  done:{claim:'Package is yours', release:'Package given back', 'pick-up':'Package picked up', deliver:'Package delivered', undelivered:'Marked as not delivered'},
  ask:{undelivered:askUndelivered, deliver:o => confirmStep(o, 'deliver', 'Delivered?', `${esc(o.id)} for ${esc(o.customer || 'No name')}.${o.checkId ? ' Check their ID first.' : ''}${+o.collect > 0 ? ` Collect ${tl(o.collect)} first.` : ''}${+o.empties > 0 ? ` Take back ${pl(+o.empties, 'empty bottle')}.` : ''} This can not be undone.`, 'Yes, delivered')}});
