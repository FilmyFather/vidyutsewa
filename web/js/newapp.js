/* VidyutSewa By Yuvraj v1.1.2 - NATIVE "New Application" (Change Of Name).
 * The official wss.mahadiscom.in pages run invisibly in a hidden session (see vsdrv.js); this file mirrors each step in native screens.
 * The person types captcha, OTPs and Aadhaar here; the app only hands them to the official page. Submit and payment happen only on a tap.
 * Nothing is stored except the (optional) login name + password in the device's secure storage, and the saved application itself. */
(function () {
  'use strict';
  var H = UI._h, t = H.t, esc = H.esc, page = H.page, hdrBack = H.hdrBack, P = window.VSParse, D = window.VSDocs, S = H.S;
  var LOGIN_URL = H.consts.LOGIN_URL, LANG_URL = 'https://wss.mahadiscom.in/wss/wss?uiActionName=getHome&Lang=English';
  var NEW_CONN_URL = 'https://wss.mahadiscom.in/wss/wss?uiActionName=getNewConnectionRequest&Lang=English';
  var PD_AMNESTY_URL = 'https://wss.mahadiscom.in/wss/wss?uiActionName=getPDAmnestyGuestUserDetailsLink&Lang=English';
  var CONTACT_UPDATE_URL = 'https://pro.mahadiscom.in/ConsumerInfo/consumer.jsp';
  var NA = null, NAUI = window.NAUI = {};
  var root = function () { return document.getElementById('root'); };
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function toast(m, ms) { UI.toast(m, ms); }
  function ic(n, s, x) { return window.icon(n, s, x); }

  /* ---------- the hidden official session ---------- */
  var Drv = {
    seq: function () { return Native.call('drvSeq').then(function (r) { return { seq: (r && r.seq) | 0, start: (r && r.start) | 0 }; }); },
    load: function (url) { return Native.call('drvLoad', { url: url }); },
    ev: function (expr, ms) { return Native.call('drvEval', { script: expr, timeout: ms || 20000 }); },
    d: function (fn) { var a = [].slice.call(arguments, 1).map(function (x) { return JSON.stringify(x === undefined ? null : x); }).join(','); return Drv.ev('__vsd.' + fn + '(' + a + ')'); },
    // a page that starts loading after the action counts as a navigation; if nothing starts within `quick` ms it was an in-page (ajax) action
    waitNav: function (s, ms) { return Native.call('drvWaitNav', { seq: s.seq, start: s.start, ms: ms || 8000, quick: 1800 }); },
    msgs: function () { return Native.call('drvMsgs').then(function (r) { return (r && r.msgs) || []; }).catch(function () { return []; }); },
    show: function (title, copy) { return Native.call('drvShow', { title: title, copy: copy || [] }); },
    hide: function () { return Native.call('drvHide').catch(function () {}); },
    reset: function () { return Native.call('drvReset').catch(function () {}); }
  };
  NAUI.Drv = Drv;
  // run an action that may navigate; returns {r, navigated, msgs}
  async function act(label, fn, wait) {
    await Drv.msgs();
    var s = await Drv.seq(), r, err = '';
    try { r = await fn(); } catch (e) { err = e.message || String(e); }
    var nav = await Drv.waitNav(s, wait || 4500).catch(function () { return {}; });
    await sleep(nav && nav.navigated ? 350 : 700);
    var m = await Drv.msgs(); var pm = await Drv.ev('__vsd.drain()').catch(function () { return null; });
    var all = m.concat((pm && pm.msgs) || []).map(function (x) { return x.t; }).filter(Boolean);
    diag('act', label, !err && !(r && r.ok === false), (err || (r && r.err) || '') + (r && r.text ? 'clicked "' + r.text + '"' + (r.id ? ' #' + r.id : '') : '') + (all.length ? ' | msgs: ' + all.join(' / ') : ''));
    return { r: r, err: err, navigated: !!(nav && nav.navigated), msgs: all };
  }
  function redactAad(x) { return String(x == null ? '' : x).replace(/\d{4,}/g, function (m) { return '[' + m.length + ' digits]'; }); }
  function diag(kind, what, ok, detail) {
    if (!NA) return;
    if (NA.step === 'aadhaar' || kind === 'aadhaar') { what = redactAad(what); detail = redactAad(detail); }   // the Aadhaar step never logs a number, a mobile or an OTP
    NA.diag.push({ at: Date.now(), step: NA.step, kind: kind, what: what, ok: ok !== false, detail: String(detail || '').slice(0, (kind === 'state' || kind === 'result') ? 900 : 300) });
    if (NA.diag.length > 300) NA.diag.shift();
  }
  async function fillSite(label, spec, value, required) {
    var r = await Drv.d('fill', spec, value).catch(function (e) { return { ok: false, err: e.message }; });
    diag('field', label, r && r.ok, r && r.ok ? (r.matched ? (r.matched.label || r.matched.id) : '') : ((r && r.err) || 'failed') + ' tried: ' + (spec.any || []).join(','));
    if (r && !r.ok && required) NA.failed.push(label);
    return r;
  }
  function deltaLines(before, after) {
    var b = {}; String(before || '').split(/\n|\s{3,}/).forEach(function (x) { b[x.trim()] = 1; });
    return String(after || '').split(/\n|\s{3,}/).map(function (x) { return x.trim(); }).filter(function (x) { return x && !b[x]; });
  }
  async function snap() { return Drv.d('snap').catch(function () { return null; }); }

  /* ---------- field specs (label based: tolerant of the real ids) ---------- */
  var NOT_BOX = ['checkbox', 'radio', 'file', 'button', 'submit'];
  var SP = {
    user: { any: ['loginId', 'user name', 'username', 'login name', 'user id', 'login id'], tag: 'input', notType: ['password', 'checkbox', 'radio', 'button', 'submit'], editable: true },
    pass: { any: ['password'], type: 'password' },
    captcha: { any: ['txtInput', 'captcha', 'enter the code', 'security code', 'verification code'], tag: 'input', notType: ['password', 'checkbox', 'radio', 'button', 'submit'], editable: true },
    loginBtn: { ids: ['loginButton'], any: ['loginButton', 'generate otp', 'get otp', 'send otp', 'login', 'log in', 'sign in'], noNav: true, not: ['clear', 'loginbuttonotp', 'reset', 'cancel', 'register', 'forgot', 'new user'] },   // real page: button #loginButton ("Generate OTP"); the left-menu "Login" link (#leftnav_loginPage) must never match
    loginBtnOtp: { ids: ['loginButtonOTP'], any: ['loginButtonOTP', 'verify otp', 'validate otp', 'login', 'verify', 'submit'], noNav: true, last: true, not: ['clear', 'reset', 'cancel', 'register', 'forgot', 'new user', 'generate'] },
    loginOtp: { any: ['txtOTP', 'otp', 'one time'], tag: 'input', notType: NOT_BOX, editable: true },
    title: { tag: 'select', any: ['title', 'first name', 'salutation'], optHas: ['m/s', 'mrs', 'smt', 'mr'], not: ['reason', 'category'] },
    first: { tag: 'input', any: ['first name', 'firstname', 'fname', 'first'], notType: NOT_BOX, editable: true, not: ['old'] },
    middle: { tag: 'input', any: ['middle name', 'middlename', 'mname', 'middle'], notType: NOT_BOX, editable: true },
    last: { tag: 'input', any: ['last name', 'lastname', 'surname', 'lname'], notType: NOT_BOX, editable: true },
    full: { tag: 'input', any: ['consumer full name', 'full name', 'fullname'], notType: NOT_BOX },
    email: { tag: 'input', any: ['email id', 'emailid', 'email', 'e-mail'], notType: NOT_BOX, editable: true, not: ['otp', 'old'] },
    mobile: { tag: 'input', any: ['mobile number', 'mobile no', 'mobile', 'cell'], notType: NOT_BOX, editable: true, not: ['otp', 'old', 'aadhaar', 'aadhar'] },
    reason: { tag: 'select', any: ['select a reason', 'reason', 'purpose'], optHas: ['ownership', 'spelling', 'death', 'partition', 'correction', 'transfer'] },
    aadConsent: { ids: ['chkUIDAIConcent'], type: 'checkbox', any: ['aadhaar', 'aadhar', 'uidai', 'consent'] },
    aadNo: { ids: ['txtAadharNo'], hidden: true, tag: 'input', any: ['aadhaar number/virtual id', 'aadhaar number', 'aadhar number', 'virtual id', 'aadhaarno', 'aadhaar no', 'aadhar no', 'uid number', 'aadhaar', 'aadhar'], notType: NOT_BOX, editable: true, not: ['otp'] },
    declare: { ids: ['chkAgreementCondition'], type: 'checkbox', any: ['agree', 'terms and conditions', 'declare', 'declaration', 'accept'], not: ['aadhaar', 'aadhar'] },
    place: { ids: ['txtPlace'], tag: 'input', any: ['place'], notType: NOT_BOX, editable: true },
    submit: { ids: ['SubmitButton'], any: ['submit'], not: ['otp', 'resubmit', 'back', 'reset', 'cancel'], last: true },
    changeName: { ids: ['btnChangeOfNameRequest'], any: ['change of name', 'name change', 'change name'] },
    corrAddress: { ids: ['btnCorrectionOfAddress'], any: ['correction of address', 'address correction'] },
    loadChange: { ids: ['btnNewConnetionRequest'], any: ['change load/demand', 'change load', 'load/demand', 'change laod/demand'] },
    addConsumer: { ids: ['addButton'], any: ['add consumer', 'add new consumer', 'add account', 'link consumer', 'add'], not: ['address', 'additional'] },
    addOtpSubmit: { ids: ['btnSubmitOTP'], any: ['submit otp', 'validate otp', 'verify otp'], not: ['resend', 'cancel'] },
    removeConsumer: { ids: ['removeFromAccountButton'], any: ['remove from account', 'remove'], not: ['cancel'] },
    myAccount: { any: ['my account', 'my accounts', 'consumer list'] },
    pay: { any: ['pay processing fee', 'pay now', 'proceed to pay', 'make payment', 'pay fee', 'pay online', 'payment'], not: ['later', 'cancel', 'history', 'receipt'] },
    viewReceipt: { any: ['view receipt', 'download receipt', 'print receipt', 'receipt'] }
  };
  function otpFieldsOf(s) {
    return (s.fields || []).filter(function (f) {
      var k = (f.label + ' ' + f.id + ' ' + f.name).toLowerCase();
      return /otp/.test(k) && !/aadhaar|aadhar|aad|uidai/.test(k) && !/captcha/.test(k) && f.type !== 'checkbox' && f.type !== 'radio' && f.tag === 'input' && !f.ro;
    });
  }

  /* ---------- state ---------- */
  function fresh() {
    return { step: 'start', service: 'name', mode: 'normal', busy: '', err: '', info: '', diag: [], failed: [], taps: 0,
      fee: S().settings.fee || 0, custMobile: '',
      login: { user: '', pass: '', remember: false, captcha: '', cap: '', otp: '', needOtp: false, creds: false, showPass: false },
      accounts: [], sel: '', selectedCnos: {}, old: [], arrears: null,
      addBox: { open: false, inline: false, cno: '', bu: '', type: '1', bus: [], types: [], otpMode: false, otp: '', msg: '' },
      f: { title: '', first: '', middle: '', last: '', email: '', mobile: '', reason: '', place: '', titles: [], reasons: [], req: {}, siteFull: '', agree: false },
      aad: { consent: false, hasNo: false, optional: false, required: false, waived: false, no: '', otp: '', mob: '', note: '', sent: false, mobile: '', last4: '', mobEdit: false, err: '', msg: '', verified: false, done: false, siteHas: false, tried: 0 },
      cq: '', names: {},
      p3: { otp: {}, otpFields: [], sent: false, msg: '', agree: false, place: '', officialTick: '' }, sub: null, submitting: false,
      appNo: '', slots: [], uploadDone: false, payFee: 0, wait: { until: 0, last: 0, status: '', rows: [] }, receipt: null, gen: null, savedId: '', guest: false, pd: { cno: '' } };
  }
  var STEPS = ['login', 'accounts', 'form', 'aadhaar', 'confirm', 'docs', 'pay'];
  function stepNo() { var m = { login: 1, accounts: 2, form: 3, aadhaar: 4, confirm: 5, submitted: 5, docs: 6, pay: 7, wait: 7, receipt: 7 }; return m[NA.step] || 0; }

  UI.newApp = function () {
    if (NA && NA.savedId === '' && NA.step !== 'start' && NA.step !== 'receipt' && NA.appNo === '' && Date.now() - (NA.at || 0) < 600000) { /* resume a flow left a moment ago */ }
    else { NA = fresh(); }
    NA.at = Date.now();
    UI.go('na');
  };
  UI.screens.na = function () { return NAUI.render(); };
  var oldBack = UI.back;
  UI.back = function () {
    var sh = document.querySelector('.sheetwrap'); if (sh) { sh.remove(); return true; }
    if (UI.route === 'na' && NA) return NAUI.back();
    return oldBack();
  };
  function captureFocus() {
    var ae = document.activeElement;
    if (!ae || !root() || !root().contains(ae)) return null;
    var dk = ae.getAttribute && ae.getAttribute('data-k');
    var id = ae.id || '';
    if (!dk && !id) return null;
    var s0 = null, s1 = null;
    try { s0 = ae.selectionStart; s1 = ae.selectionEnd; } catch (e) {}
    return { dk: dk, id: id, s0: s0, s1: s1 };
  }
  function restoreFocus(f) {
    if (!f || !root()) return;
    var el = f.dk ? root().querySelector('[data-k="' + f.dk + '"]') : (f.id ? root().querySelector('#' + f.id) : null);
    if (!el || el.disabled) return;
    try { el.focus(); if (f.s0 != null && el.setSelectionRange) el.setSelectionRange(f.s0, f.s1 != null ? f.s1 : f.s0); } catch (e) {}
  }
  function rerender(keep) { var foc = captureFocus(); readInputs(); UI.render(keep !== false); bindInputs(); if (keep !== false) restoreFocus(foc); }
  NAUI.rerender = rerender;
  function setStep(s, keepErr) { readInputs(); NA.step = s; if (!keepErr) { NA.err = ''; NA.info = ''; } NA.busy = ''; UI.render(false); bindInputs(); }
  function busy(msg) { NA.busy = msg; NA.err = ''; rerender(true); }
  function fail(msg) { NA.busy = ''; NA.err = msg; rerender(true); }

  // inputs carry data-k="path.to.value"; read them into the state before every re-render
  function readInputs() {
    if (!NA) return;
    Array.prototype.forEach.call(root().querySelectorAll('[data-k]'), function (e) {
      var path = e.getAttribute('data-k').split('.'), o = NA;
      for (var i = 0; i < path.length - 1; i++) o = o[path[i]];
      var k = path[path.length - 1];
      if (e.type === 'checkbox') o[k] = !!e.checked; else o[k] = e.value;
    });
    ['first', 'middle', 'last'].forEach(function (k) { NA.f[k] = P.upName(NA.f[k] || ''); });
    Array.prototype.forEach.call(root().querySelectorAll('[data-otp]'), function (e) { NA.p3.otp[e.getAttribute('data-otp')] = e.value; });
    Array.prototype.forEach.call(root().querySelectorAll('[data-gi]'), function (e) { if (NA.gen) NA.gen.vals[e.getAttribute('data-gi')] = e.type === 'checkbox' ? !!e.checked : e.value; });
  }
  function bindInputs() {
    var el = root();
    ['first', 'middle', 'last'].forEach(function (k) {
      var e = el.querySelector('[data-k="f.' + k + '"]'); if (!e) return;
      e.addEventListener('input', function () {
        var up = e.value.toUpperCase();                                    // names are UPPERCASE: typed, pasted or composed
        if (up !== e.value) { var pos = e.selectionStart; e.value = up; try { e.setSelectionRange(pos, pos); } catch (x) {} }
        readInputs();
        var c = P.clampName({ title: NA.f.title, first: NA.f.first, middle: NA.f.middle, last: NA.f.last }, k);
        if (c[k] !== NA.f[k]) { NA.f[k] = c[k]; e.value = c[k]; }
        nameLive();
      });
    });
    var ti = el.querySelector('[data-k="f.title"]');
    if (ti) ti.addEventListener('change', function () {
      readInputs();
      if (P.isMS(NA.f.title)) { NA.f.middle = ''; NA.f.last = ''; }          // M/S: one single-line Name; First / Middle / Last do not exist
      var c = P.clampName({ title: NA.f.title, first: NA.f.first, middle: NA.f.middle, last: NA.f.last }, 'first'); NA.f.first = c.first;
      rerender(true);
    });
    var ad = el.querySelector('[data-k="aad.no"]'); if (ad) ad.addEventListener('input', function () {
      ad.value = ad.value.replace(/\D/g, '').slice(0, 12); NA.aad.no = ad.value;
      var b = el.querySelector('#aad-gen'); if (b) b.disabled = !(P.validAadhaar(ad.value) && NA.aad.consent && !NA.busy);
      var m = el.querySelector('#aad-bad'); if (m) m.style.display = aadLive(ad.value) ? '' : 'none';
    });
    var cs = el.querySelector('#cons-q'); if (cs) cs.addEventListener('input', function () { NA.cq = cs.value; NAUI.refreshCons(); });
    ['login.captcha', 'login.otp'].forEach(function (k) { var e = el.querySelector('[data-k="' + k + '"]'); if (e) e.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') NAUI.doLogin(); }); });
  }
  function fullName() { return P.composeName(NA.f.title, NA.f.first, NA.f.middle, NA.f.last); }
  function nameLive() {
    var n = fullName(), c = root().querySelector('#nm-count'), f = root().querySelector('#nm-full');
    if (c) { c.textContent = t('Name Length') + ': ' + n.length + ' / ' + P.NAME_MAX; c.className = 'chip ' + (n.length >= P.NAME_MAX ? 'c-r' : 'c-c'); }
    if (f) f.value = n;
  }

  /* ---------- screens ---------- */
  function head(title) {
    var sub = stepNo() ? t('Step') + ' ' + stepNo() + ' / ' + STEPS.length : (NA && NA.guest ? t('Guest Service') + ' \u2022 ' + t('No Login Needed') : '');
    return '<header class="hdr"><button class="iconbtn" onclick="UI.back()" aria-label="' + t('Back') + '">' + ic('back', 22) + '</button><div class="t"><h1 onclick="NAUI.tap()">' + esc(title) + '</h1><div class="s">' + sub + '</div></div></header>';
  }
  function stepsBar() { var n = stepNo(); return '<div class="steps">' + STEPS.map(function (s, i) { return '<i class="' + (n > i ? 'on' : '') + '"></i>'; }).join('') + '</div>'; }
  function errBox() { return NA.err ? '<div class="warn" style="border-color:rgba(200,80,70,.5)">' + ic('alert', 16) + '<div>' + esc(NA.err) + '<div style="margin-top:6px"><button class="btn ghost sm" onclick="NAUI.official()">' + ic('ext', 14) + t('Open Official Page') + '</button> <button class="btn ghost sm" onclick="NAUI.diag()">' + ic('info', 14) + t('Diagnostics') + '</button></div></div></div>' : ''; }
  function infoBox() { return NA.info ? '<div class="warn" style="border-color:rgba(110,180,130,.5)">' + ic('info', 16) + '<div>' + esc(NA.info) + '</div></div>' : ''; }
  function busyBox() { return NA.busy ? '<div class="card row" style="margin-bottom:10px"><span class="spin acc"></span><div class="small">' + esc(NA.busy) + '</div></div>' : ''; }
  function privacy() { return '<div class="tiny muted" style="text-align:center">' + t('You Type Captcha, OTP And Aadhaar Here. They Go Only To The Official MSEDCL Site And Are Never Saved.') + '</div>'; }
  function fld(label, key, opts) {
    opts = opts || {};
    if (opts.type === 'password') {
      var shown = !!(opts.showPass);
      var toggleFn = opts.toggle || 'NAUI.toggleLoginPass()';
      return '<div class="field"><label>' + esc(label) + (opts.req ? ' *' : '') + '</label><div class="inprow">' +
        '<input class="inp ' + (opts.mono ? 'mono' : '') + '" data-k="' + key + '" ' + (opts.id ? 'id="' + opts.id + '" ' : '') + 'type="' + (shown ? 'text' : 'password') + '" autocomplete="off" autocapitalize="off" spellcheck="false" ' + (opts.ph ? 'placeholder="' + esc(opts.ph) + '" ' : '') + 'value="' + esc(getPath(key)) + '">' +
        '<button type="button" class="btn ghost sm" tabindex="-1" aria-label="' + t(shown ? 'Hide Password' : 'Show Password') + '" onclick="' + toggleFn + '">' + ic('eye', 16) + '</button></div></div>';
    }
    return '<div class="field"><label>' + esc(label) + (opts.req ? ' *' : '') + '</label><input class="inp ' + (opts.mono ? 'mono' : '') + '" data-k="' + key + '" ' + (opts.id ? 'id="' + opts.id + '" ' : '') + (opts.type ? 'type="' + opts.type + '" ' : '') + (opts.inputmode ? 'inputmode="' + opts.inputmode + '" ' : '') + (opts.max ? 'maxlength="' + opts.max + '" ' : '') + (opts.ph ? 'placeholder="' + esc(opts.ph) + '" ' : '') + 'autocomplete="off" autocapitalize="' + (opts.cap || 'off') + '" value="' + esc(getPath(key)) + '"></div>';
  }
  function getPath(key) { var o = NA, p = key.split('.'); for (var i = 0; i < p.length; i++) o = o ? o[p[i]] : ''; return o == null ? '' : o; }
  function tick(key, label, on) { return '<div class="check ' + (on ? 'on' : '') + '" onclick="NAUI.tickK(\'' + key + '\')"><span class="box">' + (on ? ic('check', 14) : '') + '</span><span>' + label + '</span></div>'; }
  NAUI.tickK = function (key) { readInputs(); var p = key.split('.'), o = NA; for (var i = 0; i < p.length - 1; i++) o = o[p[i]]; o[p[p.length - 1]] = !o[p[p.length - 1]]; if (key === 'aad.consent') return NAUI.aadConsent(); rerender(true); if (key === 'p3.agree') return NAUI.syncDecl(); };
  // on EVERY step screen: Open Official Page + Diagnostics, always visible near the footer
  function fallbackLink() { return '<div class="fbrow" style="text-align:center"><button class="btn ghost sm" onclick="NAUI.official()">' + ic('ext', 14) + t('Open Official Page') + '</button> <button class="btn ghost sm" onclick="NAUI.diag()">' + ic('info', 14) + t('Diagnostics') + '</button></div>'; }

  NAUI.render = function () {
    if (!NA) NA = fresh();
    var s = NA.step, body = '', title = t('New Application');
    var R = NAUI.views;
    if (R[s]) { var v = R[s](); body = v.body; title = v.title || title; if (s !== 'start' && s !== 'arrears' && body.indexOf('class="fbrow"') < 0) body += fallbackLink(); }
    return page(head(title), body, false);
  };
  NAUI.views = {};
  NAUI.tap = function () { NA.taps++; clearTimeout(NAUI._tt); NAUI._tt = setTimeout(function () { NA.taps = 0; }, 2500); if (NA.taps >= 5) { NA.taps = 0; NAUI.diag(); } };

  /* ---- start: clean 5-service New Application screen (v1.2.0) ---- */
  function svcCard(title, sub, badge, badgeCls, onclick) {
    return '<div class="card modecard svc-card" style="margin:0;cursor:pointer" onclick="' + onclick + '">' +
      '<div class="grow"><div class="row between" style="gap:8px;align-items:flex-start"><b>' + esc(title) + '</b><span class="chip ' + badgeCls + '" style="flex:none">' + esc(badge) + '</span></div>' +
      '<div class="tiny muted" style="margin-top:5px">' + esc(sub) + '</div></div></div>';
  }
  NAUI.views.start = function () {
    var body = '<div class="svc-grid">' +
      svcCard(t('Apply For Change Of Name'), t('Tap To Open MSEDCL Login Directly & Start Name Change.'), t('Direct Login') + ' \u2192', 'c-c', "NAUI.startService('name')") +
      svcCard(t('Apply For Correction Of Address'), t('Tap To Open MSEDCL Login Directly & Fix Bill Address.'), t('Direct Login') + ' \u2192', 'c-c', "NAUI.startService('address')") +
      svcCard(t('Apply For Change Load / Demand'), t('Tap To Open MSEDCL Login Directly & Update Sanctioned Load.'), t('Direct Login') + ' \u2192', 'c-c', "NAUI.startService('load')") +
      '</div><div class="sec" style="margin-top:4px">' + t('Guest Services (No Login Needed)') + '</div><div class="svc-grid">' +
      svcCard(t('New Connection Request'), t('Fill The Form In The App, Step By Step. No Login Needed.'), t('No Login Needed'), 'c-g', "NAUI.openGuestService('newconn')") +
      svcCard(t('PD Amnesty Scheme'), t('Fill The Form In The App, Step By Step. No Login Needed.'), t('No Login Needed'), 'c-g', "NAUI.openGuestService('pdamnesty')") +
      svcCard(t('Mobile Number / Email Update'), t('Fill The Form In The App, Step By Step. No Login Needed.'), t('No Login Needed'), 'c-g', "NAUI.openGuestService('contactupdate')") +
      '</div>';
    return { body: body, title: t('New Application') };
  };
  NAUI.setMode = function (m) { readInputs(); NA.mode = m; rerender(true); };
  NAUI.startService = function (svc) {
    if (!NA) NA = fresh();
    NA.service = svc || 'name';
    NA.arrears = null;
    NAUI.toLogin();
  };
  NAUI.openGuestService = async function (kind) {
    if (!NA) NA = fresh();
    NA.service = kind;
    NA.guest = true;
    NA.busy = t('Opening The Official Page...'); NA.err = ''; NA.info = '';
    if (UI.route !== 'na') UI.go('na'); else { UI.render(false); bindInputs(); }
    try {
      await Drv.reset();
      await Drv.load(kind === 'pdamnesty' ? PD_AMNESTY_URL : kind === 'contactupdate' ? CONTACT_UPDATE_URL : NEW_CONN_URL);
      if (kind === 'pdamnesty') { NA.pd = { cno: '' }; NA.busy = ''; return setStep('pd'); }
      if (kind === 'contactupdate') return showGeneric(t('Mobile Number / Email Update'), t('No Login Needed. Fill The Form Here; It Goes Straight To The Official MSEDCL Page.'));
      await showGeneric(t('New Connection Request'), t('No Login Needed. Fill The Form Here; It Goes Straight To The Official MSEDCL Page.'));
    } catch (e) { fail(t('Could Not Open The Official Page') + ': ' + (e.message || e)); }
  };

  /* ---- PD Amnesty: one consumer number; the official page checks it by itself once 12 digits land ---- */
  NAUI.views.pd = function () {
    var body = errBox() + busyBox() + infoBox() +
      '<div class="card"><div class="small muted" style="margin-bottom:8px">' + t('PD Amnesty Scheme (Abhay Yojana). Enter The Consumer Number; The Official Page Checks It Directly.') + '</div>' +
      '<div class="field"><label>' + t('Consumer Number (12 Digits)') + '</label><input class="inp mono" data-k="pd.cno" inputmode="numeric" maxlength="12" placeholder="00XXXXXXXXXX" value="' + esc((NA.pd && NA.pd.cno) || '') + '"></div></div>' +
      '<button class="btn pri" ' + (NA.busy ? 'disabled' : '') + ' onclick="NAUI.pdGo()">' + ic('right', 17) + t('Check On Official Site') + '</button>';
    return { body: body, title: t('PD Amnesty Scheme') };
  };
  NAUI.pdGo = async function () {
    readInputs();
    var cno = ((NA.pd && NA.pd.cno) || '').replace(/\D/g, '');
    if (cno.length !== 12) return fail(t('Enter 12-Digit Consumer Number'));
    NA.pd.cno = cno;
    busy(t('Checking The Consumer Number On The Official Page...'));
    var r = await fillSite('Consumer Number', { ids: ['txtconsumer'], any: ['consumer number', 'consumer no', 'consumer'], tag: 'input', notType: NOT_BOX, editable: true }, cno, true);
    if (!r || !r.ok) return fail(t('Consumer Number Box Not Found On The Official Page.'));
    var a = await act('pd amnesty check', function () { return { ok: true }; }, 7000);   // the page verifies by itself once 12 digits land
    NA.busy = '';
    await NAUI.routeByPage(a.msgs);
  };
  NAUI.begin = function () { NAUI.startService('name'); };
  NAUI.toggleLoginPass = function () {
    readInputs();
    NA.login.showPass = !NA.login.showPass;
    rerender(true);
  };

  /* ---- login ---- */
  NAUI.toLogin = async function () {
    NA.step = 'login'; NA.login.captcha = ''; NA.login.cap = ''; NA.login.needOtp = false; NA.login.otp = '';
    try {
      var c = await Native.call('credGet').catch(function () { return null; });
      if (c && c.user) {
        NA.login.user = c.user;
        NA.login.pass = c.pass || '';
        NA.login.remember = true; NA.login.creds = true;
      }
    } catch (e) {}
    NA.busy = t('Opening The Official Login Page...'); NA.err = '';
    UI.render(false); bindInputs();
    try {
      await Drv.reset();
      await Drv.load(LANG_URL).catch(function () {});
      await Drv.load(LOGIN_URL);
      await loadCaptcha();
      NA.busy = '';
      var foc = captureFocus();
      rerender(true);
      if (foc) restoreFocus(foc);
    } catch (e) { fail(t('Could Not Open The Official Login Page') + ': ' + (e.message || e)); }
  };
  async function loadCaptcha() {
    for (var i = 0; i < 10; i++) {
      var c = await Drv.d('captcha').catch(function () { return null; });
      if (c && c.ok) { NA.login.cap = c.dataUrl; diag('captcha', 'read', true, c.w + 'x' + c.h); return true; }
      if (c && !c.wait && i > 3) { diag('captcha', 'read', false, (c && c.err) || ''); break; }
      await sleep(600);
    }
    NA.login.cap = ''; return false;
  }
  NAUI.newCaptcha = async function () {
    readInputs(); busy(t('Getting A New Captcha...'));
    var old = NA.login.cap;
    await Drv.d('refreshCaptcha');
    for (var k = 0; k < 6; k++) { await sleep(700); var c = await Drv.d('captcha').catch(function () { return null; }); if (c && c.ok && c.dataUrl !== old) { NA.login.cap = c.dataUrl; break; } }
    if (NA.login.cap === old) await loadCaptcha();
    NA.login.captcha = ''; NA.busy = ''; rerender(true);
  };
  function serviceLabel() {
    if (NA.service === 'address') return t('Correction Of Address');
    if (NA.service === 'load') return t('Change Load / Demand');
    return t('Change Of Name');
  }
  NAUI.views.login = function () {
    var L = NA.login;
    var cap = L.cap ? '<img src="' + L.cap + '" alt="Captcha" style="height:56px;border-radius:8px;background:#fff;padding:4px;border:1px solid var(--line)">'
      : '<div class="small muted">' + t('Captcha Did Not Load. Tap New Or Open Official Page.') + '</div>';
    var body = stepsBar() + '<div class="card"><div class="row"><span class="acc">' + ic('lock', 18) + '</span><div class="small"><b>' + t('Login To MSEDCL (WSS)') + ' \u2022 ' + esc(serviceLabel()) + '</b><div class="tiny muted">' +
      (L.creds && L.user && L.pass ? t('Auto-Filled From Settings — Just Enter Captcha & OTP.') : t('Your Existing Mahavitaran Web Self Service Account.')) + '</div></div></div></div>' + errBox() + busyBox();
    if (L.needOtp) {
      body += '<div class="card glow">' + (L.otpTo ? '<div class="tiny muted">' + t('OTP Sent To') + '</div><div class="small" style="font-weight:700;margin-bottom:6px">' + esc(L.otpTo) + '</div>' : '') + '<div class="small">' + esc(L.otpMsg || t('The Official Site Sent An OTP To The Registered Mobile.')) + '</div></div>' + fld(t('OTP'), 'login.otp', { mono: 1, inputmode: 'numeric', max: 8 }) +
        '<button class="btn pri" ' + (NA.busy ? 'disabled' : '') + ' onclick="NAUI.doLogin()">' + t('Verify OTP And Login') + '</button>';
    } else {
      body += fld(t('User Name'), 'login.user', { id: 'login-user', cap: 'off' }) +
        fld(t('Password'), 'login.pass', { id: 'login-pass', type: 'password', showPass: L.showPass, toggle: 'NAUI.toggleLoginPass()' }) +
        '<div class="field"><label>' + t('Captcha') + '</label><div class="row">' + cap + '<button class="btn ghost sm" onclick="NAUI.newCaptcha()">' + ic('refresh', 15) + t('New') + '</button></div></div>' +
        fld(t('Type The Captcha'), 'login.captcha', { max: 8, cap: 'characters' }) +
        tick('login.remember', t('Save Login Details On This Device (Auto-Login)'), L.remember) +
        '<div class="tiny muted">' + t('Saved Only On This Device In Secure Storage. You Can Also Update It Anytime In Settings.') + '</div>' +
        '<button class="btn pri" ' + (NA.busy ? 'disabled' : '') + ' onclick="NAUI.doLogin()">' + t('Login') + '</button>' +
        (L.creds ? '<button class="btn ghost sm" onclick="NAUI.forgetCreds()">' + ic('trash', 14) + t('Forget Saved Login') + '</button>' : '');
    }
    return { body: body + privacy(), title: t('Login') };
  };
  NAUI.forgetCreds = async function () { await Native.call('credClear').catch(function () {}); NA.login.creds = false; NA.login.user = ''; NA.login.pass = ''; NA.login.remember = false; rerender(true); toast(t('Saved Login Removed')); };
  async function classify() {
    var s = await snap(); if (!s) return { kind: 'none' };
    var cons = await Drv.d('consumers').catch(function () { return []; });
    var r = P.classifyLoginPage(s, cons, NA.step);
    return { kind: r.kind, s: s, cons: cons || [], signals: r.signals, errors: r.errors };
  }
  NAUI.classify = classify;
  function siteErrors(s, extra) {
    // messages the site itself raised (alerts) + message elements; menu / button text is dropped
    var out = [];
    var btns = (s && s.buttons) || [];
    P.cleanErrors((extra || []), btns, true).forEach(function (x) { if (out.indexOf(x) < 0) out.push(x); });   // alerts: trusted, only menu labels dropped
    P.cleanErrors((s && s.msgs) || [], btns).forEach(function (x) { if (out.indexOf(x) < 0) out.push(x); });
    return out;
  }
  NAUI.doLogin = async function () {
    readInputs(); var L = NA.login;
    if (NA.busy) return;
    if (L.needOtp) {
      if (!/^\d{4,8}$/.test(String(L.otp || '').trim())) return fail(t('Enter The OTP'));
      busy(t('Verifying OTP With The Official Site...')); NA.failed = [];
      await fillSite('Login OTP', SP.loginOtp, L.otp.trim(), true);
      var a = await act('click Login (OTP)', function () { return Drv.d('click', SP.loginBtnOtp); }, 9000);
      L.otp = ''; return afterLogin(a, 'otp');
    }
    if (!L.user.trim() || !L.pass || !L.captcha.trim()) return fail(t('Enter User Name, Password And Captcha'));
    busy(t('Logging In On The Official Site...')); NA.failed = [];
    await fillSite('User Name', SP.user, L.user.trim(), true); await fillSite('Password', SP.pass, L.pass, true); await fillSite('Captcha', SP.captcha, L.captcha.trim(), true);
    if (NA.failed.length) return fail(t('Could Not Fill') + ': ' + NA.failed.join(', '));
    L.typedCap = L.captcha.trim();
    var a2 = await act('click Login', function () { return Drv.d('click', SP.loginBtn); }, 9000);
    L.captcha = ''; return afterLogin(a2, 'creds');
  };
  /* After a click on the official login page: wait (up to ~20 s) until the page shows a decisive state, never judging an unchanged page too early. */
  var WSS_RECHECK = ['https://wss.mahadiscom.in/wss/wss?uiActionName=getMyAccount', LANG_URL, 'https://wss.mahadiscom.in/wss/wss'];
  async function pullMsgs(into, openedInto) {
    var m = await Drv.msgs(); var pm = await Drv.ev('__vsd.drain()').catch(function () { return null; });
    m.concat((pm && pm.msgs) || []).forEach(function (x) { if (x && x.t && into.indexOf(x.t) < 0) into.push(x.t); });
    if (openedInto) ((pm && pm.opened) || []).forEach(function (u) { if (u && openedInto.indexOf(u) < 0) openedInto.push(u); });
  }
  function diagState(label, w, errs) {
    var s = (w && w.s) || {};
    diag('state', label, !!(w && (w.kind === 'accounts' || w.kind === 'home' || w.kind === 'loginotp')), 'kind=' + (w && w.kind) + ' | title=' + (s.title || '') + ' | url=' + String(s.url || '').replace(/[?#].*$/, '') +
      ' | signals=' + ((w && w.signals) || []).join(', ') + ' | error=' + ((errs && errs[0]) || '(none)') + ' | text=' + String(s.main || s.text || '').replace(/\s+/g, ' ').slice(0, 300));
  }
  async function settle(phase, a, ms) {
    var t0 = Date.now(), msgs = ((a && a.msgs) || []).slice(), w = null, errs = [], i = 0;
    while (Date.now() - t0 < ms) {
      await pullMsgs(msgs);
      w = await classify(); errs = siteErrors(w.s, msgs);
      if (w.kind === 'accounts' || w.kind === 'home') break;
      if (phase === 'creds' && w.kind === 'loginotp') break;
      if (phase === 'recheck') { if (w.kind === 'login' && i >= 3) break; }
      else if (errs.length && (w.kind === 'login' || w.kind === 'loginotp')) break;       // the site itself said what is wrong
      await sleep(700); i++;
    }
    return { w: w, errs: errs, msgs: msgs, waited: Date.now() - t0 };
  }
  async function softRecheck() {
    // the site often is already logged in when its own page is opened again: re-read the state (up to 3 reloads) before reporting a failure
    for (var n = 0; n < WSS_RECHECK.length; n++) {
      diag('recheck', 'reload ' + (n + 1) + ' of ' + WSS_RECHECK.length, true, WSS_RECHECK[n].replace(/^https:\/\/wss\.mahadiscom\.in/, ''));
      await Drv.load(WSS_RECHECK[n]).catch(function () {});
      await sleep(1200);
      var r = await settle('recheck', { msgs: [] }, 6000);
      diagState('recheck ' + (n + 1), r.w, r.errs);
      if (r.w && (r.w.kind === 'accounts' || r.w.kind === 'home')) return r;
    }
    return null;
  }
  async function afterLogin(a, phase) {
    var L = NA.login, r = await settle(phase, a, 20000), w = r.w;
    if (!w) return fail(t('No Answer From The Official Site'));
    diagState('after ' + (phase === 'otp' ? 'OTP' : 'login') + ' click (' + Math.round(r.waited / 1000) + 's)', w, r.errs);
    if (phase === 'creds' && w.kind === 'loginotp') {
      var sm = String(w.s.main || w.s.text || ''), mm = sm.match(/Mobile\s*(?:Number|No\.?)\s*:?\s*([X*x\d]{4,})/i), em = sm.match(/E-?mail\s*(?:ID)?\s*:?\s*(\S+@\S+|[X*x\w.]+@[\w.*]+)/i);
      var popup = (r.msgs || []).filter(function (x) { return /otp/i.test(x) && /sent|send|contact/i.test(x); })[0] || '';          // the site's own pop-up: "OTP has been successfully sent to following contact details ..."
      var det = [mm ? t('Mobile') + ': ' + mm[1] : '', em ? t('Email') + ': ' + em[1] : ''].filter(function (x) { return x && popup.indexOf(x.split(': ')[1]) < 0; }).join(' \u2022 ');
      var toTxt = P.loginOtpTo(sm) || det;
      L.needOtp = true; L.otpMsg = ((popup || r.errs.filter(function (x) { return /otp/i.test(x); })[0] || (t('The Official Site Sent An OTP To The Registered Mobile.'))) + (det ? ' ' + det : '')).slice(0, 420); L.otpTo = toTxt.slice(0, 220);
      diag('page', 'login otp info', true, (popup ? 'pop-up: ' + popup : 'from the page text') + (toTxt ? ' | sent to: ' + toTxt : ''));
      NA.busy = ''; return rerender(false);
    }
    if (w.kind !== 'accounts' && w.kind !== 'home') {
      if (!r.errs.length) {
        // login form still showing, no message from the site: do not call it a failure yet
        busy(t('Checking The Official Site Again...'));
        var rc = await softRecheck();
        if (rc) { w = rc.w; r = rc; }
      }
    }
    if (w.kind === 'accounts' || w.kind === 'home') {
      // logged in
      if (L.remember) await Native.call('credSet', { user: L.user.trim(), pass: L.pass }).then(function () { L.creds = true; }).catch(function () { toast(t('Could Not Save The Login On This Phone')); });
      else await Native.call('credClear').catch(function () {});
      L.pass = ''; L.needOtp = false;
      return NAUI.toAccounts();
    }
    if (w.kind === 'loginotp') {   // still on the OTP row
      L.needOtp = true; NA.busy = '';
      return fail(r.errs[0] || t('The Official Site Did Not Accept The OTP Yet. Check It And Try Again.'));
    }
    var errs = r.errs.filter(function (x) { return !/^login$/i.test(x); });
    L.needOtp = false; NA.busy = '';
    await loadCaptcha();   // reads the captcha currently drawn by the site (the site redraws it itself after a rejected try); nothing is re-requested
    return fail(errs[0] || t('Login Did Not Go Through. Check The Details And Captcha.'));
  }

  /* ---- accounts (consumer list) ---- */
  async function ensureAccounts() {
    var w = await classify();
    if (w.kind === 'accounts') return w;
    var b = await Drv.d('hasButton', SP.myAccount);
    if (b && b.ok) { await act('open My Account', function () { return Drv.d('click', SP.myAccount); }, 7000); w = await classify(); }
    if (w.kind !== 'accounts') {
      var s = await Drv.seq();
      await Drv.ev('history.back()').catch(function () {});
      await Drv.waitNav(s, 5000).catch(function () {});
      await sleep(400);
      w = await classify();
    }
    return w;
  }
  NAUI.toAccounts = async function () {
    NA.step = 'accounts'; NA.selectedCnos = {}; NA.arrears = null;
    busy(t('Reading Your Consumer List...'));
    try {
      var w = await ensureAccounts();
      if (w.kind === 'login') { NA.err = t('Session Expired. Please Login Again.'); return NAUI.toLogin(); }
      NA.accounts = w.cons.map(function (c) { return { cno: c.cno, text: c.text, cells: c.cells, name: c.name || '' }; });
      var ai = await Drv.d('addConsumerInfo').catch(function () { return null; });
      if (ai) {
        NA.addBox.inline = !!ai.inline;
        NA.addBox.bus = ai.bus || [];
        NA.addBox.types = ai.types || [];
        NA.addBox.otpMode = !!ai.otpVisible;
        if (!NA.addBox.type && NA.addBox.types.length) NA.addBox.type = NA.addBox.types[0].v;
      }
      diag('page', 'accounts', NA.accounts.length > 0, NA.accounts.length + ' consumers; page=' + w.kind + '; inlineAdd=' + !!(ai && ai.inline) + '; names from the list: ' + NA.accounts.filter(function (c) { return c.name; }).length);
      NA.busy = ''; setTimeout(function () { NAUI.loadNames(); }, 50);
      if (!NA.accounts.length) { NA.err = t('No Consumer List Found On This Page.') + ' ' + t('Add A Consumer Or Open The Official Page.'); }
      rerender(false);
    } catch (e) { fail(e.message || String(e)); }
  };
  function nameOf(c) { var n = NA.names && NA.names[c.cno]; return c.name || (n && n.name) || ''; }
  function selectedCount() { return Object.keys(NA.selectedCnos || {}).filter(function (k) { return NA.selectedCnos[k]; }).length; }
  function acctRow(c) {
    var on = NA.sel === c.cno, chk = !!(NA.selectedCnos && NA.selectedCnos[c.cno]), nm = nameOf(c), st = NA.names[c.cno] && NA.names[c.cno].st, cells = (c.cells || []).filter(function (x) { return x !== c.cno && x !== nm; }).slice(0, 3);
    var nameHtml = nm ? '<b style="display:block;word-break:break-word">' + esc(nm) + '</b>' : (st === 'fail' ? '' : '<span class="skl" style="display:block;height:12px;width:55%;border-radius:6px;background:var(--line);margin:2px 0 4px;opacity:.7"></span>');
    return '<div class="card modecard ' + (on || chk ? 'sel' : '') + '" style="margin:0 0 8px;gap:10px" onclick="NAUI.pickCons(\'' + c.cno + '\')">' +
      '<button type="button" class="chk-box ' + (chk ? 'on' : '') + '" aria-label="' + t('Select For Removal') + '" onclick="event.stopPropagation();NAUI.toggleConsChk(\'' + c.cno + '\')">' + (chk ? ic('check', 13) : '') + '</button>' +
      '<div class="grow">' + nameHtml + '<div class="mono ' + (nm ? 'small' : '') + '" ' + (nm ? '' : 'style="font-weight:700"') + '>' + esc(c.cno) + '</div><div class="tiny muted">' + esc(cells.join(' \u2022 ')) + '</div></div>' +
      '<button type="button" class="btn ' + (on ? 'pri' : 'out') + ' sm" style="width:auto;min-width:68px" onclick="event.stopPropagation();NAUI.pickCons(\'' + c.cno + '\',true)">' + (on ? ic('check', 14) + ' ' : '') + t('Select') + '</button></div>';
  }
  function consShown() { return P.filterConsumers(NA.accounts.map(function (c) { return { cno: c.cno, name: nameOf(c), cells: c.cells, text: c.text, ref: c }; }), NA.cq).map(function (x) { return x.ref; }); }
  function consListHtml() {
    var list = consShown();
    return list.length ? list.map(acctRow).join('') : '<div class="card empty">' + ic('user', 30) + '<div>' + t('No Consumers Found') + '</div></div>';
  }
  NAUI.refreshCons = function () {
    var box = root() && root().querySelector('#cons-list'); if (!box) return;
    box.innerHTML = consListHtml();
    var n = root().querySelector('#cons-n'); if (n) n.textContent = consShown().length + ' / ' + NA.accounts.length;
    var bar = root().querySelector('#cons-bulk'); if (bar) bar.innerHTML = bulkBarInner();
  };
  function bulkBarInner() {
    var list = consShown(), selN = selectedCount(), allOn = list.length > 0 && list.every(function (c) { return NA.selectedCnos[c.cno]; });
    return '<button type="button" class="btn ghost sm" onclick="NAUI.toggleSelectAll()">' +
      '<span class="chk-box ' + (allOn ? 'on' : '') + '" style="width:18px;height:18px">' + (allOn ? ic('check', 12) : '') + '</span> ' +
      t('Select All') + (selN ? ' (' + selN + ' ' + t('Selected') + ')' : '') + '</button>' +
      '<button type="button" id="cons-rem" class="btn bad sm" style="width:auto" ' + (selN && !NA.busy ? '' : 'disabled') + ' onclick="NAUI.removeSelected()">' + ic('trash', 14) + ' ' + t('Remove Selected') + (selN ? ' (' + selN + ')' : '') + '</button>';
  }
  function addConsumerCardHtml() {
    var ab = NA.addBox;
    if (!ab.open && !ab.otpMode) return '';
    var buOpts = (ab.bus || []).map(function (b) { return '<option value="' + esc(b.v) + '" ' + (ab.bu === b.v ? 'selected' : '') + '>' + esc(b.t) + '</option>'; }).join('');
    var typeOpts = (ab.types || []).length ? ab.types.map(function (x) { return '<option value="' + esc(x.v) + '" ' + (ab.type === x.v ? 'selected' : '') + '>' + esc(x.t) + '</option>'; }).join('') : '<option value="1">LT Consumer</option>';
    return '<div class="card glow" id="add-cons-card"><div class="row between" style="margin-bottom:8px"><b>' + t('Add Consumer To WSS Account') + '</b>' +
      '<button type="button" class="btn ghost sm" onclick="NAUI.toggleAddBox()">' + ic('x', 14) + '</button></div>' +
      (ab.msg ? '<div class="small" style="color:var(--acc);margin-bottom:8px">' + esc(ab.msg) + '</div>' : '') +
      (ab.otpMode
        ? '<div class="field"><label>' + t('Enter Add-Consumer OTP') + '</label><div class="inprow"><input id="add-otp" class="inp mono" data-k="addBox.otp" inputmode="numeric" maxlength="8" placeholder="OTP" value="' + esc(ab.otp) + '">' +
          '<button type="button" class="btn pri sm" style="width:auto" ' + (NA.busy ? 'disabled' : '') + ' onclick="NAUI.submitAddOtp()">' + t('Submit OTP') + '</button></div></div>'
        : '<div class="inprow" style="gap:8px;margin-bottom:8px"><div class="field" style="flex:1"><label>' + t('Consumer Number (12 Digits)') + '</label>' +
          '<input id="add-cno" class="inp mono" data-k="addBox.cno" inputmode="numeric" maxlength="12" placeholder="000000000000" value="' + esc(ab.cno) + '" oninput="NAUI.onAddCnoInput(this.value)"></div>' +
          '<div class="field" style="flex:0 0 120px"><label>' + t('Type') + '</label><select class="inp" data-k="addBox.type">' + typeOpts + '</select></div></div>' +
          (buOpts
            ? '<div class="field" style="margin-bottom:8px"><label>' + t('Billing Unit') + '</label><select id="add-bu" class="inp" data-k="addBox.bu"><option value="">' + t('Select Billing Unit') + '</option>' + buOpts + '</select></div>'
            : '<div class="field" style="margin-bottom:8px"><label>' + t('Billing Unit (4 Digits)') + '</label><input id="add-bu" class="inp mono" data-k="addBox.bu" maxlength="6" placeholder="4708" value="' + esc(ab.bu) + '"></div>') +
          '<button type="button" id="add-cons-go" class="btn pri sm" ' + (NA.busy ? 'disabled' : '') + ' onclick="NAUI.doAddConsumer()">' + ic('plus', 15) + ' ' + t('Add Consumer') + '</button>') +
      '</div>';
  }
  NAUI.views.accounts = function () {
    var A = NA.accounts, body = stepsBar() +
      '<div class="row between"><div class="sec" style="margin:0">' + t('Manage My Account') + ' (' + A.length + ') \u2022 ' + esc(serviceLabel()) + '</div>' +
      '<button type="button" class="btn out sm" style="width:auto" ' + (NA.busy ? 'disabled' : '') + ' onclick="NAUI.addConsumer()">' + ic('plus', 15) + ' ' + t('Add Consumer') + '</button></div>' +
      errBox() + infoBox() + busyBox() + addConsumerCardHtml();
    if (A.length) {
      body += '<div style="position:sticky;top:0;z-index:6;background:var(--page);padding:4px 0 8px">' +
        '<div class="row" style="gap:8px;align-items:center"><div class="field" style="flex:1;margin:0"><input id="cons-q" class="inp" data-k="cq" type="search" autocomplete="off" autocapitalize="off" placeholder="' + t('Search By Name Or Consumer Number') + '" value="' + esc(NA.cq) + '"></div><span id="cons-n" class="chip c-c">' + consShown().length + ' / ' + A.length + '</span></div>' +
        '<div id="cons-bulk" class="row between" style="margin-top:8px;gap:8px">' + bulkBarInner() + '</div></div>';
    }
    body += A.length ? '<div id="cons-list">' + consListHtml() + '</div>' : (NA.busy ? '' : '<div class="card empty">' + ic('user', 30) + '<div>' + t('No Consumers Found') + '</div></div>');
    body += '<button id="cons-go" class="btn pri" ' + (NA.sel && !NA.busy ? '' : 'disabled') + ' onclick="NAUI.openForm()">' + t('Continue') + ' ' + ic('right', 18) + '</button>' + fallbackLink();
    return { body: body, title: t('Manage My Account') };
  };
  NAUI.pickCons = function (cno, goNow) {
    NA.sel = cno; NAUI.refreshCons();
    var b = root().querySelector('#cons-go'); if (b) b.disabled = !!NA.busy;
    if (goNow && !NA.busy) NAUI.openForm();
  };
  NAUI.toggleConsChk = function (cno) {
    NA.selectedCnos = NA.selectedCnos || {};
    if (NA.selectedCnos[cno]) delete NA.selectedCnos[cno]; else NA.selectedCnos[cno] = true;
    NAUI.refreshCons();
  };
  NAUI.toggleSelectAll = function () {
    var list = consShown();
    var allOn = list.length > 0 && list.every(function (c) { return NA.selectedCnos[c.cno]; });
    NA.selectedCnos = NA.selectedCnos || {};
    list.forEach(function (c) { if (allOn) delete NA.selectedCnos[c.cno]; else NA.selectedCnos[c.cno] = true; });
    NAUI.refreshCons();
  };
  NAUI.toggleAddBox = function () {
    NA.addBox.open = !NA.addBox.open;
    if (!NA.addBox.open) { NA.addBox.otpMode = false; NA.addBox.msg = ''; }
    rerender(true);
  };
  NAUI.onAddCnoInput = async function (val) {
    var cno = String(val || '').replace(/\D/g, '').slice(0, 12);
    NA.addBox.cno = cno;
    if (cno.length === 12 && !NA.addBox.bu) {
      try {
        var b = await VS.fetchBill(cno);
        if (b && b.ok && b.billingUnit && NA && NA.addBox.cno === cno) {
          NA.addBox.bu = b.billingUnit;
          var sel = root() && root().querySelector('#add-bu');
          if (sel) sel.value = b.billingUnit;
          toast(t('Billing Unit Detected') + ': ' + b.billingUnit);
        }
      } catch (e) {}
    }
  };
  var namesToken = 0;
  NAUI.loadNames = async function () {
    if (!NA) return; var me = NA, tok = ++namesToken;
    var todo = me.accounts.filter(function (c) { return !c.name && !(me.names[c.cno] && me.names[c.cno].st); }), idx = 0, got = 0, bad = 0;
    async function worker() {
      while (idx < todo.length && NA === me && tok === namesToken) {
        var c = todo[idx++]; me.names[c.cno] = { st: 'loading', name: '' };
        try { var r = await VS.fetchBill(c.cno); if (r && r.ok && r.name) { me.names[c.cno] = { st: 'ok', name: r.name }; got++; } else { me.names[c.cno] = { st: 'fail', name: '' }; bad++; } }
        catch (e) { me.names[c.cno] = { st: 'fail', name: '' }; bad++; }
        if (NA === me && NA.step === 'accounts') NAUI.refreshCons();
      }
    }
    await Promise.all([worker(), worker(), worker(), worker()]);
    if (NA === me && todo.length) diag('page', 'consumer names', got > 0 || !todo.length, got + ' read from the official app service, ' + bad + ' without a name');
  };
  NAUI.addConsumer = async function () {
    var ai = await Drv.d('addConsumerInfo').catch(function () { return null; });
    if (ai && ai.inline) {
      NA.addBox.inline = true;
      NA.addBox.bus = ai.bus || NA.addBox.bus || [];
      NA.addBox.types = ai.types || NA.addBox.types || [];
      NA.addBox.open = true;
      NA.addBox.otpMode = !!ai.otpVisible;
      NA.err = '';
      rerender(true);
      return;
    }
    busy(t('Opening Add Consumer...'));
    var a = await act('click Add Consumer', function () { return Drv.d('click', SP.addConsumer); }, 7000);
    if (a.r && a.r.ok === false) return fail(t('Could Not Find The Add Consumer Button'));
    NA.back = 'accounts'; await NAUI.toGeneric(t('Add Consumer'));
  };
  NAUI.doAddConsumer = async function () {
    readInputs();
    var cno = String(NA.addBox.cno || '').replace(/\D/g, '');
    var bu = String(NA.addBox.bu || '').trim();
    if (cno.length !== 12) return fail(t('Enter 12-Digit Consumer Number'));
    if (!bu) return fail(t('Select Billing Unit'));
    busy(t('Adding Consumer To Account...'));
    try {
      if (NA.addBox.type) await Drv.d('setSelectById', 'consumerType', NA.addBox.type).catch(function () {});
      await Drv.d('fillById', 'consumerNumber', cno);
      var br = await Drv.d('setSelectById', 'BU', bu).catch(function () { return null; });
      if (!br || !br.ok) await Drv.d('fillById', 'BU', bu).catch(function () {});
      var a = await act('click Add (#addButton)', function () { return Drv.d('click', SP.addConsumer); }, 7000);
      if (a.r && a.r.ok === false) return fail(t('Could Not Find The Add Consumer Button'));
      var s = await snap(), errs = siteErrors(s, a.msgs);
      var ai = await Drv.d('addConsumerInfo').catch(function () { return null; });
      if (ai && ai.otpVisible) {
        NA.addBox.otpMode = true;
        NA.addBox.msg = errs[0] || t('OTP Sent To Consumer Registered Mobile. Enter OTP Below.');
        NA.busy = ''; NA.err = '';
        diag('page', 'add consumer otp shown', true, 'otp box visible');
        return rerender(true);
      }
      if (errs.length && !/success|added|sent/i.test(errs[0])) return fail(errs[0]);
      NA.addBox.open = false; NA.addBox.cno = ''; NA.addBox.bu = ''; NA.addBox.otp = ''; NA.addBox.otpMode = false;
      NA.busy = ''; toast(t('Consumer Added'));
      return NAUI.toAccounts();
    } catch (e) { fail(e.message || String(e)); }
  };
  NAUI.submitAddOtp = async function () {
    readInputs();
    var otp = String(NA.addBox.otp || '').trim();
    if (!otp) return fail(t('Enter Add-Consumer OTP'));
    busy(t('Verifying Add-Consumer OTP...'));
    try {
      await Drv.d('fillById', 'txtOTP', otp);
      var a = await act('click Submit OTP (#btnSubmitOTP)', function () { return Drv.d('click', SP.addOtpSubmit); }, 7000);
      var s = await snap(), errs = siteErrors(s, a.msgs);
      var ai = await Drv.d('addConsumerInfo').catch(function () { return null; });
      if (ai && ai.otpVisible && errs.length && !/success|added/i.test(errs[0])) return fail(errs[0]);
      NA.addBox.open = false; NA.addBox.otpMode = false; NA.addBox.otp = ''; NA.addBox.cno = ''; NA.addBox.msg = '';
      NA.busy = ''; toast(t('Consumer Added Successfully'));
      return NAUI.toAccounts();
    } catch (e) { fail(e.message || String(e)); }
  };
  NAUI.removeSelected = async function () {
    var list = Object.keys(NA.selectedCnos || {}).filter(function (k) { return NA.selectedCnos[k]; });
    if (!list.length) return;
    if (!(await H.confirmBox(t('Remove Selected Consumers?'), t('Remove') + ' ' + list.length + ' ' + t('Consumer(s) From Your MSEDCL WSS Account?'), t('Remove'), true))) return;
    busy(t('Removing Selected Consumers...'));
    var done = 0, errs = [];
    for (var i = 0; i < list.length; i++) {
      var cno = list[i];
      var s = await Drv.d('selectConsumer', cno).catch(function () { return null; });
      if (!s || !s.ok) { errs.push(cno); continue; }
      var a = await act('click Remove (#removeFromAccountButton)', function () { return Drv.d('click', SP.removeConsumer); }, 6000);
      if (a.r && a.r.ok) done++; else errs.push(cno);
      await sleep(450);
    }
    diag('page', 'bulk remove consumers', done > 0, 'removed ' + done + ' of ' + list.length);
    NA.selectedCnos = {};
    if (list.indexOf(NA.sel) >= 0) NA.sel = '';
    NA.busy = '';
    if (done) toast(t('Removed') + ' ' + done + ' ' + t('Consumer(s)'));
    else if (errs.length) NA.err = t('Could Not Remove Selected Consumers. Open Official Page To Check.');
    return NAUI.toAccounts();
  };

  /* ---- Arrears & SD Arrears Gate screen (Name / Address / Load) ---- */
  NAUI.views.arrears = function () {
    var ar = NA.arrears || { arrears: 0, sdArrears: 0 };
    var body = stepsBar() +
      '<div class="card" style="border-color:rgba(239,68,68,.7);background:rgba(239,68,68,.08)">' +
      '<div class="row" style="gap:8px;color:var(--cr)">' + ic('alert', 22) + '<b style="font-size:16px">' + t('Arrears Pending — Cannot Apply') + '</b></div>' +
      '<div class="small muted" style="margin-top:6px">' + t('Current Arrears And Security Deposit Arrears Must Be 0 Or Negative Before Applying.') + '</div>' +
      '<div class="card" style="margin-top:10px;background:var(--bg2)">' +
      '<div class="row between" style="padding:4px 0"><span class="small">' + t('Current Arrears') + '</span><b class="mono" style="color:' + (ar.arrears > 0 ? 'var(--cr)' : 'var(--cg)') + '">\u20B9' + esc(ar.arrears) + '</b></div>' +
      '<div class="row between" style="padding:4px 0;border-top:1px solid var(--line)"><span class="small">' + t('Current SD Arrears') + '</span><b class="mono" style="color:' + (ar.sdArrears > 0 ? 'var(--cr)' : 'var(--cg)') + '">\u20B9' + esc(ar.sdArrears) + '</b></div>' +
      '</div>' +
      '<div class="small" style="margin-top:10px;font-weight:600;color:var(--cr)">' + t('Arrears Pending — Kindly Pay First And Apply After 24 Hours') + '</div>' +
      '<div class="inprow" style="margin-top:12px;gap:8px">' +
      '<button class="btn pri" style="flex:1" onclick="NAUI.payArrearsNow()">' + ic('bill', 17) + ' ' + t('Pay Bill Now') + '</button>' +
      '<button class="btn out" style="flex:1" onclick="NAUI.backFromArrears()">' + t('OK / Back') + '</button>' +
      '</div></div>';
    return { body: body, title: t('Arrears Check') };
  };
  NAUI.payArrearsNow = function () {
    var cno = NA.sel || '';
    UI.billCno = cno;
    UI.tab('bill');
    if (cno) setTimeout(function () { UI.getBill(); }, 60);
  };
  NAUI.backFromArrears = async function () {
    NA.arrears = null;
    await NAUI.toAccounts();
  };

  NAUI.openForm = async function () {
    if (!NA.sel) return;
    var svc = NA.service || 'name';
    var btnSpec = svc === 'address' ? SP.corrAddress : (svc === 'load' ? SP.loadChange : SP.changeName);
    busy(t('Opening') + ' ' + serviceLabel() + '...');
    var s = await Drv.d('selectConsumer', NA.sel);
    diag('field', 'select consumer', !!(s && s.ok), JSON.stringify(s));
    var a = await act('click ' + serviceLabel(), function () { return Drv.d('click', btnSpec); }, 9000);
    var w = null;
    if (svc === 'name') {
      for (var i = 0; i < 8; i++) { w = await classify(); if (w.kind === 'form') break; await sleep(800); }
    } else {
      await sleep(700);
      w = await classify();
    }
    var ar = await Drv.d('readArrears').catch(function () { return null; });
    if (ar && ar.found) {
      var gate = P.checkArrearsGate(ar.arrearsRaw, ar.sdArrearsRaw);
      diag('page', 'arrears gate', gate.allowed, 'arrears=' + gate.arrears + ', sd=' + gate.sdArrears + ', src=' + ar.src);
      if (gate.blocked) {
        NA.arrears = gate;
        NA.busy = '';
        return setStep('arrears');
      }
    }
    if (svc !== 'name') {
      var errsOther = siteErrors(w && w.s, a.msgs);
      if (errsOther.length && w && w.kind === 'accounts') return fail(errsOther[0]);
      NA.back = 'accounts';
      return NAUI.toGeneric(serviceLabel(), t('Complete The Official Form Below Or Tap Open Official Page.'));
    }
    if (!w || w.kind !== 'form') {
      var errs = siteErrors(w && w.s, a.msgs);
      if (errs.length) return fail(errs[0]);
      diag('page', 'expected change-of-name form', false, w ? w.kind : 'none');
      NA.back = 'accounts'; return NAUI.toGeneric(t('Change Of Name'), t('The App Could Not Match This Page. You Can Fill It Here Or Open The Official Page.'));
    }
    await readFormPage(w.s);
    NA.busy = ''; setStep('form');
  };
  async function readFormPage(s) {
    var tt = await Drv.d('options', SP.title).catch(function () { return null; });
    var rr = await Drv.d('options', SP.reason).catch(function () { return null; });
    var okOpt = function (o) { return o && o.t && !/^[-\s]*select|^choose|^\s*$/i.test(o.t); };
    NA.f.titles = tt && tt.ok ? tt.options.filter(okOpt).map(function (o) { return o.t; }) : [];
    NA.f.reasons = rr && rr.ok ? rr.options.filter(okOpt).map(function (o) { return o.t; }) : [];
    diag('page', 'title options', NA.f.titles.length > 0, NA.f.titles.join(', '));
    diag('page', 'reason options', NA.f.reasons.length > 0, NA.f.reasons.length + ' reasons');
    // required marks come from the site's own labels (an asterisk)
    NA.f.req = {};
    (s.fields || []).forEach(function (f) {
      if (!f.vis || f.ro || !/\*/.test(f.label)) return;
      var L = f.label.toLowerCase();
      ['first', 'last', 'middle', 'email', 'mobile', 'reason', 'place'].forEach(function (k) { if (L.indexOf(k) >= 0 || (k === 'reason' && /purpose|reason/.test(L))) NA.f.req[k] = true; });
    });
    var kv = await Drv.d('kv').catch(function () { return []; });
    var want = /consumer\s*(number|no|name)|billing|sub.?category|meter|address|application date/i;
    var seen = {};
    NA.old = (kv || []).filter(function (r) { var k = r[0].toLowerCase(); if (!want.test(k) || !r[1] || seen[k] || /^(-+\s*select)/i.test(r[1])) return false; seen[k] = 1; return true; }).slice(0, 8);
    var def = NA.f.reasons.filter(function (x) { return NA.mode === 'spell' ? /spell|correct/i.test(x) : false; })[0];
    if (def && !NA.f.reason) NA.f.reason = def;
    if (!NA.f.mobile && NA.custMobile) NA.f.mobile = NA.custMobile;
  }
  // Title + names. M/S (a firm / society): the Title and ONE single-line Name (the whole organisation name); no First / Middle / Last.
  // Anything else: compact Title + First row and Middle + Last row. Names are always UPPERCASE.
  function titleNames(F, titles) {
    var sel = '<select class="inp" data-k="f.title"><option value="">' + t('Select') + '</option>' + titles.map(function (x) { return '<option ' + (F.title === x ? 'selected' : '') + ' value="' + esc(x) + '">' + esc(x) + '</option>'; }).join('') + '</select>';
    var nm = function (key, val) { return 'class="inp" data-k="f.' + key + '" autocomplete="off" autocapitalize="characters" style="text-transform:uppercase" value="' + esc(val) + '"'; };
    if (P.isMS(F.title)) {
      return '<div class="field"><label>' + t('Title') + ' *</label>' + sel + '</div>' +
        '<div class="field"><label>' + t('Name') + ' *</label><input ' + nm('first', F.first) + ' placeholder="' + t('Full Organisation Or Society Name') + '"></div>';
    }
    return '<div class="inprow"><div class="field" style="flex:0 0 36%"><label>' + t('Title') + ' *</label>' + sel + '</div>' +
      '<div class="field" style="flex:1"><label>' + t('First Name') + ' *</label><input ' + nm('first', F.first) + '></div></div>' +
      '<div class="inprow"><div class="field" style="flex:1"><label>' + t('Middle Name') + '</label><input ' + nm('middle', F.middle) + '></div>' +
      '<div class="field" style="flex:1"><label>' + t('Last Name') + (F.req && F.req.last ? ' *' : '') + '</label><input ' + nm('last', F.last) + '></div></div>';
  }
  NAUI.views.form = function () {
    var F = NA.f, n = fullName(), req = F.req || {};
    var titles = F.titles.length ? F.titles : [];
    var body = stepsBar() + errBox() + busyBox() +
      (F.mmBanner ? '<div class="warn" style="border-color:rgba(200,150,40,.7)">' + ic('alert', 16) + '<div><b>' + t('Name Does Not Match Aadhaar - Edit The Name Below And Verify Again') + '</b>' + (F.mmBanner.trim() ? '<div class="small" style="margin-top:6px">' + esc(F.mmBanner) + '</div>' : '') + '</div></div>' : '') +
      '<div class="row between"><div class="sec" style="margin:0">' + t('New Consumer Details') + '</div><span id="nm-count" class="chip ' + (n.length >= P.NAME_MAX ? 'c-r' : 'c-c') + '">' + t('Name Length') + ': ' + n.length + ' / ' + P.NAME_MAX + '</span></div>' +
      '<div class="card" style="display:flex;flex-direction:column;gap:10px">' +
      (NA.old.length ? '<div class="small muted">' + NA.old.map(function (r) { return esc(r[0].replace(/[:*\s]+$/, '')) + ': <b>' + esc(r[1]) + '</b>'; }).join(' \u2022 ') + '</div>' : '') +
      titleNames(F, titles) +
      '<div class="field"><label>' + t('Consumer Full Name (Auto)') + '</label><input class="inp" id="nm-full" readonly value="' + esc(n) + '"></div>' +
      '<div class="inprow"><div class="field" style="flex:1"><label>' + t('Email') + ' *</label><input class="inp" data-k="f.email" type="email" autocomplete="off" autocapitalize="off" value="' + esc(F.email) + '"></div>' +
      '<div class="field" style="flex:1"><label>' + t('Mobile') + ' *</label><input class="inp mono" data-k="f.mobile" inputmode="tel" maxlength="10" value="' + esc(F.mobile) + '"></div></div>' +
      '<div class="field"><label>' + t('Reason') + ' *</label><select class="inp" data-k="f.reason"><option value="">' + t('Select') + '</option>' + F.reasons.map(function (x) { return '<option ' + (F.reason === x ? 'selected' : '') + ' value="' + esc(x) + '">' + esc(x) + '</option>'; }).join('') + '</select></div></div>' +
      (!titles.length || !F.reasons.length ? '<div class="warn">' + ic('alert', 16) + '<div>' + t('The Official Page Did Not Give The Full Title Or Reason List. Open The Official Page For This Step.') + '</div></div>' : '') +
      '<button class="btn pri" ' + (NA.busy ? 'disabled' : '') + ' onclick="NAUI.page1Next()">' + t('Next') + ' ' + ic('right', 18) + '</button>' + fallbackLink();
    return { body: body, title: t('Change Of Name') };
  };
  NAUI.page1Next = async function () {
    readInputs(); var F = NA.f;
    if (!F.title) return fail(t('Select A Title'));
    var ms = P.isMS(F.title);
    if (ms) { F.middle = ''; F.last = ''; }
    if (!F.first.trim()) return fail(ms ? t('Enter The Name') : t('Enter The First Name'));
    if (!ms && NA.f.req.last && !F.last.trim()) return fail(t('Enter The Last Name'));
    if (fullName().length > P.NAME_MAX) return fail(t('Name Is Longer Than 50 Characters'));
    if (!P.validEmail(F.email)) return fail(t('Enter A Valid Email'));
    if (!P.validMobile(F.mobile)) return fail(t('Enter A Valid 10 Digit Mobile Number'));
    if (!F.reason) return fail(t('Select A Reason'));
    busy(t('Filling The Official Form...')); NA.failed = [];
    await fillSite('Title', SP.title, F.title, true);
    await fillSite(ms ? 'Name' : 'First Name', SP.first, P.upName(F.first.trim()), true);
    if (!ms && F.middle.trim()) await fillSite('Middle Name', SP.middle, F.middle.trim(), true);
    if (!ms && F.last.trim()) await fillSite('Last Name', SP.last, F.last.trim(), true);
    await fillSite('Email', SP.email, F.email.trim(), true);
    await fillSite('Mobile', SP.mobile, F.mobile.trim(), true);
    await fillSite('Reason', SP.reason, F.reason, true);
    var full = await Drv.d('read', SP.full).catch(function () { return null; });
    F.siteFull = full && full.ok ? String(full.value || '') : '';
    if (full && full.ok && F.siteFull.trim().toLowerCase() !== fullName().toLowerCase()) {
      diag('field', 'full name compare', false, 'site shows "' + F.siteFull + '" app composed "' + fullName() + '"');
      if (!full.ro) await fillSite('Full Name', SP.full, fullName(), false);
    } else diag('field', 'full name compare', true, F.siteFull);
    if (NA.failed.length) return fail(t('Could Not Fill On The Official Page') + ': ' + NA.failed.join(', ') + '.');
    F.mmBanner = '';
    await NAUI.loadAadhaar();
  };

  /* ---- page 2: Aadhaar (only what the official page offers) ----
   * v1.1.2: the number is typed into the official box key by key (its script masks the box and builds the real number from each key); the page's own
   * alerts are shown as an ERROR under the button, and the linked-mobile box appears only when the page really returned a number. */
  NAUI.loadAadhaar = async function () {
    var s = await snap(); var A = NA.aad;
    A.consent = false; A.sent = false; A.mobile = ''; A.last4 = ''; A.mobEdit = false; A.err = ''; A.msg = ''; A.verified = false; A.no = ''; A.otp = ''; A.mob = ''; A.done = false; A.tried = 0; A.nameMismatch = false; A.mmMsg = '';
    var cons = await Drv.d('has', SP.aadConsent).catch(function () { return { ok: false }; });
    var no = await Drv.d('has', SP.aadNo).catch(function () { return { ok: false }; });     // the number box is hidden until the consent tick: look for it even when hidden
    A.siteHas = !!(cons && cons.ok) || !!(no && no.ok);
    A.hasNo = !!(no && no.ok);
    var low = (s && s.text || '').split(/\n/).filter(function (l) { return /aadhaar|aadhar/i.test(l); });
    A.note = (low.filter(function (l) { return /optional|mandatory|compulsory|required/i.test(l); })[0] || low[0] || '').slice(0, 260);
    var mand = await Drv.d('hid', 'hdnIsAadharMandatory').catch(function () { return { ok: false }; });
    A.waived = P.aadhaarWaived(fullName());
    if (mand && mand.ok) A.required = mand.v === 'Y' && !A.waived; else A.required = !/optional/i.test(A.note) && A.hasNo && !A.waived;
    A.optional = !A.required;
    diag('page', 'aadhaar section', A.siteHas, 'consent=' + !!(cons && cons.ok) + ' number=' + A.hasNo + ' mandatoryFlag=' + (mand && mand.ok ? mand.v : 'n/a') + ' waivedByName=' + A.waived + ' required=' + A.required);
    NA.busy = ''; setStep('aadhaar');
  };
  function aadLive(no) { return no.length === 12 && !P.validAadhaar(no); }
  NAUI.views.aadhaar = function () {
    var A = NA.aad;
    var body = stepsBar() + errBox() + busyBox() + '<div class="sec">' + t('Aadhaar Authentication') + '</div>';
    if (!A.siteHas) {
      body += '<div class="card empty">' + ic('shield', 28) + '<div>' + t('The Official Page Has No Aadhaar Step For This Consumer.') + '</div></div>';
    } else {
      body += (A.note ? '<div class="card small" style="color:var(--acc)">' + esc(A.note) + '</div>' : '') +
        (A.required ? '<div class="chip c-a" style="align-self:flex-start">' + t('Aadhaar Verification Is Needed For This Consumer') + '</div>' : (A.waived ? '<div class="chip c-c" style="align-self:flex-start">' + t('Not Needed For This Name') + '</div>' : '')) +
        '<div class="card">' + tick('aad.consent', t('I Give My Consent To Use Aadhaar For Authentication.'), A.consent) + '</div>';
      if (A.consent && A.hasNo) {
        var bad = aadLive(A.no);
        body += fld(t('Aadhaar Number'), 'aad.no', { mono: 1, inputmode: 'numeric', max: 12 }) +
          '<div id="aad-bad" class="tiny" style="color:var(--cr);' + (bad ? '' : 'display:none') + '">' + t('This Aadhaar Number Looks Invalid, Please Check') + '</div>' +
          '<button id="aad-gen" class="btn pri" ' + (P.validAadhaar(A.no) && !NA.busy ? '' : 'disabled') + ' onclick="NAUI.aadGen()">' + t(A.sent ? 'Send OTP Again' : 'Generate OTP') + '</button>';
        if (A.nameMismatch) body += '<div class="warn" id="aad-name" style="border-color:rgba(200,150,40,.7)">' + ic('alert', 16) + '<div><b>' + t('Name Does Not Match Aadhaar - Edit The Name Below And Verify Again') + '</b><div class="small" style="margin-top:6px">' + t('The OTP Was Right. The Official Site Compared The Name With The Aadhaar Record.') + '</div><div class="small" style="margin-top:6px"><b>' + t('The Official Site Said') + ':</b> ' + esc(A.mmMsg) + '</div>' +
          '<div class="small" style="margin-top:6px">' + t('After You Edit The Name You Need A New OTP: Generate OTP And Verify Again.') + '</div><button class="btn pri sm" style="margin-top:8px" onclick="NAUI.mmEdit()">' + ic('back', 15) + t('Edit The Name') + '</button></div></div>';
        if (A.err) body += '<div class="warn" id="aad-err" style="border-color:rgba(200,80,70,.5)">' + ic('alert', 16) + '<div><b>' + t('The Official Site Said') + ':</b> ' + esc(A.err) + '<div style="margin-top:6px"><button class="btn ghost sm" onclick="NAUI.diag()">' + ic('info', 14) + t('Diagnostics') + '</button></div></div></div>';
        if (A.sent) {
          if (A.mobile) body += '<div class="card glow"><div class="tiny muted">' + t('Aadhaar Linked Mobile (As Shown By The Official Site)') + '</div><div class="mono" style="font-size:20px;font-weight:700;margin-top:4px">' + esc(A.mobile) + '</div></div>';
          else if (A.last4) body += '<div class="card"><div class="small">' + t('The Official Site Sent The OTP To A Mobile Ending') + ' <b class="mono">' + esc(A.last4) + '</b></div></div>';
          if (A.msg) body += '<div class="card small acc">' + esc(A.msg) + '</div>';
          if (!A.mobile && A.mobEdit) body += fld(t('Aadhaar Linked Mobile (10 Digits)'), 'aad.mob', { mono: 1, inputmode: 'numeric', max: 10, req: 1 });
          body += fld(t('Aadhaar OTP'), 'aad.otp', { mono: 1, inputmode: 'numeric', max: 8 }) +
            '<button class="btn pri" ' + (NA.busy ? 'disabled' : '') + ' onclick="NAUI.aadVerify()">' + t('Verify') + '</button>' +
            (A.verified ? '<div class="chip c-a">' + ic('check', 12) + ' ' + t('Verified') + '</div>' : '');
        }
      } else if (A.consent && !A.hasNo) body += '<div class="small muted">' + t('Consent Noted. The Official Page Asks No Aadhaar Number Here.') + '</div>';
    }
    body += '<div class="btns2"><button class="btn out" onclick="NAUI.back()">' + ic('back', 17) + t('Back') + '</button>' +
      '<button class="btn pri" ' + (NA.busy ? 'disabled' : '') + ' onclick="NAUI.aadNext()">' + ((A.optional && !A.verified) ? t('Skip') : t('Next')) + ' ' + ic('right', 17) + '</button></div>' + fallbackLink() + privacy();
    return { body: body, title: t('Aadhaar') };
  };
  NAUI.mmEdit = function () { readInputs(); NA.f.mmBanner = NA.aad.mmMsg || ' '; setStep('form'); };   // back to the name fields; everything else stays as typed
  NAUI.aadConsent = async function () {
    var A = NA.aad; A.sent = false; A.verified = false; A.err = ''; busy(t('Updating The Official Page...'));
    await fillSite('Aadhaar Consent', SP.aadConsent, A.consent, false);
    await sleep(500);
    var no = await Drv.d('has', SP.aadNo).catch(function () { return { ok: false }; });
    A.hasNo = !!(no && no.ok); NA.busy = ''; rerender(true);
  };
  function aadBtns() {
    return { gen: { ids: ['btnUIDAIGenerateOTP'], any: ['generate otp', 'get otp', 'send otp'], not: ['verify', 'submit', 'regenerate'], noNav: true, after: SP.aadNo },
             ver: { ids: ['btnUIDAIVerifyOTP'], any: ['verify otp', 'verify', 'validate', 'authenticate', 'confirm otp'], not: ['generate', 'resend'], noNav: true, after: SP.aadNo } };
  }
  async function aadState() { return Drv.d('aadhaarState').catch(function () { return {}; }); }
  NAUI.aadGen = async function () {
    readInputs(); var A = NA.aad; A.err = ''; A.tried++;
    if (!P.validAadhaar(A.no)) { return fail(t('This Aadhaar Number Looks Invalid, Please Check')); }
    busy(t('Asking The Official Site To Send The Aadhaar OTP...'));
    await Drv.msgs(); await Drv.ev('__vsd.drain()').catch(function () {});
    var fr = await Drv.d('fillAadhaar', A.no).catch(function (e) { return { ok: false, err: e.message }; });   // typed key by key; only lengths come back
    diag('aadhaar', 'typed into the official box', fr && fr.ok, 'typed length ' + (fr && fr.typed) + ' sent ' + (fr && fr.sent) + ' | box #' + ((fr && fr.id) || '?') + ' via ' + ((fr && fr.via) || '?') + ' | shows ' + (fr && fr.shown) + ' chars (masked ' + (fr && fr.masked ? 'yes' : 'no') + ') | hidden #' + ((fr && fr.hidId) || '-') + ' holds ' + (fr && fr.hidLen) + ' digits' + ((fr && fr.err) ? ' | ' + fr.err : ''));
    if (!fr || !fr.ok) { A.err = t('The App Could Not Enter The Aadhaar Number On The Official Page.') + ' (' + t('Typed') + ' ' + ((fr && fr.typed) || 0) + ', ' + t('Official Page Holds') + ' ' + (fr && fr.hidLen >= 0 ? fr.hidLen : '?') + ')'; return fail(A.err); }
    await sleep(900);                                                  // the page may fetch the linked mobile on its own while / after the number is typed
    var st0 = await aadState();
    var b = aadBtns();
    var a = await act('click Aadhaar Generate OTP', function () { return Drv.d('click', b.gen); }, 6000);
    if (a.r && a.r.ok === false) { diag('aadhaar', 'generate button', false, (a.r && a.r.err) || 'not found'); return fail(t('Could Not Find The Aadhaar Generate OTP Button')); }
    var st = {}, t0 = Date.now(), rep = P.aadhaarReply(a.msgs), allMsgs = a.msgs.slice();
    for (;;) {                                                         // wait (up to ~10 s) for the page's answer: an alert, or the mobile box filling
      st = await aadState();
      var more = []; await pullMsgs(more); more.forEach(function (x) { if (allMsgs.indexOf(x) < 0) allMsgs.push(x); });
      rep = P.aadhaarReply(allMsgs);
      if (rep.error || st.mob || (st.last4 && rep.ok) || Date.now() - t0 > 10000) break;
      if (rep.ok && Date.now() - t0 > 2500) break;
      await sleep(500);
    }
    diag('aadhaar', 'generate result', !rep.error && (rep.ok || !!st.last4), 'button #' + (st.genId || '?') + ' | site messages: ' + (allMsgs.length ? allMsgs.join(' / ') : '(none)') + ' | mobile box ' + (st.mob ? 'filled' : 'empty') + ' (#' + (st.mobId || '?') + ', ' + (st.mobEditable ? 'editable' : 'read only') + ') | last-4 sent by site: ' + (st.last4 ? 'yes' : 'no') + ' | OTP row ' + (st.row2Vis ? 'shown' : 'hidden'));
    if (rep.error || (!rep.ok && !st.last4 && !st.mob)) {
      A.sent = false; A.mobile = ''; A.last4 = '';
      A.err = rep.error || t('No Answer From The Official Site. Check The Number And Try Again.');
      NA.busy = ''; return rerender(true);
    }
    A.sent = true; A.mobile = st.mob || ''; A.last4 = st.last4 || ''; A.mobEdit = !st.mob && !!st.mobEditable; A.msg = (rep.text || '').slice(0, 240);
    NA.busy = ''; rerender(true);
  };
  NAUI.aadVerify = async function () {
    readInputs(); var A = NA.aad; A.err = ''; if (!A.otp.trim()) return fail(t('Enter The OTP'));
    if (A.mobEdit && !A.mobile) {
      if (!/^[6-9]\d{9}$/.test(A.mob.trim())) return fail(t('Enter The 10 Digit Aadhaar Linked Mobile Number'));
      if (A.last4 && A.mob.trim().slice(-4) !== A.last4) return fail(t('This Mobile Does Not End With The Digits The Official Site Gave'));
    }
    busy(t('Verifying With The Official Site...'));
    await Drv.msgs(); await Drv.ev('__vsd.drain()').catch(function () {});
    var before = (await snap() || {}).text || '';
    if (A.mobEdit && !A.mobile) { var mr = await Drv.d('fillAadhaarMobile', A.mob.trim()).catch(function () { return { ok: false }; }); diag('aadhaar', 'typed linked mobile', mr && mr.ok, 'length ' + A.mob.trim().length); }
    var f = await Drv.d('fill', { ids: ['txtUIDAIOTP'], tag: 'input', any: ['aadhaar otp', 'aadhar otp', 'aadotp', 'enter otp', 'otp'], notType: NOT_BOX, editable: true, after: SP.aadNo }, A.otp.trim());
    diag('field', 'Aadhaar OTP', f && f.ok, (f && f.err) || ('#' + ((f && f.matched && f.matched.id) || '?')));
    if (!f || !f.ok) return fail(t('Could Not Find The Aadhaar OTP Box'));
    var b = aadBtns();
    var a = await act('click Aadhaar Verify', function () { return Drv.d('click', b.ver); }, 6000);
    if (a.r && a.r.ok === false) return fail(t('Could Not Find The Aadhaar Verify Button'));
    var st = {}, t0 = Date.now(), all = a.msgs.slice();
    for (;;) { st = await aadState(); var more = []; await pullMsgs(more); more.forEach(function (x) { if (all.indexOf(x) < 0) all.push(x); }); if (st.authed === 'Y' || all.length || Date.now() - t0 > 8000) break; await sleep(500); }
    var s = await snap(); var delta = deltaLines(before, s && s.text).join(' \u2022 ');
    var rep = P.aadhaarReply(all);
    A.verified = st.authed === 'Y';
    diag('aadhaar', 'verify result', A.verified, 'button #' + (st.verId || '?') + ' | authenticated flag ' + (st.authed || '?') + ' | site messages: ' + (all.length ? all.join(' / ') : '(none)'));
    A.msg = A.verified ? (rep.text || t('Verified')).slice(0, 240) : ''; wipeAad(); A.no = ''; A.otp = '';
    A.nameMismatch = false; A.mmMsg = '';
    if (!A.verified && (P.aadhaarNameMismatch(all) || P.aadhaarNameMismatch(delta))) {          // 1.1.4: OTP was right, the NAME is the problem: a clear state, not a failure
      A.nameMismatch = true; A.mmMsg = (all.filter(function (x) { return P.aadhaarNameMismatch(x); })[0] || delta).slice(0, 300); A.err = '';
      diag('aadhaar', 'name does not match Aadhaar', true, 'the person is sent back to the name fields; a fresh Generate OTP is needed after the edit');
    } else if (!A.verified) A.err = rep.error || rep.text || delta.slice(0, 240) || t('No Answer From The Official Site. Check And Try Again.');
    NA.busy = ''; rerender(true);
  };
  // Aadhaar number and OTP live only while this page is open: wipe the boxes too, or the next re-render would read them back
  function wipeAad() { var A = NA.aad; A.no = ''; A.otp = ''; Array.prototype.forEach.call(root().querySelectorAll('[data-k="aad.no"],[data-k="aad.otp"]'), function (e) { e.value = ''; }); }
  NAUI.aadNext = async function () {
    readInputs(); var A = NA.aad;
    if (A.required && !A.verified) return fail(t('Aadhaar Verification Needed'));
    if (A.verified && A.mobEdit && !A.mobile) {   // the official page wants the linked mobile typed in before it will accept the form
      var st = await aadState();
      if (st.mobEditable && !st.mob && /^[6-9]\d{9}$/.test(A.mob.trim())) await Drv.d('fillAadhaarMobile', A.mob.trim()).catch(function () {});
    }
    A.mob = ''; wipeAad(); NA.busy = ''; NAUI.toConfirm();
  };

  /* ---- page 3: declaration, place, OTP, submit ---- */
  NAUI.toConfirm = async function () {
    var s = await snap(); var P3 = NA.p3;
    P3.otpFields = otpFieldsOf(s || { fields: [] }).map(function (f) { return { i: f.i, label: f.label || f.id || f.name, id: f.id, name: f.name }; });
    P3.sent = false; P3.otp = {}; P3.msg = '';
    setStep('confirm');
  };
  NAUI.views.confirm = function () {
    var P3 = NA.p3, F = NA.f;
    var body = stepsBar() + errBox() + busyBox() +
      '<div class="card"><div class="kv">' + t('New Name') + ': <b>' + esc(fullName()) + '</b></div><div class="kv">' + t('Consumer No') + ': <b class="mono">' + esc(NA.sel) + '</b></div><div class="kv">' + t('Reason') + ': <b>' + esc(F.reason) + '</b></div>' +
      '<div class="kv">' + t('Email') + ': <b>' + esc(F.email) + '</b> \u2022 ' + t('Mobile') + ': <b class="mono">' + esc(F.mobile) + '</b></div></div>' +
      '<div class="card">' + tick('p3.agree', t('I Agree To The Terms And Conditions (As On The Official Site)'), P3.agree) +
        '<div id="decl-st" class="tiny">' + declStHtml() + '</div></div>' +
      fld(t('Place'), 'p3.place', { cap: 'words' }) +
      '<button class="btn out" ' + (NA.busy ? 'disabled' : '') + ' onclick="NAUI.genOtp()">' + ic('msg', 17) + (P3.sent ? t('Resend OTP') : t('Generate OTP (Mobile + Email)')) + '</button>';
    if (P3.sent) {
      body += (P3.msg ? '<div class="card small acc"><div class="tiny muted">' + t('OTP Sent To') + '</div>' + esc(P3.msg) + '</div>' : '');
      body += P3.otpFields.length ? P3.otpFields.map(function (f) {
        return '<div class="field"><label>' + esc(String(f.label).replace(/[:*]+\s*$/, '').trim() || t('OTP')) + '</label><input class="inp mono" data-otp="' + f.i + '" inputmode="numeric" maxlength="8" autocomplete="off" value="' + esc(P3.otp[f.i] || '') + '"></div>';
      }).join('') : '<div class="warn">' + ic('alert', 16) + '<div>' + t('No OTP Box Found On The Official Page. Open The Official Page For This Step.') + '</div></div>';
    }
    body += '<div class="btns2"><button class="btn out" onclick="NAUI.back()">' + ic('back', 17) + t('Back') + '</button><button class="btn pri" ' + (NA.busy || !P3.sent ? 'disabled' : '') + ' onclick="NAUI.submit()">' + t('Submit To MSEDCL') + '</button></div>' +
      '<div class="tiny muted" style="text-align:center">' + t('Nothing Is Sent To MSEDCL Until You Tap Submit And Confirm.') + '</div>' + fallbackLink();
    return { body: body, title: t('Declaration And Submit') };
  };
  NAUI.genOtp = async function () {
    readInputs(); var P3 = NA.p3;
    if (NA.sub) return;
    busy(t('Asking The Official Site To Send The OTP...'));
    var before = (await snap() || {}).text || '';
    var a = await act('click Generate OTP', function () { return Drv.d('click', { ids: ['SubmitButton2'], notIds: ['btnUIDAIGenerateOTP', 'btnUIDAIVerifyOTP'], any: ['generate otp', 'get otp', 'send otp', 'resend otp'], not: ['aadhaar', 'aadhar', 'verify', 'submit'], noNav: true, last: true }); }, 6000);
    if (a.r && a.r.ok === false) return fail(t('Could Not Find The Generate OTP Button'));
    await sleep(900);
    var more = []; await pullMsgs(more); more.forEach(function (x) { if (a.msgs.indexOf(x) < 0) a.msgs.push(x); });
    var s = await snap();
    var delta = deltaLines(before, s && s.text).join(' \u2022 ');
    P3.msg = (a.msgs.join(' ') || delta).slice(0, 400);   // the official page's own pop-up: where the OTP went (mobile / email), exactly as it words it
    diag('page', 'otp pop-up', !!P3.msg, 'button #' + ((a.r && a.r.id) || '?') + ' | ' + (P3.msg || '(no pop-up text)'));
    P3.otpFields = otpFieldsOf(s || { fields: [] }).map(function (f) { return { i: f.i, label: f.label || f.id || f.name, id: f.id, name: f.name }; });
    P3.sent = true; NA.busy = ''; diag('page', 'otp fields', P3.otpFields.length > 0, P3.otpFields.map(function (f) { return f.label; }).join(' / ')); rerender(true);
  };
  /* ---- Submit: ONE tap, verified before it goes out, and the result is read from the page afterwards (1.1.4) ----
   * Why: on 1.1.2 the first Submit WORKED (the site posted the form and loaded a new page), but the app only looked for an application number,
   * did not find it, showed the old confirm screen again and let the person tap Submit twice more. Now the page is marked before the click,
   * so a replaced page is recognised, and once Submit was clicked it can not be clicked again from this screen. */
  async function pageIsAlive(mk) {
    var r = await Drv.ev('window.__vsdMark||""', 6000).then(function (x) { return x; }).catch(function () { return null; });
    var v = r && typeof r === 'object' && 'v' in r ? r.v : r;
    return v === mk;
  }
  async function checkReady() {
    var rd = await Drv.d('submitReady', SP.submit, SP.place).catch(function () { return null; });
    var d = rd && rd.v !== undefined ? rd.v : rd;
    return d || { declaration: false, place: false, otp: false, declFound: false };
  }
  async function tickReal(want) {
    var r = await Drv.d('tickDeclaration', want, SP.declare).catch(function (e) { return { ok: false, err: e.message }; });
    r = (r && r.v !== undefined && r.ok === undefined) ? r.v : r;
    if (!r || !r.ok) { await sleep(400); r = await Drv.d('tickDeclaration', want, SP.declare).catch(function () { return { ok: false }; }); r = (r && r.v !== undefined && r.ok === undefined) ? r.v : r; }   // retry once
    diag('field', 'Declaration (official page ' + (want ? 'tick' : 'untick') + ')', r && r.ok, 'checked=' + (r && r.checked) + ' via ' + ((r && r.how) || '?') + ' tries ' + ((r && r.tries) || 0) + (r && r.err ? ' | ' + r.err : ''));
    return r;
  }
  function declStHtml() {         // small status line under the visible Terms box; updated in place so typing in other boxes is never disturbed
    var o = NA && NA.p3 && NA.p3.officialTick; if (!o) return '';
    return '<div style="margin-top:6px;color:' + (o === 'yes' ? 'var(--ok,#3a9a63)' : 'var(--cr)') + '">' + (o === 'yes' ? '\u2714 ' + t('Ticked On The Official Page') : o === 'no' ? t('Not Ticked On The Official Page Yet') : t('Could Not Check The Official Page Tick')) + '</div>';
  }
  NAUI.syncDecl = async function () {          // the visible "I Agree" box drives the real one, right when it is tapped
    if (!NA || NA.step !== 'confirm' || NA.busy) return;
    var r = await tickReal(!!NA.p3.agree);
    NA.p3.officialTick = r && r.ok ? (r.checked ? 'yes' : 'no') : 'unknown';
    var st = root().querySelector('#decl-st'); if (st) st.innerHTML = declStHtml(); else rerender(true);
  };
  function pageExcerpt(s) { return P.redactDigits(String((s && (s.main || s.text)) || '')).replace(/\s+/g, ' ').trim().slice(0, 420); }
  async function doSubmit() {
    var P3 = NA.p3;
    busy(t('Submitting To MSEDCL...')); NA.failed = [];
    // 1) declaration: real click, verified; Place: typed key by key; OTP boxes
    var tk = await tickReal(true);
    var pl = await Drv.d('fillPlace', P3.place.trim(), SP.place).catch(function () { return { ok: false }; }); pl = (pl && pl.v !== undefined && pl.ok === undefined) ? pl.v : pl;
    diag('field', 'Place', pl && pl.ok, 'typed length ' + P3.place.trim().length + ' | box #' + ((pl && pl.id) || '?'));
    if (!pl || !pl.ok) await fillSite('Place', SP.place, P3.place.trim(), true);
    for (var k = 0; k < P3.otpFields.length; k++) {
      var f = P3.otpFields[k], r = await Drv.d('fillIdx', f.i, String(P3.otp[f.i]).trim()).catch(function () { return { ok: false }; });
      if (!r || !r.ok) { r = await Drv.d('fill', { tag: 'input', any: [f.id, f.name, f.label], notType: NOT_BOX, editable: true }, String(P3.otp[f.i]).trim()); }
      diag('field', 'OTP ' + f.label, r && r.ok, (r && r.err) || '');
      if (!r || !r.ok) NA.failed.push('OTP');
    }
    if (NA.failed.length) return fail(t('Could Not Fill On The Official Page') + ': ' + NA.failed.join(', ') + '.');
    // 2) look at the official page itself BEFORE the click: anything missing is told here, Submit is not sent
    var rd = await checkReady();
    diag('check', 'before submit', !!(rd.declaration && rd.place && rd.otp && rd.submitBtn), 'declaration ticked ' + (rd.declaration ? 'yes' : 'NO') + ' | place filled ' + (rd.place ? 'yes' : 'NO') + ' | otp boxes ' + (rd.otpBoxes || 0) + ' filled ' + (rd.otp ? 'yes' : 'NO') + ' | submit button ' + (rd.submitBtn ? 'found' : 'MISSING'));
    if (!rd.declaration) { P3.officialTick = 'no'; return fail(t('Please Tick The Declaration')); }
    if (!rd.place) return fail(t('Please Enter The Place'));
    if (!rd.otp) return fail(t('Please Enter The OTP'));
    if (!rd.submitBtn) return fail(t('Could Not Find The Submit Button'));
    // 3) mark the page, click once, then watch what the site does
    var mk = await Drv.d('mark'); mk = mk && mk.v !== undefined && typeof mk === 'object' ? mk.v : mk;
    NA.sub = { kind: 'sent', at: Date.now(), appNo: '', text: '', msg: '' };           // from this moment Submit can not be tapped again
    var a = await act('click Submit (person tapped)', function () { return Drv.d('click', SP.submit); }, 20000);
    if (a.r && a.r.ok === false) { NA.sub = null; return fail(t('Could Not Find The Submit Button')); }
    diag('act', 'submit click result', true, 'page changed: ' + (a.navigated ? 'yes' : 'not yet') + ' | alerts: ' + (a.msgs.length ? a.msgs.length : 'none'));
    var t0 = Date.now(), msgs = a.msgs.slice(), res = { kind: 'wait' }, s = null, goneAt = a.navigated ? Date.now() : 0, appNo = '', opened = [];
    busy(t('Waiting For The Official Site To Answer...'));
    while (Date.now() - t0 < 60000) {
      await pullMsgs(msgs, opened);
      var alive = a.navigated ? false : await pageIsAlive(mk);
      if (!alive && !goneAt) goneAt = Date.now();
      s = await snap();
      var text = (s && (s.text || s.main)) || '';
      appNo = P.parseAppNo(text + ' ' + msgs.join(' ') + ' ' + opened.join(' '));   // the site's A1-number popup can be an alert, a modal, or a small window: all three are searched
      res = P.classifySubmit({ appNo: appNo, text: text, msgs: msgs, alive: alive, settledMs: goneAt ? Date.now() - goneAt : 0, elapsed: Date.now() - t0 });
      if (res.kind !== 'wait') break;
      await sleep(900);
    }
    if (res.kind === 'wait') res = { kind: s ? 'unclear' : 'unclear', msg: '' };
    var page = pageExcerpt(s);
    diag('result', 'after submit', res.kind === 'ok', 'result=' + res.kind + ' | application number captured: ' + (appNo ? 'yes, length ' + appNo.length : 'no') + (res.msg ? ' | site message: ' + P.redactDigits(res.msg) : '') + ' | page: ' + (s ? String(s.title || '') + ' | ' + page : '(not readable)'));
    if (res.kind === 'error') {                                                       // the site said no: nothing was submitted, the person may fix it and tap again
      NA.sub = null; P3.otp = {}; NA.busy = '';
      var friendly = /terms/i.test(res.msg) ? t('Please Tick The Declaration') + ' (' + res.msg + ')' : res.msg;
      return fail(t('The Official Site Said') + ': ' + friendly + ' ' + t('Nothing Was Saved. Check The Details.'));
    }
    NA.sub = { kind: res.kind, at: Date.now(), appNo: appNo, text: page, msg: P.redactDigits(res.msg || ''), date: dateIN() };
    if (appNo) {
      NA.appNo = appNo; P3.otp = {}; await saveNewApp();
    }
    P3.otp = {}; NA.busy = ''; setStep('submitted');
  }
  function dateIN() { var d = new Date(); return ('0' + d.getDate()).slice(-2) + '-' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()] + '-' + d.getFullYear(); }
  NAUI.submit = async function () {
    readInputs(); var P3 = NA.p3;
    if (NA.sub || NA.submitting) return;
    if (!P3.agree) return fail(t('Please Tick The Declaration'));
    if (!P3.place.trim()) return fail(t('Please Enter The Place'));
    if (P3.otpFields.some(function (f) { return !String(P3.otp[f.i] || '').trim(); })) return fail(t('Please Enter The OTP'));
    if (!(await H.confirmBox(t('Submit To MSEDCL?'), t('This Sends The Application To MSEDCL. It Cannot Be Taken Back From The App.') + '<br><br><b>' + esc(fullName()) + '</b>', t('Submit')))) return;
    NA.submitting = true;
    try { await doSubmit(); } catch (e) { if (NA.sub && NA.sub.kind === 'sent') { NA.sub = { kind: 'unclear', at: Date.now(), appNo: '', text: '', msg: '' }; NA.busy = ''; setStep('submitted'); } else fail(e.message || String(e)); }
    finally { NA.submitting = false; }
  };
  /* ---- the result screen (1.1.4): the only screen after Submit; Submit can not be tapped from here ---- */
  NAUI.views.submitted = function () {
    var S2 = NA.sub || { kind: 'unclear' }, ok = S2.kind === 'ok', body = stepsBar();
    if (ok) {
      body += '<div class="card glow" style="border-color:rgba(70,170,110,.6);text-align:center"><div class="acc" style="font-size:15px;font-weight:700">' + ic('check', 18) + ' ' + t('Application Submitted') + '</div>' +
        '<div class="tiny muted" style="margin-top:6px">' + t('Application Number') + '</div><div class="mono" id="sub-no" style="font-size:30px;font-weight:800;letter-spacing:1px;margin:4px 0">' + esc(S2.appNo) + '</div>' +
        '<div class="tiny muted">' + esc(S2.date || '') + '</div>' +
        '<div class="row" style="justify-content:center;margin-top:10px;gap:8px"><button class="btn out sm" onclick="NAUI.copyNo()">' + ic('copy', 15) + t('Copy') + '</button><button class="btn out sm" onclick="NAUI.official()">' + ic('ext', 15) + t('Open Official Page') + '</button></div></div>' +
        '<div class="warn" style="border-color:rgba(200,150,40,.6)">' + ic('alert', 16) + '<div><b>' + t('Do Not Submit Again') + '</b><div class="small">' + t('This Application Is Already Sent To MSEDCL. Submitting Again Can Create A Duplicate.') + '</div></div></div>';
      if (S2.msg) body += '<div class="card small"><div class="tiny muted">' + t('The Official Site Said') + '</div>' + esc(S2.msg) + '</div>';
      body += '<div class="card small">' + t('Next: Upload The Documents, Then Pay The Fee On The Official Page Or Here.') + '</div>' +
        '<button class="btn pri" onclick="NAUI.toDocs()">' + t('Continue To Documents And Payment') + ' ' + ic('right', 17) + '</button>';
    } else {
      var probably = S2.kind === 'probably';
      body += '<div class="warn" style="border-color:rgba(200,150,40,.7)">' + ic('alert', 18) + '<div><b>' + (probably ? t('Probably Submitted - Check Your SMS') : t('Result Unclear - Check Your SMS / Official Site Before Submitting Again')) + '</b>' +
        '<div class="small" style="margin-top:6px">' + (probably ? t('The Official Page Changed After Submit, So The Form Was Most Likely Sent, But It Did Not Show An Application Number.') : /loading/i.test(S2.msg || '') ? t('The Official Site Stayed On Its Loading Screen. This Happens On The Site Itself, And The Application Usually Still Goes Through.') : t('The Official Site Gave No Clear Answer After Submit.')) + ' ' + t('MSEDCL Sends An SMS With The Application Number When It Is Received.') + '</div>' +
        '<div class="small" style="margin-top:6px"><b>' + t('Do Not Submit Again') + '</b></div></div></div>';
      if (S2.msg || S2.text) body += '<div class="card tiny" style="user-select:text"><div class="muted">' + t('What The Official Page Showed (Numbers Shortened)') + '</div>' + esc(S2.msg ? S2.msg + ' \u2022 ' : '') + esc(S2.text || '') + '</div>';
      body += '<div class="card"><div class="small">' + t('Got The SMS? Type The Application Number From It To Continue.') + '</div>' + fld(t('Application Number (8 Digits)'), 'sub.no', { mono: 1, inputmode: 'numeric', max: 8 }) +
        '<button class="btn pri" onclick="NAUI.subManual()">' + t('Continue With This Number') + ' ' + ic('right', 17) + '</button></div>' +
        '<div class="btns2"><button class="btn out" onclick="NAUI.official()">' + ic('ext', 16) + t('Open Official Page') + '</button><button class="btn out" onclick="NAUI.copyReport()">' + ic('copy', 16) + t('Copy Report') + '</button></div>' +
        '<div style="text-align:center"><button class="btn ghost sm" onclick="NAUI.subUnlock()">' + t('I Did Not Get An SMS - Let Me Try Again') + '</button></div>';
    }
    return { body: body + fallbackLink(), title: ok ? t('Application Submitted') : t('Check Submission') };
  };
  NAUI.copyNo = function () { var n = NA && NA.sub && NA.sub.appNo; if (!n) return; Native.call('copy', { text: n }).then(function () { toast(t('Copied')); }).catch(function () {}); };
  NAUI.subManual = async function () {
    readInputs(); var n = String((NA.sub && NA.sub.no) || '').replace(/\D/g, '');
    if (!/^\d{8}$/.test(n)) return fail(t('Enter The 8 Digit Application Number From The SMS'));
    NA.appNo = n; NA.sub.appNo = n; NA.sub.kind = 'ok'; NA.sub.no = ''; diag('page', 'application number typed from the SMS', true, 'length 8');
    await saveNewApp(); setStep('submitted');
  };
  NAUI.subUnlock = async function () {         // only after an explicit extra confirmation: the person says no SMS came, so nothing was received
    if (!(await H.confirmBox(t('Try Submitting Again?'), t('Only Do This If You Did NOT Get An SMS From MSEDCL. If The First Submit Worked, A Second One Can Create A Duplicate Application.'), t('Yes, Try Again')))) return;
    diag('page', 'person unlocked Submit after an unclear result', true, '');
    NA.sub = null; NA.p3.sent = false; NA.p3.otp = {}; NA.p3.agree = false; NAUI.toConfirm();
  };
  async function saveNewApp() {
    var a = { id: NA.appNo, newName: fullName().toUpperCase(), oldName: (NA.old.filter(function (r) { return /consumer name/i.test(r[0]); })[0] || ['', ''])[1], consumerNo: NA.sel, mobile: NA.custMobile || NA.f.mobile,
      status: 'pending', rawStatus: '', addedAt: Date.now(), appliedAt: Date.now(), reason: NA.f.reason,
      serviceFee: S().settings.mode === 'shop' ? NA.fee : 0, docs: {}, docMode: NA.mode === 'spell' ? 'spell' : 'normal', history: [{ t: Date.now(), text: 'Submitted In App' }], source: 'native' };
    var old = VS.findApp(a.id); if (old) { a.docs = old.docs || {}; }
    VS.upsertApp(a); VS.log('added', 'New Application Submitted - ' + a.id, a.id); VS.changed(); NA.savedId = a.id;
  }

  /* ---- documents (after the application number) ---- */
  var SLOT_RE = { agreement: 'title|agreement|proof|sale|deed|ownership|possession|index', formx: 'form\\s*x|consent|sd\\s*transfer|noc|undertaking', single: 'correction|spelling|proof|document|name' };
  NAUI.toDocs = async function () {
    NA.step = 'docs'; busy(t('Reading The Official Upload Page...')); NA.slots = [];
    try {
      var inputs = await Drv.d('fileInputs').catch(function () { return []; });
      if (!inputs.length) {
        var b = await Drv.d('hasButton', { any: ['upload document', 'upload documents', 'click here', 'attach document', 'upload'], not: ['later'] });
        if (b && b.ok) { await act('open upload page', function () { return Drv.d('click', { any: ['upload document', 'upload documents', 'click here', 'attach document', 'upload'], not: ['later'] }); }, 8000); inputs = await Drv.d('fileInputs').catch(function () { return []; }); }
      }
      diag('page', 'upload slots', inputs.length > 0, inputs.length + ' file inputs');
      var used = {}, spell = NA.mode === 'spell', keys = spell ? ['single'] : ['agreement', 'formx'];
      var app = VS.findApp(NA.appNo) || { docs: {} };
      NA.slots = inputs.map(function (f, i) {
        var hay = f.label + ' ' + f.ctx, key = '';
        keys.forEach(function (k) { if (!key && !used[k] && new RegExp(SLOT_RE[k], 'i').test(hay)) key = k; });
        if (!key && spell && !used.single && i === 0) key = 'single';
        if (key) used[key] = 1;
        return { key: key || ('extra' + i), known: !!key, label: (f.label || f.ctx || t('Document')).replace(/[:*]+\s*$/, '').slice(0, 90), re: key ? SLOT_RE[key] : '', idx: i, file: null, state: '', msg: '' };
      });
      // fill known slots from the vault when already saved
      for (var k = 0; k < NA.slots.length; k++) {
        var sl = NA.slots[k];
        if (sl.known && app.docs && app.docs[sl.key]) { var d = await Native.call('readDoc', { id: NA.appNo, slot: sl.key }).catch(function () { return null; }); if (d) { var bytes = D.bytesFromB64(d.b64); sl.file = { bytes: bytes, size: bytes.length, name: d.name, saved: true }; } }
      }
      NA.busy = ''; rerender(false);
    } catch (e) { fail(e.message || String(e)); }
    NA.step = 'docs'; UI.render(false); bindInputs();
  };
  NAUI.setDocsMode = function (m) {
    NA.mode = m;
    var a = VS.findApp(NA.appNo);
    if (a) { a.docMode = m; VS.changed(); }
    NAUI.toDocs();
  };
  NAUI.views.docs = function () {
    var modeSel = '<div class="card"><div class="small muted" style="margin-bottom:6px">' + t('Document Mode') + '</div><div class="seg">' +
      '<button class="' + (NA.mode !== 'spell' ? 'on' : '') + '" onclick="NAUI.setDocsMode(\'normal\')">' + t('Normal (2 PDFs)') + '</button>' +
      '<button class="' + (NA.mode === 'spell' ? 'on' : '') + '" onclick="NAUI.setDocsMode(\'spell\')">' + t('Spelling Correction (1 PDF)') + '</button>' +
      '</div></div>';
    var body = stepsBar() + modeSel + '<div class="card glow"><div class="small">' + t('Application Number') + '</div><div class="mono" style="font-size:22px;font-weight:700">' + esc(NA.appNo) + '</div><div class="tiny muted">' + t('Saved In The Applications List.') + '</div></div>' + errBox() + busyBox();
    body += '<div class="sec">' + t('Upload Documents') + '</div>';
    if (!NA.slots.length && !NA.busy) body += '<div class="card empty">' + ic('upload', 28) + '<div>' + t('The App Could Not Find The Upload Slots On The Official Page.') + '</div><div class="tiny">' + t('Use Upload Later, Or Open The Official Page.') + '</div></div>';
    body += NA.slots.map(function (sl, i) {
      var chip = sl.state === 'done' ? '<span class="chip c-a">' + ic('check', 12) + ' ' + t('Uploaded') + '</span>' : sl.state === 'sent' ? '<span class="chip c-p">' + t('Sent, Not Confirmed') + '</span>' : sl.state === 'error' ? '<span class="chip c-r">' + t('Error') + '</span>' : sl.state === 'busy' ? '<span class="chip c-c"><span class="spin"></span></span>' : sl.file ? '<span class="chip c-a">' + t('Ready') + '</span>' : '<span class="chip c-c">' + (sl.known ? t('Required') : t('Optional')) + '</span>';
      return '<div class="card"><div class="row between"><div class="grow"><b style="font-size:13.5px">' + esc(sl.label) + '</b><div class="tiny muted">' + (sl.file ? esc(sl.file.name || '') + ' \u2022 ' + D.fmtSize(sl.file.size) + (sl.file.compressed ? ' (' + t('From') + ' ' + D.fmtSize(sl.file.origSize) + ')' : ' \u2022 ' + t('Not Compressed (Up To 1 MB)')) : t('No File Chosen')) + '</div></div>' + chip + '</div>' +
        (sl.msg ? '<div class="tiny" style="color:var(--cr);margin-top:4px">' + esc(sl.msg) + '</div>' : '') +
        '<div class="row" style="margin-top:8px">' + (sl.state === 'done' ? '' : '<button class="btn ghost sm" onclick="NAUI.pickSlot(' + i + ')">' + ic('file', 14) + (sl.file ? t('Change') : t('Choose File')) + '</button>') +
        (sl.file && sl.state !== 'done' && sl.state !== 'busy' ? '<button class="btn pri sm" onclick="NAUI.upOne(' + i + ')">' + ic('upload', 14) + t('Upload') + '</button>' : '') + '</div></div>';
    }).join('');
    var ready = NA.slots.filter(function (s) { return s.file && s.state !== 'done'; }).length;
    body += '<div class="tiny muted" style="text-align:center">' + t('Files Up To 1 MB Are Not Compressed. Bigger Files Are Gently Compressed To Under 1 MB. File Names Have No Spaces.') + '</div>' +
      (ready > 1 ? '<button class="btn pri" ' + (NA.busy ? 'disabled' : '') + ' onclick="NAUI.upAll()">' + ic('upload', 18) + t('Upload All') + '</button>' : '') +
      '<div class="btns2"><button class="btn out" ' + (NA.busy ? 'disabled' : '') + ' onclick="NAUI.docsLater()">' + t('Upload Later') + '</button><button class="btn pri" ' + (NA.busy ? 'disabled' : '') + ' onclick="NAUI.toPay()">' + t('Continue To Payment') + ' ' + ic('right', 16) + '</button></div>' + fallbackLink();
    return { body: body, title: t('Documents') };
  };
  NAUI.pickSlot = async function (i) {
    var sl = NA.slots[i], files = await H.pickFiles('files', false); if (!files.length) return;
    sl.state = 'busy'; sl.msg = ''; rerender(true);
    try {
      var r = await D.process(files[0], {});
      var name = sl.known ? P.docName(NA.appNo, sl.key) : P.uploadName(files[0].name.replace(/\.[^.]+$/, '') + '.pdf', 'Document', 'pdf');
      sl.file = { bytes: r.bytes, size: r.size, origSize: r.origSize, compressed: r.compressed, name: name };
      sl.state = '';
      if (sl.known) {
        await Native.call('saveDoc', { id: NA.appNo, slot: sl.key, name: name, b64: D.b64FromBytes(r.bytes) }).catch(function () {});
        var a = VS.findApp(NA.appNo); if (a) { a.docs = a.docs || {}; a.docs[sl.key] = { name: name, size: r.size, origSize: r.origSize, at: Date.now() }; VS.changed(); }
      }
    } catch (e) { sl.state = 'error'; sl.msg = e.message || String(e); }
    rerender(true);
  };
  async function uploadSlot(i, noClick) {
    var sl = NA.slots[i]; if (!sl.file) return false;
    sl.state = 'busy'; sl.msg = ''; rerender(true);
    var b64 = D.b64FromBytes(sl.file.bytes), name = sl.file.name;
    var a = await act('upload ' + sl.label, function () { return Drv.d('uploadTo', { re: sl.re, idx: sl.idx }, name, 'application/pdf', b64, !!noClick); }, noClick ? 600 : 15000);
    if (a.r && a.r.ok === false) { sl.state = 'error'; sl.msg = a.r.err || t('Could Not Upload On The Official Page'); rerender(true); return false; }
    if (noClick) { sl.state = ''; return true; }
    var bad = a.msgs.filter(function (m) { return /size|exceed|invalid|error|fail|not allowed|only|rejected/i.test(m); })[0];
    var s = await snap(), txt = (s && s.text) || '';
    var after = await Drv.d('fileInputs').catch(function () { return []; });
    var still = after.some(function (f) { return new RegExp(sl.re || '$^', 'i').test(f.label + ' ' + f.ctx); });
    var errs = (s && s.msgs || []).filter(function (m) { return /size|exceed|invalid|error|fail|not allowed|only|rejected/i.test(m); });
    if (bad || errs.length) { sl.state = 'error'; sl.msg = bad || errs[0]; }
    else if (txt.indexOf(name) >= 0 || (sl.known && !still) || /success|uploaded/i.test(a.msgs.join(' ') + ' ' + txt.slice(0, 2000))) sl.state = 'done';
    else sl.state = 'sent';
    rerender(true); return sl.state === 'done' || sl.state === 'sent';
  }
  NAUI.upOne = async function (i) { NA.busy = t('Uploading To The Official Site...'); rerender(true); await uploadSlot(i); NA.busy = ''; rerender(true); };
  NAUI.upAll = async function () {
    NA.busy = t('Uploading To The Official Site...'); rerender(true);
    var up = await Drv.d('hasButton', { any: ['upload', 'attach'], not: ['later'] }).catch(function () { return { n: 0 }; });
    var todo = NA.slots.map(function (s, i) { return s.file && s.state !== 'done' ? i : -1; }).filter(function (i) { return i >= 0; });
    var batch = todo.length > 1 && up && up.n && up.n < NA.slots.length;
    if (batch) { for (var j = 0; j < todo.length - 1; j++) await uploadSlot(todo[j], true); await uploadSlot(todo[todo.length - 1], false); NA.slots.forEach(function (s) { if (s.file && s.state === '') s.state = 'sent'; }); }
    else for (var k = 0; k < todo.length; k++) { var ok = await uploadSlot(todo[k]); if (!ok) break; }
    NA.busy = ''; rerender(true);
  };
  NAUI.docsLater = async function () {
    if (!(await H.confirmBox(t('Upload Later?'), t('Your Application Is Saved. Add The Documents Later From Its Details Page (Re-Upload).'), t('Upload Later')))) return;
    NAUI.finishLater();
  };
  NAUI.finishLater = function () { Drv.reset(); var id = NA.appNo; NA = null; UI.stack = []; UI.route = 'detail'; UI.params = { id: id }; UI.render(false); };

  /* ---- payment (official page only) ---- */
  NAUI.toPay = async function () {
    NA.step = 'pay'; var s = await snap();
    NA.payFee = P.feeFromText((s && s.text) || '') || 0;
    diag('page', 'payment', true, 'fee on page: ' + NA.payFee);
    NA.busy = ''; setStep('pay');
  };
  NAUI.views.pay = function () {
    var body = stepsBar() + errBox() + busyBox() +
      '<div class="card glow"><div class="row between"><div><div class="tiny muted">' + t('Processing Fee') + '</div><div style="font-size:26px;font-weight:700" class="acc">' + (NA.payFee ? '\u20B9' + NA.payFee : t('As Shown On The Official Page')) + '</div></div>' + ic('rupee', 30, ' style="stroke:var(--acc)"') + '</div>' +
      '<div class="kv" style="margin-top:8px">' + t('Application Number') + ': <b class="mono">' + esc(NA.appNo) + '</b></div><div class="kv">' + t('New Name') + ': <b>' + esc(fullName()) + '</b></div></div>' +
      '<div class="card small">' + t('The Official MSEDCL Payment Page Opens Inside The App. You Pay Yourself With UPI Or Card. The App Never Sees Your Payment Details.') + '</div>' +
      '<button class="btn pri" ' + (NA.busy ? 'disabled' : '') + ' onclick="NAUI.payNow()">' + ic('rupee', 18) + t('Pay On Official Site') + '</button>' +
      '<button class="btn out" ' + (NA.busy ? 'disabled' : '') + ' onclick="NAUI.toWait()">' + t('I Already Paid. Wait For Receipt') + '</button>' +
      '<button class="btn ghost sm" style="width:100%" onclick="NAUI.finishLater()">' + t('Pay Later') + '</button>';
    return { body: body, title: t('Payment') };
  };
  NAUI.payNow = async function () {
    busy(t('Opening The Official Payment Page...'));
    var h = await Drv.d('hasButton', SP.pay).catch(function () { return { ok: false }; });
    if (h && h.ok) await act('click Pay (person tapped)', function () { return Drv.d('click', SP.pay); }, 15000);
    else diag('click', 'pay button', false, 'not found, showing the page as it is');
    NA.busy = ''; rerender(false);
    await Drv.show(t('Official Payment Page'), []);
    NAUI.toWait();
  };

  /* ---- waiting for the receipt ---- */
  var pollT = null, tickT = null;
  NAUI.toWait = function () {
    clearTimeout(pollT); clearInterval(tickT);
    NA.wait = { until: Date.now() + 5 * 60000, next: 0, status: '', rows: [], polls: 0, done: false, timedOut: false };
    setStep('wait'); NAUI.pollOnce(true);
    tickT = setInterval(function () { var e = root().querySelector('#w-count'); if (!NA || NA.step !== 'wait') { clearInterval(tickT); return; } if (e) e.textContent = fmtLeft(); }, 1000);
  };
  function fmtLeft() { var s = Math.max(0, Math.round((NA.wait.until - Date.now()) / 1000)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  NAUI.pollOnce = async function (first) {
    if (!NA || NA.step !== 'wait') return;
    clearTimeout(pollT);
    var W = NA.wait; W.polls++;
    try {
      var s = await snap(), kv = await Drv.d('kv').catch(function () { return []; });
      var st = P.receiptStatus(kv, (s && s.text) || '');
      W.status = st; W.rows = (kv || []).filter(function (r) { return r[1] && !/view|print|download/i.test(r[0]); }).slice(0, 14);
      diag('poll', 'receipt status', true, (st || 'not on receipt page') + ' #' + W.polls);
      if (st === 'success') { W.done = true; return NAUI.finishReceipt(kv, s); }
      if (st === 'failed') { W.done = true; NA.err = t('The Official Site Shows The Payment As Failed. Open The Official Page To Check Or Pay Again.'); rerender(true); return; }
    } catch (e) { diag('poll', 'error', false, e.message || e); }
    if (Date.now() >= W.until) { W.timedOut = true; rerender(true); return; }
    rerender(true);
    pollT = setTimeout(function () { NAUI.pollOnce(); }, window.__vsPollMs || 30000);
  };
  NAUI.views.wait = function () {
    var W = NA.wait;
    var body = stepsBar() + errBox() + '<div class="card glow" style="text-align:center">' + (W.timedOut ? '<div class="acc">' + ic('clock', 34) + '</div><b>' + t('Receipt Not Ready Yet') + '</b><div class="small muted" style="margin-top:4px">' + t('The Bank Or MSEDCL Can Take Longer. Check Again In A Few Minutes.') + '</div>' :
      '<div class="acc"><span class="spin" style="width:30px;height:30px"></span></div><b style="display:block;margin-top:8px">' + t('Waiting For Receipt') + '</b><div class="small muted" style="margin-top:4px">' + t('Checking The Official Page Every 30 Seconds For Up To 5 Minutes.') + '</div><div class="mono acc" style="font-size:24px;margin-top:6px" id="w-count">' + fmtLeft() + '</div>') +
      '<div class="small" style="margin-top:8px">' + t('Status') + ': <b>' + esc(W.status ? (W.status === 'pending' ? t('Pending') : W.status === 'failed' ? t('Failed') : t('Success')) : t('Not Seen Yet')) + '</b></div></div>' +
      (W.rows.length ? '<div class="card" style="padding:4px 12px">' + W.rows.map(function (r) { return '<div class="list-item"><div class="grow small muted">' + esc(r[0]) + '</div><b class="small">' + esc(r[1]) + '</b></div>'; }).join('') + '</div>' : '') +
      '<div class="tiny muted" style="text-align:center">' + t('Keep The App Open. You Will Get A Notification When The Receipt Is Ready.') + '</div>' +
      '<div class="btns2"><button class="btn out" onclick="NAUI.official()">' + ic('ext', 16) + t('Open Official Page') + '</button><button class="btn pri" onclick="NAUI.checkNow()">' + ic('refresh', 16) + t('Check Now') + '</button></div>' +
      '<button class="btn ghost sm" style="width:100%" onclick="NAUI.finishLater()">' + t('Leave And Check Later') + '</button>';
    return { body: body, title: t('Waiting For Receipt') };
  };
  NAUI.checkNow = function () { NA.wait.until = Math.max(NA.wait.until, Date.now() + 60000); NA.wait.timedOut = false; NAUI.pollOnce(); };

  /* ---- receipt: image + PDF, saved in the vault and on the phone ---- */
  function loadImg(src) { return new Promise(function (res) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { res(null); }; i.src = src; }); }
  async function makeReceiptImage(rows, logoUrl) {
    var W = 900, pad = 28, rowH = 56, headH = 150, foot = 70, H2 = headH + rows.length * rowH + foot + 20;
    var c = document.createElement('canvas'); c.width = W; c.height = H2; var g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H2);
    g.fillStyle = '#0b3b4e'; g.fillRect(0, 0, W, headH);
    var logo = logoUrl ? await loadImg(logoUrl) : null, x0 = pad;
    if (logo) { var lh = 90, lw = Math.min(200, logo.width * lh / logo.height); g.fillStyle = '#fff'; g.fillRect(pad, 30, lw + 16, lh + 12); g.drawImage(logo, pad + 8, 36, lw, lh); x0 = pad + lw + 36; }
    g.fillStyle = '#ffffff'; g.font = 'bold 26px Arial, sans-serif'; g.fillText('Maharashtra State Electricity', x0, 62); g.fillText('Distribution Co. Ltd.', x0, 96);
    g.font = '20px Arial, sans-serif'; g.fillStyle = '#bfe9f5'; g.fillText('Payment Receipt', x0, 130);
    rows.forEach(function (r, i) {
      var y = headH + i * rowH;
      g.fillStyle = i % 2 ? '#f4f7f9' : '#ffffff'; g.fillRect(pad, y, W - 2 * pad, rowH);
      g.strokeStyle = '#d5dde2'; g.strokeRect(pad, y, W - 2 * pad, rowH); g.beginPath(); g.moveTo(pad + 330, y); g.lineTo(pad + 330, y + rowH); g.stroke();
      g.fillStyle = '#1f2d36'; g.font = 'bold 22px Arial, sans-serif'; g.fillText(String(r[0]).replace(/[:\s]+$/, '').slice(0, 24), pad + 14, y + 36);
      var good = /status/i.test(r[0]) && /succe/i.test(r[1]); g.fillStyle = good ? '#0a7a3d' : '#1f2d36'; g.font = (good ? 'bold ' : '') + '22px Arial, sans-serif';
      var v = String(r[1]); while (g.measureText(v).width > W - 2 * pad - 360 && v.length > 4) v = v.slice(0, -2); g.fillText(v === String(r[1]) ? v : v + '...', pad + 346, y + 36);
    });
    g.fillStyle = '#6b7a85'; g.font = '16px Arial, sans-serif'; g.fillText('Copy of the official MSEDCL receipt page. Saved by VidyutSewa By Yuvraj (independent helper app).', pad, H2 - 34);
    return c.toDataURL('image/jpeg', 0.92);
  }
  function b64OfDataUrl(u) { return String(u).split(',')[1] || ''; }
  function jpegDims(b64) { var bytes = D.bytesFromB64(b64), i = D.jpegInfo(bytes); return { bytes: bytes, w: i && i.w, h: i && i.h }; }
  NAUI.finishReceipt = async function (kv, s) {
    NA.rcptArgs = [kv, s];
    NA.busy = t('Saving The Receipt...'); NA.err = ''; rerender(true);
    try {
      var rows = (kv || []).filter(function (r) { return r[1] && !/view|print|download/i.test(r[0]); }).slice(0, 14);
      if (!rows.length) rows = [[t('Status'), 'Success'], [t('Application Number'), NA.appNo]];
      var pdfB64 = '', how = 'none';
      // 1) the official PDF behind "View Receipt" (same session)
      var v = await Drv.d('viewByFetch', SP.viewReceipt).catch(function (e) { return { ok: false, err: e.message }; });
      diag('receipt', 'official pdf by fetch', v && v.ok && /pdf/i.test(v.ct || ''), (v && (v.err || v.ct)) + ' ' + (v && v.how || ''));
      if (v && v.ok && (/pdf/i.test(v.ct || '') || String(atobSafe(v.b64).slice(0, 4)) === '%PDF')) { pdfB64 = v.b64; how = 'official'; }
      // 2) click it and read the address of the window it opens
      if (!pdfB64) {
        await Drv.ev('__vsd.clearOpened()'); await act('click View Receipt', function () { return Drv.d('click', SP.viewReceipt); }, 3000);
        var dr = await Drv.ev('__vsd.drain()').catch(function () { return null; });
        var url = dr && dr.opened && dr.opened[dr.opened.length - 1];
        if (url) { var v2 = await Drv.ev('__vsd.fetchB64(' + JSON.stringify(url) + ')').catch(function () { return null; }); if (v2 && v2.ok && (/pdf/i.test(v2.ct || '') || String(atobSafe(v2.b64).slice(0, 4)) === '%PDF')) { pdfB64 = v2.b64; how = 'official'; } }
      }
      // 3) the official Receipt page itself (Receipt.aspx), printed to PDF on the phone - never drawn by the app
      var pageB64 = '', pageName = 'ReceiptPage_' + NA.appNo + '.pdf';
      var curUrl = await Drv.ev('location.href').catch(function () { return ''; });
      if (/Receipt\.aspx/i.test(String(curUrl || ''))) {
        var pr = await Native.call('printUrlPdf', { url: curUrl, hideJs: "(function(){['divLanguage','divPrint'].forEach(function(i){var e=document.getElementById(i);if(e)e.style.display='none';});})()" }).catch(function () { return null; });
        if (pr && pr.b64) pageB64 = pr.b64;
      }
      // Only OFFICIAL output is saved: the site's own PDF and the official page printed to PDF. Nothing drawn by the app.
      var pick = function (k) { var r0 = rows.filter(function (r) { return k.test(r[0]); })[0]; return r0 ? r0[1] : ''; };
      if (!pdfB64 && !pageB64) {
        NA.receipt = { rows: rows, how: 'none', pdfName: '', pageName: '', pdfSize: 0, where: '', saveErr: '' };
        if (S().settings.notify !== false) Native.call('notify', { title: t('Official Receipt Not Available Yet') + ' - ' + NA.appNo, body: t('Payment Is Done. Open The App And Tap Retry To Fetch The Official Receipt.') }).catch(function () {});
        NA.busy = ''; clearTimeout(pollT); clearInterval(tickT); setStep('receipt');
        return;
      }
      var pdfName = P.receiptName(NA.appNo, 'pdf'), where = {};
      if (pdfB64) {
        await Native.call('saveDoc', { id: NA.appNo, slot: 'receiptpdf', name: pdfName, b64: pdfB64 });
        try { where.pdf = await Native.call('saveDownload', { name: pdfName, b64: pdfB64, mime: 'application/pdf' }); } catch (e) { where.err = e.message; }
      }
      if (pageB64) await Native.call('saveDoc', { id: NA.appNo, slot: 'receiptpage', name: pageName, b64: pageB64 });
      var how2 = pdfB64 ? 'official' : 'official-page';
      NA.receipt = { rows: rows, how: how2, pdfName: pdfB64 ? pdfName : '', pageName: pageB64 ? pageName : '', pdfSize: Math.round((pdfB64 || pageB64).length * 3 / 4), where: where.err ? '' : (where.pdf && where.pdf.where) || '', saveErr: where.err || '' };
      var a = VS.findApp(NA.appNo);
      if (a) { a.receipt = { at: Date.now(), pdfName: pdfB64 ? pdfName : '', pageName: pageB64 ? pageName : '', pdfSize: NA.receipt.pdfSize, pdfSource: how2, txn: pick(/transaction|txn|payment id|receipt/i), amount: pick(/amount/i), status: 'Success' }; a.history = a.history || []; a.history.push({ t: Date.now(), text: 'Fee Paid - Official Receipt Saved' }); VS.changed(); VS.log('added', 'Receipt Saved - ' + a.id, a.id); }
      if (S().settings.notify !== false) Native.call('notify', { title: t('Receipt Ready') + ' - ' + NA.appNo, body: t('Payment Successful. The Official Receipt PDF Is Saved.') }).catch(function () {});
      NA.busy = ''; clearTimeout(pollT); clearInterval(tickT); setStep('receipt');
    } catch (e) { NA.busy = ''; NA.err = t('Could Not Save The Receipt') + ': ' + (e.message || e); rerender(true); }
  };
  function atobSafe(b) { try { return atob((b || '').slice(0, 12)); } catch (e) { return ''; } }
  NAUI.views.receipt = function () {
    var R = NA.receipt || { rows: [] };
    var head = stepsBar() + errBox() + '<div class="card glow" style="text-align:center"><div class="acc">' + ic('check', 34) + '</div><b>' + t('Payment Successful') + '</b><div class="tiny muted">' + t('Application Number') + ' ' + esc(NA.appNo) + '</div></div>';
    var body;
    if (R.how === 'none' || !R.how) {
      body = head + '<div class="card small" style="text-align:center"><b>' + t('Official Receipt Not Available Yet') + '</b><div class="tiny muted" style="margin-top:6px">' + t('The Official Site Did Not Give The Receipt PDF Yet. The App Never Makes Its Own Receipt. Tap Retry.') + '</div></div>' +
        '<button class="btn pri" onclick="NAUI.retryReceipt()">' + ic('refresh', 17) + t('Retry') + '</button>' +
        '<button class="btn ghost" style="margin-top:8px" onclick="NAUI.finishLater()">' + t('Done') + '</button>';
    } else {
      body = head + '<div class="card small"><div class="row">' + ic('file', 16) + '<div class="grow">' + esc(R.pdfName || R.pageName || '') + ' \u2022 ' + D.fmtSize(R.pdfSize || 0) + '</div></div>' +
        '<div class="tiny muted" style="margin-top:6px">' + t('Saved In The Documents Vault') + (R.where ? ' ' + t('And On The Phone') + ': ' + esc(R.where.replace(/\/[^/]*$/, '')) : '') + '</div>' +
        (R.saveErr ? '<div class="tiny" style="color:var(--cr)">' + esc(R.saveErr) + '</div>' : '') +
        '<div class="tiny acc" style="margin-top:4px">' + t(R.how === 'official' ? 'PDF Is The Official MSEDCL Receipt.' : 'PDF Is The Official MSEDCL Receipt Page, Printed On This Phone.') + '</div></div>' +
        '<button class="btn wa" onclick="NAUI.shareReceipt()">' + ic('wa', 18) + t('Send PDF On WhatsApp') + '</button>' +
        '<div class="btns2">' + (R.pdfName ? '<button class="btn out" onclick="UI.preview(\'' + NA.appNo + '\',\'receiptpdf\',null,\'' + esc(R.pdfName) + '\')">' + ic('eye', 16) + t('View Receipt PDF') + '</button>' : '') +
        (R.pageName ? '<button class="btn out" onclick="UI.preview(\'' + NA.appNo + '\',\'receiptpage\',null,\'' + esc(R.pageName) + '\')">' + ic('eye', 16) + t('View Receipt Page PDF') + '</button>' : '') + '</div>' +
        '<button class="btn pri" onclick="NAUI.finishLater()">' + t('Done') + '</button>';
    }
    return { body: body, title: t('Receipt') };
  };
  NAUI.retryReceipt = function () { var x = NA && NA.rcptArgs; if (x) return NAUI.finishReceipt(x[0], x[1]); toast(t('Open The Application And Check Again Later')); };
  NAUI.viewImg = function () { var R = NA && NA.receipt; if (R && R.imgUrl) UI.sheet('<div class="row between"><h3>' + esc(R.imgName) + '</h3><button class="iconbtn" onclick="UI.closeSheet()">' + ic('x') + '</button></div><img src="' + R.imgUrl + '" style="width:100%">'); };
  async function receiptFiles(id) {
    var p = await Native.call('readDoc', { id: id, slot: 'receiptpdf' }), g = await Native.call('readDoc', { id: id, slot: 'receiptpage' }), out = [];
    if (p) out.push({ name: p.name, b64: p.b64, mime: 'application/pdf' }); if (g) out.push({ name: g.name, b64: g.b64, mime: 'application/pdf' }); return out;
  }
  NAUI.shareReceiptFor = async function (id, phone) {
    try {
      var files = await receiptFiles(id); if (!files.length) return toast(t('Receipt Files Not Found'));
      var a = VS.findApp(id) || {};
      var shr = await Native.call('share', { files: files, whatsapp: true, phone: phone || a.mobile || '', text: t('Payment Receipt') + ' - ' + id });
      if (shr && shr.note) toast(shr.note, 4500);
    } catch (e) { toast(e.message); }
  };
  NAUI.shareReceipt = function () { return NAUI.shareReceiptFor(NA.appNo, NA.custMobile); };
  UI.shareReceipt = function (id) { return NAUI.shareReceiptFor(id); };
  UI.viewReceiptImg = async function (id) { var i = await Native.call('readDoc', { id: id, slot: 'receiptimg' }); if (i) UI.sheet('<div class="row between"><h3>' + esc(i.name) + '</h3><button class="iconbtn" onclick="UI.closeSheet()">' + ic('x') + '</button></div><img src="data:image/jpeg;base64,' + i.b64 + '" style="width:100%">'); };
  UI.viewReceiptSum = async function (id) { var i = await Native.call('readDoc', { id: id, slot: 'receiptsum' }); if (i) UI.sheet('<div class="row between"><h3>' + esc(i.name) + '</h3><button class="iconbtn" onclick="UI.closeSheet()">' + ic('x') + '</button></div><img src="data:image/jpeg;base64,' + i.b64 + '" style="width:100%">'); };
  UI.receiptCard = function (a) {
    if (!a || !a.receipt || !/^official/.test(a.receipt.pdfSource || '')) return '';
    var r = a.receipt;
    return '<div class="sec">' + t('Payment Receipt') + '</div><div class="card"><div class="row between"><div><b class="small">' + t('Fee Paid') + (r.amount ? ' \u2022 ' + esc(r.amount) : '') + '</b><div class="tiny muted">' + esc(r.txn || '') + ' ' + (r.at ? esc(H.fmtDate(r.at)) : '') + '</div></div><span class="chip c-a">' + ic('check', 12) + ' ' + t('Success') + '</span></div>' +
      '<div class="row" style="margin-top:8px">' + (r.pdfName ? '<button class="btn ghost sm" onclick="UI.preview(\'' + a.id + '\',\'receiptpdf\',null,\'' + esc(r.pdfName) + '\')">' + ic('eye', 14) + ' ' + t('View Receipt PDF') + '</button>' : '') +
      (r.pageName ? '<button class="btn ghost sm" onclick="UI.preview(\'' + a.id + '\',\'receiptpage\',null,\'' + esc(r.pageName) + '\')">' + ic('eye', 14) + ' ' + t('Receipt Page PDF') + '</button>' : '') +
      '<button class="btn wa sm" onclick="UI.shareReceipt(\'' + a.id + '\')">' + ic('wa', 14) + t('Send On WhatsApp') + '</button></div></div>';
  };

  /* ---- generic step: any page the app cannot match is still shown as native fields ---- */
  async function loadGenCaptcha() {
    var G = NA.gen; if (!G) return;
    G.cap = ''; G.capIdx = -1;
    (G.s.fields || []).forEach(function (fl) {
      if (G.capIdx >= 0 || !fl.vis || fl.ro || fl.dis || fl.tag !== 'input') return;
      if (['text', 'tel', 'number', ''].indexOf(fl.type) < 0) return;
      var k = ((fl.label || '') + ' ' + (fl.id || '') + ' ' + (fl.name || '') + ' ' + (fl.ph || '')).toLowerCase();
      if (/captcha|security code|verification code|txtinput/.test(k)) G.capIdx = fl.i;
    });
    if (G.capIdx < 0) return;
    for (var i = 0; i < 8; i++) {
      var c = await Drv.d('captcha').catch(function () { return null; });
      if (c && c.ok) { G.cap = c.dataUrl; return; }
      if (c && !c.wait && i > 2) return;
      await sleep(500);
    }
  }
  async function showGeneric(title, note, keepErr) {
    var s = await snap();
    var prevTitle = NA.gen && NA.gen.title;
    NA.gen = { title: title || prevTitle || t('Official Page'), note: note || '', s: s || { fields: [], buttons: [], msgs: [], text: '' }, vals: {}, cap: '', capIdx: -1, ref: '' };
    var m = /(?:application|reference|request|registration|acknowledg)\w*\s*(?:no\.?|number|id)?\s*(?:is|:|-)?\s*([0-9]{6,})/i.exec((s && s.text) || '');
    if (m) NA.gen.ref = m[1];
    await loadGenCaptcha();
    NA.busy = ''; setStep('generic', keepErr);
  }
  NAUI.toGeneric = async function (title, note) {
    return showGeneric(title, note);
  };
  NAUI.views.generic = function () {
    var G = NA.gen || { s: { fields: [], buttons: [], msgs: [], text: '' }, vals: {} }, s = G.s || { fields: [], buttons: [], msgs: [], text: '' };
    var fields = s.fields.filter(function (f) { return f.vis && f.type !== 'file' && !f.dis; });
    var capBox = function (f) {
      if (G.capIdx !== f.i) return '';
      return '<div class="row" style="gap:10px;margin:2px 0 8px">' + (G.cap ? '<img src="' + G.cap + '" alt="captcha" style="height:46px;border-radius:8px;background:#fff;padding:2px;max-width:70%">' : '<span class="spin acc"></span>') +
        '<button type="button" class="btn ghost sm" style="width:auto;flex:none" onclick="NAUI.genCapRefresh()">' + ic('refresh', 14) + t('New Code') + '</button></div>';
    };
    var body = errBox() + busyBox() + (G.note ? '<div class="warn">' + ic('info', 16) + '<div>' + esc(G.note) + '</div></div>' : '') +
      (G.ref ? '<div class="warn" style="border-color:rgba(110,180,130,.5)">' + ic('check', 16) + '<div>' + t('Application / Reference Number') + ': <b class="mono">' + esc(G.ref) + '</b><div style="margin-top:6px"><button class="btn ghost sm" onclick="NAUI.genCopyRef()">' + ic('copy', 14) + t('Copy') + '</button></div></div></div>' : '') +
      (s.msgs.length ? '<div class="card small acc">' + s.msgs.map(esc).join('<br>') + '</div>' : '') +
      '<div class="card small muted" style="max-height:120px;overflow:auto;white-space:pre-wrap;user-select:text">' + esc((s.text || '').slice(0, 700)) + '</div>' +
      fields.map(function (f) {
        var v = G.vals[f.i] != null ? G.vals[f.i] : (f.type === 'checkbox' || f.type === 'radio' ? f.checked : f.value === '(set)' ? '' : f.value);
        var label = esc((f.label || f.id || f.name || t('Field')).replace(/[:*]+\s*$/, ''));
        if (f.type === 'checkbox' || f.type === 'radio') return capBox(f) + '<div class="check ' + (v ? 'on' : '') + '" onclick="NAUI.genTick(' + f.i + ')"><span class="box">' + (v ? ic('check', 14) : '') + '</span><span>' + label + '</span></div>';
        if (f.tag === 'select') return capBox(f) + '<div class="field"><label>' + label + '</label><select class="inp" data-gi="' + f.i + '">' + f.options.map(function (o) { return '<option ' + (o.t === v || o.v === v ? 'selected' : '') + ' value="' + esc(o.t) + '">' + esc(o.t) + '</option>'; }).join('') + '</select></div>';
        return capBox(f) + '<div class="field"><label>' + label + (f.ro ? ' (' + t('Read Only') + ')' : '') + '</label><input class="inp" data-gi="' + f.i + '" ' + (f.ro ? 'readonly' : '') + ' type="' + (f.type === 'password' ? 'password' : 'text') + '" autocomplete="off" value="' + esc(v) + '"></div>';
      }).join('') +
      s.buttons.filter(function (b) { return !b.dis; }).slice(0, 10).map(function (b) { return '<button class="btn out" ' + (NA.busy ? 'disabled' : '') + ' onclick="NAUI.genClick(' + b.i + ')">' + esc(b.t) + '</button>'; }).join('') +
      '<div class="btns2"><button class="btn ghost" onclick="NAUI.back()">' + ic('back', 16) + t('Back') + '</button><button class="btn ghost" onclick="NAUI.genDone()">' + ic('refresh', 16) + t('Continue The Flow') + '</button></div>' + fallbackLink();
    return { body: body, title: (G.title || t('Official Page')) };
  };
  NAUI.genCapRefresh = async function () {
    await Drv.d('refreshCaptcha').catch(function () {});
    await sleep(700);
    await loadGenCaptcha();
    rerender(true);
  };
  NAUI.genCopyRef = function () {
    if (NA.gen && NA.gen.ref) Native.call('copy', { text: NA.gen.ref }).then(function () { toast(t('Copied')); }).catch(function () {});
  };
  NAUI.genTick = function (i) {
    readInputs(); var G = NA.gen, f = G.s.fields.filter(function (x) { return String(x.i) === String(i); })[0];
    if (!f) return;
    var cur = G.vals[i] != null ? G.vals[i] : f.checked;
    G.vals[i] = !cur;
    if (f.type === 'radio' && G.vals[i] && f.name) G.s.fields.forEach(function (x) { if (x.type === 'radio' && x.name === f.name && String(x.i) !== String(i)) G.vals[x.i] = false; });
    rerender(true);
    // tick it on the official page right away: many guest pages move on as soon as the option is chosen
    busy(t('Working With The Official Page...'));
    Drv.d('fillIdx', parseInt(i, 10), G.vals[i]).then(function () {
      return act('generic tick', function () { return { ok: true }; }, 6000);
    }).then(function (a) { NA.busy = ''; return NAUI.routeByPage((a && a.msgs) || []); })
      .catch(function () { NA.busy = ''; rerender(true); });
  };
  async function genFillAll(G) {
    for (var k in G.vals) { var f = G.s.fields.filter(function (x) { return String(x.i) === String(k); })[0]; if (!f || f.ro) continue; await Drv.d('fillIdx', parseInt(k, 10), G.vals[k]).catch(function () {}); }
  }
  NAUI.genClick = async function (bi) {
    readInputs(); var G = NA.gen; busy(t('Working With The Official Page...'));
    await genFillAll(G);
    var a = await act('generic click', function () { return Drv.d('clickIdx', bi); }, 9000);
    NA.busy = ''; await NAUI.routeByPage(a.msgs);
  };
  NAUI.genDone = async function () {
    readInputs(); var G = NA.gen;
    if (G) { busy(t('Working With The Official Page...')); await genFillAll(G); await sleep(1500); NA.busy = ''; }
    return NAUI.routeByPage([]);
  };
  NAUI.routeByPage = async function (msgs) {
    busy(t('Reading The Official Page...'));
    var w = await classify();
    if (w.kind === 'accounts') { NA.accounts = w.cons.map(function (c) { return { cno: c.cno, text: c.text, cells: c.cells, name: c.name || '' }; }); NA.busy = ''; setTimeout(function () { NAUI.loadNames(); }, 50); return setStep('accounts'); }
    if (w.kind === 'form') { await readFormPage(w.s); NA.busy = ''; return setStep('form'); }
    if (w.kind === 'upload' && NA.appNo) return NAUI.toDocs();
    if (w.kind === 'login' && !NA.guest) { NA.err = t('Session Expired. Please Login Again.'); return NAUI.toLogin(); }
    return showGeneric(null, (msgs && msgs[0]) || '', true);
  };

  /* ---- official page fallback: reveal the same hidden session, with copy buttons for what he typed ---- */
  NAUI.official = async function () {
    var F = NA.f, copy = [];
    function add(l, v) { if (v) copy.push({ l: l, v: String(v) }); }
    add(t('Full Name'), fullName()); add(t('Title'), F.title); add(t('First Name'), F.first); add(t('Middle Name'), F.middle); add(t('Last Name'), F.last);
    add(t('Email'), F.email); add(t('Mobile'), F.mobile); add(t('Place'), NA.p3.place); add(t('Application Number'), NA.appNo); add(t('Consumer No'), NA.sel);
    diag('fallback', 'open official page', true, 'step ' + NA.step);
    await Drv.show(t('Official Page'), copy);
    if (NA.step === 'wait' || NA.step === 'pay' || NA.step === 'receipt' || NA.step === 'submitted') return;
    return NAUI.routeByPage([]);
  };

  /* ---- Diagnostics (hidden: tap the title 5 times, or from an error box) ---- */
  NAUI.diag = async function () {
    NA.dsnap = await snap().catch(function () { return null; });
    UI.go('nadiag');
  };
  UI.screens.nadiag = function () {
    var s = (NA && NA.dsnap) || null, log = ((NA && NA.diag) || []).slice().reverse();
    var body = '<div class="card small"><b>' + t('Diagnostics') + '</b><div class="muted tiny">' + t('Take A Screenshot Of This Screen And Send It To The Developer.') + '</div></div>';
    if (s) body += '<div class="card tiny" style="user-select:text"><b>' + t('Current Official Page') + '</b><br>' + esc(s.title || '') + '<br>' + esc((s.url || '').replace(/[?#].*$/, '')) +
      '<br><br><b>' + t('Fields') + ':</b> ' + s.fields.map(function (f) { return esc((f.label || f.id || f.name) + (f.ro ? ' [ro]' : '') + ' <' + f.type + '>'); }).join('; ') +
      '<br><br><b>' + t('Buttons') + ':</b> ' + s.buttons.map(function (b) { return esc(b.t); }).join('; ') + '</div>';
    var aad = ((NA && NA.diag) || []).filter(function (d) { return d.kind === 'aadhaar' || d.step === 'aadhaar'; }).slice(-12);
    if (aad.length) body += '<div class="sec">' + t('Aadhaar Step') + '</div><div class="card tiny" style="user-select:text;padding:6px 10px"><div class="muted" style="padding-bottom:4px">' + t('Lengths And Element Names Only. The Number, Mobile And OTP Are Never Shown Here.') + '</div>' + aad.map(function (d) { return '<div style="padding:4px 0;border-bottom:1px solid var(--line);color:' + (d.ok ? 'inherit' : 'var(--cr)') + '">' + (d.ok ? '\u2714' : '\u2716') + ' ' + esc(d.kind) + ': ' + esc(d.what) + (d.detail ? '<br><span class="muted">' + esc(d.detail) + '</span>' : '') + '</div>'; }).join('') + '</div>';
    body += '<div class="sec">' + t('Step Log') + '</div><div class="card tiny" style="user-select:text;padding:6px 10px">' + (log.length ? log.slice(0, 60).map(function (d) {
      return '<div style="padding:4px 0;border-bottom:1px solid var(--line);color:' + (d.ok ? 'inherit' : 'var(--cr)') + '">' + (d.ok ? '\u2714' : '\u2716') + ' <b>' + esc(d.step) + '</b> \u2022 ' + esc(d.kind) + ': ' + esc(d.what) + (d.detail ? '<br><span class="muted">' + esc(d.detail) + '</span>' : '') + '</div>';
    }).join('') : t('Nothing Yet')) + '</div>' +
      '<div class="btns2"><button class="btn out" onclick="NAUI.copyReport()">' + ic('copy', 16) + t('Copy Report') + '</button><button class="btn out" onclick="UI.back();NAUI.official()">' + ic('ext', 16) + t('Open Official Page') + '</button></div>';
    return page(hdrBack(t('Diagnostics'), ''), body, false);
  };
  NAUI.copyReport = function () {
    var s = NA.dsnap, rep = 'VidyutSewa ' + (window.VS_RELEASE ? VS_RELEASE.version : '') + ' diagnostics\nstep: ' + NA.step + '\n' + (function () { var ad = NA.diag.filter(function (d) { return d.kind === 'aadhaar' || d.step === 'aadhaar'; }).slice(-12); return ad.length ? 'AADHAAR STEP (lengths and element names only)\n' + ad.map(function (d) { return (d.ok ? 'OK ' : 'FAIL ') + d.kind + ' ' + d.what + ' ' + d.detail; }).join('\n') + '\n' : ''; })() + (s ? 'page: ' + s.title + ' ' + (s.url || '').replace(/[?#].*$/, '') + '\nfields: ' + s.fields.map(function (f) { return (f.label || f.id || f.name) + '<' + f.type + '>'; }).join('; ') + '\nbuttons: ' + s.buttons.map(function (b) { return b.t; }).join('; ') + '\n' : '') +
      NA.diag.slice(-60).map(function (d) { return (d.ok ? 'OK ' : 'FAIL ') + d.step + ' ' + d.kind + ' ' + d.what + ' ' + d.detail; }).join('\n');
    Native.call('copy', { text: rep }).then(function () { toast(t('Copied')); }).catch(function () {});
  };

  /* ---- back button inside the flow ---- */
  NAUI.back = function () {
    if (!NA) return oldBack();
    if (NA.busy) { toast(t('Please Wait')); return true; }
    var s = NA.step, prev = { arrears: 'accounts', form: 'accounts', aadhaar: 'form', confirm: 'aadhaar', generic: NA.back || 'accounts', login: 'start', accounts: null };
    if (NA.sub && (s === 'confirm' || s === 'aadhaar' || s === 'form')) { setStep('submitted'); return true; }    // after Submit there is no way back to the form
    if (prev[s]) { setStep(prev[s]); return true; }
    var submitted = !!NA.appNo;
    if (NA.sub && !submitted) {
      H.confirmBox(t('Leave This Screen?'), t('The Application May Already Be Submitted. Check Your SMS Or The Official Site Before You Start Another One.'), t('Leave')).then(function (ok) { if (!ok) return; clearTimeout(pollT); clearInterval(tickT); Drv.reset(); NA = null; oldBack(); });
      return true;
    }
    if (s === 'start') { NA = null; return oldBack(); }
    H.confirmBox(submitted ? t('Leave This Screen?') : t('Leave New Application?'), submitted ? t('Your Application Is Saved. You Can Continue From Its Details Page.') : t('Nothing Has Been Submitted To MSEDCL Yet.'), t('Leave')).then(function (ok) {
      if (!ok) return;
      clearTimeout(pollT); clearInterval(tickT); Drv.reset();
      if (submitted) return NAUI.finishLater();
      NA = null; oldBack();
    });
    return true;
  };
  window.NAUI_state = function () { return NA; };
})();
