# Karachi Kabza

A Karachi-themed property trading board game that runs entirely in the browser. No build step, no dependencies, no server: open `index.html` and play.

**Live demo:** https://karachikabzademo.netlify.app

![Board mid-game](docs/screenshots/board.png)

## What it is

You and up to five opponents race round a twisting 48-tile board of Karachi neighbourhoods, buying malls, markets, chai hotels, apartment blocks and factories. The loop was traced from a hand-drawn map, so it winds through four districts instead of running as a square:

| District | Character | Perk |
|---|---|---|
| Malir | Industrial | Own 5+ properties: factories produce 25% more and your bills are halved |
| Sadar | Markets | Own 4+ properties: your markets charge 25% more rent (strikes hit it hardest) |
| Buffer Zone | Dense housing | Never hit by load shedding, but prices are inflated for what it earns |
| DHA | Premium | Own 4+ properties: housing and malls charge 30% more rent, but your bills double |

## Features

- **Round-based economy.** Every round a random city event hits (load shedding, flood, strike, fire, boom, fuel hike, subsidy), then bills and tax come due.
- **Debt that escalates.** Unpaid bills grow by 10% a round, then your dearest property is sealed, then properties are auctioned off to the bank.
- **Auctions.** Pass on a property, or fail to afford it, and everyone bids.
- **Full sets.** Own every property of one type in a district for bonus rent, cheaper upgrades and extra factory output.
- **Trading.** Swap properties and cash with another player, or sell a property to the bank or to a player at your own price.
- **Doubles.** Roll again; the third double in a row sends you to the Police Checkpoint.
- **Three property behaviours.** Chains (rent grows with the number you own), upgradeable buildings (housing, markets, malls) and producers (factories that pay out each round).
- **Bots** for every seat, so the game is playable alone or with friends passing one device round.
- **Animated dice and hopping player tags**, with sound effects synthesised in the browser (Web Audio, no audio files).
- **Phone friendly.** Landscape layout, zoom with auto-follow, and autosave so a closed tab resumes where you left off.

| Auctions | Trading |
|---|---|
| ![Auction](docs/screenshots/auction.png) | ![Trade](docs/screenshots/trade.png) |

![Phone, landscape](docs/screenshots/mobile-landscape.png)

## Run it

```
git clone https://github.com/UzairNaufil-auto/karachi-kabza.git
cd karachi-kabza
```

Then open `index.html` in a browser. To serve it locally instead: `npx serve` or `python3 -m http.server`.

## How it is built

Plain HTML, CSS and JavaScript, split so the rules can be tested without a browser:

| File | Role |
|---|---|
| `engine.js` | All game rules as a pure module. State is plain JSON and randomness is seeded, so any game can be saved, resumed and replayed. Also contains the bot logic. |
| `board.js` | Board geometry: 48 tile positions and the road path, generated from the hand-drawn map. |
| `ui.js` | Rendering (SVG board, side panel, modals), animation, sound and input. It reads the engine's state and calls its actions. |
| `style.css` | Theme and layout, including the landscape-phone layout. |

The board geometry was produced by tracing the drawn corridor from an image: thinning it to a centre line, walking the loop, smoothing it and placing 48 evenly spaced tiles.

## Tests

The engine is checked from the command line, with no framework needed:

```
node tests/simulate.js
```

It runs scripted rule checks (doubles, auctions, sets, trades) and then 40 complete bot games across 3 to 6 players, failing on any crash, stuck game or negative cash. It also prints a balance summary.

## Status and roadmap

This is a work in progress.

- Playable today against bots, or hot-seat on one device.
- **Planned:** online multiplayer, with a server holding the authoritative game state.
- **Idea:** a short first-game guide for players new to property trading games.
- Balance is still being tuned from playtests.

## Notes

- Inspired by classic property trading games. This is an independent fan project and is not affiliated with or endorsed by any game publisher.
- Place and business names (malls, markets, hotels, factories) are real Karachi landmarks used for flavour only, with no affiliation or endorsement. "Coffee&Chai" is a fictional chain.

## Author

Designed and built by **Uzair Naufil** (uzu_buildz), Karachi. GitHub: [@UzairNaufil-auto](https://github.com/UzairNaufil-auto)

## Licence

MIT. See [LICENSE](LICENSE).
