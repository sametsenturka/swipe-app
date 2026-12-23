{
/* swipe account: sign in, create an account, sign out. A guest who creates an account keeps their data. */
{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const back = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
let MODE = new URLSearchParams(location.search).get('mode') === 'signin' ? 'signin' : 'register';
const next = () => { const n = new URLSearchParams(location.search).get('next') || '/'; try { const u = new URL(n, location.origin); return n.startsWith('/') && u.origin === location.origin && !u.pathname.startsWith('/account') ? u.pathname + u.search + u.hash : '/'; } catch (e) { return '/'; } };
const field = (id, label, type, ac, hint='') => `<div class="field"><label for="${id}">${label}</label><input id="${id}" class="inp" type="${type}" autocomplete="${ac}"${type === 'email' ? ' inputmode="email" autocapitalize="off"' : ''} aria-describedby="${id}Err${hint ? ' ' + id + 'Hint' : ''}">${hint ? `<span class="hint" id="${id}Hint">${hint}</span>` : ''}<p class="err" id="${id}Err" hidden></p></div>`;
const showErr = (id, msg) => { const e = $(id + 'Err'), i = $(id); if (!e) return; e.textContent = msg || ''; e.hidden = !msg; if (i) msg ? i.setAttribute('aria-invalid', 'true') : i.removeAttribute('aria-invalid'); };
let GUESTS = false; // without guest access there is no page to go back to before signing in
const inside = () => GUESTS || API.signedIn();
const bar = t => `<div class="bar">${inside() ? `<a class="ic" href="${esc(next())}" aria-label="Back">${back}</a>` : '<span style="width:8px"></span>'}<h1 id="h1" tabindex="-1">${t}</h1></div>`;

/* ── working with swipe: apply to become a seller or a courier, and what came of it. Notes and reasons are typed by people: esc(). ── */
let WORK = null, KIND = 'seller'; const TYPED = {wanted:'', note:''};
const PANEL = {seller:['/seller/', 'Open the seller panel', 'You are a swipe seller.'], courier:['/courier/', 'Open the courier panel', 'You are a swipe courier.'], admin:['/admin/', 'Open the admin panel', 'You are a swipe admin.']};
const AS = {seller:'a seller', courier:'a courier'};
const drawWork = () => { const w = $('work'); if (!w || !WORK) return; const a = WORK.application, p = PANEL[WORK.role], h = t => `<h2 class="h" id="workH" tabindex="-1">${t}</h2>`;
  if (p) { w.innerHTML = h('Work with swipe') + `<p class="body">${p[2]} Sign in there with the same email and password.</p><a class="btn secondary full" href="${p[0]}">${p[1]}</a>`; return; }
  if (a && a.status === 'pending') { w.innerHTML = h('Your application') + `<p class="body" id="appState">You applied to be ${AS[a.kind]}. We are looking at it; the answer will show here.</p>
    <dl class="kv">${[['Store', a.wanted], ['Note', a.note]].filter(r => r[1]).map(r => `<div><dt>${r[0]}</dt><dd style="min-width:0;overflow-wrap:anywhere">${esc(r[1])}</dd></div>`).join('')}</dl>`; return; }
  const seller = KIND === 'seller';
  w.innerHTML = h('Work with swipe') + (a && a.status === 'rejected' ? `<p class="risk strong" id="appState" style="margin:0 0 12px;font-size:14px"><span style="min-width:0;overflow-wrap:anywhere">Your application to be ${AS[a.kind]} was rejected: ${esc(a.reason)}</span></p>`
      : a ? `<p class="risk strong" id="appState" style="margin:0 0 12px;font-size:14px"><span>You are not ${AS[a.kind]} any more. You can apply again.</span></p>` : '') + `<p class="body">Sell in swipe or deliver packages. Tell us what you would like to do.</p>
    <div class="seg" role="group" aria-label="Apply as" style="margin-bottom:16px"><button type="button" data-kind="seller" aria-pressed="${seller}">Seller</button><button type="button" data-kind="courier" aria-pressed="${!seller}">Courier</button></div>
    <form id="wf" novalidate>${seller ? field('wanted', 'Store you want to run', 'text', 'organization') : ''}<div class="field"><label for="note">${seller ? 'Short note' : 'Short note (optional)'}</label><textarea id="note" class="giftmsg" maxlength="300" aria-describedby="noteErr"></textarea><p class="err" id="noteErr" hidden></p></div>
    <button type="submit" class="btn secondary full" id="apply">Send application</button></form>`;
  for (const k of ['wanted', 'note']) { const i = $(k); if (i) { i.value = TYPED[k]; i.addEventListener('input', () => { TYPED[k] = i.value; showErr(k, ''); }); } }
  if (seller) $('wanted').maxLength = 80;
  w.querySelectorAll('[data-kind]').forEach(b => b.addEventListener('click', () => { KIND = b.dataset.kind; drawWork(); w.querySelector(`[data-kind="${KIND}"]`).focus(); }));
  $('wf').addEventListener('submit', async e => { e.preventDefault(); const go = $('apply'); if (go.disabled) return;
    const wanted = seller ? $('wanted').value.trim() : null, note = $('note').value.trim(); let bad = '';
    if (seller && !wanted) { showErr('wanted', 'Write the store you want to run.'); bad = 'wanted'; }
    if (seller && !note) { showErr('note', 'Write a short note about yourself or your store.'); bad = bad || 'note'; }
    if (bad) return $(bad).focus();
    go.disabled = true;
    try { WORK = await API.req('POST', '/api/applications', {kind:KIND, wanted, note}, false); TYPED.wanted = TYPED.note = ''; API.toast('Application sent'); drawWork(); $('workH')?.focus(); }
    catch (er) { go.disabled = false; if (er.field && $(er.field + 'Err')) { showErr(er.field, er.message); $(er.field).focus(); } else { API.toast(er.message); if (er.status === 409) loadWork(); } } }); };
/** retry off: a session that has ended must not become a guest here. */
const loadWork = async () => { try { WORK = await API.req('GET', '/api/applications', undefined, false); drawWork(); } catch (e) {} };
const showWork = () => { drawWork(); loadWork(); };

const render = () => { const me = API.me();
  if (API.signedIn()) { $('view').innerHTML = bar('Your account') + `<div class="pad"><h2 class="h">Signed in</h2><p class="body">${esc(me.name)} · ${esc(me.email)}</p>
    <p class="body">Your orders, SwipeFinance balance and investments are saved to this account and follow you to any device.</p>
    <div style="display:grid;gap:8px;margin-top:16px"><a class="btn primary" href="${esc(next())}">Continue</a><button type="button" class="btn secondary" id="out">Sign out</button></div><section id="work" aria-labelledby="workH"></section></div>
    <p class="note">Design sample: stores and money shown in the apps are example values.</p>`;
    showWork();
    $('out').addEventListener('click', async () => { await API.signOut(); WORK = null; TYPED.wanted = TYPED.note = ''; API.toast('Signed out'); MODE = 'signin'; render(); }); return; }
  const reg = MODE === 'register';
  $('view').innerHTML = bar(reg ? 'Create your account' : 'Sign in') + `<div class="pad">
    <div class="seg" role="group" aria-label="Account" style="margin-top:16px"><button type="button" data-mode="register" aria-pressed="${reg}">Create account</button><button type="button" data-mode="signin" aria-pressed="${!reg}">Sign in</button></div>
    <p class="body" style="margin-top:16px">${reg ? me && me.guest ? 'You used swipe as a guest on this device. Create an account to go on: your orders, balance and investments stay.' : 'One account for food, shopping, rides, SwipeFinance and investing.' : 'Sign in to see your orders, balance and investments.'}</p>
    <form id="f" novalidate>${reg ? field('name', 'Full name', 'text', 'name') : ''}${field('email', 'Email', 'email', 'email')}${field('password', 'Password', 'password', reg ? 'new-password' : 'current-password', reg ? 'At least 8 characters.' : '')}
    <button type="submit" class="btn primary full" id="go" style="margin-top:8px">${reg ? 'Create account' : 'Sign in'}</button></form></div>
    <p class="note">Design sample: accounts are stored on the swipe server; money shown in the apps is sample money.</p>`;
  document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { MODE = b.dataset.mode; render(); }));
  $('f').addEventListener('submit', async e => { e.preventDefault(); ['name', 'email', 'password'].forEach(k => showErr(k, ''));
    const name = $('name')?.value.trim(), email = $('email').value.trim(), pw = $('password').value; let bad = '';
    if (reg && !name) { showErr('name', 'Enter your name.'); bad = bad || 'name'; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showErr('email', 'Enter an email like name@example.com.'); bad = bad || 'email'; }
    if (reg ? pw.length < 8 : !pw) { showErr('password', reg ? 'Use at least 8 characters.' : 'Enter your password.'); bad = bad || 'password'; }
    if (bad) return $(bad).focus();
    const go = $('go'); go.disabled = true;
    try { await (reg ? API.register(name, email, pw) : API.signIn(email, pw)); API.toast(reg ? 'Account created' : 'Signed in'); location.replace(next()); }
    catch (er) { go.disabled = false; if (er.field && $(er.field + 'Err')) { showErr(er.field, er.message); $(er.field).focus(); } else API.toast(er.message); } });
  $('h1').focus(); };
render();
/* Asks the server once: are guests allowed, and is the saved session still good? Only redraws when the answer changes the page. */
const was = API.signedIn();
fetch('/api/config').then(r => r.json()).then(async c => { API.cfg = c; GUESTS = !!c.guests;
  if (was) await fetch('/api/auth/me', {headers:{Authorization:'Bearer ' + API.token}}).then(r => { if (r.status === 401) { API.token = null; localStorage.removeItem('swipe.auth'); MODE = 'signin'; } });
  if ((GUESTS || API.signedIn() !== was) && !($('email') && $('email').value)) render(); }).catch(() => {});
}
}
