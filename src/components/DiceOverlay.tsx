"use client";

import React, { useEffect, useRef, useState } from "react";
import { Sparkles, Skull, ShieldCheck, XCircle } from "lucide-react";
import { playDiceResult, playDiceTick } from "@/lib/audio";
import type { RollOutcome, StatKey } from "@/types/game";

export interface ActiveDiceRoll {
  id: string;
  raw: number;
  modifier: number;
  stat: StatKey;
  total: number;
  targetValue: number;
  targetLabel: "DC" | "AC" | "";
  outcome: RollOutcome;
  title: string;
  damage?: number;
  onFinish: () => void;
}

interface DiceOverlayProps {
  roll: ActiveDiceRoll | null;
}

export default function DiceOverlay({ roll }: DiceOverlayProps) {
  const [phase, setPhase] = useState<"rolling" | "revealed">("rolling");
  const [displayNum, setDisplayNum] = useState<number>(20);
  const finishedRef = useRef(false);

  useEffect(() => {
    if (!roll) return;

    finishedRef.current = false;
    let ticks = 0;
    const maxTicks = 12;

    const complete = () => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      roll.onFinish();
    };

    let revealTimer: ReturnType<typeof setTimeout> | null = null;

    const interval = setInterval(() => {
      ticks += 1;
      setPhase("rolling");
      setDisplayNum(Math.floor(Math.random() * 20) + 1);
      playDiceTick();

      if (ticks >= maxTicks) {
        clearInterval(interval);
        setDisplayNum(roll.raw);
        setPhase("revealed");
        playDiceResult(
          roll.targetLabel
            ? roll.outcome
            : roll.raw === 20
            ? "crit_success"
            : roll.raw === 1
            ? "crit_fail"
            : undefined
        );

        revealTimer = setTimeout(complete, 1150);
      }
    }, 60);

    return () => {
      clearInterval(interval);
      if (revealTimer) clearTimeout(revealTimer);
    };
  }, [roll]);

  if (!roll) return null;

  const isRevealed = phase === "revealed";
  const isCrit20 = isRevealed && roll.outcome === "crit_success";
  const isCrit1 = isRevealed && roll.outcome === "crit_fail";
  const isSuccess =
    isRevealed && (roll.outcome === "success" || roll.outcome === "crit_success");

  const handleEarlyDismiss = () => {
    if (!isRevealed || finishedRef.current) return;
    finishedRef.current = true;
    roll.onFinish();
  };

  return (
    <div
      onClick={handleEarlyDismiss}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
    >
      <div
        className={`relative flex flex-col items-center rounded-3xl border-2 px-8 py-7 max-w-sm w-full text-center shadow-[0_0_70px_rgba(0,0,0,0.9)] transition ${
          isCrit20
            ? "border-amber-300 bg-gradient-to-b from-[#2b200e] to-[#120e18] shadow-[0_0_50px_rgba(245,158,11,0.45)]"
            : isCrit1
            ? "border-rose-500 bg-gradient-to-b from-[#2b0f16] to-[#120b12] shadow-[0_0_50px_rgba(220,38,38,0.45)]"
            : isRevealed && isSuccess
            ? "border-emerald-400/70 bg-gradient-to-b from-[#11241c] to-[#100e18]"
            : "border-amber-500/40 bg-gradient-to-b from-[#1d1829] to-[#100e18]"
        }`}
      >
        <p className="text-xs uppercase tracking-[0.2em] font-display text-amber-300/80 mb-1">
          {roll.targetLabel === "AC"
            ? "Combat Attack Roll"
            : roll.targetLabel === "DC"
            ? `${roll.stat} Skill Check`
            : "Free D20 Roll"}
        </p>
        <h3 className="text-sm font-semibold text-stone-200 mb-5 line-clamp-2">
          {roll.title}
        </h3>

        {/* Stylized SVG D20 Icosahedron */}
        <div
          className={`relative flex items-center justify-center w-36 h-36 sm:w-44 sm:h-44 mb-4 ${
            phase === "rolling"
              ? "animate-dice-tumble"
              : isCrit20
              ? "animate-nat20"
              : isCrit1
              ? "animate-nat1"
              : "animate-dice-land"
          }`}
        >
          <svg
            viewBox="0 0 100 100"
            className={`w-full h-full drop-shadow-[0_0_20px_rgba(245,158,11,0.35)] ${
              isCrit20
                ? "text-amber-400"
                : isCrit1
                ? "text-rose-500"
                : isRevealed && isSuccess
                ? "text-emerald-400"
                : "text-amber-500"
            }`}
          >
            <polygon
              points="50,4 93,27 93,73 50,96 7,73 7,27"
              fill="rgba(16, 14, 24, 0.92)"
              stroke="currentColor"
              strokeWidth="2.8"
            />
            <polygon
              points="50,15 80,35 68,74 32,74 20,35"
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.35"
              strokeWidth="1.4"
            />
            <line
              x1="50"
              y1="4"
              x2="50"
              y2="15"
              stroke="currentColor"
              strokeOpacity="0.4"
              strokeWidth="1.4"
            />
            <line
              x1="93"
              y1="27"
              x2="80"
              y2="35"
              stroke="currentColor"
              strokeOpacity="0.4"
              strokeWidth="1.4"
            />
            <line
              x1="93"
              y1="73"
              x2="68"
              y2="74"
              stroke="currentColor"
              strokeOpacity="0.4"
              strokeWidth="1.4"
            />
            <line
              x1="50"
              y1="96"
              x2="32"
              y2="74"
              stroke="currentColor"
              strokeOpacity="0.4"
              strokeWidth="1.4"
            />
            <line
              x1="7"
              y1="73"
              x2="20"
              y2="35"
              stroke="currentColor"
              strokeOpacity="0.4"
              strokeWidth="1.4"
            />
          </svg>

          <span
            className={`absolute font-display font-extrabold text-5xl sm:text-6xl select-none ${
              isCrit20
                ? "text-amber-200"
                : isCrit1
                ? "text-rose-300"
                : "text-stone-100"
            }`}
          >
            {displayNum}
          </span>
        </div>

        {/* Result Breakdown */}
        {phase === "rolling" ? (
          <p className="text-sm text-amber-200/80 animate-pulse font-medium">
            กำลังทอยลูกเต๋าโชคชะตา...
          </p>
        ) : (
          <div className="space-y-2 w-full">
            <div className="text-sm font-bold text-stone-200">
              d20 ({roll.raw}) + {roll.stat} (
              {roll.modifier >= 0 ? `+${roll.modifier}` : roll.modifier}) ={" "}
              <span className="text-xl text-amber-300">{roll.total}</span>
              {roll.targetLabel ? (
                <span className="text-stone-400">
                  {" "}
                  / {roll.targetLabel} {roll.targetValue}
                </span>
              ) : null}
            </div>

            {roll.targetLabel && (
              <div
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold border ${
                  isCrit20
                    ? "border-amber-300 bg-amber-500/25 text-amber-200"
                    : isCrit1
                    ? "border-rose-400 bg-rose-500/25 text-rose-200"
                    : isSuccess
                    ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                    : "border-orange-400/60 bg-orange-500/20 text-orange-200"
                }`}
              >
                {isCrit20 ? (
                  <>
                    <Sparkles className="w-3.5 h-3.5" /> NAT 20! CRITICAL SUCCESS
                  </>
                ) : isCrit1 ? (
                  <>
                    <Skull className="w-3.5 h-3.5" /> NAT 1! CRITICAL FUMBLE
                  </>
                ) : isSuccess ? (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {roll.targetLabel === "AC" ? "โจมตีโดน! (HIT)" : "สำเร็จ! (SUCCESS)"}
                  </>
                ) : (
                  <>
                    <XCircle className="w-3.5 h-3.5" />
                    {roll.targetLabel === "AC" ? "โจมตีพลาด! (MISS)" : "ล้มเหลว (FAIL)"}
                  </>
                )}
              </div>
            )}

            {typeof roll.damage === "number" && roll.damage > 0 && (
              <div className="text-sm font-extrabold text-rose-300">
                สร้างความเสียหาย -{roll.damage} HP!
              </div>
            )}

            <p className="text-[11px] text-stone-500 pt-1">
              (คลิกที่ใดก็ได้เพื่อดำเนินการต่อ)
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
