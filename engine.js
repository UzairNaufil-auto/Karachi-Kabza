/* Karachi Kabza - game engine. Pure logic, no DOM. State is plain JSON. */
(function (root) {
  'use strict';

  /* ---------- Tunable numbers (first economy, adjust freely) ---------- */
  var CFG = {
    startCash: 1500,
    goPay: 200,          // paid when passing or landing on GO
    stipend: 20,         // bank pays every player at the end of each round
    tax: 15,             // fixed tax per round
    billBase: 4,         // utility bill per owned property per round
    billLevel: 3,        // extra bill per building level
    sellRate: 0.6,       // share of value returned when selling to the bank
    lateFee: 0.10,       // added to unpaid dues every round they stay unpaid
    bankruptDebt: 600,   // debt above this with no property = out of the game
    rideFee: 40, rideSteps: 10, ownerShare: 0.8,
    toll: 50,
    auctionStart: 10, auctionStep: 10,   // auction: opening bid and minimum raise
    setRent: 1.5, setBuild: 0.75, setOutput: 1.5,   // full-set bonuses
    doublesMax: 3,       // third double in a row sends you to the Police Checkpoint
    fine: 100, bribe: 30, caughtChance: 0.2, penalty: 300,
    maxLevel: 3,
    rounds: 30,
    outputRate: 0.10,    // factory output per round, share of price
    factoryRent: 0.06,
    perkCount: 5         // properties needed in a district to switch its perk on
  };

  var DISTRICTS = {
    malir:  { name: 'Malir',       color: '#d98c3a', perk: 'Industrial output: own 5+ Malir properties and factories produce 25% more and your bills are halved.' },
    sadar:  { name: 'Sadar',       color: '#2a9d8f', perk: 'Bazaar boost: own 4+ Sadar properties and your Sadar markets charge 25% more rent. Strikes hit it hardest.' },
    buffer: { name: 'Buffer Zone', color: '#8e6bbf', perk: 'Good infrastructure: never hit by load shedding. Prices are inflated for what it earns.' },
    dha:    { name: 'DHA',         color: '#3f7cc4', perk: 'Premium housing: own 4+ DHA properties and your DHA housing and malls charge 30% more rent, but your DHA bills double.' }
  };

  /* index, kind, name, district, type, price */
  var SPEC = [
    [0, 'go', 'GO'],
    [1, 'prop', 'Shah Faisal Colony', 'malir', 'housing', 60],
    [2, 'prop', 'Dawlance Plant', 'malir', 'factory', 100],
    [3, 'utility', 'K-Electric', 'malir', 'power', 150],
    [4, 'prop', 'Coffee&Chai Malir Halt', 'malir', 'coffee', 140],
    [5, 'prop', 'Ghani Glass', 'malir', 'factory', 110],
    [6, 'transport', 'Green Line', 'malir', 'transport', 200],
    [7, 'prop', 'Malir Cantt Apartments', 'malir', 'housing', 90],
    [8, 'prop', 'Malir Halt Bazaar', 'malir', 'market', 80],
    [9, 'rest', 'Port Qasim', 'malir'],
    [10, 'prop', 'Coffee&Chai Model Colony', 'malir', 'coffee', 140],
    [11, 'prop', 'Pakistan Steel Mills', 'malir', 'factory', 140],
    [12, 'prop', 'Lucky Cement', 'malir', 'factory', 160],
    [13, 'prop', 'Bohri Bazaar', 'sadar', 'market', 180],
    [14, 'utility', 'Water Tanker', 'sadar', 'water', 150],
    [15, 'prop', 'Quetta Chaman Hotel Saddar', 'sadar', 'quetta', 100],
    [16, 'prop', 'Zainab Market', 'sadar', 'market', 200],
    [17, 'prop', 'Empress Market', 'sadar', 'market', 220],
    [18, 'transport', 'Cantt Station', 'sadar', 'transport', 200],
    [19, 'prop', 'Rainbow Centre', 'sadar', 'market', 240],
    [20, 'prop', 'Atrium Mall', 'sadar', 'mall', 260],
    [21, 'prop', 'Rex Centre', 'sadar', 'market', 260],
    [22, 'checkpoint', 'Police Checkpoint', 'sadar'],
    [23, 'prop', 'Quetta Chaman Hotel Burns Road', 'sadar', 'quetta', 100],
    [24, 'prop', 'Frere Town Apartments', 'sadar', 'housing', 220],
    [25, 'rest', 'Karachi Port', 'buffer'],
    [26, 'prop', 'Quetta Chaman Hotel 15-A', 'buffer', 'quetta', 100],
    [27, 'prop', 'Haroon Heaven', 'buffer', 'housing', 260],
    [28, 'prop', 'Quetta Chaman Hotel 15-B', 'buffer', 'quetta', 100],
    [29, 'prop', 'Hyderi Bara Market', 'buffer', 'market', 280],
    [30, 'transport', 'City Station', 'buffer', 'transport', 200],
    [31, 'prop', 'Saima Tower', 'buffer', 'housing', 300],
    [32, 'prop', 'Quetta Chaman Hotel 16-A', 'buffer', 'quetta', 100],
    [33, 'prop', 'Madni Mall', 'buffer', 'mall', 320],
    [34, 'toll', 'Toll Plaza', 'buffer'],
    [35, 'prop', 'KDA Central View Apartments', 'buffer', 'housing', 340],
    [36, 'prop', 'Lucky One Mall', 'buffer', 'mall', 380],
    [37, 'prop', 'DHA Phase 2 Housing', 'dha', 'housing', 340],
    [38, 'prop', 'Coffee&Chai Zamzama', 'dha', 'coffee', 180],
    [39, 'prop', 'Bukhari Commercial', 'dha', 'market', 340],
    [40, 'prop', 'DHA Phase 5 Apartments', 'dha', 'housing', 380],
    [41, 'rest', 'Korangi Fish Harbour', 'dha'],
    [42, 'transport', 'Jinnah Airport', 'dha', 'transport', 200],
    [43, 'prop', 'Forum Mall', 'dha', 'mall', 400],
    [44, 'prop', 'Coffee&Chai Phase 8', 'dha', 'coffee', 180],
    [45, 'prop', 'Ocean Mall', 'dha', 'mall', 440],
    [46, 'prop', 'DHA Phase 6 Bungalows', 'dha', 'housing', 480],
    [47, 'prop', 'Dolmen Mall Clifton', 'dha', 'mall', 520]
  ];
  var N = SPEC.length;
  var TILES = SPEC.map(function (r) {
    return { i: r[0], kind: r[1], name: r[2], district: r[3] || null, type: r[4] || null, price: r[5] || 0 };
  });

  var BEH = { housing: 'up', market: 'up', mall: 'up', quetta: 'chain', coffee: 'chain', factory: 'prod' };
  var UP = {
    housing: { rent: 0.09, mult: [1, 2.5, 5, 8], build: 0.6 },
    market:  { rent: 0.10, mult: [1, 2.2, 4, 6.5], build: 0.55 },
    mall:    { rent: 0.12, mult: [1, 2, 3.5, 5], build: 0.7 }
  };
  var CHAIN = { quetta: [10, 25, 55, 100, 160], coffee: [18, 45, 100, 180] };
  var TYPE_LABEL = { housing: 'Housing', market: 'Market', mall: 'Mall', quetta: 'Quetta hotel chain', coffee: 'Coffee&Chai chain', factory: 'Factory', power: 'Utility', water: 'Utility', transport: 'Transport' };

  /* ---------- helpers ---------- */
  function rnd(s) {
    s.rng = (s.rng + 0x6D2B79F5) | 0;
    var t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function ri(s, n) { return Math.floor(rnd(s) * n); }
  function log(s, t) { s.log.push({ r: s.round, t: t }); if (s.log.length > 160) s.log.shift(); }
  function cur(s) { return s.players[s.current]; }
  function active(s) { return s.players.filter(function (p) { return !p.out; }); }
  function ownedIdx(s, pid) { var o = []; for (var i = 0; i < N; i++) if (s.owner[i] === pid) o.push(i); return o; }
  function countType(s, pid, type) { var c = 0; for (var i = 0; i < N; i++) if (s.owner[i] === pid && TILES[i].type === type) c++; return c; }
  function countKind(s, pid, kind) { var c = 0; for (var i = 0; i < N; i++) if (s.owner[i] === pid && TILES[i].kind === kind) c++; return c; }
  function blocked(s) { return !!(s.offer || s.auction || s.trade); }
  /* sets: every property of one type inside one district (needs 2 or more) */
  var SETS = {}, SETOF = {};
  TILES.forEach(function (t) { if (t.kind !== 'prop') return; var k = t.district + ':' + t.type; (SETS[k] = SETS[k] || []).push(t.i); });
  Object.keys(SETS).forEach(function (k) { if (SETS[k].length < 2) delete SETS[k]; else SETS[k].forEach(function (i) { SETOF[i] = k; }); });
  function setOwned(s, pid, i, own) {
    var k = SETOF[i]; if (!k) return false; own = own || s.owner;
    return SETS[k].every(function (j) { return own[j] === pid; });
  }
  function hasSet(s, i) {
    var ow = s.owner[i]; if (ow < 0 || !SETOF[i]) return false;
    return SETS[SETOF[i]].every(function (j) { return s.owner[j] === ow && !s.sealed[j]; });
  }
  function setInfo(s, i) {
    var k = SETOF[i]; if (!k) return null; var parts = k.split(':'), ow = s.owner[i];
    return { key: k, name: DISTRICTS[parts[0]].name + ' ' + TYPE_LABEL[parts[1]].toLowerCase(), tiles: SETS[k].slice(), owned: ow < 0 ? 0 : SETS[k].filter(function (j) { return s.owner[j] === ow; }).length, full: hasSet(s, i) };
  }
  function distCount(s, pid, d) { var c = 0; for (var i = 0; i < N; i++) if (s.owner[i] === pid && TILES[i].kind === 'prop' && TILES[i].district === d) c++; return c; }
  function perkOn(s, pid, d) {
    var need = d === 'sadar' || d === 'dha' ? 4 : CFG.perkCount;
    if (d === 'buffer') return true;
    return distCount(s, pid, d) >= need;
  }
  function buildCost(i) { var u = UP[TILES[i].type]; return u ? Math.round(TILES[i].price * u.build) : 0; }
  function buildCostFor(s, i) { return hasSet(s, i) ? Math.round(buildCost(i) * CFG.setBuild) : buildCost(i); }
  function fullValue(s, i) { return TILES[i].price + s.level[i] * buildCost(i); }   // price plus money put into upgrades
  function sellValue(s, i) { return Math.round(CFG.sellRate * fullValue(s, i)); }       // what the bank pays
  function netWorth(s, pid) {
    var p = s.players[pid], w = p.cash - p.debt;
    for (var i = 0; i < N; i++) if (s.owner[i] === pid) w += TILES[i].price + s.level[i] * buildCost(i);
    return w;
  }

  /* ---------- money ---------- */
  function gain(p, amt, text, toRound) {
    amt = Math.round(amt); if (amt <= 0) return;
    p.cash += amt; (toRound ? p.roundLines : p.ledger).push({ t: text, a: amt });
  }
  function charge(s, p, amt, text, opt) {
    opt = opt || {}; amt = Math.round(amt); if (amt <= 0) return 0;
    var paid = Math.min(p.cash, amt); p.cash -= paid;
    var short = amt - paid; if (short > 0) p.debt += short;
    (opt.round ? p.roundLines : p.ledger).push({ t: text + (short > 0 ? ' (' + short + ' unpaid, added to debt)' : ''), a: -amt });
    if (opt.to && paid > 0) { opt.to.cash += paid; opt.to.ledger.push({ t: 'Received from ' + p.name + ': ' + text, a: paid }); }
    return paid;
  }

  /* ---------- rent ---------- */
  function chainCount(s, pid, type) { return countType(s, pid, type); }
  function rentFor(s, i) {
    var t = TILES[i], ow = s.owner[i];
    if (ow < 0) return { amt: 0, why: 'unowned' };
    if (s.sealed[i]) return { amt: 0, why: 'sealed by the city' };
    var e = s.event;
    if (e) {
      if (e.kind === 'outage' && e.district === t.district) return { amt: 0, why: 'load shedding' };
      if (e.kind === 'strike' && e.district === t.district && (t.type === 'market' || t.type === 'mall')) return { amt: 0, why: 'strike' };
      if (e.kind === 'fire' && e.tile === i) return { amt: 0, why: 'fire damage' };
    }
    var amt = 0, b = BEH[t.type];
    if (t.kind === 'utility') amt = (s.dice[0] + s.dice[1]) * (countKind(s, ow, 'utility') >= 2 ? 10 : 4);
    else if (b === 'chain') { var c = chainCount(s, ow, t.type); amt = CHAIN[t.type][Math.min(c, CHAIN[t.type].length) - 1]; }
    else if (b === 'prod') amt = t.price * CFG.factoryRent;
    else if (b === 'up') { var u = UP[t.type]; amt = t.price * u.rent * u.mult[s.level[i]]; }
    if (t.type === 'market' && t.district === 'sadar' && perkOn(s, ow, 'sadar')) amt *= 1.25;
    if ((t.type === 'housing' || t.type === 'mall') && t.district === 'dha' && perkOn(s, ow, 'dha')) amt *= 1.3;
    if (e && e.kind === 'boom' && e.district === t.district) amt *= 1.25;
    if (hasSet(s, i)) amt *= CFG.setRent;
    return { amt: Math.round(amt), why: '' };
  }
  /* rent table text for the info card */
  function rentTable(s, i) {
    var t = TILES[i], b = BEH[t.type];
    if (t.kind === 'utility') return 'Rent: dice roll x4 (x10 if you own both utilities)';
    if (t.kind === 'transport') return 'Ride ' + CFG.rideSteps + ' tiles ahead for ' + CFG.rideFee + ' (' + Math.round(CFG.ownerShare * 100) + '% to the owner). Owner rides free.';
    if (b === 'chain') return 'Rent by branches owned (any district): ' + CHAIN[t.type].map(function (v, k) { return (k + 1) + '=' + v; }).join(', ');
    if (b === 'prod') return 'Pays its owner ' + Math.round(t.price * CFG.outputRate) + ' from the bank every round. Visitors pay ' + Math.round(t.price * CFG.factoryRent) + '. Stops in a power cut.';
    if (b === 'up') { var u = UP[t.type]; return 'Rent by level 0-3: ' + u.mult.map(function (m) { return Math.round(t.price * u.rent * m); }).join(', ') + '. Build cost ' + buildCost(i) + ' per level.'; }
    return '';
  }
  function setNote(s, i) {
    var si = setInfo(s, i); if (!si) return '';
    return 'Set: own all ' + si.tiles.length + ' ' + si.name + (si.tiles.length > 1 ? ' properties' : '') + ' for rent x' + CFG.setRent + ', upgrades ' + Math.round((1 - CFG.setBuild) * 100) + '% cheaper' + (BEH[TILES[i].type] === 'prod' ? ', output x' + CFG.setOutput : '') + '.';
  }

  /* ---------- game setup ---------- */
  function newGame(opts) {
    var s = {
      players: opts.players.map(function (p, i) {
        return { id: i, name: p.name || ('Player ' + (i + 1)), bot: !!p.bot, cash: CFG.startCash, pos: 0, debt: 0, missed: 0, out: false, skipBill: false, ledger: [], roundLines: [], laps: 0 };
      }),
      owner: [], level: [], sealed: [],
      round: 0, rounds: opts.rounds || CFG.rounds, current: 0, phase: 'roll', pending: null,
      dice: [0, 0], event: null, log: [], rng: (opts.seed == null ? (Date.now() & 0x7fffffff) : opts.seed) | 0,
      ledgerFor: null, summary: null, winner: null, scores: null, offer: null, auction: null, trade: null, dbl: 0, extra: false
    };
    for (var i = 0; i < N; i++) { s.owner.push(-1); s.level.push(0); s.sealed.push(false); }
    log(s, 'Karachi Kabza begins. ' + s.rounds + ' rounds.');
    startRound(s);
    return s;
  }

  /* ---------- rounds and events ---------- */
  var EVENTS = [
    ['calm', 2], ['outage', 4], ['flood', 2], ['strike', 2], ['fire', 1], ['boom', 2], ['fuel', 1], ['subsidy', 1]
  ];
  function pickDistrict(s, exclude) {
    var all = ['malir', 'sadar', 'buffer', 'dha'].filter(function (d) { return d !== exclude; });
    return all[ri(s, all.length)];
  }
  function drawEvent(s) {
    var total = 0; EVENTS.forEach(function (e) { total += e[1]; });
    var r = rnd(s) * total, kind = 'calm';
    for (var k = 0; k < EVENTS.length; k++) { r -= EVENTS[k][1]; if (r <= 0) { kind = EVENTS[k][0]; break; } }
    var ev = { kind: kind };
    if (kind === 'calm') { ev.title = 'Calm round'; ev.text = 'No trouble in the city this round.'; }
    if (kind === 'outage') { ev.district = pickDistrict(s, 'buffer'); ev.title = 'Load shedding in ' + DISTRICTS[ev.district].name; ev.text = 'No rent is collected and factories produce nothing there this round.'; }
    if (kind === 'flood') { ev.district = pickDistrict(s); ev.title = 'Monsoon flooding in ' + DISTRICTS[ev.district].name; ev.text = 'Owners there pay repairs at the end of the round.'; }
    if (kind === 'strike') { ev.district = pickDistrict(s); ev.title = 'Strike in ' + DISTRICTS[ev.district].name; ev.text = 'Markets and malls there collect no rent this round.'; }
    if (kind === 'boom') { ev.district = pickDistrict(s); ev.title = 'Property boom in ' + DISTRICTS[ev.district].name; ev.text = 'Rents there are 25% higher this round.'; }
    if (kind === 'fire') {
      var malls = []; for (var i = 0; i < N; i++) if (TILES[i].type === 'mall') malls.push(i);
      ev.tile = malls[ri(s, malls.length)]; ev.district = TILES[ev.tile].district;
      ev.title = 'Fire at ' + TILES[ev.tile].name; ev.text = 'It collects no rent this round and its owner pays for repairs.';
    }
    if (kind === 'fuel') { ev.title = 'Fuel price hike'; ev.text = 'Ride fees and tolls are doubled this round.'; }
    if (kind === 'subsidy') { ev.title = 'Bank subsidy'; ev.text = 'The bank pays double the usual round payment.'; }
    s.event = ev;
    log(s, 'Round ' + s.round + ' event: ' + ev.title + '.');
  }
  function startRound(s) {
    s.round++;
    drawEvent(s);
    s.current = s.players.findIndex(function (p) { return !p.out; });
    s.phase = 'roll'; s.pending = null;
  }

  /* ---------- turn actions ---------- */
  function roll(s) {
    if (s.phase !== 'roll' || blocked(s)) return false;
    var p = cur(s);
    s.dice = [1 + ri(s, 6), 1 + ri(s, 6)];
    s.rollNo = (s.rollNo || 0) + 1;
    var dbl = s.dice[0] === s.dice[1];
    log(s, p.name + ' rolled ' + s.dice[0] + ' + ' + s.dice[1] + (dbl ? ' (doubles)' : '') + '.');
    s.extra = false;
    if (dbl) {
      s.dbl = (s.dbl || 0) + 1;
      if (s.dbl >= CFG.doublesMax) {
        var ck = TILES.filter(function (t) { return t.kind === 'checkpoint'; })[0].i;
        p.pos = ck; s.dbl = 0; s.pending = { kind: 'checkpoint' }; s.phase = 'decide';
        p.ledger.push({ t: 'Third double in a row: sent to the Police Checkpoint', a: 0 });
        log(s, p.name + ' rolled a third double and was sent to the checkpoint.');
        return true;
      }
      s.extra = true;
    }
    moveBy(s, p, s.dice[0] + s.dice[1]);
    return true;
  }
  function moveBy(s, p, n) {
    var old = p.pos; p.pos = (old + n) % N;
    if (old + n >= N) { p.laps++; gain(p, CFG.goPay, 'Passed GO: bank pays you'); log(s, p.name + ' passed GO (+' + CFG.goPay + ').'); }
    land(s, p);
  }
  function land(s, p) {
    var t = TILES[p.pos]; s.pending = null; s.phase = 'act';
    var fuel = s.event && s.event.kind === 'fuel' ? 2 : 1;
    if (t.kind === 'go') { log(s, p.name + ' is at GO.'); }
    else if (t.kind === 'prop' || t.kind === 'utility') {
      var ow = s.owner[p.pos];
      if (ow < 0) { if (p.cash >= t.price) { s.pending = { kind: 'buy', tile: p.pos }; s.phase = 'decide'; } else { log(s, p.name + ' cannot afford ' + t.name + '.'); startAuction(s, p.pos); } }
      else if (ow !== p.id) {
        var r = rentFor(s, p.pos);
        if (r.amt > 0) {
          var o = s.players[ow];
          charge(s, p, r.amt, 'Rent at ' + t.name, { to: o });
          log(s, p.name + ' paid ' + r.amt + ' rent to ' + o.name + ' at ' + t.name + '.');
        } else {
          p.ledger.push({ t: 'No rent at ' + t.name + ' (' + r.why + ')', a: 0 });
          log(s, 'No rent at ' + t.name + ': ' + r.why + '.');
        }
      }
    }
    else if (t.kind === 'transport') {
      s.pending = { kind: 'transport', tile: p.pos }; s.phase = 'decide';
    }
    else if (t.kind === 'rest') {
      p.skipBill = true;
      p.ledger.push({ t: 'Rest at ' + t.name + ': next round\'s bills are waived', a: 0 });
      log(s, p.name + ' rests at ' + t.name + ' and skips the next bill.');
    }
    else if (t.kind === 'checkpoint') { s.pending = { kind: 'checkpoint' }; s.phase = 'decide'; }
    else if (t.kind === 'toll') {
      charge(s, p, CFG.toll * fuel, 'Toll Plaza fee');
      log(s, p.name + ' paid the toll.');
    }
  }
  function buy(s) {
    var p = cur(s), pd = s.pending; if (blocked(s) || !pd || (pd.kind !== 'buy' && pd.kind !== 'transport')) return false;
    var t = TILES[pd.tile]; if (s.owner[pd.tile] >= 0 || p.cash < t.price) return false;
    p.cash -= t.price; s.owner[pd.tile] = p.id;
    p.ledger.push({ t: 'Bought ' + t.name, a: -t.price });
    log(s, p.name + ' bought ' + t.name + ' for ' + t.price + '.');
    if (pd.kind === 'buy') { s.pending = null; s.phase = 'act'; }
    return true;
  }
  function decline(s) {
    if (blocked(s) || !s.pending || s.pending.kind !== 'buy') return false;
    var tl = s.pending.tile; s.pending = null; s.phase = 'act';
    log(s, cur(s).name + ' passed on ' + TILES[tl].name + '. It goes to auction.');
    startAuction(s, tl); return true;
  }
  function stay(s) {
    if (blocked(s) || !s.pending || s.pending.kind !== 'transport') return false;
    s.pending = null; s.phase = 'act'; return true;
  }
  function rideFeeFor(s, p) {
    var pd = s.pending; if (!pd) return 0;
    var ow = s.owner[pd.tile]; if (ow === p.id) return 0;
    return CFG.rideFee * (s.event && s.event.kind === 'fuel' ? 2 : 1);
  }
  function ride(s) {
    var p = cur(s), pd = s.pending; if (blocked(s) || !pd || pd.kind !== 'transport') return false;
    var t = TILES[pd.tile], ow = s.owner[pd.tile], fee = rideFeeFor(s, p);
    if (fee > 0) {
      if (p.cash < fee) return false;
      var paid = charge(s, p, fee, 'Ride from ' + t.name);
      if (ow >= 0 && ow !== p.id) {
        var share = Math.round(paid * CFG.ownerShare), o = s.players[ow];
        o.cash += share; o.ledger.push({ t: 'Ride fee from ' + p.name + ' at ' + t.name, a: share });
      }
    }
    log(s, p.name + ' rode ' + CFG.rideSteps + ' tiles ahead from ' + t.name + '.');
    s.pending = null;
    moveBy(s, p, CFG.rideSteps);
    return true;
  }
  function payFine(s) {
    var p = cur(s); if (blocked(s) || !s.pending || s.pending.kind !== 'checkpoint') return false;
    charge(s, p, CFG.fine, 'Official fine at the checkpoint');
    log(s, p.name + ' paid the official fine.');
    s.pending = null; s.phase = 'act'; return true;
  }
  function bribe(s) {
    var p = cur(s); if (blocked(s) || !s.pending || s.pending.kind !== 'checkpoint') return false;
    charge(s, p, CFG.bribe, 'Bribe at the checkpoint');
    if (rnd(s) < CFG.caughtChance) {
      charge(s, p, CFG.penalty, 'Caught bribing: heavy penalty');
      log(s, p.name + ' was caught bribing and paid ' + CFG.penalty + '!');
    } else log(s, p.name + ' bribed their way through.');
    s.pending = null; s.phase = 'act'; return true;
  }
  function canBuild(s, i) {
    var p = cur(s), t = TILES[i];
    return !blocked(s) && !!UP[t.type] && s.owner[i] === p.id && !s.sealed[i] && s.level[i] < CFG.maxLevel &&
      p.cash >= buildCostFor(s, i) && (s.phase === 'roll' || s.phase === 'act');
  }
  function build(s, i) {
    if (!canBuild(s, i)) return false;
    var p = cur(s), c = buildCostFor(s, i); p.cash -= c; s.level[i]++;
    p.ledger.push({ t: 'Built level ' + s.level[i] + ' at ' + TILES[i].name, a: -c });
    log(s, p.name + ' built level ' + s.level[i] + ' at ' + TILES[i].name + '.');
    return true;
  }
  function canSell(s, i) { return !blocked(s) && s.owner[i] === s.current && (s.phase === 'roll' || s.phase === 'act'); }
  function sell(s, i) {
    if (!canSell(s, i)) return false;
    var p = cur(s), v = sellValue(s, i);
    gain(p, v, 'Sold ' + TILES[i].name + ' to the bank');
    s.owner[i] = -1; s.level[i] = 0; s.sealed[i] = false;
    log(s, p.name + ' sold ' + TILES[i].name + '.');
    return true;
  }
  /* ---------- selling to another player ---------- */
  function canOffer(s, i) { return canSell(s, i) && !s.sealed[i] && active(s).length > 1; }
  function offerTargets(s, i) {
    var tried = s.offer ? s.offer.tried : [];
    return s.players.filter(function (p) { return !p.out && p.id !== s.current && tried.indexOf(p.id) < 0; });
  }
  /* seller (current player) asks buyer to buy tile i for price; the buyer then answers */
  function offerSale(s, i, buyerId, price) {
    if (s.offer && s.offer.status !== 'declined') return false;
    var tried = s.offer ? s.offer.tried.slice() : [];
    s.offer = null;
    if (!canOffer(s, i)) return false;
    var b = s.players[buyerId]; if (!b || b.out || buyerId === s.current || tried.indexOf(buyerId) >= 0) return false;
    price = Math.round(price); if (!(price >= 1 && price <= 99999)) return false;
    tried.push(buyerId);
    s.offer = { from: s.current, to: buyerId, tile: i, price: price, tried: tried, status: 'pending' };
    log(s, cur(s).name + ' offered ' + TILES[i].name + ' to ' + b.name + ' for ' + price + '.');
    return true;
  }
  function answerOffer(s, accept) {
    var o = s.offer; if (!o || o.status !== 'pending') return false;
    var sel = s.players[o.from], buy = s.players[o.to], t = TILES[o.tile];
    if (accept) {
      if (buy.cash < o.price || s.owner[o.tile] !== o.from || s.sealed[o.tile]) return false;
      buy.cash -= o.price; sel.cash += o.price; s.owner[o.tile] = buy.id;
      sel.ledger.push({ t: 'Sold ' + t.name + ' to ' + buy.name, a: o.price });
      buy.ledger.push({ t: 'Bought ' + t.name + ' from ' + sel.name, a: -o.price });
      log(s, buy.name + ' bought ' + t.name + ' from ' + sel.name + ' for ' + o.price + '.');
      s.offer = null; return true;
    }
    o.status = 'declined';
    log(s, buy.name + ' refused to buy ' + t.name + '.');
    return true;
  }
  function clearOffer(s) { s.offer = null; return true; }
  function botAnswer(s) {
    var o = s.offer, b = s.players[o.to], limit = Math.round(1.1 * fullValue(s, o.tile));
    answerOffer(s, o.price <= limit && b.cash - o.price >= reserve(s, b));
  }


  /* ---------- auctions ---------- */
  function bidMin(a) { return a.bid > 0 ? a.bid + CFG.auctionStep : CFG.auctionStart; }
  function bidderId(s) { var a = s.auction; return a && a.idx >= 0 ? a.order[a.idx] : -1; }
  function startAuction(s, tile) {
    var order = [], n = s.players.length;
    for (var k = 1; k <= n; k++) { var i = (s.current + k) % n; if (!s.players[i].out) order.push(i); }
    s.auction = { tile: tile, bid: 0, leader: -1, order: order, idx: -1, passed: [] };
    log(s, 'Auction opened for ' + TILES[tile].name + '.');
    auctionNext(s);
  }
  function auctionNext(s) {
    var a = s.auction, min = bidMin(a);
    a.order.forEach(function (id) { if (a.passed.indexOf(id) < 0 && id !== a.leader && s.players[id].cash < min) a.passed.push(id); });
    var rest = a.order.filter(function (id) { return a.passed.indexOf(id) < 0 && id !== a.leader; });
    if (!rest.length) return auctionEnd(s);
    var n = a.order.length, k = a.idx;
    for (var c = 0; c < n; c++) { k = (k + 1) % n; var id = a.order[k]; if (a.passed.indexOf(id) < 0 && id !== a.leader) { a.idx = k; return; } }
  }
  function auctionBid(s, amount) {
    var a = s.auction; if (!a) return false;
    var p = s.players[bidderId(s)]; amount = Math.round(amount);
    if (!p || !(amount >= bidMin(a)) || amount > p.cash || amount > 99999) return false;
    a.bid = amount; a.leader = p.id;
    log(s, p.name + ' bid ' + amount + ' for ' + TILES[a.tile].name + '.');
    auctionNext(s); return true;
  }
  function auctionPass(s) {
    var a = s.auction; if (!a) return false;
    var p = s.players[bidderId(s)]; if (!p) return false;
    a.passed.push(p.id); log(s, p.name + ' passed.');
    auctionNext(s); return true;
  }
  function auctionEnd(s) {
    var a = s.auction, t = TILES[a.tile];
    if (a.leader >= 0 && a.bid > 0) {
      var w = s.players[a.leader]; w.cash -= a.bid; s.owner[a.tile] = w.id; s.level[a.tile] = 0; s.sealed[a.tile] = false;
      w.ledger.push({ t: 'Won the auction for ' + t.name, a: -a.bid });
      log(s, w.name + ' won ' + t.name + ' at auction for ' + a.bid + '.');
    } else log(s, 'Nobody bid on ' + t.name + '. It stays unowned.');
    s.auction = null;
  }
  function wouldComplete(s, pid, i) {
    var k = SETOF[i]; if (!k) return false;
    return SETS[k].every(function (j) { return j === i || s.owner[j] === pid; });
  }
  function auctionBot(s) {
    var a = s.auction, p = s.players[bidderId(s)], t = TILES[a.tile];
    var limit = Math.round(t.price * (wouldComplete(s, p.id, a.tile) ? 1.3 : 0.95));
    var max = Math.min(limit, p.cash - reserve(s, p)), min = bidMin(a);
    if (min > max || (a.bid > 0 && rnd(s) < 0.12)) { auctionPass(s); return; }
    var amt;
    if (a.bid === 0) amt = Math.round(max * (0.3 + 0.3 * rnd(s)) / 10) * 10;
    else amt = a.bid + Math.max(CFG.auctionStep, Math.round(t.price * 0.08 / 10) * 10);
    amt = Math.min(max, Math.max(min, amt));
    if (!auctionBid(s, amt)) auctionPass(s);
  }

  /* ---------- trades between players ---------- */
  function canTrade(s) { return !blocked(s) && (s.phase === 'roll' || s.phase === 'act') && active(s).length > 1; }
  function tradeOk(s, tr, checkCash) {
    var f = s.players[tr.from], t = s.players[tr.to];
    if (!f || !t || f.out || t.out || tr.from === tr.to) return false;
    var seen = {}, ok = true;
    tr.give.forEach(function (i) { if (seen[i] || s.owner[i] !== tr.from || s.sealed[i]) ok = false; seen[i] = 1; });
    tr.get.forEach(function (i) { if (seen[i] || s.owner[i] !== tr.to || s.sealed[i]) ok = false; seen[i] = 1; });
    if (!ok) return false;
    if (!(tr.giveCash >= 0 && tr.getCash >= 0) || tr.giveCash > 99999 || tr.getCash > 99999) return false;
    if (tr.give.length + tr.get.length + tr.giveCash + tr.getCash === 0) return false;
    if (checkCash && (f.cash < tr.giveCash || t.cash < tr.getCash)) return false;
    return true;
  }
  function proposeTrade(s, toId, give, giveCash, get, getCash) {
    if (s.trade && s.trade.status !== 'declined') return false;
    s.trade = null;
    if (!canTrade(s)) return false;
    var tr = { from: s.current, to: toId, give: (give || []).map(Number), giveCash: Math.round(giveCash || 0), get: (get || []).map(Number), getCash: Math.round(getCash || 0), status: 'pending' };
    if (!tradeOk(s, tr, false) || s.players[s.current].cash < tr.giveCash) return false;
    s.trade = tr;
    log(s, cur(s).name + ' proposed a trade to ' + s.players[toId].name + '.');
    return true;
  }
  function answerTrade(s, accept) {
    var tr = s.trade; if (!tr || tr.status !== 'pending') return false;
    var f = s.players[tr.from], t = s.players[tr.to];
    if (accept) {
      if (!tradeOk(s, tr, true)) return false;
      tr.give.forEach(function (i) { s.owner[i] = tr.to; });
      tr.get.forEach(function (i) { s.owner[i] = tr.from; });
      f.cash += tr.getCash - tr.giveCash; t.cash += tr.giveCash - tr.getCash;
      var gn = tr.give.map(function (i) { return TILES[i].name; }), rn = tr.get.map(function (i) { return TILES[i].name; });
      var lf = 'Trade with ' + t.name + ': gave ' + (gn.concat(tr.giveCash ? [tr.giveCash + ' cash'] : []).join(', ') || 'nothing') + '; got ' + (rn.concat(tr.getCash ? [tr.getCash + ' cash'] : []).join(', ') || 'nothing');
      var lt = 'Trade with ' + f.name + ': gave ' + (rn.concat(tr.getCash ? [tr.getCash + ' cash'] : []).join(', ') || 'nothing') + '; got ' + (gn.concat(tr.giveCash ? [tr.giveCash + ' cash'] : []).join(', ') || 'nothing');
      f.ledger.push({ t: lf, a: tr.getCash - tr.giveCash }); t.ledger.push({ t: lt, a: tr.giveCash - tr.getCash });
      log(s, f.name + ' and ' + t.name + ' completed a trade.');
      s.trade = null; return true;
    }
    tr.status = 'declined'; log(s, t.name + ' refused the trade.'); return true;
  }
  function clearTrade(s) { s.trade = null; return true; }
  function assetScore(s, own, pid) {
    var sc = 0;
    for (var i = 0; i < N; i++) if (own[i] === pid) sc += fullValue(s, i) * (setOwned(s, pid, i, own) ? 1.4 : 1);
    return sc;
  }
  function botAnswerTrade(s) {
    var tr = s.trade, b = s.players[tr.to], f = s.players[tr.from];
    var after = s.owner.slice();
    tr.give.forEach(function (i) { after[i] = tr.to; }); tr.get.forEach(function (i) { after[i] = tr.from; });
    var bd = assetScore(s, after, tr.to) - assetScore(s, s.owner, tr.to) + (tr.giveCash - tr.getCash);
    var fd = assetScore(s, after, tr.from) - assetScore(s, s.owner, tr.from) + (tr.getCash - tr.giveCash);
    var cashAfter = b.cash + tr.giveCash - tr.getCash;
    answerTrade(s, bd >= 10 && bd >= 0.5 * fd && cashAfter >= reserve(s, b));
  }

  function endTurn(s) {
    if (s.phase !== 'act' || blocked(s)) return false;
    if (s.extra) { s.extra = false; s.phase = 'roll'; return true; }
    s.ledgerFor = s.current; s.phase = 'ledger'; return true;
  }
  function closeLedger(s) {
    if (s.phase !== 'ledger') return false;
    var p = cur(s); p.ledger = []; s.ledgerFor = null; s.dbl = 0; s.extra = false;
    if (active(s).length <= 1) { gameOver(s); return true; }
    var n = s.players.length, i = s.current, wrapped = false;
    for (var k = 0; k < n; k++) { i = (i + 1) % n; if (i <= s.current) wrapped = true; if (!s.players[i].out) break; }
    if (wrapped) { endRound(s); s.phase = 'round'; }
    else { s.current = i; s.phase = 'roll'; }
    return true;
  }

  /* ---------- end of round: output, stipend, bills, debt ---------- */
  function endRound(s) {
    var e = s.event, sum = [];
    s.players.forEach(function (p) {
      if (p.out) return;
      p.roundLines = [];
      var startCash = p.cash;
      // factory output
      var mult = perkOn(s, p.id, 'malir') ? 1.25 : 1;
      ownedIdx(s, p.id).forEach(function (i) {
        var t = TILES[i]; if (t.type !== 'factory') return;
        if (s.sealed[i]) { p.roundLines.push({ t: t.name + ' is sealed: no output', a: 0 }); return; }
        if (e && e.kind === 'outage' && e.district === t.district) { p.roundLines.push({ t: t.name + ': no output (load shedding)', a: 0 }); return; }
        gain(p, t.price * CFG.outputRate * mult * (hasSet(s, i) ? CFG.setOutput : 1), 'Output from ' + t.name + (hasSet(s, i) ? ' (full set)' : ''), true);
      });
      gain(p, CFG.stipend * (e && e.kind === 'subsidy' ? 2 : 1), 'Bank round payment', true);
      // event repairs
      if (e && e.kind === 'flood') {
        ownedIdx(s, p.id).forEach(function (i) {
          var t = TILES[i]; if (t.kind !== 'prop' || t.district !== e.district) return;
          charge(s, p, 8 + 4 * s.level[i], 'Flood repairs at ' + t.name, { round: true });
        });
      }
      if (e && e.kind === 'fire' && s.owner[e.tile] === p.id) charge(s, p, Math.round(TILES[e.tile].price * 0.1), 'Fire repairs at ' + TILES[e.tile].name, { round: true });
      // bills
      var due = 0;
      if (p.skipBill) { p.skipBill = false; p.roundLines.push({ t: 'Bills waived (rest stop)', a: 0 }); }
      else {
        var util = 0;
        ownedIdx(s, p.id).forEach(function (i) {
          var t = TILES[i]; if (t.kind !== 'prop') return;
          var b = CFG.billBase + CFG.billLevel * s.level[i];
          if (t.district === 'dha' && perkOn(s, p.id, 'dha')) b *= 2;
          util += b;
        });
        if (perkOn(s, p.id, 'malir')) util = Math.round(util / 2);
        if (util > 0) { due += util; p.roundLines.push({ t: 'Utility bills', a: -util, pending: true }); }
        due += CFG.tax; p.roundLines.push({ t: 'Tax', a: -CFG.tax, pending: true });
      }
      // settle bills and old debt together
      var owed = due + p.debt, paid = Math.min(p.cash, owed);
      p.cash -= paid; var unpaid = owed - paid;
      if (p.debt > 0) p.roundLines.push({ t: 'Earlier debt', a: -p.debt, pending: true });
      p.roundLines.forEach(function (l) { delete l.pending; });
      var note = '';
      if (unpaid <= 0) {
        if (p.debt > 0 || p.missed > 0) {
          for (var i = 0; i < N; i++) if (s.owner[i] === p.id && s.sealed[i]) { s.sealed[i] = false; note += ' ' + TILES[i].name + ' reopened.'; }
          p.roundLines.push({ t: 'All dues paid. Debt cleared.' + note, a: 0 });
        }
        p.debt = 0; p.missed = 0;
      } else {
        var fee = Math.ceil(unpaid * CFG.lateFee);
        p.debt = unpaid + fee; p.missed++;
        p.roundLines.push({ t: 'Could not pay ' + unpaid + '. Late fee ' + fee + ' added. Debt now ' + p.debt + '.', a: -fee });
        log(s, p.name + ' missed payments (' + p.missed + ' in a row). Debt ' + p.debt + '.');
        var own = ownedIdx(s, p.id);
        if (p.missed === 2) {
          var free = own.filter(function (i) { return !s.sealed[i] && TILES[i].kind === 'prop'; }).sort(function (a, b) { return TILES[b].price - TILES[a].price; });
          if (free.length) { s.sealed[free[0]] = true; p.roundLines.push({ t: 'Penalty: ' + TILES[free[0]].name + ' is sealed until debt is paid', a: 0 }); log(s, TILES[free[0]].name + ' was sealed.'); }
        } else if (p.missed >= 3 && own.length) {
          own.sort(function (a, b) { return TILES[b].price - TILES[a].price; });
          var j = own[0], v = Math.round(0.6 * (TILES[j].price + s.level[j] * buildCost(j)));
          s.owner[j] = -1; s.level[j] = 0; s.sealed[j] = false;
          p.debt = Math.max(0, p.debt - v);
          p.roundLines.push({ t: 'Penalty: ' + TILES[j].name + ' auctioned to clear debt (' + v + ' credited)', a: 0 });
          log(s, TILES[j].name + ' was auctioned off.');
        }
        if (p.debt > CFG.bankruptDebt && ownedIdx(s, p.id).length === 0) {
          p.out = true; p.roundLines.push({ t: 'Bankrupt. Out of the game.', a: 0 });
          log(s, p.name + ' went bankrupt.');
        }
      }
      sum.push({ id: p.id, name: p.name, lines: p.roundLines.slice(), net: p.cash - startCash, cash: p.cash, debt: p.debt });
      p.roundLines = [];
    });
    s.summary = sum;
  }
  function closeRound(s) {
    if (s.phase !== 'round') return false;
    s.summary = null;
    if (active(s).length <= 1 || s.round >= s.rounds) { gameOver(s); return true; }
    startRound(s); return true;
  }
  function gameOver(s) {
    var sc = s.players.map(function (p) { return { id: p.id, name: p.name, out: p.out, worth: p.out ? -9999 : netWorth(s, p.id) }; });
    sc.sort(function (a, b) { return b.worth - a.worth; });
    s.scores = sc; s.winner = sc[0].id; s.phase = 'over';
    log(s, 'Game over. ' + sc[0].name + ' wins.');
  }

  /* ---------- bots ---------- */
  function reserve(s, p) { return 120 + 10 * ownedIdx(s, p.id).length; }
  function botBuildChoice(s, p) {
    var best = -1, bv = 0;
    for (var i = 0; i < N; i++) {
      if (s.owner[i] !== p.id || !UP[TILES[i].type] || s.sealed[i] || s.level[i] >= CFG.maxLevel) continue;
      var c = buildCostFor(s, i); if (p.cash - c < reserve(s, p) + 150) continue;
      var v = UP[TILES[i].type].rent * UP[TILES[i].type].mult[s.level[i] + 1] / c;
      if (v > bv) { bv = v; best = i; }
    }
    return best;
  }
  function cheapestOwned(s, pid) {
    var best = -1;
    for (var i = 0; i < N; i++) if (s.owner[i] === pid && (best < 0 || TILES[i].price < TILES[best].price)) best = i;
    return best;
  }
  function botAct(s) {
    if (s.auction) { if (s.players[bidderId(s)].bot) { auctionBot(s); return 'auction'; } return null; }
    if (s.trade) { if (s.trade.status === 'pending' && s.players[s.trade.to].bot) { botAnswerTrade(s); return 'trade'; } return null; }
    if (s.offer) { if (s.offer.status === 'pending' && s.players[s.offer.to].bot) { botAnswer(s); return 'offer'; } return null; }
    var p = cur(s);
    switch (s.phase) {
      case 'roll':
        if (p.debt > 0 && p.cash < p.debt + 40) { var c = cheapestOwned(s, p.id); if (c >= 0) { sell(s, c); return 'sell'; } }
        var bi = botBuildChoice(s, p); if (bi >= 0) { build(s, bi); return 'build'; }
        roll(s); return 'roll';
      case 'decide':
        var pd = s.pending, t = TILES[pd.tile];
        if (pd.kind === 'buy') { if (p.cash - t.price >= reserve(s, p)) buy(s); else decline(s); return 'decide'; }
        if (pd.kind === 'transport') {
          if (s.owner[pd.tile] < 0 && p.cash - t.price >= reserve(s, p)) { buy(s); return 'buy'; }
          var fee = rideFeeFor(s, p);
          if (p.cash >= fee && p.cash > 500 && (fee === 0 || rnd(s) < 0.3) && rnd(s) < 0.6) ride(s); else stay(s);
          return 'decide';
        }
        if (pd.kind === 'checkpoint') { if (p.cash > CFG.fine * 3 && rnd(s) < 0.75) bribe(s); else payFine(s); return 'decide'; }
        return null;
      case 'act': endTurn(s); return 'end';
      case 'ledger': closeLedger(s); return 'ledger';
      case 'round': closeRound(s); return 'round';
    }
    return null;
  }

  var api = {
    CFG: CFG, DISTRICTS: DISTRICTS, TILES: TILES, N: N, TYPE_LABEL: TYPE_LABEL,
    newGame: newGame, roll: roll, buy: buy, decline: decline, ride: ride, stay: stay, payFine: payFine, bribe: bribe,
    build: build, sell: sell, endTurn: endTurn, closeLedger: closeLedger, closeRound: closeRound, botAct: botAct,
    canBuild: canBuild, canSell: canSell, buildCost: buildCost, sellValue: sellValue, fullValue: fullValue,
    blocked: blocked, hasSet: hasSet, setInfo: setInfo, setNote: setNote, SETS: SETS, buildCostFor: buildCostFor, bidMin: bidMin, bidderId: bidderId, auctionBid: auctionBid, auctionPass: auctionPass,
    canTrade: canTrade, proposeTrade: proposeTrade, answerTrade: answerTrade, clearTrade: clearTrade,
    canOffer: canOffer, offerTargets: offerTargets, offerSale: offerSale, answerOffer: answerOffer, clearOffer: clearOffer, netWorth: netWorth, rentFor: rentFor,
    rentTable: rentTable, rideFeeFor: rideFeeFor, ownedIdx: ownedIdx, distCount: distCount, perkOn: perkOn, active: active, cur: cur
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Kabza = api;
})(typeof window !== 'undefined' ? window : this);
