import { $ } from './dom.js';

const HUD_GAP = 4;
const DOCK_GAP = 8;

function setVar(name, px) {
  document.documentElement.style.setProperty(name, `${Math.ceil(px)}px`);
}

function sync() {
  const hud = $('hud-top');
  const hand = $('hand');
  const dock = Math.max($('player-panel').offsetHeight, $('pull-wrap').offsetHeight);
  if (hud.offsetHeight) setVar('--hud-h', hud.offsetHeight + HUD_GAP);
  if (hand.childElementCount && hand.offsetHeight) setVar('--hand-h', hand.offsetHeight);
  if (dock) setVar('--dock-h', dock + DOCK_GAP);
}

export function watchLayout() {
  const observer = new ResizeObserver(sync);
  for (const id of ['hud-top', 'hand', 'player-panel', 'pull-wrap']) observer.observe($(id));
  sync();
}
