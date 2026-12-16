// 44-byte 靜音 WAV，用於首次使用者觸控時解鎖 iOS/iPadOS Safari 的 HTMLAudioElement 播放權限
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

const FALLBACK_TTS_ENDPOINTS = [
  (text: string) =>
    `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(text)}&type=2`,
  (text: string) =>
    `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=en-US&q=${encodeURIComponent(text)}`,
] as const;

export interface SpeakOptions {
  /** 是否由使用者直接點擊／按鍵觸發（行動端需要此訊號同步解鎖並啟用逾時備援） */
  readonly userInitiated?: boolean;
  readonly onStart?: () => void;
  readonly onEnd?: () => void;
}

export function selectPreferredEnglishVoice(
  voices: readonly SpeechSynthesisVoice[],
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  const norm = (lang: string) => lang.replace(/_/g, '-').toLowerCase();
  const isNatural = (name: string) =>
    /samantha|ava|allison|alex|nicky|aaron|google|aria|natural/i.test(name);

  return (
    // 行動端優先選擇本機離線語音（localService），避免雲端語音未下載或逾時導致無聲
    voices.find(
      (v) => v.localService && norm(v.lang).startsWith('en-us') && isNatural(v.name),
    ) ??
    voices.find((v) => v.localService && norm(v.lang).startsWith('en-us')) ??
    voices.find((v) => v.localService && norm(v.lang).startsWith('en')) ??
    voices.find((v) => norm(v.lang).startsWith('en-us') && isNatural(v.name)) ??
    voices.find((v) => norm(v.lang).startsWith('en-us')) ??
    voices.find((v) => norm(v.lang).startsWith('en')) ??
    null
  );
}

export class SoundEngineImpl {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private speechRate = 0.9;
  private preferredVoice: SpeechSynthesisVoice | null = null;

  // 持有目前播報中的 Utterance 參考，防止 iOS Safari / Android WebView 提前 GC 導致中斷無聲
  private activeUtterance: SpeechSynthesisUtterance | null = null;
  private fallbackAudio: HTMLAudioElement | null = null;
  private speakRequestId = 0;
  private pendingSpeakTimer: ReturnType<typeof setTimeout> | null = null;
  private watchdogTimer: ReturnType<typeof setTimeout> | null = null;
  private unlocked = false;
  private unlockListenersBound = false;

  configure(options: { enabled?: boolean; speechRate?: number }): void {
    if (options.enabled !== undefined) this.enabled = options.enabled;
    if (options.speechRate !== undefined) this.speechRate = options.speechRate;
  }

  /**
   * 預熱 Web Speech API 語音列表並綁定首次使用者互動解鎖（iOS/iPadOS/Android 必須）
   */
  prewarmSpeech(): void {
    if (typeof window === 'undefined') return;
    if ('speechSynthesis' in window) {
      this.refreshVoices();
      try {
        window.speechSynthesis.addEventListener?.('voiceschanged', () => {
          this.refreshVoices();
        });
      } catch {
        window.speechSynthesis.onvoiceschanged = () => this.refreshVoices();
      }
    }
    this.bindFirstGestureUnlock();
  }

  private refreshVoices(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const voices = window.speechSynthesis.getVoices();
      this.preferredVoice = selectPreferredEnglishVoice(voices);
    } catch {
      this.preferredVoice = null;
    }
  }

  private isTouchMobileOrTablet(): boolean {
    if (typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent || '';
    const isIpadDesktopUa =
      /Macintosh/i.test(ua) && (navigator.maxTouchPoints ?? 0) > 1;
    return /iPhone|iPad|iPod|Android|Mobile|Tablet/i.test(ua) || isIpadDesktopUa;
  }

  private bindFirstGestureUnlock(): void {
    if (this.unlockListenersBound || typeof document === 'undefined') return;
    this.unlockListenersBound = true;

    const onFirstGesture = () => {
      this.unlockFromGesture();
      document.removeEventListener('pointerdown', onFirstGesture, true);
      document.removeEventListener('touchstart', onFirstGesture, true);
      document.removeEventListener('click', onFirstGesture, true);
      document.removeEventListener('keydown', onFirstGesture, true);
    };

    document.addEventListener('pointerdown', onFirstGesture, { capture: true, passive: true });
    document.addEventListener('touchstart', onFirstGesture, { capture: true, passive: true });
    document.addEventListener('click', onFirstGesture, { capture: true, passive: true });
    document.addEventListener('keydown', onFirstGesture, { capture: true, passive: true });
  }

  /**
   * 在使用者手勢內同步解鎖 AudioContext、HTMLAudioElement 備援與 speechSynthesis
   */
  unlockFromGesture(skipSpeechPrimer = false): void {
    if (this.unlocked || typeof window === 'undefined') return;
    this.unlocked = true;

    // 1. 解鎖 Web Audio
    this.ensureContext();

    // 2. 解鎖共用的 HTMLAudioElement，確保 iOS Safari 在非同步備援時仍可播放 MP3
    if (typeof Audio !== 'undefined') {
      try {
        if (!this.fallbackAudio) {
          this.fallbackAudio = new Audio();
          this.fallbackAudio.preload = 'none';
        }
        const audio = this.fallbackAudio;
        audio.muted = true;
        audio.src = SILENT_WAV_DATA_URI;
        const p = audio.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            audio.pause();
            audio.currentTime = 0;
            audio.muted = false;
          }).catch(() => {
            audio.muted = false;
          });
        } else {
          audio.muted = false;
        }
      } catch {
        // ignore audio unlock error
      }
    }

    // 3. 喚醒 Web Speech API（僅在非緊接著播報且閒置時觸發靜音空句，避免與真實發音競爭）
    if ('speechSynthesis' in window) {
      this.refreshVoices();
      if (skipSpeechPrimer) return;
      try {
        const synth = window.speechSynthesis;
        if (synth.paused) synth.resume();
        if (!synth.speaking && !synth.pending && typeof SpeechSynthesisUtterance !== 'undefined') {
          const primer = new SpeechSynthesisUtterance('');
          primer.volume = 0;
          primer.rate = 10;
          synth.speak(primer);
        }
      } catch {
        // ignore speech primer error
      }
    }
  }

  private clearSpeechTimers(): void {
    if (this.pendingSpeakTimer) {
      clearTimeout(this.pendingSpeakTimer);
      this.pendingSpeakTimer = null;
    }
    if (this.watchdogTimer) {
      clearTimeout(this.watchdogTimer);
      this.watchdogTimer = null;
    }
  }

  private stopFallbackAudio(): void {
    if (!this.fallbackAudio) return;
    try {
      this.fallbackAudio.onplaying = null;
      this.fallbackAudio.onended = null;
      this.fallbackAudio.onerror = null;
      this.fallbackAudio.pause();
    } catch {
      // ignore
    }
  }

  stopSpeech(): void {
    this.speakRequestId += 1;
    this.clearSpeechTimers();
    this.stopFallbackAudio();
    this.activeUtterance = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const synth = window.speechSynthesis;
        if (synth.speaking || synth.pending) {
          synth.cancel();
        }
      } catch {
        // ignore
      }
    }
  }

  speak(text: string, options: SpeakOptions = {}): void {
    if (typeof window === 'undefined') return;
    const trimmed = text.trim();
    if (!trimmed) return;

    const userInitiated = options.userInitiated ?? false;

    // 行動端尚未有首次手勢前，避免自動播音把 Safari speechSynthesis 佇列卡死
    if (!userInitiated && !this.unlocked && this.isTouchMobileOrTablet()) {
      return;
    }
    if (userInitiated) {
      this.unlockFromGesture(true);
    }

    const reqId = ++this.speakRequestId;
    this.clearSpeechTimers();
    this.stopFallbackAudio();

    const hasSpeechApi =
      'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

    if (!hasSpeechApi) {
      this.playFallbackAudio(trimmed, reqId, options, 0);
      return;
    }

    const synth = window.speechSynthesis;
    if (!this.preferredVoice) {
      this.refreshVoices();
    }

    // 行動端若處於 paused 卡死狀態，先喚醒
    try {
      if (synth.paused) synth.resume();
    } catch {
      // ignore
    }

    const wasActive = Boolean(synth.speaking || synth.pending);
    const dispatchNative = (useVoice: boolean) => {
      if (reqId !== this.speakRequestId) return;
      try {
        const utterance = new SpeechSynthesisUtterance(trimmed);
        utterance.lang = 'en-US';
        utterance.rate = this.speechRate;
        utterance.volume = 1;
        if (useVoice && this.preferredVoice) {
          utterance.voice = this.preferredVoice;
        }

        let started = false;
        let settled = false;

        const finishFallback = () => {
          if (settled || reqId !== this.speakRequestId) return;
          settled = true;
          this.clearSpeechTimers();
          if (this.activeUtterance === utterance) this.activeUtterance = null;
          // 若指定 voice 失敗，先無 voice 重試一次系統預設美語
          if (useVoice && this.preferredVoice) {
            try {
              if (synth.speaking || synth.pending) synth.cancel();
            } catch {
              // ignore
            }
            dispatchNative(false);
            return;
          }
          // 系統語音仍失敗或無聲（如 LINE/IG 內建瀏覽器、缺 TTS 引擎平板）→ 自動切 MP3 備援
          try {
            if (synth.speaking || synth.pending) synth.cancel();
          } catch {
            // ignore
          }
          this.playFallbackAudio(trimmed, reqId, options, 0);
        };

        utterance.onstart = () => {
          if (reqId !== this.speakRequestId) return;
          started = true;
          if (this.watchdogTimer) {
            clearTimeout(this.watchdogTimer);
            this.watchdogTimer = null;
          }
          options.onStart?.();
        };

        utterance.onend = () => {
          if (reqId !== this.speakRequestId) return;
          settled = true;
          this.clearSpeechTimers();
          if (this.activeUtterance === utterance) this.activeUtterance = null;
          options.onEnd?.();
        };

        utterance.onerror = () => {
          if (started) {
            settled = true;
            this.clearSpeechTimers();
            if (this.activeUtterance === utterance) this.activeUtterance = null;
            options.onEnd?.();
            return;
          }
          finishFallback();
        };

        // 保留實例參考避免行動端瀏覽器提前 GC
        this.activeUtterance = utterance;
        synth.speak(utterance);
        if (synth.paused) synth.resume();

        // 若使用者主動點擊發音但系統 TTS 在 750ms 內完全未啟動，自動無縫切換至線上 MP3 語音
        if (userInitiated) {
          this.watchdogTimer = setTimeout(() => {
            if (!started && !settled && reqId === this.speakRequestId) {
              finishFallback();
            }
          }, 750);
        }
      } catch {
        this.playFallbackAudio(trimmed, reqId, options, 0);
      }
    };

    if (wasActive) {
      // 僅在真的有前一句正在播報時才 cancel，並延遲 60ms 避開 iOS/Android cancel-speak 競爭清空 bug
      try {
        synth.cancel();
      } catch {
        // ignore
      }
      this.pendingSpeakTimer = setTimeout(() => {
        this.pendingSpeakTimer = null;
        dispatchNative(true);
      }, 60);
    } else {
      // 閒置時直接同步在點擊手勢內呼叫 speak()，完整保留 iOS Safari 手勢權限
      dispatchNative(true);
    }
  }

  private playFallbackAudio(
    text: string,
    reqId: number,
    options: SpeakOptions,
    endpointIdx: number,
  ): void {
    if (reqId !== this.speakRequestId || typeof Audio === 'undefined') {
      options.onEnd?.();
      return;
    }
    const buildUrl = FALLBACK_TTS_ENDPOINTS[endpointIdx];
    if (!buildUrl) {
      options.onEnd?.();
      return;
    }

    try {
      if (!this.fallbackAudio) {
        this.fallbackAudio = new Audio();
      }
      const audio = this.fallbackAudio;
      audio.muted = false;
      audio.src = buildUrl(text);
      audio.playbackRate = Math.max(0.75, Math.min(1.25, this.speechRate));

      audio.onplaying = () => {
        if (reqId === this.speakRequestId) options.onStart?.();
      };
      audio.onended = () => {
        if (reqId === this.speakRequestId) options.onEnd?.();
      };
      audio.onerror = () => {
        if (reqId !== this.speakRequestId) return;
        this.playFallbackAudio(text, reqId, options, endpointIdx + 1);
      };

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          if (reqId !== this.speakRequestId) return;
          this.playFallbackAudio(text, reqId, options, endpointIdx + 1);
        });
      }
    } catch {
      this.playFallbackAudio(text, reqId, options, endpointIdx + 1);
    }
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) this.ctx = new AudioCtx();
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    type: OscillatorType,
    duration: number,
    gain: number,
    offset = 0,
    rampTo?: number,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const t0 = ctx.currentTime + offset;
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (rampTo) {
        osc.frequency.exponentialRampToValueAtTime(rampTo, t0 + duration);
      }
      g.gain.setValueAtTime(gain, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + duration);
    } catch {
      // ignore Web Audio failure
    }
  }

  playCorrect(combo = 1): void {
    // 連擊越高音階越亮（最高升 6 個半音）
    const pitchMult = Math.pow(2, Math.min(6, Math.max(0, combo - 1)) / 12);
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      this.tone(f * pitchMult, 'square', 0.12, 0.06, i * 0.065);
    });
  }

  playUltimate(): void {
    const notes = [392, 523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((f, i) => {
      this.tone(f, 'sawtooth', 0.16, 0.07, i * 0.055);
    });
  }

  playWrong(): void {
    this.tone(190, 'sawtooth', 0.24, 0.08, 0, 118);
  }

  playWiggle(): void {
    this.tone(170, 'triangle', 0.11, 0.1, 0, 92);
  }

  playCaptureSuccess(): void {
    const seq = [
      { f: 523.25, d: 0.09, t: 0 },
      { f: 587.33, d: 0.09, t: 0.08 },
      { f: 659.25, d: 0.09, t: 0.16 },
      { f: 783.99, d: 0.14, t: 0.24 },
      { f: 1046.5, d: 0.36, t: 0.42 },
    ];
    seq.forEach((n) => this.tone(n.f, 'square', n.d, 0.07, n.t));
  }

  playVictory(): void {
    const seq = [
      { f: 523.25, d: 0.12, t: 0 },
      { f: 659.25, d: 0.12, t: 0.12 },
      { f: 783.99, d: 0.12, t: 0.24 },
      { f: 1046.5, d: 0.34, t: 0.36 },
    ];
    seq.forEach((n) => this.tone(n.f, 'square', n.d, 0.07, n.t));
  }

  playEvolution(): void {
    for (let i = 0; i < 8; i++) {
      this.tone(360 + i * 130, 'triangle', 0.1, 0.07, i * 0.075);
    }
  }
}

export const SoundEngine = new SoundEngineImpl();
