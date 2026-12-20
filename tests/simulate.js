/* Karachi Kabza - engine checks. Run with: node tests/simulate.js
   1) rule checks on scripted situations
   2) 40 full bot games: no crashes, no negative cash, balance summary */
const K = require('../engine.js');
let failed = 0;
function check(name, ok) { console.log((ok ? 'PASS  ' : 'FAIL  ') + name); if (!ok) failed++; }
const two = (seed) => K.newGame({ players: [{ name: 'A' }, { name: 'B' }], rounds: 5, seed });

/* doubles: roll again, and the turn does not pass yet */
{
  let s, tries = 0;
  do { s = two(++tries); K.roll(s); } while (s.dice[0] !== s.dice[1] && tries < 500);
  if (s.phase === 'decide') { if (s.pending.kind === 'buy') K.buy(s); else if (s.pending.kind === 'transport') K.stay(s); else K.payFine(s); }
  K.endTurn(s);
  check('doubles give the same player another roll', s.phase === 'roll' && s.current === 0);
}

/* auction: passing on a property opens one, bids are validated, winner pays the bank */
{
  const s = K.newGame({ players: [{ name: 'A' }, { name: 'B' }, { name: 'C' }], rounds: 5, seed: 3 });
  s.phase = 'decide'; s.pending = { kind: 'buy', tile: 4 };
  K.decline(s);
  check('declining opens an auction', !!s.auction);
  check('bid below the opening bid is rejected', K.auctionBid(s, 5) === false);
  check('valid bid accepted', K.auctionBid(s, 50) === true);
  K.auctionPass(s); K.auctionPass(s);
  check('last bidder standing wins and pays', s.owner[4] === 1 && s.players[1].cash === 1450 && !s.auction);
}

/* full sets: owning every property of a type in a district activates the bonus */
{
  const s = two(3), set = K.SETS['malir:factory'];
  set.forEach((i) => { s.owner[i] = 0; });
  check('full set detected', K.hasSet(s, set[0]));
  s.owner[set[0]] = 1;
  check('set breaks when one property changes hands', !K.hasSet(s, set[1]));
}

/* trades: validation, blocking while pending, ownership and cash move on accept */
{
  const s = two(3);
  s.owner[4] = 0; s.owner[5] = 1;
  check('trade proposal accepted for validation', K.proposeTrade(s, 1, [4], 0, [5], 0) === true);
  check('game is blocked while a trade is pending', K.blocked(s) && K.roll(s) === false);
  K.answerTrade(s, true);
  check('accepted trade swaps owners', s.owner[4] === 1 && s.owner[5] === 0 && !s.trade);
  check('cannot trade a property you do not own', K.proposeTrade(s, 1, [9], 0, [], 10) === false);
}

/* bot games */
let games = 40, owned = [], worth = [], debtGames = 0, auctions = 0;
for (let g = 0; g < games; g++) {
  const np = [3, 4, 5, 6][g % 4];
  const s = K.newGame({ players: Array.from({ length: np }, (_, i) => ({ name: 'Bot' + (i + 1), bot: true })), rounds: 30, seed: 1000 + g });
  let steps = 0;
  while (s.phase !== 'over') {
    const wasAuction = !!s.auction;
    if (K.botAct(s) === null) throw new Error('game stuck in phase ' + s.phase);
    if (!wasAuction && s.auction) auctions++;
    if (++steps > 300000) throw new Error('game did not finish');
    s.players.forEach((p) => { if (p.cash < 0 || !Number.isFinite(p.cash)) throw new Error('invalid cash'); });
  }
  owned.push(K.TILES.filter((t, i) => t.kind === 'prop' && s.owner[i] >= 0).length);
  worth.push(...s.scores.map((x) => x.worth));
  if (s.players.some((p) => p.debt > 0)) debtGames++;
}
check('40 bot games finish without crashes or negative cash', true);
console.log('\nBalance summary over ' + games + ' games');
console.log('  properties owned at the end (of 36): ' + (owned.reduce((a, b) => a + b) / games).toFixed(1) + ' on average');
console.log('  net worth min / avg / max: ' + Math.min(...worth) + ' / ' + Math.round(worth.reduce((a, b) => a + b) / worth.length) + ' / ' + Math.max(...worth));
console.log('  games ending with someone in debt: ' + debtGames + ' of ' + games);
console.log('  auctions per game: ' + (auctions / games).toFixed(1));
process.exit(failed ? 1 : 0);
