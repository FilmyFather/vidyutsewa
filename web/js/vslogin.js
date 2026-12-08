/* VidyutSewa - Telegram OTP login and sync across devices.
   The mobile number is linked once in @VidyutSewa_bot on Telegram; the login OTP arrives there.
   After login the app keeps its data (applications, bills, notes, settings) and the application PDFs in the
   cloud copy so a second phone or the Windows app shows the same data. Free, no SMS. */
(function () {
  var BASE = 'https://filmyfatherspay.vercel.app/api/vidyutsewa';
  var BOT = 'https://t.me/VidyutSewa_bot';
  var L = window.VSLogin = {};
  var t = function (s) { return window.I18N ? I18N.t(s) : s; };
  var esc = function (s) { return UI._h.esc(s); };
  var S = function () { return VS.state; };
  var toast = function (m, ms) { UI.toast(m, ms); };
  var ui = { mobile: '', code: '', step: 'mobile', busy: false, msg: '', conflict: null };
  var NEVER_SYNC = ['pinHash', 'lock', 'bio'];
  var STATE_LIMIT = 240000;

  function deviceId() {
    if (!S().cuDevice) { S().cuDevice = 'vs' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); VS.save(); }
    return S().cuDevice;
  }
  async function api(path, body) {
    var r = await Native.call('http', { url: BASE + path, method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    if (!r || !r.body) throw new Error(t('Network Error. Check Internet And Try Again.'));
    var j; try { j = JSON.parse(r.body); } catch (e) { throw new Error(t('Server Error. Try Again.')); }
    if (r.status >= 500 && !j.reason) throw new Error(t('Server Error. Try Again.'));
    return j;
  }
  var REASONS = {
    bot_not_started: 'Open The Telegram Bot First: Tap Start And Send This Mobile Number. Then Try Again.',
    wait_a_minute: 'Wait One Minute Before Asking For A New OTP.',
    rate_limited: 'Too Many OTP Requests Today. Try Tomorrow.',
    telegram_failed: 'Telegram Could Not Deliver The OTP. Try Again.',
    wrong_code: 'Wrong OTP. Check And Try Again.',
    expired: 'OTP Expired. Ask For A New One.',
    too_many_attempts: 'Too Many Wrong Tries. Ask For A New OTP Later.',
    invalid_mobile: 'Enter A Valid 10-Digit Mobile Number.',
    invalid_input: 'Enter The 6-Digit OTP.',
    auth: 'Login Expired. Login Again.',
    state_too_large: 'Data Is Too Large To Sync.',
    internal: 'Server Error. Try Again Later.',
    not_configured: 'Sync Server Is Not Ready.'
  };
  function reasonText(r) { return t(REASONS[(r && r.reason) || ''] || 'Something Went Wrong. Try Again.'); }
  function sy() { return S().sync || null; }
  function busy(v) { ui.busy = v; UI.render(true); }

  L.isLoggedIn = function () { return !!(sy() && sy().token); };

  // ---------- screen ----------
  function fmtAt(ts) { if (!ts) return '-'; var d = new Date(ts); return d.toLocaleDateString() + ' ' + d.toLocaleTimeString().slice(0, 5); }
  UI.screens.vslogin = function () {
    var s = sy(), body = '';
    body += '<div class="card" style="text-align:center"><div class="acc" style="font-weight:700">' + icon('lock', 18) + ' ' + t('Telegram Login And Sync') + '</div>' +
      '<div class="small muted" style="margin-top:6px">' + t('Login With A Telegram OTP And Keep Your Applications, Bills And PDFs On Every Device.') + '</div></div>';
    if (ui.msg) body += '<div class="warn">' + icon('alert', 16) + '<div>' + esc(ui.msg) + '</div></div>';
    if (s && s.token) {
      body += '<div class="card"><div class="row between"><b>' + t('Logged In') + '</b><span class="chip c-g">' + esc(s.mobile) + '</span></div>' +
        '<div class="tiny muted" style="margin-top:6px">' + t('Last Synced') + ': ' + esc(fmtAt(s.lastAt)) + '</div></div>';
      if (ui.conflict) {
        body += '<div class="warn">' + icon('alert', 16) + '<div><b>' + t('Cloud Has Different Data') + '</b><br>' + t('Cloud Copy') + ': ' + esc(fmtAt(ui.conflict.updated_at)) + '<br>' + t('Choose Which Copy To Keep.') + '</div></div>' +
          '<div class="btns2"><button class="btn pri" onclick="VSLogin.resolve(\'device\')">' + icon('upload', 16) + t('Keep This Device') + '</button>' +
          '<button class="btn ghost" onclick="VSLogin.resolve(\'cloud\')">' + icon('download', 16) + t('Use Cloud Copy') + '</button></div>';
      } else {
        body += '<button class="btn pri" onclick="VSLogin.sync()" ' + (ui.busy ? 'disabled' : '') + '>' + (ui.busy ? '<span class="spin"></span>' : icon('refresh', 17)) + t('Sync Now') + '</button>';
        body += '<div class="btns2" style="margin-top:8px"><button class="btn ghost sm" onclick="VSLogin.up()" ' + (ui.busy ? 'disabled' : '') + '>' + icon('upload', 14) + t('Upload To Cloud') + '</button>' +
          '<button class="btn ghost sm" onclick="VSLogin.down()" ' + (ui.busy ? 'disabled' : '') + '>' + icon('download', 14) + t('Download From Cloud') + '</button></div>';
      }
      body += '<button class="btn ghost" style="margin-top:10px" onclick="VSLogin.logout()">' + t('Logout') + '</button>';
    } else {
      body += '<div class="card"><div class="field"><label>' + t('Mobile Number (10 Digits)') + '</label><input class="inp mono" data-v="mobile" inputmode="numeric" maxlength="10" value="' + esc(ui.mobile) + '" ' + (ui.step === 'otp' ? 'readonly' : '') + '></div>';
      if (ui.step === 'otp') {
        body += '<div class="field"><label>' + t('OTP From Telegram') + '</label><input class="inp mono" data-v="code" inputmode="numeric" maxlength="6" value="' + esc(ui.code) + '" autocomplete="one-time-code"></div>' +
          '<button class="btn pri" onclick="VSLogin.verify()" ' + (ui.busy ? 'disabled' : '') + '>' + (ui.busy ? '<span class="spin"></span>' : icon('check', 17)) + t('Verify And Login') + '</button>' +
          '<button class="btn ghost" style="margin-top:8px" onclick="VSLogin.send()" ' + (ui.busy ? 'disabled' : '') + '>' + t('Send OTP Again') + '</button>' +
          '<button class="btn ghost" style="margin-top:8px" onclick="VSLogin.changeNumber()">' + t('Change Number') + '</button>';
      } else {
        body += '<button class="btn pri" onclick="VSLogin.send()" ' + (ui.busy ? 'disabled' : '') + '>' + (ui.busy ? '<span class="spin"></span>' : icon('ext', 17)) + t('Send OTP On Telegram') + '</button>';
      }
      body += '</div><div class="card"><b class="small">' + t('First Time?') + '</b><div class="tiny muted" style="margin:6px 0">' + t('Open The Bot On Telegram, Tap Start And Send The Same Mobile Number. After That The OTP Comes There.') + '</div>' +
        '<button class="btn ghost" onclick="VSLogin.bot()">' + icon('ext', 16) + t('Open Telegram Bot') + '</button></div>';
    }
    return UI._h.page('<header class="hdr"><button class="iconbtn" onclick="UI.back()" aria-label="' + t('Back') + '">' + icon('back', 22) + '</button><div class="t"><h1>' + t('Login And Sync') + '</h1><div class="s">' + t('Telegram OTP') + '</div></div></header>', body, false);
  };
  function readForm() {
    var m = document.querySelector('[data-v="mobile"]'), c = document.querySelector('[data-v="code"]');
    if (m) ui.mobile = m.value.replace(/\D/g, '').slice(0, 10);
    if (c) ui.code = c.value.replace(/\D/g, '').slice(0, 6);
  }
  L.open = function () { ui.msg = ''; ui.conflict = null; UI.go('vslogin'); };
  L.bot = function () { Native.call('openExternal', { url: BOT }).catch(function () {}); };
  L.changeNumber = function () { ui.step = 'mobile'; ui.code = ''; ui.msg = ''; UI.render(true); };

  // ---------- login ----------
  L.send = async function () {
    readForm();
    if (!/^[6-9]\d{9}$/.test(ui.mobile)) { ui.msg = t(REASONS.invalid_mobile); return UI.render(true); }
    busy(true);
    try {
      var r = await api('/otp/send', { mobile: ui.mobile });
      if (r && r.ok) { ui.step = 'otp'; ui.msg = ''; toast(t('OTP Sent On Telegram'), 2500); }
      else ui.msg = reasonText(r);
    } catch (e) { ui.msg = e.message; }
    busy(false);
  };
  L.verify = async function () {
    readForm();
    if (ui.code.length !== 6) { ui.msg = t(REASONS.invalid_input); return UI.render(true); }
    busy(true);
    try {
      var r = await api('/otp/verify', { mobile: ui.mobile, code: ui.code, device_id: deviceId() });
      if (r && r.ok && r.token) {
        S().sync = { token: r.token, mobile: r.mobile || ui.mobile, version: 0, lastAt: 0, docs: {} }; VS.save(true);
        ui.step = 'mobile'; ui.code = ''; ui.msg = '';
        busy(false);
        toast(t('Logged In'), 2000);
        return L.sync();
      }
      ui.msg = reasonText(r);
    } catch (e) { ui.msg = e.message; }
    busy(false);
  };
  L.logout = async function () {
    var s = sy();
    try { if (s && s.token) await api('/logout', { token: s.token }); } catch (e) {}
    delete S().sync; VS.save(true); ui.msg = ''; ui.conflict = null; ui.step = 'mobile'; UI.render(true);
    toast(t('Logged Out'), 2000);
  };

  // ---------- sync ----------
  function snapshot() {
    var st = JSON.parse(JSON.stringify(S()));
    delete st.sync; delete st.cuAccess; delete st.cuDevice; delete st.billJobs;
    NEVER_SYNC.forEach(function (k) { delete st.settings[k]; });
    st.activity = (st.activity || []).slice(0, 30);
    if (JSON.stringify(st).length > STATE_LIMIT) { st.activity = []; st.notes = (st.notes || []).slice(0, 50); }
    return st;
  }
  function isEmptyLocal() { var s = S(); return !(s.apps && s.apps.length) && !(s.bills && s.bills.length) && !(s.notes && s.notes.length); }
  function applyCloud(cloud) {
    var s = S(), keep = {}; NEVER_SYNC.forEach(function (k) { keep[k] = s.settings[k]; });
    var keepSync = s.sync, keepDev = s.cuDevice;
    ['apps', 'bills', 'billReceipts', 'notes', 'activity'].forEach(function (k) { if (cloud[k]) s[k] = cloud[k]; });
    if (cloud.settings) { Object.keys(cloud.settings).forEach(function (k) { if (NEVER_SYNC.indexOf(k) < 0) s.settings[k] = cloud.settings[k]; }); }
    NEVER_SYNC.forEach(function (k) { s.settings[k] = keep[k]; });
    s.sync = keepSync; s.cuDevice = keepDev;
  }
  async function push(base) {
    var s = sy();
    var r = await api('/sync/push', { token: s.token, state: snapshot(), device_id: deviceId(), base_version: base });
    return r;
  }
  async function docsUp() {
    var s = sy(), apps = S().apps || [], n = 0; s.docs = s.docs || {};
    for (var i = 0; i < apps.length; i++) {
      var a = apps[i], slots = (VS.docSlots ? VS.docSlots(a) : []);
      for (var j = 0; j < slots.length; j++) {
        var key = a.id + ':' + slots[j];
        var d = await Native.call('readDoc', { id: a.id, slot: slots[j] }).catch(function () { return null; });
        if (!d || !d.b64) continue;
        var size = Math.round(d.b64.length * 3 / 4);
        if (size > 1400000 || s.docs[key] === size) continue;
        var r = await api('/docs/put', { token: s.token, app_id: a.id, doc_id: slots[j], filename: d.name || (slots[j] + '.pdf'), mime: 'application/pdf', data_b64: d.b64 }).catch(function () { return null; });
        if (r && r.ok) { s.docs[key] = size; n++; } else if (r && r.reason === 'too_many_docs') break;
      }
    }
    return n;
  }
  async function docsDown() {
    var s = sy(), n = 0;
    var r = await api('/docs/list', { token: s.token }).catch(function () { return null; });
    if (!r || !r.ok) return 0;
    s.docs = s.docs || {};
    for (var i = 0; i < r.docs.length; i++) {
      var x = r.docs[i];
      if (!VS.findApp || !VS.findApp(x.app_id)) continue;
      var have = await Native.call('readDoc', { id: x.app_id, slot: x.doc_id }).catch(function () { return null; });
      if (have && have.b64) continue;
      var g = await api('/docs/get', { token: s.token, app_id: x.app_id, doc_id: x.doc_id }).catch(function () { return null; });
      if (g && g.ok && g.data_b64) { await Native.call('saveDoc', { id: x.app_id, slot: x.doc_id, name: g.filename || (x.doc_id + '.pdf'), b64: g.data_b64 }).catch(function () {}); s.docs[x.app_id + ':' + x.doc_id] = g.size; n++; }
    }
    return n;
  }
  function done(version, extra) {
    var s = sy(); s.version = version; s.lastAt = Date.now(); VS.save(true); VS.changed();
    ui.conflict = null; ui.msg = ''; busy(false);
    toast(t('Sync Done') + (extra ? ' (' + extra + ')' : ''), 2500);
  }
  function fail(e, r) { ui.msg = e ? e.message : reasonText(r); if (r && r.reason === 'auth') { delete S().sync; VS.save(true); } busy(false); }

  L.sync = async function () {
    var s = sy(); if (!s || !s.token) return;
    busy(true);
    try {
      var r = await api('/sync/pull', { token: s.token });
      if (!r || !r.ok) return fail(null, r);
      if (!r.state || !r.version) { var p = await push(0); if (!p.ok) return fail(null, p); var n = await docsUp(); return done(p.version, n ? n + ' PDF' : ''); }
      if (isEmptyLocal()) { applyCloud(r.state); var d = await docsDown(); return done(r.version, d ? d + ' PDF' : ''); }
      if (r.version === s.version) { var p2 = await push(r.version); if (!p2.ok) return fail(null, p2); var n2 = await docsUp(); return done(p2.version, n2 ? n2 + ' PDF' : ''); }
      ui.conflict = { version: r.version, state: r.state, updated_at: r.updated_at }; busy(false);
    } catch (e) { fail(e); }
  };
  L.resolve = async function (which) {
    var c = ui.conflict, s = sy(); if (!c || !s) return;
    busy(true);
    try {
      if (which === 'cloud') { applyCloud(c.state); var d = await docsDown(); return done(c.version, d ? d + ' PDF' : ''); }
      var p = await push(c.version); if (!p.ok) return fail(null, p);
      var n = await docsUp(); done(p.version, n ? n + ' PDF' : '');
    } catch (e) { fail(e); }
  };
  L.up = async function () {
    var s = sy(); if (!s) return; busy(true);
    try {
      var r = await api('/sync/pull', { token: s.token }); if (!r || !r.ok) return fail(null, r);
      var p = await push(r.version || 0); if (!p.ok) return fail(null, p);
      var n = await docsUp(); done(p.version, n ? n + ' PDF' : '');
    } catch (e) { fail(e); }
  };
  L.down = async function () {
    var s = sy(); if (!s) return; busy(true);
    try {
      var r = await api('/sync/pull', { token: s.token }); if (!r || !r.ok) return fail(null, r);
      if (!r.state) { ui.msg = t('Nothing In Cloud Yet. Upload First.'); return busy(false); }
      applyCloud(r.state); var d = await docsDown(); done(r.version, d ? d + ' PDF' : '');
    } catch (e) { fail(e); }
  };
})();
