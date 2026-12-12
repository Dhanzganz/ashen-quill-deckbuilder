# VALIDATION — ASHEN QUILL (rebuild, in-window session)

Rebuilt 2026-12-12 ~23:05–23:35 WIB in a fresh session started after the
competition opened (16:00 UTC). Fresh re-implementation from CONCEPT.md;
no reference code copied. Entry: **ASHEN QUILL — A Deckbuilder in the
Tower of Unwritten Pages**.

## 1. Logic tests (Node, no browser) — `test/test-logic.mjs`

**148 passed, 0 failed** (`node test/test-logic.mjs`).

- Card catalogue: 24 cards, every card has text, cost 0–2, valid type;
  upgrade raises Ink Slash damage 8→11.
- Map: seeds 1, 7, 42, 12345 — 11 rows, single boss row, single rest row,
  single shop row, every node reachable, a walk always reaches the boss.
- Scripted fights (battle f1/f5/f8, elite f4, boss f11 with a realistic
  mid-game deck): every fight ends (won or lost) in <200 turns; winners
  get gold, 3 card rewards, relic on elite/boss.
- Statuses: Burn ticks at turn start; Chill reduces enemy attack;
  Vulnerable target takes +50%; Weak reduces player damage; Block absorbs
  hits; Echo Chamber replays the first attack; Fan the Flames adds the
  target's Burn; boss summons 1 Ink Blot at half HP.
- Rewards/events/rest/shop: 3 unique reward cards; relic pool exhausts to
  null; all 4 events have ≥2 choices and a usable one that applies; heal
  caps at max HP; elite encounter is 1 elite, boss is the Arch-Eraser.
- Powers exhaust on play (they take hold for the combat and cannot be
  redrawn), so no power can stack with itself turn after turn.

## 2. Full-run simulations (Node) — `test/test-run.mjs`, `test/test-run-smart.mjs`

- Greedy bot (plays every attack on the first enemy): **2 wins / 8 runs**.
- Smart bot (powers first, block when attacked, draw early, focus
  lowest-HP enemy; max 40 card plays per turn): **6 wins / 30 runs (20%)**.
  Both bots take the first reward card and first map path and never upgrade
  at rest, so a human choosing cards and paths should win considerably
  more. The game is challenging but provably winnable.
- Balance history: the first tuning pass was far too easy (greedy 4/8,
  smart 26/30), the second overshot (greedy 0/8, smart 4/30). Final
  numbers sit between the two: enemy HP/damage raised ~30–45% over the
  first pass, two-enemy fights from floor 3 (60%) / floor 4 (80%).

## 3. Browser playtest (headless shell via CDP) — `test/capture.mjs`

**ALL OK.** Real clicks/keys in the game, not scripted state:

- Title loads → click NEW RUN → map → click an available node → combat
  with a 5-card hand → click a card, click an enemy, enemy HP drops →
  Space ends the turn, turn counter increments.
- **0 console errors, 0 exceptions** in the playtest and in every shot.

## 4. Screenshots — `screenshots/` (verified programmatically, never read back)

| File | Shot | Size | Canvas | Pixel stddev |
|---|---|---|---|---|
| 1-cover.jpg | two-enemy battle mid-fight | 66,617 B | 1280×720 | >20 (non-blank) |
| 2-map.jpg | branching tower map, floor 3 | 60,506 B | 1280×720 | >20 (non-blank) |
| 3-reward.jpg | victory, 3-card reward choice | 47,653 B | 1280×720 | >20 (non-blank) |
| 4-boss.jpg | Arch-Eraser phase 2 + 1 summoned Blot | 70,785 B | 1280×720 | >20 (non-blank) |

All ≤256 KiB, all real renders of the game's own code via `?shot=…&seed=7`,
all JPEG 1280×720 confirmed from file headers. Every shot depicts a state
the game can actually reach.

## 5. Entry program determinism — `main.ts`

- `MAKEFUN_OUTPUT_DIR=/tmp/out1 node main.ts` and `...=/tmp/out2`:
  **byte-identical** (`diff -r` clean).
- Dossier: schema `makefun/dossier/v1`, 412,843 bytes.

## 6. Gate caps (checked, not just claimed)

- `game/`: 14 files (index.html, style.css, 12 modules).
- `game/index.html`: 402 bytes (cap 1 MiB).
- Screenshots: 4 files, each ≤256 KiB; long side 1280, short side 720.
- **No external references** in `game/` (all scripts/styles local, no
  network loads).
- `vendor/makefun-game.ts` **unchanged**: sha256
  `dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129`,
  identical to the kit starter copy.

## 7. How to play it locally

```sh
cd rebuild && node serve.ts   # http://localhost:8080
```

## 8. Bundle / check — BLOCKED (not a game problem)

- `bundle --dry-run` fails: `--muse-usage ... holds no usage row`.
  `agent.agent_message_token_usage` has **0 rows** for this builder agent
  (`704ae52a-c9ba-4f7c-938e-50b632765be9`) — rows are recorded per completed
  assistant message, so none exist until this session's turn ends.
  Retry after the session ends: re-export the rows into
  `~/.makefun/muse-usage-best-roguelike-deckbuilder-game-20261212-1600.jsonl`
  and re-run bundle + check while the session file still exists.
- Session file:
  `/home/hatch/agents/agent-704ae52a-c9ba-4f7c-938e-50b632765be9/sessions/704ae52a-c9ba-4f7c-938e-50b632765be9.jsonl`
  (created 2026-12-12T16:06:13Z, after the 16:00 UTC open).
- Repo is now a git repo (`git init`, 1 commit) so the git blocker is gone.

## Remaining (parent session, NOT done here)

- Re-export usage rows → bundle → check → GitHub repo (About website +
  topic `makefun`, README 3 badges) → submit → Phantom tap.
  Deadline **2026-12-13 23:00 WIB**; blind round 1 cutoff
  **2026-12-13 05:00 WIB**.
