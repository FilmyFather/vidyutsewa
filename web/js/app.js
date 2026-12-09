/* VidyutSewa By Yuvraj - UI (single page, shared by Android and Windows). */
(function () {
  'use strict';
  var P = window.VSParse, D = window.VSDocs;
  var t = function (s) { return window.I18N ? I18N.t(s) : s; };
  var GH = 'https://github.com/FilmyFather';
  var REPO = 'https://github.com/FilmyFather/vidyutsewa';
  var REPO_API = 'https://api.github.com/repos/FilmyFather/vidyutsewa/releases/latest';
  var LOGIN_URL = 'https://wss.mahadiscom.in/wss/wss?uiActionName=getCustAccountLogin&Lang=English';
  var BILL_SITE = 'https://wss.mahadiscom.in/wss/wss?uiActionName=getViewPayBill&Lang=English';
  var VERSION = '1.2.4';
  var DISCLAIMER = 'Independent Helper App. Not Affiliated With Or Endorsed By MSEDCL. All Applications Are Submitted And Paid On The Official MSEDCL Website.';
  var THEMES = [
    ['royal', 'Royal Electric', ['#0B1744', '#22D3EE', '#3B82F6']],
    ['emerald', 'Emerald Luxe', ['#0E3129', '#E9D3A2', '#10B981']],
    ['sunset', 'Sunset Power', ['#1A1A1E', '#FF7A18', '#F43F78']],
    ['aurora', 'Purple Aurora', ['#1A0D33', '#8B5CF6', '#D946EF']]
  ];
  var THEME_IDS = THEMES.map(function (x) { return x[0]; });
  function themeId(v) { return THEME_IDS.indexOf(v) >= 0 ? v : 'royal'; }
  var root, S = function () { return VS.state; };
  var UI = { route: 'home', params: {}, stack: [], period: 'today', appsTab: 'pending', q: '', draft: null, bill: null, locked: false, unread: 0 };
  window.UI = UI;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(sel) { return root.querySelector(sel); }
  function toast(msg, ms) {
    var old = document.querySelector('.toast'); if (old) old.remove();
    var d = document.createElement('div'); d.className = 'toast'; d.textContent = msg; document.body.appendChild(d);
    setTimeout(function () { d.remove(); }, ms || 2600);
  }
  UI.toast = toast;
  function ago(ts) {
    if (!ts) return t('Never');
    var s = Math.round((Date.now() - ts) / 1000);
    if (s < 60) return t('Just Now');
    if (s < 3600) return Math.round(s / 60) + ' ' + t('Min Ago');
    if (s < 86400) return Math.round(s / 3600) + ' ' + t('Hr Ago');
    return Math.round(s / 86400) + ' ' + t('Days Ago');
  }
  function fmtDate(ts) { if (!ts) return ''; var d = new Date(ts); return d.getDate() + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()] + ' ' + d.getFullYear(); }
  function left(ms) {
    if (ms <= 0) return t('Deadline Passed');
    var h = Math.floor(ms / 3600000), d = Math.floor(h / 24);
    return (d ? d + t('d') + ' ' : '') + (h % 24) + t('h') + ' ' + Math.floor((ms % 3600000) / 60000) + t('m') + ' ' + t('Left');
  }
  function chip(st) {
    var m = { pending: ['c-p', 'Pending'], rejected: ['c-r', 'Rejected'], approved: ['c-a', 'Approved'] }[st] || ['c-c', st];
    return '<span class="chip ' + m[0] + '">' + t(m[1]) + '</span>';
  }
  function titleCase(s) { return String(s || '').toLowerCase().replace(/(^|[\s(\-\/.])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); }); }
  UI.titleCase = titleCase;

  /* ---------- theme: data-theme (style) + class (dark/light) ---------- */
  function applyTheme() {
    var s = S().settings, th = s.theme;
    if (th === 'system') th = window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    var de = document.documentElement;
    de.className = th === 'light' ? 'light' : 'dark';
    de.setAttribute('data-theme', themeId(s.themeStyle));
    if (window.I18N) I18N.set(s.lang);
    var pg = getComputedStyle(de).getPropertyValue('--page').trim();
    Native.call('theme', { dark: th !== 'light', color: pg }).catch(function () {});
  }
  UI.applyTheme = applyTheme;
  if (window.matchMedia) try { matchMedia('(prefers-color-scheme: light)').addEventListener('change', function () { applyTheme(); }); } catch (e) {}

  /* ---------- shell ---------- */
  var TABS = [['home', 'home', 'Home'], ['apps', 'apps', 'Applications'], ['bill', 'bill', 'Bill'], ['docs', 'folder', 'Documents']];
  function footer() {
    return '<div class="foot">' + t('Designed & Developed By') + ' <span class="heart">\u2665\uFE0F</span> <a onclick="UI.ext(\'' + GH + '\')">Yuvraj Chauhan</a></div>';
  }
  UI.footer = footer;
  function nav() {
    return '<nav class="nav">' + TABS.map(function (x) {
      return '<button class="' + (UI.route === x[0] ? 'on' : '') + '" onclick="UI.tab(\'' + x[0] + '\')"><span class="pill">' + icon(x[1], 22) + '</span>' + t(x[2]) + '</button>';
    }).join('') + '</nav>';
  }
  function hdrMain(title, sub) {
    return '<header class="hdr"><button class="appic menu" onclick="UI.drawer(true)" aria-label="' + t('Menu') + '"><span class="menuhint"><i></i><i></i><i></i></span></button><div class="t"><h1>' + title + '</h1><div class="s">' + esc(sub || '') + '</div></div>' +
      '<button class="iconbtn" onclick="UI.go(\'notifs\')" aria-label="' + t('Notifications') + '">' + icon('bell', 20) + (UI.unread ? '<span class="badge">' + UI.unread + '</span>' : '') + '</button>' +
      '<button class="iconbtn gear" onclick="UI.go(\'settings\')" aria-label="' + t('Settings') + '">' + icon('gear', 20) + '</button></header>';
  }
  function hdrBack(title, sub, right) {
    return '<header class="hdr"><button class="iconbtn" onclick="UI.back()" aria-label="' + t('Back') + '">' + icon('back', 22) + '</button><div class="t"><h1>' + title + '</h1>' + (sub ? '<div class="s">' + sub + '</div>' : '') + '</div>' + (right || '') + '</header>';
  }
  function themeName() {
    var id = themeId(S().settings.themeStyle);
    var m = THEMES.filter(function (x) { return x[0] === id; })[0];
    return m ? m[1] : 'Royal Electric';
  }
  function sidebar(mob) {
    var close = mob ? 'UI.drawer(false);' : '';
    var items = [
      ['home', 'home', 'Dashboard', "UI.tab('home')"],
      ['na', 'plus', 'New Application', "UI.newApp()"],
      ['apps', 'apps', 'Applications', "UI.tab('apps')"],
      ['bill', 'bill', 'Bill Download & Pay', "UI.tab('bill')"],
      ['billhist', 'history', 'Bill History', "UI.go('billhist')"],
      ['rechist', 'rupee', 'Payment Receipt History', "UI.go('rechist')"],
      ['docs', 'folder', 'Documents', "UI.tab('docs')"],
      ['vslogin', 'lock', 'Login And Sync', "VSLogin.open()"],
      ['settings', 'gear', 'Settings & Login', "UI.go('settings')"]
    ];
    var r = UI.route;
    var quick = '<div class="sb-lbl">' + t('Quick Actions') + '</div><div class="sb-nav">' +
      '<button class="sb-btn" onclick="UI.drawer(false);UI.addOld()">' + icon('history', 18) + '<span>' + t('Add Old Application') + '</span></button>' +
      '<button class="sb-btn" onclick="UI.drawer(false);UI.startDirectService(\'name\')">' + icon('apps', 18) + '<span>' + t('Change Of Name') + '</span></button>' +
      '<button class="sb-btn" onclick="UI.drawer(false);UI.startDirectService(\'address\')">' + icon('apps', 18) + '<span>' + t('Correction Of Address') + '</span></button>' +
      '<button class="sb-btn" onclick="UI.drawer(false);UI.startDirectService(\'load\')">' + icon('apps', 18) + '<span>' + t('Change Load / Demand') + '</span></button></div>' +
      '<div class="sb-lbl">' + t('Guest Services (No Login Needed)') + '</div><div class="sb-nav">' +
      '<button class="sb-btn" onclick="UI.drawer(false);NAUI.openGuestService(\'newconn\')">' + icon('ext', 18) + '<span>' + t('New Connection Request') + '</span></button>' +
      '<button class="sb-btn" onclick="UI.drawer(false);NAUI.openGuestService(\'pdamnesty\')">' + icon('ext', 18) + '<span>' + t('PD Amnesty Scheme') + '</span></button>' +
      '<button class="sb-btn" onclick="UI.drawer(false);NAUI.openGuestService(\'contactupdate\')">' + icon('ext', 18) + '<span>' + t('Mobile Number / Email Update') + '</span></button></div>';
    return '<aside class="sidebar' + (mob ? ' drawer' : '') + '"' + (mob ? ' onclick="event.stopPropagation()"' : '') + '><div class="sb-brand"><div class="appic"></div><div class="grow"><b>VidyutSewa</b><div class="tiny muted">By Yuvraj • v' + VERSION + '</div></div></div>' +
      '<div class="sb-lbl">' + t('Navigation') + '</div><div class="sb-nav">' + items.map(function (x) {
        var on = (r === x[0]) || (x[0] === 'apps' && r === 'detail') || (x[0] === 'bill' && r === 'billpay');
        return '<button class="sb-btn ' + (on ? 'on' : '') + '" onclick="' + close + x[3] + '">' + icon(x[1], 18) + '<span>' + t(x[2]) + '</span></button>';
      }).join('') + '</div>' + quick +
      '<div class="sb-foot"><div class="sb-stat"><div>' + t('Auto-Login') + ': <b style="color:' + (UI.credsSaved ? 'var(--cg)' : 'var(--sub)') + '">' + (UI.credsSaved ? t('Saved') + ' ✓' : t('Not Saved')) + '</b></div>' +
      '<div class="tiny muted">' + t('Theme') + ': ' + esc(themeName()) + '</div></div></div></aside>';
  }
  UI.drawer = function (open) { UI.drawerOpen = !!open; render(true); };
  function page(hdr, body, withNav) {
    return '<div class="desk-shell">' + sidebar() + '<div class="screen">' + hdr + '<main class="content" id="content">' + body + '</main>' + footer() + (withNav ? nav() : '') + '</div></div>';
  }

  var screens = {};
  UI.screens = screens;
  function render(keepScroll) {
    var c = $('#content'), st = keepScroll && c ? c.scrollTop : 0;
    var ae = document.activeElement, foc = null;
    if (keepScroll && ae && root && root.contains(ae) && (ae.id || (ae.getAttribute && ae.getAttribute('data-k')))) {
      var s0 = null, s1 = null; try { s0 = ae.selectionStart; s1 = ae.selectionEnd; } catch (e) {}
      foc = { id: ae.id || '', dk: ae.getAttribute ? ae.getAttribute('data-k') : '', s0: s0, s1: s1 };
    }
    if (UI.locked) { root.innerHTML = screens.lock(); return; }
    var fn = screens[UI.route] || screens.home;
    root.innerHTML = fn(UI.params || {});
    if (UI.drawerOpen) root.insertAdjacentHTML('beforeend', '<div class="drawerwrap" onclick="UI.drawer(false)">' + sidebar(true) + '</div>');
    if (keepScroll) {
      c = $('#content'); if (c) c.scrollTop = st;
      if (foc) {
        var el = foc.id ? root.querySelector('#' + foc.id) : (foc.dk ? root.querySelector('[data-k="' + foc.dk + '"]') : null);
        if (el && !el.disabled) { try { el.focus(); if (foc.s0 != null && el.setSelectionRange) el.setSelectionRange(foc.s0, foc.s1 != null ? foc.s1 : foc.s0); } catch (e) {} }
      }
    }
  }
  UI.render = render;
  UI.go = function (route, params) { UI.stack.push({ route: UI.route, params: UI.params }); UI.route = route; UI.params = params || {}; render(); };
  UI.tab = function (route) { UI.stack = []; UI.route = route; UI.params = {}; render(); };
  UI.back = function () {
    var sh = document.querySelector('.sheetwrap'); if (sh) { sh.remove(); return true; }
    if (UI.locked) { Native.call('exit').catch(function () {}); return false; }
    if (UI.stack.length) { var p = UI.stack.pop(); UI.route = p.route; UI.params = p.params; render(); return true; }
    if (UI.route !== 'home') { UI.tab('home'); return true; }
    Native.call('exit').catch(function () {});
    return false;
  };
  UI.ext = function (url) { Native.call('openExternal', { url: url }); };

  /* ---------- sheets / dialogs ---------- */
  function sheet(html, onClose) {
    var w = document.createElement('div'); w.className = 'sheetwrap';
    w.innerHTML = '<div class="sheet"><div class="grab"></div>' + html + '</div>';
    w.addEventListener('click', function (e) { if (e.target === w) { w.remove(); if (onClose) onClose(); } });
    document.body.appendChild(w); return w;
  }
  UI.sheet = sheet;
  UI.closeSheet = function () { var s = document.querySelector('.sheetwrap'); if (s) s.remove(); };
  function confirmBox(title, text, okLabel, danger) {
    return new Promise(function (res) {
      var w = sheet('<h3>' + title + '</h3><div class="muted small">' + text + '</div><div class="btns2"><button class="btn out" id="cb-no">' + t('Cancel') + '</button><button class="btn ' + (danger ? 'danger' : 'pri') + '" id="cb-yes">' + (okLabel || t('Yes')) + '</button></div>', function () { res(false); });
      w.querySelector('#cb-no').onclick = function () { w.remove(); res(false); };
      w.querySelector('#cb-yes').onclick = function () { w.remove(); res(true); };
    });
  }
  UI.confirmBox = confirmBox;

  /* ---------- PDF preview ---------- */
  UI.preview = async function (id, slot, bytes, title) {
    var w = sheet('<div class="row between"><h3>' + esc(title || t('Preview')) + '</h3><button class="iconbtn" onclick="UI.closeSheet()">' + icon('x') + '</button></div><div class="pdfview" id="pv"><div class="empty"><span class="spin"></span></div></div>');
    try {
      if (!bytes) { var d = await Native.call('readDoc', { id: id, slot: slot }); if (!d) throw new Error(t('File Not Found')); bytes = D.bytesFromB64(d.b64); }
      var canv = await D.renderAll(bytes, 1100);
      var pv = w.querySelector('#pv'); pv.innerHTML = ''; canv.forEach(function (c) { pv.appendChild(c); });
    } catch (e) { w.querySelector('#pv').innerHTML = '<div class="empty">' + esc(e.message) + '</div>'; }
  };

  /* ---------- file picking + compression (compressed ONCE, on the device) ---------- */
  function pickFiles(kind, multiple) {
    return new Promise(function (res) {
      var inp = document.createElement('input'); inp.type = 'file';
      if (kind === 'camera') { inp.accept = 'image/*'; inp.setAttribute('capture', 'environment'); }
      else if (kind === 'gallery') inp.accept = 'image/*';
      else inp.accept = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png';
      if (multiple) inp.multiple = true;
      inp.style.display = 'none'; document.body.appendChild(inp);
      inp.onchange = function () { var f = Array.from(inp.files || []); inp.remove(); res(f); };
      inp.click();
    });
  }
  UI.pickFiles = pickFiles;
  function slotLabel(slot) { return slot === 'agreement' ? t('Agreement') : slot === 'formx' ? 'Form X' : t('Correction PDF'); }
  function slotKey(slot) { return slot === 'agreement' ? 'Agreement' : slot === 'formx' ? 'FormX' : 'SpellingCorrection'; }
  function modeBox(holder, fn) {   // the clear choice: 1 PDF (spelling correction) or 2 PDFs (normal)
    var m = holder.mode === 'spell' ? 'spell' : 'normal';
    function opt(key, title, sub) {
      var on = m === key;
      return '<div class="card modecard ' + (on ? 'sel' : '') + '" style="margin:0" onclick="' + fn + '(\'' + key + '\')"><div class="grow"><b>' + title + '</b><div class="tiny muted">' + sub + '</div></div>' + (on ? icon('check', 20, ' style="stroke:var(--acc)"') : '') + '</div>';
    }
    return '<div class="field" id="mode-seg"><label>' + t('Application Type') + '</label><div style="display:flex;flex-direction:column;gap:8px">' +
      opt('normal', t('Normal - Agreement + Form X'), t('Agreement And Form X Are Both Mandatory.')) +
      opt('spell', t('Spelling Correction - 1 PDF'), t('Only One PDF Is Uploaded When The Reason Is A Spelling Correction.')) + '</div></div>';
  }
  async function processInto(holder, slot, file, rerender) {
    holder[slot] = { busy: true, origName: file.name };
    rerender();
    try {
      var r = await D.process(file, {});
      holder[slot] = { bytes: r.bytes, size: r.size, origSize: r.origSize, compressed: r.compressed, origName: file.name, name: slotKey(slot), skipped: r.skipped || 0, wrapped: !!r.wrapped };
      holder[slot].thumb = await D.thumb(r.bytes, 220);
    } catch (e) { holder[slot] = { err: e.message || String(e), origName: file.name }; }
    rerender();
  }
  UI.pick = async function (holderName, slot, kind) {
    var holder = UI[holderName].docs;
    var files = await pickFiles(kind, false);
    if (!files.length) return;
    var f = files[0], g = slot === 'single' ? '' : P.guessSlot(f.name);
    if (g && g !== slot && !holder[g]) { toast(t('Name Looks Like') + ' ' + slotLabel(g) + ' \u2192 ' + t('Placed There')); slot = g; }
    processInto(holder, slot, f, function () { render(true); });
  };
  UI.pickBoth = async function (holderName) {
    var holder = UI[holderName].docs;
    var files = await pickFiles('files', true);
    if (!files.length) return;
    var assign = {}, rest = [];
    files.slice(0, 4).forEach(function (f) { var g = P.guessSlot(f.name); if (g && !assign[g]) assign[g] = f; else rest.push(f); });
    ['agreement', 'formx'].forEach(function (s) { if (!assign[s] && rest.length) assign[s] = rest.shift(); });
    if (files.length > 1 && !P.guessSlot(files[0].name) && !P.guessSlot(files[1].name)) toast(t('Could Not Tell Files Apart By Name. Check And Use Swap If Needed.'), 3600);
    Object.keys(assign).forEach(function (s) { processInto(holder, s, assign[s], function () { render(true); }); });
  };
  UI.swap = function (holderName) { var h = UI[holderName].docs, a = h.agreement; h.agreement = h.formx; h.formx = a; ['agreement', 'formx'].forEach(function (s) { if (h[s]) h[s].name = s === 'agreement' ? 'Agreement' : 'FormX'; }); if (!h.agreement) delete h.agreement; if (!h.formx) delete h.formx; render(true); toast(t('Swapped')); };
  UI.clearSlot = function (holderName, slot) { delete UI[holderName].docs[slot]; render(true); };
  UI.previewDraft = function (holderName, slot) { var d = UI[holderName].docs[slot]; if (d && d.bytes) UI.preview(null, null, d.bytes, slotLabel(slot)); };

  function slotHtml(holderName, slot) {
    var d = UI[holderName].docs[slot], label = slotLabel(slot);
    var hint = slot === 'agreement' ? t('Sale Deed / Agreement / Ownership Proof') : slot === 'formx' ? t('Form X Signed By Old Consumer') : t('The One PDF For A Spelling Correction');
    var head = '<div class="row between"><div class="row">' + icon('file', 18, ' style="stroke:var(--acc)"') + '<div><b style="font-size:14px">' + label + '</b><div class="tiny muted">' + hint + '</div></div></div>';
    var hn = "'" + holderName + "','" + slot + "'";
    if (!d) return '<div class="slot">' + head + '<span class="chip c-c">' + t('Required') + '</span></div>' +
      '<div class="pickrow"><button class="btn ghost sm" onclick="UI.pick(' + hn + ',\'camera\')">' + icon('camera', 16) + t('Camera') + '</button>' +
      '<button class="btn ghost sm" onclick="UI.pick(' + hn + ',\'gallery\')">' + icon('image', 16) + t('Gallery') + '</button>' +
      '<button class="btn ghost sm" onclick="UI.pick(' + hn + ',\'files\')">' + icon('file', 16) + t('Files') + '</button></div></div>';
    if (d.busy) return '<div class="slot">' + head + '</div><div class="row small muted"><span class="spin"></span> ' + t('Compressing') + ' ' + esc(d.origName || '') + '\u2026</div></div>';
    if (d.err) return '<div class="slot">' + head + '<span class="chip c-r">' + t('Error') + '</span></div><div class="small" style="color:var(--cr)">' + esc(d.err) + '</div>' +
      '<button class="btn ghost sm" onclick="UI.clearSlot(' + hn + ')">' + icon('refresh', 16) + t('Try Again') + '</button></div>';
    return '<div class="slot done">' + head + '<span class="chip c-a">' + icon('check', 12) + ' ' + t('Ready') + '</span></div>' +
      '<div class="row"><div class="thumb" style="background-image:url(' + (d.thumb || '') + ')" onclick="UI.previewDraft(' + hn + ')"></div>' +
      '<div class="grow"><div class="small ell"><b>' + esc(d.name) + '.pdf</b></div><div class="tiny muted ell">' + esc(d.origName || '') + '</div>' +
      '<div class="small">' + (d.compressed ? D.fmtSize(d.origSize) + ' \u2192 <b class="acc">' + D.fmtSize(d.size) + '</b>' : '<b class="acc">' + D.fmtSize(d.size) + '</b> \u2022 ' + t('Not Compressed (Up To 1 MB)')) + '</div>' +
      (d.skipped ? '<div class="tiny" style="color:var(--cr)">' + t('Only First 12 Pages Kept') + '</div>' : '') +
      '<div class="row" style="margin-top:4px"><button class="btn ghost sm" onclick="UI.previewDraft(' + hn + ')">' + icon('eye', 14) + t('Preview') + '</button>' +
      '<button class="btn ghost sm" onclick="UI.clearSlot(' + hn + ')">' + icon('refresh', 14) + t('Change') + '</button></div></div></div></div>';
  }
  function docsBlock(holderName) {
    var H = UI[holderName], h = H.docs, spell = H.mode === 'spell';
    var note = '<div class="tiny muted" style="text-align:center">' + t('Files Up To 1 MB Are Not Compressed. Bigger Files Are Gently Compressed To Under 1 MB. File Names Have No Spaces.') + '</div>';
    if (spell) return slotHtml(holderName, 'single') + note;
    return '<button class="btn out sm" style="width:100%" onclick="UI.pickBoth(\'' + holderName + '\')">' + icon('sparkle', 16) + t('Pick Both Files (Auto Detect By Name)') + '</button>' +
      slotHtml(holderName, 'agreement') +
      '<div class="row" style="justify-content:center"><button class="btn ghost sm" onclick="UI.swap(\'' + holderName + '\')" ' + (h.agreement || h.formx ? '' : 'disabled') + '>' + icon('swap', 16) + t('Swap') + '</button></div>' +
      slotHtml(holderName, 'formx') + note;
  }
  function docsReady(H) { var h = H.docs, ok = function (s) { return h[s] && h[s].bytes; }; return H.mode === 'spell' ? !!ok('single') : !!(ok('agreement') && ok('formx')); }
  async function saveDocsTo(id, h, mode) {
    var out = {};
    for (var slot of P.docSlots(mode)) {
      var d = h[slot];
      var name = P.docName(id, slot);   // clean name: letters, digits, _ and - only
      var r = await Native.call('saveDoc', { id: id, slot: slot, name: name, b64: D.b64FromBytes(d.bytes) });
      out[slot] = { name: name, size: d.size, origSize: d.origSize, at: Date.now() };
    }
    return out;
  }
  UI._h = { esc: esc, page: page, hdrMain: hdrMain, hdrBack: hdrBack, chip: chip, ago: ago, left: left, fmtDate: fmtDate, sheet: sheet,
    confirmBox: confirmBox, docsBlock: docsBlock, docsReady: docsReady, saveDocsTo: saveDocsTo, pickFiles: pickFiles, $: $,
    t: t, S: S, consts: { GH: GH, REPO: REPO, REPO_API: REPO_API, LOGIN_URL: LOGIN_URL, BILL_SITE: BILL_SITE, VERSION: VERSION, DISCLAIMER: DISCLAIMER, THEMES: THEMES } };
  UI._setRoot = function (r) { root = r; };

  /* ---------- MODE SELECT (first run) ---------- */
  screens.mode = function () {
    var s = S().settings, m = UI.modePick || s.mode || 'shop';
    return '<div class="screen"><main class="content" id="content" style="justify-content:center;gap:14px;padding-top:30px">' +
      '<div style="text-align:center"><div class="appic" style="width:72px;height:72px;margin:0 auto 10px;border-radius:20px"></div><h2 style="font-size:20px">' + t('Welcome To') + ' Vidyut<span class="acc">Sewa</span></h2><div class="muted small">' + t('Choose How You Will Use The App') + '</div></div>' +
      '<div class="card modecard ' + (m === 'shop' ? 'sel' : '') + '" onclick="UI.modePick=\'shop\';UI.render(true)"><div class="big-ico">' + icon('store', 28) + '</div><div class="grow"><b>' + t('Shop Mode') + '</b><div class="small muted">' + t('For Cyber Cafe / CSC / Xerox Shops. Many Customers, Service Fee And Earnings.') + '</div></div>' + (m === 'shop' ? icon('check', 22, ' style="stroke:var(--acc)"') : '') + '</div>' +
      '<div class="card modecard ' + (m === 'personal' ? 'sel' : '') + '" onclick="UI.modePick=\'personal\';UI.render(true)"><div class="big-ico">' + icon('user', 28) + '</div><div class="grow"><b>' + t('Personal Mode') + '</b><div class="small muted">' + t('For Your Own Or Family Connection. Simple And Clean.') + '</div></div>' + (m === 'personal' ? icon('check', 22, ' style="stroke:var(--acc)"') : '') + '</div>' +
      (m === 'shop' ? '<div class="field"><label>' + t('Shop Name') + '</label><input class="inp" id="m-shop" placeholder="' + t('E.g. Yuvi Xerox & Online Services') + '" value="' + esc(s.shopName) + '"></div>' +
        '<div class="field"><label>' + t('Default Service Fee (\u20B9)') + '</label><input class="inp" id="m-fee" inputmode="numeric" value="' + esc(s.fee) + '"></div>' : '') +
      '<button class="btn pri" onclick="UI.saveMode()">' + t('Continue') + ' ' + icon('right', 18) + '</button>' +
      '<div class="tiny muted" style="text-align:center">' + t('You Can Change This Anytime In Settings.') + '</div></main>' + footer() + '</div>';
  };
  UI.saveMode = function () {
    var s = S().settings; s.mode = UI.modePick || s.mode || 'shop';
    var sh = $('#m-shop'), fe = $('#m-fee');
    if (sh) s.shopName = sh.value.trim();
    if (fe) s.fee = Math.max(0, parseInt(fe.value, 10) || 0);
    s.onboarded = true; VS.changed(); VS.schedule(); UI.tab('home');
  };

  /* ---------- LOCK ---------- */
  var pinBuf = '';
  screens.lock = function () {
    var s = S().settings;
    return '<div class="screen"><main class="content" style="justify-content:center;align-items:center;gap:12px">' +
      '<div class="appic" style="width:64px;height:64px;border-radius:18px"></div><h2 style="font-size:18px">' + t('Enter PIN') + '</h2>' +
      '<div class="pin">' + [0, 1, 2, 3].map(function (i) { return '<i class="' + (pinBuf.length > i ? 'f' : '') + '"></i>'; }).join('') + '</div>' +
      '<div class="keypad">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return '<button onclick="UI.pinKey(' + n + ')">' + n + '</button>'; }).join('') +
      (s.bio && Native.platform === 'android' ? '<button onclick="UI.bio()">' + icon('finger', 24) + '</button>' : '<span></span>') +
      '<button onclick="UI.pinKey(0)">0</button><button onclick="UI.pinKey(-1)">' + icon('back', 22) + '</button></div></main>' + footer() + '</div>';
  };
  UI.pinKey = async function (n) {
    if (n === -1) pinBuf = pinBuf.slice(0, -1); else if (pinBuf.length < 4) pinBuf += n;
    render();
    if (pinBuf.length === 4) {
      var ok = (await VS.sha(pinBuf)) === S().settings.pinHash; pinBuf = '';
      if (ok) { UI.locked = false; render(); } else { toast(t('Wrong PIN')); render(); }
    }
  };
  document.addEventListener('keydown', function (e) {         // PC: the PIN pad also takes keyboard digits and Backspace
    if (!UI.locked || e.repeat) return;
    if (/^[0-9]$/.test(e.key)) UI.pinKey(+e.key);
    else if (e.key === 'Backspace') UI.pinKey(-1);
  });
  UI.bio = async function () {
    try { var r = await Native.call('biometric', { title: 'VidyutSewa' }); if (r && r.ok) { UI.locked = false; render(); } } catch (e) { toast(e.message); }
  };

  /* ---------- HOME ---------- */
  UI.startDirectService = function (svc) {
    UI.newApp();
    if (window.NAUI && NAUI.startService) NAUI.startService(svc);
  };
  screens.home = function () {
    var s = S().settings, st = VS.stats(UI.period), shop = s.mode === 'shop';
    var dls = S().apps.map(function (a) { return { a: a, d: VS.deadline(a) }; }).filter(function (x) { return x.d; }).sort(function (x, y) { return x.d.end - y.d.end; });
    var sub = shop ? (s.shopName || t('Shop Mode')) : t('Personal Mode');
    var body = '<div class="seg"><button class="' + (UI.period === 'today' ? 'on' : '') + '" onclick="UI.period=\'today\';UI.render(true)">' + t('Today') + '</button><button class="' + (UI.period === 'month' ? 'on' : '') + '" onclick="UI.period=\'month\';UI.render(true)">' + t('This Month') + '</button></div>' +
      '<div class="st4"><div class="card stat x"><div class="n">' + st.applied + '</div><div class="l">' + t('Applied') + '</div></div><div class="card stat p"><div class="n">' + st.pending + '</div><div class="l">' + t('Pending') + '</div></div>' +
      '<div class="card stat r"><div class="n">' + st.rejected + '</div><div class="l">' + t('Rejected') + '</div></div><div class="card stat a"><div class="n">' + st.approved + '</div><div class="l">' + t('Approved') + '</div></div></div>' +
      (shop ? '<div class="card glow row between"><div class="row"><div class="ico">' + icon('rupee', 20) + '</div><div><div class="small muted">' + t('Service Fee Earnings') + ' \u2022 ' + (UI.period === 'today' ? t('Today') : t('This Month')) + '</div><div style="font-size:22px;font-weight:700" class="acc">\u20B9' + st.earnings + '</div></div></div><div class="tiny muted" style="text-align:right">' + (st.applied + st.billDls) + ' ' + t((st.applied + st.billDls) === 1 ? 'Customer' : 'Customers') + '</div></div>' : '') +
      '<div class="desk-only desk-grid3">' +
      '<div class="card glow" style="cursor:pointer" onclick="UI.startDirectService(\'name\')"><b>' + t('Change Of Name') + '</b><div class="tiny muted" style="margin-top:4px">' + t('Direct WSS Login') + ' \u2192</div></div>' +
      '<div class="card" style="cursor:pointer" onclick="UI.startDirectService(\'address\')"><b>' + t('Correction Of Address') + '</b><div class="tiny muted" style="margin-top:4px">' + t('Direct WSS Login') + ' \u2192</div></div>' +
      '<div class="card" style="cursor:pointer" onclick="UI.startDirectService(\'load\')"><b>' + t('Change Load / Demand') + '</b><div class="tiny muted" style="margin-top:4px">' + t('Direct WSS Login') + ' \u2192</div></div>' +
      '</div>' +
      '<button class="btn pri mob-only" onclick="UI.newApp()">' + icon('plus', 20) + t('New Application') + '</button>';
    if (dls.length) {
      body += '<div class="sec"><span class="row">' + icon('clock', 16, ' style="stroke:var(--cp)"') + t('Upload Deadlines (3 Days)') + '</span></div>';
      body += dls.slice(0, 4).map(function (x) {
        return '<div class="card row" onclick="UI.go(\'detail\',{id:\'' + x.a.id + '\'})" style="cursor:pointer"><div class="ico">' + icon('upload', 18) + '</div><div class="grow"><div class="row between"><b class="mono">' + x.a.id + '</b><span class="small countdown ' + (x.d.left < 86400000 ? 'late' : '') + '">' + left(x.d.left) + '</span></div><div class="small muted ell">' + esc(titleCase(x.a.newName) || '-') + ' \u2022 ' + t('Documents Not Uploaded') + '</div></div></div>';
      }).join('');
    }
    var pend = S().apps.filter(function (a) { return a.status !== 'approved'; }).length;
    body += '<div class="sec"><span class="row">' + t('Recent Activity') + (pend ? ' (' + pend + ' ' + t('Active') + ')' : '') + '</span><span class="row" style="gap:6px">' +
      (S().activity.length ? '<button class="btn danger sm" style="width:auto;min-height:28px;padding:4px 10px" onclick="UI.clearActivity()">' + t('Clear') + '</button>' : '') +
      '<button class="btn ghost sm" id="syncbtn" onclick="UI.sync()">' + icon('refresh', 14) + t('Check Now') + '</button></span></div>';
    var act = S().activity.slice(0, 6);
    body += act.length ? '<div class="card" style="padding:4px 12px">' + act.map(actRow).join('') + '</div>'
      : '<div class="card empty">' + icon('zap', 28) + '<div>' + t('No Activity Yet. Tap New Application Or The Menu For More.') + '</div></div>';
    return page(hdrMain('<b>VidyutSewa</b> By Yuvraj', sub), body, true);
  };
  function actIcon(type) {
    if (type === 'approved') return 'check';
    if (type === 'rejected' || type === 'reupload-failed') return 'alert';
    if (type === 'reupload') return 'upload';
    if (type === 'deleted') return 'trash';
    if (type === 'bill') return 'bill';
    return 'zap';
  }
  function actRow(a) {
    return '<div class="list-item" ' + (a.id ? 'onclick="UI.openApp(\'' + a.id + '\')" style="cursor:pointer"' : '') + '><div class="ico">' + icon(actIcon(a.type), 17) + '</div><div class="grow"><div class="small ell">' + esc(a.text) + '</div><div class="tiny muted">' + ago(a.t) + '</div></div></div>';
  }
  UI._h.actRow = actRow;
  UI.openApp = function (id) { if (VS.findApp(id)) UI.go('detail', { id: id }); };
  UI.sync = async function () {
    var b = $('#syncbtn'); if (b) b.innerHTML = '<span class="spin"></span>';
    try {
      if (!S().apps.some(function (a) { return a.status !== 'approved'; })) { toast(t('No Pending Applications To Check')); render(true); return; }
      var ev = await VS.syncAll();
      toast(ev && ev.length ? ev[0].title : t('Status Updated'));
    } catch (e) { toast(t('Could Not Check') + ': ' + e.message); }
    render(true);
  };

  /* ---------- APPLICATIONS ---------- */
  screens.apps = function () {
    var all = S().apps, q = UI.q.trim().toLowerCase();
    var cnt = { pending: 0, rejected: 0, approved: 0 };
    all.forEach(function (a) { cnt[a.status] = (cnt[a.status] || 0) + 1; });
    var list = all.filter(function (a) { return a.status === UI.appsTab; });
    if (q) list = all.filter(function (a) { return [a.id, a.newName, a.oldName, a.consumerNo, a.mobile].join(' ').toLowerCase().indexOf(q) >= 0; });
    var body = '<input class="inp" id="q" placeholder="' + t('Search ID, Name, Consumer No, Mobile') + '" value="' + esc(UI.q) + '" oninput="UI.q=this.value;UI.searchLater()">' +
      (q ? '<div class="small muted">' + list.length + ' ' + t('Results In All Applications') + '</div>' :
      '<div class="seg">' + ['pending', 'rejected', 'approved'].map(function (k) { return '<button class="' + (UI.appsTab === k ? 'on' : '') + '" onclick="UI.appsTab=\'' + k + '\';UI.render()">' + t(titleCase(k)) + ' (' + (cnt[k] || 0) + ')</button>'; }).join('') + '</div>') +
      '<div class="row between"><span class="tiny muted">' + t('Last Checked') + ' ' + ago(S().lastSync) + '</span><button class="btn ghost sm" id="syncbtn" onclick="UI.sync()">' + icon('refresh', 15) + t('Check Now') + '</button></div>' +
      '<div class="btns2" style="margin:8px 0"><button class="btn pri" onclick="UI.newApp()">' + icon('plus', 16) + ' ' + t('New Application') + '</button><button class="btn out" onclick="UI.addOld()">' + icon('history', 16) + ' ' + t('Add Old Application') + '</button></div>';
    body += list.length ? list.map(appCard).join('') : '<div class="card empty">' + icon('apps', 30) + '<div>' + (q ? t('No Match Found') : t('No Applications Here')) + '</div>' + (!q ? '<div class="row" style="justify-content:center;margin-top:10px"><button class="btn pri sm" onclick="UI.newApp()">' + icon('plus', 15) + t('New Application') + '</button><button class="btn out sm" onclick="UI.addOld()">' + t('Add Old Application') + '</button></div>' : '') + '</div>';
    return page(hdrMain(t('Applications'), all.length + ' ' + t('Saved On This Device')), body, true);
  };
  var sTimer; UI.searchLater = function () { clearTimeout(sTimer); sTimer = setTimeout(function () { render(true); var i = $('#q'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 300); };
  function appCard(a) {
    var dl = VS.deadline(a);
    return '<div class="card appcard" onclick="UI.go(\'detail\',{id:\'' + a.id + '\'})"><div class="top"><span class="id mono">' + a.id + '</span>' + chip(a.status) + '</div>' +
      '<div class="row between"><div class="grow"><div class="ell" style="font-weight:600">' + esc(titleCase(a.newName) || t('Name Not Loaded')) + '</div><div class="small muted mono ell">' + t('Consumer No') + ' ' + esc(a.consumerNo || '-') + (a.mobile ? ' \u2022 ' + esc(a.mobile) : '') + '</div></div>' + icon('right', 18, ' style="stroke:var(--mut)"') + '</div>' +
      '<div class="row between tiny muted"><span class="row" style="gap:4px">' + icon('clock', 12) + t('Checked') + ' ' + ago(a.lastChecked) + '</span><span class="row" style="gap:4px">' + icon('file', 12) + t('Docs') + ' ' + (a.docsUploaded == null ? '-' : a.docsUploaded) + (VS.hasDocs(a) ? ' \u2022 ' + t('PDFs Saved') : '') + '</span></div>' +
      (a.rawStatus ? '<div class="tiny ell" style="color:var(--acc)">' + esc(a.rawStatus) + '</div>' : '') +
      (dl ? '<div class="tiny countdown ' + (dl.left < 86400000 ? 'late' : '') + '">' + t('Upload') + ': ' + left(dl.left) + '</div>' : '') +
      (a.reuploadState === 'failed' ? '<div class="tiny" style="color:var(--cr)">' + t('Auto Re-Upload Failed') + '</div>' : '') + '</div>';
  }

  /* ---------- DETAIL ---------- */
  screens.detail = function (p) {
    var a = VS.findApp(p.id); if (!a) return page(hdrBack(t('Application')), '<div class="empty">' + t('Not Found') + '</div>');
    var shop = S().settings.mode === 'shop', bad = a.status === 'rejected', approved = a.status === 'approved';
    var isAddr = a.serviceType === 'address' || /address/i.test(a.reason || '');
    var steps = [
      { k: 'Application Submitted', done: true, sub: a.applicationDate || fmtDate(a.appliedAt || a.addedAt) },
      { k: 'Documents Uploaded', done: approved || a.docsUploaded >= VS.needDocs(a), sub: approved ? t('Completed') : (a.docsUploaded != null ? a.docsUploaded + ' ' + t('Documents On Official Site') : t('Not Checked Yet')) },
      { k: 'Fee Paid', done: approved || !!a.receiptNo, sub: a.receiptNo ? t('Receipt') + ' ' + a.receiptNo : (approved ? t('Completed') : t('Pending')) },
      { k: bad ? 'Rejected' : 'Approved', done: approved, bad: bad, sub: approved ? fmtDate(a.approvedAt) : (bad ? (a.rawStatus || '') : t('Waiting')) }
    ];
    var body = '<div class="card glow"><div class="row between"><span class="mono" style="font-size:20px;font-weight:700">' + a.id + '</span>' + chip(a.status) + '</div>' +
      '<div class="small" style="margin-top:4px;color:var(--acc)">' + esc(a.rawStatus || t('Status Not Checked Yet')) + '</div>' +
      '<div class="grid2" style="margin-top:10px"><div class="kv">' + t('New Name') + '<br><b>' + esc(titleCase(a.newName) || '-') + '</b></div><div class="kv">' + t('Old Name') + '<br><b>' + esc(titleCase(a.oldName) || '-') + '</b></div>' +
      '<div class="kv">' + t('Consumer No') + '<br><b class="mono">' + esc(a.consumerNo || '-') + '</b></div><div class="kv">' + t('Mobile') + '<br><b class="mono">' + esc(a.mobile || '-') + '</b></div>' +
      (a.reason ? '<div class="kv">' + t('Reason') + '<br><b>' + esc(a.reason) + '</b></div>' : '') + '<div class="kv">' + t('Last Checked') + '<br><b>' + ago(a.lastChecked) + '</b></div></div>' +
      (a.lastError ? '<div class="tiny" style="color:var(--cr);margin-top:6px">' + esc(a.lastError) + '</div>' : '') + '</div>';

    if (approved) {
      // Approved state (v1.2.0 Item 14): clean approved banner, docs auto-deleted, auto re-upload stopped, WhatsApp Acknowledgement Card, Check Current Name/Address On Bill
      var bc = UI.billCheck && UI.billCheck[a.id];
      body += '<div class="card" style="border-color:rgba(16,185,129,.55);background:rgba(16,185,129,.08)">' +
        '<div class="row between"><b>' + t('Application Approved') + ' \u2713</b><span class="chip c-g">' + t('Approved') + '</span></div>' +
        '<div class="tiny muted" style="margin-top:4px">' + t('Attached Docs Auto-Deleted \u2022 Auto Re-Upload Stopped.') + '</div>' +
        '<button class="btn wa" style="margin-top:10px" id="wa-ack-btn" onclick="UI.shareApprovedCard(\'' + a.id + '\')">' + icon('wa', 18) + ' ' + t('Share Status On WhatsApp') + '</button>' +
        '<div class="tiny muted" style="margin-top:5px;text-align:center">' + t('Sends Clean Acknowledgement Card To Customer.') + '</div></div>';
      body += '<div class="card"><b class="small">' + t(isAddr ? 'Check Current Address On Bill' : 'Check Current Name On Bill') + '</b>' +
        '<div class="tiny muted" style="margin-top:4px">' + t(isAddr ? 'Fetches Latest Bill To Verify Whether The New Address Is Updated Or Shows Upcoming Bill Date.' : 'Fetches Latest Bill To Verify Whether The New Name Is Updated Or Shows Upcoming Bill Date.') + '</div>' +
        '<button class="btn pri" style="margin-top:10px" id="chk-bill-btn" onclick="UI.checkBillUpdate(\'' + a.id + '\')">' + icon('search', 17) + ' ' + t(isAddr ? 'Check Current Address On Bill' : 'Check Current Name On Bill') + '</button>';
      if (bc) {
        if (bc.loading) body += '<div class="small muted" style="margin-top:8px"><span class="spin"></span> ' + t('Checking Latest Bill...') + '</div>';
        else if (bc.error) body += '<div class="warn" style="margin-top:8px">' + icon('alert', 16) + '<div>' + esc(bc.error) + '</div></div>';
        else {
          var upd = bc.status === 'updated';
          body += '<div class="card" style="margin-top:10px;border-color:' + (upd ? 'rgba(16,185,129,.6)' : 'rgba(245,158,11,.6)') + ';background:' + (upd ? 'rgba(16,185,129,.09)' : 'rgba(245,158,11,.09)') + '">' +
            '<b style="color:' + (upd ? 'var(--cg)' : 'var(--cp)') + '">' + (upd ? t(isAddr ? 'Address Updated On Latest Bill' : 'Name Updated On Latest Bill') + ' \u2713' : t(isAddr ? 'Current Bill Still Shows Old Address' : 'Current Bill Still Shows Old Name')) + '</b>' +
            '<div class="small" style="margin-top:4px">' + t('Latest Bill Value') + ': <b>' + esc(titleCase(bc.currentVal) || '-') + '</b>' + (bc.billDate ? ' (' + esc(bc.billDate) + ')' : '') + '</div>' +
            (!upd && bc.upcomingDate ? '<div class="small" style="margin-top:6px;color:var(--acc)"><b>' + t('Upcoming Bill Date') + ': ' + esc(bc.upcomingDate) + '</b> \u2014 ' + t(isAddr ? 'New Address Will Appear On This Bill!' : 'New Name Will Appear On This Bill!') + '</div>' : '') +
            '</div>';
        }
      }
      body += '</div>';
      body += '<div class="sec">' + t('Status Timeline') + '</div><div class="card"><div class="timeline">' + steps.map(function (s, i) {
        return '<div class="tl ' + (s.done ? 'done' : '') + '"><div class="dot"><i></i>' + (i < steps.length - 1 ? '<b></b>' : '') + '</div><div class="txt"><b>' + t(s.k) + '</b><span>' + esc(s.sub || '') + '</span></div></div>';
      }).join('') + '</div></div>';
      body += (UI.receiptCard ? UI.receiptCard(a) : '');
      body += '<div class="btns2"><button class="btn pri" onclick="UI.cert(\'' + a.id + '\')">' + icon('cert', 18) + t('Download Provisional Certificate') + '</button><button class="btn out" onclick="UI.officialStatus(\'' + a.id + '\')">' + icon('ext', 17) + t('Open Official Status') + '</button></div>' +
        '<button class="btn danger sm" style="width:100%;margin-top:4px" onclick="UI.delApp(\'' + a.id + '\')">' + icon('trash', 15) + t('Delete From App') + '</button>';
      return page(hdrBack(t('Application Details'), esc(titleCase(a.newName) || '')), body, false);
    }

    if (a.reuploadState === 'failed') body += '<div class="warn">' + icon('alert', 16) + '<div><b>' + t('Auto Re-Upload Failed') + '</b><br>' + esc(a.reuploadError || '') + '. ' + t('Tap Re-Upload To Upload On The Official Page.') + (a.reuploadDiag ? '<div class="tiny muted" style="margin-top:4px">' + esc(a.reuploadDiag) + '</div>' : '') + '</div></div>';
    if (a.reuploadState === 'done' && a.reuploadConfirm) body += '<div class="ok-box" style="border:1px solid var(--cg);border-radius:12px;padding:10px 12px;margin:8px 0;color:var(--cg)">' + icon('check', 16) + ' <b>' + t('Uploaded And Confirmed') + '</b><div class="tiny" style="color:var(--sub)">' + t('Official Page Shows Documents') + ': ' + a.reuploadConfirm.count + ' (' + t('Before') + ': ' + a.reuploadConfirm.before + ')' + (a.reuploadDiag ? ' \u2022 ' + esc(a.reuploadDiag) : '') + '</div></div>';
    var feeDue = a.status !== 'approved' && !a.receiptNo && !(a.receipt && a.receipt.status) && (a.docsUploaded > 0 || !!a.fee);
    if (feeDue) body += '<div class="card" style="border-color:rgba(16,185,129,.5)"><b class="small">' + t('Processing Fee Pending') + (a.fee ? ' - \u20B9' + esc(a.fee) : '') + '</b><div class="tiny muted" style="margin-top:2px">' + t('On The Official Page: Pay Now, Choose UPI, Then UPI-QR, And Scan The QR With Any UPI App.') + '</div>' +
      '<button class="btn ok" style="width:100%;margin-top:8px" onclick="UI.payFee(\'' + a.id + '\')">' + icon('zap', 17) + t('Pay Fee - Get UPI QR') + '</button></div>';
    if (a.receiptNo && !(a.receipt && /^official/.test(a.receipt.pdfSource || ''))) body += '<div class="card small" style="margin-bottom:8px"><b>' + t('Official Receipt Not Available Yet') + '</b><div class="tiny muted" style="margin:4px 0 8px">' + t('The App Never Makes Its Own Receipt. Tap Retry To Fetch The Official PDF.') + '</div><button class="btn pri" style="width:100%" onclick="UI.saveReceipt(\'' + a.id + '\')">' + icon('refresh', 16) + t('Retry') + '</button></div>';
    var dl = VS.deadline(a);
    if (dl) body += '<div class="warn">' + icon('clock', 16) + '<div>' + t('Upload Documents Within 3 Days Of Applying') + ': <b class="countdown ' + (dl.left < 86400000 ? 'late' : '') + '">' + left(dl.left) + '</b></div></div>';
    body += '<div class="sec">' + t('Status Timeline') + '</div><div class="card"><div class="timeline">' + steps.map(function (s, i) {
      return '<div class="tl ' + (s.done ? 'done' : '') + (s.bad ? ' bad' : '') + '"><div class="dot"><i></i>' + (i < steps.length - 1 ? '<b></b>' : '') + '</div><div class="txt"><b>' + t(s.k) + '</b><span>' + esc(s.sub || '') + '</span></div></div>';
    }).join('') + '</div></div>';
    body += '<div class="card"><div class="row between"><span class="muted small">' + t('Processing Fee') + '</span><b>' + (a.fee ? '\u20B9' + esc(a.fee) : '-') + '</b></div>' +
      '<div class="row between" style="margin-top:6px"><span class="muted small">' + t('Receipt No') + '</span><b class="mono small">' + esc(a.receiptNo || '-') + '</b></div>' +
      (a.receiptDate ? '<div class="row between" style="margin-top:6px"><span class="muted small">' + t('Receipt Date') + '</span><span class="small">' + esc(a.receiptDate) + '</span></div>' : '') +
      (shop ? '<div class="row between" style="margin-top:6px"><span class="muted small">' + t('Service Fee') + '</span><b class="acc">\u20B9' + esc(a.serviceFee || 0) + '</b></div>' : '') + '</div>';
    body += '<div class="sec">' + t('Saved PDFs') + '</div><div class="card" style="padding:4px 12px">' +
      '<div class="row between" style="padding:8px 0;border-bottom:1px solid var(--bd)"><div><div class="tiny muted">' + t('Application Type') + '</div><b class="small">' + (VS.docMode(a) === 'spell' ? t('Spelling Correction - 1 PDF') : t('Normal - Agreement + Form X')) + '</b></div>' +
      '<button class="btn ghost sm" onclick="UI.toggleType(\'' + a.id + '\')">' + icon('swap', 14) + t('Change Type') + '</button></div>';
    VS.docSlots(a).forEach(function (slot) {
      var d = a.docs && a.docs[slot];
      body += '<div class="list-item"><div class="ico">' + icon('file', 17) + '</div><div class="grow"><div class="small ell"><b>' + (d ? esc(d.name) : slotLabel(slot)) + '</b></div><div class="tiny muted">' + (d ? D.fmtSize(d.size) : t('Not Saved')) + '</div></div>' +
        (d ? '<button class="btn ghost sm" onclick="UI.preview(\'' + a.id + '\',\'' + slot + '\',null,\'' + esc(d.name) + '\')">' + icon('eye', 14) + '</button>' : '') +
        '<button class="btn ghost sm" onclick="UI.replaceDoc(\'' + a.id + '\',\'' + slot + '\')">' + icon(d ? 'refresh' : 'plus', 14) + '</button></div>';
    });
    body += '</div>';
    body += (UI.receiptCard ? UI.receiptCard(a) : '');
    body += '<div class="btns2"><button class="btn pri" onclick="UI.reupload(\'' + a.id + '\')">' + icon('upload', 18) + t('Re-Upload') + '</button><button class="btn wa" onclick="UI.shareApp(\'' + a.id + '\')">' + icon('wa', 18) + t('Share On WhatsApp') + '</button></div>' +
      '<div class="btns2"><button class="btn out" onclick="UI.officialStatus(\'' + a.id + '\')">' + icon('ext', 17) + t('Open Official Status') + '</button><button class="btn ghost" id="chk1" onclick="UI.checkOne(\'' + a.id + '\')">' + icon('refresh', 17) + t('Check Now') + '</button></div>' +
      '<button class="btn danger sm" style="width:100%;margin-top:4px" onclick="UI.delApp(\'' + a.id + '\')">' + icon('trash', 15) + t('Delete From App') + '</button>';
    return page(hdrBack(t('Application Details'), esc(titleCase(a.newName) || '')), body, false);
  };
  UI.billCheck = {};
  UI.checkBillUpdate = async function (id) {
    var a = VS.findApp(id); if (!a) return;
    if (!a.consumerNo || a.consumerNo.length !== 12) { toast(t('Consumer Number Not Available For This Application')); return; }
    UI.billCheck[id] = { loading: true }; render(true);
    try {
      var b = await VS.fetchBill(a.consumerNo);
      if (!b || !b.ok) throw new Error((b && b.error) || t('Could Not Fetch Latest Bill'));
      var isAddr = a.serviceType === 'address' || /address/i.test(a.reason || '');
      var res = isAddr ? P.addressMatchesBill(b.address, a.newAddress || a.newName, a.oldAddress || a.oldName) : P.nameMatchesBill(b.name, a.newName, a.oldName);
      var upDate = P.upcomingBillDate(b.billDate, b.period);
      UI.billCheck[id] = {
        loading: false, status: res.status,
        currentVal: isAddr ? (b.address || b.name) : b.name,
        billDate: b.billDate, upcomingDate: upDate || t('Next Billing Cycle')
      };
    } catch (e) { UI.billCheck[id] = { loading: false, error: e.message || String(e) }; }
    render(true);
  };
  function makeApprovedCardPng(a) {
    var cv = document.createElement('canvas'); cv.width = 800; cv.height = 520;
    var g = cv.getContext('2d');
    var bg = g.createLinearGradient(0, 0, 800, 520);
    bg.addColorStop(0, '#07102E'); bg.addColorStop(1, '#0F2458');
    g.fillStyle = bg; g.fillRect(0, 0, 800, 520);
    g.strokeStyle = 'rgba(16,185,129,0.75)'; g.lineWidth = 4;
    g.strokeRect(20, 20, 760, 480);
    g.fillStyle = '#10B981'; g.fillRect(46, 46, 210, 42);
    g.fillStyle = '#FFFFFF'; g.font = 'bold 20px sans-serif'; g.fillText('APPROVED  \u2713', 76, 74);
    g.fillStyle = '#93C5FD'; g.font = '600 18px sans-serif'; g.fillText('VidyutSewa By Yuvraj \u2022 Status Acknowledgement', 280, 74);
    g.fillStyle = '#FFFFFF'; g.font = 'bold 34px sans-serif';
    var isAddr = a.serviceType === 'address' || /address/i.test(a.reason || '');
    g.fillText(isAddr ? 'Address Correction Approved' : 'Name Change Approved', 46, 146);
    g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(46, 172, 708, 224);
    var rows = [
      ['Application ID', a.id || '-'],
      ['Consumer Number', a.consumerNo || '-'],
      ['Updated Name', titleCase(a.newName) || '-'],
      ['Previous Name', titleCase(a.oldName) || '-'],
      ['Approved Date', fmtDate(a.approvedAt || Date.now())]
    ];
    rows.forEach(function (r, idx) {
      var y = 212 + idx * 40;
      g.fillStyle = '#94A3B8'; g.font = '600 18px sans-serif'; g.fillText(r[0] + ':', 68, y);
      g.fillStyle = '#F8FAFC'; g.font = 'bold 19px sans-serif'; g.fillText(String(r[1]).slice(0, 42), 280, y);
    });
    var shop = S().settings.shopName;
    if (shop) { g.fillStyle = '#60A5FA'; g.font = '600 18px sans-serif'; g.fillText('Service Centre: ' + shop, 46, 434); }
    g.fillStyle = '#CBD5E1'; g.font = '500 16px sans-serif'; g.fillText('Designed & Developed By \u2665 Yuvraj Chauhan', 46, 474);
    var url = cv.toDataURL('image/png');
    return url.split(',')[1] || '';
  }
  UI.shareApprovedCard = async function (id) {
    var a = VS.findApp(id); if (!a) return;
    var s = S().settings;
    var isAddr = a.serviceType === 'address' || /address/i.test(a.reason || '');
    var caption = 'Namaste ' + (titleCase(a.newName) || '') + ' \uD83D\uDE4F\n' +
      'Your Electricity ' + (isAddr ? 'Address Correction' : 'Name Change') + ' Application Is APPROVED \u2705\n' +
      'Application ID: ' + a.id + '\nConsumer No: ' + (a.consumerNo || '-') +
      (s.shopName ? '\n- ' + s.shopName : '');
    try {
      var b64 = makeApprovedCardPng(a);
      var shr = await Native.call('share', {
        whatsapp: true, phone: a.mobile || '', text: caption,
        files: b64 ? [{ name: 'Acknowledgement_' + a.id + '.png', b64: b64, mime: 'image/png' }] : []
      });
      if (shr && shr.note) toast(shr.note, 4500);
    } catch (e) { toast(e.message || String(e), 3500); }
  };
  UI.checkOne = async function (id) {
    var a = VS.findApp(id), b = $('#chk1'); if (b) b.innerHTML = '<span class="spin"></span>';
    try {
      if (Native.platform === 'android') { await Native.call('syncNow', { id: id }); await VS.load(); }
      else { var ev = await VS.checkApp(a); ev.forEach(function (n) { if (S().settings.notify) Native.call('notify', { title: n.title, body: n.body }); }); }
      a = VS.findApp(id); toast(t('Status') + ': ' + (a && a.rawStatus || t('Updated')));
    } catch (e) { toast(t('Could Not Check') + ': ' + e.message); }
    VS.changed(); render(true);
  };
  UI.toggleType = async function (id) {
    var a = VS.findApp(id), to = VS.docMode(a) === 'spell' ? 'normal' : 'spell';
    var msg = to === 'spell' ? t('Only One PDF Will Be Needed. Saved Agreement And Form X Stay In The Vault Until You Delete Them.') : t('Agreement And Form X Will Both Be Needed. Add The Missing Ones.');
    if (!(await confirmBox(t('Change Application Type?'), msg, t('Change')))) return;
    a.docMode = to; VS.log('type', 'Type Changed - ' + a.id, a.id); VS.changed(); render(true);
  };
  UI.replaceDoc = async function (id, slot) {
    var files = await pickFiles('files', false); if (!files.length) return;
    toast(t('Compressing') + '\u2026');
    try {
      var r = await D.process(files[0], {});
      var a = VS.findApp(id), name = P.docName(id, slot);
      await Native.call('saveDoc', { id: id, slot: slot, name: name, b64: D.b64FromBytes(r.bytes) });
      a.docs = a.docs || {}; a.docs[slot] = { name: name, size: r.size, origSize: r.origSize, at: Date.now() }; a.docsDeleted = false;
      VS.changed(); render(true); toast(t('Saved') + ' ' + D.fmtSize(r.size));
    } catch (e) { toast(e.message); }
  };
  UI.reupload = function (id) {
    var a = VS.findApp(id);
    sheet('<h3>' + t('Re-Upload Documents') + '</h3><div class="small muted">' + (VS.docMode(a) === 'spell' ? t('The Official Upload Page Opens Inside The App. When It Asks For A File, Your Saved Correction PDF Is Offered First.') : t('The Official Upload Page Opens Inside The App. When It Asks For A File, Your Saved Agreement And Form X Are Offered First.')) + '</div>' +
      '<button class="btn pri" onclick="UI.closeSheet();UI.official(\'' + P.statusUrl(id) + '\',\'' + id + '\')">' + icon('ext', 17) + t('Open Upload Page') + '</button>' +
      (VS.hasDocs(a) ? '<button class="btn ghost" onclick="UI.autoUp(\'' + id + '\')">' + icon('zap', 17) + t('Try Automatic Re-Upload') + '</button><div class="tiny muted">' + t('Automatic Re-Upload Is Experimental And May Need The Official Page.') + '</div>' : ''));
  };
  UI.autoUp = async function (id) {
    UI.closeSheet(); toast(t('Re-Uploading Document') + ' - ' + id, 4000);
    try {
      var ev;
      if (Native.platform === 'android') { var r = await Native.call('reuploadNow', { id: id }); await VS.load(); ev = (r && r.events) || []; }
      else { ev = await VS.reupload(VS.findApp(id)); VS.changed(); ev.forEach(function (n) { Native.call('notify', { title: n.title, body: n.body }); }); }
      var last = ev[ev.length - 1]; toast(last ? last.title + (last.body ? ' - ' + last.body : '') : t('Done'), 5000);
    } catch (e) { toast(e.message, 4000); }
    render(true);
  };
  UI.shareApp = function (id) {
    var a = VS.findApp(id), s = S().settings;
    var tpl = (!s.waTemplate || s.waTemplate === VS.OLD_TEMPLATE) ? VS.DEFAULT_TEMPLATE : s.waTemplate;
    var text = P.fillTemplate(tpl, { type: t(VS.typeLabel(a)), name: titleCase(a.newName) || '', id: a.id, shopName: s.shopName || 'VidyutSewa', consumerNo: a.consumerNo, status: a.rawStatus });
    Native.call('share', { text: text, whatsapp: true, phone: a.mobile || '' }).then(function (r) { if (r && r.note) toast(r.note, 4500); }).catch(function (e) { toast(e.message); });
  };
  UI.officialStatus = function (id) { UI.official(P.statusUrl(id), id); };
  UI.payFee = function (id) {
    toast(t('Opening The Official Page. Tap Pay Now, Choose UPI, Then UPI-QR. The Receipt Is Saved In The App After Payment.'), 4500);
    UI.official(P.statusUrl(id), id);
  };
  UI.saveReceipt = async function (id) {
    var a = VS.findApp(id); if (!a) return;
    toast(t('Fetching The Receipt From The Official Site...'), 2500);
    try {
      var ok = await VS.saveReceiptFromStatus(a, null);
      if (ok) { VS.changed(); toast(t('Receipt Saved In The App'), 3500); }
      else { toast(t('No Receipt PDF On The Official Page Yet. It Appears After Payment.'), 4000); UI.officialStatus(id); }
    } catch (e) { toast(e.message, 4000); }
    render(true);
  };
  UI.cert = function (id) {
    var a = VS.findApp(id);
    if (a.certUrl) UI.official(a.certUrl, id); else { toast(t('Opening Official Page. Use Its Print / Certificate Button.'), 3500); UI.official(P.statusUrl(id), id); }
  };
  UI.delApp = async function (id) {
    if (!(await confirmBox(t('Delete Application?'), t('This Removes It And Its Saved PDFs From This Device Only. Nothing Changes On The Official Site.'), t('Delete'), true))) return;
    await VS.removeApp(id); VS.changed(); UI.back(); toast(t('Deleted'));
  };

  /* ---------- official site (in-app WebView / window) ---------- */
  UI.official = async function (url, id, mode) {
    try {
      var r = await Native.call('openOfficial', { url: url, appId: id || '', mode: mode || '' });
      if (r && r.applicationId) UI.onCapturedId(r.applicationId);
    } catch (e) { toast(e.message); }
  };
  Native.on('applicationId', function (d) { if (d && d.id) UI.onCapturedId(d.id); });
  UI.onCapturedId = function (id) {
    if (!P.validAppId(id)) return;
    if (UI.draft && UI.route === 'newapp') { UI.draft.appId = id; UI.draft.step = 3; render(true); toast(t('Application ID Captured') + ': ' + id, 4000); }
    else toast(t('Application ID Seen') + ': ' + id, 4000);
  };

  /* ---------- NEW APPLICATION ---------- */
  UI.newApp = function () {
    UI.draft = UI.draft && !UI.draft.saved ? UI.draft : { step: 1, mode: 'normal', name: '', cno: '', mobile: '', fee: S().settings.fee, checks: {}, docs: {}, appId: '' };
    UI.go('newapp');
  };
  var CHECKS = ['Agreement / Ownership Proof Ready', 'Form X Signed By Old Consumer', 'Registered Mobile Available For OTP', 'WSS Login Name And Password Ready (Or Register First)'];
  var CHECKS_SPELL = ['Spelling Correction PDF Ready', 'Registered Mobile Available For OTP', 'WSS Login Name And Password Ready (Or Register First)'];
  function checksFor(mode) { return mode === 'spell' ? CHECKS_SPELL : CHECKS; }
  UI.setDraftMode = function (m) { readNa1(); UI.draft.mode = m; UI.draft.checks = {}; render(true); };
  screens.newapp = function () {
    var d = UI.draft, shop = S().settings.mode === 'shop';
    var body = '<div class="steps">' + [1, 2, 3].map(function (i) { return '<i class="' + (d.step >= i ? 'on' : '') + '"></i>'; }).join('') + '</div>';
    if (d.step === 1) {
      body += '<div class="sec">' + t('Step 1: Customer & Checklist') + '</div>' +
        '<div class="field"><label>' + t('New Consumer Name') + '</label><input class="inp" id="na-name" value="' + esc(d.name) + '" placeholder="' + t('Full Name As On Documents') + '"></div>' +
        '<div class="field"><label>' + t('Consumer Number (12 Digits)') + '</label><input class="inp mono" id="na-cno" inputmode="numeric" maxlength="12" value="' + esc(d.cno) + '"></div>' +
        '<div class="field"><label>' + t('Customer Mobile (For WhatsApp, Optional)') + '</label><input class="inp mono" id="na-mob" inputmode="tel" maxlength="10" value="' + esc(d.mobile) + '"></div>' +
        (shop ? '<div class="field"><label>' + t('Service Fee (\u20B9)') + '</label><input class="inp" id="na-fee" inputmode="numeric" value="' + esc(d.fee) + '"></div>' : '') +
        modeBox(d, 'UI.setDraftMode') +
        '<div class="card">' + checksFor(d.mode).map(function (c, i) { return '<div class="check ' + (d.checks[i] ? 'on' : '') + '" onclick="UI.toggleCheck(' + i + ')"><span class="box">' + (d.checks[i] ? icon('check', 14) : '') + '</span><span>' + t(c) + '</span></div>'; }).join('') + '</div>' +
        '<button class="btn pri" onclick="UI.naNext1()">' + t('Next: Documents') + ' ' + icon('right', 18) + '</button>';
    } else if (d.step === 2) {
      body += '<div class="sec">' + t('Step 2: Documents') + '</div>' + docsBlock('draft') +
        '<div class="btns2"><button class="btn out" onclick="UI.draft.step=1;UI.render()">' + icon('back', 17) + t('Back') + '</button><button class="btn pri" ' + (docsReady(d) ? '' : 'disabled') + ' onclick="UI.naConfirmDocs()">' + t('Confirm') + ' ' + icon('check', 17) + '</button></div>';
    } else {
      body += '<div class="sec">' + t('Step 3: Apply On Official Site') + '</div>' +
        '<div class="card"><div class="kv">' + t('New Consumer Name') + ': <b>' + esc(d.name || '-') + '</b></div><div class="kv">' + t('Consumer No') + ': <b class="mono">' + esc(d.cno || '-') + '</b></div>' +
        '<div class="kv">' + t('Type') + ': <b>' + (d.mode === 'spell' ? t('Spelling Correction - 1 PDF') : t('Normal - Agreement + Form X')) + '</b></div>' +
        '<div class="kv">' + t('Documents') + ': <b>' + (d.mode === 'spell' ? t('Correction PDF') + ' ' + D.fmtSize(d.docs.single.size) : t('Agreement') + ' ' + D.fmtSize(d.docs.agreement.size) + ' \u2022 Form X ' + D.fmtSize(d.docs.formx.size)) + '</b></div></div>' +
        '<div class="card small"><b>' + t('On The Official Site') + ':</b><div class="muted" style="margin-top:4px;line-height:1.6">1. ' + t('Login (Login Name, Password, Captcha, OTP)') + '<br>2. ' + t('My Account \u2192 Select Consumer \u2192 Change Of Name') + '<br>3. ' + t('Fill New Name, Reason, OTP \u2192 Submit') + '<br>4. ' + t('Note The Application ID (The App Tries To Catch It)') + '<br>5. ' + t('Upload Documents (Your Saved PDFs Are Offered) And Pay Fee') + '</div>' +
        '<div class="tiny acc" style="margin-top:6px">' + t('You Type Captcha And OTP Yourself. Payment Happens Only On The Official Site.') + '</div></div>' +
        '<button class="btn pri" onclick="UI.naOpenSite()">' + icon('ext', 18) + t('Open Official Site To Apply') + '</button>' +
        '<div class="field"><label>' + t('Application ID (8 Digits)') + '</label><input class="inp mono" id="na-id" inputmode="numeric" maxlength="8" value="' + esc(d.appId) + '" placeholder="' + t('Captured Automatically Or Type Here') + '"></div>' +
        '<button class="btn pri" onclick="UI.naSave()">' + icon('check', 18) + t('Save Application') + '</button>' +
        '<button class="btn out sm" style="width:100%" onclick="UI.draft.step=2;UI.render()">' + icon('back', 15) + t('Back To Documents') + '</button>';
    }
    return page(hdrBack(t('New Application'), t('Step') + ' ' + d.step + ' / 3'), body, false);
  };
  UI.toggleCheck = function (i) { readNa1(); UI.draft.checks[i] = !UI.draft.checks[i]; render(true); };
  function readNa1() {
    var d = UI.draft, g = function (id) { var e = $(id); return e ? e.value.trim() : null; };
    var v; if ((v = g('#na-name')) !== null) d.name = v; if ((v = g('#na-cno')) !== null) d.cno = v.replace(/\D/g, '');
    if ((v = g('#na-mob')) !== null) d.mobile = v.replace(/\D/g, ''); if ((v = g('#na-fee')) !== null) d.fee = parseInt(v, 10) || 0;
  }
  UI.naNext1 = function () {
    readNa1(); var d = UI.draft;
    if (d.cno && !P.validConsumerNo(d.cno)) return toast(t('Consumer Number Must Be 12 Digits'));
    if (checksFor(d.mode).some(function (c, i) { return !d.checks[i]; })) toast(t('Tip: Keep All Checklist Items Ready Before Applying'), 3000);
    d.step = 2; render();
  };
  UI.naConfirmDocs = async function () {
    var d = UI.draft;
    var spell = d.mode === 'spell';
    if (!(await confirmBox(t('Confirm Documents'), (spell ? t('Correction PDF') + ': ' + D.fmtSize(d.docs.single.size) + '<br><br>' + t('Is The File Correct And Readable?') : t('Agreement') + ': ' + D.fmtSize(d.docs.agreement.size) + '<br>Form X: ' + D.fmtSize(d.docs.formx.size) + '<br><br>' + t('Are Both Files Correct And Readable?')), t('Yes, Correct')))) return;
    try { await saveDocsTo('draft', d.docs, d.mode); } catch (e) { return toast(e.message); }
    d.step = 3; render();
  };
  UI.naOpenSite = function () { var e = $('#na-id'); if (e) UI.draft.appId = e.value.trim(); UI.official(LOGIN_URL, 'draft', 'apply'); };
  UI.naSave = async function () {
    var d = UI.draft, e = $('#na-id'); if (e) d.appId = e.value.trim();
    if (!P.validAppId(d.appId)) return toast(t('Enter The 8-Digit Application ID'));
    if (VS.findApp(d.appId) && !(await confirmBox(t('Already Saved'), t('This Application ID Is Already In The App. Replace It?'), t('Replace')))) return;
    try {
      var docs = await saveDocsTo(d.appId, d.docs, d.mode);
      await Native.call('deleteDocs', { id: 'draft' }).catch(function () {});
      var a = { id: d.appId, newName: d.name.toUpperCase(), consumerNo: d.cno, mobile: d.mobile, status: 'pending', rawStatus: '', addedAt: Date.now(), appliedAt: Date.now(),
        serviceFee: S().settings.mode === 'shop' ? d.fee : 0, docs: docs, docMode: d.mode === 'spell' ? 'spell' : 'normal', history: [{ t: Date.now(), text: 'Saved In App' }], source: 'new' };
      VS.upsertApp(a); VS.log('added', 'New Application Saved - ' + a.id, a.id); VS.changed();
      d.saved = true; UI.draft = null;
      UI.stack = []; UI.route = 'detail'; UI.params = { id: a.id }; render();
      toast(t('Saved. Checking Status\u2026'));
      UI.checkOne(a.id);
    } catch (err) { toast(err.message); }
  };

  /* ---------- ADD OLD APPLICATION ---------- */
  UI.addOld = function () { UI.old = { id: '', ver: null, mode: 'normal', docs: {}, mobile: '', fee: S().settings.fee }; UI.go('addold'); };
  screens.addold = function () {
    var o = UI.old, shop = S().settings.mode === 'shop', v = o.ver;
    var body = '<div class="field"><label>' + t('Application ID (8 Digits)') + '</label><div class="inprow"><input class="inp mono" id="ao-id" inputmode="numeric" maxlength="8" value="' + esc(o.id) + '" placeholder="12345678"><button class="btn pri sm" id="ao-v" onclick="UI.verifyOld()" style="min-width:96px">' + t('Verify') + '</button></div></div>';
    if (v) {
      body += '<div class="card glow"><div class="row between"><b class="mono" style="font-size:17px">' + esc(v.applicationId) + '</b>' + chip(v.status) + '</div>' +
        '<div class="grid2" style="margin-top:8px"><div class="kv">' + t('New Name') + '<br><b>' + esc(titleCase(v.newName)) + '</b></div><div class="kv">' + t('Consumer No') + '<br><b class="mono">' + esc(v.consumerNo) + '</b></div>' +
        '<div class="kv">' + t('Old Name') + '<br><b>' + esc(titleCase(v.oldName)) + '</b></div><div class="kv">' + t('Documents Uploaded') + '<br><b>' + (v.docsUploaded == null ? '-' : v.docsUploaded) + '</b></div></div>' +
        '<div class="tiny acc" style="margin-top:6px">' + esc(v.rawStatus) + '</div></div>' +
        '<div class="field"><label>' + t('Customer Mobile (For WhatsApp, Optional)') + '</label><input class="inp mono" id="ao-mob" inputmode="tel" maxlength="10" value="' + esc(o.mobile || v.mobile || '') + '"></div>' +
        (shop ? '<div class="field"><label>' + t('Service Fee (\u20B9)') + '</label><input class="inp" id="ao-fee" inputmode="numeric" value="' + esc(o.fee) + '"></div>' : '') +
        modeBox(o, 'UI.setOldMode') + '<div class="sec">' + (o.mode === 'spell' ? t('One PDF Is Mandatory') : t('Both PDFs Are Mandatory')) + '</div>' + docsBlock('old') +
        '<button class="btn pri" ' + (docsReady(o) ? '' : 'disabled') + ' onclick="UI.saveOld()">' + icon('check', 18) + t('Save Application') + '</button>';
    } else body += '<div class="card small muted">' + t('Enter An Application ID You Already Applied For. The App Reads Its Status From The Official Site, Then You Attach Both PDFs So It Can Re-Upload If Needed.') + '</div>';
    return page(hdrBack(t('Add Old Application')), body, false);
  };
  UI.setOldMode = function (m) { var mm = $('#ao-mob'), ff = $('#ao-fee'); if (mm) UI.old.mobile = mm.value; if (ff) UI.old.fee = ff.value; UI.old.mode = m; render(true); };
  UI.verifyOld = async function () {
    var o = UI.old; o.id = ($('#ao-id').value || '').trim();
    if (!P.validAppId(o.id)) return toast(t('Enter The 8-Digit Application ID'));
    $('#ao-v').innerHTML = '<span class="spin"></span>';
    try {
      var p = await VS.fetchStatus(o.id);
      if (!p.found) { o.ver = null; toast(t('Application Not Found On Official Site')); }
      else { o.ver = p; if (/spell|correct/i.test(p.reason || '')) o.mode = 'spell'; }   // the site's own reason pre-selects the type; the choice stays visible
    } catch (e) { toast(t('Could Not Reach Official Site') + ': ' + e.message); }
    render(true);
  };
  UI.saveOld = async function () {
    var o = UI.old, v = o.ver, m = $('#ao-mob'), f = $('#ao-fee');
    if (!docsReady(o)) return toast(o.mode === 'spell' ? t('Attach The PDF First') : t('Attach Both PDFs First'));
    try {
      var id = v.applicationId || o.id;
      var docs = await saveDocsTo(id, o.docs, o.mode);
      var a = { id: id, status: v.status, addedAt: Date.now(), lastChecked: Date.now(), mobile: m ? m.value.replace(/\D/g, '') : '',
        serviceFee: S().settings.mode === 'shop' && f ? (parseInt(f.value, 10) || 0) : 0, docs: docs, docMode: o.mode === 'spell' ? 'spell' : 'normal', history: [{ t: Date.now(), text: v.rawStatus || 'Added' }], source: 'old' };
      VS.applyParsed(a, v); if (!a.appliedAt) a.appliedAt = Date.now();
      if (!a.mobile && v.mobile) a.mobile = v.mobile;
      VS.upsertApp(a); VS.log('added', 'Old Application Added - ' + a.id, a.id); VS.changed();
      UI.stack = []; UI.route = 'detail'; UI.params = { id: a.id }; render(); toast(t('Application Saved'));
    } catch (e) { toast(e.message); }
  };

  /* ---------- BILL & OFFICIAL QR PAYMENT (v1.2.0 Items 8, 9, 10, 11, 13) ---------- */
  UI.billHistory = [];
  UI.payHistory = { paidMonths: {}, items: [] };
  var chipHoldTimer = null, chipHeld = false;
  UI.chipDown = function (cno) {
    chipHeld = false;
    clearTimeout(chipHoldTimer);
    chipHoldTimer = setTimeout(function () { chipHeld = true; UI.removeBillChip(cno); }, 550);
  };
  UI.chipUp = function (cno) {
    clearTimeout(chipHoldTimer);
    if (!chipHeld) { UI.billCno = cno; UI.getBill(); }
  };
  UI.chipCancel = function () { clearTimeout(chipHoldTimer); };
  UI.removeBillChip = async function (cno) {
    if (!(await confirmBox(t('Remove Saved Number?'), t('Remove') + ' ' + cno + ' ' + t('From Saved Consumer Numbers?'), t('Remove'), true))) return;
    VS.removeSavedBill(cno);
    toast(t('Removed'));
    render(true);
  };
  screens.bill = function () {
    var b = UI.bill, recent = S().bills.slice(0, 10);
    var leftCol = '<div class="card"><div class="field"><label>' + t('Consumer Number (12 Digits)') + '</label><div class="inprow"><input class="inp mono" id="b-cno" inputmode="numeric" maxlength="12" value="' + esc(UI.billCno || '') + '" placeholder="000000000000" onkeydown="if(event.key===\'Enter\')UI.getBill()"><button class="btn pri sm" id="b-go" style="min-width:96px" onclick="UI.getBill()">' + t('Get Bill') + '</button></div></div>' +
      '<div class="tiny muted" style="margin-top:6px">' + t('No Login, No OTP. Original MSEDCL Bill PDF.') + (recent.length ? ' \u2022 ' + t('Tap Chip = Direct Load \u2022 Long Press = Remove') : '') + '</div></div>';
    if (recent.length) {
      leftCol += '<div class="recent">' + recent.map(function (r) {
        return '<button class="saved-chip" onmousedown="UI.chipDown(\'' + r.cno + '\')" onmouseup="UI.chipUp(\'' + r.cno + '\')" onmouseleave="UI.chipCancel()" ontouchstart="UI.chipDown(\'' + r.cno + '\')" ontouchend="UI.chipUp(\'' + r.cno + '\')" ontouchmove="UI.chipCancel()" oncontextmenu="event.preventDefault();UI.removeBillChip(\'' + r.cno + '\')">' + esc(r.cno) + (r.name ? ' \u2022 ' + esc(titleCase(r.name).split(' ')[0]) : '') + '</button>';
      }).join('') + '</div>';
    }
    var rightCol = '';
    if (b && b.ok) {
      var latest = b.latestMonth || b.billMonth;
      var months = [latest].concat(P.prevMonths(latest, 11));
      var phMap = (UI.payHistory && UI.payHistory.paidMonths) || {};
      var bhMap = {}; (UI.billHistory || []).forEach(function (x) { bhMap[x.billMonth] = x; });
      var payRec = phMap[b.billMonth] || null;
      var isPaid = !!(b.paid || payRec);
      var recUrl = b.receiptUrl || (payRec && payRec.receiptUrl) || (UI.payHistory && UI.payHistory.latestReceiptUrl) || '';
      var sdNum = P.parseArrearsAmount(b.sdArrears);
      var savedAppMob = (S().apps.filter(function (x) { return x.consumerNo === b.consumerNo && x.mobile; })[0] || {}).mobile || '';
      var dispMob = b.mobile || savedAppMob || '';

      leftCol += '<div class="card glow"><div class="row between"><div class="grow"><div style="font-weight:700" class="ell">' + esc(titleCase(b.name)) + '</div><div class="small muted mono ell">' + esc(b.consumerNo) + ' \u2022 BU ' + esc(b.billingUnit) + (b.billingUnitName ? ' ' + esc(titleCase(b.billingUnitName)) : '') + '</div></div>' +
        '<div class="row" style="gap:6px">' + (isPaid ? '<span class="chip c-g" id="bill-paid-badge">\u2713 ' + t('Paid') + '</span>' : '') + '<span class="chip c-c">' + esc(b.billMonthLabel) + '</span></div></div>' +
        '<div class="row between" style="margin-top:10px;align-items:flex-end"><div><div class="tiny muted">' + t('Bill Amount') + '</div><div class="billamt">\u20B9' + esc(b.amount) + '</div></div><div style="text-align:right"><div class="tiny muted">' + t('Due Date') + '</div><b>' + esc(b.dueDate) + '</b></div></div>' +
        '<div class="grid2" style="margin-top:10px"><div class="kv">' + t('Units Consumed') + '<br><b>' + esc(b.units) + '</b></div><div class="kv">' + t('Bill Date') + '<br><b>' + esc(b.billDate) + '</b></div>' +
        '<div class="kv">' + t('After Due Date') + '<br><b>\u20B9' + esc(b.afterDueAmount || '-') + '</b></div><div class="kv">' + t('Security Deposit Arrears') + '<br><b style="color:' + (sdNum > 0 ? 'var(--cp)' : 'var(--cg)') + '">\u20B9' + esc(b.sdArrears || '0') + '</b></div>' +
        '<div class="kv">' + t('Prompt Payment Discount') + '<br><b>' + (b.promptDiscount ? '\u20B9' + esc(b.promptDiscount) : '-') + '</b>' + (b.promptPayAmount ? '<br><span class="tiny">' + t('Pay') + ' \u20B9' + esc(b.promptPayAmount) + (b.promptPayDate ? ' ' + t('By') + ' ' + esc(b.promptPayDate) : '') + '</span>' : '') + '</div>' +
        (dispMob ? '<div class="kv">' + t('Registered Mobile') + '<br><button type="button" id="bill-mob-btn" class="mob-link" onclick="UI.billMobileSheet(\'' + esc(dispMob) + '\')">' + icon('phone', 14) + ' <span class="mono">' + esc(dispMob) + '</span></button></div>' : '<div class="kv">' + t('Status') + '<br><b>' + esc(b.status || 'LIVE') + '</b></div>') +
        '</div></div>' +
        '<div class="btns2"><button class="btn pri" id="b-dl" onclick="UI.billPdf(false)" ' + (b.pdfUrl ? '' : 'disabled') + '>' + icon('download', 17) + t('Download Bill PDF') + '</button>' +
        (isPaid ? '<button class="btn ok" id="b-rec" onclick="UI.billReceiptPdf(\'' + esc(recUrl) + '\')">' + icon('download', 17) + t('Download Receipt') + '</button>'
          : '<button class="btn ok" id="b-pay" onclick="UI.openBillPay()">' + icon('rupee', 17) + t('Pay Bill (Official QR)') + '</button>') + '</div>' +
        '<div class="btns2"><button class="btn wa" onclick="UI.billPdf(true)" ' + (b.pdfUrl ? '' : 'disabled') + '>' + icon('wa', 17) + t('Share Bill PDF') + '</button>' +
        '<button class="btn ghost" onclick="UI.ext(\'https://wss.mahadiscom.in/wss/wss?uiActionName=getViewPayBill&Lang=English\')">' + icon('ext', 16) + t('Open Official Bill') + '</button></div>';

      rightCol = '';
    } else if (b && !b.ok) {
      leftCol += '<div class="warn">' + icon('alert', 17) + '<div>' + esc(b.error) + '</div></div>';
    }
    var body = leftCol;
    return page(hdrMain(t('Bill Download & Pay'), t('Direct MSEDCL Bill, History & QR Pay')), body, true);
  };
  // ---- Bill History and Payment Receipt History (opened from the drawer) ----
  function histHdr(title, sub) {
    return '<header class="hdr"><button class="iconbtn" onclick="UI.back()" aria-label="' + t('Back') + '">' + icon('back', 22) + '</button><div class="t"><h1>' + title + '</h1><div class="s">' + esc(sub || '') + '</div></div></header>';
  }
  function histChips() {
    var recent = S().bills.slice(0, 12);
    if (!recent.length) return '';
    return '<div class="recent">' + recent.map(function (r) {
      return '<button class="saved-chip' + (UI.billCno === r.cno ? ' on' : '') + '" onclick="UI.histLoad(\'' + r.cno + '\')">' + esc(r.cno) + (r.name ? ' \u2022 ' + esc(String(r.name).split(' ')[0]) : '') + '</button>';
    }).join('') + '</div>';
  }
  UI.histLoad = async function (cno) {
    UI.billCno = cno; UI.histBusy = true; render(true);
    try {
      var b = await VS.fetchBill(cno);
      if (b.ok) {
        b.latestMonth = b.billMonth; UI.bill = b;
        var arr = await Promise.all([VS.fetchBillHistory(cno).catch(function () { return []; }), VS.fetchPaymentHistory(cno).catch(function () { return null; })]);
        UI.billHistory = arr[0] || []; UI.payHistory = arr[1] || { paidMonths: {}, items: [] };
      } else toast(b.error || t('Could Not Load Bill'));
    } catch (e) { toast(e.message); }
    UI.histBusy = false; render(true);
  };
  UI.histOpen = async function (m) { await UI.getBill(m); UI.tab('bill'); };
  screens.billhist = function () {
    var b = UI.bill, body = '';
    if (!S().bills.length && !(b && b.ok)) body += '<div class="card" style="text-align:center"><div class="small muted">' + t('No Saved Consumer Yet. Load A Bill First.') + '</div><button class="btn pri" style="margin-top:8px" onclick="UI.tab(\'bill\')">' + icon('bill', 17) + t('Bill Download & Pay') + '</button></div>';
    else body += '<div class="card"><div class="tiny muted" style="margin-bottom:6px">' + t('Choose A Consumer') + '</div>' + histChips() + '</div>';
    if (UI.histBusy) body += '<div class="card" style="text-align:center"><span class="spin acc"></span></div>';
    else if (b && b.ok && b.consumerNo === UI.billCno) {
      var latest = b.latestMonth || b.billMonth, months = [latest].concat(P.prevMonths(latest, 11));
      var phMap = (UI.payHistory && UI.payHistory.paidMonths) || {}, bhMap = {};
      (UI.billHistory || []).forEach(function (x) { bhMap[x.billMonth] = x; });
      var isPaid = !!(b.paid || phMap[b.billMonth]);
      body += '<div class="card"><div class="row between" style="margin-bottom:8px"><b>' + t('Last 12 Months Bill History') + '</b><span class="chip c-c">' + months.length + ' ' + t('Months') + '</span></div><div class="bh-list">' + months.map(function (m) {
        var row = bhMap[m] || (m === b.billMonth ? { amount: b.amount, paid: isPaid, pdfUrl: b.pdfUrl } : null);
        var mp = !!(phMap[m] || (row && row.paid)), active = m === b.billMonth;
        return '<div class="list-item bh-row ' + (active ? 'on' : '') + '"><div class="grow" style="cursor:pointer" onclick="UI.histOpen(\'' + m + '\')"><b>' + esc(P.yymmLabel(m)) + '</b>' +
          '<div class="tiny muted">' + (row && row.amount ? '\u20B9' + esc(row.amount) : t('Tap To Load Bill')) + (mp ? ' \u2022 <span style="color:var(--cg);font-weight:600">' + t('Paid') + '</span>' : '') + '</div></div>' +
          '<button class="btn ghost sm" onclick="UI.downloadMonthPdf(\'' + m + '\')">' + icon('download', 14) + ' PDF</button></div>';
      }).join('') + '</div></div>';
    }
    return page(histHdr(t('Bill History'), t('Last 12 Months')), body, false);
  };
  /* Payment Receipt History: any consumer number, last 12 months, acknowledgement (receipt) per paid month - mobileapp.mahadiscom.in */
  UI.recHist = null;
  UI.recHistGo = function () { var e = $('#rh-cno'); UI.recHistLoad(e ? e.value : ''); };
  UI.recHistLoad = async function (cno) {
    cno = String(cno || '').replace(/\D/g, '');
    if (cno.length !== 12) return toast(t('Enter 12-Digit Consumer Number'));
    UI.recHist = { cno: cno, busy: true, months: [] }; render(true);
    try {
      var arr = await Promise.all([VS.fetchBill(cno).catch(function () { return null; }), VS.fetchBillHistory(cno).catch(function () { return []; })]);
      var b = arr[0], bh = (arr[1] || []).slice();
      // Only the months the official host actually returns. No invented slots: a blank row is not a receipt.
      var have = {}; bh.forEach(function (x) { if (x.billMonth) have[x.billMonth] = 1; });
      if (b && b.ok && b.billMonth && !have[b.billMonth]) {
        bh.push({ billMonth: b.billMonth, amount: b.amount || '', paid: !!b.paid, receiptUrl: b.receiptUrl || '', receiptNo: b.receiptNo || '' });
      }
      bh.sort(function (x, y) { return String(y.billMonth).localeCompare(String(x.billMonth)); });
      // In the official feed a row's LastReceiptAmount / LastReceiptDate is the payment made before that bill,
      // so it is the receipt for the previous (older) month's bill: a month's payment comes from the row above it.
      var months = bh.map(function (x, i) {
        var up = bh[i - 1], paid = false, paidAmt = '', paidDate = '';
        if (up && up.lastReceiptDate) {
          paidDate = up.lastReceiptDate; paidAmt = up.lastReceiptAmount || '';
          var av = parseFloat(String(paidAmt).replace(/[^\d.]/g, '')), bv = parseFloat(String(x.amount).replace(/[^\d.]/g, ''));
          paid = !!av && !!bv && Math.abs(av - bv) <= 100;
        }
        if (i === 0 && b && b.ok && b.billMonth === x.billMonth && b.paid) {
          paid = true; paidDate = b.receiptDateTime || b.paidDate || ''; paidAmt = b.amount || '';
        }
        return { m: x.billMonth, amount: x.amount || '', paid: paid, paidAmount: paidAmt, paidDate: paidDate,
          receiptNo: x.receiptNo || '', receiptUrl: x.receiptUrl || '' };
      });
      var nm = (b && b.ok && b.name) || '';
      UI.recHist = { cno: cno, busy: false, name: nm, months: months, official: true };
      S().bills = [{ cno: cno, name: nm, at: Date.now() }].concat(S().bills.filter(function (x) { return x.cno !== cno; })).slice(0, 12); VS.save();
    } catch (e) { UI.recHist = { cno: cno, busy: false, error: e.message || String(e), months: [] }; }
    render(true);
  };
  UI.monthReceipt = async function (m) {
    var rh = UI.recHist; if (!rh) return;
    var row = (rh.months || []).filter(function (x) { return x.m === m; })[0]; if (!row || !row.receiptUrl) return;
    toast(t('Downloading Official Receipt PDF...'), 2500);
    try {
      var docId = 'billhist_' + rh.cno + '_' + m, name = 'MSEDCL_Receipt_' + rh.cno + '_' + m + '.pdf';
      var r = await Native.call('http', { url: row.receiptUrl, responseType: 'base64', headers: { 'User-Agent': VS.UA } });
      var b64 = (r && r.status < 400 && r.body && String(r.body).slice(0, 5) === 'JVBER') ? r.body : '';
      if (!b64 && /Receipt\.aspx/i.test(row.receiptUrl)) {
        var pr = await Native.call('printUrlPdf', { url: row.receiptUrl, hideJs: "(function(){['divLanguage','divPrint'].forEach(function(i){var e=document.getElementById(i);if(e)e.style.display='none';});})()" }).catch(function () { return null; });
        if (pr && pr.b64) b64 = pr.b64;
      }
      if (!b64) throw new Error(t('Receipt PDF Download Failed'));
      await Native.call('saveDoc', { id: docId, slot: 'receiptpdf', name: name, b64: b64 });
      await Native.call('saveDownload', { name: name, b64: b64, mime: 'application/pdf' }).catch(function () {});
      S().billReceipts = [{ cno: rh.cno, month: m, amount: row.amount, docId: docId, receiptNo: row.receiptNo || name, savedAt: Date.now() }].concat((S().billReceipts || []).filter(function (x) { return x.docId !== docId; })).slice(0, 30);
      VS.save(); VS.log('bill', 'Payment Receipt Downloaded - ' + rh.cno + ' (' + P.yymmLabel(m) + ')');
      toast(t('Receipt Saved') + ': ' + name, 3500);
      UI.preview(docId, 'receiptpdf', null, name);
    } catch (e) { toast(e.message || String(e), 3500); }
  };
  screens.rechist = function () {
    var body = '', rh = UI.recHist;
    body += '<div class="card"><div class="field"><label>' + t('Consumer Number (12 Digits)') + '</label><div class="inprow"><input class="inp mono" id="rh-cno" inputmode="numeric" maxlength="12" value="' + esc((rh && rh.cno) || UI.billCno || '') + '" placeholder="000000000000" onkeydown="if(event.key===\'Enter\')UI.recHistGo()"><button class="btn pri sm" style="min-width:96px" onclick="UI.recHistGo()">' + t('Get Receipts') + '</button></div></div>';
    var recent = S().bills.slice(0, 12);
    if (recent.length) body += '<div class="recent">' + recent.map(function (r) {
      return '<button class="saved-chip" onclick="UI.recHistLoad(\'' + r.cno + '\')">' + esc(r.cno) + (r.name ? ' \u2022 ' + esc(String(r.name).split(' ')[0]) : '') + '</button>';
    }).join('') + '</div>';
    body += '<div class="tiny muted" style="margin-top:6px">' + t('Last 6 Months, From The Official Site') + '</div></div>';
    if (rh && rh.busy) body += '<div class="card" style="text-align:center"><span class="spin acc"></span></div>';
    else if (rh && rh.error) body += '<div class="warn">' + icon('alert', 16) + '<div>' + esc(rh.error) + '</div></div>';
    else if (rh && rh.months && rh.months.length) {
      body += '<div class="card"><div class="row between" style="margin-bottom:8px"><b>' + t('Payment Receipt History') + '</b><span class="chip c-c">' + rh.months.length + ' ' + t('Months') + '</span></div>' +
        '<div class="tiny muted mono" style="margin-bottom:6px">' + esc(rh.cno) + (rh.name ? ' \u2022 ' + esc(titleCase(rh.name)) : '') + '</div><div class="bh-list">' +
        rh.months.map(function (x) {
          return '<div class="list-item"><div class="grow"><b>' + esc(P.yymmLabel(x.m)) + '</b><div class="tiny muted">' + (x.amount ? '\u20B9' + esc(x.amount) : '-') + (x.paid ? ' \u2022 <span style="color:var(--cg);font-weight:600">' + t('Paid') + (x.paidAmount && String(x.paidAmount) !== String(x.amount) ? ' \u20B9' + esc(x.paidAmount) : '') + (x.paidDate ? ' \u2022 ' + esc(x.paidDate) : '') + '</span>' : '') + '</div>' +
            (x.receiptNo ? '<div class="tiny muted mono">' + esc(x.receiptNo) + '</div>' : '') + '</div>' +
            (x.receiptUrl ? '<button class="btn ghost sm" onclick="UI.monthReceipt(\'' + x.m + '\')">' + icon('download', 14) + ' PDF</button>' : '') + '</div>';
        }).join('') + '</div></div>';
    }
    var saved = (S().billReceipts || []).slice().sort(function (x, y) { return String(y.month || '').localeCompare(String(x.month || '')); });
    body += '<div class="card"><b>' + t('Saved Payment Receipts') + '</b>';
    if (!saved.length) body += '<div class="small muted" style="margin-top:6px">' + t('No Saved Official Receipts Yet.') + '</div>';
    else body += saved.map(function (rc) {
      return '<div class="list-item"><div class="grow"><b class="small">' + esc(P.yymmLabel(rc.month) || rc.month || '') + ' \u2022 \u20B9' + esc(rc.amount || '-') + '</b><div class="tiny muted mono">' + esc(rc.cno || '') + ' \u2022 ' + esc(rc.receiptNo || t('Saved Receipt')) + '</div></div>' +
        '<button class="btn ghost sm" onclick="UI.openSavedBillReceipt(\'' + esc(rc.docId) + '\')">' + icon('eye', 14) + ' PDF</button></div>';
    }).join('');
    body += '</div>';
    return page(histHdr(t('Payment Receipt History'), t('Official Receipts Only')), body, false);
  };
  UI.getBill = async function (month) {
    var inp = $('#b-cno'), cno = (inp ? inp.value : UI.billCno || '').replace(/\D/g, '');
    if (cno.length !== 12) return toast(t('Enter 12-Digit Consumer Number'));
    UI.billCno = cno;
    var btn = $('#b-go'); if (btn) btn.innerHTML = '<span class="spin"></span>';
    try {
      var prevLatest = UI.bill && UI.bill.consumerNo === cno ? UI.bill.latestMonth : null;
      var b = await VS.fetchBill(cno, month);
      if (b.ok) {
        b.latestMonth = month ? (prevLatest || b.billMonth) : b.billMonth;
        if (!month) {
          S().bills = [{ cno: cno, name: b.name, at: Date.now() }].concat(S().bills.filter(function (x) { return x.cno !== cno; })).slice(0, 12);
          VS.save();
          // Fetch 12-month history & payment history in parallel (tolerant: never blocks bill card)
          Promise.all([VS.fetchBillHistory(cno), VS.fetchPaymentHistory(cno)]).then(function (arr) {
            if (UI.billCno === cno) { UI.billHistory = arr[0] || []; UI.payHistory = arr[1] || { paidMonths: {}, items: [] }; render(true); }
          }).catch(function () {});
        }
      }
      UI.bill = b;
    } catch (e) { UI.bill = { ok: false, error: e.message }; }
    render(true);
  };
  UI.downloadMonthPdf = async function (yymm) {
    var b = UI.bill; if (!b || !b.ok) return;
    toast(t('Downloading Original Bill PDF...'), 2500);
    try {
      var target = (yymm === b.billMonth && b.pdfUrl) ? b : await VS.fetchBill(b.consumerNo, yymm === b.latestMonth ? null : yymm);
      if (!target || !target.ok || !target.pdfUrl) throw new Error((target && target.error) || t('Bill PDF Not Available For This Month'));
      var r = await Native.call('http', { url: target.pdfUrl, responseType: 'base64', headers: { 'User-Agent': VS.UA } });
      if (!r || r.status >= 400 || !r.body) throw new Error(t('Bill PDF Download Failed'));
      var name = 'MSEDCL_Bill_' + b.consumerNo + '_' + (target.billMonth || yymm) + '.pdf';
      var s = await Native.call('saveDownload', { name: name, b64: r.body, mime: 'application/pdf' });
      toast(t('Saved') + ': ' + ((s && s.where) || name), 3500);
      if (s && (s.path || s.uri)) Native.call('openFile', { path: s.path, uri: s.uri, mime: 'application/pdf' }).catch(function () {});
      VS.log('bill', 'Bill PDF Downloaded - ' + b.consumerNo + ' (' + P.yymmLabel(yymm) + ')');
      if (S().settings.mode === 'shop' && +(S().settings.fee || 0) > 0) {   // fee counts only after the whole PDF is saved
        var jobs = S().billJobs || (S().billJobs = []);
        jobs.push({ t: Date.now(), cno: b.consumerNo, month: yymm, fee: +S().settings.fee });
        S().billJobs = jobs.slice(-200);
      }
      VS.save();
    } catch (e) { toast(e.message || String(e), 3500); }
  };
  UI.billReceiptPdf = async function (recUrl) {
    var b = UI.bill; if (!b || !b.ok) return;
    if (!recUrl) {
      toast(t('Opening Official Page For Payment Receipt...'), 3000);
      UI.official('https://wss.mahadiscom.in/wss/wss?uiActionName=getViewPayBill&Lang=English', 'bill', 'receipt');
      return;
    }
    toast(t('Downloading Official Receipt PDF...'), 2500);
    try {
      var r = await Native.call('http', { url: recUrl, responseType: 'base64', headers: { 'User-Agent': VS.UA } });
      if (!r || r.status >= 400 || !r.body) throw new Error(t('Receipt PDF Download Failed'));
      var name = 'MSEDCL_Receipt_' + b.consumerNo + '_' + (b.billMonth || '') + '.pdf';
      var s = await Native.call('saveDownload', { name: name, b64: r.body, mime: 'application/pdf' });
      toast(t('Receipt Saved') + ': ' + ((s && s.where) || name), 3500);
      if (s && (s.path || s.uri)) Native.call('openFile', { path: s.path, uri: s.uri, mime: 'application/pdf' }).catch(function () {});
      VS.log('bill', 'Payment Receipt Downloaded - ' + b.consumerNo); VS.save();
    } catch (e) {
      toast(e.message || String(e), 3500);
      UI.official('https://wss.mahadiscom.in/wss/wss?uiActionName=getViewPayBill&Lang=English', 'bill', 'receipt');
    }
  };
  UI.billMobileSheet = function (rawMob) {
    var digits = String(rawMob || '').replace(/\D/g, '');
    var full = digits.length === 10 ? digits : '';
    var masked = !full && rawMob;
    var w = sheet('<h3>' + t('Contact Registered Mobile') + '</h3>' +
      '<div class="small muted" style="margin-bottom:8px">' + (masked ? t('Official Site Masked The Number') + ' (' + esc(rawMob) + '). ' + t('Enter Full 10-Digit Number To Call Or Send Latest Bill PDF On WhatsApp.') : t('Choose Call Or WhatsApp To Send Latest Bill PDF.')) + '</div>' +
      '<div class="field"><label>' + t('Mobile Number (10 Digits)') + '</label><input class="inp mono" id="bm-phone" inputmode="tel" maxlength="10" value="' + esc(full) + '" placeholder="98XXXXXXXX"></div>' +
      '<div class="btns2" style="margin-top:12px">' +
      '<button class="btn pri" id="bm-call">' + icon('phone', 17) + ' ' + t('Call') + '</button>' +
      '<button class="btn wa" id="bm-wa">' + icon('wa', 17) + ' ' + t('WhatsApp Latest Bill PDF') + '</button>' +
      '</div><button class="btn ghost sm" style="width:100%;margin-top:8px" onclick="UI.closeSheet()">' + t('Close') + '</button>');
    w.querySelector('#bm-call').onclick = function () {
      var ph = w.querySelector('#bm-phone').value.replace(/\D/g, '').slice(-10);
      if (ph.length !== 10) return toast(t('Enter 10-Digit Mobile Number'));
      w.remove();
      Native.call('openExternal', { url: 'tel:' + ph });
    };
    w.querySelector('#bm-wa').onclick = function () {
      var ph = w.querySelector('#bm-phone').value.replace(/\D/g, '').slice(-10);
      if (ph.length !== 10) return toast(t('Enter 10-Digit Mobile Number'));
      w.remove();
      UI.billPdf(true, ph);
    };
  };
  UI.billPdf = async function (share, phoneOpt) {
    var b = UI.bill; if (!b || !b.ok) return;
    var btn = $('#b-dl'); if (btn && !share) btn.innerHTML = '<span class="spin"></span> ' + t('Downloading...');
    try {
      var fresh = await VS.fetchBill(b.consumerNo, b.billMonth === b.latestMonth ? null : b.billMonth);
      if (!fresh.ok || !fresh.pdfUrl) throw new Error(fresh.error || t('Bill PDF Not Available'));
      var r = await Native.call('http', { url: fresh.pdfUrl, responseType: 'base64', headers: { 'User-Agent': VS.UA } });
      if (!r || r.status >= 400 || !r.body) throw new Error(t('Bill PDF Download Failed'));
      var name = 'MSEDCL_Bill_' + b.consumerNo + '_' + (fresh.billMonth || '') + '.pdf';
      if (share) {
        var shr = await Native.call('share', { text: 'MSEDCL Bill ' + fresh.billMonthLabel + ' - ' + titleCase(fresh.name) + ' - Rs ' + fresh.amount + ' - Due ' + fresh.dueDate, whatsapp: true, phone: phoneOpt || '', files: [{ name: name, b64: r.body, mime: 'application/pdf' }] });
        if (shr && shr.note) toast(shr.note, 4500);
      } else {
        var s = await Native.call('saveDownload', { name: name, b64: r.body, mime: 'application/pdf' });
        toast(t('Saved') + ': ' + ((s && s.where) || name), 3500);
        if (s && (s.path || s.uri)) Native.call('openFile', { path: s.path, uri: s.uri, mime: 'application/pdf' }).catch(function () {});
      }
      VS.log('bill', 'Bill PDF ' + (share ? 'Shared' : 'Downloaded') + ' - ' + b.consumerNo); VS.save();
    } catch (e) { toast(e.message, 3500); }
    render(true);
  };
  UI.openSavedBillReceipt = async function (docId) {
    try {
      var d = await Native.call('readDoc', { id: docId, slot: 'receiptpdf' });
      if (!d || !d.b64) return toast(t('Receipt Not Found'));
      UI.preview(docId, 'receiptpdf', null, d.name || 'Receipt.pdf');
    } catch (e) { toast(e.message || String(e)); }
  };

  /* ---------- OFFICIAL BILL PAYMENT (QR FLOW, 5-MIN TIMER + 30s POLLING — Item 13) ---------- */
  var BILL_PAY_URL = 'https://wss.mahadiscom.in/wss/wss?uiActionName=getViewPayBill&Lang=English';
  var bpTick = null, bpPoll = null, bpDrive = null;
  UI.billPay = null;
  function stopBillPayTimers() { clearInterval(bpTick); clearTimeout(bpPoll); clearInterval(bpDrive); bpTick = null; bpPoll = null; bpDrive = null; }
  UI.openBillPay = function () {
    var b = UI.bill; if (!b || !b.ok) return;
    stopBillPayTimers();
    UI.billPay = {
      cno: b.consumerNo, name: b.name, month: b.billMonth, amount: b.amount, sdArrears: b.sdArrears || '0',
      agree: true, payType: 'bill', stage: 'setup', busy: '', err: '',
      qrUrl: '', until: 0, polls: 0, status: 'pending', receiptUrl: '', savedDocId: '', receiptName: ''
    };
    UI.go('billpay');
  };
  function bpTimeLeft() {
    var bp = UI.billPay; if (!bp || !bp.until) return '05:00';
    var s = Math.max(0, Math.round((bp.until - Date.now()) / 1000));
    return ('0' + Math.floor(s / 60)).slice(-2) + ':' + ('0' + (s % 60)).slice(-2);
  }
  screens.billpay = function () {
    var bp = UI.billPay; if (!bp) return page(hdrBack(t('Official Bill Payment (QR)')), '<div class="empty">' + t('No Bill Selected') + '</div>');
    var timerBadge = (bp.stage === 'qr' || bp.stage === 'captcha') ? '<span class="chip c-p mono" id="bp-timer">' + bpTimeLeft() + ' ' + t('Left') + '</span>' : '';
    var body = '<div class="card glow"><div class="row between"><div class="grow"><b>' + esc(titleCase(bp.name)) + '</b><div class="small muted mono">' + esc(bp.cno) + ' \u2022 ' + esc(P.yymmLabel(bp.month)) + '</div></div><div class="billamt" style="font-size:22px">\u20B9' + esc(bp.payType === 'sd' ? bp.sdArrears : bp.amount) + '</div></div>' +
      '<div class="tiny muted" style="margin-top:6px">' + t('Real Payment Directly To Mahavitaran Official Portal. Never Through Any Third Party.') + '</div></div>';
    if (bp.err) body += '<div class="warn">' + icon('alert', 16) + '<div>' + esc(bp.err) + '</div></div>';
    if (bp.stage !== 'paid') body += '<div class="card" style="border-color:rgba(16,185,129,.5)"><b class="small" style="color:var(--cg)">' + t('Pay In Your UPI App (No Captcha)') + '</b>' +
      '<div class="small muted" style="margin-top:6px;line-height:1.6">' + t('Open Any UPI App, Choose Electricity > MSEDCL, Paste The Consumer Number And Pay The Amount. No Captcha Anywhere.') + '</div>' +
      '<div class="row between" style="margin-top:10px"><span class="mono small">' + esc(bp.cno) + '</span><button class="btn ghost sm" style="width:auto;flex:none" onclick="UI.bpCopyCno()">' + icon('copy', 14) + ' ' + t('Copy Consumer Number') + '</button></div>' +
      '<div class="row between" style="margin-top:6px"><span class="tiny muted">' + t('Amount To Pay') + '</span><b class="mono">\u20B9' + esc(bp.payType === 'sd' ? bp.sdArrears : bp.amount) + '</b></div>' +
      '<div class="btns2" style="margin-top:10px"><button class="btn pri" onclick="UI.bpOpenUpi()">' + icon('ext', 16) + ' ' + t('Open UPI App') + '</button><button class="btn out" onclick="UI.bpCheckPaid()">' + icon('refresh', 16) + ' ' + t('Check Payment') + '</button></div>' +
      (bp.upiNote ? '<div class="small" style="margin-top:8px;color:' + (bp.upiPaid ? 'var(--cg)' : 'var(--mut)') + '">' + esc(bp.upiNote) + '</div>' : '') +
      '<div class="tiny muted" style="margin-top:6px">' + t('The Official Receipt PDF Is Issued On The Official Page Only. After Paying, Open It Once To Download The Receipt.') + '</div></div>';

    if (bp.busy) body += '<div class="card row"><span class="spin acc"></span><div class="small">' + esc(bp.busy) + '</div></div>';

    body += '<div class="card"><b class="small">' + t('Step 1 — Payment Type (Official Site)') + '</b>' +
      '<div class="check ' + (bp.agree ? 'on' : '') + '" style="margin:8px 0" onclick="UI.bpToggleAgree()"><span class="box">' + (bp.agree ? icon('check', 14) : '') + '</span><span>' + t('I Agree To Mahavitaran Payment Terms') + '</span></div>' +
      '<div class="seg"><button class="' + (bp.payType === 'bill' ? 'on' : '') + '" onclick="UI.bpSetType(\'bill\')">' + t('Bill Payment') + '</button>' +
      '<button class="' + (bp.payType === 'sd' ? 'on' : '') + '" onclick="UI.bpSetType(\'sd\')">' + t('Additional Security Deposit') + '</button></div>' +
      (bp.stage === 'setup' ? '<div class="btns2" style="margin-top:10px"><button class="btn pri" id="bp-start" ' + (!bp.agree || bp.busy ? 'disabled' : '') + ' onclick="UI.bpStartQr()">' + icon('zap', 17) + ' ' + t('Proceed To Official QR') + '</button><button class="btn out" onclick="UI.bpOpenOfficial()">' + icon('ext', 16) + ' ' + t('Open Official Page') + '</button></div>' : '') +
      '</div>';

    if (bp.stage === 'captcha') {
      body += '<div class="card glow" style="text-align:center"><b>' + t('Step 2 — Enter Captcha On The Official Page') + '</b>' +
        '<div class="small muted" style="margin-top:6px">' + t('The Official Page Is Open Inside The App. Type The Captcha And Tap Submit — The App Continues By Itself: It Ticks I Agree, Taps Pay Now, Chooses UPI > UPI-QR And Shows The QR Here.') + '</div>' +
        '<div class="chip c-c" style="margin-top:8px">' + t('Waiting For Captcha...') + '</div>' +
        '<div class="btns2" style="margin-top:10px"><button class="btn pri" onclick="UI.bpOpenOfficial()">' + icon('ext', 16) + ' ' + t('Open Official Page') + '</button><button class="btn out" onclick="UI.bpCancel()">' + t('Cancel') + '</button></div></div>';
    }
    if (bp.stage === 'qr') {
      var phase = bp.phase === 'bill' ? t('Bill Page Open - Tapping Pay Now...') : bp.phase === 'gateway' ? t('Payment Gateway - Choosing UPI QR...') : bp.phase === 'bank' ? t('Bank Page - Loading The QR...') : t('Opening The Official Payment Page...');
      body += '<div class="card glow" style="text-align:center"><b>' + t('Scan & Pay Direct To Mahavitaran') + '</b>' +
        '<div style="margin:12px auto;max-width:230px;background:#fff;padding:12px;border-radius:14px">' +
        (bp.qrUrl ? '<img id="bp-qr-img" src="' + bp.qrUrl + '" alt="MSEDCL QR" style="width:100%;height:auto;display:block">' : '<div class="small" style="color:#0b1744;padding:24px 8px">' + phase + '</div>') +
        '</div>' +
        '<div class="chip c-c" id="bp-poll-state">' + t('Checking Payment Status Every 30 Sec...') + (bp.polls ? ' (#' + bp.polls + ')' : '') + '</div>' +
        '<div class="tiny muted" style="margin-top:6px">' + t('On Paid, Original Receipt PDF Downloads & Auto-Saves In App.') + '</div>' +
        '<div class="btns2" style="margin-top:10px"><button class="btn pri" onclick="UI.bpPollNow()">' + icon('refresh', 16) + ' ' + t('Check Status Now') + '</button><button class="btn out" onclick="UI.bpOpenOfficial()">' + icon('ext', 16) + ' ' + t('Open Official Page') + '</button></div></div>';
    } else if (bp.stage === 'paid') {
      body += '<div class="card" style="border-color:rgba(16,185,129,.7);background:rgba(16,185,129,.1);text-align:center">' +
        '<div style="color:var(--cg);font-size:18px;font-weight:700">\u2705 ' + t('Payment Successful — Receipt Saved') + '</div>' +
        '<div class="small muted" style="margin-top:6px">' + t('Original Mahavitaran Payment Receipt PDF Saved To Downloads & App Vault.') + '</div>' +
        '<div class="btns2" style="margin-top:12px">' +
        (bp.savedDocId ? '<button class="btn pri" onclick="UI.openSavedBillReceipt(\'' + esc(bp.savedDocId) + '\')">' + icon('eye', 16) + ' ' + t('View Receipt PDF') + '</button>' : '') +
        '<button class="btn out" onclick="UI.tab(\'bill\')">' + t('Back To Bill') + '</button></div></div>';
    } else if (bp.stage === 'failed' || bp.stage === 'error') {
      body += '<div class="card" style="border-color:rgba(239,68,68,.6);text-align:center">' +
        '<b style="color:var(--cr)">' + t(bp.stage === 'failed' ? 'Payment Failed Or Timed Out' : 'Payment Status Error') + '</b>' +
        '<div class="btns2" style="margin-top:10px"><button class="btn pri" onclick="UI.bpStartQr()">' + icon('refresh', 16) + ' ' + t('Retry Official QR') + '</button><button class="btn out" onclick="UI.bpOpenOfficial()">' + icon('ext', 16) + ' ' + t('Open Official Page') + '</button></div></div>';
    }
    return page(hdrBack(t('Official Bill Payment (QR)'), '', timerBadge), body, false);
  };
  UI.bpToggleAgree = function () { if (!UI.billPay) return; UI.billPay.agree = !UI.billPay.agree; render(true); };
  UI.bpSetType = function (k) { if (!UI.billPay) return; UI.billPay.payType = k; render(true); };
  UI.bpCopyCno = function () {
    var bp = UI.billPay; if (!bp) return;
    Native.call('copy', { text: bp.cno }).then(function () { UI.toast(t('Consumer Number Copied')); }).catch(function () {});
  };
  UI.bpOpenUpi = async function () {
    var r = await Native.call('openUpi').catch(function () { return false; });
    if (!r) UI.toast(t('No UPI App Found On This Phone'));
  };
  UI.bpCheckPaid = async function () {
    var bp = UI.billPay; if (!bp) return;
    bp.upiNote = ''; bp.busy = t('Checking The Official Bill Record...'); render(true);
    try {
      var r = await Native.call('http', { url: P.billPayCheckUrl(bp.cno), headers: P.BILL_HEADERS });
      var b = P.parseBill(r && r.body);
      bp.busy = '';
      if (!b || !b.ok) throw new Error((b && b.error) || 'No Response');
      var rd = b.receiptDateTime || b.paidDate || '';
      var paid = !!b.paid || !!rd;
      bp.upiPaid = paid;
      bp.upiNote = paid ? (t('Payment Received On') + ' ' + rd + '. ' + t('Official Receipt PDF Is Issued On The Official Page Only.')) : t('Payment Not Seen Yet. If You Just Paid, Wait A Minute And Check Again.');
    } catch (e) { bp.busy = ''; bp.upiPaid = false; bp.upiNote = t('Could Not Check The Official Bill Record') + ': ' + (e.message || e); }
    render(true);
  };
  UI.bpOpenOfficial = function () {
    var bp = UI.billPay;
    if (window.NAUI && NAUI.Drv) NAUI.Drv.show(t('Official Bill Payment'), bp ? [{ l: 'Consumer No', v: bp.cno }] : []);
    else UI.official(BILL_PAY_URL, 'billpay', 'pay');
  };
  UI.bpCancel = function () { stopBillPayTimers(); if (UI.billPay) { UI.billPay.stage = 'setup'; UI.billPay.err = ''; } render(true); };
  UI.bpStartQr = async function () {
    var bp = UI.billPay; if (!bp || !bp.agree) return;
    stopBillPayTimers();
    bp.busy = t('Opening Official Mahavitaran Payment Portal...'); bp.err = ''; bp.qrUrl = ''; bp.phase = ''; bp.polls = 0; render(true);
    try {
      await Native.call('drvLoad', { url: BILL_PAY_URL });
      await new Promise(function (r) { setTimeout(r, 1200); });
      // Pre-fill consumer type + number; the captcha itself is typed by the person in the shown page.
      await Native.call('drvEval', { script: 'window.__vsd&&__vsd.billPayFill(' + JSON.stringify(bp.cno) + ')' }).catch(function () {});
      bp.busy = ''; bp.stage = 'captcha'; bp.until = Date.now() + 5 * 60000;
      render(true);
      if (window.NAUI && NAUI.Drv) NAUI.Drv.show(t('Official Bill Payment - Enter Captcha'), [{ l: 'Consumer No', v: bp.cno }]);
      // Countdown display + expiry
      bpTick = setInterval(function () {
        if (!UI.billPay || (UI.billPay.stage !== 'qr' && UI.billPay.stage !== 'captcha') || UI.route !== 'billpay') { stopBillPayTimers(); return; }
        var el = $('#bp-timer'); if (el) el.textContent = bpTimeLeft() + ' ' + t('Left');
        if (Date.now() >= UI.billPay.until) { stopBillPayTimers(); UI.billPay.stage = 'failed'; UI.billPay.err = t('QR Timer Expired (5 Minutes). Check Status Or Retry.'); render(true); }
      }, 1000);
      // Walk the official pages after the captcha: bill -> gateway (UPI > UPI QR) -> bank QR
      bpDrive = setInterval(async function () {
        var bp2 = UI.billPay;
        if (!bp2 || (bp2.stage !== 'captcha' && bp2.stage !== 'qr') || UI.route !== 'billpay') { clearInterval(bpDrive); bpDrive = null; return; }
        var st = await Native.call('drvEval', { script: 'window.__vsd&&__vsd.billPayDrive(' + JSON.stringify(bp2.payType) + ')' }).catch(function () { return null; });
        if (!st || !UI.billPay) return;
        if (st.stage === 'captcha') return; // still waiting for the person
        if (st.stage && st.stage !== 'unknown' && bp2.phase !== st.stage) { bp2.phase = st.stage; }
        if (st.status === 'paid') { bp2.stage = 'qr'; UI.bpPollNow(); return; }
        if (st.qrFound && st.qrUrl) {
          bp2.qrUrl = st.qrUrl;
          if (bp2.stage !== 'qr') bp2.stage = 'qr';
          Native.call('drvHide').catch(function () {});
          render(true);
          if (!bpPoll) bpPoll = setTimeout(function () { UI.bpPollNow(); }, 30000);
          return;
        }
        if (bp2.stage === 'captcha' && (st.stage === 'bill' || st.stage === 'gateway' || st.stage === 'bank')) {
          bp2.stage = 'qr'; render(true);
          if (!bpPoll) bpPoll = setTimeout(function () { UI.bpPollNow(); }, 30000);
        } else if (bp2.stage === 'qr' && !bp2.qrUrl) render(true);
      }, 3000);
    } catch (e) { bp.busy = ''; bp.err = e.message || String(e); render(true); }
  };
  UI.bpPollNow = async function () {
    var bp = UI.billPay; if (!bp || bp.stage !== 'qr') return;
    clearTimeout(bpPoll);
    bp.polls++;
    try {
      var st = await Native.call('drvEval', { script: 'window.__vsd&&__vsd.billPayState()' }).catch(function () { return null; });
      var status = (st && st.status) || 'pending';
      var recUrl = (st && st.receiptUrl) || '';
      if (status === 'pending') {
        var ph = await VS.fetchPaymentHistory(bp.cno).catch(function () { return null; });
        if (ph && ph.paidMonths && ph.paidMonths[bp.month]) {
          status = 'paid';
          recUrl = recUrl || ph.paidMonths[bp.month].receiptUrl || ph.latestReceiptUrl || '';
        } else {
          var rb = await VS.fetchBill(bp.cno).catch(function () { return null; });
          if (rb && rb.ok && rb.paid) {
            status = 'paid';
            recUrl = recUrl || rb.receiptUrl || '';
          }
        }
      }
      if (status === 'paid') {
        stopBillPayTimers();
        bp.status = 'paid'; bp.stage = 'paid'; bp.receiptUrl = recUrl;
        if (recUrl) {
          try {
            var r = await Native.call('http', { url: recUrl, responseType: 'base64', headers: { 'User-Agent': VS.UA } });
            var rb64 = (r && r.status < 400 && r.body && String(r.body).slice(0, 5) === 'JVBER') ? r.body : '';
            if (!rb64 && /Receipt\.aspx/i.test(recUrl)) {   // official receipt page, printed to PDF on the phone
              var pr = await Native.call('printUrlPdf', { url: recUrl, hideJs: "(function(){['divLanguage','divPrint'].forEach(function(i){var e=document.getElementById(i);if(e)e.style.display='none';});})()" }).catch(function () { return null; });
              if (pr && pr.b64) rb64 = pr.b64;
            }
            if (rb64) {   // only a real PDF from the official site is saved
              var fname = 'MSEDCL_Payment_Receipt_' + bp.cno + '_' + (bp.month || '') + '.pdf';
              var docId = 'billpay_' + bp.cno + '_' + (bp.month || Date.now());
              await Native.call('saveDownload', { name: fname, b64: rb64, mime: 'application/pdf' }).catch(function () {});
              await Native.call('saveDoc', { id: docId, slot: 'receiptpdf', name: fname, b64: rb64 }).catch(function () {});
              bp.savedDocId = docId; bp.receiptName = fname;
              S().billReceipts = [{ cno: bp.cno, month: bp.month, amount: bp.payType === 'sd' ? bp.sdArrears : bp.amount, docId: docId, receiptNo: fname, savedAt: Date.now() }].concat(S().billReceipts || []).slice(0, 30);
            }
          } catch (e2) {}
        }
        VS.log('bill', 'Bill Paid (Official QR) - ' + bp.cno); VS.changed();
        render(true); return;
      }
      if (status === 'failed' || status === 'error') {
        stopBillPayTimers(); bp.stage = status; render(true); return;
      }
    } catch (e) {}
    render(true);
    if (UI.billPay && UI.billPay.stage === 'qr' && Date.now() < UI.billPay.until) {
      bpPoll = setTimeout(function () { UI.bpPollNow(); }, 30000);
    }
  };

  /* ---------- DOCUMENTS VAULT ---------- */
  screens.docs = function () {
    var withDocs = S().apps.filter(function (a) { return (a.docs && (a.docs.agreement || a.docs.formx || a.docs.single)) || (a.receipt && /^official/.test(a.receipt.pdfSource || '')); });
    var total = 0; withDocs.forEach(function (a) { ['agreement', 'formx', 'single'].forEach(function (s) { if (a.docs[s]) total += a.docs[s].size || 0; }); });
    var body = '<div class="card row between"><div class="row"><div class="ico">' + icon('shield', 18) + '</div><div><b>' + withDocs.length + ' ' + t('Folders') + '</b><div class="tiny muted">' + D.fmtSize(total) + ' \u2022 ' + t('Stored Only On This Device') + '</div></div></div></div>' +
      (S().settings.autoDelete ? '<div class="warn">' + icon('info', 16) + '<div>' + t('PDFs Are Deleted Permanently When An Application Is Approved.') + '</div></div>' : '');
    body += withDocs.length ? withDocs.map(function (a) {
      return '<div class="card"><div class="row between" onclick="UI.go(\'detail\',{id:\'' + a.id + '\'})" style="cursor:pointer"><div class="row">' + icon('folder', 20, ' style="stroke:var(--acc)"') + '<div><b class="mono">' + a.id + '</b><div class="tiny muted ell">' + esc(titleCase(a.newName) || '') + ' \u2022 ' + (VS.docMode(a) === 'spell' ? t('Spelling Correction - 1 PDF') : t('Normal - Agreement + Form X')) + '</div></div></div>' + chip(a.status) + '</div>' +
        VS.docSlots(a).map(function (s) {
          var d = a.docs[s]; if (!d) return '<div class="list-item"><div class="ico">' + icon('file', 16) + '</div><div class="grow"><div class="small muted">' + slotLabel(s) + ' - ' + t('Not Saved') + '</div></div></div>';
          return '<div class="list-item"><div class="ico">' + icon('file', 16) + '</div><div class="grow"><div class="small ell">' + esc(d.name) + '</div><div class="tiny muted">' + D.fmtSize(d.size) + (d.origSize && d.origSize !== d.size ? ' (' + t('From') + ' ' + D.fmtSize(d.origSize) + ')' : '') + '</div></div>' +
            '<button class="btn ghost sm" onclick="UI.preview(\'' + a.id + '\',\'' + s + '\',null,\'' + esc(d.name) + '\')">' + icon('eye', 14) + '</button><button class="btn ghost sm" onclick="UI.shareDoc(\'' + a.id + '\',\'' + s + '\')">' + icon('share', 14) + '</button></div>';
        }).join('') +
        ((a.receipt && /^official/.test(a.receipt.pdfSource || '')) ? '<div class="list-item"><div class="ico">' + icon('rupee', 16) + '</div><div class="grow"><div class="small ell">' + esc(a.receipt.pdfName || a.receipt.pageName || 'Receipt') + '</div><div class="tiny muted">' + t('Payment Receipt') + '</div></div><button class="btn ghost sm" onclick="UI.preview(\'' + a.id + '\',\'' + (a.receipt.pdfName ? 'receiptpdf' : 'receiptpage') + '\',null,\'' + esc(a.receipt.pdfName || a.receipt.pageName || '') + '\')">' + icon('eye', 14) + '</button><button class="btn ghost sm" onclick="UI.shareReceipt(\'' + a.id + '\')">' + icon('share', 14) + '</button></div>' : '') +
        '<button class="btn danger sm" style="width:100%;margin-top:6px" onclick="UI.delDocs(\'' + a.id + '\')">' + icon('trash', 14) + t('Delete PDFs') + '</button></div>';
    }).join('') : '<div class="card empty">' + icon('folder', 32) + '<div>' + t('No Saved Documents Yet') + '</div></div>';
    return page(hdrMain(t('Documents'), t('Vault By Application ID')), body, true);
  };
  UI.shareDoc = async function (id, slot) {
    try { var d = await Native.call('readDoc', { id: id, slot: slot }); var shr = await Native.call('share', { files: [{ name: d.name, b64: d.b64, mime: 'application/pdf' }], text: d.name }); if (shr && shr.note) toast(shr.note, 4500); } catch (e) { toast(e.message); }
  };
  UI.delDocs = async function (id) {
    if (!(await confirmBox(t('Delete PDFs?'), t('Saved PDFs For This Application Will Be Deleted. Auto Re-Upload Will Not Be Possible.'), t('Delete'), true))) return;
    await Native.call('deleteDocs', { id: id }); var a = VS.findApp(id); a.docs = {}; VS.log('deleted', 'Documents Deleted - ' + id, id); VS.changed(); render(true);
  };

  /* ---------- NOTIFICATIONS ---------- */
  UI.clearActivity = async function () {
    if (!S().activity.length) return;
    if (!(await confirmBox(t('Clear Recent Activity?'), t('This Clears All Recent Activity Entries From This Device.'), t('Clear / Reset'), true))) return;
    VS.clearActivity();
    UI.unread = 0;
    toast(t('Recent Activity Cleared'));
    render(true);
  };
  screens.notifs = function () {
    UI.unread = 0; S().lastSeen = Date.now(); VS.save();
    var act = S().activity;
    var clrBtn = act.length ? '<button id="clr-act-btn" class="btn danger sm" style="width:auto" onclick="UI.clearActivity()">' + icon('trash', 14) + ' ' + t('Clear / Reset') + '</button>' : '';
    var body = act.length
      ? '<div class="card" style="padding:4px 12px"><div class="row between" style="padding:8px 0;border-bottom:1px solid var(--bd)"><b class="small">' + t('Recent Activity') + ' (' + act.length + ')</b>' + clrBtn + '</div>' + act.slice(0, 100).map(actRow).join('') + '</div>'
      : '<div class="card empty">' + icon('bell', 30) + '<div>' + t('No Notifications Yet') + '</div></div>';
    return page(hdrBack(t('Notifications'), '', clrBtn), body, false);
  };

  /* ---------- SETTINGS ---------- */
  function seg(key, opts) {
    var v = S().settings[key];
    return '<div class="seg">' + opts.map(function (o) { return '<button class="' + (String(v) === String(o[0]) ? 'on' : '') + '" onclick="UI.set(\'' + key + '\',' + esc(JSON.stringify(o[0])) + ')">' + o[1] + '</button>'; }).join('') + '</div>';
  }
  function tog(key, label, sub) {
    var v = S().settings[key];
    return '<div class="setrow" onclick="UI.set(\'' + key + '\',' + (!v) + ')" style="cursor:pointer"><div class="lbl"><b>' + t(label) + '</b>' + (sub ? '<span>' + t(sub) + '</span>' : '') + '</div><div class="tog ' + (v ? 'on' : '') + '"></div></div>';
  }
  UI.set = async function (key, val) {
    var s = S().settings;
    if (key === 'lock' && val) return UI.setPin();
    if (key === 'bio' && val) { try { var r = await Native.call('biometric', { title: 'VidyutSewa', check: true }); if (!r || !r.ok) return toast(t('Fingerprint Not Available')); } catch (e) { return toast(e.message); } }
    if (key === 'lock' && !val) { s.pinHash = ''; s.bio = false; }
    s[key] = val;
    if (key === 'theme' || key === 'lang' || key === 'themeStyle') applyTheme();
    if (key === 'notify' || key === 'interval' || key === 'reminder') VS.schedule();
    VS.changed(); render(true);
  };
  UI.setInput = function (key, el, num) { S().settings[key] = num ? Math.max(0, parseInt(el.value, 10) || 0) : el.value; VS.changed(); };
  UI.setPin = function () {
    var w = sheet('<h3>' + t('Set 4-Digit PIN') + '</h3><input class="inp mono" id="pin1" type="password" inputmode="numeric" maxlength="4" placeholder="\u2022\u2022\u2022\u2022"><input class="inp mono" id="pin2" type="password" inputmode="numeric" maxlength="4" placeholder="' + t('Repeat PIN') + '"><button class="btn pri" id="pinok">' + t('Save PIN') + '</button>');
    w.querySelector('#pinok').onclick = async function () {
      var a = w.querySelector('#pin1').value, b = w.querySelector('#pin2').value;
      if (!/^\d{4}$/.test(a)) return toast(t('PIN Must Be 4 Digits')); if (a !== b) return toast(t('PINs Do Not Match'));
      S().settings.pinHash = await VS.sha(a); S().settings.lock = true; VS.changed(); w.remove(); render(true); toast(t('App Lock On'));
    };
  };
  UI.nextCustomer = async function () {
    if (!(await confirmBox(t('Next Customer'), t('Clears The Official Site Login, Unsaved Form, Recent Bill Numbers And Cache So The Next Customer Sees Nothing Of The Previous One. Saved Applications Stay.'), t('Clear Now')))) return;
    UI.draft = null; UI.old = null; UI.bill = null; UI.billCno = ''; S().bills = [];
    await Native.call('deleteDocs', { id: 'draft' }).catch(function () {});
    await Native.call('clearWebSession').catch(function () {});
    VS.log('wipe', 'Ready For Next Customer'); VS.changed(); toast(t('Ready For Next Customer'));
  };
  UI.exportBackup = async function () {
    try {
      toast(t('Preparing Backup') + '\u2026');
      var text = await VS.exportBackup(), d = new Date();
      var name = 'VidyutSewa_Backup_' + d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2) + '.vsbackup';
      var b64 = btoa(unescape(encodeURIComponent(text)));
      var r = await Native.call('saveDownload', { name: name, b64: b64, mime: 'application/octet-stream' });
      toast(t('Backup Saved') + ': ' + ((r && r.where) || name), 4000);
    } catch (e) { toast(e.message); }
  };
  UI.importBackup = async function () {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '*/*';
    inp.onchange = async function () {
      var f = inp.files && inp.files[0]; if (!f) return;
      try {
        var text = await f.text();
        if (!(await confirmBox(t('Restore Backup?'), t('Current Data On This Device Will Be Replaced By The Backup.'), t('Restore')))) return;
        var n = await VS.importBackup(text); applyTheme(); VS.schedule(); render(); toast(n + ' ' + t('Applications Restored'));
      } catch (e) { toast(e.message, 3500); }
    };
    inp.click();
  };
  UI.clearCache = async function () { await Native.call('clearCache').catch(function () {}); toast(t('Cache Cleared')); UI.loadStorage(); };
  UI.loadStorage = async function () {
    try { var s = await Native.call('storageInfo'); var e = $('#stor'); if (e && s) e.innerHTML = t('Documents') + ': <b>' + D.fmtSize(s.docs || 0) + '</b> \u2022 ' + t('Cache') + ': <b>' + D.fmtSize(s.cache || 0) + '</b>'; } catch (x) {}
  };
  UI.checkUpdate = async function () {
    var b = $('#updbtn'); if (b) b.innerHTML = '<span class="spin"></span>';
    try {
      var r = await Native.call('http', { url: REPO_API, headers: { 'Accept': 'application/vnd.github+json', 'User-Agent': 'VidyutSewa' } });
      var j = JSON.parse(r.body || '{}');
      if (!j.tag_name) throw new Error(t('No Release Found'));
      if (P.versionNewer(j.tag_name, VERSION)) {
        if (await confirmBox(t('Update Available') + ': ' + esc(j.tag_name), t('A New Version Is Available On GitHub. Open The Download Page?'), t('Open'))) UI.ext(j.html_url || REPO + '/releases/latest');
      } else toast(t('You Have The Latest Version') + ' (' + VERSION + ')');
    } catch (e) { toast(t('Could Not Check For Updates') + ': ' + e.message); }
    if (b) b.innerHTML = icon('refresh', 15) + t('Check For Updates');
  };
  UI.wssCred = { loaded: false, saved: false, user: '', pass: '', showPass: false };
  UI.loadWssCred = async function () {
    try {
      var c = await Native.call('credGet').catch(function () { return null; });
      UI.wssCred.loaded = true;
      UI.wssCred.saved = !!(c && c.user);
      UI.credsSaved = UI.wssCred.saved;
      if (c && c.user) { UI.wssCred.user = c.user; UI.wssCred.pass = c.pass || ''; }
      if (UI.route === 'settings') render(true);
    } catch (e) {}
  };
  UI.toggleSetPass = function () {
    var u = $('#set-wss-user'), p = $('#set-wss-pass');
    if (u) UI.wssCred.user = u.value;
    if (p) UI.wssCred.pass = p.value;
    UI.wssCred.showPass = !UI.wssCred.showPass;
    render(true);
  };
  UI.saveWssCred = async function () {
    var u = ($('#set-wss-user') ? $('#set-wss-user').value : UI.wssCred.user).trim();
    var p = $('#set-wss-pass') ? $('#set-wss-pass').value : UI.wssCred.pass;
    if (!u || !p) return toast(t('Enter Both Username And Password'));
    try {
      await Native.call('credSet', { user: u, pass: p });
      UI.wssCred.user = u; UI.wssCred.pass = p; UI.wssCred.saved = true; UI.credsSaved = true;
      toast(t('Login Details Saved Securely On This Device'));
      render(true);
    } catch (e) { toast(e.message || t('Could Not Save Login Details')); }
  };
  UI.clearWssCred = async function () {
    await Native.call('credClear').catch(function () {});
    UI.wssCred.user = ''; UI.wssCred.pass = ''; UI.wssCred.saved = false; UI.credsSaved = false;
    toast(t('Saved Login Removed'));
    render(true);
  };
  screens.settings = function () {
    var s = S().settings, andr = Native.platform === 'android', ts = themeId(s.themeStyle);
    if (!UI.wssCred.loaded) setTimeout(UI.loadWssCred, 20);
    var wc = UI.wssCred;
    var body =
      '<div class="card" onclick="VSLogin.open()" style="cursor:pointer"><div class="row between"><div class="grow"><b>' + icon('lock', 16) + ' ' + t('Telegram Login And Sync') + '</b><div class="tiny muted">' + t(VSLogin.isLoggedIn() ? 'Logged In. Tap To Sync.' : 'Login With Telegram OTP To Sync Your Data.') + '</div></div>' + icon('back', 18, ' style="transform:rotate(180deg)"') + '</div></div>' +
      '<div class="sethead">' + icon('lock', 15) + t('Set / Update Login Details') + '</div><div class="card glow">' +
      '<div class="row between" style="margin-bottom:6px"><b>' + t('MSEDCL WSS Auto-Login') + '</b><span class="chip ' + (wc.saved ? 'c-g' : 'c-c') + '" id="set-cred-badge">' + t(wc.saved ? 'Saved On Device' : 'Not Saved') + '</span></div>' +
      '<div class="tiny muted" style="margin-bottom:10px">' + t('Auto-Fills Username & Password On Every WSS Login. Only Captcha & OTP Needed.') + '</div>' +
      '<div class="field"><label>' + t('MSEDCL Login Username') + '</label><input class="inp" id="set-wss-user" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + esc(wc.user) + '" oninput="UI.wssCred.user=this.value" placeholder="' + t('Enter WSS Username') + '"></div>' +
      '<div class="field" style="margin-top:8px"><label>' + t('MSEDCL Login Password') + '</label><div class="inprow"><input class="inp" id="set-wss-pass" type="' + (wc.showPass ? 'text' : 'password') + '" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + esc(wc.pass) + '" oninput="UI.wssCred.pass=this.value" placeholder="' + t('Enter WSS Password') + '"><button type="button" class="btn ghost sm" tabindex="-1" onclick="UI.toggleSetPass()">' + icon('eye', 16) + '</button></div></div>' +
      '<div class="inprow" style="margin-top:10px;gap:8px"><button class="btn pri" id="set-wss-save" style="flex:1" onclick="UI.saveWssCred()">' + t('Save Login Details') + '</button><button class="btn danger sm" id="set-wss-clear" style="width:auto" onclick="UI.clearWssCred()">' + t('Clear') + '</button></div></div>' +
      '<div class="sethead">' + icon('moon', 15) + t('Appearance') + '</div><div class="card">' +
      '<div class="small muted" style="margin-bottom:6px">' + t('Theme') + '</div><div class="themes">' + THEMES.map(function (th) {
        return '<button class="themecard ' + (ts === th[0] ? 'on' : '') + '" style="background:' + th[2][0] + '" onclick="UI.set(\'themeStyle\',\'' + th[0] + '\')"><span class="sw"><i style="background:' + th[2][1] + '"></i><i style="background:' + th[2][2] + '"></i><i style="background:linear-gradient(90deg,' + th[2][1] + ',' + th[2][2] + ')"></i></span><span>' + th[1] + (th[0] === 'royal' ? ' \u2022 ' + t('Default') : '') + '</span></button>';
      }).join('') + '</div>' +
      '<div class="small muted" style="margin:10px 0 6px">' + t('Mode') + '</div>' + seg('theme', [['dark', t('Dark')], ['light', t('Light')], ['system', t('System')]]) +
      '<div class="small muted" style="margin:10px 0 6px">' + t('Language') + '</div>' + seg('lang', [['en', 'English'], ['hi', '\u0939\u093F\u0902\u0926\u0940'], ['mr', '\u092E\u0930\u093E\u0920\u0940']]) + '</div>' +
      '<div class="sethead">' + icon('store', 15) + t('App Mode') + '</div><div class="card">' + seg('mode', [['shop', t('Shop Mode')], ['personal', t('Personal Mode')]]) +
      (s.mode === 'shop' ? '<div class="field" style="margin-top:10px"><label>' + t('Shop Name') + '</label><input class="inp" value="' + esc(s.shopName) + '" onchange="UI.setInput(\'shopName\',this)"></div>' +
        '<div class="field" style="margin-top:8px"><label>' + t('Default Service Fee (\u20B9)') + '</label><input class="inp" inputmode="numeric" value="' + esc(s.fee) + '" onchange="UI.setInput(\'fee\',this,true)"></div>' : '') + '</div>' +
      '<div class="sethead">' + icon('bell', 15) + t('Notifications') + '</div><div class="card" style="padding:2px 12px">' + tog('notify', 'Status Notifications', 'Background Check Of Pending Applications') +
      '<div class="setrow"><div class="lbl"><b>' + t('Check Every') + '</b></div><div style="width:190px">' + seg('interval', [[15, '15 ' + t('Min')], [30, '30 ' + t('Min')], [60, '60 ' + t('Min')]]) + '</div></div>' +
      tog('reminder', '3-Day Upload Reminder', 'Alert Before Document Deadline Ends') + tog('sound', 'Sound') +
      '<div class="setrow"><button class="btn ghost sm" onclick="Native.call(\'notify\',{title:\'Application Approved - 12345678\',body:\'' + t('Test Notification') + '\'})">' + icon('bell', 14) + t('Test Notification') + '</button></div></div>' +
      '<div class="sethead">' + icon('file', 15) + t('Documents') + '</div><div class="card" style="padding:2px 12px"><div class="setrow"><div class="lbl"><b>' + t('File Size Rule') + '</b><span>' + t('Up To 1 MB: Kept As It Is. Over 1 MB: Gently Compressed To Under 1 MB.') + '</span></div></div>' +
      tog('autoReupload', 'Auto Re-Upload', 'Upload Saved PDFs Again If Rejected Or 0 Documents') + tog('autoDelete', 'Auto-Delete On Approval', 'Delete PDFs Permanently When Approved') + '</div>' +
      '<div class="sethead">' + icon('lock', 15) + t('Security') + '</div><div class="card" style="padding:2px 12px">' + tog('lock', 'App Lock (PIN)', 'Optional. Off By Default') +
      (andr && s.lock ? tog('bio', 'Fingerprint Unlock') : '') +
      (s.mode === 'shop' ? '<div class="setrow"><div class="lbl"><b>' + t('Next Customer') + '</b><span>' + t('Clear Login, Form And Recent Numbers') + '</span></div><button class="btn ghost sm" onclick="UI.nextCustomer()">' + icon('user2', 14) + t('Clear') + '</button></div>' : '') + '</div>' +
      '<div class="sethead">' + icon('msg', 15) + t('WhatsApp Message Template') + '</div><div class="card"><textarea class="inp" id="watpl" onchange="UI.setInput(\'waTemplate\',this)">' + esc(s.waTemplate) + '</textarea>' +
      '<div class="row between" style="margin-top:6px"><span class="tiny muted">{Name} {ID} {Shop Name}</span><button class="btn ghost sm" onclick="UI.set(\'waTemplate\',VS.DEFAULT_TEMPLATE)">' + t('Reset') + '</button></div></div>' +
      '<div class="sethead">' + icon('db', 15) + t('Backup & Restore') + '</div><div class="card"><div class="btns2"><button class="btn ghost sm" onclick="UI.exportBackup()">' + icon('download', 14) + t('Export Backup') + '</button><button class="btn ghost sm" onclick="UI.importBackup()">' + icon('upload', 14) + t('Import Backup') + '</button></div><div class="tiny muted" style="margin-top:6px">' + t('One File With All Applications And PDFs. Keep It Safe.') + '</div></div>' +
      '<div class="sethead">' + icon('folder', 15) + t('Storage') + '</div><div class="card row between"><div class="small" id="stor">\u2026</div><button class="btn ghost sm" onclick="UI.clearCache()">' + icon('trash', 14) + t('Clear Cache') + '</button></div>' +
      '<div class="sethead">' + icon('info', 15) + t('About') + '</div><div class="card"><div class="row"><div class="appic"></div><div><b>VidyutSewa By Yuvraj</b><div class="tiny muted">' + t('Version') + ' ' + VERSION + ' \u2022 ' + t('Electricity Name Change & Tracker') + '</div></div></div>' +
      '<div class="tiny muted" style="margin-top:8px;line-height:1.5">' + t(DISCLAIMER) + '</div>' +
      '<div class="tiny muted" style="margin-top:6px;line-height:1.5">' + t('Privacy: No Server, No Analytics, No Data Collection. Everything Stays On This Device.') + '</div>' +
      '<div class="btns2" style="margin-top:8px"><button class="btn ghost sm" id="updbtn" onclick="UI.checkUpdate()">' + icon('refresh', 15) + t('Check For Updates') + '</button><button class="btn ghost sm" onclick="UI.go(\'whatsnew\')">' + icon('info', 15) + t("What's New") + '</button><button class="btn ghost sm" onclick="UI.ext(\'' + REPO + '\')">' + icon('ext', 15) + 'GitHub</button></div></div>';
    setTimeout(UI.loadStorage, 30);
    return page(hdrBack(t('Settings')), body, false);
  };

  /* ---------- BOOT ---------- */
  async function boot() {
    root = document.getElementById('root');
    if (Native.platform === 'windows') document.documentElement.classList.add('is-desktop');
    await VS.load();
    try { var cc = await Native.call('credGet').catch(function () { return null; }); UI.credsSaved = !!(cc && cc.user); if (cc && cc.user) { UI.wssCred.loaded = true; UI.wssCred.saved = true; UI.wssCred.user = cc.user; UI.wssCred.pass = cc.pass || ''; } } catch (e) {}
    applyTheme();
    var s = S().settings;
    UI.unread = S().activity.filter(function (a) { return a.t > (S().lastSeen || 0); }).length;
    if (s.lock && s.pinHash) UI.locked = true;
    if (!s.onboarded) UI.route = 'mode';
    var pend = sessionStorage.getItem('vs-open');
    render();
    setTimeout(function () {
      var sp = document.getElementById('splash'); if (sp) { sp.style.opacity = '0'; setTimeout(function () { sp.remove(); }, 450); }
      if (UI.locked && s.bio && Native.platform === 'android') UI.bio();
    }, 1600);
    VS.schedule();
    if (window.VSUpdate) setTimeout(function () { VSUpdate.onLaunch(); }, 2000);
    VS.onChange(function () { UI.unread = S().activity.filter(function (a) { return a.t > (S().lastSeen || 0); }).length; });
    if (Native.platform !== 'android' && s.onboarded) setTimeout(function () { if (S().apps.some(function (a) { return a.status !== 'approved'; }) && Date.now() - (S().lastSync || 0) > 10 * 60000) VS.syncAll().then(function () { render(true); }); }, 4000);
  }
  Native.on('back', function () { UI.back(); });
  Native.on('dataChanged', async function () { await VS.load(); if (!document.querySelector('.sheetwrap') && ['home', 'apps', 'detail', 'docs', 'notifs'].indexOf(UI.route) >= 0) render(true); });
  Native.on('resume', function () {
    if (window.VSUpdate && !UI.updateBlocked) VSUpdate.onForeground();
    var s = S().settings; if (s.lock && s.pinHash && UI.lockOnResume) { UI.locked = true; render(); }
    VS.load().then(function () { if (!UI.locked && ['home', 'apps', 'detail'].indexOf(UI.route) >= 0) render(true); });
  });
  Native.on('pause', function () { UI.lockOnResume = true; });
  Native.on('openApp', function (d) { if (d && d.id && VS.findApp(d.id) && !UI.locked) UI.go('detail', { id: d.id }); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
