"use client";

import React, { useState } from "react";
import Image from "next/image";
import {
  Crosshair,
  Dices,
  Flame,
  Heart,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  Shield,
  Sparkles,
  Sword,
  User,
  Wand2,
  Eye,
} from "lucide-react";
import { playDiceResult } from "@/lib/audio";
import {
  CLASS_CONFIGS,
  GENDER_CONFIGS,
  PERSONALITY_PRESETS,
  RACE_CONFIGS,
  RANDOM_NAMES,
  STAT_KEYS,
  STAT_META,
} from "@/lib/constants";
import { roll4d6DropLowest, type RolledStatSet } from "@/lib/dice";
import { createPlayer } from "@/lib/gameEngine";
import type {
  CharacterClass,
  CharacterGender,
  CharacterRace,
  Player,
  StatKey,
} from "@/types/game";

interface CharacterCreatorProps {
  onComplete: (player: Player) => void;
}

const CLASS_ICONS: Record<CharacterClass, React.ReactNode> = {
  warrior: <Sword className="w-6 h-6 text-amber-400" />,
  rogue: <Eye className="w-6 h-6 text-emerald-400" />,
  mage: <Wand2 className="w-6 h-6 text-sky-400" />,
  samurai: <Flame className="w-6 h-6 text-rose-400" />,
  gunslinger: <Crosshair className="w-6 h-6 text-orange-400" />,
};

const ZERO_STATS: Record<StatKey, number> = {
  STR: 0,
  DEX: 0,
  INT: 0,
  CHA: 0,
};

const POINT_BUY_TOTAL = 6;

export default function CharacterCreator({ onComplete }: CharacterCreatorProps) {
  const [name, setName] = useState("");
  const [selectedGender, setSelectedGender] = useState<CharacterGender>("male");
  const [selectedRace, setSelectedRace] = useState<CharacterRace>("human");
  const [selectedClass, setSelectedClass] = useState<CharacterClass>("warrior");
  const [personality, setPersonality] = useState("");
  const [backstoryMode, setBackstoryMode] = useState<"manual" | "ai">("ai");
  const [backstory, setBackstory] = useState("");
  const [isGeneratingBackstory, setIsGeneratingBackstory] = useState(false);
  const [backstoryError, setBackstoryError] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState("");
  const [isGeneratingAvatar, setIsGeneratingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  // Stat modes: Point Buy vs Roll Stats
  const [statMode, setStatMode] = useState<"point_buy" | "roll_stats">(
    "point_buy"
  );
  const [pointBuyStats, setPointBuyStats] = useState<Record<StatKey, number>>({
    ...ZERO_STATS,
  });
  const [rolledPool, setRolledPool] = useState<RolledStatSet[]>([]);
  const [rolledAssignments, setRolledAssignments] = useState<
    Record<StatKey, number | null>
  >({
    STR: null,
    DEX: null,
    INT: null,
    CHA: null,
  });
  const [selectedRollId, setSelectedRollId] = useState<number | null>(null);

  const handleSelectClass = (cls: CharacterClass) => {
    setSelectedClass(cls);
  };

  const handleSwitchStatMode = (nextMode: "point_buy" | "roll_stats") => {
    if (nextMode === statMode) return;
    setStatMode(nextMode);
    if (nextMode === "point_buy") {
      setPointBuyStats({ ...ZERO_STATS });
    } else {
      setRolledPool([]);
      setRolledAssignments({ STR: null, DEX: null, INT: null, CHA: null });
      setSelectedRollId(null);
    }
  };

  const handleRandomName = () => {
    const candidate =
      RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)];
    setName(candidate);
  };

  // Point Buy handlers (0..3, total 6, completely independent per stat)
  const spentPoints = STAT_KEYS.reduce(
    (sum, key) => sum + pointBuyStats[key],
    0
  );
  const remainingPoints = POINT_BUY_TOTAL - spentPoints;

  const handleAdjustPointBuy = (statKey: StatKey, delta: -1 | 1) => {
    setPointBuyStats((prev) => {
      const curr = prev[statKey];
      const nextVal = curr + delta;
      if (nextVal < 0 || nextVal > 3) return prev;
      const used = STAT_KEYS.reduce((s, k) => s + prev[k], 0);
      if (delta > 0 && used >= POINT_BUY_TOTAL) return prev;
      return { ...prev, [statKey]: nextVal };
    });
  };

  // Roll Stats (4d6 drop lowest) handlers
  const handleRoll4d6 = () => {
    const sets = [0, 1, 2, 3].map((i) => roll4d6DropLowest(i));
    setRolledPool(sets);
    setRolledAssignments({ STR: null, DEX: null, INT: null, CHA: null });
    setSelectedRollId(0);
    playDiceResult();
  };

  const handleAssignRolledSlot = (targetStat: StatKey) => {
    const currentAssignedId = rolledAssignments[targetStat];

    // If no rolled card is selected, clicking an occupied slot unassigns it
    if (selectedRollId === null) {
      if (currentAssignedId !== null) {
        setRolledAssignments((prev) => ({ ...prev, [targetStat]: null }));
        setSelectedRollId(currentAssignedId);
      }
      return;
    }

    setRolledAssignments((prev) => {
      const updated = { ...prev };
      const previousOwner = STAT_KEYS.find(
        (k) => k !== targetStat && prev[k] === selectedRollId
      );
      if (previousOwner) {
        updated[previousOwner] = currentAssignedId;
      }
      updated[targetStat] = selectedRollId;

      // Auto-select next unassigned card for fast placement
      const nextUsed = new Set(
        Object.values(updated).filter((v): v is number => v !== null)
      );
      const nextFree = rolledPool.find((r) => !nextUsed.has(r.id));
      setSelectedRollId(nextFree ? nextFree.id : null);

      return updated;
    });
  };

  const effectiveStats: Record<StatKey, number> =
    statMode === "point_buy"
      ? pointBuyStats
      : {
          STR:
            rolledAssignments.STR !== null
              ? rolledPool.find((r) => r.id === rolledAssignments.STR)?.modifier ?? 0
              : 0,
          DEX:
            rolledAssignments.DEX !== null
              ? rolledPool.find((r) => r.id === rolledAssignments.DEX)?.modifier ?? 0
              : 0,
          INT:
            rolledAssignments.INT !== null
              ? rolledPool.find((r) => r.id === rolledAssignments.INT)?.modifier ?? 0
              : 0,
          CHA:
            rolledAssignments.CHA !== null
              ? rolledPool.find((r) => r.id === rolledAssignments.CHA)?.modifier ?? 0
              : 0,
        };

  const statsReady =
    statMode === "point_buy"
      ? remainingPoints === 0
      : STAT_KEYS.every((k) => rolledAssignments[k] !== null);

  const raceCfg = RACE_CONFIGS[selectedRace];
  const maxHp = 10 + effectiveStats.STR * 3 + raceCfg.hpBonus;
  const ac = 10 + effectiveStats.DEX + raceCfg.acBonus;
  const maxMp = 6 + raceCfg.mpBonus;
  const canStart =
    name.trim().length > 0 && statsReady && !isGeneratingBackstory;
  const classCfg = CLASS_CONFIGS[selectedClass];

  const requestAiBackstory = async (): Promise<string> => {
    setIsGeneratingBackstory(true);
    setBackstoryError(null);
    try {
      const res = await fetch("/api/character/backstory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || "นักผจญภัยนิรนาม",
          genderNameTh: GENDER_CONFIGS[selectedGender].nameTh,
          raceNameTh: RACE_CONFIGS[selectedRace].nameTh,
          classNameTh: classCfg.nameTh,
          personality: personality.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "ไม่สามารถสร้างภูมิหลังได้");
      }
      const generated = (data.backstory as string) || "";
      setBackstory(generated);
      return generated;
    } catch (err) {
      setBackstoryError(
        err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการสร้างภูมิหลัง"
      );
      return "";
    } finally {
      setIsGeneratingBackstory(false);
    }
  };

  const handleGenerateAvatar = async () => {
    setIsGeneratingAvatar(true);
    setAvatarError(null);
    try {
      const res = await fetch("/api/generate-avatar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || "Adventurer",
          genderId: selectedGender,
          raceId: selectedRace,
          classId: selectedClass,
          race: RACE_CONFIGS[selectedRace].nameTh,
          gender: GENDER_CONFIGS[selectedGender].nameTh,
          currentClass: classCfg.nameTh,
          personality: personality.trim(),
          backstory: backstory.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.avatarUrl) {
        throw new Error(data?.error || "ไม่สามารถสร้างรูปตัวละครได้");
      }
      setAvatarUrl(data.avatarUrl);
    } catch (err) {
      setAvatarError(
        err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการสร้างรูป"
      );
    } finally {
      setIsGeneratingAvatar(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canStart) return;

    let finalBackstory = backstory.trim();
    if (backstoryMode === "ai" && !finalBackstory) {
      finalBackstory = await requestAiBackstory();
    }

    const player = createPlayer(
      name,
      selectedClass,
      effectiveStats,
      selectedGender,
      selectedRace,
      personality,
      finalBackstory,
      avatarUrl
    );
    onComplete(player);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6 lg:p-8">
      <div className="w-full max-w-5xl rounded-2xl border border-amber-500/25 bg-[#14121d]/95 shadow-[0_0_60px_rgba(0,0,0,0.85)] overflow-hidden">
        {/* Top Banner */}
        <div className="border-b border-amber-500/20 bg-gradient-to-r from-[#1a1525] via-[#21192d] to-[#1a1525] px-6 py-6 text-center">
          <p className="text-xs uppercase tracking-[0.3em] text-amber-400/80 font-display mb-1">
            AI-Driven Lite D&amp;D Prototype
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold font-display text-amber-100 tracking-wide">
            Chronicles of the Obsidian Fog
          </h1>
          <p className="text-sm text-stone-400 mt-1">
            สร้างนักผจญภัยของคุณก่อนก้าวเข้าสู่ดินแดนหมอกทมิฬ
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-8">
          {/* 1. Character Name & Gender */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2">
              <label className="block text-sm font-semibold text-amber-200 mb-2">
                1. ชื่อตัวละคร (Character Name)
              </label>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={28}
                  placeholder="ตั้งชื่อนักผจญภัยของคุณ เช่น Kaelen หรือ คีรัน..."
                  className="flex-1 rounded-xl border border-stone-700 bg-[#0d0b14] px-4 py-3 text-stone-100 placeholder:text-stone-500 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500/50"
                />
                <button
                  type="button"
                  onClick={handleRandomName}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-500/35 bg-amber-950/30 px-4 py-3 text-sm font-medium text-amber-200 hover:bg-amber-900/40 transition cursor-pointer"
                >
                  <Dices className="w-4 h-4" />
                  สุ่มชื่อ
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-amber-200 mb-2">
                2. เพศ (Gender)
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(GENDER_CONFIGS) as CharacterGender[]).map((gKey) => {
                  const g = GENDER_CONFIGS[gKey];
                  const active = selectedGender === gKey;
                  return (
                    <button
                      key={gKey}
                      type="button"
                      onClick={() => setSelectedGender(gKey)}
                      className={`rounded-xl border px-2 py-3 text-xs font-semibold transition cursor-pointer ${
                        active
                          ? "border-amber-400 bg-amber-950/35 text-amber-200 shadow-[0_0_15px_rgba(212,175,55,0.18)]"
                          : "border-stone-800 bg-[#0e0c15] text-stone-300 hover:border-stone-600"
                      }`}
                    >
                      {g.nameTh}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 3. Race Selection */}
          <div>
            <label className="block text-sm font-semibold text-amber-200 mb-3">
              3. เลือกเผ่าพันธุ์ (Race)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {(Object.keys(RACE_CONFIGS) as CharacterRace[]).map((rKey) => {
                const r = RACE_CONFIGS[rKey];
                const isSelected = selectedRace === rKey;
                return (
                  <button
                    key={rKey}
                    type="button"
                    onClick={() => setSelectedRace(rKey)}
                    className={`text-left rounded-xl border p-3.5 transition cursor-pointer ${
                      isSelected
                        ? "border-amber-400 bg-amber-950/25 shadow-[0_0_20px_rgba(212,175,55,0.16)]"
                        : "border-stone-800 bg-[#0e0c15] hover:border-stone-600"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-bold text-sm text-stone-100">
                        {r.nameTh}{" "}
                        <span className="text-[11px] font-display text-stone-400">
                          ({r.nameEn})
                        </span>
                      </span>
                    </div>
                    <p className="text-[11px] text-stone-400 leading-relaxed mb-2 min-h-[2rem]">
                      {r.tagline}
                    </p>
                    <span className="inline-block rounded-md border border-amber-500/30 bg-amber-950/35 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                      {r.trait}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Class Selection */}
          <div>
            <label className="block text-sm font-semibold text-amber-200 mb-3">
              4. เลือกอาชีพเริ่มต้น (Starting Class)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {(Object.keys(CLASS_CONFIGS) as CharacterClass[]).map((clsKey) => {
                const cfg = CLASS_CONFIGS[clsKey];
                const isSelected = selectedClass === clsKey;
                return (
                  <button
                    key={clsKey}
                    type="button"
                    onClick={() => handleSelectClass(clsKey)}
                    className={`text-left rounded-xl border p-4 transition cursor-pointer overflow-hidden ${
                      isSelected
                        ? "border-amber-400 bg-amber-950/25 shadow-[0_0_24px_rgba(212,175,55,0.18)]"
                        : "border-stone-800 bg-[#0e0c15] hover:border-stone-600"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-lg bg-[#191624] border border-stone-800">
                          {CLASS_ICONS[clsKey]}
                        </div>
                        <div>
                          <div className="font-bold text-stone-100">
                            {cfg.nameTh}{" "}
                            <span className="text-xs font-display text-stone-400">
                              ({cfg.nameEn})
                            </span>
                          </div>
                          <div className="text-xs text-amber-300/80">
                            อาวุธ: {cfg.weapon.name} ({cfg.weapon.damageDie})
                            {cfg.attackRange > 1 ? ` • ระยะ ${cfg.attackRange} ช่อง` : ""}
                          </div>
                        </div>
                      </div>
                    </div>
                    <p className="text-xs text-stone-400 leading-relaxed mb-3">
                      {cfg.tagline}
                    </p>
                    <div className="space-y-1 border-t border-stone-800/80 pt-2">
                      {cfg.skills.map((skill) => (
                        <div
                          key={skill.id}
                          className="text-[11px] text-stone-300 flex items-center justify-between"
                        >
                          <span>• {skill.nameTh}</span>
                          <span className="text-sky-400">{skill.mpCost} MP</span>
                        </div>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 5. Personality & Backstory */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Personality */}
            <div className="space-y-2.5">
              <label className="block text-sm font-semibold text-amber-200">
                5. นิสัยตัวละคร (Personality) — มีผลกับบทสนทนาและการดำเนินเรื่อง
              </label>
              <input
                type="text"
                value={personality}
                onChange={(e) => setPersonality(e.target.value)}
                maxLength={120}
                placeholder="เช่น เย็นชา พูดน้อย แต่ซื่อสัตย์ต่อคำสาบาน..."
                className="w-full rounded-xl border border-stone-700 bg-[#0d0b14] px-4 py-2.5 text-sm text-stone-100 placeholder:text-stone-500 focus:border-amber-500 focus:outline-none"
              />
              <div className="flex flex-wrap gap-1.5">
                {PERSONALITY_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() =>
                      setPersonality((prev) =>
                        prev.trim()
                          ? prev.includes(preset)
                            ? prev
                            : `${prev.trim()}, ${preset}`
                          : preset
                      )
                    }
                    className="rounded-lg border border-stone-800 bg-[#181523] px-2.5 py-1 text-[11px] text-stone-300 hover:border-amber-500/50 hover:text-amber-200 transition cursor-pointer"
                  >
                    + {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Backstory */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-sm font-semibold text-amber-200">
                  6. ภูมิหลังตัวละคร (Backstory)
                </label>
                <div className="flex items-center gap-1 rounded-lg border border-stone-800 bg-[#0d0b14] p-0.5">
                  <button
                    type="button"
                    onClick={() => setBackstoryMode("ai")}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                      backstoryMode === "ai"
                        ? "bg-amber-500 text-stone-950"
                        : "text-stone-400 hover:text-stone-200"
                    }`}
                  >
                    ให้ AI สร้างให้
                  </button>
                  <button
                    type="button"
                    onClick={() => setBackstoryMode("manual")}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                      backstoryMode === "manual"
                        ? "bg-amber-500 text-stone-950"
                        : "text-stone-400 hover:text-stone-200"
                    }`}
                  >
                    เขียนเอง
                  </button>
                </div>
              </div>

              <textarea
                rows={3}
                value={backstory}
                onChange={(e) => setBackstory(e.target.value)}
                maxLength={500}
                placeholder={
                  backstoryMode === "ai"
                    ? "กดปุ่ม 'ให้ AI แต่งภูมิหลัง' ด้านล่าง หรือปล่อยว่างไว้เพื่อให้ AI สร้างให้อัตโนมัติตอนเริ่มเกม..."
                    : "เขียนอดีต ปมแค้น หรือเหตุผลที่ตัวละครของคุณก้าวเข้าสู่หุบเขาหมอกทมิฬ..."
                }
                className="w-full rounded-xl border border-stone-700 bg-[#0d0b14] px-4 py-2.5 text-sm text-stone-100 placeholder:text-stone-500 focus:border-amber-500 focus:outline-none resize-none"
              />

              {backstoryMode === "ai" && (
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={isGeneratingBackstory}
                    onClick={requestAiBackstory}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-950/35 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-900/45 disabled:opacity-50 transition cursor-pointer"
                  >
                    {isGeneratingBackstory ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    )}
                    {isGeneratingBackstory ? "AI กำลังแต่งภูมิหลัง..." : "ให้ AI แต่งภูมิหลัง"}
                  </button>
                  {backstoryError && (
                    <span className="text-[11px] text-rose-400">{backstoryError}</span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* 7. Stat Allocation (Point Buy / Roll Stats) + Live Derived Preview */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-sm font-semibold text-amber-200">
                  7. กำหนดค่าพลัง (Ability Scores)
                </label>
                <div className="flex items-center gap-1 rounded-lg border border-stone-800 bg-[#0d0b14] p-0.5">
                  <button
                    type="button"
                    onClick={() => handleSwitchStatMode("point_buy")}
                    className={`rounded-md px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                      statMode === "point_buy"
                        ? "bg-amber-500 text-stone-950"
                        : "text-stone-400 hover:text-stone-200"
                    }`}
                  >
                    จัดแต้มอิสระ (Point Buy)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchStatMode("roll_stats")}
                    className={`rounded-md px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                      statMode === "roll_stats"
                        ? "bg-amber-500 text-stone-950"
                        : "text-stone-400 hover:text-stone-200"
                    }`}
                  >
                    ทอยเต๋าสุ่ม (Roll Stats)
                  </button>
                </div>
              </div>

              {statMode === "point_buy" ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/25 bg-[#0e0c15] px-4 py-2.5">
                    <span className="text-xs font-bold text-amber-200">
                      แต้มคงเหลือ:{" "}
                      <span
                        className={`text-sm ${
                          remainingPoints === 0
                            ? "text-emerald-400"
                            : "text-amber-300"
                        }`}
                      >
                        {remainingPoints} / {POINT_BUY_TOTAL}
                      </span>
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setPointBuyStats({
                            ...CLASS_CONFIGS[selectedClass].recommendedStats,
                          })
                        }
                        className="text-xs text-amber-400 hover:text-amber-300 underline underline-offset-4 cursor-pointer"
                      >
                        แนะนำตามอาชีพ ({classCfg.nameTh})
                      </button>
                      <button
                        type="button"
                        onClick={() => setPointBuyStats({ ...ZERO_STATS })}
                        className="inline-flex items-center gap-1 rounded-md border border-stone-700 bg-[#181523] px-2.5 py-1 text-[11px] text-stone-300 hover:border-amber-400 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        รีเซ็ตแต้ม
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {STAT_KEYS.map((statKey) => {
                      const meta = STAT_META[statKey];
                      const currentVal = pointBuyStats[statKey];
                      return (
                        <div
                          key={statKey}
                          className="rounded-xl border border-stone-800 bg-[#0e0c15] p-3.5"
                        >
                          <div className="flex items-center justify-between mb-1">
                            <div>
                              <span className="font-display font-bold text-amber-300 text-sm">
                                {statKey}
                              </span>{" "}
                              <span className="text-xs text-stone-300">
                                ({meta.labelTh})
                              </span>
                            </div>
                            <span className="text-base font-bold text-amber-100">
                              {currentVal > 0 ? `+${currentVal}` : currentVal}
                            </span>
                          </div>
                          <p className="text-[11px] text-stone-400 mb-3 min-h-[2rem]">
                            {meta.description}
                          </p>
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              disabled={currentVal <= 0}
                              onClick={() => handleAdjustPointBuy(statKey, -1)}
                              className="flex-1 inline-flex items-center justify-center rounded-lg border border-stone-700 bg-[#1a1726] py-1.5 text-stone-200 hover:border-amber-500/60 disabled:opacity-35 disabled:cursor-not-allowed transition cursor-pointer"
                            >
                              <Minus className="w-4 h-4" />
                            </button>
                            <span className="w-12 text-center text-sm font-extrabold text-amber-200">
                              {currentVal > 0 ? `+${currentVal}` : currentVal}
                            </span>
                            <button
                              type="button"
                              disabled={currentVal >= 3 || remainingPoints <= 0}
                              onClick={() => handleAdjustPointBuy(statKey, 1)}
                              className="flex-1 inline-flex items-center justify-center rounded-lg border border-stone-700 bg-[#1a1726] py-1.5 text-stone-200 hover:border-amber-500/60 disabled:opacity-35 disabled:cursor-not-allowed transition cursor-pointer"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/25 bg-[#0e0c15] px-4 py-2.5">
                    <span className="text-xs text-stone-300">
                      ทอย 4d6 ตัดลูกที่น้อยสุดออก 1 ลูก แล้วคลิกหยอดลงช่องพลัง
                    </span>
                    <button
                      type="button"
                      onClick={handleRoll4d6}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/45 bg-amber-950/40 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-900/50 transition cursor-pointer"
                    >
                      <Dices className="w-3.5 h-3.5 text-amber-400" />
                      {rolledPool.length > 0
                        ? "ทอยใหม่"
                        : "🎲 ทอยเต๋า 4d6 (ตัดลูกน้อยสุด)"}
                    </button>
                  </div>

                  {rolledPool.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {rolledPool.map((item) => {
                        const assignedTo = STAT_KEYS.find(
                          (k) => rolledAssignments[k] === item.id
                        );
                        const isSelected = selectedRollId === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() =>
                              setSelectedRollId(isSelected ? null : item.id)
                            }
                            className={`rounded-xl border p-2.5 text-center transition cursor-pointer ${
                              isSelected
                                ? "border-amber-400 bg-amber-950/45 shadow-[0_0_15px_rgba(245,158,11,0.3)]"
                                : assignedTo
                                ? "border-emerald-500/35 bg-emerald-950/20 opacity-75"
                                : "border-stone-700 bg-[#171422] hover:border-amber-500/50"
                            }`}
                          >
                            <div className="text-sm font-extrabold text-amber-200">
                              {item.total} →{" "}
                              {item.modifier > 0
                                ? `+${item.modifier}`
                                : item.modifier}
                            </div>
                            <div className="text-[10px] text-stone-400 mt-1 flex justify-center gap-1">
                              {item.dice.map((d, idx) => (
                                <span
                                  key={idx}
                                  className={
                                    idx === item.droppedIndex
                                      ? "line-through text-rose-400/70"
                                      : "text-stone-300"
                                  }
                                >
                                  {d}
                                </span>
                              ))}
                            </div>
                            <div className="text-[10px] mt-1 font-semibold text-amber-300/90">
                              {assignedTo
                                ? `ใส่ใน ${assignedTo}`
                                : isSelected
                                ? "กำลังเลือก..."
                                : "คลิกเพื่อเลือก"}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {STAT_KEYS.map((statKey) => {
                      const meta = STAT_META[statKey];
                      const assignedId = rolledAssignments[statKey];
                      const assignedSet =
                        assignedId !== null
                          ? rolledPool.find((r) => r.id === assignedId)
                          : null;

                      return (
                        <button
                          key={statKey}
                          type="button"
                          disabled={rolledPool.length === 0}
                          onClick={() => handleAssignRolledSlot(statKey)}
                          className={`text-left rounded-xl border p-3.5 transition ${
                            rolledPool.length === 0
                              ? "border-stone-800/70 bg-[#0e0c15] opacity-55 cursor-not-allowed"
                              : selectedRollId !== null
                              ? "border-amber-500/45 bg-[#151220] hover:border-amber-400 cursor-pointer"
                              : assignedSet
                              ? "border-emerald-500/40 bg-[#11191a] hover:border-amber-400 cursor-pointer"
                              : "border-stone-800 bg-[#0e0c15]"
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <div>
                              <span className="font-display font-bold text-amber-300 text-sm">
                                {statKey}
                              </span>{" "}
                              <span className="text-xs text-stone-300">
                                ({meta.labelTh})
                              </span>
                            </div>
                            <span className="text-base font-bold text-amber-100">
                              {assignedSet
                                ? `${
                                    assignedSet.modifier > 0
                                      ? `+${assignedSet.modifier}`
                                      : assignedSet.modifier
                                  }`
                                : "—"}
                            </span>
                          </div>
                          <p className="text-[11px] text-stone-400 mb-2 min-h-[2rem]">
                            {meta.description}
                          </p>
                          <div className="text-[11px] font-medium text-amber-300/90">
                            {assignedSet
                              ? `ผลรวม ${assignedSet.total} (${
                                  selectedRollId !== null
                                    ? "คลิกเพื่อสลับ"
                                    : "คลิกเพื่อถอดออก"
                                })`
                              : selectedRollId !== null
                              ? "คลิกเพื่อหยอดค่าที่เลือก"
                              : "ยังไม่ได้กำหนดค่า"}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {/* Derived Stats & AI Avatar Preview */}
            <div className="rounded-xl border border-amber-500/25 bg-[#100e18] p-5 space-y-4">
              {/* AI Avatar Preview Box */}
              <div className="flex flex-col items-center gap-2.5 pb-3 border-b border-stone-800">
                <div className="relative w-32 h-32 rounded-2xl overflow-hidden border-2 border-amber-500/40 bg-[#171422] flex items-center justify-center shadow-lg">
                  {avatarUrl ? (
                    <Image
                      src={avatarUrl}
                      alt={name || "Character Avatar"}
                      width={128}
                      height={128}
                      unoptimized
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center text-stone-500 gap-1 px-2 text-center">
                      <User className="w-8 h-8 opacity-60" />
                      <span className="text-[10px]">ยังไม่มีรูปโปรไฟล์</span>
                    </div>
                  )}
                  {isGeneratingAvatar && (
                    <div className="absolute inset-0 bg-black/75 flex flex-col items-center justify-center gap-1.5 text-amber-200 text-[11px] font-medium">
                      <Loader2 className="w-5 h-5 animate-spin text-amber-400" />
                      <span>กำลังวาดภาพตัวละคร...</span>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={isGeneratingAvatar}
                  onClick={handleGenerateAvatar}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-950/35 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-900/45 disabled:opacity-50 transition cursor-pointer"
                >
                  {isGeneratingAvatar ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : avatarUrl ? (
                    <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  )}
                  {avatarUrl ? "สุ่มวาดใหม่" : "🎨 สร้างรูปตัวละคร (AI)"}
                </button>
                {avatarError && (
                  <p className="text-[10px] text-rose-400 text-center">{avatarError}</p>
                )}
              </div>

              <div className="flex items-center gap-2 text-amber-200 font-semibold text-sm border-b border-stone-800 pb-2.5">
                <Sparkles className="w-4 h-4 text-amber-400" />
                ค่าสถานะเริ่มต้น (คำนวณอัตโนมัติ)
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-lg bg-[#181523] px-3.5 py-2.5 border border-rose-500/20">
                  <div className="flex items-center gap-2 text-sm text-rose-300">
                    <Heart className="w-4 h-4 text-rose-400" />
                    Max HP
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold text-rose-200">{maxHp}</div>
                    <div className="text-[10px] text-stone-400">
                      10 + (STR {effectiveStats.STR} × 3)
                      {raceCfg.hpBonus > 0 ? ` + ${raceCfg.hpBonus} เผ่า` : ""}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-lg bg-[#181523] px-3.5 py-2.5 border border-sky-500/20">
                  <div className="flex items-center gap-2 text-sm text-sky-300">
                    <Shield className="w-4 h-4 text-sky-400" />
                    Armor Class (AC)
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold text-sky-200">{ac}</div>
                    <div className="text-[10px] text-stone-400">
                      10 + DEX {effectiveStats.DEX}
                      {raceCfg.acBonus > 0 ? ` + ${raceCfg.acBonus} เผ่า` : ""}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-lg bg-[#181523] px-3.5 py-2.5 border border-indigo-500/20">
                  <div className="flex items-center gap-2 text-sm text-indigo-300">
                    <Flame className="w-4 h-4 text-indigo-400" />
                    Mana (MP)
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold text-indigo-200">{maxMp}</div>
                    <div className="text-[10px] text-stone-400">
                      6 พื้นฐาน
                      {raceCfg.mpBonus > 0 ? ` + ${raceCfg.mpBonus} เผ่า` : ""}
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={!canStart}
                className="w-full mt-2 rounded-xl bg-gradient-to-r from-amber-600 via-amber-500 to-amber-600 px-5 py-3.5 text-sm font-bold text-stone-950 shadow-[0_0_25px_rgba(245,158,11,0.35)] hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
              >
                {isGeneratingBackstory ? "กำลังแต่งภูมิหลัง..." : "เริ่มการผจญภัย"}
              </button>
              <p className="text-[11px] text-center text-stone-400 leading-relaxed">
                {!name.trim()
                  ? "กรุณาตั้งชื่อตัวละครก่อนเริ่มเกม"
                  : !statsReady
                  ? statMode === "point_buy"
                    ? `กรุณาใช้แต้มพลังให้ครบ (เหลืออีก ${remainingPoints} แต้ม)`
                    : "กรุณาทอยเต๋าและหยอดค่าพลังให้ครบทั้ง 4 ช่อง"
                  : "พร้อมออกผจญภัยสู่หุบเขาหมอกทมิฬแล้ว!"}
              </p>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
