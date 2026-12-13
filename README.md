# brineward

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/yuzzally/brineward/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/yuzzally/brineward/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

BRINEWARD is an original turn-based tactics game for make.fun's `best-turn-based-tactics-game-20261213-1600` bounty ($100). Dawn tide: the Rust Choir has come up the causeway to cut the bell ropes and drown the town. You command five tide wardens - Pip the foam scout, Ilya the reef archer, Mara the tide captain, Noor the bell keeper and Sef the storm scribe - across three chapters on a 10x8 grid, ending at the gate wheel against the Brine Tyrant itself.

Units act one at a time in initiative order, fastest first, friend and foe interleaved, and the turn-order chips in the ledger always show who acts next. Blue tiles are where the active warden can move, red diamonds are their attack range, and hovering any foe opens the forecast: damage, hit chance, crit chance, whether the blow is lethal, and what the counterattack will cost you. Terrain matters everywhere: shallows and reef crests cost 2 move, high ground hits harder and dodges better, gate pillars give cover, and bell shrines mend whoever starts a turn on them. Every warden carries one ability on a cooldown - a rallying bell, a piercing volley, a 3x3 storm sigil, a deep mend, a slipstep - and the Choir has a singer who mends its wounded and a Tyrant who slams the tide down on clustered wardens.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static server). No network, no build step, no files beyond `game/`.

- **Click a blue tile** to move the active warden; **click a foe in the red diamonds** to attack. You may attack without moving.
- **Hover** any unit or tile to read its stats, the attack forecast, or the terrain rules.
- **A** uses the active warden's ability, **E** waits and ends the turn, **arrow keys + Enter** play without a mouse.
- **H** opens help, **M** mutes, **R** restarts the defence.
- Clear each chapter's Choir to advance. Survivors mend half their wounds between chapters; the fallen return at half strength. Win the third chapter for a star rating.

## The defence

- **Three chapters, one map that ends**: the causeway, the bell court with its contested shrines, and the tide gate against the Brine Tyrant (40 HP, tide-slam area attack).
- **Five wardens, six kinds of foe**: husks, harpoon lancers who hunt the wounded, salt spitters who keep their distance, a rust singer who heals, an anchor warden with 4 DEF, and the Tyrant.
- **Readable tactics**: initiative queue, move and attack ranges, forecasts with counterattacks, terrain labels painted on the board, name-and-HP plates on every unit, and a battle log in the ledger.
- **Painted in code**: dusk tide-gate arches, animated shallows, bell shrines with a warm glow, hand-drawn unit figures with a weapon silhouette per class, damage numbers, particles, and WebAudio-synthesised bells, bows, storms and splashes. No image or sound files.

## Run it

```sh
node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the kit's `vendor/makefun-game.ts` (unchanged). Set `MAKEFUN_OUTPUT_DIR` to choose where it writes.

## Files

- `game/index.html` + `game/src/` - the game, plain ES modules, no library, all art drawn in canvas code, all sound synthesised in WebAudio: `config` (board, terrain, classes, chapters), `random` (seeded RNG), `audio` (synth bells, bows, storms), `state` (initiative, movement, forecasts, abilities, Choir AI), `render` (painted board, figures, ledger HUD), `input` (mouse + keyboard), `shots` (deterministic screenshot staging), `main` (boot + loop)
- `screenshots/` - 4 real renders of the game (cover mid-battle with move tiles, attack diamonds, turn order and forecast in one frame; a storm sigil targeting a Choir cluster; the Brine Tyrant at the gate; the victory screen)
- `main.ts` - the hand-in program
- `vendor/makefun-game.ts` - the kit's dossier library, unchanged
- `LICENSE` - MIT

---

<sub>Entered on [make.fun](https://make.fun/?ref=fsk7668w&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
