import type { LanguageId, MoveVfxStyle } from '../types/domain';

// 44-byte 靜音 WAV，用於首次使用者觸控時解鎖 iOS/iPadOS Safari 的 HTMLAudioElement 播放權限
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

const LANG_SPEECH_CONFIG: Readonly<
  Record<
    LanguageId,
    {
      readonly bcp47: string;
      readonly prefix: string;
      readonly naturalHint: RegExp;
      readonly fallbackEndpoints: ReadonlyArray<(text: string) => string>;
    }
  >
> = {
  en: {
    bcp47: 'en-US',
    prefix: 'en',
    naturalHint: /samantha|ava|allison|alex|nicky|aaron|google|aria|natural/i,
    fallbackEndpoints: [
      (text: string) =>
        `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(text)}&type=2`,
      (text: string) =>
        `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=en-US&q=${encodeURIComponent(text)}`,
    ],
  },
  ja: {
    bcp47: 'ja-JP',
    prefix: 'ja',
    naturalHint: /kyoko|otoya|haruka|nanami|keita|google|natural|o-ren/i,
    fallbackEndpoints: [
      (text: string) =>
        `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=ja&q=${encodeURIComponent(text)}`,
      (text: string) =>
        `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(text)}&le=jap`,
    ],
  },
  it: {
    bcp47: 'it-IT',
    prefix: 'it',
    naturalHint: /alice|luca|elsa|diego|federica|google|natural/i,
    fallbackEndpoints: [
      (text: string) =>
        `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=it&q=${encodeURIComponent(text)}`,
    ],
  },
  de: {
    bcp47: 'de-DE',
    prefix: 'de',
    naturalHint: /anna|helena|martin|viktor|katja|conrad|google|natural/i,
    fallbackEndpoints: [
      (text: string) =>
        `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=de&q=${encodeURIComponent(text)}`,
    ],
  },
};

export interface SpeakOptions {
  /** 指定朗讀語系（省略則使用目前啟用語言） */
  readonly lang?: LanguageId;
  /** 覆寫單次語速（例如入門殿堂 0.75x 慢速模式） */
  readonly rateOverride?: number;
  /** 是否由使用者直接點擊／按鍵觸發（行動端需要此訊號同步解鎖並啟用逾時備援） */
  readonly userInitiated?: boolean;
  readonly onStart?: () => void;
  readonly onEnd?: () => void;
}

export function selectPreferredVoice(
  voices: readonly SpeechSynthesisVoice[],
  lang: LanguageId = 'en',
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  const cfg = LANG_SPEECH_CONFIG[lang] ?? LANG_SPEECH_CONFIG.en;
  const norm = (l: string) => l.replace(/_/g, '-').toLowerCase();
  const targetExact = cfg.bcp47.toLowerCase();
  const targetPrefix = cfg.prefix.toLowerCase();
  const isNatural = (name: string) => cfg.naturalHint.test(name);

  return (
    // 行動端優先選擇本機離線語音（localService），避免雲端語音未下載或逾時導致無聲
    voices.find(
      (v) => v.localService && norm(v.lang).startsWith(targetExact) && isNatural(v.name),
    ) ??
    voices.find((v) => v.localService && norm(v.lang).startsWith(targetExact)) ??
    voices.find((v) => v.localService && norm(v.lang).startsWith(targetPrefix)) ??
    voices.find((v) => norm(v.lang).startsWith(targetExact) && isNatural(v.name)) ??
    voices.find((v) => norm(v.lang).startsWith(targetExact)) ??
    voices.find((v) => norm(v.lang).startsWith(targetPrefix)) ??
    null
  );
}

/** 向後相容舊測試匯出 */
export function selectPreferredEnglishVoice(
  voices: readonly SpeechSynthesisVoice[],
): SpeechSynthesisVoice | null {
  return selectPreferredVoice(voices, 'en');
}

export function getFallbackTtsEndpoints(
  lang: LanguageId = 'en',
): ReadonlyArray<(text: string) => string> {
  return (LANG_SPEECH_CONFIG[lang] ?? LANG_SPEECH_CONFIG.en).fallbackEndpoints;
}

export class SoundEngineImpl {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private speechRate = 0.9;
  private activeLanguage: LanguageId = 'en';
  private preferredVoices = new Map<LanguageId, SpeechSynthesisVoice | null>();

  // 持有目前播報中的 Utterance 參考，防止 iOS Safari / Android WebView 提前 GC 導致中斷無聲
  private activeUtterance: SpeechSynthesisUtterance | null = null;
  private fallbackAudio: HTMLAudioElement | null = null;
  private speakRequestId = 0;
  private pendingSpeakTimer: ReturnType<typeof setTimeout> | null = null;
  private watchdogTimer: ReturnType<typeof setTimeout> | null = null;
  private unlocked = false;
  private unlockListenersBound = false;

  configure(options: {
    enabled?: boolean;
    speechRate?: number;
    language?: LanguageId;
  }): void {
    if (options.enabled !== undefined) this.enabled = options.enabled;
    if (options.speechRate !== undefined) this.speechRate = options.speechRate;
    if (options.language !== undefined) this.activeLanguage = options.language;
  }

  setLanguage(lang: LanguageId): void {
    this.activeLanguage = lang;
  }

  getLanguage(): LanguageId {
    return this.activeLanguage;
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
      (['en', 'ja', 'it', 'de'] as const).forEach((lang) => {
        this.preferredVoices.set(lang, selectPreferredVoice(voices, lang));
      });
    } catch {
      this.preferredVoices.clear();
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

    this.ensureContext();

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

    const lang = options.lang ?? this.activeLanguage;
    const langCfg = LANG_SPEECH_CONFIG[lang] ?? LANG_SPEECH_CONFIG.en;
    const rate = options.rateOverride ?? this.speechRate;
    const userInitiated = options.userInitiated ?? false;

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
      this.playFallbackAudio(trimmed, lang, rate, reqId, options, 0);
      return;
    }

    const synth = window.speechSynthesis;
    if (!this.preferredVoices.get(lang)) {
      this.refreshVoices();
    }
    const preferredVoice = this.preferredVoices.get(lang) ?? null;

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
        utterance.lang = langCfg.bcp47;
        utterance.rate = rate;
        utterance.volume = 1;
        if (useVoice && preferredVoice) {
          utterance.voice = preferredVoice;
        }

        let started = false;
        let settled = false;

        const finishFallback = () => {
          if (settled || reqId !== this.speakRequestId) return;
          settled = true;
          this.clearSpeechTimers();
          if (this.activeUtterance === utterance) this.activeUtterance = null;
          if (useVoice && preferredVoice) {
            try {
              if (synth.speaking || synth.pending) synth.cancel();
            } catch {
              // ignore
            }
            dispatchNative(false);
            return;
          }
          try {
            if (synth.speaking || synth.pending) synth.cancel();
          } catch {
            // ignore
          }
          this.playFallbackAudio(trimmed, lang, rate, reqId, options, 0);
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

        this.activeUtterance = utterance;
        synth.speak(utterance);
        if (synth.paused) synth.resume();

        if (userInitiated) {
          this.watchdogTimer = setTimeout(() => {
            if (!started && !settled && reqId === this.speakRequestId) {
              finishFallback();
            }
          }, 750);
        }
      } catch {
        this.playFallbackAudio(trimmed, lang, rate, reqId, options, 0);
      }
    };

    if (wasActive) {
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
      dispatchNative(true);
    }
  }

  private playFallbackAudio(
    text: string,
    lang: LanguageId,
    rate: number,
    reqId: number,
    options: SpeakOptions,
    endpointIdx: number,
  ): void {
    if (reqId !== this.speakRequestId || typeof Audio === 'undefined') {
      options.onEnd?.();
      return;
    }
    const endpoints = getFallbackTtsEndpoints(lang);
    const buildUrl = endpoints[endpointIdx];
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
      audio.playbackRate = Math.max(0.75, Math.min(1.25, rate));

      audio.onplaying = () => {
        if (reqId === this.speakRequestId) options.onStart?.();
      };
      audio.onended = () => {
        if (reqId === this.speakRequestId) options.onEnd?.();
      };
      audio.onerror = () => {
        if (reqId !== this.speakRequestId) return;
        this.playFallbackAudio(text, lang, rate, reqId, options, endpointIdx + 1);
      };

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          if (reqId !== this.speakRequestId) return;
          this.playFallbackAudio(text, lang, rate, reqId, options, endpointIdx + 1);
        });
      }
    } catch {
      this.playFallbackAudio(text, lang, rate, reqId, options, endpointIdx + 1);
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
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, rampTo), t0 + duration);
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

  /**
   * 招式專屬 8-bit 合成音效（17 種招式風格分組演出）
   */
  playMoveSfx(vfx: MoveVfxStyle, isUltimate = false): void {
    const boost = isUltimate ? 1.25 : 1;
    switch (vfx) {
      case 'thunderbolt':
        this.tone(1480, 'sawtooth', 0.06, 0.065 * boost, 0, 420);
        this.tone(1920, 'square', 0.08, 0.055 * boost, 0.055, 620);
        this.tone(980, 'sawtooth', 0.14, 0.06 * boost, 0.12, 180);
        break;
      case 'flamethrower':
      case 'fireblast':
        this.tone(240, 'sawtooth', 0.24, 0.065 * boost, 0, 520);
        this.tone(360, 'triangle', 0.22, 0.055 * boost, 0.08, 140);
        if (isUltimate) this.tone(180, 'sawtooth', 0.28, 0.07, 0.16, 85);
        break;
      case 'hydro-stream':
        this.tone(320, 'sine', 0.18, 0.065 * boost, 0, 740);
        this.tone(520, 'triangle', 0.18, 0.05 * boost, 0.09, 240);
        break;
      case 'vine-leaf':
      case 'slash-rush':
        this.tone(1200, 'triangle', 0.07, 0.065 * boost, 0, 320);
        this.tone(1560, 'sawtooth', 0.08, 0.055 * boost, 0.07, 460);
        break;
      case 'solar-beam':
        this.tone(380, 'sine', 0.16, 0.05 * boost, 0, 1180);
        this.tone(1320, 'sawtooth', 0.22, 0.065 * boost, 0.16, 660);
        break;
      case 'blizzard':
        this.tone(1760, 'sine', 0.09, 0.05 * boost, 0, 1120);
        this.tone(2093, 'triangle', 0.12, 0.05 * boost, 0.07, 1320);
        this.tone(1568, 'sine', 0.16, 0.05 * boost, 0.14, 880);
        break;
      case 'psychic-wave':
        this.tone(660, 'sine', 0.14, 0.06 * boost, 0, 990);
        this.tone(990, 'sine', 0.14, 0.055 * boost, 0.07, 520);
        this.tone(820, 'triangle', 0.18, 0.05 * boost, 0.14, 1240);
        break;
      case 'shadow-claw':
        this.tone(260, 'sawtooth', 0.15, 0.065 * boost, 0, 120);
        this.tone(420, 'square', 0.12, 0.05 * boost, 0.08, 175);
        break;
      case 'rock-quake':
        this.tone(130, 'sawtooth', 0.22, 0.08 * boost, 0, 52);
        this.tone(98, 'triangle', 0.24, 0.075 * boost, 0.1, 45);
        break;
      case 'poison-sludge':
        this.tone(340, 'triangle', 0.1, 0.055 * boost, 0, 210);
        this.tone(280, 'sine', 0.12, 0.055 * boost, 0.09, 440);
        this.tone(220, 'triangle', 0.14, 0.055 * boost, 0.17, 150);
        break;
      case 'gust-dive':
        this.tone(480, 'sine', 0.18, 0.055 * boost, 0, 1120);
        this.tone(880, 'triangle', 0.14, 0.05 * boost, 0.1, 360);
        break;
      case 'martial-combo':
        this.tone(240, 'square', 0.06, 0.07 * boost, 0, 110);
        this.tone(290, 'square', 0.06, 0.07 * boost, 0.08, 120);
        this.tone(360, 'sawtooth', 0.11, 0.075 * boost, 0.16, 90);
        break;
      case 'dragon-meteor':
        this.tone(540, 'sawtooth', 0.18, 0.065 * boost, 0, 190);
        this.tone(720, 'square', 0.2, 0.06 * boost, 0.1, 260);
        break;
      case 'sing-notes':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          this.tone(f, 'sine', 0.14, 0.055 * boost, idx * 0.07);
        });
        break;
      default:
        this.tone(280, 'square', 0.11, 0.07 * boost, 0, 125);
        break;
    }
  }

  playWarp(): void {
    this.tone(330, 'sine', 0.22, 0.05, 0, 880);
    this.tone(554.37, 'triangle', 0.26, 0.045, 0.09, 1108.73);
  }

  playCorrect(combo = 1): void {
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
