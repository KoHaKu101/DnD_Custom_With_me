"use client";

import React, { useState } from "react";
import {
  ArrowUpCircle,
  Crown,
  Flame,
  Heart,
  Shield,
  Sparkles,
} from "lucide-react";
import {
  getEvolutionOptions,
  STAT_KEYS,
  STAT_META,
} from "@/lib/constants";
import type { Player, StatKey } from "@/types/game";

interface LevelUpModalProps {
  player: Player;
  onConfirm: (chosenStat: StatKey, evolutionId?: string) => void;
}

export default function LevelUpModal({ player, onConfirm }: LevelUpModalProps) {
  const nextLevel = player.level + 1;
  const evolutions = getEvolutionOptions(
    player.currentClassId || player.classId,
    nextLevel
  );

  const [selectedStat, setSelectedStat] = useState<StatKey>(
    player.weapon.stat || "STR"
  );
  const [selectedEvolutionId, setSelectedEvolutionId] = useState<
    string | undefined
  >(evolutions[0]?.id);

  const chosenEvo = evolutions.find((e) => e.id === selectedEvolutionId);

  const extraHp = (selectedStat === "STR" ? 3 : 0) + (chosenEvo?.hpBonus ?? 0);
  const extraMp = chosenEvo?.mpBonus ?? 0;
  const extraAc = (selectedStat === "DEX" ? 1 : 0) + (chosenEvo?.acBonus ?? 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-xl rounded-2xl border-2 border-amber-400/70 bg-gradient-to-b from-[#231a2e] to-[#120f1a] p-6 shadow-[0_0_60px_rgba(245,158,11,0.35)] space-y-5 my-auto">
        <div className="text-center space-y-1">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-300 mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            MILESTONE ACHIEVED
          </div>
          <h2 className="text-2xl font-extrabold font-display text-amber-100">
            LEVEL UP! Lv.{player.level} → Lv.{nextLevel}
          </h2>
          <p className="text-xs text-stone-300">
            {evolutions.length > 0
              ? "ถึงเวลาวิวัฒนาการคลาส! เลือกเส้นทางสายอาชีพใหม่และค่าพลังของคุณ"
              : "คุณผ่านบททดสอบสำคัญในหุบเขาหมอกทมิฬและแข็งแกร่งขึ้นอีกขั้น"}
          </p>
        </div>

        {/* Guaranteed Bonuses */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-xl border border-amber-500/30 bg-[#171322] p-3 text-center">
            <ArrowUpCircle className="w-4 h-4 text-amber-400 mx-auto mb-1" />
            <div className="text-sm font-bold text-amber-200">Level +1</div>
            <div className="text-[10px] text-stone-400">เป็น Lv.{nextLevel}</div>
          </div>

          <div className="rounded-xl border border-rose-500/30 bg-[#171322] p-3 text-center">
            <Heart className="w-4 h-4 text-rose-400 mx-auto mb-1" />
            <div className="text-sm font-bold text-rose-200">
              Max HP +{5 + extraHp}
            </div>
            <div className="text-[10px] text-stone-400">
              ฟื้นเลือด +{5 + extraHp} ทันที
            </div>
          </div>

          <div className="rounded-xl border border-sky-500/30 bg-[#171322] p-3 text-center">
            <Flame className="w-4 h-4 text-sky-400 mx-auto mb-1" />
            <div className="text-sm font-bold text-sky-200">
              Max MP +{2 + extraMp}
            </div>
            <div className="text-[10px] text-stone-400">
              ฟื้น MP +{2 + extraMp} ทันที
            </div>
          </div>
        </div>

        {/* Class Evolution Selector (Lv.3 -> Tier 2, Lv.6 -> Tier 3) */}
        {evolutions.length > 0 && (
          <div className="space-y-2.5">
            <label className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
              <Crown className="w-4 h-4 text-amber-400" />
              วิวัฒนาการคลาส (Tier {evolutions[0].targetTier}):
            </label>
            <div
              className={`grid gap-3 ${
                evolutions.length === 1 ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2"
              }`}
            >
              {evolutions.map((evo) => {
                const active = selectedEvolutionId === evo.id;
                return (
                  <button
                    key={evo.id}
                    type="button"
                    onClick={() => setSelectedEvolutionId(evo.id)}
                    className={`text-left rounded-xl border p-3.5 transition cursor-pointer ${
                      active
                        ? "border-amber-400 bg-amber-950/35 shadow-[0_0_20px_rgba(245,158,11,0.28)]"
                        : "border-stone-800 bg-[#0f0c17] hover:border-stone-600"
                    }`}
                  >
                    <div className="font-bold text-sm text-amber-100">
                      {evo.nameTh}{" "}
                      <span className="text-[11px] font-display text-stone-400 font-normal">
                        ({evo.nameEn})
                      </span>
                    </div>
                    <p className="text-[11px] text-stone-400 mt-1 leading-relaxed">
                      {evo.tagline}
                    </p>
                    <div className="mt-2 rounded-md border border-amber-500/30 bg-[#181322] px-2 py-1 text-[11px] font-semibold text-amber-300">
                      {evo.bonusSummary}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Stat Choice (+1) */}
        <div className="space-y-2.5">
          <label className="block text-xs font-semibold text-amber-200">
            เลือกเพิ่มค่าพลังหลัก 1 ค่า (+1 Stat Point):
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            {STAT_KEYS.map((statKey) => {
              const current = player.stats[statKey] ?? 0;
              const isSelected = selectedStat === statKey;
              return (
                <button
                  key={statKey}
                  type="button"
                  onClick={() => setSelectedStat(statKey)}
                  className={`text-left rounded-xl border p-3 transition cursor-pointer ${
                    isSelected
                      ? "border-amber-400 bg-amber-950/35 shadow-[0_0_16px_rgba(245,158,11,0.25)]"
                      : "border-stone-800 bg-[#0f0c17] hover:border-stone-600"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display font-bold text-sm text-amber-200">
                      {statKey}{" "}
                      <span className="font-sans text-xs text-stone-400 font-normal">
                        ({STAT_META[statKey].labelTh})
                      </span>
                    </span>
                    <span className="text-xs font-bold text-emerald-300">
                      +{current} → +{current + 1}
                    </span>
                  </div>
                  {statKey === "STR" && (
                    <div className="text-[10px] text-rose-300 mt-1">
                      โบนัสเสริม: +3 Max HP ทันที
                    </div>
                  )}
                  {statKey === "DEX" && (
                    <div className="text-[10px] text-sky-300 mt-1 inline-flex items-center gap-1">
                      <Shield className="w-3 h-3" /> โบนัสเสริม: +1 AC ทันที
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onConfirm(selectedStat, selectedEvolutionId)}
          className="w-full rounded-xl bg-gradient-to-r from-amber-600 via-amber-500 to-amber-600 py-3 text-sm font-bold text-stone-950 shadow-[0_0_24px_rgba(245,158,11,0.4)] hover:brightness-110 transition cursor-pointer"
        >
          ยืนยันการอัปเลเวล (+1 {selectedStat}
          {extraAc > 0 ? `, +${extraAc} AC` : ""}
          {chosenEvo ? `, ${chosenEvo.nameTh}` : ""})
        </button>
      </div>
    </div>
  );
}
