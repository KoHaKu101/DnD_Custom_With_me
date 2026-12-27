"use client";

import React, { useEffect, useRef, useState } from "react";
import { Dices, Loader2, MessageSquare, Send, Volume2 } from "lucide-react";
import type { GameLogEntry, PendingRoll } from "@/types/game";

interface DMChatLogProps {
  logs: GameLogEntry[];
  isLoading: boolean;
  isLoadingAudio?: boolean;
  pendingRoll: PendingRoll | null;
  onSendAction: (action: string) => void;
  onReplayText?: (text: string) => void;
}

export default function DMChatLog({
  logs,
  isLoading,
  isLoadingAudio = false,
  pendingRoll,
  onSendAction,
  onReplayText,
}: DMChatLogProps) {
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs, isLoading]);

  const isLocked = isLoading || pendingRoll !== null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLocked) return;
    setInput("");
    onSendAction(trimmed);
  };

  return (
    <aside className="flex flex-col h-full rounded-2xl border border-amber-500/20 bg-[#14121d]/90 shadow-xl overflow-hidden">
      {/* Header */}
      <div className="border-b border-stone-800/90 bg-[#191624]/80 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-bold text-amber-100">
          <MessageSquare className="w-4 h-4 text-amber-400" />
          บันทึกการผจญภัย &amp; AI DM
        </div>
        <span className="text-[11px] text-stone-400">
          {logs.length} รายการ
        </span>
      </div>

      {/* Scrollable Log Feed */}
      <div
        ref={scrollRef}
        className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3 max-h-[420px] lg:max-h-none"
      >
        {logs.length === 0 && (
          <p className="text-xs text-stone-500 text-center py-8">
            ยังไม่มีบันทึกเหตุการณ์...
          </p>
        )}

        {logs.map((entry) => {
          if (entry.type === "player") {
            return (
              <div key={entry.id} className="flex justify-end">
                <div className="max-w-[88%] rounded-xl rounded-tr-sm border border-amber-500/30 bg-amber-950/30 px-3.5 py-2 text-sm text-amber-100">
                  {entry.text}
                </div>
              </div>
            );
          }

          if (entry.type === "roll" && entry.roll) {
            const { outcome, raw, modifier, stat, total, dc } = entry.roll;
            const isCritSuccess = outcome === "crit_success";
            const isCritFail = outcome === "crit_fail";
            const isPass = outcome === "success" || isCritSuccess;

            return (
              <div
                key={entry.id}
                className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                  isCritSuccess
                    ? "border-amber-400 bg-amber-950/40 text-amber-200"
                    : isCritFail
                    ? "border-rose-500 bg-rose-950/45 text-rose-200"
                    : isPass
                    ? "border-emerald-500/40 bg-emerald-950/30 text-emerald-200"
                    : "border-orange-500/40 bg-orange-950/30 text-orange-200"
                }`}
              >
                <div className="flex items-center justify-between font-bold mb-1">
                  <span className="inline-flex items-center gap-1.5">
                    <Dices className="w-3.5 h-3.5" />
                    {isCritSuccess
                      ? "NAT 20! สำเร็จขั้นสูงสุด"
                      : isCritFail
                      ? "NAT 1! ล้มเหลววิกฤต"
                      : isPass
                      ? "สำเร็จ (Success)"
                      : "ล้มเหลว (Fail)"}
                  </span>
                  <span>
                    d20({raw}) + {stat}({modifier >= 0 ? `+${modifier}` : modifier}) ={" "}
                    <strong className="text-sm">{total}</strong>{" "}
                    {dc > 0 ? `/ DC ${dc}` : ""}
                  </span>
                </div>
                <p className="text-[11px] opacity-90">{entry.text}</p>
              </div>
            );
          }

          if (entry.type === "system") {
            return (
              <div
                key={entry.id}
                className="rounded-lg border border-stone-800 bg-[#0d0b14] px-3 py-2 text-xs text-sky-300"
              >
                {entry.text}
              </div>
            );
          }

          // DM Narration
          const isLatestDm =
            logs
              .slice()
              .reverse()
              .find((l) => l.type === "dm")?.id === entry.id;

          return (
            <div
              key={entry.id}
              className={`rounded-xl rounded-tl-sm border px-3.5 py-2.5 text-sm leading-relaxed ${
                isLatestDm
                  ? "border-amber-500/45 border-l-4 border-l-amber-400 bg-[#1f1b2d] text-stone-100 shadow-sm"
                  : "border-stone-800 bg-[#1a1726] text-stone-200"
              }`}
            >
              <p className="whitespace-pre-line">{entry.text}</p>
              {onReplayText && (
                <div className="flex justify-end mt-1.5">
                  <button
                    type="button"
                    disabled={isLoadingAudio}
                    onClick={() => onReplayText(entry.text)}
                    title="ฟังเสียงบรรยายข้อความนี้ซ้ำ"
                    className="inline-flex items-center gap-1 rounded-md border border-stone-700/80 bg-[#13101c] px-2 py-0.5 text-[11px] text-amber-300/90 hover:border-amber-400/60 hover:text-amber-200 disabled:opacity-50 transition cursor-pointer"
                  >
                    {isLoadingAudio ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Volume2 className="w-3 h-3" />
                    )}
                    {isLoadingAudio ? "กำลังโหลดเสียง..." : "ฟังซ้ำ"}
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {isLoading && (
          <div className="flex items-center gap-2 text-xs text-amber-300/90 px-2 py-1">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            {isLoadingAudio
              ? "กำลังสังเคราะห์เสียงพากย์..."
              : "DM กำลังตอบกลับ..."}
          </div>
        )}

        {!isLoading && isLoadingAudio && (
          <div className="flex items-center gap-2 text-xs text-amber-300/90 px-2 py-1">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            กำลังสังเคราะห์เสียงพากย์...
          </div>
        )}
      </div>

      {/* Free-text Action Input */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-stone-800/90 bg-[#100e18] p-3"
      >
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isLocked}
            placeholder={
              pendingRoll
                ? "กรุณาทอยเต๋า d20 ก่อน..."
                : isLoading
                ? "รอ DM สักครู่..."
                : "พิมพ์การกระทำของคุณอิสระ..."
            }
            className="flex-1 rounded-xl border border-stone-700 bg-[#0b0a10] px-3.5 py-2.5 text-sm text-stone-100 placeholder:text-stone-500 focus:border-amber-500 focus:outline-none disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={isLocked || !input.trim()}
            className="inline-flex items-center justify-center rounded-xl bg-amber-500 px-3.5 py-2.5 text-stone-950 font-bold hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
            title="ส่งคำสั่ง"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </form>
    </aside>
  );
}
