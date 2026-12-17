// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getFallbackTtsEndpoints,
  selectPreferredEnglishVoice,
  selectPreferredVoice,
  SoundEngineImpl,
} from '../sound-engine';

describe('SoundEngine mobile/tablet speech reliability', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('prefers localService en-US / en_US voices over remote voices', () => {
    const voices = [
      { name: 'Google US English', lang: 'en-US', localService: false },
      { name: 'Samantha', lang: 'en_US', localService: true },
      { name: 'Daniel', lang: 'en-GB', localService: true },
    ] as unknown as SpeechSynthesisVoice[];

    const picked = selectPreferredEnglishVoice(voices);
    expect(picked?.name).toBe('Samantha');
  });

  it('speaks synchronously on user tap without calling cancel() when idle and resumes if paused', () => {
    const cancel = vi.fn();
    const resume = vi.fn();
    const speak = vi.fn((u: SpeechSynthesisUtterance) => {
      u.onstart?.(new Event('start') as SpeechSynthesisEvent);
      u.onend?.(new Event('end') as SpeechSynthesisEvent);
    });

    class MockUtterance {
      text: string;
      lang = '';
      rate = 1;
      volume = 1;
      voice: SpeechSynthesisVoice | null = null;
      onstart: ((ev: SpeechSynthesisEvent) => void) | null = null;
      onend: ((ev: SpeechSynthesisEvent) => void) | null = null;
      onerror: ((ev: SpeechSynthesisErrorEvent) => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }

    vi.stubGlobal('SpeechSynthesisUtterance', MockUtterance);
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        speaking: false,
        pending: false,
        paused: true,
        cancel,
        resume,
        speak,
        getVoices: () => [],
      },
    });

    const engine = new SoundEngineImpl();
    const onStart = vi.fn();
    const onEnd = vi.fn();
    engine.speak('apple', { userInitiated: true, onStart, onEnd });

    expect(cancel).not.toHaveBeenCalled();
    expect(resume).toHaveBeenCalled();
    expect(speak).toHaveBeenCalledTimes(1);
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('falls back to MP3 audio if native speechSynthesis hangs silently on mobile tap', () => {
    vi.useFakeTimers();

    const speak = vi.fn(); // 模擬系統 TTS 靜默吞掉、不觸發 onstart
    const cancel = vi.fn();
    const resume = vi.fn();

    class MockUtterance {
      text: string;
      lang = '';
      rate = 1;
      volume = 1;
      voice: SpeechSynthesisVoice | null = null;
      onstart: ((ev: SpeechSynthesisEvent) => void) | null = null;
      onend: ((ev: SpeechSynthesisEvent) => void) | null = null;
      onerror: ((ev: SpeechSynthesisErrorEvent) => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }

    const playedSrcs: string[] = [];
    class MockAudio {
      src = '';
      muted = false;
      preload = '';
      playbackRate = 1;
      currentTime = 0;
      onplaying: (() => void) | null = null;
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;
      play = vi.fn(() => {
        playedSrcs.push(this.src);
        this.onplaying?.();
        return Promise.resolve();
      });
      pause = vi.fn();
    }

    vi.stubGlobal('SpeechSynthesisUtterance', MockUtterance);
    vi.stubGlobal('Audio', MockAudio);
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        speaking: false,
        pending: false,
        paused: false,
        cancel,
        resume,
        speak,
        getVoices: () => [],
      },
    });

    const engine = new SoundEngineImpl();
    const onStart = vi.fn();
    engine.speak('vocabulary', { userInitiated: true, onStart });

    expect(speak).toHaveBeenCalledTimes(1);
    expect(playedSrcs.some((s) => s.includes('vocabulary'))).toBe(false);

    vi.advanceTimersByTime(800);

    expect(playedSrcs.some((s) => s.includes('dict.youdao.com/dictvoice?audio=vocabulary'))).toBe(
      true,
    );
    expect(onStart).toHaveBeenCalled();
  });

  it('selects preferred voices and fallback endpoints across ja, it, de, and en', () => {
    const voices = [
      { name: 'Kyoko', lang: 'ja-JP', localService: true },
      { name: 'Alice', lang: 'it_IT', localService: true },
      { name: 'Anna', lang: 'de-DE', localService: true },
      { name: 'Samantha', lang: 'en-US', localService: true },
    ] as unknown as SpeechSynthesisVoice[];

    expect(selectPreferredVoice(voices, 'ja')?.name).toBe('Kyoko');
    expect(selectPreferredVoice(voices, 'it')?.name).toBe('Alice');
    expect(selectPreferredVoice(voices, 'de')?.name).toBe('Anna');
    expect(selectPreferredVoice(voices, 'en')?.name).toBe('Samantha');

    expect(getFallbackTtsEndpoints('ja')[0]!('みず')).toContain('tl=ja');
    expect(getFallbackTtsEndpoints('it')[0]!('acqua')).toContain('tl=it');
    expect(getFallbackTtsEndpoints('de')[0]!('Wasser')).toContain('tl=de');

    const engine = new SoundEngineImpl();
    expect(() => engine.playMoveSfx('thunderbolt', true)).not.toThrow();
    expect(() => engine.playWarp()).not.toThrow();
  });
});
