/* swipe courier: packages to take, and the ones this courier has. Who it is for, where and what to collect come only with an own package. */
const packageCard = (o, col) => { const own = col === 'mine', past = col === 'history';
  return `<article class="card order" data-order="${esc(o.ref)}">
  <header><b>${esc(o.title)}</b>${past ? '<span class="stt">Delivered</span>' : since(o)}</header>
  <p class="sub">${own || past ? esc(o.id) + ' · ' : ''}${pl(+o.items || 0, 'item')}${own ? ` · ${o.status === 'picked_up' ? 'On the way' : 'Collect at the store'}` : ''}</p>
  ${kv([!past && ['Store', esc(o.storeAddress || 'No address')], own && ['Customer', esc(o.customer)], own && ['Address', esc(o.address || 'No address')], own && ['Collect at the door', +o.collect > 0 ? `<b class="due">${tl(o.collect)}</b>` : 'Nothing, already paid'], ['Placed', at(o.placedAt)]])}
  ${past ? '' : `<div class="acts">${!own ? btn(o, 'claim', 'Take package', 'primary') : o.status === 'ready' ? btn(o, 'release', 'Give back', 'secondary') + btn(o, 'pick-up', 'Picked up', 'primary') : btn(o, 'deliver', 'Delivered', 'primary', true)}</div>`}</article>`; };

start({role:'courier', name:'Courier panel', title:'swipe courier', key:'swipe.courier.auth', api:'/api/courier/orders', paths:['/api/courier/orders', '/api/courier/orders/available'], board:'Packages',
  intro:'Sign in to take packages and deliver them.', hidden:0,
  tabs:[['available', 'Available', I.box, 'No packages to take right now.'], ['mine', 'Mine', I.truck, 'You have no packages.'], ['history', 'History', I.list, 'No past deliveries.']],
  sort:([own, free]) => ({available:free.filter(f => !own.some(o => o.ref === f.ref)), mine:own.filter(o => o.status !== 'delivered').reverse(), history:own.filter(o => o.status === 'delivered')}),
  apply:([own, free], o, step) => step === 'claim' ? [[o, ...own.filter(x => x.ref !== o.ref)], free.filter(x => x.ref !== o.ref)] : step === 'release' ? [own.filter(x => x.ref !== o.ref), [...free, o]] : [replace(own, o), free],
  card:packageCard,
  done:{claim:'Package is yours', release:'Package given back', 'pick-up':'Package picked up', deliver:'Package delivered'},
  ask:{deliver:o => confirmStep(o, 'deliver', 'Delivered?', `${esc(o.id)} for ${esc(o.customer)}.${+o.collect > 0 ? ` Collect ${tl(o.collect)} first.` : ''} This can not be undone.`, 'Yes, delivered')}});
