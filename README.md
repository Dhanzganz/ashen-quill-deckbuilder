# ASHEN QUILL — A Deckbuilder in the Tower of Unwritten Pages

[![ASHEN QUILL](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![Rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/Dhanzganz/ashen-quill-deckbuilder/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![Reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/Dhanzganz/ashen-quill-deckbuilder/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)

You are **Inka, the Last Scribe**. Climb the burning Tower of Unwritten Pages
with a deck of living ink, fighting wild ink-creatures floor by floor, and
defeat **the Arch-Eraser** on floor 11 to rewrite the ending.

## How to play

- **Click a card, then click an enemy** to attack it. Skills and powers apply
  at once. Cards cost energy; you get 3 energy and draw 5 cards each turn.
- **Space / E** ends your turn. **1–7** play hand cards. **D** views your deck,
  **M** views the map, **Esc** closes overlays.
- Enemies show their **intent** before they act: attack (with the damage
  number), defend, buff, debuff, or summon. Plan around it.
- After each battle, choose 1 of 3 reward cards (or skip). Elites and the boss
  drop relics. Rest sites heal 30% or upgrade a card. Shops sell cards, a
  relic, and card removal.
- **Statuses:** Burn (damage over time), Chill (enemy attacks 25% weaker),
  Vulnerable (+50% damage taken), Weak (25% less damage), Strength.
- **Combos:** Burn pairs with *Fan the Flames* and *Unbound Page*; Chill pairs
  with *Shatter* and the *Cold Inkstone* relic; *Echo Chamber* replays your
  first attack each turn; *Burning Quill* turns every attack into a Burn engine.
- 24 cards, 8 relics, 4 events, 8 enemies, an 11-floor branching map, seeded
  runs — every run is reproducible from its seed.

## Play it

```sh
node serve.ts   # http://localhost:8080
```

Screenshot mode: `?shot=cover|map|reward|boss&seed=N` renders a fixed,
deterministic game state for screenshots.

## Layout

- `game/` — the playable game, plain static files (`index.html`, `style.css`,
  `src/*.js`, 12 modules, one clear job each).
- `screenshots/` — 4 JPEGs, real renders of the game's own code.
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` (stdlib only, deterministic).
- `vendor/makefun-game.ts` — the kit library, unchanged.

## License

MIT — see `LICENSE`.
