import { loadLocale, savedLang } from './core/i18n.js';
import { Stage } from './render/stage.js';
import { DuelView } from './ui/duelView.js';
import { $ } from './ui/dom.js';
import { watchLayout } from './ui/layout.js';
import * as S from './ui/screens.js';
import * as R from './game/run.js';
import * as P from './core/profile.js';
import { chipsForRun } from './data/meta.js';
import { characterLook } from './data/mastery.js';
import { heatChips } from './data/heat.js';
import { unlockAudio, startAmbient, setEnabled, isEnabled, sfx } from './audio/sfx.js';

const STATS_KEY = 'baraban.stats';
const SOUND_KEY = 'baraban.sound';

class App {
  async init() {
    await loadLocale(savedLang());
    this.stage = new Stage($('stage'));
    this.duelView = new DuelView(this);
    this.run = null;
    watchLayout();
    setEnabled(localStorage.getItem(SOUND_KEY) !== 'off');
    const unlock = () => {
      unlockAudio();
      startAmbient();
      window.removeEventListener('pointerdown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    this.toTitle();
  }

  loadStats() {
    try {
      return { runs: 0, wins: 0, bestAct: 0, ...JSON.parse(localStorage.getItem(STATS_KEY) || '{}') };
    } catch {
      return { runs: 0, wins: 0, bestAct: 0 };
    }
  }

  saveStats(stats) {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  }

  toggleSound() {
    const on = !isEnabled();
    setEnabled(on);
    localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
    return on;
  }

  async toTitle() {
    this.run = null;
    this.renderHud();
    $('duel-ui').classList.add('hidden');
    this.stage.clearEnemy();
    this.stage.hidePot();
    this.stage.resetCamera();
    this.stage.fadeIn(900);
    S.showTitle(this, this.loadStats(), isEnabled());
  }

  startRun() {
    S.showCharacterChoice((character) => this.beginRun(character));
  }

  beginRun(character) {
    this.run = R.newRun({
      character,
      unlocked: P.unlockedIds(),
      locked: P.lockedPools(),
      mastery: P.activeMasteryLevel(character),
      heat: P.heatPick(character),
      ai: P.aiLevel(),
    });
    this.stage.setPlayerLook(characterLook(this.run.character, P.cosmeticLevel(this.run.character)));
    const stats = this.loadStats();
    stats.runs++;
    this.saveStats(stats);
    this.renderHud();
    this.nextFloor();
  }

  renderHud(override) {
    S.renderHud(this, override);
  }

  nextFloor() {
    $('duel-ui').classList.add('hidden');
    this.renderHud();
    S.showMap(this, R.genChoices(this.run));
  }

  proceed() {
    R.advanceFloor(this.run);
    this.nextFloor();
  }

  async enterNode(node) {
    R.enterNode(this.run, node);
    if (node.enemyId) {
      await this.fight(node);
      return;
    }
    if (node.type === 'shop') S.showShop(this, () => this.proceed());
    else if (node.type === 'rest') S.showRest(this, () => this.proceed());
    else if (node.type === 'event') S.showEvent(this, () => this.proceed());
  }

  async fight(node) {
    S.screen();
    const tier = node.type === 'duel' ? 'normal' : node.type;
    await this.stage.fadeOut(300);
    const duel = await this.duelView.run(node.enemyId, tier);
    const res = R.finishDuel(this.run, duel, tier);
    if (!res.won) {
      await this.gameOver();
      return;
    }
    sfx.coin();
    this.renderHud();
    const after = async () => {
      $('duel-ui').classList.add('hidden');
      await this.stage.fadeOut(500);
      this.stage.clearEnemy();
      this.stage.hidePot();
      this.stage.fadeIn(500);
      if (node.type === 'boss') {
        const out = R.completeBoss(this.run);
        this.updateBest();
        if (out.victory) {
          await this.gameOver(true);
          return;
        }
        this.renderHud();
        S.showActCleared(this, out.healed, out.calmed, () => this.nextFloor());
        return;
      }
      this.proceed();
    };
    $('duel-ui').classList.add('hidden');
    S.showDuelResult(this, res, tier, after);
  }

  updateBest() {
    const stats = this.loadStats();
    stats.bestAct = Math.max(stats.bestAct || 0, this.run.act + 1);
    this.saveStats(stats);
  }

  async gameOver(victory = false) {
    const stats = this.loadStats();
    stats.bestAct = Math.max(stats.bestAct || 0, this.run.act + 1);
    if (victory) stats.wins++;
    this.saveStats(stats);
    const run = this.run;
    const gained = heatChips(chipsForRun({ act: run.act, floor: run.floor, victory, bossKills: run.bossKills }), run.heat);
    P.addChips(gained);
    const mastery = P.addMasteryXp(run.character, gained);
    const heatUnlocked = victory && P.recordHeatWin(run.character, run.heat) ? run.heat + 1 : 0;
    $('duel-ui').classList.add('hidden');
    if (victory) sfx.victory();
    else sfx.defeat();
    this.renderHud();
    if (!victory) await this.stage.fadeOut(1200);
    S.showGameOver(this, victory, gained, mastery, heatUnlocked);
  }
}

const app = new App();
app.init();
window.__app = app;
