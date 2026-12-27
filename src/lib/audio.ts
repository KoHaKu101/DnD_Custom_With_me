import type { RollOutcome } from "@/types/game";

export type TtsProvider = "microsoft" | "google" | "browser";

let sharedAudioCtx: AudioContext | null = null;
let activeAudio: HTMLAudioElement | null = null;
let activeFetchController: AbortController | null = null;
let cachedAudio: { text: string; url: string } | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === "suspended") {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

/**
 * Plays a short bone/wood dice tick sound during the roll animation.
 */
export function playDiceTick(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = "triangle";
  osc.frequency.setValueAtTime(280 + Math.random() * 180, now);
  osc.frequency.exponentialRampToValueAtTime(110, now + 0.045);

  gain.gain.setValueAtTime(0.08, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.05);
}

/**
 * Plays a result sound effect based on roll outcome (Nat 20 fanfare, Nat 1 fumble, or normal thud).
 */
export function playDiceResult(outcome?: RollOutcome): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  if (outcome === "crit_success") {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      const t = now + i * 0.07;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    });
    return;
  }

  if (outcome === "crit_fail") {
    const notes = [220, 185, 138.59];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      const t = now + i * 0.09;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.34);
    });
    return;
  }

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(190, now);
  osc.frequency.exponentialRampToValueAtTime(75, now + 0.14);
  gain.gain.setValueAtTime(0.16, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.16);
}

export function sanitizeForSpeech(text: string): string {
  return text
    .replace(/[*_`#>~]/g, "")
    .replace(/\[(.*?)\]\(.*?\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanupActiveAudio(): void {
  if (activeFetchController) {
    activeFetchController.abort();
    activeFetchController = null;
  }
  if (activeAudio) {
    activeAudio.onplay = null;
    activeAudio.onended = null;
    activeAudio.onerror = null;
    activeAudio.pause();
    activeAudio = null;
  }
}

function setCachedAudio(text: string, url: string): void {
  if (cachedAudio && cachedAudio.url !== url) {
    URL.revokeObjectURL(cachedAudio.url);
  }
  cachedAudio = { text, url };
}

export function clearAudioCache(): void {
  cleanupActiveAudio();
  if (cachedAudio) {
    URL.revokeObjectURL(cachedAudio.url);
    cachedAudio = null;
  }
}

export function stopSpeech(): void {
  cleanupActiveAudio();
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

export function setActiveSpeechRate(rate: number): void {
  if (activeAudio) {
    activeAudio.playbackRate = rate;
  }
}

function pickBestThaiVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const thaiVoices = voices.filter((v) =>
    v.lang.toLowerCase().startsWith("th")
  );
  if (thaiVoices.length === 0) return undefined;

  const preferredKeywords = ["online", "natural", "google", "premwadee", "niwat"];
  const natural = thaiVoices.find((v) =>
    preferredKeywords.some((kw) => v.name.toLowerCase().includes(kw))
  );
  return natural ?? thaiVoices[0];
}

/**
 * Upgraded Web Speech API fallback (prefers Online/Natural Thai voices).
 */
export function speakThaiBrowser(
  text: string,
  rate = 1,
  onStart?: () => void,
  onEnd?: () => void
): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    onEnd?.();
    return;
  }

  const synth = window.speechSynthesis;
  const wasActive = synth.speaking || synth.pending;
  if (wasActive) {
    synth.cancel();
  }

  const cleaned = sanitizeForSpeech(text);
  if (!cleaned) {
    onEnd?.();
    return;
  }

  const utterance = new SpeechSynthesisUtterance(cleaned);
  utterance.lang = "th-TH";
  utterance.rate = rate;

  const bestVoice = pickBestThaiVoice(synth.getVoices());
  if (bestVoice) {
    utterance.voice = bestVoice;
  }

  utterance.onstart = () => onStart?.();
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();

  const triggerSpeak = () => {
    if (synth.paused) {
      synth.resume();
    }
    synth.speak(utterance);
  };

  if (wasActive) {
    setTimeout(triggerSpeak, 50);
  } else {
    triggerSpeak();
  }
}

/**
 * Prefetches Gemini AI TTS WAV audio as an Object URL (6s timeout) so text and voice can start simultaneously.
 */
export async function prefetchAITTS(
  text: string,
  provider: "microsoft" | "google" = "microsoft"
): Promise<string | null> {
  const cleaned = sanitizeForSpeech(text);
  if (!cleaned) return null;

  const cacheKey = `${provider}:${cleaned}`;
  if (cachedAudio?.text === cacheKey) {
    return cachedAudio.url;
  }

  stopSpeech();

  const controller = new AbortController();
  activeFetchController = controller;
  const timeoutId = setTimeout(() => controller.abort(), 7000);

  try {
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: cleaned, provider }),
      signal: controller.signal,
    });

    if (!res.ok) return null;

    const blob = await res.blob();
    if (controller.signal.aborted) return null;

    const url = URL.createObjectURL(blob);
    setCachedAudio(cacheKey, url);
    return url;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
    if (activeFetchController === controller) {
      activeFetchController = null;
    }
  }
}

/**
 * Plays a prefetched Object URL immediately, or falls back to browser TTS.
 */
export async function playPrefetchedAudio(
  objectUrl: string | null,
  fallbackText: string,
  options: {
    mode: TtsProvider;
    rate: number;
    onStart?: () => void;
    onEnd?: () => void;
  }
): Promise<void> {
  const cleaned = sanitizeForSpeech(fallbackText);
  if (!cleaned) {
    options.onEnd?.();
    return;
  }

  if (options.mode === "browser" || !objectUrl) {
    speakThaiBrowser(cleaned, options.rate, options.onStart, options.onEnd);
    return;
  }

  stopSpeech();

  const audio = new Audio(objectUrl);
  audio.playbackRate = options.rate;
  activeAudio = audio;

  audio.onplay = () => options.onStart?.();
  audio.onended = () => {
    cleanupActiveAudio();
    options.onEnd?.();
  };
  audio.onerror = () => {
    cleanupActiveAudio();
    speakThaiBrowser(cleaned, options.rate, options.onStart, options.onEnd);
  };

  try {
    await audio.play();
  } catch {
    cleanupActiveAudio();
    speakThaiBrowser(cleaned, options.rate, options.onStart, options.onEnd);
  }
}

/**
 * Replays narration instantaneously from cache if available, otherwise fetches/speaks again.
 */
export async function replayNarration(
  text: string,
  options: {
    mode: TtsProvider;
    rate: number;
    onStart?: () => void;
    onEnd?: () => void;
  }
): Promise<void> {
  const cleaned = sanitizeForSpeech(text);
  if (!cleaned) return;

  if (options.mode !== "browser") {
    const cacheKey = `${options.mode}:${cleaned}`;
    if (cachedAudio?.text === cacheKey) {
      await playPrefetchedAudio(cachedAudio.url, cleaned, options);
      return;
    }
  }

  await speakNarration(cleaned, options);
}

/**
 * Speaks narration using selected TTS provider (/api/tts) with automatic fallback to browser TTS.
 */
export async function speakNarration(
  text: string,
  options: {
    mode: TtsProvider;
    rate: number;
    onStart?: () => void;
    onEnd?: () => void;
  }
): Promise<void> {
  const cleaned = sanitizeForSpeech(text);
  if (!cleaned) {
    options.onEnd?.();
    return;
  }

  stopSpeech();

  if (options.mode === "browser") {
    speakThaiBrowser(cleaned, options.rate, options.onStart, options.onEnd);
    return;
  }

  const provider = options.mode;
  const cacheKey = `${provider}:${cleaned}`;
  const controller = new AbortController();
  activeFetchController = controller;

  try {
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: cleaned, provider }),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`TTS HTTP ${res.status}`);
    }

    const blob = await res.blob();
    if (controller.signal.aborted) return;

    const url = URL.createObjectURL(blob);
    setCachedAudio(cacheKey, url);

    const audio = new Audio(url);
    audio.playbackRate = options.rate;
    activeAudio = audio;

    audio.onplay = () => options.onStart?.();
    audio.onended = () => {
      cleanupActiveAudio();
      options.onEnd?.();
    };
    audio.onerror = () => {
      cleanupActiveAudio();
      speakThaiBrowser(cleaned, options.rate, options.onStart, options.onEnd);
    };

    await audio.play();
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return;
    }
    cleanupActiveAudio();
    speakThaiBrowser(cleaned, options.rate, options.onStart, options.onEnd);
  }
}
