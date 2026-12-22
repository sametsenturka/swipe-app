/* swipe API client — session, state sync and money commands for the web apps.
 * Load order on every app page: api.js, API.init(app), the app script, which ends with API.attach(...).
 * The app paints at once from this device's copy; the server's copy (if newer) and the balances follow.
 * Money is never trusted from the page: balances and holdings are overwritten from the server
 * (API.fix) before every save, and each money action goes through API.cmd first. */
(() => {
  const KEYS = {svc: 'swipe.svc', fin: 'swipe.fin2', inv: 'swipe.inv'};
  const APP_OF = Object.fromEntries(Object.entries(KEYS).map(([a, k]) => [k, a]));
  const TOKEN = 'swipe.auth', USER = 'swipe.user', REV = a => 'swipe.rev.' + a;
  const ls = window.localStorage, rawSet = Storage.prototype.setItem;
  const API = window.API = {online: /^https?:$/.test(location.protocol), cfg: {}, overlay: null, app: null, user: null, ready: false};

  const get = k => { try { return JSON.parse(ls.getItem(k) || 'null'); } catch (e) { return null; } };
  const put = (k, v) => rawSet.call(ls, k, typeof v === 'string' ? v : JSON.stringify(v));

  /** The short line under a service: worked out from the catalogue (stores, items, lowest ride fare), '' when unknown. */
  API.tag = (svc, {stores = [], items = [], ride} = {}) => {
    if (svc === 'ride') return ride && ride.minFare ? 'From ₺' + ride.minFare : '';
    if (svc === 'market') { const n = new Set(items.map(i => i.seller).filter(Boolean)).size; return n ? n + (n === 1 ? ' seller' : ' sellers') : ''; }
    const open = stores.filter(s => s.svc === svc && !s.closed && s.eta).sort((a, b) => a.eta[0] - b.eta[0])[0];
    if (!open) return '';
    const [a, b] = open.eta, h = Math.round(a / 60);
    return svc === 'express' ? a + '–' + b + ' min' : a < 60 ? 'From ' + a + ' min' : 'From ' + h + (h === 1 ? ' hour' : ' hours');
  };

  /* ── photos: /img/items/<name>.webp, sources and licences in /img/CREDITS.json ── */
  const PICS = {"x1":"x1","x2":"x2","x3":"x3","x4":"x4","x10":"x10","x11":"x11","x12":"x12","x20":"x20","x21":"x21","x31":"x31","x32":"x32","x60":"x60","c1":"c1","c2":"c2","c3":"c3","c4":"c4","c5":"c5","f1":"f1","f2":"f2","f4":"f4","f5":"f5","f6":"f6","f7":"f7","f10":"f10","f11":"f11","f12":"f12","f13":"f13","f14":"f14","f15":"f15","f20":"f20","f21":"f21","f22":"f22","f23":"f23","f30":"f30","f31":"f31","f32":"f32","f33":"f33","f40":"f40","f42":"f42","f50":"f50","f51":"f51","f53":"f53","m4":"m4","m5":"m5","m6":"m6","m7":"m7","w1":"w1","w3":"w3","w10":"w1","w20":"w1","w21":"w3","x-swipe":"x2","c-flora":"c1","b-burger":"f1","b-cafe":"f50","b-doner":"f11","b-green":"f21","b-pizza":"f30","b-sushi":"f42"};
  /** A photo that fills its slot, or '' when there is none, so the slot keeps showing its text. The name is always written next to it. */
  API.pic = id => PICS[id] ? '<img class="pic" src="/img/items/' + PICS[id] + '.webp" alt="" loading="lazy" decoding="async" width="480" height="480" onerror="this.remove()">' : '';

  /* ── HTTP ── */
  async function req(method, path, body, retry = true, key = null) {
    const h = {'Accept': 'application/json'};
    if (key) h['Idempotency-Key'] = key;
    if (body !== undefined) h['Content-Type'] = 'application/json';
    const t = tok(); if (t) h.Authorization = 'Bearer ' + t;
    let r;
    try { r = await fetch(path, {method, headers: h, body: body === undefined ? undefined : JSON.stringify(body)}); }
    catch (e) { throw {status: 0, message: 'No connection. Check your internet and try again.'}; }
    if (r.status === 401 && retry && !path.startsWith('/api/auth/')) { API.token = null; ls.removeItem(TOKEN); if (path === '/api/config') return fetch(path).then(x => x.json()); if (API.cfg.guests === undefined) API.cfg = await fetch('/api/config').then(x => x.json()).catch(() => ({})); await session(); return req(method, path, body, false, key && key + '-r'); }
    const j = r.status === 204 ? {} : await r.json().catch(() => ({}));
    if (!r.ok) throw {status: r.status, code: j.code, field: j.field, message: j.detail || 'Something went wrong. Try again.'};
    return j;
  }
  API.req = req;

  // The token is kept in memory too: a page that clears localStorage keeps its session.
  const tok = () => { if (!API.token) API.token = ls.getItem(TOKEN); else if (!ls.getItem(TOKEN)) put(TOKEN, API.token); return API.token; };
  /** Guests off (the normal setting): a visitor without an account goes to sign in and comes back to this page afterwards. */
  const SIGN_IN = '/account/';
  API.signedIn = () => !!(tok() && API.me() && !API.me().guest);
  const mustSignIn = () => API.cfg.guests === false && !API.signedIn();
  function toSignIn(from = location.pathname + location.hash) {
    if (!location.pathname.startsWith(SIGN_IN)) location.replace(SIGN_IN + '?mode=signin&next=' + encodeURIComponent(from));
    return new Promise(() => {}); // the page is leaving
  }
  /** Nothing of the app shows to a signed-out visitor: the page stays blank until the server has said whether guests are allowed. */
  API.gate = async () => {
    if (!API.online) return;
    const asked = location.pathname + location.hash; // before the app routes a visitor elsewhere
    const root = document.documentElement, known = API.signedIn();
    const first = KEYS[API.app] && !ls.getItem(KEYS[API.app]); // first visit on this device: sample data must not flash up
    if (!known || first) root.style.visibility = 'hidden';
    try { API.cfg = await req('GET', '/api/config'); } catch (e) {}
    if (mustSignIn()) return toSignIn(asked);
    const show = () => { root.style.visibility = ''; };
    if (first) { readyP.then(() => setTimeout(show, 30)); setTimeout(show, 5000); } else show();
  };
  addEventListener('pageshow', e => { if (e.persisted && API.gated && mustSignIn()) toSignIn(); }); // Back after signing out
  async function session() {
    if (mustSignIn()) return toSignIn();
    if (tok()) return;
    const j = await req('POST', '/api/auth/guest');
    API.token = j.token; put(TOKEN, j.token); put(USER, j.user); API.user = j.user;
  }
  API.signIn = async (email, password) => { const j = await req('POST', '/api/auth/login', {email, password}); signedIn(j); return j.user; };
  API.register = async (name, email, password) => { const j = await req('POST', '/api/auth/register', {name, email, password}); signedIn(j); return j.user; };
  /** Ends the session on the server too (every token of this account stops working), then forgets it here. */
  API.signOut = async () => { if (API.token || ls.getItem(TOKEN)) { try { await req('POST', '/api/auth/logout', undefined, false); } catch (e) {} } API.token = null; [TOKEN, USER, ...Object.values(KEYS), ...Object.keys(KEYS).map(REV)].forEach(k => ls.removeItem(k)); };
  API.me = () => get(USER);
  API.isCourier = () => { const u = API.me(); return !!(u && !u.guest && u.role === 'COURIER'); };
  function signedIn(j) {
    // A different account: drop the previous account's cached state so nothing leaks between accounts.
    const prev = get(USER); if (!prev || prev.id !== j.user.id) [...Object.values(KEYS), ...Object.keys(KEYS).map(REV)].forEach(k => ls.removeItem(k));
    API.token = j.token; put(TOKEN, j.token); put(USER, j.user); API.user = j.user;
  }

  /* ── protected fields: the server's balances and holdings win ── */
  const near = (a, b) => Math.abs((+a || 0) - (+b || 0)) < 0.005;
  function overlay(app, S, o) {
    if (!o || !S) return S;
    const m = o.balances.main || {}, iv = o.balances.invest || {}, vl = o.balances.vaults || {};
    if (app === 'svc') { S.balance = m.TRY; if (typeof o.plus === 'boolean') S.plus = o.plus; }
    if (app === 'fin') { S.bal = {TRY: m.TRY, USD: m.USD, EUR: m.EUR, XAU: m.XAU}; (S.vaults || []).forEach(v => { if (v.id in vl) v.have = vl[v.id]; }); }
    if (app === 'inv') { S.cashTRY = iv.TRY; S.cashUSD = iv.USD; S.cashEUR = iv.EUR; if (o.positions) { const keep = S.pos || {}; S.pos = {}; for (const [k, p] of Object.entries(o.positions)) S.pos[k] = {...(keep[k] || {}), q: p.q, c: p.c}; } }
    return S;
  }
  API.fix = S => { if (API.ready && API.overlay) overlay(API.app, S, API.overlay); return S; };

  /** Test and development servers only: a test that edits balances in local state moves the ledger too. */
  function devMoney(app, doc) {
    if (!API.cfg.devMoneyWrites || !API.overlay) return;
    const m = API.overlay.balances.main, iv = API.overlay.balances.invest, body = {};
    if (app === 'svc' && !near(doc.balance, m.TRY)) body.main = {TRY: doc.balance};
    if (app === 'fin' && doc.bal && Object.keys(doc.bal).some(c => !near(doc.bal[c], m[c]))) body.main = doc.bal;
    if (app === 'inv' && ['TRY', 'USD', 'EUR'].some(c => !near(doc['cash' + c], iv[c]))) body.invest = {TRY: doc.cashTRY, USD: doc.cashUSD, EUR: doc.cashEUR};
    if (!body.main && !body.invest) return;
    const x = new XMLHttpRequest(); x.open('POST', '/api/dev/balances', false);
    x.setRequestHeader('Content-Type', 'application/json'); x.setRequestHeader('Authorization', 'Bearer ' + tok());
    try { x.send(JSON.stringify(body)); if (x.status === 200) API.overlay.balances = JSON.parse(x.responseText).balances; } catch (e) {}
  }

  /* ── state sync: every save goes to the server; revisions only move forward ── */
  let timer = null, inflight = null;
  Storage.prototype.setItem = function (k, v) {
    rawSet.call(this, k, v);
    const app = this === ls && APP_OF[k];
    if (!app || !API.ready || app !== API.app) return;
    const doc = (() => { try { return JSON.parse(v); } catch (e) { return null; } })(); if (!doc) return;
    devMoney(app, doc);
    put(REV(app), String((+ls.getItem(REV(app)) || 0) + 1));
    clearTimeout(timer); timer = setTimeout(push, 250);
  };
  async function push() {
    if (inflight) { await inflight.catch(() => {}); }
    const app = API.app, doc = get(KEYS[app]), rev = +ls.getItem(REV(app)) || 0;
    if (!doc) return;
    inflight = req('PUT', '/api/state/' + app, {doc, rev}).then(r => { API.overlay = {balances: r.balances, positions: r.positions, plus: r.plus}; }).catch(e => console.warn('swipe sync', e));
    return inflight;
  }
  addEventListener('pagehide', () => {
    if (!API.ready || !timer) return; clearTimeout(timer); timer = null;
    const app = API.app, doc = get(KEYS[app]); if (!doc) return;
    fetch('/api/state/' + app, {method: 'PUT', keepalive: true, headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + tok()},
      body: JSON.stringify({doc, rev: +ls.getItem(REV(app)) || 0})}).catch(() => {});
  });

  /* ── money commands ── */
  API.toast = m => { const t = document.getElementById('toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(API._tt); API._tt = setTimeout(() => t.classList.remove('on'), 4000); };
  /**
   * POST a money action. Resolves to the server's answer, or null after showing the error under its field
   * (showErr(field, message)) or as a toast. Offline (file://) it resolves {offline:true} so the prototype logic runs.
   * opts.soft: never blocks the action. opts.softMissing: a 404 does not block (sample orders that exist only in the browser, ?demo=full).
   */
  const pending = new Map();
  API.cmd = async (path, body, showErr, opts = {}) => {
    if (API.online && !API.ready) await readyP;
    if (!API.online || !API.ready) return {offline: true};
    // A double tap sends the same action once; each action carries a key, so a retry after a lost answer is not charged twice.
    const sig = path + ' ' + JSON.stringify(body || {});
    if (pending.has(sig)) return pending.get(sig);
    const p = run(path, body, showErr, opts); pending.set(sig, p);
    try { return await p; } finally { pending.delete(sig); }
  };
  const newKey = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  async function run(path, body, showErr, opts) {
    const key = newKey();
    try {
      let r;
      try { r = await req('POST', path, body, true, key); }
      catch (e) { if (e.status !== 0) throw e; r = await req('POST', path, body, true, key); } // connection lost: same key, so the server answers once
      if (r.balances) API.overlay = {...API.overlay, balances: r.balances, positions: r.positions || API.overlay?.positions};
      return r;
    } catch (e) {
      if (opts.soft || (opts.softMissing && e.status === 404)) { console.warn('swipe', path, e); return {soft: true}; }
      const f = e.field && document.getElementById(e.field + 'Err');
      if (f && showErr) showErr(e.field, e.message); else API.toast(e.message);
      return null;
    }
  }

  /* ── start: the app paints at once from this device's copy; the server's copy and balances follow ── */
  let readyResolve; const readyP = new Promise(r => { readyResolve = r; });
  API.whenReady = () => readyP;
  /** Called by the page before its app script, so the app reads the right local copy. */
  API.init = app => { API.app = app; if (app !== 'account') API.gated = API.gate(); };
  /** Called at the end of the app script with access to its state and renderer. */
  API.attach = (getS, rerender) => { API._getS = getS; API._rerender = rerender; sync(); };
  async function sync() {
    const app = API.app;
    try {
      if (!API.online) return;
      await API.gated;
      if (API.cfg.guests === undefined) API.cfg = await req('GET', '/api/config');
      await session(); API.user = get(USER);
      if (tok()) {
        try { const u = await req('GET', '/api/auth/me', undefined, false); if (u && u.id) { put(USER, u); API.user = u; } } catch (e) {}
      }
      if (!KEYS[app]) return;
      const s = await req('GET', '/api/state/' + app);
      API.overlay = {balances: s.balances, positions: s.positions, plus: s.plus};
      const lrev = +ls.getItem(REV(app)) || 0, S = API._getS(), before = JSON.stringify(S);
      if (s.doc && s.rev > lrev) { Object.assign(S, s.doc); put(REV(app), String(s.rev)); }
      overlay(app, S, API.overlay);
      put(KEYS[app], S);
      API.ready = true;
      if (lrev > s.rev) push();
      // Repaint only when the server changed something, so typing on the first screen is not wiped.
      if (JSON.stringify(S) !== before && API._rerender) API._rerender();
    } catch (e) { console.warn('swipe: working offline', e); }
    finally { readyResolve(); }
  }
})();
