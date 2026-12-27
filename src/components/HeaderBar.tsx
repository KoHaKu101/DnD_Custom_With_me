"use client";

import React from "react";
import {
  Compass,
  Loader2,
  MapPin,
  RotateCcw,
  SkipForward,
  Swords,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { TtsProvider } from "@/lib/audio";
import type { GameMode } from "@/types/game";

interface HeaderBarProps {
  currentAnchor: string;
  mode: GameMode;
  ttsEnabled: boolean;
  ttsMode: TtsProvider;
  ttsRate: number;
  isSpeaking: boolean;
  isLoadingAudio: boolean;
  canReplay: boolean;
  onToggleTts: () => void;
  onChangeTtsMode: (mode: TtsProvider) => void;
  onChangeTtsRate: (rate: number) => void;
  onSkipSpeech: () => void;
  onReplaySpeech: () => void;
  onResetGame: () => void;
}

const RATES = [1, 1.25, 1.5];

const TTS_OPTIONS: Array<{ id: TtsProvider; label: string; title: string }> = [
  {
    id: "microsoft",
    label: "MS Neural",
    title: "Microsoft Neural Thai (th-TH-NiwatNeural) ฟรีไม่จำกัด",
  },
  {
    id: "google",
    label: "Google AI",
    title: "Google Gemini AI TTS (จำกัดโควตา Free Tier)",
  },
  {
    id: "browser",
    label: "เบราว์เซอร์",
    title: "เสียงพากย์ของเบราว์เซอร์ (Web Speech API)",
  },
];

export default function HeaderBar({
  currentAnchor,
  mode,
  ttsEnabled,
  ttsMode,
  ttsRate,
  isSpeaking,
  isLoadingAudio,
  canReplay,
  onToggleTts,
  onChangeTtsMode,
  onChangeTtsRate,
  onSkipSpeech,
  onReplaySpeech,
  onResetGame,
}: HeaderBarProps) {
  return (
    <header className="border-b border-amber-500/20 bg-[#12101a]/95 px-4 py-2.5 backdrop-blur-md">
      <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-3">
        {/* Title & Location */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="hidden sm:flex items-center justify-center w-9 h-9 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 font-display font-bold">
            D20
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-sm sm:text-base font-bold font-display text-amber-100 truncate">
                Chronicles of the Obsidian Fog
              </h1>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold border ${
                  mode === "combat"
                    ? "border-rose-500/40 bg-rose-950/50 text-rose-300"
                    : "border-emerald-500/40 bg-emerald-950/40 text-emerald-300"
                }`}
              >
                {mode === "combat" ? (
                  <>
                    <Swords className="w-3 h-3" /> Combat
                  </>
                ) : (
                  <>
                    <Compass className="w-3 h-3" /> Exploration
                  </>
                )}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-stone-400 truncate">
              <MapPin className="w-3.5 h-3.5 text-amber-400/80 shrink-0" />
              <span className="truncate">{currentAnchor}</span>
            </div>
          </div>
        </div>

        {/* TTS Controls & Reset */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 rounded-lg border border-stone-800 bg-[#0b0a10] p-1">
            <button
              type="button"
              onClick={onToggleTts}
              title={ttsEnabled ? "ปิดเสียงพากย์" : "เปิดเสียงพากย์"}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                ttsEnabled
                  ? "bg-amber-500/20 text-amber-200 border border-amber-500/30"
                  : "text-stone-400 hover:text-stone-200"
              }`}
            >
              {ttsEnabled ? (
                <Volume2 className={`w-3.5 h-3.5 ${isSpeaking ? "animate-pulse text-amber-400" : ""}`} />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                {ttsEnabled ? "เสียงพากย์ ON" : "เสียงพากย์ OFF"}
              </span>
            </button>

            <div className="flex items-center border-l border-stone-800 pl-1 ml-0.5 gap-0.5">
              {TTS_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeTtsMode(opt.id)}
                  title={opt.title}
                  className={`rounded px-2 py-0.5 text-[11px] font-medium transition cursor-pointer ${
                    ttsMode === opt.id
                      ? "bg-amber-500/25 text-amber-200 border border-amber-500/40 font-semibold"
                      : "text-stone-400 hover:text-stone-200"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {isLoadingAudio && (
              <span className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30">
                <Loader2 className="w-3 h-3 animate-spin" />
                กำลังโหลดเสียง...
              </span>
            )}

            {canReplay && !isLoadingAudio && (
              <button
                type="button"
                onClick={onReplaySpeech}
                title="ฟังเสียงบรรยายล่าสุดซ้ำ"
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-emerald-300 hover:bg-stone-800 transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">ฟังซ้ำ</span>
              </button>
            )}

            {isSpeaking && (
              <button
                type="button"
                onClick={onSkipSpeech}
                title="ข้ามเสียงพูด"
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-amber-300 hover:bg-stone-800 transition cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Skip</span>
              </button>
            )}

            <div className="flex items-center border-l border-stone-800 pl-1 ml-0.5 gap-0.5">
              {RATES.map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => onChangeTtsRate(rate)}
                  className={`rounded px-1.5 py-0.5 text-[11px] font-medium transition cursor-pointer ${
                    ttsRate === rate
                      ? "bg-amber-500 text-stone-950 font-bold"
                      : "text-stone-400 hover:text-stone-200"
                  }`}
                >
                  {rate}x
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={onResetGame}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-700 bg-[#1a1726] px-3 py-1.5 text-xs font-medium text-stone-300 hover:border-rose-500/50 hover:text-rose-300 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            เริ่มเกมใหม่
          </button>
        </div>
      </div>
    </header>
  );
}
