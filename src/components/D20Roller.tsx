"use client";

import React from "react";
import { Dices } from "lucide-react";
import { evaluateSkillCheck, rollD20 } from "@/lib/dice";
import type { DiceRollResult, PendingRoll, Player } from "@/types/game";

interface D20RollerProps {
  player: Player;
  pendingRoll: PendingRoll | null;
  disabled: boolean;
  onRollComplete: (result: DiceRollResult, wasPending: boolean) => void;
}

export default function D20Roller({
  player,
  pendingRoll,
  disabled,
  onRollComplete,
}: D20RollerProps) {
  const handleRoll = () => {
    if (disabled) return;

    const finalRaw = rollD20();
    const activeStat = pendingRoll ? pendingRoll.stat : "DEX";
    const statValue = player.stats[activeStat] ?? 0;
    const dc = pendingRoll ? pendingRoll.dc : 0;
    const reason = pendingRoll ? pendingRoll.reason : "ทอยเต๋าอิสระ (Free Roll)";

    const result = evaluateSkillCheck(
      finalRaw,
      statValue,
      activeStat,
      dc,
      reason
    );

    onRollComplete(result, Boolean(pendingRoll));
  };

  return (
    <div className="flex flex-col items-center gap-1.5 shrink-0">
      <button
        type="button"
        onClick={handleRoll}
        disabled={disabled}
        className={`relative group flex flex-col items-center justify-center w-24 h-24 sm:w-28 sm:h-28 rounded-2xl border-2 transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
          pendingRoll
            ? "border-amber-400 bg-gradient-to-br from-[#2b2113] to-[#17121e] text-amber-100 shadow-[0_0_24px_rgba(245,158,11,0.45)] hover:scale-105"
            : "border-stone-700 bg-[#1a1726] text-stone-200 hover:border-amber-500/60 hover:scale-105"
        }`}
      >
        <div className="text-[10px] uppercase tracking-widest font-display opacity-75">
          {pendingRoll ? `${pendingRoll.stat} CHECK` : "ROLL D20"}
        </div>
        <Dices
          className={`w-8 h-8 sm:w-9 sm:h-9 my-1 ${
            pendingRoll ? "text-amber-300 animate-bounce" : "text-amber-400/90"
          }`}
        />
        <div className="text-[10px] font-semibold">
          {pendingRoll ? (
            <span className="text-amber-300 animate-pulse">กดเพื่อทอย!</span>
          ) : (
            <span className="text-stone-400">ทอยอิสระ</span>
          )}
        </div>
      </button>
    </div>
  );
}
