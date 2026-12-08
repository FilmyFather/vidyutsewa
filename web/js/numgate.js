/* VidyutSewa - Mobile Number / Email Update: access gate.
   Same subscription as the standalone Number Update app: the owner activates free with the
   owner code from the Telegram bot (/owner_login), everyone else pays through FilmyFather's Pay.
   The server makes every access decision; this file only sends mobile + code + a per-install id. */
(function () {
  var BASE = 'https://filmyfatherspay.vercel.app/api/numupd';
  var BOT = 'https://t.me/privateverification_bot';
  var PLANS = [['8h', '8 Hours', 25], ['1d', '1 Day', 50], ['3d', '3 Days', 120], ['1w', '1 Week', 300], ['1m', '1 Month', 500], ['3m', '3 Months', 999], ['6m', '6 Months', 1799], ['1y', '1 Year', 2999], ['lt', 'Lifetime', 6000]];
  var G = window.NumGate = {};
  var t = function (s) { return window.I18N ? I18N.t(s) : s; };
  var esc = function (s) { return UI._h.esc(s); };
  var S = function () { return VS.state; };
  var toast = function (m, ms) { UI.toast(m, ms); };
  var form = { mobile: '', code: '' }, pay = null, pollT = null;

  function deviceId() {
    if (!S().cuDevice) { S().cuDevice = 'vs' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); VS.save(); }
    return S().cuDevice;
  }
  async function api(path, body) {
    var r = await Native.call('http', { url: BASE + path, method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r || r.status >= 500 || !r.body) throw new Error(t('Network Error. Check Internet And Try Again.'));
    try { return JSON.parse(r.body); } catch (e) { throw new Error(t('Server Error. Try Again.')); }
  }
  function stopPoll() { if (pollT) { clearInterval(pollT); pollT = null; } }
  function planLabel(k) { var p = PLANS.filter(function (x) { return x[0] === k; })[0]; return p ? p[1] : k; }

  /* Entry from the three-line menu: an active session goes straight in, everyone else sees the gate. */
  G.open = async function () {
    var a = S().cuAccess;
    if (!a || !a.mobile || !a.code) { UI.go('cugate'); return; }
    toast(t('Checking Access...'), 1500);
    try {
      var r = await api('/check', { code: a.code, mobile: a.mobile, device_id: deviceId() });
      if (r && r.ok) { NAUI.openGuestService('contactupdate'); return; }
      var reason = (r && r.reason) || '';
      if (reason === 'invalid' || reason === 'not_found') { S().cuAccess = null; VS.save(); }
      G.msg = (r && r.error) || t('Access Not Active. Pay For A Plan Or Enter Your Code.');
    } catch (e) { G.msg = e.message; }
    UI.go('cugate');
  };

  UI.screens.cugate = function () {
    form = form || { mobile: '', code: '' };
    var a = S().cuAccess;
    var body = '<div class="card" style="text-align:center"><div class="acc" style="font-weight:700">' + icon('lock', 18) + ' ' + t('Mobile Number / Email Update') + '</div>' +
      '<div class="small muted" style="margin-top:6px">' + t('This Service Needs An Active Plan. The Owner Uses A Free Code; Everyone Else Pays For A Plan Below.') + '</div></div>';
    if (G.msg) body += '<div class="warn">' + icon('alert', 16) + '<div>' + esc(G.msg) + '</div></div>';
    if (a) body += '<div class="card small">' + t('Saved Code On This Device') + ': <b class="mono">' + esc(a.mobile) + '</b> (' + esc(planLabel(a.plan)) + ')</div>';
    body += '<div class="card">' +
      '<div class="field"><label>' + t('Mobile Number (10 Digits)') + '</label><input class="inp mono" data-g="mobile" inputmode="numeric" maxlength="10" value="' + esc(form.mobile) + '"></div>' +
      '<div class="field"><label>' + t('Access Code') + '</label><input class="inp mono" data-g="code" autocapitalize="characters" maxlength="8" value="' + esc(form.code) + '"></div>' +
      '<button class="btn pri" onclick="NumGate.activate()">' + icon('check', 17) + t('Activate') + '</button></div>';
    if (pay && pay.orderId) {
      body += '<div class="card" style="text-align:center"><div class="small">' + t('Waiting For Payment') + ' - ' + esc(planLabel(pay.plan)) + ' (₹' + pay.amount + ')</div>' +
        '<div class="tiny muted" style="margin:6px 0">' + t('Complete The Payment In The Browser. This Screen Checks By Itself.') + '</div>' +
        '<span class="spin acc"></span></div>';
    }
    body += '<div class="sec">' + t('Plans') + '</div><div class="card" style="padding:4px 12px">' + PLANS.map(function (p) {
      return '<div class="list-item"><div class="grow"><b class="small">' + p[1] + '</b></div><button class="btn out sm" style="width:auto" onclick="NumGate.pay(\'' + p[0] + '\')">₹' + p[2] + '</button></div>';
    }).join('') + '</div>';
    body += '<button class="btn ghost" onclick="NumGate.bot()">' + icon('ext', 16) + t('Approval Bot On Telegram') + '</button>';
    body += '<div class="tiny muted" style="text-align:center;margin-top:8px">' + t('Unofficial Helper. Not Affiliated With MSEDCL / Mahavitaran. Number Update Is Free On The Official App And Website; Payment Is For Convenience Only.') + '</div>';
    return UI._h.page('<header class="hdr"><button class="iconbtn" onclick="NumGate.back()" aria-label="' + t('Back') + '">' + icon('back', 22) + '</button><div class="t"><h1>' + t('Number / Email Update') + '</h1><div class="s">' + t('Paid Service') + '</div></div></header>', body, false);
  };
  function readForm() {
    var m = document.querySelector('[data-g="mobile"]'), c = document.querySelector('[data-g="code"]');
    if (m) form.mobile = m.value.replace(/\D/g, '').slice(0, 10);
    if (c) form.code = c.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  }
  G.back = function () { stopPoll(); pay = null; G.msg = ''; UI.back(); };
  G.bot = function () { Native.call('openExternal', { url: BOT }).catch(function () {}); };
  G.activate = async function () {
    readForm();
    if (!/^\d{10}$/.test(form.mobile)) return toast(t('Enter 10-Digit Mobile Number'));
    if (form.code.length !== 8) return toast(t('Enter The 8-Character Access Code'));
    toast(t('Checking Code...'), 1500);
    try {
      var r = await api('/activate', { code: form.code, mobile: form.mobile, device_id: deviceId() });
      if (r && r.ok) {
        S().cuAccess = { mobile: form.mobile, code: form.code, plan: r.plan || '' }; VS.save();
        G.msg = ''; toast(t('Activated'), 2000);
        NAUI.openGuestService('contactupdate');
        return;
      }
      G.msg = (r && r.error) || t('Invalid Code Or Mobile Number.');
      UI.render(true);
    } catch (e) { G.msg = e.message; UI.render(true); }
  };
  G.pay = async function (plan) {
    readForm();
    if (!/^\d{10}$/.test(form.mobile)) { toast(t('Enter Your 10-Digit Mobile Number First')); return; }
    stopPoll();
    toast(t('Starting Payment...'), 1500);
    try {
      var r = await api('/pay/start', { mobile: form.mobile, plan: plan });
      if (!r || !r.order_id) { G.msg = (r && r.error) || t('Could Not Start Payment. Try Again.'); UI.render(true); return; }
      pay = { orderId: r.order_id, plan: plan, amount: r.amount || (PLANS.filter(function (x) { return x[0] === plan; })[0] || [0, 0, 0])[2] };
      if (r.checkout_url) Native.call('openExternal', { url: r.checkout_url }).catch(function () {});
      UI.render(true);
      var n = 0;
      pollT = setInterval(async function () {
        if (UI.route !== 'cugate' || !pay) return stopPoll();
        if (++n > 60) { stopPoll(); G.msg = t('Still Waiting. Paid Already? Ask The Telegram Bot.'); UI.render(true); return; }
        try {
          var s = await api('/pay/status', { order_id: pay.orderId, mobile: form.mobile });
          if (s && (s.status === 'paid' || s.paid) && s.code) {
            stopPoll();
            form.code = String(s.code).toUpperCase();
            pay = null; G.msg = '';
            toast(t('Payment Done. Code Received - Activating...'), 2500);
            G.activate();
          }
        } catch (e) {}
      }, 5000);
    } catch (e) { G.msg = e.message; UI.render(true); }
  };
})();
