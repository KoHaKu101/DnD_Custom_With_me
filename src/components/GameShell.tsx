"use client";

import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AlertTriangle, X } from "lucide-react";
import CharacterCreator from "@/components/CharacterCreator";
import CharacterSheetBar from "@/components/CharacterSheetBar";
import CombatGrid from "@/components/CombatGrid";
import DiceOverlay, { type ActiveDiceRoll } from "@/components/DiceOverlay";
import DMChatLog from "@/components/DMChatLog";
import ExplorationStage from "@/components/ExplorationStage";
import HeaderBar from "@/components/HeaderBar";
import LevelUpModal from "@/components/LevelUpModal";
import {
  clearAudioCache,
  playDiceResult,
  playPrefetchedAudio,
  prefetchAITTS,
  replayNarration,
  setActiveSpeechRate,
  stopSpeech,
  type TtsProvider,
} from "@/lib/audio";
import {
  movePlayerOnGrid,
  playerAttackEnemy,
  playerDash,
  playerUseSupportSkill,
  runEnemyTurns,
  startCombat,
} from "@/lib/combatEngine";
import { rollD20 } from "@/lib/dice";
import {
  appendLog,
  applyDMResponse,
  applyLevelUp,
  clearGameState,
  createInitialGameState,
  drinkHealthPotion,
  loadGameState,
  performLongRestSafe,
  performShortRest,
  saveGameState,
} from "@/lib/gameEngine";
import type {
  AIDMResponse,
  DiceRollResult,
  DMRequestPayload,
  GameState,
  Player,
  Skill,
  StatKey,
} from "@/types/game";

const emptySubscribe = () => () => {};

export default function GameShell() {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [gameState, setGameState] = useState<GameState | null>(() =>
    loadGameState()
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [isGeneratingPortrait, setIsGeneratingPortrait] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastFailedRequest, setLastFailedRequest] =
    useState<DMRequestPayload | null>(null);
  const [activeDiceOverlay, setActiveDiceOverlay] =
    useState<ActiveDiceRoll | null>(null);

  // TTS state
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [ttsMode, setTtsMode] = useState<TtsProvider>("microsoft");
  const [ttsRate, setTtsRate] = useState(1);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const ttsEnabledRef = useRef(ttsEnabled);
  const ttsModeRef = useRef(ttsMode);
  const ttsRateRef = useRef(ttsRate);
  useEffect(() => {
    ttsEnabledRef.current = ttsEnabled;
  }, [ttsEnabled]);
  useEffect(() => {
    ttsModeRef.current = ttsMode;
  }, [ttsMode]);
  useEffect(() => {
    ttsRateRef.current = ttsRate;
    setActiveSpeechRate(ttsRate);
  }, [ttsRate]);

  // Stop speech and release cached audio on unmount
  useEffect(() => {
    return () => clearAudioCache();
  }, []);

  // Persist state on changes
  useEffect(() => {
    if (isClient && gameState) {
      saveGameState(gameState);
    }
  }, [isClient, gameState]);

  const callDM = useCallback(
    async (
      currentState: GameState,
      actionType: DMRequestPayload["actionType"],
      playerAction?: string,
      rollResult?: DiceRollResult,
      combatSummary?: string
    ) => {
      setIsLoading(true);
      setErrorMsg(null);
      setLastFailedRequest(null);

      const payload: DMRequestPayload = {
        state: currentState,
        actionType,
        playerAction,
        rollResult,
        combatSummary,
      };

      const sendRequest = async () => {
        const res = await fetch("/api/dm", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        return { res, data };
      };

      try {
        let { res, data } = await sendRequest();

        // Automatic transparent retry once for transient 502/503/504 spikes
        if (!res.ok && (res.status === 502 || res.status === 503 || res.status === 504)) {
          await new Promise((r) => setTimeout(r, 1200));
          const retryAttempt = await sendRequest();
          res = retryAttempt.res;
          data = retryAttempt.data;
        }

        if (!res.ok) {
          throw new Error(data?.error || "ไม่สามารถเชื่อมต่อ AI DM ได้");
        }

        const dmResponse = data as AIDMResponse;
        let prefetchedUrl: string | null = null;
        if (ttsEnabledRef.current && ttsModeRef.current !== "browser") {
          setIsLoadingAudio(true);
          try {
            prefetchedUrl = await prefetchAITTS(
              dmResponse.narration,
              ttsModeRef.current
            );
          } finally {
            setIsLoadingAudio(false);
          }
        }

        const nextState = applyDMResponse(
          currentState,
          dmResponse,
          playerAction
        );
        setGameState(nextState);

        if (ttsEnabledRef.current && dmResponse.narration.trim()) {
          playPrefetchedAudio(prefetchedUrl, dmResponse.narration, {
            mode: ttsModeRef.current,
            rate: ttsRateRef.current,
            onStart: () => setIsSpeaking(true),
            onEnd: () => setIsSpeaking(false),
          });
        }
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ";
        setLastFailedRequest(payload);
        setErrorMsg(message);
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const handleRetryLastRequest = () => {
    if (!lastFailedRequest || isLoading) return;
    const req = lastFailedRequest;
    callDM(
      req.state,
      req.actionType,
      req.playerAction,
      req.rollResult,
      req.combatSummary
    );
  };

  const compressDataUrl = useCallback((dataUrl: string): Promise<string> => {
    return new Promise((resolve) => {
      if (typeof window === "undefined") {
        resolve(dataUrl);
        return;
      }
      const img = new window.Image();
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  }, []);

  const generatePortraitForPlayer = useCallback(
    async (targetPlayer: Player) => {
      setIsGeneratingPortrait(true);
      try {
        const res = await fetch("/api/generate-avatar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: targetPlayer.name,
            genderId: targetPlayer.gender,
            raceId: targetPlayer.raceId,
            classId: targetPlayer.classId,
            race: targetPlayer.raceNameTh,
            gender: targetPlayer.genderNameTh,
            currentClass: targetPlayer.currentClass,
            personality: targetPlayer.personality,
            backstory: targetPlayer.backstory,
          }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as { avatarUrl?: string };
        if (!data.avatarUrl) return;

        const finalUrl = data.avatarUrl.startsWith("data:")
          ? await compressDataUrl(data.avatarUrl)
          : data.avatarUrl;

        setGameState((prev) => {
          if (!prev || prev.players.length === 0) return prev;
          const updatedFirst: Player = {
            ...prev.players[0],
            avatarUrl: finalUrl,
          };
          return {
            ...prev,
            players: [updatedFirst, ...prev.players.slice(1)],
          };
        });
      } catch {
        // Fallback to static class portrait silently
      } finally {
        setIsGeneratingPortrait(false);
      }
    },
    [compressDataUrl]
  );

  const handleCharacterComplete = (player: Player) => {
    const initial = createInitialGameState(player);
    setGameState(initial);
    callDM(initial, "start");
    if (!player.avatarUrl) {
      generatePortraitForPlayer(player);
    }
  };

  const handlePlayerAction = (action: string) => {
    if (!gameState || isLoading || gameState.pendingRoll) return;

    const withPlayerLog: GameState = {
      ...gameState,
      recentLogs: appendLog(gameState.recentLogs, {
        type: "player",
        text: action,
      }),
    };
    setGameState(withPlayerLog);
    callDM(withPlayerLog, "action", action);
  };

  const handleRollComplete = (result: DiceRollResult, wasPending: boolean) => {
    if (!gameState || activeDiceOverlay) return;

    setActiveDiceOverlay({
      id: `roll_${Date.now()}`,
      raw: result.raw,
      modifier: result.modifier,
      stat: result.stat,
      total: result.total,
      targetValue: wasPending ? result.dc : 0,
      targetLabel: wasPending ? "DC" : "",
      outcome: result.outcome,
      title: result.reason,
      onFinish: () => {
        setActiveDiceOverlay(null);
        const rollLogText = wasPending
          ? `${result.reason} (${result.stat} DC ${result.dc})`
          : `ทอยเต๋าอิสระ (${result.stat} +${result.modifier} = ${result.total})`;

        const withRollLog: GameState = {
          ...gameState,
          recentLogs: appendLog(gameState.recentLogs, {
            type: "roll",
            text: rollLogText,
            roll: result,
          }),
        };
        setGameState(withRollLog);

        if (wasPending) {
          const originalAction = gameState.pendingRoll?.originalAction;
          callDM(withRollLog, "roll_result", originalAction, result);
        }
      },
    });
  };

  const handleUsePotion = () => {
    if (!gameState) return;
    const outcome = drinkHealthPotion(gameState);
    if (outcome) {
      setGameState(outcome.state);
    }
  };

  const handleStartTestCombat = () => {
    if (!gameState || isLoading) return;
    setGameState(startCombat(gameState));
  };

  const handleShortRest = () => {
    if (!gameState || isLoading || gameState.pendingRoll) return;
    const nextState = performShortRest(gameState);
    if (nextState) {
      setGameState(nextState);
    }
  };

  const handleLongRest = () => {
    if (
      !gameState ||
      isLoading ||
      gameState.pendingRoll ||
      gameState.mode !== "exploration" ||
      gameState.areaSafety === "danger"
    ) {
      return;
    }

    if (gameState.areaSafety === "safe") {
      const rested = performLongRestSafe(gameState);
      setGameState(rested);
      callDM(
        rested,
        "action",
        "ผู้เล่นพักผ่อนระยะยาว (Long Rest) จนถึงเช้าแล้ว"
      );
      return;
    }

    // Risky area: roll d20 (1-5 = Ambush, 6-20 = Safe)
    const raw = rollD20();
    const isAmbush = raw <= 5;
    const outcome =
      raw === 20
        ? "crit_success"
        : raw === 1
        ? "crit_fail"
        : isAmbush
        ? "fail"
        : "success";

    const rollRecord: DiceRollResult = {
      raw,
      modifier: 0,
      stat: "DEX",
      total: raw,
      dc: 6,
      outcome,
      reason: "เช็กการลอบโจมตีระหว่างตั้งแคมป์ (Ambush Check)",
    };

    setActiveDiceOverlay({
      id: `ambush_${Date.now()}`,
      raw,
      modifier: 0,
      stat: "DEX",
      total: raw,
      targetValue: 6,
      targetLabel: "DC",
      outcome,
      title: "เช็กการลอบโจมตีกลางดึก (ออก 1-5 โดน Ambush!)",
      onFinish: () => {
        setActiveDiceOverlay(null);
        if (isAmbush) {
          const withAmbushLog: GameState = {
            ...gameState,
            recentLogs: appendLog(gameState.recentLogs, {
              type: "roll",
              text: "ตั้งแคมป์ในพื้นที่เสี่ยงไม่สำเร็จ — ถูกมอนสเตอร์ลอบโจมตีกลางดึก!",
              roll: rollRecord,
            }),
          };
          setGameState(withAmbushLog);
          callDM(
            withAmbushLog,
            "action",
            "ผู้เล่นพยายามตั้งแคมป์นอนในพื้นที่เสี่ยงแต่ถูกมอนสเตอร์ลอบโจมตีกลางดึก ให้เริ่มโหมด Combat และเสกมอนสเตอร์ออกมาทันที"
          );
        } else {
          const withSafeLog: GameState = {
            ...performLongRestSafe(gameState),
            recentLogs: appendLog(performLongRestSafe(gameState).recentLogs, {
              type: "roll",
              text: "เฝ้ายามตลอดคืนอย่างปลอดภัย ไม่ถูกซุ่มโจมตี",
              roll: rollRecord,
            }),
          };
          setGameState(withSafeLog);
          callDM(
            withSafeLog,
            "action",
            "ผู้เล่นตั้งแคมป์พักผ่อนระยะยาวในพื้นที่เสี่ยงได้อย่างปลอดภัยจนถึงเช้าแล้ว"
          );
        }
      },
    });
  };

  const handleConfirmLevelUp = (chosenStat: StatKey, evolutionId?: string) => {
    if (!gameState) return;
    playDiceResult("crit_success");
    setGameState(applyLevelUp(gameState, chosenStat, evolutionId));
  };

  const handleMoveTile = (target: { x: number; y: number }) => {
    if (!gameState || isLoading) return;
    setGameState(movePlayerOnGrid(gameState, target));
  };

  const handleCombatAttack = (enemyId: string, skill?: Skill) => {
    if (!gameState || isLoading || activeDiceOverlay) return;
    const result = playerAttackEnemy(gameState, enemyId, skill);
    if (!result) return;

    const latestRoll = [...result.state.recentLogs]
      .reverse()
      .find((l) => l.type === "roll")?.roll;

    if (!latestRoll) {
      setGameState(result.state);
      callDM(result.state, "combat_narration", undefined, undefined, result.summary);
      return;
    }

    setActiveDiceOverlay({
      id: `combat_roll_${Date.now()}`,
      raw: latestRoll.raw,
      modifier: latestRoll.modifier,
      stat: latestRoll.stat,
      total: latestRoll.total,
      targetValue: latestRoll.dc,
      targetLabel: "AC",
      outcome: result.outcome,
      title: latestRoll.reason,
      damage: result.hit ? result.damage : 0,
      onFinish: () => {
        setActiveDiceOverlay(null);
        setGameState(result.state);
        callDM(
          result.state,
          "combat_narration",
          undefined,
          undefined,
          result.summary
        );
      },
    });
  };

  const handleCombatSupportSkill = (skill: Skill) => {
    if (!gameState || isLoading) return;
    const result = playerUseSupportSkill(gameState, skill);
    if (!result) return;
    setGameState(result.state);
  };

  const handleCombatDash = () => {
    if (!gameState || isLoading) return;
    setGameState(playerDash(gameState));
  };

  const handleEndTurn = () => {
    if (!gameState || isLoading) return;
    const result = runEnemyTurns(gameState);
    setGameState(result.state);
    callDM(result.state, "combat_narration", undefined, undefined, result.summary);
  };

  const handleChangeTtsMode = (nextMode: TtsProvider) => {
    stopSpeech();
    setIsSpeaking(false);
    setTtsMode(nextMode);
  };

  const handleReturnToExploration = () => {
    if (!gameState) return;
    setGameState({
      ...gameState,
      mode: "exploration",
      combat: {
        ...gameState.combat,
        turnOrder: [],
        currentTurnIndex: 0,
        enemies: [],
      },
      recentLogs: appendLog(gameState.recentLogs, {
        type: "system",
        text: "กลับสู่โหมด Exploration",
      }),
    });
  };

  const handleToggleTts = () => {
    setTtsEnabled((prev) => {
      const next = !prev;
      if (!next) {
        stopSpeech();
        setIsSpeaking(false);
      }
      return next;
    });
  };

  const handleSkipSpeech = () => {
    stopSpeech();
    setIsSpeaking(false);
  };

  const handleReplayText = (text: string) => {
    if (!text.trim() || isLoading) return;
    if (ttsModeRef.current !== "browser") {
      setIsLoadingAudio(true);
    }
    replayNarration(text, {
      mode: ttsModeRef.current,
      rate: ttsRateRef.current,
      onStart: () => {
        setIsLoadingAudio(false);
        setIsSpeaking(true);
      },
      onEnd: () => {
        setIsLoadingAudio(false);
        setIsSpeaking(false);
      },
    }).finally(() => setIsLoadingAudio(false));
  };

  const handleReplaySpeech = () => {
    if (!gameState?.lastNarration || isLoading) return;
    handleReplayText(gameState.lastNarration);
  };

  const handleResetGame = () => {
    if (
      typeof window !== "undefined" &&
      !window.confirm("ต้องการล้างความคืบหน้าและสร้างตัวละครใหม่หรือไม่?")
    ) {
      return;
    }
    stopSpeech();
    setIsSpeaking(false);
    clearGameState();
    setLastFailedRequest(null);
    setErrorMsg(null);
    setGameState(null);
  };

  if (!isClient) {
    return (
      <div className="min-h-screen flex items-center justify-center text-stone-400 text-sm">
        กำลังโหลดบันทึกการผจญภัย...
      </div>
    );
  }

  if (!gameState) {
    return <CharacterCreator onComplete={handleCharacterComplete} />;
  }

  const player = gameState.players[0];

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col">
      <HeaderBar
        currentAnchor={gameState.story.currentAnchor}
        mode={gameState.mode}
        ttsEnabled={ttsEnabled}
        ttsMode={ttsMode}
        ttsRate={ttsRate}
        isSpeaking={isSpeaking}
        isLoadingAudio={isLoadingAudio}
        canReplay={Boolean(gameState.lastNarration) && !isLoading}
        onToggleTts={handleToggleTts}
        onChangeTtsMode={handleChangeTtsMode}
        onChangeTtsRate={setTtsRate}
        onSkipSpeech={handleSkipSpeech}
        onReplaySpeech={handleReplaySpeech}
        onResetGame={handleResetGame}
      />

      {errorMsg && (
        <div className="bg-rose-950/80 border-b border-rose-500/40 px-4 py-2.5 text-xs sm:text-sm text-rose-200">
          <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <div className="flex items-center gap-2">
              {lastFailedRequest && (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={handleRetryLastRequest}
                  className="rounded-lg border border-amber-400/60 bg-amber-500/20 px-3 py-1 text-xs font-bold text-amber-200 hover:bg-amber-500/30 disabled:opacity-50 transition cursor-pointer"
                >
                  ลองส่งซ้ำ (ไม่ต้องทอยเต๋าใหม่)
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setLastFailedRequest(null);
                }}
                className="text-rose-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main 2-Column Workspace: Center 65% + Right 35% */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto p-3 sm:p-4 flex flex-col lg:flex-row gap-4 min-h-0 overflow-hidden">
        <div className="w-full lg:w-[65%] flex flex-col min-h-[380px] lg:min-h-0 lg:h-full overflow-hidden">
          {gameState.mode === "combat" ? (
            <CombatGrid
              state={gameState}
              isLoading={isLoading}
              isLoadingAudio={isLoadingAudio}
              onMoveTile={handleMoveTile}
              onAttackEnemy={handleCombatAttack}
              onUseSupportSkill={handleCombatSupportSkill}
              onUsePotion={handleUsePotion}
              onDash={handleCombatDash}
              onEndTurn={handleEndTurn}
              onExitCombat={handleReturnToExploration}
            />
          ) : (
            <ExplorationStage
              state={gameState}
              isLoading={isLoading}
              isLoadingAudio={isLoadingAudio}
              onSelectAction={handlePlayerAction}
              onStartTestCombat={handleStartTestCombat}
              onShortRest={handleShortRest}
              onLongRest={handleLongRest}
            />
          )}
        </div>

        <div className="w-full lg:w-[35%] flex flex-col min-h-[360px] lg:min-h-0 lg:h-full overflow-hidden">
          <DMChatLog
            logs={gameState.recentLogs}
            isLoading={isLoading}
            isLoadingAudio={isLoadingAudio}
            pendingRoll={gameState.pendingRoll}
            onSendAction={handlePlayerAction}
            onReplayText={handleReplayText}
          />
        </div>
      </main>

      {/* Bottom Character Sheet + D20 Roller */}
      <CharacterSheetBar
        player={player}
        pendingRoll={gameState.pendingRoll}
        isLoading={isLoading || Boolean(activeDiceOverlay)}
        isGeneratingPortrait={isGeneratingPortrait}
        onRollComplete={handleRollComplete}
        onUsePotion={handleUsePotion}
        onRegeneratePortrait={() => generatePortraitForPlayer(player)}
      />

      <DiceOverlay roll={activeDiceOverlay} />

      {gameState.pendingLevelUp && (
        <LevelUpModal player={player} onConfirm={handleConfirmLevelUp} />
      )}
    </div>
  );
}
