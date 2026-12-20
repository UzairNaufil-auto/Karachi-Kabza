/* Karachi Kabza - screen. Draws the board and panels from the engine state. */
(function () {
  'use strict';
  var K = window.Kabza, B = window.KABZA_BOARD, T = K.TILES, CFG = K.CFG, D = K.DISTRICTS;
  var TITLE = 'Karachi Kabza';
  var PCOL = ['#ff2d2d', '#ffe600', '#00e5ff', '#ff4fd8', '#ffffff', '#39ff14'];
  var DC = { malir: '#ff7a00', sadar: '#14b84b', buffer: '#8f3dff', dha: '#1c8cff' };
  Object.keys(D).forEach(function (k) { if (DC[k]) D[k].color = DC[k]; });
  var BAND = { quetta: '#ff1f3d', coffee: '#ffd400', housing: '#ffffff', market: '#00e0ff', mall: '#ff4fd8', factory: '#111111', power: '#c9c9c9', water: '#c9c9c9', transport: '#f2f2f2', go: '#e10600', rest: '#00b7ff', checkpoint: '#ffd400', toll: '#ff6a00' };
  var LOGO = 'logo.png';
  var BOTNAMES = ['Bilal', 'Ayesha', 'Hamza', 'Sana', 'Zain'];
  var EMOJI = { housing: '🏢', market: '🛒', mall: '🏬', factory: '🏭', quetta: '🍵', coffee: '☕', power: '⚡', water: '💧', transport: '🚆' };
  var KIND_EMOJI = { go: '🏁', rest: '⚓', checkpoint: '🚓', toll: '🛣️' };
  var EV_ICON = { calm: '🌤️', outage: '🔌', flood: '🌧️', strike: '✊', fire: '🔥', boom: '📈', fuel: '⛽', subsidy: '🏦' };
  var DICE = ['·', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
  var ZOOMS = [1, 1.4, 1.9, 2.5];
  var KEY = 'kabza-save-v1';

  var app = document.getElementById('app');
  var S = null, saved = null, timer = null, fast = false, lastRoll = 0, zi = 0, lastFollow = '', busy = false, shown = {};
  var ui = { modal: null, tile: null, d: null, evSeen: 0, tr: null };
  if (Math.min(window.innerWidth, window.innerHeight) < 520) zi = 3; else if (window.innerWidth < 900) zi = 2;
  var setup = {
    rounds: 30,
    players: [{ name: 'You', bot: false }, { name: BOTNAMES[0], bot: true }, { name: BOTNAMES[1], bot: true }, { name: BOTNAMES[2], bot: true }]
  };


  /* ---------- sound (synthesised, no files) ---------- */
  var Snd = (function () {
    var ctx = null, on = true;
    try { on = localStorage.getItem('kk-snd') !== 'off'; } catch (e) { /* ignore */ }
    function c() {
      if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
      if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* ignore */ } }
      return ctx;
    }
    function noise(t, dur, freq, gain) {
      var x = c(); if (!x) return;
      var n = Math.max(1, Math.floor(x.sampleRate * dur)), buf = x.createBuffer(1, n, x.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      var src = x.createBufferSource(); src.buffer = buf;
      var f = x.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2;
      var g = x.createGain(); g.gain.value = gain;
      src.connect(f); f.connect(g); g.connect(x.destination); src.start(x.currentTime + t);
    }
    function tone(t, f0, f1, dur, gain, type) {
      var x = c(); if (!x) return;
      var o = x.createOscillator(), g = x.createGain(), t0 = x.currentTime + t;
      o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
      g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      o.connect(g); g.connect(x.destination); o.start(t0); o.stop(t0 + dur + 0.02);
    }
    return {
      isOn: function () { return on; },
      toggle: function () { on = !on; try { localStorage.setItem('kk-snd', on ? 'on' : 'off'); } catch (e) { /* ignore */ } if (on) c(); return on; },
      unlock: function () { if (on) c(); },
      dice: function (dur) {
        if (!on) return;
        var n = Math.max(3, Math.round(dur / 85));
        for (var i = 0; i < n; i++) { noise(i * (dur / 1000) / n + Math.random() * 0.02, 0.05, 1500 + Math.random() * 2800, 0.3); if (i % 2 === 0) tone(i * (dur / 1000) / n, 900 + Math.random() * 500, 400, 0.03, 0.08, 'square'); }
        tone(dur / 1000 - 0.05, 220, 110, 0.12, 0.35, 'sine');
      },
      hop: function () { if (!on) return; tone(0, 460, 240, 0.09, 0.22, 'triangle'); noise(0, 0.03, 1000, 0.1); },
      land: function () { if (!on) return; tone(0, 200, 70, 0.2, 0.42, 'sine'); noise(0, 0.06, 600, 0.22); }
    };
  })();

  /* ---------- small helpers ---------- */
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function sgn(a) { return a > 0 ? '+' + a : a < 0 ? '\u2212' + Math.abs(a) : '\u2014'; }
  function tint(hex, k) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    function m(c, bg) { return Math.round(c * k + bg * (1 - k)); }
    return 'rgb(' + m(r, 255) + ',' + m(g, 250) + ',' + m(b, 238) + ')';
  }
  function humans() { return S.players.filter(function (p) { return !p.bot && !p.out; }); }
  function humanActive() { return humans().length > 0; }
  function humanTurn() { return S && !K.cur(S).bot && S.phase !== 'over' && !K.blocked(S); }
  function tileEmoji() { return ''; }
  function pc(id) { return S && S.players[id] && S.players[id].color ? S.players[id].color : PCOL[id]; }
  function pips(n) { return n > 0 ? new Array(n + 1).join('\u25A0') : ''; }
  function wrap(text, n) {
    var w = String(text).split(' '), a = [''], i = 0;
    w.forEach(function (x) { if (a[i] && (a[i] + ' ' + x).length > n) { i++; a[i] = x; } else a[i] = (a[i] ? a[i] + ' ' : '') + x; });
    return a;
  }
  function nameLines(name) {
    var n = name.replace('Quetta Chaman Hotel ', 'Quetta ').replace('Coffee&Chai ', 'C&C ').replace('Apartments', 'Apts').replace('Commercial', 'Comm.').replace('Housing', 'Hsg').replace('Police ', '').replace('Fish Harbour', 'Harbour');
    var a = wrap(n, 10);
    if (a.length > 3) a = [a[0], a[1], a.slice(2).join(' ')];
    return a;
  }
  function dot(c) { return '<span class="dot" style="background:' + c + '"></span>'; }

  /* ---------- saving ---------- */
  function persist() {
    try { if (S) localStorage.setItem(KEY, JSON.stringify(S)); else localStorage.removeItem(KEY); } catch (e) { /* storage may be unavailable */ }
    try { var h = window.claude && window.claude.hot; if (h && h.snapshot) h.snapshot(function () { return { game: S }; }); } catch (e) { /* ignore */ }
  }
  function readSaved() {
    try { var raw = localStorage.getItem(KEY); var g = raw ? JSON.parse(raw) : null; return g && g.players && g.phase !== 'over' ? g : null; } catch (e) { return null; }
  }

  /* ---------- setup screen ---------- */
  var RULES = [
    '<b>Doubles:</b> roll matching dice and you move, then roll again. Three doubles in a row sends you straight to the Police Checkpoint.',
    '<b>Auctions:</b> if you pass on an unowned property, or cannot afford it, everyone bids for it, starting with the next player. Raises are at least ' + CFG.auctionStep + '. The winner pays the bank. If nobody bids, it stays unowned.',
    '<b>Full sets:</b> own every property of one type in one district (all Sadar markets, all Malir factories, and so on) and those properties earn rent x' + CFG.setRent + ', upgrade ' + Math.round((1 - CFG.setBuild) * 100) + '% cheaper, and factories also produce x' + CFG.setOutput + '. A gold ring on the owner dot marks a full set.',
    '<b>Trades:</b> on your turn, open Trade to swap properties and cash with another player. They accept or refuse. Upgrades travel with the property.',
    'Roll two dice and move clockwise round the 48-tile loop. Buy what you land on; rent is paid automatically to its owner.',
    '<b>Chains</b> (Quetta hotels, Coffee&amp;Chai): rent grows with how many of that chain you own anywhere. <b>Housing, markets, malls</b>: upgrade up to three levels. <b>Factories</b>: pay their owner from the bank every round, and stop in a power cut.',
    'Each round opens with a city event (load shedding, flood, strike, fire, boom, fuel hike, subsidy). Buffer Zone never loses power.',
    'When everyone has played, the round ends: factory output and the bank payment come in, then tax and utility bills go out. Bills grow with what you own.',
    'Cannot pay? The unpaid amount becomes debt and grows 10% a round. Second miss in a row: your dearest property is sealed. Third and later: one is auctioned to the bank. Pay in full and sealed shops reopen.',
    'Rest stops (the three ports) waive your next round\u2019s bills. Transport tiles let you pay to jump 10 tiles ahead; the owner takes 80%. Toll Plaza takes a fixed fee. At the Police Checkpoint pay the fine, or bribe: cheaper, but one time in five you are caught and pay a heavy penalty.',
    'Open <b>Your properties</b> to upgrade or sell. Upgrades raise a property\u2019s value. Sell to the bank for 60% of its value, or offer it to another player at your own price; if they refuse you can offer it to someone else or fall back to the bank.',
    'After every turn you see your ledger: what came in, what went out, and where. The game ends after the set number of rounds, and the highest net worth (cash + property \u2212 debt) wins.'
  ];
  function renderSetup() {
    var rows = setup.players.map(function (p, i) {
      return '<div class="prow2">' + dot('#888') +
        '<input type="text" maxlength="14" data-pname="' + i + '" value="' + esc(p.name) + '" aria-label="Player ' + (i + 1) + ' name">' +
        '<select data-ptype="' + i + '" aria-label="Player ' + (i + 1) + ' type"><option value="h"' + (p.bot ? '' : ' selected') + '>Human</option><option value="b"' + (p.bot ? ' selected' : '') + '>Bot</option></select>' +
        '<button class="btn small" data-act="rmp" data-arg="' + i + '" aria-label="Remove player"' + (setup.players.length <= 2 ? ' disabled' : '') + '>\u2715</button></div>';
    }).join('');
    app.innerHTML = '<div class="band"></div><div class="setup">' +
      '<div class="herorow"><img src="' + LOGO + '" alt="uzu_buildz logo"><div class="hero">Karachi Kabza<small>BY UZU_BUILDZ</small></div></div><p class="note">A property-trading game on a twisting Karachi board. Each player gets a random coloured tag.</p>' +
      (saved ? '<div class="card"><h2>Game in progress</h2><p>A saved game was found (round ' + saved.round + ' of ' + saved.rounds + ').</p><button class="btn primary" data-act="resume">Resume saved game</button></div>' : '') +
      '<div class="card"><h2>Players (2 to 6)</h2>' + rows +
      '<div class="actions"><button class="btn small" data-act="addp"' + (setup.players.length >= 6 ? ' disabled' : '') + '>+ Add player</button></div></div>' +
      '<div class="card"><h2>Length</h2><label>Rounds <select data-rounds>' + [15, 20, 30, 45].map(function (r) { return '<option' + (r === setup.rounds ? ' selected' : '') + '>' + r + '</option>'; }).join('') + '</select></label>' +
      '<p class="note">One lap of the board takes about 7 rounds. 30 rounds is a bit over four laps.</p></div>' +
      '<div class="actions"><button class="btn primary" data-act="start" style="font-size:18px;padding:10px 22px">Start game</button></div>' +
      '<div class="card" style="margin-top:16px"><h2>How it plays</h2><ul class="rules">' + RULES.map(function (r) { return '<li>' + r + '</li>'; }).join('') + '</ul></div>' + creditCard() + '</div>';
  }

  function creditCard() {
    return '<div class="card credit"><img src="' + LOGO + '" alt=""><div><b>Designed and built by Uzair Naufil</b><br><span class="note">uzu_buildz \u00B7 Karachi, Pakistan</span></div></div>';
  }
  /* ---------- game screen scaffold ---------- */
  function boardSVG() {
    var vb = B.viewBox, L = B.tileL, W = B.tileW;
    var s = '<svg id="svg" viewBox="' + vb.join(' ') + '" role="img" aria-label="' + TITLE + ' board, 48 tiles in a loop">';
    s += '<rect x="' + vb[0] + '" y="' + vb[1] + '" width="' + vb[2] + '" height="' + vb[3] + '" fill="#161616"/>';
    s += '<path d="' + B.road + '" fill="none" stroke="#2c2c2c" stroke-width="62" stroke-linejoin="round" stroke-linecap="round"/>';
    s += '<path d="' + B.road + '" fill="none" stroke="#ff6a00" stroke-opacity=".55" stroke-width="1.4" stroke-dasharray="2 8"/>';
    /* title and logo, top-left corner */
    s += '<image href="' + LOGO + '" x="26" y="-28" width="40" height="36"/>' +
      '<text x="72" y="0" font-size="25" font-weight="900" fill="#fff" letter-spacing="1">KARACHI KABZA</text>' +
      '<text x="73" y="16" font-size="11.5" font-weight="800" fill="#ff6a00" letter-spacing="3">BY UZU_BUILDZ</text>';
    /* district legend, top-right corner */
    var ks = Object.keys(D);
    s += ks.map(function (k, n) {
      return '<g class="lg" data-act="dist" data-arg="' + k + '"><rect x="636" y="' + (-24 + n * 17) + '" width="116" height="16" fill="transparent"/><rect x="640" y="' + (-22 + n * 17) + '" width="11" height="11" rx="2" fill="' + D[k].color + '" stroke="#fff" stroke-width="1.2"/><text x="658" y="' + (-12.5 + n * 17) + '" font-size="11.5" font-weight="800" fill="#fff">' + D[k].name + '</text></g>';
    }).join('');
    T.forEach(function (t) {
      var g = B.tiles[t.i], isCol = t.kind === 'prop' || t.kind === 'utility' || t.kind === 'transport';
      var fill = isCol ? D[t.district].color : (t.kind === 'go' ? '#e10600' : '#2b2b2b');
      var band = BAND[isCol ? t.type : t.kind] || '#fff';
      var ls = nameLines(t.name), n = ls.length, lh = 10.6, tr = 'rotate(' + g.a + ' ' + g.x + ' ' + g.y + ')';
      s += '<g class="tile" id="t' + t.i + '" data-i="' + t.i + '"><title>' + esc(t.name) + '</title>' +
        '<rect id="r' + t.i + '" class="tbg" x="' + (g.x - L / 2) + '" y="' + (g.y - W / 2) + '" width="' + L + '" height="' + W + '" rx="7" fill="' + fill + '" stroke="#000" stroke-width="1.6" transform="' + tr + '"/>' +
        '<rect x="' + (g.x - L / 2 + 2.5) + '" y="' + (g.y - W / 2 + 2.5) + '" width="' + (L - 5) + '" height="8" rx="3" fill="' + band + '" stroke="#000" stroke-width=".8" transform="' + tr + '" pointer-events="none"/>';
      ls.forEach(function (l, k) { s += '<text class="tname" x="' + g.x + '" y="' + (g.y + 5.5 + 3.4 + (k - (n - 1) / 2) * lh) + '">' + esc(l) + '</text>'; });
      s += '<circle id="o' + t.i + '" cx="' + (g.x + 15) + '" cy="' + (g.y - 15) + '" r="7" stroke="#000" stroke-width="1.4" visibility="hidden"/>' +
        '<text class="lvl" id="l' + t.i + '" x="' + (g.x + 15) + '" y="' + (g.y - 12) + '"></text>' +
        '<text class="tbadge" id="b' + t.i + '" x="' + (g.x - 28) + '" y="' + (g.y - 8) + '"></text></g>';
    });
    s += '<g id="toks" pointer-events="none">' + S.players.map(function (p) {
      return '<g class="tok" id="k' + p.id + '"><ellipse cx="0" cy="0" rx="9" ry="3.5" fill="rgba(0,0,0,.5)"/><g id="kh' + p.id + '"><path class="tagshape" d="M-10,-20 H10 Q13,-20 13,-17 V-8 Q13,-5 10,-5 H4 L0,0 L-4,-5 H-10 Q-13,-5 -13,-8 V-17 Q-13,-20 -10,-20 Z" fill="' + p.color + '"/><circle cx="0" cy="-12.5" r="3" fill="#111"/></g></g>';
    }).join('') + '</g></svg>';
    return s;
  }
  function buildGame() {
    S.players.forEach(function (p) { if (!p.color) p.color = PCOL[p.id]; shown[p.id] = p.pos; });
    document.body.classList.add('playing');
    app.innerHTML = '<div class="band"></div><header class="top"><img class="logo" src="' + LOGO + '" alt="uzu_buildz"><div class="brand"><b>KARACHI KABZA</b><small>BY UZU_BUILDZ</small></div><span class="pill" id="rnd"></span>' +
      '<span class="zoomgrp" role="group" aria-label="Zoom"><button class="btn small" data-act="zout" id="zout" aria-label="Zoom out">\u2212</button><button class="btn small" data-act="zfit" id="zfit">Fit</button><button class="btn small" data-act="zin" id="zin" aria-label="Zoom in">+</button></span>' +
      '<span class="spacer"></span><button class="btn small" data-act="snd" id="sndb"></button><button class="btn small" data-act="fast" id="fastb"></button><button class="btn small" data-act="rules">Rules</button><button class="btn small" data-act="newgame">New game</button></header>' +
      '<div class="layout"><div class="bscroll" id="bscroll">' + boardSVG() + '</div><div class="panel" id="panel"></div></div><div id="modal"></div>';
    layoutBoard();
  }

  /* ---------- board sizing, zoom and following the token ---------- */
  function layoutBoard() {
    var sc = document.getElementById('bscroll'), svg = document.getElementById('svg'); if (!sc || !svg) return;
    var vb = B.viewBox, asp = vb[2] / vb[3], cw = sc.clientWidth - 12, ch = sc.clientHeight - 12;
    var base = Math.max(240, Math.min(cw, ch * asp));
    svg.style.width = Math.round(base * ZOOMS[zi]) + 'px'; svg.style.height = Math.round(base * ZOOMS[zi] / asp) + 'px';
    document.getElementById('zout').disabled = zi === 0; document.getElementById('zin').disabled = zi === ZOOMS.length - 1;
    document.getElementById('zfit').disabled = zi === 0;
  }
  function follow(force) {
    var sc = document.getElementById('bscroll'), svg = document.getElementById('svg'); if (!sc || !svg || !S || zi === 0) return;
    var p = K.cur(S), key = S.current + ':' + p.pos + ':' + zi;
    if (!force && key === lastFollow) return; lastFollow = key;
    var vb = B.viewBox, g = B.tiles[p.pos], r = svg.getBoundingClientRect(), c = sc.getBoundingClientRect(), k = r.width / vb[2];
    var x = r.left - c.left + sc.scrollLeft + (g.x - vb[0]) * k, y = r.top - c.top + sc.scrollTop + (g.y - vb[1]) * k;
    try { sc.scrollTo({ left: x - sc.clientWidth / 2, top: y - sc.clientHeight / 2, behavior: 'smooth' }); } catch (e) { sc.scrollLeft = x - sc.clientWidth / 2; sc.scrollTop = y - sc.clientHeight / 2; }
  }
  window.addEventListener('resize', function () { layoutBoard(); });

  /* ---------- board updates ---------- */
  function badgeFor(i) {
    var t = T[i], ev = S.event; if (t.kind !== 'prop') return { b: '', dim: false };
    if (S.sealed[i]) return { b: '\uD83D\uDD12', dim: true };
    if (!ev) return { b: '', dim: false };
    if (ev.kind === 'outage' && ev.district === t.district) return { b: '\uD83D\uDD0C', dim: true };
    if (ev.kind === 'strike' && ev.district === t.district && (t.type === 'market' || t.type === 'mall')) return { b: '\u270A', dim: true };
    if (ev.kind === 'flood' && ev.district === t.district) return { b: '\uD83C\uDF27\uFE0F', dim: false };
    if (ev.kind === 'boom' && ev.district === t.district) return { b: '\uD83D\uDCC8', dim: false };
    if (ev.kind === 'fire' && ev.tile === i) return { b: '\uD83D\uDD25', dim: true };
    return { b: '', dim: false };
  }
  function tokXY(id, tile) {
    var g = B.tiles[tile], a = (id / 6) * Math.PI * 2 - Math.PI / 2;
    return { x: g.x + Math.cos(a) * 9, y: g.y + Math.sin(a) * 7 };
  }
  function placeTok(id, x, y, h) {
    var el = document.getElementById('k' + id), hp = document.getElementById('kh' + id); if (!el || !hp) return;
    el.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ')');
    hp.setAttribute('transform', 'translate(0 ' + (-h).toFixed(1) + ') scale(' + (S.current === id && S.phase !== 'over' ? 1.3 : 1) + ')');
  }
  function updateStatic() {
    T.forEach(function (t) {
      var i = t.i, r = document.getElementById('r' + i), ow = S.owner[i], dt = document.getElementById('o' + i), lv = document.getElementById('l' + i), bd = document.getElementById('b' + i), grp = document.getElementById('t' + i);
      if (ow >= 0) { r.setAttribute('stroke', pc(ow)); r.setAttribute('stroke-width', 4.5); dt.setAttribute('fill', pc(ow)); dt.setAttribute('visibility', 'visible'); lv.textContent = S.level[i] > 0 ? S.level[i] : ''; }
      else { r.setAttribute('stroke', '#000'); r.setAttribute('stroke-width', 1.6); dt.setAttribute('visibility', 'hidden'); lv.textContent = ''; }
      if (S.sealed[i]) r.setAttribute('stroke-dasharray', '5 3'); else r.removeAttribute('stroke-dasharray');
      if (ow >= 0 && K.hasSet(S, i)) { dt.setAttribute('stroke', '#ffd400'); dt.setAttribute('stroke-width', 3); } else { dt.setAttribute('stroke', '#000'); dt.setAttribute('stroke-width', 1.4); }
      var bf = badgeFor(i); bd.textContent = bf.b;
      grp.setAttribute('class', 'tile' + (bf.dim ? ' dim' : ''));
    });
    S.players.forEach(function (p) {
      var el = document.getElementById('k' + p.id);
      el.setAttribute('class', 'tok' + (S.current === p.id && S.phase !== 'over' ? ' now' : ''));
      el.style.display = p.out ? 'none' : '';
      if (!busy) { var q = tokXY(p.id, shown[p.id]); placeTok(p.id, q.x, q.y, 0); }
    });
    document.getElementById('rnd').textContent = 'Round ' + Math.min(S.round, S.rounds) + ' / ' + S.rounds;
    document.getElementById('fastb').textContent = fast ? 'Fast bots: on' : 'Fast bots: off';
    document.getElementById('sndb').textContent = Snd.isOn() ? 'Sound: on' : 'Sound: off';
  }
  function hopTo(id, from, to, dur, cb) {
    var a = tokXY(id, from), b = tokXY(id, to), t0 = null;
    function f(now) {
      if (t0 === null) t0 = now;
      var k = Math.min(1, (now - t0) / dur);
      placeTok(id, a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, Math.sin(Math.PI * k) * 22);
      if (k < 1) requestAnimationFrame(f); else cb();
    }
    requestAnimationFrame(f);
  }
  function syncTokens(cb) {
    var queue = S.players.filter(function (p) { return !p.out && shown[p.id] !== p.pos; }), finished = false, total = 0;
    queue.forEach(function (p) { total += ((p.pos - shown[p.id] + T.length) % T.length) * (p.bot ? 190 : 250); });
    function end() { if (finished) return; finished = true; S.players.forEach(function (p) { shown[p.id] = p.pos; }); cb(); }
    var wd = setTimeout(end, total + 1500);
    function next() {
      if (!queue.length) { clearTimeout(wd); return end(); }
      var p = queue.shift(), steps = (p.pos - shown[p.id] + T.length) % T.length, cur = shown[p.id], dur = fast ? 80 : (p.bot ? 170 : 230);
      if (steps === 0 || steps > 14) { shown[p.id] = p.pos; return next(); }
      (function step() {
        if (finished) return;
        if (cur === p.pos) { shown[p.id] = cur; return next(); }
        var nx = (cur + 1) % T.length;
        hopTo(p.id, cur, nx, dur, function () { cur = nx; shown[p.id] = cur; if (cur === p.pos) Snd.land(); else Snd.hop(); step(); });
      })();
    }
    next();
  }
  function diceAnim(done) {
    var el = document.querySelector('.dice'), dur = fast ? 250 : 850;
    if (!el) return done();
    Snd.dice(dur); el.classList.add('rolling');
    var iv = setInterval(function () { el.textContent = DICE[1 + Math.floor(Math.random() * 6)] + DICE[1 + Math.floor(Math.random() * 6)]; }, 70);
    setTimeout(function () { clearInterval(iv); el.classList.remove('rolling'); el.textContent = DICE[S.dice[0]] + DICE[S.dice[1]]; setTimeout(done, fast ? 0 : 250); }, dur);
  }

  /* ---------- side panel ---------- */
  function turnCard(frozen) {
    var p = K.cur(S), human = !p.bot, t = T[p.pos], ph = S.phase, h = '';
    var dc = (S.phase === 'roll' && !frozen) || !S.dice[0] ? '\uD83C\uDFB2' : DICE[S.dice[0]] + DICE[S.dice[1]];
    h += '<div class="card"><div class="who">' + dot(pc(p.id)) + '<b>' + esc(p.name) + '</b>' + (p.bot ? '<span class="tag">bot</span>' : '') + '<span class="spacer"></span><span class="dice" aria-label="Dice">' + dc + '</span></div>';
    h += '<div class="stats"><span>' + p.cash + '<em>cash</em></span><span class="' + (p.debt ? 'bad' : '') + '">' + p.debt + '<em>debt</em></span><span>' + esc(t.name) + '<em>standing on</em></span></div>';
    if (S.event) h += '<button class="evbtn ' + evClass(S.event.kind) + '" data-act="evt" aria-label="Event details">' + EV_ICON[S.event.kind] + ' ' + esc(S.event.title) + '<small>tap for details</small></button>';
    if (frozen) return h + '</div>';
    if (S.auction) h += '<p class="note">Auction in progress for <b>' + esc(T[S.auction.tile].name) + '</b>.</p>';
    else if (S.trade && S.trade.status === 'pending') h += '<p class="note">Waiting for ' + esc(S.players[S.trade.to].name) + ' to answer a trade\u2026</p>';
    else if (S.trade) h += '<p class="note">Your trade was refused.</p>';
    else if (S.offer && S.offer.status === 'pending') h += '<p class="note">Waiting for ' + esc(S.players[S.offer.to].name) + ' to answer an offer\u2026</p>';
    else if (!human) h += '<p class="note">' + esc(p.name) + ' is playing\u2026</p>';
    else if (S.offer) h += '<p class="note">Decide what to do with your offer.</p>';
    else if (ph === 'roll') h += (S.extra ? '<p class="note"><b>Doubles!</b> Roll again.</p>' : '') + '<div class="actions"><button class="btn primary" data-act="roll" data-autofocus>Roll dice</button></div>';
    else if (ph === 'act') h += (S.extra ? '<p class="note"><b>Doubles!</b> You roll again after this.</p>' : '') + '<div class="actions"><button class="btn primary" data-act="endturn" data-autofocus>' + (S.extra ? 'Continue: roll again' : 'End turn') + '</button></div>';
    else if (ph === 'decide') {
      var pd = S.pending, pt = T[pd.tile];
      if (pd.kind === 'buy') {
        h += '<p><b>' + esc(pt.name) + '</b> is unowned: ' + esc(K.TYPE_LABEL[pt.type]) + ', ' + D[pt.district].name + '. Price <b>' + pt.price + '</b>.</p><p class="note">' + esc(K.rentTable(S, pd.tile)) + '</p>';
        h += '<div class="actions"><button class="btn primary" data-act="buy" data-autofocus>Buy for ' + pt.price + '</button><button class="btn" data-act="decline">Pass</button></div>';
      } else if (pd.kind === 'transport') {
        var ow = S.owner[pd.tile], fee = K.rideFeeFor(S, p);
        h += '<p><b>' + esc(pt.name) + '</b>: ride ' + CFG.rideSteps + ' tiles ahead' + (fee ? ' for <b>' + fee + '</b>' : ' <b>free</b> (you own it)') + '. ' + (ow < 0 ? 'Unowned; owners earn ' + Math.round(CFG.ownerShare * 100) + '% of ride fees.' : (ow === p.id ? '' : 'Owned by ' + esc(S.players[ow].name) + '.')) + '</p>';
        h += '<div class="actions"><button class="btn primary" data-act="ride"' + (p.cash < fee ? ' disabled' : '') + ' data-autofocus>Ride' + (fee ? ' (' + fee + ')' : '') + '</button>' +
          (ow < 0 ? '<button class="btn" data-act="buy"' + (p.cash < pt.price ? ' disabled' : '') + '>Buy for ' + pt.price + '</button>' : '') +
          '<button class="btn" data-act="stay">Stay here</button></div>';
      } else {
        h += (S.dice[0] === S.dice[1] && !S.dbl && S.extra === false ? '<p class="bad"><b>Third double in a row: you were sent to the checkpoint.</b></p>' : '') + '<p><b>Police Checkpoint.</b> Pay the fine of ' + CFG.fine + ', or bribe for ' + CFG.bribe + '. A bribe fails one time in ' + Math.round(1 / CFG.caughtChance) + ', and then you pay ' + CFG.penalty + ' more.</p>';
        h += '<div class="actions"><button class="btn primary" data-act="fine" data-autofocus>Pay fine (' + CFG.fine + ')</button><button class="btn" data-act="bribe">Bribe (' + CFG.bribe + ')</button></div>';
      }
    }
    if (human && (ph === 'roll' || ph === 'act' || ph === 'decide') && !K.blocked(S)) h += '<div class="actions"><button class="btn" data-act="props">Your properties (' + K.ownedIdx(S, p.id).length + ')</button>' + (K.canTrade(S) ? '<button class="btn" data-act="trade">Trade</button>' : '') + '</div>';
    return h + '</div>';
  }
  function playersCard() {
    var rows = S.players.map(function (p) {
      var cnt = K.ownedIdx(S, p.id).length;
      return '<tr class="' + (S.current === p.id && S.phase !== 'over' ? 'cur' : '') + (p.out ? ' out' : '') + '"><td>' + dot(pc(p.id)) + ' ' + esc(p.name) + (p.bot ? '<span class="tag">bot</span>' : '') + '</td><td>' + p.cash + '</td><td class="' + (p.debt ? 'bad' : '') + '">' + (p.debt || '\u2014') + '</td><td>' + cnt + '</td><td>' + K.netWorth(S, p.id) + '</td></tr>';
    }).join('');
    return '<div class="card"><table class="pl"><tr><th>Player</th><th>Cash</th><th>Debt</th><th>Props</th><th>Worth</th></tr>' + rows + '</table></div>';
  }
  function renderPanel(frozen) { document.getElementById('panel').innerHTML = turnCard(frozen) + playersCard(); }

  /* ---------- modals ---------- */
  function tileModal() {
    var t = T[ui.tile], ow = S.owner[ui.tile], h = '<h3>' + tileEmoji(t) + ' ' + esc(t.name) + '</h3><dl class="kv">';
    if (t.district) h += '<dt>District</dt><dd><b style="color:' + D[t.district].color + '">' + D[t.district].name + '</b></dd>';
    if (t.type) h += '<dt>Type</dt><dd>' + esc(K.TYPE_LABEL[t.type]) + '</dd>';
    if (t.price) h += '<dt>Price</dt><dd>' + t.price + '</dd><dt>Owner</dt><dd>' + (ow < 0 ? 'Nobody' : '<b style="color:' + pc(ow) + '">' + esc(S.players[ow].name) + '</b>') + '</dd>';
    if (ow >= 0 && S.level[ui.tile]) h += '<dt>Level</dt><dd>' + S.level[ui.tile] + ' of ' + CFG.maxLevel + ' ' + pips(S.level[ui.tile]) + '</dd>';
    if (S.sealed[ui.tile]) h += '<dt>Status</dt><dd class="bad">Sealed by the city</dd>';
    h += '</dl>';
    if (t.kind === 'prop' || t.kind === 'utility' || t.kind === 'transport') h += '<p>' + esc(K.rentTable(S, ui.tile)) + '</p>';
    if (t.kind === 'go') h += '<p>Pass or land here: the bank pays ' + CFG.goPay + '.</p>';
    if (t.kind === 'rest') h += '<p>Rest stop. Your next round\u2019s bills are waived (one at a time, no stacking).</p>';
    if (t.kind === 'toll') h += '<p>Toll Plaza. Pay ' + CFG.toll + ' to the bank when you land.</p>';
    if (t.kind === 'checkpoint') h += '<p>Pay the fine of ' + CFG.fine + ', or bribe for ' + CFG.bribe + ' with a one in five risk of a ' + CFG.penalty + ' penalty.</p>';
    var si = K.setInfo(S, ui.tile);
    if (si) h += '<p class="note"><b>' + esc(K.setNote(S, ui.tile)) + '</b>' + (ow >= 0 ? ' ' + S.players[ow].name + ' owns ' + si.owned + ' of ' + si.tiles.length + (si.full ? ' (full set: bonus active)' : '') + '.' : '') + '</p>';
    if (t.district) h += '<p class="note"><b>' + D[t.district].name + ':</b> ' + esc(D[t.district].perk) + '</p>';
    return wrapModal('Tile details', h + '<div class="actions"><button class="btn primary" data-act="closeui" data-autofocus>Close</button></div>');
  }

  function evClass(k) { return k === 'calm' ? 'neutral' : (k === 'boom' || k === 'subsidy' ? 'buff' : 'debuff'); }
  function eventBody(ev) {
    var cls = evClass(ev.kind), lab = cls === 'buff' ? 'BUFF' : cls === 'debuff' ? 'DEBUFF' : 'NEUTRAL', h = '<div class="evbig">' + EV_ICON[ev.kind] + '</div>' +
      '<h3 style="text-align:center">' + esc(ev.title) + '</h3><p style="text-align:center;margin:4px 0"><span class="evtag ' + cls + '">' + lab + '</span></p><p>' + esc(ev.text) + '</p>';
    if (ev.district && D[ev.district]) h += '<p><b>Area:</b> <b style="color:' + D[ev.district].color + '">' + D[ev.district].name + '</b></p>';
    if (ev.tile != null && T[ev.tile]) h += '<p><b>Hits:</b> ' + esc(T[ev.tile].name) + '</p>';
    return h;
  }
  function announcePending() { return !!(S && S.event && humanActive() && S.phase === 'roll' && !S.offer && S.round !== ui.evSeen); }
  function announceModal() {
    return wrapModal('New round event', '<p class="note" style="text-align:center;margin:0">Round ' + S.round + ' of ' + S.rounds + '</p>' + eventBody(S.event) + '<div class="actions" style="justify-content:center"><button class="btn primary" data-act="announceok" data-autofocus>Start the round</button></div>');
  }
  function eventModal() {
    return wrapModal('Event details', eventBody(S.event) + '<p class="note">This event stays in force for the rest of round ' + S.round + '.</p><div class="actions"><button class="btn primary" data-act="closeui" data-autofocus>Close</button></div>');
  }
  function districtModal() {
    var d = D[ui.d];
    return wrapModal('District', '<h3 style="color:' + d.color + '">' + d.name + '</h3><p>' + esc(d.perk) + '</p><div class="actions"><button class="btn primary" data-act="closeui" data-autofocus>Close</button></div>');
  }
  function propsModal() {
    var p = K.cur(S), owned = K.ownedIdx(S, p.id), can = S.phase === 'roll' || S.phase === 'act';
    var rows = owned.map(function (i) {
      var t = T[i], up = t.type === 'housing' || t.type === 'market' || t.type === 'mall', lvl = S.level[i];
      return '<div class="pr"><div class="pr-main"><b>' + tileEmoji(t) + ' ' + esc(t.name) + (S.sealed[i] ? ' \uD83D\uDD12' : '') + '</b>' +
        '<div class="note">' + D[t.district].name + ' \u00B7 ' + esc(K.TYPE_LABEL[t.type]) + (up ? ' \u00B7 level ' + lvl + ' of ' + CFG.maxLevel + ' <span style="color:' + pc(p.id) + '">' + pips(lvl) + '</span>' : '') + '</div>' +
        '<div class="note">Value <b>' + K.fullValue(S, i) + '</b> \u00B7 bank pays ' + K.sellValue(S, i) + '</div></div>' +
        '<div class="pr-act">' + (up ? '<button class="btn small" data-act="upgrade" data-arg="' + i + '"' + (K.canBuild(S, i) ? '' : ' disabled') + '>' + (lvl >= CFG.maxLevel ? 'Max level' : (S.sealed[i] ? 'Sealed' : 'Upgrade ' + K.buildCostFor(S, i))) + '</button>' : '') +
        '<button class="btn small" data-act="sell" data-arg="' + i + '"' + (K.canSell(S, i) ? '' : ' disabled') + '>Sell</button></div></div>';
    }).join('');
    if (!rows) rows = '<p class="note">You own nothing yet. Land on something unowned and buy it.</p>';
    return wrapModal('Your properties', '<h3>' + dot(pc(p.id)) + ' ' + esc(p.name) + ': properties</h3><p class="note">Cash <b>' + p.cash + '</b>. Upgrades raise a property\u2019s value, and so what you can sell it for.' + (can ? '' : ' Upgrading and selling open again before you roll or after you move.') + '</p><div class="prlist">' + rows + '</div><div class="actions"><button class="btn primary" data-act="closeui" data-autofocus>Done</button></div>', true);
  }
  function sellModal() {
    var i = ui.tile, t = T[i], p = K.cur(S);
    if (S.owner[i] !== p.id) return propsModal();
    var targets = K.offerTargets(S, i), full = K.fullValue(S, i), lvlcost = full - t.price;
    var h = '<h3>Sell ' + tileEmoji(t) + ' ' + esc(t.name) + '</h3><p class="note">Value ' + full + ' (price ' + t.price + (lvlcost ? ' + ' + lvlcost + ' of upgrades' : '') + ').</p>';
    h += '<div class="opt"><div><b>Sell to the bank</b><div class="note">Instant. The bank pays 60% of the value.</div></div><button class="btn primary" data-act="sellbank" data-arg="' + i + '">+' + K.sellValue(S, i) + '</button></div>';
    if (S.sealed[i]) h += '<p class="note">Sealed properties can only be sold to the bank.</p>';
    else if (!targets.length) h += '<p class="note">No other player to offer it to.</p>';
    else {
      h += '<div class="opt col"><div><b>Offer to a player</b><div class="note">Set your price, then pick who to ask. They can accept or refuse.</div></div>' +
        '<label class="price">Asking price <input type="number" id="askprice" min="1" max="99999" step="1" value="' + full + '"></label><div class="actions">' +
        targets.map(function (q) { return '<button class="btn" data-act="offerto" data-arg="' + q.id + '">' + dot(pc(q.id)) + esc(q.name) + ' <span class="note">(cash ' + q.cash + ')</span></button>'; }).join('') + '</div></div>';
    }
    return wrapModal('Sell', h + '<div class="actions"><button class="btn" data-act="props">Back</button></div>', true);
  }
  function offerBuyerModal() {
    var o = S.offer, from = S.players[o.from], to = S.players[o.to], t = T[o.tile], full = K.fullValue(S, o.tile), ok = to.cash >= o.price;
    var h = '<h3>' + (humans().length > 1 ? 'Pass the device to ' + dot(pc(to.id)) + esc(to.name) + '<br>' : '') + esc(from.name) + ' has offered you a property</h3>' +
      '<dl class="kv"><dt>Property</dt><dd><b>' + tileEmoji(t) + ' ' + esc(t.name) + '</b></dd><dt>District</dt><dd>' + D[t.district].name + ' \u00B7 ' + esc(K.TYPE_LABEL[t.type]) + '</dd>' +
      (K.buildCost(o.tile) ? '<dt>Level</dt><dd>' + S.level[o.tile] + ' of ' + CFG.maxLevel + ' ' + pips(S.level[o.tile]) + '</dd>' : '') +
      '<dt>Value</dt><dd>' + full + '</dd><dt>Asking price</dt><dd><b>' + o.price + '</b> ' + (o.price < full ? '<span class="good">(below value)</span>' : o.price > full ? '<span class="bad">(above value)</span>' : '') + '</dd>' +
      '<dt>Your cash</dt><dd>' + to.cash + '</dd></dl><p class="note">' + esc(K.rentTable(S, o.tile)) + '</p>' + (ok ? '' : '<p class="bad">You cannot afford this.</p>') +
      '<div class="actions"><button class="btn primary" data-act="offeryes"' + (ok ? '' : ' disabled') + ' data-autofocus>Buy for ' + o.price + '</button><button class="btn" data-act="offerno">Refuse</button></div>';
    return wrapModal('Offer', h, true);
  }
  function offerDeclinedModal() {
    var o = S.offer, to = S.players[o.to], t = T[o.tile], targets = K.offerTargets(S, o.tile);
    var h = '<h3>' + esc(to.name) + ' refused</h3><p>Offer for <b>' + esc(t.name) + '</b> at ' + o.price + ' was declined. What now?</p>';
    if (targets.length) h += '<div class="opt col"><div><b>Offer to someone else</b></div><label class="price">Asking price <input type="number" id="askprice" min="1" max="99999" step="1" value="' + o.price + '"></label><div class="actions">' +
      targets.map(function (q) { return '<button class="btn" data-act="offerto" data-arg="' + q.id + '">' + dot(pc(q.id)) + esc(q.name) + ' <span class="note">(cash ' + q.cash + ')</span></button>'; }).join('') + '</div></div>';
    h += '<div class="opt"><div><b>Sell to the bank</b><div class="note">Instant, at 60% of its value.</div></div><button class="btn primary" data-act="sellbank2">+' + K.sellValue(S, o.tile) + '</button></div>';
    h += '<div class="actions"><button class="btn" data-act="keepoffer">Keep the property</button></div>';
    return wrapModal('Offer refused', h, true);
  }
  function wrapModal(label, inner, wide) {
    return '<div class="scrim"><div class="modal' + (wide ? ' wide' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(label) + '">' + inner + '</div></div>';
  }
  function ledgerModal() {
    var p = S.players[S.ledgerFor], earned = 0, lost = 0;
    var rows = p.ledger.map(function (l) { if (l.a > 0) earned += l.a; else lost += -l.a; return '<tr><td>' + esc(l.t) + '</td><td class="' + (l.a > 0 ? 'good' : l.a < 0 ? 'bad' : '') + '">' + sgn(l.a) + '</td></tr>'; }).join('');
    if (!rows) rows = '<tr><td class="note">Nothing happened to your money this turn.</td><td></td></tr>';
    return wrapModal('Turn ledger', '<h3>' + dot(pc(p.id)) + ' ' + esc(p.name) + ': ledger</h3><p class="note">Everything that moved your money since your last turn.</p>' +
      '<table class="ledger">' + rows + '<tr class="total"><td>Earned ' + earned + ' \u00B7 Lost ' + lost + '</td><td class="' + (earned - lost >= 0 ? 'good' : 'bad') + '">' + sgn(earned - lost) + '</td></tr></table>' +
      '<p>Cash now <b>' + p.cash + '</b>' + (p.debt ? ' \u00B7 Debt <b class="bad">' + p.debt + '</b>' : '') + '</p><div class="actions"><button class="btn primary" data-act="closeledger" data-autofocus>Continue</button></div>');
  }
  function roundModal() {
    var cards = S.summary.map(function (r) {
      var lis = r.lines.map(function (l) { return '<li><span>' + esc(l.t) + '</span><b class="' + (l.a > 0 ? 'good' : l.a < 0 ? 'bad' : '') + '">' + sgn(l.a) + '</b></li>'; }).join('');
      return '<div class="rcard"><h4>' + dot(pc(r.id)) + esc(r.name) + '</h4><ul>' + lis + '</ul><p style="margin:6px 0 0">Net <b class="' + (r.net >= 0 ? 'good' : 'bad') + '">' + sgn(r.net) + '</b> \u00B7 Cash <b>' + r.cash + '</b>' + (r.debt ? ' \u00B7 Debt <b class="bad">' + r.debt + '</b>' : '') + '</p></div>';
    }).join('');
    var last = S.round >= S.rounds;
    return wrapModal('Round summary', '<h3>Round ' + S.round + ' complete</h3><p class="note">Output, the bank payment, then tax and bills. Unpaid amounts turn into debt.</p><div class="rcards">' + cards + '</div><div class="actions"><button class="btn primary" data-act="closeround" data-autofocus>' + (last ? 'See the result' : 'Next round') + '</button></div>', true);
  }
  function overModal() {
    var rows = S.scores.map(function (r, k) {
      return '<tr><td>' + (k + 1) + '</td><td>' + dot(pc(r.id)) + ' ' + esc(r.name) + '</td><td style="text-align:right;font-weight:800">' + (r.out ? 'Bankrupt' : r.worth) + '</td></tr>';
    }).join('');
    return wrapModal('Game over', '<h3>\uD83C\uDFC6 ' + esc(S.players[S.winner].name) + ' wins</h3><p class="note">Final net worth: cash plus property value minus debt.</p><table class="ledger">' + rows + '</table>' +
      '<div class="actions"><button class="btn primary" data-act="again" data-autofocus>Play again</button><button class="btn" data-act="tosetup">Change players</button></div>');
  }
  function rulesModal() {
    return wrapModal('Rules', '<h3>How it plays</h3><ul class="rules">' + RULES.map(function (r) { return '<li>' + r + '</li>'; }).join('') + '</ul>' + creditCard() + '<div class="actions"><button class="btn primary" data-act="closeui" data-autofocus>Back to the game</button></div>', true);
  }
  function confirmModal() {
    return wrapModal('New game', '<h3>Leave this game?</h3><p>Your current game will be lost.</p><div class="actions"><button class="btn" data-act="closeui" data-autofocus>Keep playing</button><button class="btn primary" data-act="tosetup">End game</button></div>');
  }

  /* ---------- auction and trade screens ---------- */
  function auctionModal() {
    var a = S.auction, t = T[a.tile], bid = S.players[K.bidderId(S)], min = K.bidMin(a), human = !bid.bot, h = '';
    h += '<h3>Auction: ' + esc(t.name) + '</h3><p class="note">' + D[t.district].name + ' \u00B7 ' + esc(K.TYPE_LABEL[t.type]) + ' \u00B7 list price ' + t.price + '</p>' +
      '<p class="note">' + esc(K.rentTable(S, a.tile)) + '</p>';
    var si = K.setInfo(S, a.tile); if (si) h += '<p class="note">' + esc(K.setNote(S, a.tile)) + '</p>';
    h += '<div class="bidbox">' + (a.bid > 0 ? 'Current bid <b>' + a.bid + '</b> by ' + dot(pc(a.leader)) + '<b>' + esc(S.players[a.leader].name) + '</b>' : 'No bids yet. Opening bid ' + CFG.auctionStart + '.') + '</div>';
    h += '<table class="ledger">' + a.order.map(function (id) {
      var p = S.players[id], st = id === a.leader ? '<b class="good">leading</b>' : a.passed.indexOf(id) >= 0 ? '<span class="note">passed</span>' : id === bid.id ? '<b>bidding now</b>' : 'waiting';
      return '<tr><td>' + dot(pc(id)) + ' ' + esc(p.name) + '</td><td>cash ' + p.cash + '</td><td>' + st + '</td></tr>';
    }).join('') + '</table>';
    if (human) {
      h += '<p><b>' + (humans().length > 1 ? 'Pass the device to ' : '') + dot(pc(bid.id)) + esc(bid.name) + ': your bid</b></p><div class="actions">' +
        [min, min + 20, min + 50, min + 100].map(function (v) { return '<button class="btn" data-act="bid" data-arg="' + v + '"' + (v > bid.cash ? ' disabled' : '') + '>' + v + '</button>'; }).join('') +
        '</div><label class="price" style="margin-top:8px">Your amount <input type="number" id="bidamt" min="' + min + '" max="' + bid.cash + '" step="1" value="' + min + '"><button class="btn primary" data-act="bidcustom">Bid</button></label>' +
        '<div class="actions"><button class="btn" data-act="bidpass">Pass</button></div>';
    } else h += '<p class="note">' + esc(bid.name) + ' is deciding\u2026</p>';
    return wrapModal('Auction', h, true);
  }
  function tileLine(i) { var t = T[i]; return '<b>' + esc(t.name) + '</b> <span class="note">value ' + K.fullValue(S, i) + (S.level[i] ? ', level ' + S.level[i] : '') + '</span>'; }
  function tradeBuilderModal() {
    var tr = ui.tr, p = K.cur(S), others = S.players.filter(function (q) { return !q.out && q.id !== p.id; });
    if (!tr) return '';
    if (tr.to == null || !S.players[tr.to] || S.players[tr.to].out || tr.to === p.id) tr.to = others[0].id;
    var q = S.players[tr.to], mine = K.ownedIdx(S, p.id).filter(function (i) { return !S.sealed[i]; }), theirs = K.ownedIdx(S, q.id).filter(function (i) { return !S.sealed[i]; });
    function col(list, key) {
      if (!list.length) return '<p class="note">No properties to trade.</p>';
      return list.map(function (i) { var on = tr[key].indexOf(i) >= 0; return '<button class="chk' + (on ? ' on' : '') + '" data-act="trtoggle" data-key="' + key + '" data-arg="' + i + '" aria-pressed="' + on + '">' + (on ? '\u2713 ' : '') + tileLine(i) + '</button>'; }).join('');
    }
    function val(list, cash) { return list.reduce(function (a, i) { return a + K.fullValue(S, i); }, 0) + (+cash || 0); }
    var h = '<h3>Trade</h3><p class="note">Pick who to trade with, what you give and what you get. They accept or refuse. Upgrades go with the property.</p><div class="actions">' +
      others.map(function (o) { return '<button class="btn' + (o.id === tr.to ? ' primary' : '') + '" data-act="trto" data-arg="' + o.id + '">' + dot(pc(o.id)) + esc(o.name) + '</button>'; }).join('') + '</div>' +
      '<div class="trcols"><div><h4>You give</h4>' + col(mine, 'give') + '<label class="price">Cash <input type="number" min="0" max="' + p.cash + '" step="1" data-trcash="giveCash" value="' + (tr.giveCash || 0) + '"></label><p class="note">You have ' + p.cash + '</p></div>' +
      '<div><h4>You get</h4>' + col(theirs, 'get') + '<label class="price">Cash <input type="number" min="0" max="' + q.cash + '" step="1" data-trcash="getCash" value="' + (tr.getCash || 0) + '"></label><p class="note">' + esc(q.name) + ' has ' + q.cash + '</p></div></div>' +
      '<p class="note">Value you give: <b>' + val(tr.give, tr.giveCash) + '</b> \u00B7 Value you get: <b>' + val(tr.get, tr.getCash) + '</b></p>' +
      (tr.err ? '<p class="bad">' + esc(tr.err) + '</p>' : '') +
      '<div class="actions"><button class="btn primary" data-act="trsend">Send offer to ' + esc(q.name) + '</button><button class="btn" data-act="trclose">Cancel</button></div>';
    return wrapModal('Trade', h, true);
  }
  function tradeSides(tr) {
    function side(list, cash) { var a = list.map(function (i) { return '<li>' + tileLine(i) + '</li>'; }); if (cash) a.push('<li><b>' + cash + ' cash</b></li>'); return a.length ? '<ul class="tl">' + a.join('') + '</ul>' : '<p class="note">Nothing</p>'; }
    return { give: side(tr.give, tr.giveCash), get: side(tr.get, tr.getCash) };
  }
  function tradeBuyerModal() {
    var tr = S.trade, f = S.players[tr.from], t = S.players[tr.to], sd = tradeSides(tr), ok = t.cash >= tr.getCash;
    var h = '<h3>' + (humans().length > 1 ? 'Pass the device to ' + dot(pc(t.id)) + esc(t.name) + '<br>' : '') + esc(f.name) + ' proposes a trade</h3>' +
      '<div class="trcols"><div><h4>You receive</h4>' + sd.give + '</div><div><h4>You give</h4>' + sd.get + '</div></div><p class="note">Your cash: ' + t.cash + '</p>' + (ok ? '' : '<p class="bad">You cannot afford the cash part.</p>') +
      '<div class="actions"><button class="btn primary" data-act="tryes"' + (ok ? '' : ' disabled') + ' data-autofocus>Accept</button><button class="btn" data-act="trno">Refuse</button></div>';
    return wrapModal('Trade offer', h, true);
  }
  function tradeDeclinedModal() {
    var tr = S.trade, t = S.players[tr.to];
    return wrapModal('Trade refused', '<h3>' + esc(t.name) + ' refused the trade</h3><p>Change the offer and try again, or cancel.</p><div class="actions"><button class="btn primary" data-act="trretry" data-autofocus>Edit and resend</button><button class="btn" data-act="trcancel">Cancel</button></div>');
  }

  function renderModal() {
    var m = '', o = S.offer, tr = S.trade;
    if (S.auction && humanActive()) m = auctionModal();
    else if (tr && tr.status === 'pending' && !S.players[tr.to].bot) m = tradeBuyerModal();
    else if (tr && tr.status === 'declined' && !S.players[tr.from].bot) m = tradeDeclinedModal();
    else if (o && o.status === 'pending' && !S.players[o.to].bot) m = offerBuyerModal();
    else if (o && o.status === 'declined' && !S.players[o.from].bot) m = offerDeclinedModal();
    else if (ui.modal === 'rules') m = rulesModal();
    else if (ui.modal === 'confirm') m = confirmModal();
    else if (ui.modal === 'tile') m = tileModal();
    else if (ui.modal === 'district') m = districtModal();
    else if (ui.modal === 'event' && S.event) m = eventModal();
    else if (announcePending()) m = announceModal();
    else if (ui.modal === 'sell' && humanTurn()) m = sellModal();
    else if (ui.modal === 'props' && humanTurn()) m = propsModal();
    else if (ui.modal === 'trade' && humanTurn()) m = tradeBuilderModal();
    else if (S.phase === 'over') m = overModal();
    else if (S.phase === 'ledger' && !K.cur(S).bot) m = ledgerModal();
    else if (S.phase === 'round' && humanActive()) m = roundModal();
    var el = document.getElementById('modal'), before = el.getAttribute('data-sig'), sig = m.length + ':' + m.slice(0, 80);
    if (before !== sig || true) { el.innerHTML = m; el.setAttribute('data-sig', sig); }
    if (m && before !== sig) { var f = el.querySelector('[data-autofocus]'); if (f) f.focus(); }
  }

  /* ---------- render loop ---------- */
  function finish() {
    renderPanel(false); renderModal();
    requestAnimationFrame(function () { follow(false); });
    schedule();
  }
  function renderGame() {
    if (!document.getElementById('panel')) buildGame();
    layoutBoard(); updateStatic();
    if (busy) return;
    var rolled = !!S.rollNo && S.rollNo !== lastRoll, moving = S.players.some(function (p) { return !p.out && shown[p.id] !== p.pos; });
    if (rolled || moving) {
      busy = true; lastRoll = S.rollNo || 0;
      renderPanel(true);
      var el = document.getElementById('modal'); if (el) el.innerHTML = '';
      requestAnimationFrame(function () { follow(true); });
      var go = function () { syncTokens(function () { busy = false; updateStatic(); finish(); }); };
      if (rolled) diceAnim(go); else go();
    } else finish();
  }
  function render() { if (S) renderGame(); else { document.body.classList.remove('playing'); renderSetup(); } }
  function schedule() {
    clearTimeout(timer);
    if (!S || S.phase === 'over' || busy) return;
    var need = false, o = S.offer;
    if (ui.modal === 'rules' || ui.modal === 'confirm' || ui.modal === 'tile' || ui.modal === 'district' || ui.modal === 'event' || announcePending()) need = false;
    else if (S.auction) need = S.players[K.bidderId(S)].bot;
    else if (S.trade) need = S.trade.status === 'pending' && S.players[S.trade.to].bot;
    else if (o) need = o.status === 'pending' && S.players[o.to].bot;
    else if (S.phase === 'round') need = !humanActive();
    else need = K.cur(S).bot;
    if (!need) return;
    var d = fast ? 60 : (S.phase === 'roll' ? 500 : S.phase === 'decide' || o ? 450 : 350);
    timer = setTimeout(function () { K.botAct(S); after(); }, d);
  }
  function after() { persist(); render(); }

  /* ---------- actions ---------- */
  function newState(ps, rounds) {
    S = K.newGame({ players: ps, rounds: rounds }); ui.modal = null; ui.evSeen = 0; lastRoll = 0; lastFollow = ''; busy = false;
    var cols = PCOL.slice(); for (var i = cols.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = cols[i]; cols[i] = cols[j]; cols[j] = t; }
    S.players.forEach(function (p, k) { p.color = cols[k]; });
  }
  function startGame() {
    var ps = setup.players.map(function (p, i) { return { name: (p.name || '').trim() || ('Player ' + (i + 1)), bot: p.bot }; });
    newState(ps, setup.rounds); saved = null; buildGame(); after();
  }
  function askPrice(def) {
    var el = document.getElementById('askprice'), v = el ? Math.round(+el.value) : def;
    return v >= 1 && v <= 99999 ? v : def;
  }
  function handle(a, arg, key0) {
    var i = arg == null ? null : +arg;
    if (a === 'addp') { if (setup.players.length < 6) { setup.players.push({ name: BOTNAMES[(setup.players.length - 1) % BOTNAMES.length], bot: true }); renderSetup(); } return; }
    if (a === 'rmp') { if (setup.players.length > 2) { setup.players.splice(i, 1); renderSetup(); } return; }
    if (a === 'start') return startGame();
    if (a === 'resume') { S = saved; saved = null; ui.modal = null; ui.evSeen = S.round; lastRoll = S.rollNo || 0; lastFollow = ''; buildGame(); return after(); }
    if (a === 'fast') { fast = !fast; return after(); }
    if (a === 'zin') { if (zi < ZOOMS.length - 1) { zi++; layoutBoard(); lastFollow = ''; requestAnimationFrame(function () { follow(true); }); } return; }
    if (a === 'zout') { if (zi > 0) { zi--; layoutBoard(); lastFollow = ''; requestAnimationFrame(function () { follow(true); }); } return; }
    if (a === 'zfit') { zi = 0; layoutBoard(); return; }
    if (a === 'snd') { Snd.toggle(); document.getElementById('sndb').textContent = Snd.isOn() ? 'Sound: on' : 'Sound: off'; return; }
    if (a === 'evt') { if (S && S.event) { ui.modal = 'event'; clearTimeout(timer); render(); } return; }
    if (a === 'announceok') { ui.evSeen = S.round; ui.modal = null; return after(); }
    if (a === 'rules') { ui.modal = 'rules'; clearTimeout(timer); return render(); }
    if (a === 'newgame') { ui.modal = 'confirm'; clearTimeout(timer); return render(); }
    if (a === 'closeui') { ui.modal = null; return after(); }
    if (a === 'tosetup') { clearTimeout(timer); S = null; ui.modal = null; persist(); saved = readSaved(); return render(); }
    if (a === 'again') { var ps = S.players.map(function (p) { return { name: p.name, bot: p.bot }; }), rounds = S.rounds; newState(ps, rounds); buildGame(); return after(); }
    if (a === 'dist') { ui.modal = 'district'; ui.d = arg; return render(); }
    /* answers from a human buyer, who need not be the player whose turn it is */
    if (S && S.offer && S.offer.status === 'pending' && (a === 'offeryes' || a === 'offerno')) { K.answerOffer(S, a === 'offeryes'); if (a === 'offeryes') ui.modal = null; return after(); }
    if (!S) return;
    if (S.phase === 'over') return;
    /* auction bids come from whoever is bidding, not necessarily the current player */
    if (S.auction && !busy) {
      var bd = S.players[K.bidderId(S)];
      if (bd && !bd.bot) {
        if (a === 'bid') { K.auctionBid(S, +arg); return after(); }
        if (a === 'bidcustom') { var el = document.getElementById('bidamt'), v = el ? Math.round(+el.value) : 0; if (!K.auctionBid(S, v)) { el.style.borderColor = '#d10a0a'; return; } return after(); }
        if (a === 'bidpass') { K.auctionPass(S); return after(); }
      }
      return;
    }
    if (S.trade && S.trade.status === 'pending' && (a === 'tryes' || a === 'trno')) { K.answerTrade(S, a === 'tryes'); if (a === 'tryes') ui.modal = null; return after(); }
    if (S.trade && S.trade.status === 'declined') {
      if (a === 'trretry') { var old = S.trade; ui.tr = { to: old.to, give: old.give.slice(), get: old.get.slice(), giveCash: old.giveCash, getCash: old.getCash }; K.clearTrade(S); ui.modal = 'trade'; return after(); }
      if (a === 'trcancel') { K.clearTrade(S); ui.modal = null; return after(); }
    }
    /* decisions by the seller after a refusal */
    if (S.offer && S.offer.status === 'declined' && !K.cur(S).bot) {
      if (a === 'offerto') { var pr = askPrice(S.offer.price); if (K.offerSale(S, S.offer.tile, i, pr)) ui.modal = null; return after(); }
      if (a === 'sellbank2') { var tl = S.offer.tile; K.clearOffer(S); K.sell(S, tl); ui.modal = 'props'; return after(); }
      if (a === 'keepoffer') { K.clearOffer(S); ui.modal = 'props'; return after(); }
    }
    if (busy || !humanTurn()) return;
    var p = K.cur(S);
    if (a === 'trade') { if (K.canTrade(S)) { ui.tr = { to: null, give: [], get: [], giveCash: 0, getCash: 0 }; ui.modal = 'trade'; render(); } return; }
    if (a === 'trto') { ui.tr.to = i; ui.tr.get = []; ui.tr.err = ''; return render(); }
    if (a === 'trtoggle') { var key = key0, arr = ui.tr[key], ix = arr.indexOf(i); if (ix >= 0) arr.splice(ix, 1); else arr.push(i); ui.tr.err = ''; return render(); }
    if (a === 'trclose') { ui.modal = null; ui.tr = null; return after(); }
    if (a === 'trsend') {
      var tt = ui.tr; if (!K.proposeTrade(S, tt.to, tt.give, tt.giveCash, tt.get, tt.getCash)) { tt.err = 'That trade is not valid. Check the cash amounts and that something is on each side.'; return render(); }
      ui.modal = null; return after();
    }
    if (a === 'props') { ui.modal = 'props'; return render(); }
    if (a === 'upgrade') { K.build(S, i); return after(); }
    if (a === 'sell') { ui.modal = 'sell'; ui.tile = i; return render(); }
    if (a === 'sellbank') { K.sell(S, i); ui.modal = 'props'; return after(); }
    if (a === 'offerto') { var t = ui.tile, pr2 = askPrice(K.fullValue(S, t)); if (K.offerSale(S, t, i, pr2)) ui.modal = null; return after(); }
    if (a === 'roll') K.roll(S);
    else if (a === 'buy') K.buy(S);
    else if (a === 'decline') K.decline(S);
    else if (a === 'ride') K.ride(S);
    else if (a === 'stay') K.stay(S);
    else if (a === 'fine') K.payFine(S);
    else if (a === 'bribe') K.bribe(S);
    else if (a === 'endturn') K.endTurn(S);
    else if (a === 'closeledger') K.closeLedger(S);
    else if (a === 'closeround') K.closeRound(S);
    else return;
    after();
  }
  app.addEventListener('click', function (e) {
    Snd.unlock();
    var tl = e.target.closest ? e.target.closest('.tile') : null;
    if (tl && S && !S.auction) { ui.modal = 'tile'; ui.tile = +tl.getAttribute('data-i'); clearTimeout(timer); return render(); }
    var b = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!b || b.disabled) return;
    var act = b.getAttribute('data-act');
    /* modal buttons that close a ledger or round also work on a bot's turn if a human is waiting */
    if (act === 'closeround' && S && S.phase === 'round') { K.closeRound(S); return after(); }
    if (act === 'closeledger' && S && S.phase === 'ledger') { K.closeLedger(S); return after(); }
    handle(act, b.getAttribute('data-arg'), b.getAttribute('data-key'));
  });
  app.addEventListener('input', function (e) {
    var t = e.target;
    if (t.hasAttribute('data-pname')) setup.players[+t.getAttribute('data-pname')].name = t.value;
    if (t.hasAttribute('data-trcash') && ui.tr) ui.tr[t.getAttribute('data-trcash')] = Math.max(0, Math.round(+t.value) || 0);
  });
  app.addEventListener('change', function (e) {
    var t = e.target;
    if (t.hasAttribute('data-ptype')) setup.players[+t.getAttribute('data-ptype')].bot = t.value === 'b';
    if (t.hasAttribute('data-rounds')) setup.rounds = +t.value;
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && S && (ui.modal === 'tile' || ui.modal === 'district' || ui.modal === 'rules' || ui.modal === 'confirm' || ui.modal === 'event')) { ui.modal = null; after(); }
  });

  /* ---------- boot ---------- */
  function boot(data) {
    var g = data && data.game;
    if (g && g.players && g.phase) { S = g; ui.evSeen = S.round; lastRoll = S.rollNo || 0; buildGame(); after(); return; }
    saved = readSaved(); render();
  }
  document.getElementById('rotoff').addEventListener('click', function () { document.body.classList.add('rot-off'); });
  document.getElementById('rotfs').addEventListener('click', function () {
    try {
      var r = document.documentElement.requestFullscreen ? document.documentElement.requestFullscreen() : null;
      Promise.resolve(r).then(function () { if (screen.orientation && screen.orientation.lock) return screen.orientation.lock('landscape'); }).catch(function () { /* not supported here: rotate by hand */ });
    } catch (e) { /* ignore */ }
  });
  var hot = window.claude && window.claude.hot;
  if (hot && hot.ready) hot.ready(boot); else boot({});
})();
