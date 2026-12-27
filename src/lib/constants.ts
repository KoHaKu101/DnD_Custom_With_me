import type {
  CharacterClass,
  CharacterGender,
  CharacterRace,
  DamageDie,
  InventoryItem,
  Skill,
  StatKey,
} from "@/types/game";

export const STAT_POOL = [3, 2, 1, 0] as const;

export const STAT_KEYS: StatKey[] = ["STR", "DEX", "INT", "CHA"];

export const STAT_META: Record<
  StatKey,
  { label: string; labelTh: string; description: string }
> = {
  STR: {
    label: "Strength",
    labelTh: "พละกำลัง",
    description: "เพิ่ม Max HP, พลังโจมตีระยะประชิด และการงัดแงะ",
  },
  DEX: {
    label: "Dexterity",
    labelTh: "ความคล่องตัว",
    description: "เพิ่ม AC (เกราะ), Initiative, การหลบหลีก และลอบเร้น",
  },
  INT: {
    label: "Intelligence",
    labelTh: "สติปัญญา",
    description: "พลังเวทมนตร์, การสืบสวน, ความรู้โบราณ และถอดรหัส",
  },
  CHA: {
    label: "Charisma",
    labelTh: "เสน่ห์",
    description: "การเจรจา, ข่มขู่, โน้มน้าวใจ และอ่านท่าที NPC",
  },
};

export function getDCLabel(dc: number): { label: string; colorClass: string } {
  if (dc <= 10) return { label: "Easy", colorClass: "text-emerald-400 border-emerald-500/40 bg-emerald-950/40" };
  if (dc <= 13) return { label: "Medium", colorClass: "text-amber-300 border-amber-500/40 bg-amber-950/40" };
  if (dc <= 16) return { label: "Hard", colorClass: "text-orange-400 border-orange-500/40 bg-orange-950/40" };
  return { label: "Extreme", colorClass: "text-rose-400 border-rose-500/40 bg-rose-950/40" };
}

export interface ClassConfig {
  id: CharacterClass;
  nameEn: string;
  nameTh: string;
  portrait: string;
  tagline: string;
  attackRange: number;
  recommendedStats: Record<StatKey, number>;
  weapon: {
    name: string;
    damageDie: DamageDie;
    stat: StatKey;
  };
  skills: Skill[];
  startingInventory: InventoryItem[];
}

const BASE_POTION: InventoryItem = {
  id: "health_potion",
  name: "Health Potion",
  nameTh: "ยาฟื้นพลัง",
  quantity: 2,
  type: "potion",
  description: "ฟื้นฟู HP ทันที 1d6 + 2 หน่วย",
};

export const CLASS_CONFIGS: Record<CharacterClass, ClassConfig> = {
  warrior: {
    id: "warrior",
    nameEn: "Warrior",
    nameTh: "นักรบ",
    portrait: "/images/classes/warrior.jpg",
    tagline: "แนวหน้าผู้ยืนหยัดด้วยคมดาบและเกราะเหล็ก",
    attackRange: 1,
    recommendedStats: { STR: 3, DEX: 2, CHA: 1, INT: 0 },
    weapon: {
      name: "Longsword (ดาบยาว)",
      damageDie: "1d8",
      stat: "STR",
    },
    skills: [
      {
        id: "power_strike",
        name: "Power Strike",
        nameTh: "ฟันผ่าปฐพี",
        mpCost: 2,
        description: "ฟาดฟันเต็มแรง สร้างความเสียหาย 1d10 + STR",
        damageDie: "1d10",
        stat: "STR",
        type: "attack",
      },
      {
        id: "second_wind",
        name: "Second Wind",
        nameTh: "ลมหายใจฮึดสู้",
        mpCost: 2,
        description: "ฟื้นพลังกายให้ตนเอง 1d6 + 2 HP",
        type: "heal",
      },
    ],
    startingInventory: [
      { ...BASE_POTION },
      {
        id: "torch",
        name: "Iron Torch",
        nameTh: "คบเพลิงเหล็ก",
        quantity: 1,
        type: "gear",
        description: "ส่องสว่างในความมืดมิด",
      },
    ],
  },
  rogue: {
    id: "rogue",
    nameEn: "Rogue",
    nameTh: "โจรเงา",
    portrait: "/images/classes/rogue.jpg",
    tagline: "นักลอบเร้นผู้ว่องไวและโจมตีจุดตายอย่างแม่นยำ",
    attackRange: 1,
    recommendedStats: { DEX: 3, CHA: 2, INT: 1, STR: 0 },
    weapon: {
      name: "Twin Daggers (มีดคู่)",
      damageDie: "1d6",
      stat: "DEX",
    },
    skills: [
      {
        id: "sneak_attack",
        name: "Sneak Attack",
        nameTh: "แทงจุดตาย",
        mpCost: 2,
        description: "โจมตีจากมุมอับ สร้างความเสียหาย 1d10 + DEX",
        damageDie: "1d10",
        stat: "DEX",
        type: "attack",
      },
      {
        id: "shadow_step",
        name: "Shadow Step",
        nameTh: "ย่างก้าวเงา",
        mpCost: 2,
        description: "เคลื่อนที่หลบหลีกอย่างรวดเร็ว เพิ่มโอกาสหลบการโจมตี",
        type: "buff",
      },
    ],
    startingInventory: [
      { ...BASE_POTION },
      {
        id: "lockpick",
        name: "Thieves' Tools",
        nameTh: "ชุดสะเดาะกุญแจ",
        quantity: 1,
        type: "gear",
        description: "ช่วยเปิดหีบหรือประตูที่ล็อกอยู่",
      },
    ],
  },
  mage: {
    id: "mage",
    nameEn: "Mage",
    nameTh: "จอมเวท",
    portrait: "/images/classes/mage.jpg",
    tagline: "ผู้หยั่งรู้ศาสตร์มืดและเปลวเพลิงอาร์เคน",
    attackRange: 4,
    recommendedStats: { INT: 3, DEX: 2, CHA: 1, STR: 0 },
    weapon: {
      name: "Arcane Staff (คทาอาร์เคน)",
      damageDie: "1d6",
      stat: "INT",
    },
    skills: [
      {
        id: "firebolt",
        name: "Firebolt",
        nameTh: "ศรอัคคี",
        mpCost: 2,
        description: "ยิงลูกไฟเวทมนตร์ สร้างความเสียหาย 1d10 + INT",
        damageDie: "1d10",
        stat: "INT",
        type: "attack",
      },
      {
        id: "arcane_shield",
        name: "Arcane Shield",
        nameTh: "โล่อาร์เคน",
        mpCost: 2,
        description: "สร้างม่านพลังเวทป้องกันตัวชั่วคราว",
        type: "buff",
      },
    ],
    startingInventory: [
      { ...BASE_POTION },
      {
        id: "grimoire",
        name: "Tattered Grimoire",
        nameTh: "ตำราเวทเก่าแก่",
        quantity: 1,
        type: "gear",
        description: "บันทึกอักขระต้องห้ามและเบาะแสโบราณ",
      },
    ],
  },
  samurai: {
    id: "samurai",
    nameEn: "Samurai",
    nameTh: "ซามูไร",
    portrait: "/images/classes/warrior.jpg",
    tagline: "นักรบผู้ยึดมั่นในวิถีดาบ ปลิดชีพศัตรูในพริบตาเดียว",
    attackRange: 1,
    recommendedStats: { DEX: 3, STR: 2, CHA: 1, INT: 0 },
    weapon: {
      name: "Katana (ดาบคาตานะ)",
      damageDie: "1d8",
      stat: "DEX",
    },
    skills: [
      {
        id: "iaijutsu",
        name: "Iaijutsu",
        nameTh: "ชักดาบไว",
        mpCost: 2,
        description: "ชักดาบฟันฉับพลัน 1d10 + DEX/STR (ติดคริเมื่อทอย 19-20)",
        damageDie: "1d10",
        stat: "DEX",
        type: "attack",
        critThreshold: 19,
      },
      {
        id: "zanshin",
        name: "Zanshin",
        nameTh: "ตั้งรับจิตนิ่ง",
        mpCost: 2,
        description: "ตั้งสมาธิป้องกัน เพิ่ม AC +2 จนจบเทิร์นศัตรู",
        type: "buff",
      },
    ],
    startingInventory: [
      { ...BASE_POTION },
      {
        id: "whetstone",
        name: "Obsidian Whetstone",
        nameTh: "หินลับดาบออบซิเดียน",
        quantity: 1,
        type: "gear",
        description: "รักษาความคมกริบของใบมีดคาตานะ",
      },
    ],
  },
  gunslinger: {
    id: "gunslinger",
    nameEn: "Gunslinger",
    nameTh: "มือปืน",
    portrait: "/images/classes/rogue.jpg",
    tagline: "จอมแม่นปืนผู้ถือครองอาวุธดินปืนต้องห้าม ระยะยิงไกลถึง 5 ช่อง",
    attackRange: 5,
    recommendedStats: { DEX: 3, INT: 2, CHA: 1, STR: 0 },
    weapon: {
      name: "Flintlock Revolver (ปืนคาบศิลา)",
      damageDie: "1d8",
      stat: "DEX",
    },
    skills: [
      {
        id: "quick_draw",
        name: "Quick Draw",
        nameTh: "ยิงสกัดจุดตาย",
        mpCost: 2,
        description: "ชักปืนยิงระยะ 5 ช่อง สร้างความเสียหาย 1d10 + DEX",
        damageDie: "1d10",
        stat: "DEX",
        type: "attack",
        range: 5,
      },
      {
        id: "tactical_roll",
        name: "Tactical Roll",
        nameTh: "กลิ้งหลบกระสุน",
        mpCost: 2,
        description: "กลิ้งตัวหลบหลีก เพิ่ม AC +2 จนจบเทิร์นศัตรู",
        type: "buff",
      },
    ],
    startingInventory: [
      { ...BASE_POTION },
      {
        id: "gunpowder",
        name: "Black Powder Pouch",
        nameTh: "ถุงดินปืนและกระสุนเงิน",
        quantity: 1,
        type: "gear",
        description: "กระสุนสำหรับต่อกรกับอสูรกายแห่งหมอกทมิฬ",
      },
    ],
  },
};

export interface ClassEvolutionOption {
  id: string;
  nameTh: string;
  nameEn: string;
  targetLevel: 3 | 6;
  targetTier: 2 | 3;
  tagline: string;
  bonusSummary: string;
  acBonus?: number;
  hpBonus?: number;
  mpBonus?: number;
  damageBonus?: number;
  rangeBonus?: number;
  critThreshold?: number;
  newSkill: Skill;
}

export const CLASS_EVOLUTIONS: Record<string, ClassEvolutionOption[]> = {
  // === SAMURAI ===
  samurai: [
    {
      id: "samurai_wind",
      nameTh: "ดาบวายุ",
      nameEn: "Wind Blade",
      targetLevel: 3,
      targetTier: 2,
      tagline: "วิถีดาบแห่งสายลม เน้นความเร็วและการปัดป้อง (AC +1)",
      bonusSummary: "AC +1 • ปลดล็อกสกิล เพลงดาบวายุ",
      acBonus: 1,
      newSkill: {
        id: "gale_slash",
        name: "Gale Slash",
        nameTh: "เพลงดาบวายุ",
        mpCost: 2,
        description: "ฟาดฟันดุจพายุ 1d10 + DEX/STR (ติดคริ 19-20)",
        damageDie: "1d10",
        stat: "DEX",
        type: "attack",
        critThreshold: 19,
      },
    },
    {
      id: "samurai_demon",
      nameTh: "ดาบอสูร",
      nameEn: "Demon Blade",
      targetLevel: 3,
      targetTier: 2,
      tagline: "ปลดปล่อยจิตสังหารแลกเลือด เพิ่มพลังทำลายทุกการฟัน (+2 ดาเมจ)",
      bonusSummary: "ดาเมจ +2 • ปลดล็อกสกิล คมดาบอสูร",
      damageBonus: 2,
      newSkill: {
        id: "oni_cleave",
        name: "Oni Cleave",
        nameTh: "คมดาบอสูร",
        mpCost: 3,
        description: "ฟันผ่าร่างด้วยจิตอสูร 1d10 + DEX/STR (+4 ดาเมจ)",
        damageDie: "1d10",
        stat: "STR",
        type: "attack",
        bonusDamage: 4,
      },
    },
  ],
  samurai_wind: [
    {
      id: "samurai_shadowless",
      nameTh: "จอมดาบไร้เงา",
      nameEn: "Shadowless Swordmaster",
      targetLevel: 6,
      targetTier: 3,
      tagline: "จุดสูงสุดแห่งดาบวายุ ฟาดฟันไร้ร่องรอยและหลบหลีกดุจสายลม",
      bonusSummary: "AC +2, คริ 18-20 • ปลดล็อก อิไอไร้เงา",
      acBonus: 2,
      critThreshold: 18,
      newSkill: {
        id: "shadowless_iai",
        name: "Shadowless Iai",
        nameTh: "อิไอไร้เงา",
        mpCost: 3,
        description: "ดาบเดียวปลิดวิญญาณ 1d10 + DEX (+5 ดาเมจ, คริ 18-20)",
        damageDie: "1d10",
        stat: "DEX",
        type: "attack",
        critThreshold: 18,
        bonusDamage: 5,
      },
    },
  ],
  samurai_demon: [
    {
      id: "samurai_blood",
      nameTh: "อสูรดาบโลหิต",
      nameEn: "Blood Demon Blademaster",
      targetLevel: 6,
      targetTier: 3,
      tagline: "วิวัฒนาการขั้นสูงสุดของดาบอสูร ทุกคมดาบสั่นสะเทือนแผ่นดิน",
      bonusSummary: "ดาเมจ +3, Max HP +6 • ปลดล็อก ระบำโลหิตอสูร",
      damageBonus: 3,
      hpBonus: 6,
      newSkill: {
        id: "blood_eclipse",
        name: "Blood Eclipse",
        nameTh: "ระบำโลหิตอสูร",
        mpCost: 3,
        description: "ฟันทำลายล้าง 1d10 + STR (+6 ดาเมจ, คริ 19-20)",
        damageDie: "1d10",
        stat: "STR",
        type: "attack",
        critThreshold: 19,
        bonusDamage: 6,
      },
    },
  ],

  // === GUNSLINGER ===
  gunslinger: [
    {
      id: "gunslinger_sniper",
      nameTh: "พลแม่นปืน",
      nameEn: "Sniper",
      targetLevel: 3,
      targetTier: 2,
      tagline: "เล็งยิงระยะไกลพิเศษ (+2 ช่อง) และเจาะจุดตายเฉียบคม (คริ 19-20)",
      bonusSummary: "ระยะยิง +2 ช่อง, คริ 19-20 • ปลดล็อก กระสุนเจาะเกราะ",
      rangeBonus: 2,
      critThreshold: 19,
      newSkill: {
        id: "piercing_shot",
        name: "Piercing Shot",
        nameTh: "กระสุนเจาะเกราะ",
        mpCost: 2,
        description: "ยิงระยะไกล 7 ช่อง 1d10 + DEX (+2 ดาเมจ, คริ 19-20)",
        damageDie: "1d10",
        stat: "DEX",
        type: "attack",
        range: 7,
        critThreshold: 19,
        bonusDamage: 2,
      },
    },
    {
      id: "gunslinger_desperado",
      nameTh: "นักดวลปืนคู่",
      nameEn: "Desperado",
      targetLevel: 3,
      targetTier: 2,
      tagline: "ปืนคู่สาดกระสุนคล่องแคล่ว ว่องไวในระยะประชิดและกลาง",
      bonusSummary: "ดาเมจ +2, AC +1 • ปลดล็อก สาดกระสุนคู่",
      damageBonus: 2,
      acBonus: 1,
      newSkill: {
        id: "twin_barrage",
        name: "Twin Barrage",
        nameTh: "สาดกระสุนคู่",
        mpCost: 2,
        description: "ลั่นไกปืนคู่ 1d10 + DEX (+3 ดาเมจ) ระยะ 5 ช่อง",
        damageDie: "1d10",
        stat: "DEX",
        type: "attack",
        range: 5,
        bonusDamage: 3,
      },
    },
  ],
  gunslinger_sniper: [
    {
      id: "gunslinger_reaper",
      nameTh: "มัจจุราชไร้เสียง",
      nameEn: "Silent Reaper",
      targetLevel: 6,
      targetTier: 3,
      tagline: "นัดเดียวดับลมหายใจจากเงามืด ระยะไกลสุดขอบกระดาน",
      bonusSummary: "คริ 18-20, ดาเมจ +3 • ปลดล็อก กระสุนปลิดชีพ",
      critThreshold: 18,
      damageBonus: 3,
      newSkill: {
        id: "deadeye_execution",
        name: "Deadeye Execution",
        nameTh: "กระสุนปลิดชีพ",
        mpCost: 3,
        description: "ยิงทะลวงหัวใจ 1d10 + DEX (+6 ดาเมจ, คริ 18-20)",
        damageDie: "1d10",
        stat: "DEX",
        type: "attack",
        range: 7,
        critThreshold: 18,
        bonusDamage: 6,
      },
    },
  ],
  gunslinger_desperado: [
    {
      id: "gunslinger_king",
      nameTh: "ราชันย์กระสุนคลั่ง",
      nameEn: "Bullet King",
      targetLevel: 6,
      targetTier: 3,
      tagline: "พายุกระสุนที่ไม่เคยหยุดยั้ง ครองสมรภูมิด้วยความบ้าคลั่ง",
      bonusSummary: "ดาเมจ +4, AC +1 • ปลดล็อก พายุรีวอลเวอร์",
      damageBonus: 4,
      acBonus: 1,
      newSkill: {
        id: "bullet_storm",
        name: "Bullet Storm",
        nameTh: "พายุรีวอลเวอร์",
        mpCost: 3,
        description: "ยิงรัว 6 นัดซ้อน 1d10 + DEX (+6 ดาเมจ) ระยะ 5 ช่อง",
        damageDie: "1d10",
        stat: "DEX",
        type: "attack",
        range: 5,
        bonusDamage: 6,
      },
    },
  ],

  // === WARRIOR ===
  warrior: [
    {
      id: "warrior_paladin",
      nameTh: "อัศวินศักดิ์สิทธิ์",
      nameEn: "Paladin",
      targetLevel: 3,
      targetTier: 2,
      tagline: "ผู้พิทักษ์แห่งแสงสว่าง เสริมเกราะแกร่งและฟื้นฟูพลัง",
      bonusSummary: "AC +1, Max HP +4 • ปลดล็อก ดาบแสงพิพากษา",
      acBonus: 1,
      hpBonus: 4,
      newSkill: {
        id: "radiant_smite",
        name: "Radiant Smite",
        nameTh: "ดาบแสงพิพากษา",
        mpCost: 2,
        description: "ฟาดฟันด้วยแสงศักดิ์สิทธิ์ 1d10 + STR (+2 ดาเมจ)",
        damageDie: "1d10",
        stat: "STR",
        type: "attack",
        bonusDamage: 2,
      },
    },
    {
      id: "warrior_berserker",
      nameTh: "นักรบคลั่ง",
      nameEn: "Berserker",
      targetLevel: 3,
      targetTier: 2,
      tagline: "ความโกรธเกรี้ยวไร้ขีดจำกัด เพิ่มพลังโจมตีรุนแรง",
      bonusSummary: "ดาเมจ +3 • ปลดล็อก ขวานทลายปฐพี",
      damageBonus: 3,
      newSkill: {
        id: "rage_cleave",
        name: "Rage Cleave",
        nameTh: "ขวานทลายปฐพี",
        mpCost: 2,
        description: "ฟาดฟันบ้าคลั่ง 1d10 + STR (+4 ดาเมจ)",
        damageDie: "1d10",
        stat: "STR",
        type: "attack",
        bonusDamage: 4,
      },
    },
  ],
  warrior_paladin: [
    {
      id: "warrior_crusader",
      nameTh: "จอมทัพศักดิ์สิทธิ์",
      nameEn: "Grand Crusader",
      targetLevel: 6,
      targetTier: 3,
      tagline: "กำแพงเหล็กแห่งความหวัง ป้องกันสมบูรณ์แบบ",
      bonusSummary: "AC +2, Max HP +6 • ปลดล็อก พิพากษาสวรรค์",
      acBonus: 2,
      hpBonus: 6,
      newSkill: {
        id: "heaven_judgment",
        name: "Heaven's Judgment",
        nameTh: "พิพากษาสวรรค์",
        mpCost: 3,
        description: "อัญเชิญแสงสวรรค์ 1d10 + STR (+5 ดาเมจ)",
        damageDie: "1d10",
        stat: "STR",
        type: "attack",
        bonusDamage: 5,
      },
    },
  ],
  warrior_berserker: [
    {
      id: "warrior_warlord",
      nameTh: "ราชันย์สงคราม",
      nameEn: "Warlord",
      targetLevel: 6,
      targetTier: 3,
      tagline: "ผู้พิชิตแห่งสมรภูมิ ไม่มีเกราะใดต้านทานได้",
      bonusSummary: "ดาเมจ +4, Max HP +6 • ปลดล็อก ทัณฑ์ราชันย์",
      damageBonus: 4,
      hpBonus: 6,
      newSkill: {
        id: "warlord_execution",
        name: "Warlord's Execution",
        nameTh: "ทัณฑ์ราชันย์",
        mpCost: 3,
        description: "ฟาดฟันทำลายล้าง 1d10 + STR (+6 ดาเมจ)",
        damageDie: "1d10",
        stat: "STR",
        type: "attack",
        bonusDamage: 6,
      },
    },
  ],

  // === ROGUE ===
  rogue: [
    {
      id: "rogue_assassin",
      nameTh: "นักฆ่าเงา",
      nameEn: "Assassin",
      targetLevel: 3,
      targetTier: 2,
      tagline: "สังหารจากมุมมืด เพิ่มโอกาสติด Critical",
      bonusSummary: "คริ 19-20, ดาเมจ +1 • ปลดล็อก มีดปลิดวิญญาณ",
      critThreshold: 19,
      damageBonus: 1,
      newSkill: {
        id: "fatal_ambush",
        name: "Fatal Ambush",
        nameTh: "มีดปลิดวิญญาณ",
        mpCost: 2,
        description: "แทงจุดตาย 1d10 + DEX (+2 ดาเมจ, คริ 19-20)",
        damageDie: "1d10",
        stat: "DEX",
        type: "attack",
        critThreshold: 19,
        bonusDamage: 2,
      },
    },
    {
      id: "rogue_phantom",
      nameTh: "จอมโจรล่องหน",
      nameEn: "Phantom Thief",
      targetLevel: 3,
      targetTier: 2,
      tagline: "ว่องไวจนสายตามองไม่ทัน เพิ่มค่าหลบหลีก",
      bonusSummary: "AC +2 • ปลดล็อก มีดเงาลวงตา",
      acBonus: 2,
      newSkill: {
        id: "mirage_strike",
        name: "Mirage Strike",
        nameTh: "มีดเงาลวงตา",
        mpCost: 2,
        description: "โจมตีลวงตา 1d10 + DEX (+2 ดาเมจ)",
        damageDie: "1d10",
        stat: "DEX",
        type: "attack",
        bonusDamage: 2,
      },
    },
  ],
  rogue_assassin: [
    {
      id: "rogue_nightreaper",
      nameTh: "มัจจุราชรัตติกาล",
      nameEn: "Night Reaper",
      targetLevel: 6,
      targetTier: 3,
      tagline: "เงาแห่งความตายที่ไม่มีเหยื่อรายใดรอดพ้น",
      bonusSummary: "คริ 18-20, ดาเมจ +3 • ปลดล็อก ปลิดชีพรัตติกาล",
      critThreshold: 18,
      damageBonus: 3,
      newSkill: {
        id: "night_reap",
        name: "Night Reap",
        nameTh: "ปลิดชีพรัตติกาล",
        mpCost: 3,
        description: "สังหารไร้เสียง 1d10 + DEX (+6 ดาเมจ, คริ 18-20)",
        damageDie: "1d10",
        stat: "DEX",
        type: "attack",
        critThreshold: 18,
        bonusDamage: 6,
      },
    },
  ],
  rogue_phantom: [
    {
      id: "rogue_shadowlord",
      nameTh: "เจ้าแห่งเงา",
      nameEn: "Shadow Lord",
      targetLevel: 6,
      targetTier: 3,
      tagline: "หลอมรวมเป็นหนึ่งเดียวกับความมืดมิด",
      bonusSummary: "AC +2, ดาเมจ +3 • ปลดล็อก เงาสังหาร",
      acBonus: 2,
      damageBonus: 3,
      newSkill: {
        id: "shadow_rend",
        name: "Shadow Rend",
        nameTh: "เงาสังหาร",
        mpCost: 3,
        description: "ฉีกกระชากจากเงามืด 1d10 + DEX (+5 ดาเมจ)",
        damageDie: "1d10",
        stat: "DEX",
        type: "attack",
        bonusDamage: 5,
      },
    },
  ],

  // === MAGE ===
  mage: [
    {
      id: "mage_pyro",
      nameTh: "จอมเวทเพลิง",
      nameEn: "Pyromancer",
      targetLevel: 3,
      targetTier: 2,
      tagline: "ผู้ควบคุมเปลวเพลิงทำลายล้าง เผาผลาญศัตรูเป็นเถ้าถ่าน",
      bonusSummary: "ดาเมจ +3 • ปลดล็อก มหาอัคคี",
      damageBonus: 3,
      newSkill: {
        id: "inferno_blast",
        name: "Inferno Blast",
        nameTh: "มหาอัคคี",
        mpCost: 3,
        description: "ระเบิดเพลิงระยะ 5 ช่อง 1d10 + INT (+4 ดาเมจ)",
        damageDie: "1d10",
        stat: "INT",
        type: "attack",
        range: 5,
        bonusDamage: 4,
      },
    },
    {
      id: "mage_chrono",
      nameTh: "จอมเวทกาลเวลา",
      nameEn: "Chronomancer",
      targetLevel: 3,
      targetTier: 2,
      tagline: "บิดเบือนห้วงเวลา เพิ่มมานาและเกราะเวทมนตร์",
      bonusSummary: "Max MP +2, AC +1 • ปลดล็อก ศรห้วงเวลา",
      mpBonus: 2,
      acBonus: 1,
      newSkill: {
        id: "chrono_bolt",
        name: "Chrono Bolt",
        nameTh: "ศรห้วงเวลา",
        mpCost: 2,
        description: "ยิงพลังกาลเวลาระยะ 5 ช่อง 1d10 + INT (+2 ดาเมจ)",
        damageDie: "1d10",
        stat: "INT",
        type: "attack",
        range: 5,
        bonusDamage: 2,
      },
    },
  ],
  mage_pyro: [
    {
      id: "mage_hellfire",
      nameTh: "มหาจอมเวทเพลิงนรก",
      nameEn: "Hellfire Archmage",
      targetLevel: 6,
      targetTier: 3,
      tagline: "เปลวไฟอเวจีที่แม้แต่ความมืดยังต้องสยบ",
      bonusSummary: "ดาเมจ +4, Max MP +2 • ปลดล็อก ดาวตกอเวจี",
      damageBonus: 4,
      mpBonus: 2,
      newSkill: {
        id: "hellfire_meteor",
        name: "Hellfire Meteor",
        nameTh: "ดาวตกอเวจี",
        mpCost: 3,
        description: "อัญเชิญอุกกาบาตเพลิง 1d10 + INT (+6 ดาเมจ)",
        damageDie: "1d10",
        stat: "INT",
        type: "attack",
        range: 5,
        bonusDamage: 6,
      },
    },
  ],
  mage_chrono: [
    {
      id: "mage_archsage",
      nameTh: "มหาปราชญ์อาร์เคน",
      nameEn: "Arcane Archsage",
      targetLevel: 6,
      targetTier: 3,
      tagline: "ผู้หยั่งรู้สรรพวิชาและควบคุมมานาไร้ขีดจำกัด",
      bonusSummary: "Max MP +4, AC +1 • ปลดล็อก ดาราจักรอาร์เคน",
      mpBonus: 4,
      acBonus: 1,
      newSkill: {
        id: "arcane_nova",
        name: "Arcane Nova",
        nameTh: "ดาราจักรอาร์เคน",
        mpCost: 3,
        description: "ระเบิดพลังอาร์เคนระยะ 6 ช่อง 1d10 + INT (+5 ดาเมจ)",
        damageDie: "1d10",
        stat: "INT",
        type: "attack",
        range: 6,
        bonusDamage: 5,
      },
    },
  ],
};

export function getEvolutionOptions(
  currentClassId: string,
  targetLevel: number
): ClassEvolutionOption[] {
  if (targetLevel !== 3 && targetLevel !== 6) return [];
  const options = CLASS_EVOLUTIONS[currentClassId] ?? [];
  return options.filter((opt) => opt.targetLevel === targetLevel);
}

export interface GenderConfig {
  id: CharacterGender;
  nameTh: string;
  nameEn: string;
}

export const GENDER_CONFIGS: Record<CharacterGender, GenderConfig> = {
  male: { id: "male", nameTh: "ชาย", nameEn: "Male" },
  female: { id: "female", nameTh: "หญิง", nameEn: "Female" },
  nonbinary: { id: "nonbinary", nameTh: "ไม่ระบุ / อิสระ", nameEn: "Non-binary" },
};

export interface RaceConfig {
  id: CharacterRace;
  nameTh: string;
  nameEn: string;
  tagline: string;
  trait: string;
  hpBonus: number;
  acBonus: number;
  mpBonus: number;
}

export const RACE_CONFIGS: Record<CharacterRace, RaceConfig> = {
  human: {
    id: "human",
    nameTh: "มนุษย์",
    nameEn: "Human",
    tagline: "ผู้ปรับตัวเก่งและยืนหยัดท่ามกลางเงามืด",
    trait: "+2 Max HP, +1 MP",
    hpBonus: 2,
    acBonus: 0,
    mpBonus: 1,
  },
  elf: {
    id: "elf",
    nameTh: "เอลฟ์",
    nameEn: "Elf",
    tagline: "สายเลือดโบราณผู้ปราดเปรียวและประสาทสัมผัสเฉียบคม",
    trait: "+1 AC",
    hpBonus: 0,
    acBonus: 1,
    mpBonus: 0,
  },
  dwarf: {
    id: "dwarf",
    nameTh: "คนแคระ",
    nameEn: "Dwarf",
    tagline: "นักสู้แห่งขุนเขาผู้มีกายาแกร่งดุจศิลา",
    trait: "+4 Max HP",
    hpBonus: 4,
    acBonus: 0,
    mpBonus: 0,
  },
  tiefling: {
    id: "tiefling",
    nameTh: "ไทฟ์ลิง",
    nameEn: "Tiefling",
    tagline: "ผู้สืบสายเลือดอาร์เคนต้องสาป เปี่ยมด้วยพลังเวท",
    trait: "+2 MP",
    hpBonus: 0,
    acBonus: 0,
    mpBonus: 2,
  },
};

export const PERSONALITY_PRESETS = [
  "เย็นชา พูดน้อย",
  "รักความยุติธรรม",
  "ขี้ระแวง ไม่ไว้ใจใคร",
  "เจ้าเล่ห์ ปากหวาน",
  "อารมณ์ขันมืดมน",
  "หยิ่งทะนงในศักดิ์ศรี",
];

export const RANDOM_NAMES = [
  "Kaelen",
  "Vespera",
  "Theron",
  "Lyra",
  "Draven",
  "Seraphina",
  "Alaric",
  "Nyx",
  "คีรัน",
  "เวสเปอร์",
  "อลาคิส",
  "เซเรน่า",
];
