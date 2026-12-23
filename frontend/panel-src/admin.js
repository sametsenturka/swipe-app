/* swipe admin: applications, who owns which store, who has a role, and what was done. Of orders it only gets counts. */
Object.assign(I, {doc:'<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>', shop:'<path d="M4 10l1.5-5h13L20 10M5 10v10h14V10M4 10h16"/><path d="M10 20v-5h4v5"/>',
  alert:'<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/>', people:'<circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0M16 5.2a3.2 3.2 0 0 1 0 5.6M18 14.6a6 6 0 0 1 3 5.4"/>'});
const KIND = {seller:'Seller', courier:'Courier', admin:'Admin', customer:'Customer'};
const API_ = '/api/admin/', LISTS = ['applications', 'stores', 'people', 'log', 'stuck'];
let Q = ''; // the email looked for in People
const tag = (t, q = true) => `<span class="badge${q ? ' q' : ''}">${t}</span>`;
const row = (k, v) => v ? [k, esc(v)] : null;

/* ── cards ── */
const appCard = a => `<article class="card order" data-order="${esc(a.ref)}"><header><b>${esc(a.name)}</b><span class="ago" data-since="${esc(a.createdAt)}"></span></header>
  <p class="sub">${esc(a.email)}</p><p class="tags">${tag(KIND[a.kind])}</p>
  ${kv([row('Store they want', a.wanted), row('Note', a.note)])}
  <div class="acts">${btn(a, 'reject', 'Reject', 'secondary', true)}${btn(a, 'approve', 'Approve', 'primary', true)}</div></article>`;
const storeCard = s => `<article class="card order" data-order="${esc(s.ref)}"><header><b>${esc(s.name)}</b>${svcBadge(s)}</header>
  <p class="sub">${s.ownerId ? `${esc(s.owner)} · ${esc(s.ownerEmail)}` : 'No owner'}</p>
  ${!s.ownerId && s.waiting ? `<p class="risk strong">${pl(+s.waiting, 'order')} waiting and nobody can accept ${+s.waiting === 1 ? 'it' : 'them'}.</p>` : ''}
  ${kv([['Waiting for an answer', +s.waiting || 0], ['Open orders', +s.open || 0]])}
  <div class="acts">${s.ownerId ? btn(s, 'remove', 'Remove<span class="vh"> owner</span>', 'secondary', true) + btn(s, 'assign', 'Change<span class="vh"> owner</span>', 'secondary', true) : btn(s, 'assign', 'Assign owner', 'primary', true)}</div></article>`;
const personCard = p => `<article class="card order" data-order="${esc(p.ref)}"><header><b>${esc(p.name)}</b>${tag(KIND[p.role] || esc(p.role))}</header>
  <p class="sub">${esc(p.email)}</p>
  ${p.role === 'seller' ? kv([['Stores', p.stores ? esc(p.stores) : 'None']]) : p.role === 'courier' ? kv([['Packages with them', +p.packages || 0]]) : ''}
  ${p.role === 'admin' ? '<p class="sub">This role can only be changed in the database.</p>' : p.role === 'customer' ? '' : `<div class="acts">${btn(p, 'revoke', 'Remove role', 'secondary', true)}</div>`}</article>`;
/* [T4] orders that wait longer than they should: only to look at, then call the store or a courier */
const WHY_STUCK = {no_answer:'No answer from the store', late:'Later than the store said', no_courier:'Ready, no courier'};
const stuckCard = o => `<article class="card order" data-order="${esc(o.ref)}"><header><b>${esc(o.id)}</b><span class="stt rejected">${WHY_STUCK[o.why] || esc(o.why)}</span></header>
  <p class="sub">${esc(o.title)}</p><p class="tags">${svcBadge(o)}</p>
  ${kv([['Since', `<span class="ago" data-since="${esc(o.since)}"></span>`], ['Store owner', o.owner ? esc(o.owner) : 'None'], ['Placed', at(o.placedAt)]])}</article>`;
const DID = {approved:'Approved', rejected:'Rejected', owner_set:'Owner assigned', owner_changed:'Owner changed', owner_removed:'Owner removed', role_removed:'Role removed'};
const logCard = l => `<article class="card order" data-log="${esc(l.ref)}"><header><b>${DID[l.action] || esc(l.action)}</b><span class="stt">${esc(at(l.at))}</span></header>
  ${kv([row('By', l.admin), row('Person', l.person), row('Store', l.place), row('Detail', l.detail)])}</article>`;

/* ── sheets ── */
/** One form for all: sends it, shows what is wrong with a field under it, and asks once more when there are open orders. */
const form = (o, step, {title, text = '', field = '', id, yes, body, check, again}) => {
  let sure = false;
  openSheet(`<h2 id="sheetT">${title}</h2>${text ? `<p class="body">${text}</p>` : ''}<form id="af" novalidate>${field}<p class="risk strong" id="warn" role="alert" hidden></p>
    <div class="stack"><button type="submit" class="btn primary" id="yes">${yes}</button><button type="button" class="btn secondary" data-close>Go back</button></div></form>`, btnSel(o.ref, step));
  const b = $('yes'), warn = $('warn');
  // Another answer in the form needs a new look at the warning.
  const changed = () => { sure = false; warn.hidden = true; b.textContent = yes; if (id) showErr(id); };
  $('af').addEventListener('input', changed);
  $('af').addEventListener('submit', async e => { e.preventDefault(); if (b.getAttribute('aria-disabled')) return;
    const bad = check && check(); if (bad) { showErr(id, bad); return $(id).focus(); }
    b.setAttribute('aria-disabled', 'true'); const err = await act(o.ref, step, {...(body ? body() : {}), ...(again ? {confirm:sure} : {})});
    if (!b.isConnected || sheet.inert) return; b.removeAttribute('aria-disabled');
    if (err && err.code === 'open_orders') { sure = true; warn.textContent = err.message; warn.hidden = false; b.textContent = again; b.focus(); }
    else if (err && err.field && id) { showErr(id, err.message); $(id).focus(); }
    else if (!err || err.status !== 0) closeSheet(); }); };
const fieldOf = (id, label, input) => `<div class="field"><label for="${id}">${label}</label>${input}<p class="err" id="${id}Err" hidden></p></div>`;
const told = id => `id="${id}" aria-describedby="${id}Err" aria-required="true"`;

const askApprove = a => { const who = `${esc(a.name)} · ${esc(a.email)}`;
  if (a.kind !== 'seller') return form(a, 'approve', {title:'Make this person a courier?', text:`${who}. They can take packages at once.`, yes:'Approve', body:() => ({place:null})});
  const free = DATA[1].filter(s => !s.ownerId), group = (label, list) => list.length ? `<optgroup label="${label}">${list.map(s => `<option value="${esc(s.ref)}">${esc(s.name)}${s.svc === 'market' ? '' : ' · ' + ORDERS.name(s.svc)}</option>`).join('')}</optgroup>` : '';
  form(a, 'approve', {title:'Make this person a seller?', text:`${who}. They asked for: ${esc(a.wanted)}.${free.length ? '' : ' Every store has an owner. Remove one in Stores first.'}`, id:'place', yes:'Approve',
    field:fieldOf('place', 'Store they get', `<select ${told('place')} class="inp"><option value="">Choose a store</option>${group('Stores', free.filter(s => s.svc !== 'market'))}${group('Market sellers', free.filter(s => s.svc === 'market'))}</select>`),
    check:() => $('place').value ? '' : 'Choose the store this person gets.', body:() => ({place:$('place').value})}); };
const askReject = a => form(a, 'reject', {title:'Reject this application?', text:`${esc(a.name)} · ${esc(a.email)}. They see your reason and can apply again.`, id:'reason', yes:'Reject application',
  field:fieldOf('reason', 'Reason', `<textarea ${told('reason')} class="giftmsg" maxlength="200"></textarea>`),
  check:() => $('reason').value.trim() ? '' : 'Write a reason. The person sees it.', body:() => ({reason:$('reason').value.trim()})});
const askAssign = s => form(s, 'assign', {title:s.ownerId ? 'Change the owner?' : 'Assign an owner', text:`${esc(s.name)}.${s.ownerId ? ` ${esc(s.ownerEmail)} loses access to it at once.` : ''} The new owner must already be a seller.`, id:'owner', yes:s.ownerId ? 'Change owner' : 'Assign owner', again:'Change anyway',
  field:fieldOf('owner', 'Email of the seller', `<input ${told('owner')} class="inp" type="text" inputmode="email" autocapitalize="off" autocomplete="off" spellcheck="false" list="sellers"><datalist id="sellers">${DATA[2].filter(p => p.role === 'seller').map(p => `<option value="${esc(p.email)}">${esc(p.name)}</option>`).join('')}</datalist>`),
  check:() => mailOk($('owner').value) ? '' : 'Enter an email like name@example.com.', body:() => ({email:$('owner').value.trim(), was:s.ownerId})});
const askRemove = s => form(s, 'remove', {title:'Remove the owner?', text:`${esc(s.ownerEmail)} loses access to ${esc(s.name)} at once. They stay a seller.`, yes:'Remove owner', again:'Remove anyway', body:() => ({was:s.ownerId})});
const askRevoke = p => form(p, 'revoke', {title:'Remove this role?', text:`${esc(p.email)} becomes a customer again and their ${p.role} panel closes.${p.stores ? ` These stores lose their owner: ${esc(p.stores)}.` : ''}`, yes:'Remove role', again:'Remove anyway'});

/* ── finding a person ── */
const mailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
const searchBox = () => `<form id="pf" class="head" novalidate role="search"><div class="field"><label for="q">Find a person</label><span class="hint" id="qHint">Enter the whole email. Customers are only found this way.</span>
  <div class="find"><input id="q" data-keep class="inp" type="text" inputmode="email" autocapitalize="off" autocomplete="off" spellcheck="false" aria-describedby="qHint qErr"><button type="submit" class="btn secondary" id="find">Find</button></div><p class="err" id="qErr" hidden></p></div>
  ${Q ? `<div class="found"><p class="body" id="foundT" role="status">${DATA[5] && DATA[5].for === Q ? DATA[5].length ? 'Found' : `No account with ${esc(Q)}` : 'Looking'}</p><button type="button" class="btn quiet" id="clearQ">Show everyone with a role</button></div>` : ''}</form>`;
document.addEventListener('submit', e => { if (e.target.id !== 'pf') return; e.preventDefault(); const v = $('q').value.trim();
  if (!mailOk(v)) { showErr('q', 'Enter an email like name@example.com.'); return $('q').focus(); }
  showErr('q'); Q = v; stop(); paint(true); ask(); });
document.addEventListener('click', e => { if (e.target.id !== 'clearQ') return; Q = ''; $('q').value = ''; paint(true); $('q').focus(); });

start({role:'admin', a:'an', gone:'', name:'Admin panel', title:'swipe admin', key:'swipe.admin.auth', paths:LISTS.map(l => API_ + l), loading:'Loading',
  path:step => API_ + (step === 'approve' || step === 'reject' ? 'applications' : step === 'revoke' ? 'people' : 'stores'),
  more:async (token, ctrl) => { const q = Q, r = q ? await req('POST', API_ + 'people/search', {body:{email:q}, token, ctrl}) : []; r.for = q; return r; },
  reset:() => { Q = ''; },
  intro:'Sign in to answer applications and look after stores and roles.', hidden:0,
  tabs:[['applications', 'Applications', I.doc, 'No applications are waiting.'], ['stuck', 'Stuck', I.alert, 'Nothing is waiting too long.'], ['stores', 'Stores', I.shop, 'No stores.'], ['people', 'People', I.people, ''], ['log', 'Log', I.list, 'Nothing was done yet.']],
  sort:([applications, stores, people, log, stuck, found]) => ({applications, stuck, stores, people:Q ? found && found.for === Q ? found : [] : people, log}),
  // Stores: how many without an owner have orders nobody can accept
  count:(k, c) => k === 'applications' || k === 'stuck' ? c[k].length : k === 'stores' ? c.stores.filter(s => !s.ownerId && s.waiting).length : 0,
  waiting:d => d[0].length,
  head:k => k === 'people' ? searchBox() : '',
  apply:(d, o, step) => { const n = [...d]; if (step === 'approve' || step === 'reject') n[0] = d[0].filter(a => a.ref !== o.ref); else if (step === 'revoke') { n[2] = d[2].filter(p => p.ref !== o.ref); n[5] = replace(d[5], o); n[5].for = d[5].for; } else n[1] = replace(d[1], o); return n; },
  card:(o, k) => ({applications:appCard, stuck:stuckCard, stores:storeCard, people:personCard, log:logCard})[k](o),
  quiet:e => e.code === 'open_orders' || (!!e.field && !sheet.inert),
  done:{approve:'Application approved', reject:'Application rejected', assign:'Owner saved', remove:'Owner removed', revoke:'Role removed'},
  ask:{approve:askApprove, reject:askReject, assign:askAssign, remove:askRemove, revoke:askRevoke}});
