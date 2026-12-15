**English** | [Русский](README.ru.md)

# БАРАБАН

*A roguelike about Russian roulette.*

![First-person view of the revolver aimed at the opponent, muzzle smoke in the air](docs/screenshots/aim.png)

Two people. One revolver. Everyone knows how many rounds are in the cylinder. Nobody knows where.

БАРАБАН (*Baraban*, "the cylinder") is a card-driven roguelike that runs in your browser. You sit across a green table from a stranger and take turns with the gun. Your cards bend the rules. Your nerve decides how many you can afford to play. The cylinder decides the rest.

> The game is available in **English** and **Russian**. Switch with the **Language** button on the title screen; the choice is saved. On first launch the language follows your browser settings.

## The duel

- You and your opponent take turns holding the revolver.
- At the end of your turn you **must** pull the trigger. Normally the barrel points at your own temple.
- Each turn you draw cards and spend *нервы* (nerve) to play them.
- A bullet costs one life. Wounds do not heal on their own between duels.
- The hammer skips chambers that have already been fired.

Opponents have personalities and quirks. They bluff. They peek. They tremble when the gun is at their own head.

![A duel against Громила: hand of cards at the bottom, cylinder panel on the right, log on the left](docs/screenshots/duel.png)

## What you start with

Every run begins as the **Обычный игрок** (Regular player): 6 lives, 25 coins and a small deck of 8 cards.

| Card | What it does |
|------|--------------|
| Взгляд ×3 | Look at the chamber under the hammer |
| Прокрутка ×2 | Move the hammer to another random chamber |
| Дуло на него | This turn, shoot the opponent instead of yourself |
| Щелчок | Advance the cylinder one chamber without firing |
| Ставка | If you are not wounded this turn, add 12 to the pot |

That is all you are given. The rest you have to win, buy or survive.

## The climb

A run takes about 15 to 25 minutes and has three acts:

1. **Подвал** (The Cellar)
2. **Офицерский клуб** (The Officers' Club)
3. **Казино «Последний ход»** (Casino "Last Move")

Each act is a branching map. You see the whole route and climb from bottom to top. Along the way you choose between duels, dangerous opponents, shops, places to rest and strange encounters. A boss waits at the top.

![Branching map of Act 1, Подвал, with room icons and a boss crown at the top](docs/screenshots/map.png)

## What waits in the dark

- 23 cards
- 21 talismans, some with odd side effects
- 16 opponents: regulars, elites and three bosses
- 11 strange encounters
- Rounds that are not always ordinary. You will learn to fear them.
- A **Рассудок** (Sanity) meter. The further you go, the less you can trust what you see.

## Between runs

Every run earns **фишки** (chips). Spend them at the **Чёрный рынок** (Black Market) on new cards, talismans and alternative starting decks.

The **Фолиант** (codex) records only what you have actually seen or obtained. Everything else stays a black silhouette marked "???".

![The Фолиант codex: a few revealed cards among many black silhouettes marked ???](docs/screenshots/codex.png)

## Play

**Online:** https://\<user\>.github.io/\<repo\>/

Replace `<user>` and `<repo>` with your GitHub username and repository name.

**Locally:** you need Node.js (any modern version).

```
node server.js
```

Then open http://localhost:8173. The server opens the browser for you. Use `--no-open` to turn that off. Set the `PORT` environment variable to change the port. On Windows you can double-click `start.cmd` instead.

Opening `index.html` directly (`file://`) does not work. ES modules and `fetch` need `http`.

**Controls:** mouse or touch. No keyboard needed.

- Click a card to play it.
- Click **Спустить курок** (Pull the trigger) to end your turn by firing.
- Click a room on the map to move there.

### On a phone

The game runs in a mobile browser, in portrait and landscape. The layout adapts to the screen: your hand sits at the bottom and scrolls sideways, and the cylinder and the log move so they cover neither the opponent nor each other.

- Tap a room on the map to see who is there. Tap it again to go in.
- Tap a talisman to read what it does.

<p>
  <img src="docs/screenshots/mobile-duel.png" alt="A duel on a phone in portrait" height="360">
  <img src="docs/screenshots/mobile-map.png" alt="The act map on a phone, with a room tooltip" height="360">
</p>
<img src="docs/screenshots/mobile-landscape.png" alt="A duel on a phone in landscape" height="200">

**Sound** plays on the system default output. The title menu has a sound toggle and an optional output-device picker.

**Save data** (stats, chips, codex) lives in your browser's `localStorage`. Clearing site data resets it.

![Title screen: the menu over the green table](docs/screenshots/title.png)

## Under the hood

- Three.js low-poly 3D scene, drawn through a pixel and dither post-process: chunky pixels, scanlines.
- All sound effects are synthesized. There are no audio files.
- No build step and no `npm install`. Plain ES modules and static files.

### Publish on GitHub Pages

1. Push the repository.
2. Open Settings → Pages.
3. Set Source to "Deploy from a branch", branch `master`, folder `/ (root)`.

three.js is vendored in `vendor/`, so nothing needs to be built.

### Project layout

| Path | Contents |
|------|----------|
| `index.html`, `css/style.css` | Page and styles |
| `src/core` | i18n, rng, profile and meta save |
| `src/game` | Duel engine, cylinder, AI, run and map generation |
| `src/data` | Cards, relics, enemies, events, meta unlocks |
| `src/render` | Three.js stage, low-poly models, pixel post-process |
| `src/ui` | Screens, duel view, pixel icons |
| `src/audio` | Synthesized sound effects |
| `locale/` | All UI text (`ru.json`, `en.json`) |
| `vendor/` | three.js r170 build and its MIT license |
| `tools/` | Monte-Carlo balance simulators: `node tools/sim.mjs` (per-opponent duels), `node tools/runsim.mjs [N]` (full runs with a bot) |
| `server.js`, `start.cmd` | Local static server |

## Credits

Built with [three.js](https://threejs.org) (MIT).
