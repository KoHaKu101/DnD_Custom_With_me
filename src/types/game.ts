export type StatKey = "STR" | "DEX" | "INT" | "CHA";

export type CharacterClass =
  | "warrior"
  | "rogue"
  | "mage"
  | "samurai"
  | "gunslinger";

export type CharacterGender = "male" | "female" | "nonbinary";

export type CharacterRace = "human" | "elf" | "dwarf" | "tiefling";

export type GameMode = "exploration" | "combat";

export type AreaSafety = "safe" | "risky" | "danger";

export type DamageDie = "1d6" | "1d8" | "1d10";

export interface Skill {
  id: string;
  name: string;
  nameTh: string;
  mpCost: number;
  description: string;
  damageDie?: DamageDie;
  stat?: StatKey;
  type: "attack" | "heal" | "buff";
  range?: number;
  critThreshold?: number;
  bonusDamage?: number;
}

export interface InventoryItem {
  id: string;
  name: string;
  nameTh: string;
  quantity: number;
  type: "potion" | "weapon" | "gear";
  description: string;
}

export interface Player {
  id: string;
  name: string;
  level: number;
  shortRestsRemaining: number;
  gender: CharacterGender;
  genderNameTh: string;
  raceId: CharacterRace;
  raceNameTh: string;
  racialTrait: string;
  classId: CharacterClass;
  classNameTh: string;
  baseClass: CharacterClass;
  currentClass: string;
  currentClassId: string;
  classTier: 1 | 2 | 3;
  attackRange: number;
  bonusDamage: number;
  critThreshold: number;
  personality: string;
  backstory: string;
  avatarUrl: string;
  portraitUrl?: string;
  stats: Record<StatKey, number>;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  ac: number;
  weapon: {
    name: string;
    damageDie: DamageDie;
    stat: StatKey;
  };
  skills: Skill[];
  inventory: InventoryItem[];
  position: { x: number; y: number };
}

export interface Enemy {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  ac: number;
  attackBonus: number;
  damageDie: DamageDie;
  position: { x: number; y: number };
}

export interface SpawnEnemyTemplate {
  name: string;
  hp: number;
  ac: number;
  attackBonus?: number;
  damageDie?: DamageDie;
}

export interface StoryState {
  currentAnchor: string;
  summary: string;
  worldFlags: Record<string, string | boolean | number>;
  visitedLocations?: string[];
}

export interface CombatState {
  gridSize: number;
  round: number;
  turnOrder: string[];
  currentTurnIndex: number;
  movesRemaining: number;
  actionUsed: boolean;
  playerAcBonus: number;
  obstacles: { x: number; y: number }[];
  enemies: Enemy[];
}

export type RollOutcome = "crit_success" | "success" | "fail" | "crit_fail";

export interface DiceRollResult {
  raw: number;
  modifier: number;
  stat: StatKey;
  total: number;
  dc: number;
  outcome: RollOutcome;
  reason: string;
}

export interface PendingRoll {
  stat: StatKey;
  dc: number;
  reason: string;
  originalAction: string;
}

export interface GameLogEntry {
  id: string;
  timestamp: number;
  type: "dm" | "player" | "roll" | "system";
  text: string;
  roll?: DiceRollResult;
}

export interface GameState {
  sessionId: string;
  mode: GameMode;
  areaSafety: AreaSafety;
  pendingLevelUp: boolean;
  story: StoryState;
  players: Player[];
  combat: CombatState;
  recentLogs: GameLogEntry[];
  pendingRoll: PendingRoll | null;
  suggestedActions: string[];
  lastNarration: string;
}

export interface AIDMResponse {
  narration: string;
  requireRoll: {
    needed: boolean;
    stat: StatKey;
    dc: number;
    reason: string;
  };
  modeChange: "none" | "combat" | "exploration";
  spawnEnemies: SpawnEnemyTemplate[];
  flagUpdates: Record<string, string | boolean | number>;
  suggestedActions: string[];
  areaSafety: AreaSafety;
  levelUp: boolean;
}

export interface DMRequestPayload {
  state: GameState;
  actionType: "start" | "action" | "roll_result" | "combat_narration";
  playerAction?: string;
  rollResult?: DiceRollResult;
  combatSummary?: string;
}
