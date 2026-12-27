import { rollD20, rollDamage, rollDie, rollInitiative } from "@/lib/dice";
import type {
  DiceRollResult,
  Enemy,
  GameLogEntry,
  GameState,
  Player,
  RollOutcome,
  Skill,
} from "@/types/game";

export const DEFAULT_OBSTACLES: { x: number; y: number }[] = [
  { x: 2, y: 2 },
  { x: 5, y: 2 },
  { x: 3, y: 4 },
  { x: 4, y: 4 },
  { x: 5, y: 5 },
];

const ENEMY_SPAWN_SLOTS: { x: number; y: number }[] = [
  { x: 6, y: 1 },
  { x: 5, y: 1 },
  { x: 6, y: 2 },
  { x: 4, y: 1 },
  { x: 6, y: 3 },
];

function createCombatLog(
  type: GameLogEntry["type"],
  text: string,
  roll?: DiceRollResult
): GameLogEntry {
  const id =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? `log_${crypto.randomUUID().slice(0, 8)}`
      : `log_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  return { id, timestamp: Date.now(), type, text, roll };
}

function pushLogs(
  logs: GameLogEntry[],
  ...entries: GameLogEntry[]
): GameLogEntry[] {
  return [...logs, ...entries].slice(-40);
}

export function getManhattanDistance(
  a: { x: number; y: number },
  b: { x: number; y: number }
): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function getReachableTiles(
  origin: { x: number; y: number },
  maxSteps: number,
  gridSize: number,
  obstacles: { x: number; y: number }[],
  occupied: { x: number; y: number }[]
): { x: number; y: number; cost: number }[] {
  if (maxSteps <= 0) return [];

  const blocked = new Set<string>([
    ...obstacles.map((o) => `${o.x},${o.y}`),
    ...occupied.map((o) => `${o.x},${o.y}`),
  ]);

  const visited = new Map<string, number>();
  visited.set(`${origin.x},${origin.y}`, 0);

  const queue: { x: number; y: number; cost: number }[] = [
    { x: origin.x, y: origin.y, cost: 0 },
  ];
  const results: { x: number; y: number; cost: number }[] = [];
  const dirs = [
    { dx: 1, dy: 0 },
    { dx: -1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 0, dy: -1 },
  ];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (curr.cost >= maxSteps) continue;

    for (const { dx, dy } of dirs) {
      const nx = curr.x + dx;
      const ny = curr.y + dy;
      if (nx < 0 || ny < 0 || nx >= gridSize || ny >= gridSize) continue;

      const key = `${nx},${ny}`;
      if (blocked.has(key)) continue;

      const nextCost = curr.cost + 1;
      const prevBest = visited.get(key);
      if (prevBest !== undefined && prevBest <= nextCost) continue;

      visited.set(key, nextCost);
      const tile = { x: nx, y: ny, cost: nextCost };
      results.push(tile);
      queue.push(tile);
    }
  }

  return results;
}

export function getAttackRange(player: Player, skill?: Skill): number {
  if (skill?.range !== undefined) {
    return skill.range;
  }
  if (player.attackRange !== undefined) {
    return player.attackRange;
  }
  return player.classId === "gunslinger" ? 5 : player.classId === "mage" ? 4 : 1;
}

export function startCombat(
  state: GameState,
  customEnemies?: Enemy[]
): GameState {
  const player = state.players[0];
  if (!player) return state;

  const baseEnemies: Enemy[] =
    customEnemies && customEnemies.length > 0
      ? customEnemies.map((e, idx) => ({
          ...e,
          position: ENEMY_SPAWN_SLOTS[idx % ENEMY_SPAWN_SLOTS.length],
        }))
      : [
          {
            id: `enemy_skel_${Date.now()}`,
            name: "โครงกระดูกยาม (Skeleton Guard)",
            hp: 12,
            maxHp: 12,
            ac: 12,
            attackBonus: 2,
            damageDie: "1d6",
            position: ENEMY_SPAWN_SLOTS[0],
          },
          {
            id: `enemy_hound_${Date.now() + 1}`,
            name: "หมาป่าหมอก (Fog Hound)",
            hp: 10,
            maxHp: 10,
            ac: 11,
            attackBonus: 3,
            damageDie: "1d6",
            position: ENEMY_SPAWN_SLOTS[1],
          },
        ];

  const playerInit = rollInitiative(player.stats.DEX);
  const combatants = [
    { id: player.id, label: player.name, init: playerInit },
    ...baseEnemies.map((e) => ({
      id: e.id,
      label: e.name,
      init: rollInitiative(1),
    })),
  ].sort((a, b) => b.init - a.init);

  const updatedPlayer: Player = {
    ...player,
    position: { x: 1, y: 6 },
  };

  const initSummary = combatants
    .map((c) => `${c.label} (${c.init})`)
    .join(" → ");

  return {
    ...state,
    mode: "combat",
    pendingRoll: null,
    players: [updatedPlayer, ...state.players.slice(1)],
    combat: {
      gridSize: 8,
      round: 1,
      turnOrder: combatants.map((c) => c.id),
      currentTurnIndex: 0,
      movesRemaining: 4,
      actionUsed: false,
      playerAcBonus: 0,
      obstacles: DEFAULT_OBSTACLES,
      enemies: baseEnemies,
    },
    recentLogs: pushLogs(
      state.recentLogs,
      createCombatLog(
        "system",
        `เริ่มการต่อสู้! ลำดับเทิร์น (Initiative): ${initSummary}`
      )
    ),
  };
}

export function movePlayerOnGrid(
  state: GameState,
  target: { x: number; y: number }
): GameState {
  const player = state.players[0];
  if (!player || state.mode !== "combat") return state;

  const occupied = state.combat.enemies
    .filter((e) => e.hp > 0)
    .map((e) => e.position);

  const reachable = getReachableTiles(
    player.position,
    state.combat.movesRemaining,
    state.combat.gridSize,
    state.combat.obstacles,
    occupied
  );

  const tile = reachable.find((t) => t.x === target.x && t.y === target.y);
  if (!tile) return state;

  const updatedPlayer: Player = {
    ...player,
    position: { x: tile.x, y: tile.y },
  };

  return {
    ...state,
    players: [updatedPlayer, ...state.players.slice(1)],
    combat: {
      ...state.combat,
      movesRemaining: Math.max(0, state.combat.movesRemaining - tile.cost),
    },
  };
}

export function playerAttackEnemy(
  state: GameState,
  enemyId: string,
  skill?: Skill
): {
  state: GameState;
  summary: string;
  outcome: RollOutcome;
  hit: boolean;
  damage: number;
  victory: boolean;
} | null {
  const player = state.players[0];
  if (!player || state.mode !== "combat" || state.combat.actionUsed) {
    return null;
  }

  const enemy = state.combat.enemies.find((e) => e.id === enemyId && e.hp > 0);
  if (!enemy) return null;

  if (skill && player.mp < skill.mpCost) return null;

  const range = getAttackRange(player, skill);
  if (getManhattanDistance(player.position, enemy.position) > range) {
    return null;
  }

  const statKey = skill?.stat ?? player.weapon.stat;
  const statMod =
    player.classId === "samurai"
      ? Math.max(player.stats.DEX ?? 0, player.stats.STR ?? 0)
      : player.stats[statKey] ?? 0;
  const damageDie = skill?.damageDie ?? player.weapon.damageDie;
  const attackName = skill ? skill.nameTh : player.weapon.name;

  const rawD20 = rollD20();
  const total = rawD20 + statMod;
  const effectiveCrit = Math.min(
    skill?.critThreshold ?? 20,
    player.critThreshold ?? 20
  );
  const isCrit = rawD20 >= effectiveCrit;
  const isFumble = rawD20 === 1;
  const hit = isCrit || (!isFumble && total >= enemy.ac);

  const outcome: RollOutcome = isCrit
    ? "crit_success"
    : isFumble
    ? "crit_fail"
    : hit
    ? "success"
    : "fail";

  let damage = 0;
  if (hit) {
    const baseDmg = rollDamage(damageDie, statMod, isCrit).total;
    damage =
      baseDmg + (player.bonusDamage ?? 0) + (skill?.bonusDamage ?? 0);
  }

  const updatedEnemies = state.combat.enemies.map((e) =>
    e.id === enemyId ? { ...e, hp: Math.max(0, e.hp - damage) } : e
  );
  const aliveCount = updatedEnemies.filter((e) => e.hp > 0).length;
  const victory = aliveCount === 0;

  const updatedPlayer: Player = {
    ...player,
    mp: skill ? Math.max(0, player.mp - skill.mpCost) : player.mp,
  };

  const rollResult: DiceRollResult = {
    raw: rawD20,
    modifier: statMod,
    stat: statKey,
    total,
    dc: enemy.ac,
    outcome,
    reason: `${attackName} ใส่ ${enemy.name}`,
  };

  const summary = hit
    ? `${player.name} ใช้ ${attackName} โจมตี ${enemy.name}${
        isCrit ? " (Critical Hit!)" : ""
      } ทำดาเมจ ${damage} หน่วย`
    : `${player.name} ใช้ ${attackName} โจมตี ${enemy.name} แต่พลาดเป้า`;

  let nextLogs = pushLogs(
    state.recentLogs,
    createCombatLog("roll", summary, rollResult)
  );

  if (victory) {
    nextLogs = pushLogs(
      nextLogs,
      createCombatLog("system", "ชัยชนะ! ศัตรูทั้งหมดถูกกำจัดแล้ว กลับสู่โหมดสำรวจ")
    );
  }

  const nextState: GameState = {
    ...state,
    mode: victory ? "exploration" : "combat",
    players: [updatedPlayer, ...state.players.slice(1)],
    combat: victory
      ? {
          ...state.combat,
          round: 1,
          turnOrder: [],
          currentTurnIndex: 0,
          movesRemaining: 4,
          actionUsed: false,
          playerAcBonus: 0,
          enemies: [],
        }
      : {
          ...state.combat,
          actionUsed: true,
          enemies: updatedEnemies,
        },
    recentLogs: nextLogs,
  };

  return { state: nextState, summary, outcome, hit, damage, victory };
}

export function playerUseSupportSkill(
  state: GameState,
  skill: Skill
): { state: GameState; summary: string } | null {
  const player = state.players[0];
  if (
    !player ||
    state.mode !== "combat" ||
    state.combat.actionUsed ||
    player.mp < skill.mpCost
  ) {
    return null;
  }

  let updatedPlayer: Player = {
    ...player,
    mp: Math.max(0, player.mp - skill.mpCost),
  };
  let nextAcBonus = state.combat.playerAcBonus;
  let summary = "";

  if (skill.type === "heal") {
    const healAmt = rollDie(6) + 2;
    const newHp = Math.min(player.maxHp, player.hp + healAmt);
    const actual = newHp - player.hp;
    updatedPlayer = { ...updatedPlayer, hp: newHp };
    summary = `${player.name} ใช้สกิล ${skill.nameTh} ฟื้นฟู ${actual} HP`;
  } else {
    nextAcBonus += 2;
    summary = `${player.name} ใช้สกิล ${skill.nameTh} เพิ่ม AC +2 จนจบเทิร์นศัตรู`;
  }

  return {
    state: {
      ...state,
      players: [updatedPlayer, ...state.players.slice(1)],
      combat: {
        ...state.combat,
        actionUsed: true,
        playerAcBonus: nextAcBonus,
      },
      recentLogs: pushLogs(state.recentLogs, createCombatLog("system", summary)),
    },
    summary,
  };
}

export function playerDash(state: GameState): GameState {
  if (state.mode !== "combat" || state.combat.actionUsed) return state;
  const player = state.players[0];
  const logText = `${player?.name ?? "ผู้เล่น"} ใช้ Dash เพิ่มระยะเดินอีก 4 ช่อง`;

  return {
    ...state,
    combat: {
      ...state.combat,
      actionUsed: true,
      movesRemaining: state.combat.movesRemaining + 4,
    },
    recentLogs: pushLogs(state.recentLogs, createCombatLog("system", logText)),
  };
}

export function runEnemyTurns(
  state: GameState
): { state: GameState; summary: string } {
  const player = state.players[0];
  if (!player || state.mode !== "combat") {
    return { state, summary: "" };
  }

  let playerHp = player.hp;
  const effectiveAc = player.ac + state.combat.playerAcBonus;
  const obstacles = state.combat.obstacles;
  const gridSize = state.combat.gridSize;

  const updatedEnemies = state.combat.enemies.map((e) => ({ ...e }));
  const events: string[] = [];

  for (let idx = 0; idx < updatedEnemies.length; idx++) {
    const enemy = updatedEnemies[idx];
    if (enemy.hp <= 0) continue;

    // Move up to 3 tiles toward player if not adjacent
    for (let step = 0; step < 3; step++) {
      if (getManhattanDistance(enemy.position, player.position) <= 1) break;

      const occupied = new Set<string>([
        `${player.position.x},${player.position.y}`,
        ...obstacles.map((o) => `${o.x},${o.y}`),
        ...updatedEnemies
          .filter((other, oIdx) => oIdx !== idx && other.hp > 0)
          .map((other) => `${other.position.x},${other.position.y}`),
      ]);

      const candidates = [
        { x: enemy.position.x + 1, y: enemy.position.y },
        { x: enemy.position.x - 1, y: enemy.position.y },
        { x: enemy.position.x, y: enemy.position.y + 1 },
        { x: enemy.position.x, y: enemy.position.y - 1 },
      ].filter(
        (p) =>
          p.x >= 0 &&
          p.y >= 0 &&
          p.x < gridSize &&
          p.y < gridSize &&
          !occupied.has(`${p.x},${p.y}`)
      );

      if (candidates.length === 0) break;

      candidates.sort(
        (a, b) =>
          getManhattanDistance(a, player.position) -
          getManhattanDistance(b, player.position)
      );

      if (
        getManhattanDistance(candidates[0], player.position) <
        getManhattanDistance(enemy.position, player.position)
      ) {
        enemy.position = candidates[0];
      } else {
        break;
      }
    }

    // Attack if adjacent
    if (getManhattanDistance(enemy.position, player.position) <= 1 && playerHp > 0) {
      const raw = rollD20();
      const total = raw + enemy.attackBonus;
      const isCrit = raw === 20;
      const hit = isCrit || (raw !== 1 && total >= effectiveAc);

      if (hit) {
        const dmg = rollDamage(enemy.damageDie, 1, isCrit).total;
        playerHp = Math.max(0, playerHp - dmg);
        events.push(
          `${enemy.name} โจมตีโดน (${total} vs AC ${effectiveAc}) สร้างดาเมจ ${dmg} HP`
        );
      } else {
        events.push(`${enemy.name} โจมตีพลาด (${total} vs AC ${effectiveAc})`);
      }
    }
  }

  const nextRound = state.combat.round + 1;
  const summary =
    events.length > 0
      ? events.join(" | ")
      : "ศัตรูขยับเข้าใกล้ท่ามกลางหมอกทมิฬ";

  const logsToAdd: GameLogEntry[] = [
    createCombatLog("system", `เทิร์นศัตรู (Round ${state.combat.round}): ${summary}`),
  ];

  if (playerHp <= 0) {
    logsToAdd.push(
      createCombatLog(
        "system",
        `${player.name} หมดสติ! (0 HP) — คุณสามารถดื่มยาหรือเริ่มเกมใหม่ได้`
      )
    );
  }

  return {
    state: {
      ...state,
      players: [{ ...player, hp: playerHp }, ...state.players.slice(1)],
      combat: {
        ...state.combat,
        round: nextRound,
        movesRemaining: 4,
        actionUsed: false,
        playerAcBonus: 0,
        enemies: updatedEnemies,
      },
      recentLogs: pushLogs(state.recentLogs, ...logsToAdd),
    },
    summary,
  };
}
