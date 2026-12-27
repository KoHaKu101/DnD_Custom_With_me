"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import {
  Crosshair,
  Footprints,
  Heart,
  Loader2,
  LogOut,
  Mountain,
  Shield,
  Skull,
  Sparkles,
  Sword,
} from "lucide-react";
import {
  getAttackRange,
  getManhattanDistance,
  getReachableTiles,
} from "@/lib/combatEngine";
import { CLASS_CONFIGS } from "@/lib/constants";
import type { GameState, Skill } from "@/types/game";

interface CombatGridProps {
  state: GameState;
  isLoading: boolean;
  isLoadingAudio?: boolean;
  onMoveTile: (target: { x: number; y: number }) => void;
  onAttackEnemy: (enemyId: string, skill?: Skill) => void;
  onUseSupportSkill: (skill: Skill) => void;
  onUsePotion: () => void;
  onDash: () => void;
  onEndTurn: () => void;
  onExitCombat: () => void;
}

export default function CombatGrid({
  state,
  isLoading,
  isLoadingAudio = false,
  onMoveTile,
  onAttackEnemy,
  onUseSupportSkill,
  onUsePotion,
  onDash,
  onEndTurn,
  onExitCombat,
}: CombatGridProps) {
  const player = state.players[0];
  const { combat } = state;
  const [selectedSkillId, setSelectedSkillId] = useState<string | null>(null);

  const selectedSkill = useMemo(
    () => player.skills.find((s) => s.id === selectedSkillId),
    [player.skills, selectedSkillId]
  );

  const aliveEnemies = useMemo(
    () => combat.enemies.filter((e) => e.hp > 0),
    [combat.enemies]
  );

  const reachableTiles = useMemo(() => {
    const occupied = aliveEnemies.map((e) => e.position);
    return getReachableTiles(
      player.position,
      combat.movesRemaining,
      combat.gridSize,
      combat.obstacles,
      occupied
    );
  }, [
    aliveEnemies,
    combat.gridSize,
    combat.movesRemaining,
    combat.obstacles,
    player.position,
  ]);

  const reachableSet = useMemo(
    () => new Set(reachableTiles.map((t) => `${t.x},${t.y}`)),
    [reachableTiles]
  );

  const obstacleSet = useMemo(
    () => new Set(combat.obstacles.map((o) => `${o.x},${o.y}`)),
    [combat.obstacles]
  );

  const attackRange = getAttackRange(player, selectedSkill);
  const potionCount =
    player.inventory.find((i) => i.type === "potion")?.quantity ?? 0;

  return (
    <section className="flex flex-col h-full rounded-2xl border border-rose-500/30 bg-[#14121d]/95 shadow-xl overflow-hidden">
      {/* Top Combat Status Header */}
      <div className="border-b border-rose-500/25 bg-[#1b121b]/90 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/20 border border-rose-500/40 px-2.5 py-1 text-xs font-bold text-rose-200">
            <Sword className="w-3.5 h-3.5" />
            Round {combat.round}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 px-2.5 py-1 text-xs font-semibold text-emerald-200">
            <Footprints className="w-3.5 h-3.5" />
            เดินเหลือ: {combat.movesRemaining} ช่อง
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
              combat.actionUsed
                ? "border-stone-700 bg-stone-900 text-stone-400"
                : "border-amber-500/40 bg-amber-950/35 text-amber-200"
            }`}
          >
            Action: {combat.actionUsed ? "ใช้แล้ว" : "พร้อมใช้งาน"}
          </span>
          {combat.playerAcBonus > 0 && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-950/40 px-2 py-1 text-xs text-sky-200">
              <Shield className="w-3 h-3" /> +{combat.playerAcBonus} AC
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onExitCombat}
          disabled={isLoading}
          className="inline-flex items-center gap-1 rounded-lg border border-stone-700 bg-[#181523] px-2.5 py-1 text-xs text-stone-300 hover:border-amber-400 transition cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          ถอยออกจากฉากสู้
        </button>
      </div>

      {/* Waiting for AI DM / Audio Banner */}
      {isLoading && (
        <div className="border-b border-amber-500/30 bg-amber-950/40 px-4 py-2 flex items-center justify-center gap-2 text-xs font-semibold text-amber-200">
          <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
          <span>
            {isLoadingAudio
              ? "กำลังโหลดเสียงพากย์ AI..."
              : "กำลังรอ AI DM บรรยายผลการต่อสู้ (กรุณารอสักครู่)..."}
          </span>
        </div>
      )}

      {/* Center 8x8 Grid + Enemy Roster */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 flex flex-col xl:flex-row items-center xl:items-start justify-center gap-5">
        {/* 8x8 Tactical Board */}
        <div className="relative w-full max-w-[440px] aspect-square grid grid-cols-8 gap-1 p-2 rounded-xl border border-amber-500/25 bg-[#0c0a12] shadow-2xl">
          {isLoading && (
            <div className="absolute inset-0 z-10 rounded-xl bg-black/55 backdrop-blur-[1px] flex items-center justify-center cursor-wait">
              <div className="rounded-xl border border-amber-500/40 bg-[#14121d]/95 px-4 py-2.5 flex items-center gap-2.5 text-xs font-semibold text-amber-200 shadow-xl">
                <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                <span>
                  {isLoadingAudio ? "กำลังโหลดเสียงพากย์..." : "รอ AI DM ตอบกลับ..."}
                </span>
              </div>
            </div>
          )}
          {Array.from({ length: combat.gridSize * combat.gridSize }).map(
            (_, index) => {
              const x = index % combat.gridSize;
              const y = Math.floor(index / combat.gridSize);
              const key = `${x},${y}`;
              const isPlayer =
                player.position.x === x && player.position.y === y;
              const enemy = aliveEnemies.find(
                (e) => e.position.x === x && e.position.y === y
              );
              const isObstacle = obstacleSet.has(key);
              const isReachable =
                !isPlayer && !enemy && !isObstacle && reachableSet.has(key);

              const inAttackRange =
                Boolean(enemy) &&
                !combat.actionUsed &&
                getManhattanDistance(player.position, { x, y }) <= attackRange;

              return (
                <button
                  key={key}
                  type="button"
                  disabled={
                    isLoading ||
                    (!isReachable && !inAttackRange)
                  }
                  onClick={() => {
                    if (inAttackRange && enemy) {
                      onAttackEnemy(enemy.id, selectedSkill);
                      setSelectedSkillId(null);
                    } else if (isReachable) {
                      onMoveTile({ x, y });
                    }
                  }}
                  title={
                    isPlayer
                      ? `${player.name} (${x},${y})`
                      : enemy
                      ? `${enemy.name} HP ${enemy.hp}/${enemy.maxHp} AC ${enemy.ac}`
                      : isObstacle
                      ? "เสาหินกีดขวาง"
                      : isReachable
                      ? `คลิกเพื่อเดินไป (${x},${y})`
                      : `(${x},${y})`
                  }
                  className={`relative flex flex-col items-center justify-center rounded-md border text-[10px] transition ${
                    isPlayer
                      ? "border-amber-300 bg-amber-500/25 text-amber-200 shadow-[0_0_12px_rgba(245,158,11,0.4)]"
                      : enemy
                      ? inAttackRange
                        ? "border-rose-400 bg-rose-600/35 text-rose-100 ring-2 ring-rose-400/60 cursor-pointer hover:scale-105"
                        : "border-rose-500/40 bg-rose-950/45 text-rose-200"
                      : isObstacle
                      ? "border-stone-800 bg-stone-900/90 text-stone-600"
                      : isReachable
                      ? "border-emerald-500/45 bg-emerald-950/35 hover:bg-emerald-800/45 cursor-pointer"
                      : "border-stone-800/60 bg-[#14111d]"
                  }`}
                >
                  {isPlayer && (
                    <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-full overflow-hidden border-2 border-amber-400 shadow-[0_0_10px_rgba(245,158,11,0.55)]">
                      <Image
                        src={
                          player.avatarUrl ||
                          player.portraitUrl ||
                          CLASS_CONFIGS[player.classId]?.portrait ||
                          "/images/classes/warrior.jpg"
                        }
                        alt={player.name}
                        width={36}
                        height={36}
                        unoptimized
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                  )}
                  {enemy && (
                    <>
                      <Skull className="w-4 h-4 sm:w-5 sm:h-5 text-rose-300" />
                      <span className="text-[8px] font-bold leading-none mt-0.5">
                        {enemy.hp}/{enemy.maxHp}
                      </span>
                    </>
                  )}
                  {isObstacle && <Mountain className="w-3.5 h-3.5" />}
                  {isReachable && (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400/80" />
                  )}
                </button>
              );
            }
          )}
        </div>

        {/* Enemy Status & Instructions */}
        <div className="w-full xl:w-60 space-y-3">
          <div className="rounded-xl border border-stone-800 bg-[#0e0c15] p-3 space-y-2">
            <div className="text-xs font-bold text-rose-300 flex items-center gap-1.5">
              <Crosshair className="w-3.5 h-3.5" />
              ศัตรูในฉาก (ระยะโจมตี {attackRange} ช่อง)
            </div>
            {aliveEnemies.map((e) => {
              const dist = getManhattanDistance(player.position, e.position);
              const inRange = dist <= attackRange && !combat.actionUsed;
              return (
                <div
                  key={e.id}
                  className={`rounded-lg border p-2 text-xs ${
                    inRange
                      ? "border-rose-400/60 bg-rose-950/30"
                      : "border-stone-800 bg-[#161321]"
                  }`}
                >
                  <div className="font-semibold text-stone-100">{e.name}</div>
                  <div className="flex justify-between text-[11px] text-stone-400 mt-1">
                    <span>
                      HP {e.hp}/{e.maxHp}
                    </span>
                    <span>AC {e.ac}</span>
                    <span>ห่าง {dist} ช่อง</span>
                  </div>
                </div>
              );
            })}
          </div>

          <p className="text-[11px] text-stone-400 leading-relaxed px-1">
            • คลิกช่องสีเขียวเพื่อเดิน (สูงสุด 4 ช่อง/เทิร์น)
            <br />• คลิกตัวศัตรูที่เรืองแสงสีแดงเพื่อโจมตี หรือเลือกสกิลด้านล่าง
          </p>
        </div>
      </div>

      {/* Bottom Combat Action Toolbar */}
      <div className="border-t border-stone-800 bg-[#100e18] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={combat.actionUsed || isLoading}
            onClick={() => setSelectedSkillId(null)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer disabled:opacity-40 ${
              selectedSkillId === null
                ? "border-amber-400 bg-amber-500/20 text-amber-200"
                : "border-stone-700 bg-[#1a1726] text-stone-300"
            }`}
          >
            <Sword className="w-3.5 h-3.5" />
            โจมตีปกติ ({player.weapon.damageDie})
          </button>

          {player.skills.map((skill) => {
            const canAfford = player.mp >= skill.mpCost;
            const isSelected = selectedSkillId === skill.id;
            return (
              <button
                key={skill.id}
                type="button"
                disabled={combat.actionUsed || !canAfford || isLoading}
                onClick={() => {
                  if (skill.type === "attack") {
                    setSelectedSkillId(isSelected ? null : skill.id);
                  } else {
                    onUseSupportSkill(skill);
                    setSelectedSkillId(null);
                  }
                }}
                title={skill.description}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer disabled:opacity-40 ${
                  isSelected
                    ? "border-sky-400 bg-sky-500/25 text-sky-100"
                    : "border-stone-700 bg-[#1a1726] text-stone-200 hover:border-sky-500/50"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                {skill.nameTh} ({skill.mpCost} MP)
              </button>
            );
          })}

          <button
            type="button"
            disabled={
              potionCount <= 0 || player.hp >= player.maxHp || isLoading
            }
            onClick={onUsePotion}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-950/30 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-900/40 disabled:opacity-40 transition cursor-pointer"
          >
            <Heart className="w-3.5 h-3.5" />
            ดื่มยา ({potionCount})
          </button>

          <button
            type="button"
            disabled={combat.actionUsed || isLoading}
            onClick={onDash}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-700 bg-[#1a1726] px-3 py-2 text-xs font-semibold text-stone-200 hover:border-amber-400 disabled:opacity-40 transition cursor-pointer"
          >
            <Footprints className="w-3.5 h-3.5 text-emerald-400" />
            Dash (+4 ช่อง)
          </button>
        </div>

        <button
          type="button"
          disabled={isLoading}
          onClick={() => {
            setSelectedSkillId(null);
            onEndTurn();
          }}
          className="rounded-xl bg-gradient-to-r from-rose-700 to-rose-600 px-4 py-2 text-xs font-bold text-white hover:brightness-110 disabled:opacity-40 transition cursor-pointer"
        >
          จบเทิร์น (End Turn)
        </button>
      </div>
    </section>
  );
}
