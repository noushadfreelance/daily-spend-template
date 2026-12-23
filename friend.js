// What a friend sees. The server sends only this friend's own splits; nothing is kept on the phone.
window.startFriendView = function (HOST) {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const money = (cur, n) => cur + ' ' + (Math.round(n * 100) / 100).toLocaleString(cur === 'INR' ? 'en-IN' : 'en-US');
  const day = d => d ? new Date(d + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'date not saved';
  const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const type = c => c === 'Lent to friend' ? 'Lent to me' : c;
  const CATS = ['Food', 'Transport', 'Entertainment', 'Super Market', 'Rent', 'Other'];
  const view = $('fview'), modal = $('fmodal'), sheet = $('fsheet');
  let D = null, note = '';

  const group = id => D.groups.find(g => g.id === id);
  const pending = () => D.requests.filter(r => r.status === 'pending');
  const waitingOn = id => pending().filter(r => r.type === 'pay' && r.entry === id).reduce((s, r) => s + r.amt, 0);
  // Seen from the friend's side: do I owe the owner for this request, and how much?
  const asSplit = r => ({ id: r.id, date: r.date, cat: r.cat, note: r.note, dir: r.payer === 'friend' ? 'theyOwe' : 'iOwe', share: r.how === 'half' ? r.amt / 2 : r.amt, left: r.how === 'half' ? r.amt / 2 : r.amt, pays: [] });

  function find(id) {
    for (const g of D.groups) { const s = g.splits.find(x => x.id === id); if (s) return { g, s }; }
    const r = D.requests.find(x => x.id === id && x.type === 'split');
    return r && group(r.menu) ? { g: group(r.menu), s: asSplit(r) } : null;
  }

  function payButton(s) {
    const free = s.left - waitingOn(s.id);
    return free > 0.005 ? `<button class="link" data-pay="${s.id}">${s.dir === 'iOwe' ? 'I paid this' : 'I got the money'}</button>` : '';
  }

  function request(r) {
    const g = group(r.menu), cur = g ? g.cur : '';
    let title, sub, act = '';
    if (r.type === 'split') {
      const s = asSplit(r);
      title = esc(r.cat) + (r.note ? ' · ' + esc(r.note) : '');
      sub = `${day(r.date)} · ${r.payer === 'friend' ? 'You' : esc(D.owner)} paid ${money(cur, r.amt)}<br>${s.dir === 'iOwe' ? 'You would owe' : esc(D.owner) + ' would owe you'} ${money(cur, s.share)}`;
      if (r.status === 'pending') act = payButton(s);
    } else {
      const t = find(r.entry);
      title = 'Payment ' + money(cur, r.amt);
      sub = `${day(r.date)}${t ? ' · for ' + esc(type(t.s.cat)) + (t.s.note ? ' · ' + esc(t.s.note) : '') : ''}`;
    }
    const tag = r.status === 'pending' ? '<b>Waiting for approval</b>' : '<b class="warn">Not approved</b>';
    return `<div class="row" style="cursor:default;align-items:flex-start"><div class="grow">${title}<small>${sub}</small><small>${tag}</small></div><div class="amt">${act}<button class="link" data-wd="${r.id}" style="display:block;margin-left:auto">${r.status === 'pending' ? 'Withdraw' : 'Clear'}</button></div></div>`;
  }

  function split(g, s) {
    const wait = waitingOn(s.id), done = s.left <= 0.005 && s.share > 0;
    const state = !(s.share > 0) ? 'Amount to be confirmed' : done ? 'Settled' : (s.dir === 'iOwe' ? 'You owe ' : esc(D.owner) + ' owes you ') + money(g.cur, s.left);
    return `<div class="row" style="cursor:default;align-items:flex-start"><div class="grow">${esc(type(s.cat))}${s.note ? ' · ' + esc(s.note) : ''}<small>${day(s.date)}</small><small class="${done ? '' : 'warn'}">${state}</small>${s.pays.map(p => `<small>• Paid ${money(g.cur, p.a)} · ${day(p.d)}</small>`).join('')}${wait > 0 ? `<small><b>${money(g.cur, wait)} waiting for approval</b></small>` : ''}</div><div class="amt">${s.share > 0 ? money(g.cur, s.share) : 'TBC'}${payButton(s) ? `<div style="font-weight:400">${payButton(s)}</div>` : ''}</div></div>`;
  }

  function draw() {
    if (!D) { view.innerHTML = `<div class="panel sub">${esc(note || 'Loading…')}</div><div class="two"><button data-re>Try again</button><button data-out>Sign out</button></div>`; return; }
    const bal = D.groups.map(g => {
      const n = g.balance;
      return `<div class="stat"><b class="${n > 0.005 ? 'warn' : ''}">${money(g.cur, Math.abs(n))}</b><span>${n > 0.005 ? 'You owe ' + esc(D.owner) : n < -0.005 ? esc(D.owner) + ' owes you' : 'All settled'}</span></div>`;
    }).join('');
    const reqs = D.requests.slice().sort((a, b) => (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1) || b.id - a.id);
    view.innerHTML = `<h1>Splits with ${esc(D.owner)}</h1><div class="sub">Hi ${esc(D.groups[0].name)}. Only approved splits and payments count in the balance.</div>
      <div class="stats" style="grid-template-columns:repeat(${Math.min(2, D.groups.length)},1fr)">${bal}</div>
      <button class="go" data-add>Add a split</button>${note ? `<div class="sub warn" style="margin-top:8px">${esc(note)}</div>` : ''}
      ${reqs.length ? `<h2>My requests</h2><div class="panel">${reqs.map(request).join('')}</div>` : ''}
      ${D.groups.map(g => `<h2>My splits${D.groups.length > 1 ? ' · ' + esc(g.cur) : ''}</h2><div class="panel">${g.splits.slice().sort((a, b) => (a.left > 0.005 ? 0 : 1) - (b.left > 0.005 ? 0 : 1) || b.date.localeCompare(a.date) || b.id - a.id).map(s => split(g, s)).join('') || '<div class="sub">No splits yet.</div>'}</div>`).join('')}
      <div class="two"><button data-install ${window.canInstall() ? '' : 'hidden'}>Install on home screen</button><button data-out>Sign out</button></div>`;
  }

  async function call(action, data) {
    try { D = await HOST.api(action, data); note = ''; draw(); return true; }
    catch (e) { if (action === 'load') { note = e.message; draw(); } else say(e.message); return false; }
  }
  const say = t => { const m = $('f-msg'); if (m && !modal.hidden) m.textContent = t; else { note = t; draw(); } };
  const close = () => { modal.hidden = true; sheet.innerHTML = ''; };
  const chips = (name, list, on) => `<div class="chips" data-set="${name}">${list.map(([v, t]) => `<button type="button" class="chip${v === on ? ' on' : ''}" data-val="${esc(v)}">${esc(t)}</button>`).join('')}</div>`;
  const chosen = name => sheet.querySelector(`[data-set=${name}] .on`).dataset.val;
  const foot = label => `<div class="sub warn" id="f-msg" role="status" style="min-height:1.4em;margin-top:8px"></div><div class="two"><button type="button" data-x>Cancel</button><button class="p" id="f-ok">${label}</button></div>`;

  function form(html, sum, submit) {
    sheet.innerHTML = `<form>${html}</form>`; modal.hidden = false;
    const f = sheet.firstChild;
    f.oninput = sum;
    f.onclick = e => {
      if (e.target.closest('[data-x]')) return close();
      const c = e.target.closest('[data-val]');
      if (c) { c.parentNode.querySelectorAll('.on').forEach(x => x.classList.remove('on')); c.classList.add('on'); sum(); }
    };
    f.onsubmit = async e => {
      e.preventDefault();
      $('f-ok').disabled = true; $('f-msg').textContent = '';
      if (await submit()) close(); else $('f-ok').disabled = false;
    };
    sum();
  }

  function addForm() {
    form(`<h1>Add a split</h1><div class="sub">${esc(D.owner)} checks it before it counts.</div>
      ${D.groups.length > 1 ? '<label>Currency</label>' : ''}<div ${D.groups.length > 1 ? '' : 'hidden'}>${chips('menu', D.groups.map(g => [g.id, g.cur]), D.groups[0].id)}</div>
      <label>Who paid?</label>${chips('payer', [['friend', 'I paid'], ['owner', D.owner + ' paid']], 'friend')}
      <label for="f-amt">Amount paid</label><input id="f-amt" type="number" inputmode="decimal" step="0.01" min="0.01" required style="font-size:24px;font-weight:700">
      <label>How is it split?</label>${chips('how', [['half', 'Half each'], ['full', 'The other person owes all of it']], 'half')}
      <div id="f-sum" style="font-weight:700;margin-top:10px;min-height:1.4em"></div>
      <label>Type</label>${chips('cat', CATS.map(c => [c, c]), 'Food')}
      <label for="f-note">What for?</label><input id="f-note" maxlength="100" placeholder="e.g. Dinner at Saif" required>
      <label for="f-date">Date</label><input id="f-date" type="date" value="${today()}" required>${foot('Send for approval')}`,
    () => {
      const a = parseFloat($('f-amt').value) || 0, v = chosen('how') === 'half' ? a / 2 : a, cur = group(chosen('menu')).cur;
      $('f-sum').textContent = a > 0 ? (chosen('payer') === 'friend' ? D.owner + ' owes you ' : 'You owe ' + D.owner + ' ') + money(cur, v) : '';
    },
    () => call('addSplit', { menu: chosen('menu'), payer: chosen('payer'), how: chosen('how'), cat: chosen('cat'), amt: $('f-amt').value, note: $('f-note').value, date: $('f-date').value }));
  }

  function payForm(id) {
    const { g, s } = find(id), free = Math.round((s.left - waitingOn(id)) * 100) / 100;
    form(`<h1>${s.dir === 'iOwe' ? 'I paid ' + esc(D.owner) : esc(D.owner) + ' paid me'}</h1><div class="sub">${esc(type(s.cat))}${s.note ? ' · ' + esc(s.note) : ''} · ${day(s.date)}<br>Left to settle: ${money(g.cur, free)}</div>
      <label for="f-amt">Amount (${esc(g.cur)})</label><input id="f-amt" type="number" inputmode="decimal" step="0.01" min="0.01" value="${free}" required style="font-size:24px;font-weight:700">
      <label for="f-date">Date</label><input id="f-date" type="date" value="${today()}" required>
      <label for="f-note">Note (optional)</label><input id="f-note" maxlength="100" placeholder="e.g. bank transfer, cash">${foot('Send for approval')}`,
    () => {}, () => call('addPayment', { entry: id, amt: $('f-amt').value, note: $('f-note').value, date: $('f-date').value }));
  }

  view.onclick = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    if ('add' in b.dataset) addForm();
    else if (b.dataset.pay) payForm(+b.dataset.pay);
    else if (b.dataset.wd) { b.disabled = true; await call('withdraw', { id: +b.dataset.wd }); }
    else if ('re' in b.dataset) { note = ''; draw(); call('load'); }
    else if ('out' in b.dataset) { b.disabled = true; window.endDailySpend(false); }
  };
  modal.onclick = e => { if (e.target === modal) close(); };

  draw(); call('load');
  const refresh = () => { if (!document.hidden && modal.hidden && D) call('load'); };
  setInterval(refresh, 60000);
  document.addEventListener('visibilitychange', refresh);
};
