# Task: character mastery progression

Implement per-character progression in BARABAN (browser roguelite, Russian roulette + deckbuilding, vanilla JS ES modules + three.js, no build step).

## Goal

Each character levels up by being played. Levels grant that character permanent starting bonuses. Gives a reason to play every character, independent of the shared chip economy (Black Market).

## Before coding

Interview the user (AskUserQuestion) on open design points below. Do not start implementation until answered. Propose defaults; mark recommended option first.

Open points:
- XP source: reuse `chipsForRun` formula per run vs. separate formula vs. milestone challenges ("reach act 2 as Medic", "win a duel with Empathy damage") vs. hybrid.
- Level count and thresholds (default: 5 levels, XP thresholds 10/25/45/70/100).
- Reward types per level (default mix): upgraded starting card (e.g. Medic starts with Bandage+), +coins, +1 max HP at a high level, extra personal card in starting deck, starting relic, cosmetic sleeve/portrait variant.
- Reward choice: fixed track vs. pick 1 of 2 at each level.
- Toggle to start a run without mastery bonuses: yes/no.

## Existing code (read first)

- `src/data/characters.js` — `CHARACTERS` (hp, coins, cards, look, flags `chaos`/`blind`), `CHARACTER_ORDER`, `STARTER_SWAPS` (Black Market unlocks that replace a starter card), `starterCards(characterId, unlocked)`.
- Characters: `regular`, `medic`, `sharp`, `desperado`, `gunsmith`, `fatalist`. Free: regular, medic. Others unlocked via `char:<id>` in `src/data/meta.js` `UNLOCKS`.
- `src/core/profile.js` — localStorage profile (`baraban.profile`): `chips`, `unlocked`, `codex`; `load()` migrates legacy ids via `LEGACY_UNLOCKS`. Add mastery storage here, keep backward-compatible load.
- `src/game/run.js` — `newRun({ character, unlocked, locked })` builds starting hp/coins/deck. Apply mastery bonuses here, after `starterCards` swaps.
- `src/main.js` — `beginRun`, `gameOver` (awards chips via `chipsForRun`; award mastery XP here).
- `src/ui/screens.js` — `showCharacterChoice` (character tiles with stats + starter deck preview), `showGameOver`, `showMarket`, `renderHud`. Show mastery level/progress on tiles and XP gained + level-ups on game over.
- `src/ui/icons.js` — pixel icons (8x8 string rows, `PALETTE`), `characterPortrait`.
- `src/data/cards.js` — `CARDS` (personal cards have `owner`), `makeCard(id, up)`.
- `locale/en.json`, `locale/ru.json` — all UI text; keys must stay in parity.
- `tools/runsim.mjs` — full-run bot: `node tools/runsim.mjs <N> <character>`, env `UNLOCKED=card:double,...`. `tools/sim.mjs` — per-enemy duels: `node tools/sim.mjs <N> <character> [extraCards] [relics]`.

Baseline bot win rates (1500 runs, no unlocks): regular ~25%, medic ~24%, sharp ~10%, desperado ~55%, gunsmith ~15%, fatalist ~12%.

## Constraints

- Project rules from global CLAUDE.md apply: zero code comments; no Russian text in code (Russian only in `locale/ru.json`); file edits via Edit/Write.
- Every new UI string in both locale files.
- Do not change existing Black Market behavior or `STARTER_SWAPS` semantics; mastery stacks on top.
- Old profiles without mastery data must load without errors.
- Keep mobile layout working (`.char-grid` collapses to 1 column under 640px).

## Done when

- Mastery XP persists per character across reloads; level-ups shown at game over.
- Character choice screen shows level and progress per available character.
- Bonuses applied at run start and visible in HUD/deck.
- `runsim.mjs` accepts mastery level (env var, e.g. `MASTERY=3`); report win rates per character at levels 0 and max; max-level bonus should not push any character above ~60%.
- Manual check in browser (`npm start`, http://127.0.0.1:8173): start runs, finish a run, see XP/level change; no console errors.
- Commit: no, unless user asks.
