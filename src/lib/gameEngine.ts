import { startCombat } from "@/lib/combatEngine";
import {
  CLASS_CONFIGS,
  GENDER_CONFIGS,
  getEvolutionOptions,
  RACE_CONFIGS,
} from "@/lib/constants";
import { rollDie } from "@/lib/dice";
import { resolveLocationId } from "@/lib/mapData";
import type {
  AIDMResponse,
  AreaSafety,
  CharacterClass,
  CharacterGender,
  CharacterRace,
  Enemy,
  GameLogEntry,
  GameState,
  Player,
  StatKey,
} from "@/types/game";

export const STORAGE_KEY = "lite_dnd_ai_game_state_v1";

function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
}

/**
 * Creates a player using deterministic Lite D&D formulas + racial bonuses:
 * Max HP = 10 + (STR * 3) + race.hpBonus
 * AC = 10 + DEX + race.acBonus
 * MP = 6 + race.mpBonus
 */
export function createPlayer(
  name: string,
  classId: CharacterClass,
  stats: Record<StatKey, number>,
  gender: CharacterGender = "male",
  raceId: CharacterRace = "human",
  personality = "",
  backstory = "",
  avatarUrl = ""
): Player {
  const cfg = CLASS_CONFIGS[classId];
  const genderCfg = GENDER_CONFIGS[gender];
  const raceCfg = RACE_CONFIGS[raceId];

  const maxHp = 10 + stats.STR * 3 + raceCfg.hpBonus;
  const ac = 10 + stats.DEX + raceCfg.acBonus;
  const maxMp = 6 + raceCfg.mpBonus;

  return {
    id: createId("player"),
    name: name.trim(),
    level: 1,
    shortRestsRemaining: 2,
    gender,
    genderNameTh: genderCfg.nameTh,
    raceId,
    raceNameTh: raceCfg.nameTh,
    racialTrait: raceCfg.trait,
    classId,
    classNameTh: cfg.nameTh,
    baseClass: classId,
    currentClass: cfg.nameTh,
    currentClassId: classId,
    classTier: 1,
    attackRange: cfg.attackRange,
    bonusDamage: 0,
    critThreshold: 20,
    personality: personality.trim(),
    backstory: backstory.trim(),
    avatarUrl: avatarUrl.trim(),
    stats: { ...stats },
    hp: maxHp,
    maxHp,
    mp: maxMp,
    maxMp,
    ac,
    weapon: { ...cfg.weapon },
    skills: cfg.skills.map((s) => ({ ...s })),
    inventory: cfg.startingInventory.map((item) => ({ ...item })),
    position: { x: 1, y: 6 },
  };
}

export function createInitialGameState(player: Player): GameState {
  return {
    sessionId: createId("session"),
    mode: "exploration",
    areaSafety: "safe",
    pendingLevelUp: false,
    story: {
      currentAnchor: "โรงเตี๊ยมหมอกทมิฬ (The Obsidian Hearth)",
      summary: "นักผจญภัยเพิ่งมาถึงหมู่บ้านชายขอบต้องสาปเพื่อสืบหาต้นตอของหมอกมืด",
      worldFlags: {},
      visitedLocations: ["hearth"],
    },
    players: [player],
    combat: {
      gridSize: 8,
      round: 1,
      turnOrder: [],
      currentTurnIndex: 0,
      movesRemaining: 4,
      actionUsed: false,
      playerAcBonus: 0,
      obstacles: [],
      enemies: [],
    },
    recentLogs: [],
    pendingRoll: null,
    suggestedActions: [],
    lastNarration: "",
  };
}

export function appendLog(
  logs: GameLogEntry[],
  entry: Omit<GameLogEntry, "id" | "timestamp">
): GameLogEntry[] {
  const next: GameLogEntry = {
    ...entry,
    id: createId("log"),
    timestamp: Date.now(),
  };
  return [...logs, next].slice(-40);
}

export function applyDMResponse(
  state: GameState,
  dm: AIDMResponse,
  originalAction?: string
): GameState {
  let nextLogs = appendLog(state.recentLogs, {
    type: "dm",
    text: dm.narration,
  });

  if (dm.levelUp) {
    nextLogs = appendLog(nextLogs, {
      type: "system",
      text: "เลเวลอัป! คุณผ่านบททดสอบสำคัญแล้ว เลือกอัปค่าพลังได้เลย",
    });
  }

  const mergedFlags = {
    ...state.story.worldFlags,
    ...dm.flagUpdates,
  };

  const nextAnchor =
    typeof dm.flagUpdates?.location === "string" && dm.flagUpdates.location.trim()
      ? dm.flagUpdates.location.trim()
      : state.story.currentAnchor;

  const resolvedLocId = resolveLocationId(nextAnchor);
  const prevVisited = state.story.visitedLocations ?? ["hearth"];
  const visitedLocations = prevVisited.includes(resolvedLocId)
    ? prevVisited
    : [...prevVisited, resolvedLocId];

  const pendingRoll = dm.requireRoll?.needed
    ? {
        stat: dm.requireRoll.stat,
        dc: dm.requireRoll.dc,
        reason: dm.requireRoll.reason,
        originalAction: originalAction || dm.requireRoll.reason,
      }
    : null;

  const suggestedActions =
    dm.suggestedActions && dm.suggestedActions.length > 0
      ? dm.suggestedActions.slice(0, 3)
      : ["สำรวจพื้นที่รอบตัว", "พูดคุยกับผู้คนใกล้เคียง", "เตรียมอาวุธให้พร้อม"];

  let nextState: GameState = {
    ...state,
    areaSafety: dm.areaSafety ?? state.areaSafety,
    pendingLevelUp: state.pendingLevelUp || Boolean(dm.levelUp),
    story: {
      ...state.story,
      currentAnchor: nextAnchor,
      worldFlags: mergedFlags,
      visitedLocations,
    },
    recentLogs: nextLogs,
    pendingRoll,
    suggestedActions,
    lastNarration: dm.narration,
  };

  if (dm.modeChange === "combat") {
    const spawnedEnemies: Enemy[] = (dm.spawnEnemies || []).map((tpl, idx) => ({
      id: createId(`enemy_${idx}`),
      name: tpl.name,
      hp: Math.max(1, tpl.hp),
      maxHp: Math.max(1, tpl.hp),
      ac: Math.max(8, tpl.ac),
      attackBonus: tpl.attackBonus ?? 2,
      damageDie: tpl.damageDie ?? "1d6",
      position: {
        x: Math.min(7, 4 + idx),
        y: Math.max(0, 1 + (idx % 3)),
      },
    }));
    nextState = startCombat(nextState, spawnedEnemies);
    nextState = {
      ...nextState,
      areaSafety: "danger",
    };
  } else if (dm.modeChange === "exploration") {
    nextState = {
      ...nextState,
      mode: "exploration",
      combat: {
        ...nextState.combat,
        round: 1,
        turnOrder: [],
        currentTurnIndex: 0,
        movesRemaining: 4,
        actionUsed: false,
        playerAcBonus: 0,
        enemies: [],
      },
    };
  }

  return nextState;
}

/**
 * Deterministic Health Potion usage: heals 1d6 + 2 HP.
 */
export function drinkHealthPotion(
  state: GameState
): { state: GameState; healed: number; logText: string } | null {
  const player = state.players[0];
  if (!player) return null;

  const potionIndex = player.inventory.findIndex(
    (item) => item.type === "potion" && item.quantity > 0
  );
  if (potionIndex === -1) return null;
  if (player.hp >= player.maxHp) return null;

  const healAmount = rollDie(6) + 2;
  const newHp = Math.min(player.maxHp, player.hp + healAmount);
  const actualHealed = newHp - player.hp;

  const updatedInventory = player.inventory.map((item, idx) =>
    idx === potionIndex ? { ...item, quantity: item.quantity - 1 } : item
  );

  const updatedPlayer: Player = {
    ...player,
    hp: newHp,
    inventory: updatedInventory,
  };

  const logText = `${player.name} ดื่มยาฟื้นพลัง ฟื้นฟู ${actualHealed} HP (${newHp}/${player.maxHp})`;

  const nextState: GameState = {
    ...state,
    players: [updatedPlayer, ...state.players.slice(1)],
    recentLogs: appendLog(state.recentLogs, {
      type: "system",
      text: logText,
    }),
  };

  return { state: nextState, healed: actualHealed, logText };
}

/**
 * Deterministic Short Rest: heals 50% of Max HP (rounded up) and consumes 1 shortRestRemaining.
 */
export function performShortRest(state: GameState): GameState | null {
  const player = state.players[0];
  if (
    !player ||
    state.mode !== "exploration" ||
    state.areaSafety === "danger" ||
    player.shortRestsRemaining <= 0
  ) {
    return null;
  }

  const healAmt = Math.ceil(player.maxHp * 0.5);
  const newHp = Math.min(player.maxHp, player.hp + healAmt);
  const actualHealed = newHp - player.hp;
  const remaining = player.shortRestsRemaining - 1;

  const updatedPlayer: Player = {
    ...player,
    hp: newHp,
    shortRestsRemaining: remaining,
  };

  return {
    ...state,
    players: [updatedPlayer, ...state.players.slice(1)],
    recentLogs: appendLog(state.recentLogs, {
      type: "system",
      text: `${player.name} พักสั้น (Short Rest) ฟื้นฟู ${actualHealed} HP (${newHp}/${player.maxHp}) • เหลือสิทธิ์พักสั้น ${remaining}/2`,
    }),
  };
}

/**
 * Deterministic Long Rest (safe or passed ambush check): restores 100% HP & MP and resets short rests to 2.
 */
export function performLongRestSafe(state: GameState): GameState {
  const player = state.players[0];
  if (!player) return state;

  const updatedPlayer: Player = {
    ...player,
    hp: player.maxHp,
    mp: player.maxMp,
    shortRestsRemaining: 2,
  };

  return {
    ...state,
    players: [updatedPlayer, ...state.players.slice(1)],
    recentLogs: appendLog(state.recentLogs, {
      type: "system",
      text: `${player.name} พักยาว (Long Rest) ฟื้นฟู HP (${player.maxHp}/${player.maxHp}) และ MP (${player.maxMp}/${player.maxMp}) เต็ม 100% พร้อมรีเซ็ตพักสั้น 2/2`,
    }),
  };
}

/**
 * Deterministic Milestone Level Up:
 * Level +1, Max HP +5 (plus +3 if STR chosen), current HP +gain, Max MP +2, current MP +2, AC +1 if DEX chosen.
 */
export function applyLevelUp(
  state: GameState,
  chosenStat: StatKey,
  evolutionId?: string
): GameState {
  const player = state.players[0];
  if (!player) return state;

  const newLevel = player.level + 1;
  const newStatVal = (player.stats[chosenStat] ?? 0) + 1;

  const evolutions = getEvolutionOptions(player.currentClassId, newLevel);
  const chosenEvolution = evolutionId
    ? evolutions.find((e) => e.id === evolutionId)
    : evolutions[0];

  const hpGain =
    5 + (chosenStat === "STR" ? 3 : 0) + (chosenEvolution?.hpBonus ?? 0);
  const mpGain = 2 + (chosenEvolution?.mpBonus ?? 0);
  const acGain =
    (chosenStat === "DEX" ? 1 : 0) + (chosenEvolution?.acBonus ?? 0);

  const newMaxHp = player.maxHp + hpGain;
  const newHp = Math.min(newMaxHp, player.hp + hpGain);
  const newMaxMp = player.maxMp + mpGain;
  const newMp = Math.min(newMaxMp, player.mp + mpGain);
  const newAc = player.ac + acGain;

  const updatedSkills = chosenEvolution
    ? [...player.skills, { ...chosenEvolution.newSkill }]
    : player.skills;

  const updatedPlayer: Player = {
    ...player,
    level: newLevel,
    stats: {
      ...player.stats,
      [chosenStat]: newStatVal,
    },
    currentClass: chosenEvolution ? chosenEvolution.nameTh : player.currentClass,
    currentClassId: chosenEvolution
      ? chosenEvolution.id
      : player.currentClassId,
    classTier: chosenEvolution ? chosenEvolution.targetTier : player.classTier,
    attackRange:
      (player.attackRange ?? 1) + (chosenEvolution?.rangeBonus ?? 0),
    bonusDamage:
      (player.bonusDamage ?? 0) + (chosenEvolution?.damageBonus ?? 0),
    critThreshold: chosenEvolution?.critThreshold
      ? Math.min(player.critThreshold ?? 20, chosenEvolution.critThreshold)
      : player.critThreshold ?? 20,
    skills: updatedSkills,
    maxHp: newMaxHp,
    hp: newHp,
    maxMp: newMaxMp,
    mp: newMp,
    ac: newAc,
  };

  const evoText = chosenEvolution
    ? ` • วิวัฒนาการคลาสเป็น "${chosenEvolution.nameTh}" (Tier ${chosenEvolution.targetTier}) ปลดล็อกสกิล ${chosenEvolution.newSkill.nameTh}!`
    : "";

  return {
    ...state,
    pendingLevelUp: false,
    players: [updatedPlayer, ...state.players.slice(1)],
    recentLogs: appendLog(state.recentLogs, {
      type: "system",
      text: `${player.name} อัปเลเวลเป็น Lv.${newLevel}! (+1 ${chosenStat}, Max HP +${hpGain}, Max MP +${mpGain}${acGain > 0 ? `, AC +${acGain}` : ""})${evoText}`,
    }),
  };
}

export function saveGameState(state: GameState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function loadGameState(): GameState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    if (!parsed || !Array.isArray(parsed.players) || parsed.players.length === 0) {
      return null;
    }
    return {
      ...parsed,
      areaSafety: (["safe", "risky", "danger"].includes(parsed.areaSafety)
        ? parsed.areaSafety
        : "safe") as AreaSafety,
      pendingLevelUp: Boolean(parsed.pendingLevelUp),
      players: parsed.players.map((p) => ({
        ...p,
        level: p.level ?? 1,
        shortRestsRemaining: p.shortRestsRemaining ?? 2,
        gender: p.gender ?? "male",
        genderNameTh: p.genderNameTh ?? GENDER_CONFIGS[p.gender ?? "male"].nameTh,
        raceId: p.raceId ?? "human",
        raceNameTh: p.raceNameTh ?? RACE_CONFIGS[p.raceId ?? "human"].nameTh,
        racialTrait: p.racialTrait ?? RACE_CONFIGS[p.raceId ?? "human"].trait,
        personality: p.personality ?? "",
        backstory: p.backstory ?? "",
        avatarUrl: p.avatarUrl || p.portraitUrl || "",
        baseClass: p.baseClass ?? p.classId,
        currentClass: p.currentClass ?? p.classNameTh,
        currentClassId: p.currentClassId ?? p.classId,
        classTier: p.classTier ?? 1,
        attackRange:
          p.attackRange ?? CLASS_CONFIGS[p.classId]?.attackRange ?? 1,
        bonusDamage: p.bonusDamage ?? 0,
        critThreshold: p.critThreshold ?? 20,
      })),
      story: {
        ...parsed.story,
        visitedLocations: parsed.story?.visitedLocations ?? [
          resolveLocationId(parsed.story?.currentAnchor || ""),
        ],
      },
      combat: {
        gridSize: parsed.combat?.gridSize ?? 8,
        round: parsed.combat?.round ?? 1,
        turnOrder: parsed.combat?.turnOrder ?? [],
        currentTurnIndex: parsed.combat?.currentTurnIndex ?? 0,
        movesRemaining: parsed.combat?.movesRemaining ?? 4,
        actionUsed: parsed.combat?.actionUsed ?? false,
        playerAcBonus: parsed.combat?.playerAcBonus ?? 0,
        obstacles: parsed.combat?.obstacles ?? [],
        enemies: parsed.combat?.enemies ?? [],
      },
    };
  } catch {
    return null;
  }
}

export function clearGameState(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
