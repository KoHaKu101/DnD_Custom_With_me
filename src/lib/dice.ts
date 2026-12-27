import type { DamageDie, DiceRollResult, RollOutcome, StatKey } from "@/types/game";

/**
 * Deterministic random die roll (1..sides)
 */
export function rollDie(sides: number): number {
  return Math.floor(Math.random() * sides) + 1;
}

export function rollD20(): number {
  return rollDie(20);
}

/**
 * Evaluates a d20 skill check deterministically.
 * Nat 20 => crit_success, Nat 1 => crit_fail, otherwise total >= dc => success.
 */
export function evaluateSkillCheck(
  rawD20: number,
  statValue: number,
  stat: StatKey,
  dc: number,
  reason: string
): DiceRollResult {
  const total = rawD20 + statValue;
  let outcome: RollOutcome;

  if (rawD20 === 20) {
    outcome = "crit_success";
  } else if (rawD20 === 1) {
    outcome = "crit_fail";
  } else if (total >= dc) {
    outcome = "success";
  } else {
    outcome = "fail";
  }

  return {
    raw: rawD20,
    modifier: statValue,
    stat,
    total,
    dc,
    outcome,
    reason,
  };
}

/**
 * Rolls weapon or spell damage deterministically.
 * On critical hit (Nat 20), doubles the die roll before adding stat bonus.
 */
export function rollDamage(
  die: DamageDie,
  statBonus: number,
  isCrit = false
): { rawDie: number; total: number } {
  const sides = die === "1d10" ? 10 : die === "1d8" ? 8 : 6;
  const firstRoll = rollDie(sides);
  const rawDie = isCrit ? firstRoll + rollDie(sides) : firstRoll;
  const total = Math.max(1, rawDie + statBonus);
  return { rawDie, total };
}

/**
 * Rolls combat initiative (d20 + DEX) for Phase 3.
 */
export function rollInitiative(dex: number): number {
  return rollD20() + dex;
}

export interface RolledStatSet {
  id: number;
  dice: number[];
  droppedIndex: number;
  total: number;
  modifier: number;
}

/**
 * Rolls 4d6, drops the lowest die, sums the remaining 3,
 * and computes modifier = clamp(floor((total - 10) / 2), -1, 3).
 */
export function roll4d6DropLowest(id: number): RolledStatSet {
  const dice = [rollDie(6), rollDie(6), rollDie(6), rollDie(6)];
  let minIdx = 0;
  for (let i = 1; i < dice.length; i++) {
    if (dice[i] < dice[minIdx]) {
      minIdx = i;
    }
  }
  const total = dice.reduce((sum, val, idx) => (idx === minIdx ? sum : sum + val), 0);
  const modifier = Math.max(-1, Math.min(3, Math.floor((total - 10) / 2)));

  return { id, dice, droppedIndex: minIdx, total, modifier };
}
