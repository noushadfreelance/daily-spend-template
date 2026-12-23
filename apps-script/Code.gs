// Daily Spend - private backend (Google Apps Script). Settings are in Config.gs.
// Deploy as: Execute as "Me", Who has access "Anyone". Every request below needs a valid sign-in.
// Roles are decided here, never by the phone:
//   owner  = the one account in Config.gs. Sees and changes everything.
//   friend = an email the owner has linked to a friend's name. Gets only that friend's own splits,
//            and can only add requests to a separate queue file. Nothing a friend sends touches live data.
// Functions ending in _ cannot be called from a web page.

// ---------- Web entry points ----------

function doGet() {
  const url = /^https:\/\//.test(CONFIG.PWA_URL) ? CONFIG.PWA_URL : '';
  const body = url
    ? '<a href="' + escape_(url) + '" target="_top" style="display:inline-block;background:#0F4C4A;color:#fff;padding:14px 20px;border-radius:12px;text-decoration:none;font-weight:700">Open ' + escape_(CONFIG.APP_NAME) + '</a>'
    : 'The backend is running. Open the app from its own address.';
  return HtmlService.createHtmlOutput('<div style="font:16px sans-serif;padding:24px">' + body + '</div>')
    .setTitle(CONFIG.APP_NAME)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function doPost(e) {
  let out;
  try {
    let q;
    try { q = JSON.parse(e.postData.contents); } catch (x) { throw fail_('BAD', 'Bad request.'); }
    out = route_(q || {});
    out.ok = true;
  } catch (err) {
    if (!err.code) console.error(err.stack || err);
    out = { ok: false, code: err.code || 'SERVER', message: err.message || 'Server error' };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function route_(q) {
  switch (q.action) {
    // Open to anyone
    case 'hello': return { mode: mode_() };
    case 'requestCode': return requestCode_(q.email);
    case 'verifyCode': return verifyCode_(q.email, q.code);
    case 'password': return password_(q.password);
    // Any signed-in person
    case 'logout': endSession_(q.token); return {};
    case 'logoutAll': endAll_(session_(q.token).who); return {};
    case 'load': { const s = session_(q.token); return with_(s, s.role === 'owner' ? ownerLoad_() : friendLoad_(s)); }
    // Owner only
    case 'save': { const s = need_(q.token, 'owner'); return with_(s, saveData_(q.json, q.ts, q.base)); }
    case 'decide': { const s = need_(q.token, 'owner'); return with_(s, decide_(q.id, q.approve === true)); }
    case 'where': { const s = need_(q.token, 'owner'); return with_(s, where_()); }
    // Friend only
    case 'addSplit': { const s = need_(q.token, 'friend'); addSplit_(s, q); return with_(s, friendLoad_(s)); }
    case 'addPayment': { const s = need_(q.token, 'friend'); addPayment_(s, q); return with_(s, friendLoad_(s)); }
    case 'withdraw': { const s = need_(q.token, 'friend'); withdraw_(s, q.id); return with_(s, friendLoad_(s)); }
  }
  throw fail_('BAD', 'Unknown request.');
}

// ---------- Small helpers ----------

function fail_(code, message) { const e = new Error(message); e.code = code; return e; }
function props_() { return PropertiesService.getScriptProperties(); }
function getJson_(key, fallback) { try { return JSON.parse(props_().getProperty(key)) || fallback; } catch (e) { return fallback; } }
function setJson_(key, v) { props_().setProperty(key, JSON.stringify(v)); }
function with_(s, out) { out.role = s.role; out.exp = s.exp; return out; }
function round_(n) { return Math.round(n * 100) / 100; }
function escape_(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

function locked_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function mode_() {
  if (CONFIG.AUTH_MODE !== 'otp' && CONFIG.AUTH_MODE !== 'password') throw fail_('SETUP', "AUTH_MODE in Config.gs must be 'otp' or 'password'.");
  return CONFIG.AUTH_MODE;
}

function clean_(email) { return String(email || '').trim().toLowerCase(); }
function ownerEmail_() { return clean_(CONFIG.ALLOWED_EMAIL || Session.getEffectiveUser().getEmail()); }

function secret_() {
  let s = props_().getProperty('SECRET');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); props_().setProperty('SECRET', s); }
  return s;
}

function hash_(label, text) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(label + '|' + text, secret_(), Utilities.Charset.UTF_8));
}

// ---------- Sign in ----------

// Who this email belongs to: 'owner', 'friend' or ''
function roleOf_(email) {
  if (!email) return '';
  if (email === ownerEmail_()) return mode_() === 'otp' ? 'owner' : '';
  return links_(loadData_(), email).length ? 'friend' : '';
}

function requestCode_(email) {
  // The reply is the same for every address, so nobody can find out who has access
  const reply = { message: 'If this address has access, a code is on its way.' };
  const to = clean_(email);
  if (to.length > 120 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to) || !roleOf_(to)) return reply;

  return locked_(function () {
    const now = Date.now(), key = 'OTP_' + hash_('email', to);
    const o = getJson_(key, { sent: [] });
    o.sent = o.sent.filter(function (t) { return now - t < 3600000; });
    if (o.sent.length >= CONFIG.OTP_MAX_PER_HOUR || (o.sent.length && now - o.sent[o.sent.length - 1] < CONFIG.OTP_WAIT_SECONDS * 1000)) return reply;

    const code = newCode_();
    MailApp.sendEmail({
      to: to,
      subject: code + ' is your ' + CONFIG.APP_NAME + ' code',
      body: 'Your sign-in code is ' + code + '\n\nIt works once and expires in ' + CONFIG.OTP_MINUTES + ' minutes.\nIf you did not ask for it, ignore this email and do not share the code.',
      name: CONFIG.APP_NAME
    });
    o.sent.push(now);
    setJson_(key, { sent: o.sent, h: hash_('otp', to + '|' + code), exp: now + CONFIG.OTP_MINUTES * 60000, tries: 0 });
    return reply;
  });
}

function newCode_() {
  const b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid());
  let n = 0;
  for (let i = 0; i < 6; i++) n = n * 256 + (b[i] & 255);
  return ('000000' + (n % 1000000)).slice(-6);
}

function verifyCode_(email, code) {
  const wrong = fail_('DENIED', 'That code is wrong or has expired.');
  const who = clean_(email);
  const role = roleOf_(who);
  if (!role) throw wrong;
  return locked_(function () {
    const key = 'OTP_' + hash_('email', who), o = getJson_(key, null);
    if (!o || !o.h || Date.now() > o.exp || o.tries >= CONFIG.OTP_MAX_TRIES) throw wrong;
    if (hash_('otp', who + '|' + String(code || '').trim()) !== o.h) { o.tries++; setJson_(key, o); throw wrong; }
    setJson_(key, { sent: o.sent });
    return newSession_(role, role === 'owner' ? 'owner' : who);
  });
}

function password_(pw) {
  if (mode_() !== 'password') throw fail_('BAD', 'Password sign-in is turned off.');
  return locked_(function () {
    const saved = props_().getProperty('PASSWORD_HASH');
    if (!saved) throw fail_('SETUP', 'No password is set yet. See AUTH_MODE in Config.gs.');
    const now = Date.now();
    let t = getJson_('PASSWORD_TRIES', { n: 0, until: 0 });
    if (t.until > now) throw fail_('DENIED', 'Too many tries. Wait ' + Math.ceil((t.until - now) / 60000) + ' minutes.');
    if (hash_('pw', String(pw || '')) !== saved) {
      t = { n: t.n + 1, until: 0 };
      if (t.n >= CONFIG.PASSWORD_MAX_TRIES) t = { n: 0, until: now + CONFIG.LOCK_MINUTES * 60000 };
      setJson_('PASSWORD_TRIES', t);
      throw fail_('DENIED', 'Wrong password.');
    }
    props_().deleteProperty('PASSWORD_TRIES');
    return newSession_('owner', 'owner');
  });
}

// ---------- Sessions (one property per device; only a hash of each token is stored) ----------

// Changes when the owner's sign-in method, email or password changes, which ends the owner's older sessions
function stamp_() {
  const m = mode_();
  return hash_('stamp', m + '|' + (m === 'otp' ? ownerEmail_() : props_().getProperty('PASSWORD_HASH') || '')).slice(0, 12);
}

function allSessions_() {
  const all = props_().getProperties(), out = [];
  Object.keys(all).forEach(function (k) {
    if (k.indexOf('S_') !== 0) return;
    try { const s = JSON.parse(all[k]); s.key = k; out.push(s); } catch (e) { props_().deleteProperty(k); }
  });
  return out;
}

function newSession_(role, who) {
  const token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''), now = Date.now();
  const exp = now + CONFIG.SESSION_DAYS * 86400000;
  // Clear expired sessions, then the oldest ones of this person beyond the device limit
  const mine = allSessions_().filter(function (s) {
    if (s.exp < now) { props_().deleteProperty(s.key); return false; }
    return s.who === who;
  }).sort(function (a, b) { return b.exp - a.exp; });
  mine.slice(Math.max(0, CONFIG.MAX_DEVICES - 1)).forEach(function (s) { props_().deleteProperty(s.key); });
  setJson_('S_' + hash_('session', token), { role: role, who: who, exp: exp, st: role === 'owner' ? stamp_() : '' });
  return { token: token, exp: exp, role: role };
}

function session_(token) {
  const none = fail_('AUTH', 'Please sign in again.');
  if (typeof token !== 'string' || token.length !== 64) throw none;
  const key = 'S_' + hash_('session', token), now = Date.now();
  const s = getJson_(key, null);
  if (!s || !(s.exp > now)) throw none;
  if (s.role === 'owner' ? s.st !== stamp_() : s.role !== 'friend') throw none;
  const full = CONFIG.SESSION_DAYS * 86400000;
  if (s.exp - now < full - 86400000) { s.exp = now + full; setJson_(key, s); } // extended at most once a day
  return s;
}

function need_(token, role) {
  const s = session_(token);
  if (s.role !== role) throw fail_('DENIED', 'You do not have access to this.');
  return s;
}

function endSession_(token) { if (typeof token === 'string') props_().deleteProperty('S_' + hash_('session', token)); }
function endAll_(who) { allSessions_().forEach(function (s) { if (!who || s.who === who) props_().deleteProperty(s.key); }); }

// ---------- Data in Google Drive ----------

// Newest file with this name that is not in the Trash
function newest_(name) {
  const it = DriveApp.getFilesByName(name);
  let best = null;
  while (it.hasNext()) {
    const f = it.next();
    if (f.isTrashed()) continue;
    if (!best || f.getLastUpdated() > best.getLastUpdated()) best = f;
  }
  return best;
}

function text_(file) { return file.getBlob().getDataAsString('UTF-8').replace(/^\uFEFF/, ''); }

// The live data file. Once found it is remembered by ID, so a second file with the same name can never take over.
function findData_() {
  const id = CONFIG.DATA_FILE_ID || props_().getProperty('DATA_ID');
  if (!id) {
    const f = newest_(CONFIG.DATA_FILE);
    if (f) props_().setProperty('DATA_ID', f.getId());
    return f;
  }
  let f = null;
  try { f = DriveApp.getFileById(id); } catch (e) { /* reported below */ }
  if (!f || f.isTrashed()) throw fail_('DATA', 'The data file (ID ' + id + ') is missing or in the Trash. Restore it, or set DATA_FILE_ID in Config.gs.');
  return f;
}

function getFile_() {
  const f = findData_();
  if (f) return f;
  if (!CONFIG.CREATE_IF_MISSING) throw fail_('DATA', 'No data file found. Set DATA_FILE_ID in Config.gs.');
  const n = DriveApp.createFile(CONFIG.DATA_FILE, JSON.stringify({ json: '', ts: 0 }));
  props_().setProperty('DATA_ID', n.getId());
  return n;
}

// The separate file for friends' requests, kept in the same folder as the data file
function queueFile_() {
  const id = props_().getProperty('QUEUE_ID');
  if (id) {
    let f = null;
    try { f = DriveApp.getFileById(id); } catch (e) { /* made again below */ }
    if (f && !f.isTrashed()) return f;
  }
  const n = DriveApp.createFile(CONFIG.REQUESTS_FILE, JSON.stringify({ last: 0, items: [] }));
  const p = getFile_().getParents();
  if (p.hasNext()) n.moveTo(p.next());
  props_().setProperty('QUEUE_ID', n.getId());
  return n;
}

function readQueue_() {
  let q = null;
  try { q = JSON.parse(text_(queueFile_())); } catch (e) { /* reported below */ }
  if (!q || !Array.isArray(q.items)) throw fail_('DATA', CONFIG.REQUESTS_FILE + ' is damaged and was left untouched.');
  return q;
}

function writeQueue_(q) {
  const old = Date.now() - CONFIG.KEEP_DECIDED_DAYS * 86400000;
  q.items = q.items.filter(function (i) { return i.status === 'pending' || i.decided > old; });
  queueFile_().setContent(JSON.stringify(q));
}

// Turns the file text into { json, ts }. An empty file means "no data yet";
// anything unreadable throws, so it can never be mistaken for "no data".
function parse_(text) {
  const damaged = fail_('DATA', CONFIG.DATA_FILE + ' is damaged and was left untouched.');
  if (!text.trim()) return { json: '', ts: 0 };
  let d;
  try { d = JSON.parse(text); } catch (e) { throw damaged; }
  if (d && typeof d.json === 'string') {
    if (d.json) { try { JSON.parse(d.json); } catch (e) { throw damaged; } }
    return { json: d.json, ts: Number(d.ts) || 0, saved: Number(d.saved) || Number(d.ts) || 0 };
  }
  // Also accept a file that holds the data directly, without the { json, ts } wrapper
  if (d && (Array.isArray(d.menus) || Array.isArray(d.entries))) return { json: JSON.stringify(d), ts: Number(d.ts) || 0 };
  throw fail_('DATA', CONFIG.DATA_FILE + ' is not a Daily Spend data file.');
}

function counts_(json) {
  const r = json ? JSON.parse(json) : {};
  const menus = Array.isArray(r.menus) ? r.menus : [{ name: 'Spends', data: r }];
  return menus.map(function (m) {
    const d = (m && m.data) || {};
    return { name: (m && m.name) || 'Menu', entries: (d.entries || []).length, friends: (d.friends || []).length };
  });
}

function hasData_(json) { return counts_(json).some(function (c) { return c.entries || c.friends; }); }

function loadData_() { return parse_(text_(getFile_())); }

function writeData_(root, saved) {
  getFile_().setContent(JSON.stringify({ json: JSON.stringify(root), ts: root.ts, saved: saved }));
}

function ownerLoad_() {
  const d = loadData_(), root = d.json ? JSON.parse(d.json) : { menus: [] };
  const pending = readQueue_().items.filter(function (i) { return i.status === 'pending'; }).map(function (i) {
    const l = links_(root, i.email).filter(function (x) { return x.menu.id === i.menu; })[0];
    return Object.assign({}, i, { name: l ? l.name : '' });
  });
  return { json: d.json, ts: d.ts, saved: d.saved || d.ts, pending: pending };
}

// base = the version this device last had. Anything approved since then is put back in if this copy lacks it,
// so an older phone can never wipe out an approval.
function saveData_(json, ts, base) {
  let root = null;
  try { root = JSON.parse(json); } catch (e) { /* handled below */ }
  if (!root || !Array.isArray(root.menus)) throw fail_('BAD', 'Nothing was saved: the data was not valid.');
  return locked_(function () {
    const now = loadData_(); // throws if the stored file is damaged
    if (!hasData_(json) && hasData_(now.json)) throw fail_('DATA', 'Blocked: an empty copy tried to replace your saved spends.');
    let changed = false;
    readQueue_().items.forEach(function (i) {
      if (i.status === 'approved' && i.decided > (Number(base) || 0) && merge_(root, i)) changed = true;
    });
    ts = Number(ts) || Date.now();
    if (ts <= now.ts) { ts = now.ts + 1; changed = true; }
    root.ts = ts;
    writeData_(root, ts);
    return changed ? { ts: ts, json: JSON.stringify(root) } : { ts: ts };
  });
}

function where_() {
  const f = getFile_(), q = queueFile_(), p = f.getParents();
  return {
    data: { name: f.getName(), id: f.getId(), url: f.getUrl(), folder: p.hasNext() ? p.next().getName() : 'My Drive' },
    requests: { name: q.getName(), id: q.getId(), url: q.getUrl() }
  };
}

// ---------- Splits (same rules as the app) ----------

// The friend names this email is linked to: [{ menu, name }]
function links_(data, email) {
  const root = data && typeof data.json === 'string' ? (data.json ? JSON.parse(data.json) : {}) : data;
  const out = [];
  ((root && root.menus) || []).forEach(function (m) {
    const d = (m && m.data) || {}, em = d.emails || {};
    (d.friends || []).some(function (n) {
      if (!Object.prototype.hasOwnProperty.call(em, n) || clean_(em[n]) !== email) return false;
      out.push({ menu: m, name: n });
      return true;
    });
  });
  return out;
}

function share_(e, n) {
  const fr = e.fr || [];
  if (fr.indexOf(n) < 0) return 0;
  if (e.ow || e.cat === 'Lent to friend') return e.amt / fr.length;
  return e.split > 1 ? e.amt / (fr.length + 1) : 0;
}

function pays_(e, n) {
  const p = (e.pay || {})[n];
  if (Array.isArray(p)) return p;
  return (e.paid || []).indexOf(n) >= 0 ? [{ a: share_(e, n), d: (e.paidOn || {})[n] || '', n: '' }] : [];
}

function left_(e, n) { return Math.max(0, share_(e, n) - pays_(e, n).reduce(function (s, p) { return s + p.a; }, 0)); }

function visible_(e, n) { return (share_(e, n) > 0 || (e.ow && !(e.amt > 0) && (e.fr || []).indexOf(n) >= 0)) && (e.hid || []).indexOf(n) < 0; }

// What a friend receives. Built field by field: no totals, no other people, no other spends.
function friendLoad_(s) {
  const d = loadData_(), links = links_(d, s.who);
  if (!links.length) throw fail_('AUTH', 'Your access has ended.');
  return {
    owner: CONFIG.OWNER_NAME,
    groups: links.map(function (l) {
      return {
        id: l.menu.id, cur: l.menu.cur, name: l.name,
        balance: round_((l.menu.data.entries || []).filter(function (e) { return visible_(e, l.name); })
          .reduce(function (t, e) { return t + (e.ow ? -left_(e, l.name) : left_(e, l.name)); }, 0)), // above 0 = the friend owes
        splits: (l.menu.data.entries || []).filter(function (e) { return visible_(e, l.name); }).map(function (e) {
          return {
            id: e.id, date: e.date, cat: e.cat, note: e.note || '',
            dir: e.ow ? 'theyOwe' : 'iOwe', // seen from the friend's side
            share: round_(share_(e, l.name)), left: round_(left_(e, l.name)),
            pays: pays_(e, l.name).map(function (p) { return { a: p.a, d: p.d || '' }; })
          };
        })
      };
    }),
    requests: readQueue_().items.filter(function (i) { return i.email === s.who && i.status !== 'approved'; }).map(function (i) {
      const o = Object.assign({}, i); delete o.email; return o;
    })
  };
}

// ---------- Friends' requests ----------

const CATS_ = ['Food', 'Transport', 'Entertainment', 'Super Market', 'Rent', 'Other'];

function amount_(v) {
  const a = round_(Number(v));
  if (!(a > 0) || a > 10000000) throw fail_('BAD', 'Enter a valid amount.');
  return a;
}
function date_(v) {
  if (!/^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v || '')) throw fail_('BAD', 'Pick a valid date.');
  return v;
}
function note_(v) { return String(v || '').replace(/\s+/g, ' ').trim().slice(0, 100); }

function queueAdd_(s, make) {
  return locked_(function () {
    const root = JSON.parse(loadData_().json || '{}'), q = readQueue_(), links = links_(root, s.who);
    if (!links.length) throw fail_('AUTH', 'Your access has ended.');
    const mine = q.items.filter(function (i) { return i.email === s.who && i.status === 'pending'; });
    if (mine.length >= CONFIG.MAX_PENDING_PER_FRIEND) throw fail_('BAD', 'You have too many requests waiting. Try again after some are approved.');
    const item = make(root, links, mine);
    // The number becomes the spend's own id once approved
    q.last = item.id = Math.max(Date.now(), (q.last || 0) + 1);
    item.email = s.who; item.status = 'pending'; item.at = Date.now();
    q.items.push(item);
    writeQueue_(q);
  });
}

function addSplit_(s, q) {
  queueAdd_(s, function (root, links) {
    const l = links.filter(function (x) { return x.menu.id === q.menu; })[0];
    if (!l) throw fail_('BAD', 'Pick a currency.');
    if (['friend', 'owner'].indexOf(q.payer) < 0 || ['half', 'full'].indexOf(q.how) < 0) throw fail_('BAD', 'Say who paid and how it is split.');
    return {
      type: 'split', menu: l.menu.id, amt: amount_(q.amt), payer: q.payer, how: q.how,
      cat: CATS_.indexOf(q.cat) < 0 ? 'Other' : q.cat, note: note_(q.note), date: date_(q.date)
    };
  });
}

// A live or still-waiting split of this friend, by id
function findSplit_(links, waiting, id) {
  for (let i = 0; i < links.length; i++) {
    const e = (links[i].menu.data.entries || []).filter(function (x) { return x.id === id && visible_(x, links[i].name); })[0];
    if (e) return { menu: links[i].menu.id, left: left_(e, links[i].name) };
  }
  const w = waiting.filter(function (i) { return i.type === 'split' && i.id === id; })[0];
  if (w) { const e = entry_(w, 'x'); return { menu: w.menu, left: left_(e, 'x') }; }
  return null;
}

function addPayment_(s, q) {
  queueAdd_(s, function (root, links, mine) {
    const t = findSplit_(links, mine, Number(q.entry));
    if (!t) throw fail_('BAD', 'That split is no longer there.');
    const a = amount_(q.amt);
    const waiting = mine.reduce(function (n, i) { return n + (i.type === 'pay' && i.entry === Number(q.entry) ? i.amt : 0); }, 0);
    if (a > t.left - waiting + 0.011) throw fail_('BAD', 'That is more than what is left to settle.');
    return { type: 'pay', menu: t.menu, entry: Number(q.entry), amt: a, note: note_(q.note), date: date_(q.date) };
  });
}

function withdraw_(s, id) {
  locked_(function () {
    const q = readQueue_();
    const it = q.items.filter(function (i) { return i.id === Number(id) && i.email === s.who && i.status !== 'approved'; })[0];
    if (!it) throw fail_('BAD', 'That request was already handled.');
    q.items = q.items.filter(function (i) { return i !== it && !(it.type === 'split' && i.email === s.who && i.type === 'pay' && i.entry === it.id && i.status === 'pending'); });
    writeQueue_(q);
  });
}

// ---------- Approval: the only place a request becomes live data ----------

function entry_(i, name) {
  const e = { id: i.id, amt: i.amt, cat: i.cat, note: i.note, date: i.date, split: 1, fr: [name], paid: [], paidOn: {}, hid: [], pay: {} };
  if (i.payer === 'friend') { e.ow = true; if (i.how === 'half') e.amt = round_(i.amt / 2); }
  else if (i.how === 'half') e.split = 2;
  else { e.cat = 'Lent to friend'; e.note = i.note || i.cat; }
  return e;
}

// Adds one request to the data. Returns true if something changed; running it twice is harmless.
function merge_(root, i) {
  const l = links_(root, i.email).filter(function (x) { return x.menu.id === i.menu; })[0];
  if (!l) return false;
  const list = l.menu.data.entries = l.menu.data.entries || [];
  const e = list.filter(function (x) { return x.id === (i.type === 'split' ? i.id : i.entry); })[0];
  if (i.type === 'split') { if (e) return false; list.push(entry_(i, l.name)); return true; }
  if (!e || (e.fr || []).indexOf(l.name) < 0) return false;
  const p = pays_(e, l.name);
  if (p.some(function (x) { return x.q === i.id; })) return false;
  const a = Math.min(i.amt, round_(left_(e, l.name)));
  if (!(a > 0)) return false;
  e.pay = e.pay || {}; e.pay[l.name] = p.concat([{ a: a, d: i.date, n: i.note, q: i.id }]);
  e.paid = (e.paid || []).filter(function (x) { return x !== l.name; }); e.paidOn = e.paidOn || {}; delete e.paidOn[l.name];
  if (left_(e, l.name) <= 0.005) { e.paid.push(l.name); e.paidOn[l.name] = i.date; }
  return true;
}

function decide_(id, approve) {
  return locked_(function () {
    const q = readQueue_(), it = q.items.filter(function (i) { return i.id === Number(id) && i.status === 'pending'; })[0];
    if (!it) throw fail_('BAD', 'That request was already handled or withdrawn.');
    const d = loadData_(), when = Math.max(Date.now(), d.ts + 1);
    if (approve) {
      const root = JSON.parse(d.json || '{}');
      const l = links_(root, it.email).filter(function (x) { return x.menu.id === it.menu; })[0];
      if (!l) throw fail_('BAD', 'This friend no longer has access. You can only reject this.');
      if (it.type === 'pay') {
        if (q.items.some(function (i) { return i.type === 'split' && i.id === it.entry && i.status === 'pending'; })) throw fail_('BAD', 'Approve the split first, then its payment.');
        const e = (l.menu.data.entries || []).filter(function (x) { return x.id === it.entry; })[0];
        const done = e && pays_(e, l.name).some(function (p) { return p.q === it.id; });
        if (!e) throw fail_('BAD', 'The split for this payment no longer exists. You can only reject this.');
        if (!done && it.amt > left_(e, l.name) + 0.011) throw fail_('BAD', 'This is more than what is left on that split. You can only reject this.');
      }
      merge_(root, it);
      root.ts = when;
      writeData_(root, d.saved || d.ts);
    } else if (it.type === 'split') {
      q.items.forEach(function (i) { if (i.type === 'pay' && i.entry === it.id && i.email === it.email && i.status === 'pending') { i.status = 'rejected'; i.decided = when; } });
    }
    it.status = approve ? 'approved' : 'rejected';
    it.decided = when;
    writeQueue_(q);
    return {};
  });
}

// ---------- Run these from the editor ----------

// Stops a web visitor from triggering the editor-only functions
function ownerOnly_() {
  const me = Session.getActiveUser().getEmail();
  if (!me || me !== Session.getEffectiveUser().getEmail()) throw new Error('Run this from the Apps Script editor.');
}

// Run once after pasting the code, and after every change to Config.gs. Asks for permissions and reports what it found.
function setupCheck() {
  ownerOnly_();
  const m = mode_();
  const pw = props_().getProperty('NEW_PASSWORD');
  if (pw !== null) {
    if (pw.length < 10) throw new Error('NEW_PASSWORD must have at least 10 characters.');
    props_().setProperty('PASSWORD_HASH', hash_('pw', pw));
    props_().deleteProperty('NEW_PASSWORD');
    props_().deleteProperty('PASSWORD_TRIES');
    console.log('Password: saved. The typed copy was deleted.');
  }
  if (m === 'password' && !props_().getProperty('PASSWORD_HASH')) throw new Error('No password yet. Add NEW_PASSWORD in Script Properties, then run this again.');
  console.log('Sign-in: ' + (m === 'otp' ? 'email code to ' + ownerEmail_() + ' (' + MailApp.getRemainingDailyQuota() + ' emails left today)' : 'password'));
  props_().deleteProperty('SESSIONS'); // from the earlier version
  const text = parse_(text_(getFile_())), w = where_();
  console.log('Contents: ' + counts_(text.json).map(function (c) { return c.name + ' ' + c.entries + ' entries'; }).join(', '));
  console.log('YOUR DATA FILE: ' + w.data.name + '\n  Folder: ' + w.data.folder + '\n  ID: ' + w.data.id + '\n  Open: ' + w.data.url);
  console.log('Friends\' requests file: ' + w.requests.name + '\n  ID: ' + w.requests.id);
}

// Lost a phone? Run this to sign out every device, yours and your friends'.
function signOutEverywhere() {
  ownerOnly_();
  endAll_('');
  console.log('All devices are signed out.');
}
