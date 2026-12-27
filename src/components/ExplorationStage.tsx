"use client";

import React, { useState } from "react";
import {
  Compass,
  Dices,
  Flag,
  Loader2,
  Map as MapIcon,
  Moon,
  Sparkles,
  Sun,
  Swords,
} from "lucide-react";
import WorldMap from "@/components/WorldMap";
import { getDCLabel } from "@/lib/constants";
import type { AreaSafety, GameState } from "@/types/game";

interface ExplorationStageProps {
  state: GameState;
  isLoading: boolean;
  isLoadingAudio?: boolean;
  onSelectAction: (action: string) => void;
  onStartTestCombat: () => void;
  onShortRest: () => void;
  onLongRest: () => void;
}

const SAFETY_BADGE: Record<
  AreaSafety,
  { label: string; dot: string; classes: string }
> = {
  safe: {
    label: "พื้นที่ปลอดภัย",
    dot: "bg-emerald-400",
    classes: "border-emerald-500/40 bg-emerald-950/40 text-emerald-200",
  },
  risky: {
    label: "พื้นที่เสี่ยง",
    dot: "bg-amber-400",
    classes: "border-amber-500/40 bg-amber-950/40 text-amber-200",
  },
  danger: {
    label: "พื้นที่อันตราย",
    dot: "bg-rose-500",
    classes: "border-rose-500/40 bg-rose-950/45 text-rose-200",
  },
};

export default function ExplorationStage({
  state,
  isLoading,
  isLoadingAudio = false,
  onSelectAction,
  onStartTestCombat,
  onShortRest,
  onLongRest,
}: ExplorationStageProps) {
  const [showMap, setShowMap] = useState(true);
  const { story, pendingRoll, suggestedActions, areaSafety, players } = state;
  const player = players[0];
  const safety = SAFETY_BADGE[areaSafety ?? "safe"];
  const isDanger = areaSafety === "danger";
  const shortRestsLeft = player?.shortRestsRemaining ?? 2;
  const flagEntries = Object.entries(story.worldFlags).filter(
    ([k]) => k !== "location"
  );

  return (
    <section className="flex flex-col h-full rounded-2xl border border-amber-500/20 bg-[#14121d]/90 shadow-xl overflow-hidden">
      {/* Scene Header */}
      <div className="border-b border-stone-800/90 bg-[#191624]/80 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Compass className="w-5 h-5 text-amber-400" />
          <div>
            <h2 className="text-sm sm:text-base font-bold text-amber-100">
              {story.currentAnchor}
            </h2>
            <p className="text-xs text-stone-400">{story.summary}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Area Safety Badge */}
          <span
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold ${safety.classes}`}
          >
            <span className={`w-2 h-2 rounded-full ${safety.dot}`} />
            {safety.label}
          </span>

          {/* Short Rest */}
          <button
            type="button"
            disabled={
              isLoading ||
              Boolean(pendingRoll) ||
              isDanger ||
              shortRestsLeft <= 0 ||
              (player?.hp ?? 0) >= (player?.maxHp ?? 0)
            }
            onClick={onShortRest}
            title={
              isDanger
                ? "บริเวณนี้อันตรายเกินกว่าจะหยุดพัก"
                : shortRestsLeft <= 0
                ? "ใช้สิทธิ์พักสั้นครบแล้ว (พักยาวเพื่อรีเซ็ต)"
                : "พักสั้น (Short Rest): ฟื้น HP 50%"
            }
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-950/30 px-2.5 py-1 text-xs text-emerald-200 hover:bg-emerald-900/40 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
          >
            <Sun className="w-3.5 h-3.5 text-emerald-400" />
            พักสั้น ({shortRestsLeft}/2)
          </button>

          {/* Long Rest */}
          <button
            type="button"
            disabled={isLoading || Boolean(pendingRoll) || isDanger}
            onClick={onLongRest}
            title={
              isDanger
                ? "บริเวณนี้อันตรายเกินกว่าจะหยุดพัก"
                : areaSafety === "risky"
                ? "พักยาวในพื้นที่เสี่ยง (มีโอกาสโดนลอบโจมตี!)"
                : "พักยาว (Long Rest): ฟื้น HP & MP เต็ม 100%"
            }
            className="inline-flex items-center gap-1 rounded-lg border border-sky-500/35 bg-sky-950/30 px-2.5 py-1 text-xs text-sky-200 hover:bg-sky-900/40 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
          >
            <Moon className="w-3.5 h-3.5 text-sky-400" />
            พักยาว
          </button>

          <button
            type="button"
            onClick={() => setShowMap((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-[#0e0c14] px-2.5 py-1 text-xs text-amber-200 hover:border-amber-400 transition cursor-pointer"
          >
            <MapIcon className="w-3.5 h-3.5" />
            {showMap ? "ซ่อนแผนที่" : "แสดงแผนที่"}
          </button>

          <button
            type="button"
            disabled={isLoading || Boolean(pendingRoll)}
            onClick={onStartTestCombat}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-950/30 px-2.5 py-1 text-xs text-rose-200 hover:bg-rose-900/40 disabled:opacity-40 transition cursor-pointer"
          >
            <Swords className="w-3.5 h-3.5" />
            ทดสอบฉากต่อสู้ (8x8)
          </button>

          {flagEntries.slice(0, 3).map(([key, val]) => (
            <span
              key={key}
              className="inline-flex items-center gap-1 rounded-md border border-stone-700/80 bg-[#0e0c14] px-2 py-0.5 text-[11px] text-stone-300"
            >
              <Flag className="w-3 h-3 text-amber-400/70" />
              {key}: {String(val)}
            </span>
          ))}
        </div>
      </div>

      {/* Main Stage Body: Enlarged World Map + Skill Check / Suggested Actions */}
      <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 flex flex-col justify-between">
        {showMap && (
          <WorldMap
            currentAnchor={story.currentAnchor}
            visitedLocations={story.visitedLocations ?? []}
            disabled={isLoading || Boolean(pendingRoll)}
            onTravel={(dest) => onSelectAction(`เดินทางไปยัง ${dest}`)}
          />
        )}

        {isLoading && (
          <div className="flex items-center gap-3 rounded-xl border border-amber-500/20 bg-[#191525] px-4 py-3 text-amber-200/90 text-sm">
            <Loader2 className="w-4 h-4 animate-spin text-amber-400 shrink-0" />
            <span>
              {isLoadingAudio
                ? "กำลังโหลดเสียงพากย์ AI..."
                : "AI Dungeon Master กำลังร้อยเรียงเหตุการณ์ในช่องแชทด้านขวา..."}
            </span>
          </div>
        )}

        {/* Pending Skill Check OR Suggested Actions */}
        {pendingRoll ? (
          <div className="rounded-2xl border-2 border-amber-400/60 bg-gradient-to-r from-amber-950/40 via-[#1d1726] to-amber-950/40 p-5 shadow-[0_0_30px_rgba(245,158,11,0.18)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
                  <Dices className="w-5 h-5 animate-bounce" />
                  ต้องทอยลูกเต๋า Skill Check!
                </div>
                <p className="text-sm text-stone-200">{pendingRoll.reason}</p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="rounded-md bg-amber-500/20 border border-amber-500/40 px-2.5 py-0.5 text-xs font-bold text-amber-200">
                    ใช้ค่าพลัง: {pendingRoll.stat}
                  </span>
                  <span
                    className={`rounded-md border px-2.5 py-0.5 text-xs font-bold ${
                      getDCLabel(pendingRoll.dc).colorClass
                    }`}
                  >
                    DC {pendingRoll.dc} ({getDCLabel(pendingRoll.dc).label})
                  </span>
                </div>
              </div>
              <div className="text-xs sm:text-right text-amber-200/90 font-medium">
                กดปุ่มลูกเต๋า <span className="font-bold text-amber-300">d20</span>{" "}
                ด้านล่างขวาเพื่อทอย!
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-400">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              ทางเลือกแนะนำ (Suggested Actions)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {suggestedActions.map((action, idx) => (
                <button
                  key={`${idx}-${action}`}
                  type="button"
                  disabled={isLoading}
                  onClick={() => onSelectAction(action)}
                  className="text-left rounded-xl border border-amber-500/25 bg-[#1b1826] hover:border-amber-400/70 hover:bg-[#241f33] px-4 py-3 text-sm text-stone-100 transition disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer shadow-sm"
                >
                  <span className="text-amber-400 font-bold mr-1.5">
                    {idx + 1}.
                  </span>
                  {action}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
