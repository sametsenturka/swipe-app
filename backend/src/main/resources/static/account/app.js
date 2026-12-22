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

const render = () => { const me = API.me();
  if (API.signedIn()) { $('view').innerHTML = bar('Your account') + `<div class="pad"><h2 class="h">Signed in</h2><p class="body">${esc(me.name)} · ${esc(me.email)}${API.isCourier() ? ' · Courier' : ''}</p>
    <p class="body">Your orders, SwipeFinance balance and investments are saved to this account and follow you to any device.</p>
    <div style="display:grid;gap:8px;margin-top:16px">${API.isCourier() ? '<a class="btn primary" href="/courier/">Open courier panel</a>' : ''}<a class="btn ${API.isCourier() ? 'secondary' : 'primary'}" href="${esc(next())}">Continue</a><button type="button" class="btn secondary" id="out">Sign out</button></div></div>`;
    $('out').addEventListener('click', async () => { await API.signOut(); API.toast('Signed out'); MODE = 'signin'; render(); }); return; }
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
const was = API.signedIn(), wasCourier = API.isCourier();
fetch('/api/config').then(r => r.json()).then(async c => { API.cfg = c; GUESTS = !!c.guests;
  if (was) await fetch('/api/auth/me', {headers:{Authorization:'Bearer ' + API.token}}).then(async r => { if (r.status === 401) { API.token = null; localStorage.removeItem('swipe.auth'); MODE = 'signin'; } else if (r.ok) { const u = await r.json(); localStorage.setItem('swipe.user', JSON.stringify(u)); API.user = u; } });
  if ((GUESTS || API.signedIn() !== was || API.isCourier() !== wasCourier) && !($('email') && $('email').value)) render(); }).catch(() => {});
}
}
