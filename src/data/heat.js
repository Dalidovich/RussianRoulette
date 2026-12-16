export const HEAT_RULES = ['pot', 'tough', 'prices', 'rest', 'sharp', 'curse', 'arsenal'];
export const HEAT_MAX = HEAT_RULES.length;

export const HEAT_VALUES = {
  pot: 0.75,
  prices: 1.25,
  restHeal: 3,
  actHeal: 0.5,
  chipBonus: 0.15,
};

export function heatHas(heat, rule) {
  return heat > HEAT_RULES.indexOf(rule);
}

export function activeHeatRules(heat) {
  return HEAT_RULES.slice(0, Math.max(0, Math.min(heat, HEAT_MAX)));
}

export function heatChips(chips, heat) {
  return Math.round(chips * (1 + HEAT_VALUES.chipBonus * heat));
}
