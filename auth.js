// Sign-in screen, connection to Apps Script, and installing to the home screen.
(function () {
  'use strict';
  const C = window.APP_CONFIG || {};
  const $ = id => document.getElementById(id);
  // Keys carry this app's own path, so other sites on the same address stay separate
  const PRE = 'dailyspend:' + location.pathname.replace(/[^/]*$/, '') + ':';
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(PRE + k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(PRE + k, JSON.stringify(v)); } catch (e) { /* storage off */ } },
    del(k) { try { localStorage.removeItem(PRE + k); } catch (e) { /* storage off */ } }
  };

  window.addEventListener('error', e => {
    if (!e.message || e.message.startsWith('ResizeObserver')) return;
    const p = document.createElement('pre');
    p.style.cssText = 'color:#ff9a9a;background:#2a1010;padding:10px;margin:0;white-space:pre-wrap;font-size:13px';
    p.textContent = 'App error: ' + e.message + ' (' + (e.filename || '').split('/').pop() + ':' + e.lineno + ')';
    document.body.prepend(p);
  });

  // ---------- Connection ----------
  let session = store.get('session');
  if (!session || !session.token || !(session.exp > Date.now())) session = null;
  let leaving = false;

  const fail = (code, message) => Object.assign(new Error(message), { code });

  async function api(action, data) {
    if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(C.API_URL || '')) throw fail('SETUP', 'Paste your Apps Script /exec address into config.js.');
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 45000);
    let text;
    try {
      // text/plain and no cookies: works whichever Google accounts are signed in on the phone
      const r = await fetch(C.API_URL, {
        method: 'POST', credentials: 'omit', signal: stop.signal,
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(Object.assign({}, data, { action, token: session ? session.token : undefined }))
      });
      text = await r.text();
    } catch (e) {
      throw fail('NET', navigator.onLine ? 'Google could not be reached' : 'You are offline');
    } finally { clearTimeout(timer); }
    let d;
    try { d = JSON.parse(text); } catch (e) { throw fail('SETUP', 'The backend did not answer. Check that the web app is deployed with access set to Anyone'); }
    if (!d.ok) {
      if (d.code === 'AUTH' && session && !leaving) { leaving = true; store.del('session'); location.reload(); }
      throw fail(d.code, d.message);
    }
    if (session && d.exp && d.exp !== session.exp) { session.exp = d.exp; store.set('session', session); }
    return d;
  }

  // ---------- Sign-in screen ----------
  let mode = null;

  function show(step) {
    ['wait', 'email', 'code', 'password', 'retry'].forEach(s => { $('g-' + s).hidden = s !== step; });
    const box = $('g-' + step).querySelector('input');
    if (box) box.focus();
  }
  function say(text, bad) { $('g-msg').textContent = text || ''; $('g-msg').classList.toggle('warn', !!bad); }

  async function busy(form, fn) {
    const b = form.querySelector('.go');
    if (b.disabled) return;
    b.disabled = true; say('One moment…');
    try { await fn(); } catch (e) { say(e.message, true); } finally { b.disabled = false; }
  }

  function signedIn(d) {
    session = { token: d.token, exp: d.exp, role: d.role };
    // A friend signing in on this phone must not leave the owner's saved copy behind
    if (d.role === 'friend' && !store.get('dirty')) { store.del('data'); store.del('base'); }
    store.set('session', session);
    store.del('pending');
    say('');
    openApp();
  }

  function askCode(email) {
    $('g-sent').textContent = 'Enter the 6-digit code sent to ' + email + '. Check Spam if it is not there within a minute.';
    show('code');
  }

  async function openGate() {
    $('gate').hidden = false;
    show('wait'); say('');
    // Coming back from the mail app: go straight to the code box
    const p = store.get('pending');
    if (p && Date.now() - p.at < 600000) { mode = 'otp'; askCode(p.email); return; }
    try {
      mode = (await api('hello')).mode;
      if (mode === 'otp') $('g-mail').value = store.get('email') || '';
      show(mode === 'otp' ? 'email' : 'password');
    } catch (e) { show('retry'); say(e.message, true); }
  }

  $('g-retry').onsubmit = e => { e.preventDefault(); openGate(); };
  $('g-email').onsubmit = e => {
    e.preventDefault();
    busy(e.target, async () => {
      const email = $('g-mail').value.trim();
      const d = await api('requestCode', { email });
      store.set('email', email);
      store.set('pending', { email, at: Date.now() });
      askCode(email); say(d.message);
    });
  };
  $('g-code').onsubmit = e => {
    e.preventDefault();
    busy(e.target, async () => {
      const p = store.get('pending') || { email: $('g-mail').value.trim() };
      const code = $('g-otp').value.replace(/\D/g, '');
      if (code.length !== 6) throw new Error('Type all 6 digits.');
      try { signedIn(await api('verifyCode', { email: p.email, code })); } finally { $('g-otp').value = ''; }
    });
  };
  $('g-back').onclick = () => { store.del('pending'); $('g-mail').value = store.get('email') || ''; show('email'); say('You can ask for a new code one minute after the last one.'); };
  $('g-asfriend').onclick = () => { $('g-mail').value = store.get('email') || ''; show('email'); say(''); };
  $('g-password').onsubmit = e => {
    e.preventDefault();
    busy(e.target, async () => {
      try { signedIn(await api('password', { password: $('g-pw').value })); } finally { $('g-pw').value = ''; }
    });
  };

  // ---------- Opening and leaving ----------
  function openApp() {
    $('gate').hidden = true;
    if (session.role === 'friend') { $('fview').hidden = false; window.startFriendView({ api }); return; }
    $('app').hidden = false;
    const want = new URLSearchParams(location.search).get('go');
    const screens = ['add', 'cal', 'fr', 'hist', 'type', 'dash', 'appr'];
    window.startDailySpend({
      api, store,
      firstMenu: C.FIRST_MENU || 'My spends', firstCurrency: C.FIRST_CURRENCY || 'AED',
      syncSeconds: Math.max(10, Number(C.SYNC_SECONDS) || 20),
      screen: screens.includes(want) ? want : screens.includes(C.START_SCREEN) ? C.START_SCREEN : 'add'
    });
  }

  // Called by the app after it has tried to save. Removes the spends from this phone.
  window.endDailySpend = async function (everywhere) {
    if (everywhere) await api('logoutAll');
    else await api('logout').catch(() => { /* offline: this phone still forgets the session */ });
    leaving = true;
    ['session', 'data', 'dirty', 'base', 'pending'].forEach(store.del);
    location.reload();
  };

  // ---------- Install ----------
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let prompt = null;
  let offer = false;
  const showInstall = on => { offer = on; document.querySelectorAll('[data-install]').forEach(b => { b.hidden = !on; }); };
  window.canInstall = () => offer;
  showInstall(!installed && ios);
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; showInstall(true); });
  window.addEventListener('appinstalled', () => { prompt = null; showInstall(false); });
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-install]')) return;
    if (prompt) { const p = prompt; prompt = null; showInstall(false); p.prompt(); } else $('ioshelp').hidden = false;
  });
  $('ioshelp').onclick = () => { $('ioshelp').hidden = true; };

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => { /* app still works online */ });

  // ---------- Start ----------
  document.title = C.APP_NAME || 'Daily Spend';
  $('g-name').textContent = document.title;
  document.querySelectorAll('meta[name=theme-color]').forEach(m => { m.content = (m.media.includes('dark') ? C.THEME_DARK : C.THEME_LIGHT) || m.content; });
  if (session) openApp(); else openGate();
})();
