"use client";

import React, { useState } from "react";
import Image from "next/image";
import {
  Backpack,
  Flame,
  Heart,
  Loader2,
  RefreshCw,
  ScrollText,
  Shield,
  Sparkles,
  Sword,
} from "lucide-react";
import D20Roller from "@/components/D20Roller";
import { CLASS_CONFIGS, STAT_KEYS } from "@/lib/constants";
import type { DiceRollResult, PendingRoll, Player } from "@/types/game";

interface CharacterSheetBarProps {
  player: Player;
  pendingRoll: PendingRoll | null;
  isLoading: boolean;
  isGeneratingPortrait?: boolean;
  onRollComplete: (result: DiceRollResult, wasPending: boolean) => void;
  onUsePotion: () => void;
  onRegeneratePortrait?: () => void;
}

export default function CharacterSheetBar({
  player,
  pendingRoll,
  isLoading,
  isGeneratingPortrait = false,
  onRollComplete,
  onUsePotion,
  onRegeneratePortrait,
}: CharacterSheetBarProps) {
  const [activeTab, setActiveTab] = useState<"inventory" | "skills" | "profile">(
    "inventory"
  );

  const hpPct = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
  const mpPct = Math.max(0, Math.min(100, (player.mp / player.maxMp) * 100));

  return (
    <section className="border-t border-amber-500/20 bg-[#12101a]/95 px-4 py-3.5 backdrop-blur-md">
      <div className="max-w-[1600px] mx-auto flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-4">
        {/* Left: Identity + HP / MP / AC */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 min-w-0">
          <div className="flex items-center gap-3 min-w-[180px]">
            <div className="relative w-14 h-14 rounded-xl overflow-hidden border border-amber-500/40 bg-[#1a1726] shrink-0 shadow-md">
              <Image
                src={
                  player.avatarUrl ||
                  player.portraitUrl ||
                  CLASS_CONFIGS[player.classId]?.portrait ||
                  "/images/classes/warrior.jpg"
                }
                alt={player.name}
                width={56}
                height={56}
                unoptimized
                className="w-full h-full object-cover object-top"
              />
              {isGeneratingPortrait && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-[9px] text-amber-200 gap-0.5">
                  <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                  <span>กำลังวาด</span>
                </div>
              )}
            </div>
            <div className="min-w-0" title={player.racialTrait}>
              <div className="flex items-center gap-1.5">
                <span className="text-base font-bold text-amber-100 truncate">
                  {player.name}
                </span>
                <span className="rounded-md border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-300 shrink-0">
                  Lv.{player.level ?? 1}
                </span>
              </div>
              <div className="text-[11px] text-stone-300 truncate">
                {player.raceNameTh} • {player.genderNameTh}
              </div>
              <div className="text-xs text-amber-400/90 flex items-center gap-1.5">
                <Sword className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {player.currentClass || player.classNameTh} (T{player.classTier ?? 1}) • {player.weapon.damageDie}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            {/* HP & MP Bars */}
            <div className="flex-1 sm:w-52 space-y-2">
              <div>
                <div className="flex justify-between text-[11px] font-semibold mb-0.5">
                  <span className="text-rose-300 inline-flex items-center gap-1">
                    <Heart className="w-3 h-3 text-rose-400" /> HP
                  </span>
                  <span className="text-rose-200">
                    {player.hp} / {player.maxHp}
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-stone-900 overflow-hidden border border-stone-800">
                  <div
                    className="h-full bg-gradient-to-r from-rose-700 to-rose-500 transition-all duration-300"
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[11px] font-semibold mb-0.5">
                  <span className="text-sky-300 inline-flex items-center gap-1">
                    <Flame className="w-3 h-3 text-sky-400" /> MP
                  </span>
                  <span className="text-sky-200">
                    {player.mp} / {player.maxMp}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-stone-900 overflow-hidden border border-stone-800">
                  <div
                    className="h-full bg-gradient-to-r from-indigo-600 to-sky-400 transition-all duration-300"
                    style={{ width: `${mpPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* AC Shield */}
            <div className="flex flex-col items-center justify-center rounded-xl border border-sky-500/30 bg-[#181524] px-3.5 py-2 shrink-0">
              <Shield className="w-4 h-4 text-sky-400 mb-0.5" />
              <span className="text-lg font-extrabold text-sky-200 leading-none">
                {player.ac}
              </span>
              <span className="text-[10px] text-stone-400">AC</span>
            </div>
          </div>
        </div>

        {/* Middle: 4 Stats */}
        <div className="grid grid-cols-4 gap-2">
          {STAT_KEYS.map((key) => {
            const val = player.stats[key];
            const isHighlighted = pendingRoll?.stat === key;
            return (
              <div
                key={key}
                className={`flex flex-col items-center justify-center rounded-xl border px-3 py-2 transition ${
                  isHighlighted
                    ? "border-amber-400 bg-amber-950/40 shadow-[0_0_15px_rgba(245,158,11,0.25)]"
                    : "border-stone-800 bg-[#181524]"
                }`}
              >
                <span className="text-[11px] font-display font-bold text-stone-400">
                  {key}
                </span>
                <span className="text-base font-extrabold text-amber-100">
                  {val >= 0 ? `+${val}` : val}
                </span>
              </div>
            );
          })}
        </div>

        {/* Inventory & Skills Tabs + D20 Roller */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex-1 min-w-[230px] max-w-md rounded-xl border border-stone-800 bg-[#0e0c15] p-2.5">
            <div className="flex items-center gap-1.5 mb-2 border-b border-stone-800 pb-1.5">
              <button
                type="button"
                onClick={() => setActiveTab("inventory")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                  activeTab === "inventory"
                    ? "bg-amber-500/20 text-amber-200 border border-amber-500/30"
                    : "text-stone-400 hover:text-stone-200"
                }`}
              >
                <Backpack className="w-3.5 h-3.5" />
                กระเป๋า
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("skills")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                  activeTab === "skills"
                    ? "bg-amber-500/20 text-amber-200 border border-amber-500/30"
                    : "text-stone-400 hover:text-stone-200"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                สกิล
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("profile")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                  activeTab === "profile"
                    ? "bg-amber-500/20 text-amber-200 border border-amber-500/30"
                    : "text-stone-400 hover:text-stone-200"
                }`}
              >
                <ScrollText className="w-3.5 h-3.5" />
                ประวัติ
              </button>
            </div>

            {activeTab === "inventory" ? (
              <div className="flex flex-wrap gap-1.5">
                {player.inventory.map((item) => {
                  const isUsablePotion =
                    item.type === "potion" &&
                    item.quantity > 0 &&
                    player.hp < player.maxHp;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={item.type !== "potion" || !isUsablePotion}
                      onClick={() => {
                        if (item.type === "potion") onUsePotion();
                      }}
                      title={item.description}
                      className={`rounded-lg border px-2.5 py-1 text-xs transition ${
                        item.type === "potion" && isUsablePotion
                          ? "border-emerald-500/40 bg-emerald-950/35 text-emerald-200 hover:bg-emerald-900/50 cursor-pointer"
                          : "border-stone-800 bg-[#171422] text-stone-300 cursor-default opacity-80"
                      }`}
                    >
                      {item.nameTh} ×{item.quantity}
                    </button>
                  );
                })}
              </div>
            ) : activeTab === "skills" ? (
              <div className="flex flex-wrap gap-1.5">
                {player.skills.map((skill) => (
                  <div
                    key={skill.id}
                    title={skill.description}
                    className="rounded-lg border border-stone-800 bg-[#171422] px-2.5 py-1 text-xs text-stone-200"
                  >
                    {skill.nameTh}{" "}
                    <span className="text-sky-400 font-semibold">
                      ({skill.mpCost} MP)
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-1.5 text-[11px] text-stone-300 max-h-20 overflow-y-auto pr-1">
                <div>
                  <span className="text-amber-300 font-semibold">นิสัย:</span>{" "}
                  {player.personality || "ไม่ระบุ"}
                </div>
                <div>
                  <span className="text-amber-300 font-semibold">ภูมิหลัง:</span>{" "}
                  {player.backstory || "ไม่ระบุ"}
                </div>
                {onRegeneratePortrait && (
                  <button
                    type="button"
                    disabled={isGeneratingPortrait}
                    onClick={onRegeneratePortrait}
                    className="inline-flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-950/30 px-2 py-0.5 text-[10px] font-semibold text-amber-200 hover:bg-amber-900/40 disabled:opacity-50 transition cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${isGeneratingPortrait ? "animate-spin" : ""}`}
                    />
                    {isGeneratingPortrait ? "กำลังวาดภาพ..." : "วาดภาพตัวละครใหม่"}
                  </button>
                )}
              </div>
            )}
          </div>

          <D20Roller
            player={player}
            pendingRoll={pendingRoll}
            disabled={isLoading}
            onRollComplete={onRollComplete}
          />
        </div>
      </div>
    </section>
  );
}
