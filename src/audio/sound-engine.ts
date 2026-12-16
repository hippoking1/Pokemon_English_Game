class SoundEngineImpl {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private speechRate = 0.9;
  private preferredVoice: SpeechSynthesisVoice | null = null;

  configure(options: { enabled?: boolean; speechRate?: number }): void {
    if (options.enabled !== undefined) this.enabled = options.enabled;
    if (options.speechRate !== undefined) this.speechRate = options.speechRate;
  }

  /**
   * 預熱 Web Speech API 語音列表，避免首題發音延遲
   */
  prewarmSpeech(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const pickVoice = () => {
      const voices = window.speechSynthesis.getVoices();
      this.preferredVoice =
        voices.find((v) => v.lang === 'en-US' && /google|samantha|natural|aria/i.test(v.name)) ??
        voices.find((v) => v.lang.startsWith('en-US')) ??
        voices.find((v) => v.lang.startsWith('en')) ??
        null;
    };
    pickVoice();
    window.speechSynthesis.onvoiceschanged = pickVoice;
  }

  speak(text: string): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (!text.trim()) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = this.speechRate;
      if (this.preferredVoice) utterance.voice = this.preferredVoice;
      window.speechSynthesis.speak(utterance);
    } catch {
      // ignore synthesis errors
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
