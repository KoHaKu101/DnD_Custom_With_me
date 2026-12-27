export interface MapNode {
  id: string;
  nameTh: string;
  nameEn: string;
  x: number;
  y: number;
  neighbors: string[];
  keywords: string[];
  description: string;
}

export const WORLD_MAP_NODES: MapNode[] = [
  {
    id: "hearth",
    nameTh: "โรงเตี๊ยมหมอกทมิฬ",
    nameEn: "The Obsidian Hearth",
    x: 18,
    y: 62,
    neighbors: ["square", "pines"],
    keywords: ["โรงเตี๊ยม", "obsidian hearth", "hearth", "tavern", "inn"],
    description: "จุดเริ่มต้นของนักผจญภัย อบอวลด้วยกลิ่นเหล้าหมักและข่าวลือ",
  },
  {
    id: "square",
    nameTh: "จัตุรัสหมู่บ้านร้าง",
    nameEn: "Blighted Square",
    x: 42,
    y: 52,
    neighbors: ["hearth", "pines", "crypt", "mine"],
    keywords: ["จัตุรัส", "หมู่บ้าน", "square", "blighted", "village"],
    description: "ลานหินกลางหมู่บ้านที่ถูกหมอกมืดกลืนกิน เหลือเพียงน้ำพุร้าง",
  },
  {
    id: "pines",
    nameTh: "ป่าสนต้องสาป",
    nameEn: "Cursed Pines",
    x: 32,
    y: 24,
    neighbors: ["hearth", "square", "crypt"],
    keywords: ["ป่าสน", "ป่า", "pines", "cursed", "forest", "woods"],
    description: "แนวสนหนาทึบที่เสียงกระซิบของวิญญาณล่องลอยตามสายลม",
  },
  {
    id: "crypt",
    nameTh: "สุสานเก่าแก่",
    nameEn: "Ancient Crypt",
    x: 64,
    y: 24,
    neighbors: ["pines", "square", "spire"],
    keywords: ["สุสาน", "crypt", "tomb", "graveyard", "catacomb"],
    description: "ทางเข้าสุสานใต้ดินที่มีอักขระโบราณสลักอยู่หน้าประตูหิน",
  },
  {
    id: "mine",
    nameTh: "เหมืองเงามืด",
    nameEn: "Shadow Mine",
    x: 66,
    y: 74,
    neighbors: ["square", "spire"],
    keywords: ["เหมือง", "mine", "cavern", "cave"],
    description: "อุโมงค์ขุดแร่ร้างที่เต็มไปด้วยร่องรอยการขุดค้นแร่ออบซิเดียน",
  },
  {
    id: "spire",
    nameTh: "หอคอยออบซิเดียน",
    nameEn: "Obsidian Spire",
    x: 86,
    y: 44,
    neighbors: ["crypt", "mine"],
    keywords: ["หอคอย", "spire", "tower", "obsidian spire"],
    description: "หอคอยหินสีนิลสูงเสียดฟ้า ต้นตอของหมอกต้องสาปทั้งปวง",
  },
];

export function resolveLocationId(anchor: string): string {
  const lower = anchor.toLowerCase();
  const matched = WORLD_MAP_NODES.find((node) =>
    node.keywords.some((kw) => lower.includes(kw.toLowerCase()))
  );
  return matched ? matched.id : "hearth";
}

export function getMapNode(id: string): MapNode {
  return WORLD_MAP_NODES.find((n) => n.id === id) ?? WORLD_MAP_NODES[0];
}
