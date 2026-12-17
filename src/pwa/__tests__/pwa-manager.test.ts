// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PwaManager,
  detectDevicePlatform,
  type BeforeInstallPromptEvent,
} from '../pwa-manager';

function makeJsonResponse(body: unknown, ok = true): Response {
  return {
    ok,
    status: ok ? 200 : 500,
    json: async () => body,
  } as unknown as Response;
}

describe('PwaManager & platform detection', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('detects iPhone, iPadOS (MacIntel + touch), Android, macOS Safari, and Desktop correctly', () => {
    expect(
      detectDevicePlatform({
        userAgent:
          'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
        platform: 'iPhone',
        maxTouchPoints: 5,
      }),
    ).toEqual({ platform: 'ios', isInAppBrowser: false });

    expect(
      detectDevicePlatform({
        userAgent:
          'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 CriOS/129.0 Mobile/15E148 Safari/604.1',
        platform: 'iPhone',
        maxTouchPoints: 5,
      }),
    ).toEqual({ platform: 'ios', isInAppBrowser: true });

    expect(
      detectDevicePlatform({
        userAgent:
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
        platform: 'MacIntel',
        maxTouchPoints: 5,
      }),
    ).toEqual({ platform: 'ipados', isInAppBrowser: false });

    expect(
      detectDevicePlatform({
        userAgent:
          'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
        platform: 'Linux armv8l',
        maxTouchPoints: 5,
      }),
    ).toEqual({ platform: 'android', isInAppBrowser: false });

    expect(
      detectDevicePlatform({
        userAgent:
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
        platform: 'MacIntel',
        maxTouchPoints: 0,
      }),
    ).toEqual({ platform: 'desktop-safari', isInAppBrowser: false });

    expect(
      detectDevicePlatform({
        userAgent:
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        platform: 'Win32',
        maxTouchPoints: 0,
      }),
    ).toEqual({ platform: 'desktop', isInAppBrowser: false });
  });

  it('returns up-to-date on startup when remote buildId matches current buildId', async () => {
    const reloadFn = vi.fn();
    const fetchFn = vi.fn(async () =>
      makeJsonResponse({ version: '2.0.0', buildId: 'build-100', builtAt: '2026-12-17T00:00:00Z' }),
    );

    const mgr = new PwaManager({
      currentVersion: '2.0.0',
      currentBuildId: 'build-100',
      baseUrl: '/Pokemon_English_Game/',
      isDev: true,
      fetchFn,
      reloadFn,
    });

    const result = await mgr.checkAndApplyStartupUpdate();
    expect(result).toBe('up-to-date');
    expect(reloadFn).not.toHaveBeenCalled();
    expect(mgr.getSnapshot().updateStatus).toBe('up-to-date');
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(String((fetchFn.mock.calls[0] as unknown[])[0])).toContain(
      '/Pokemon_English_Game/version.json?t=',
    );
  });

  it('auto-reloads on startup when a newer buildId is published, and prevents infinite reload loops', async () => {
    const reloadFn = vi.fn();
    const fetchFn = vi.fn(async () =>
      makeJsonResponse({ version: '2.1.0', buildId: 'build-200', builtAt: '2026-12-17T06:00:00Z' }),
    );

    const mgr1 = new PwaManager({
      currentVersion: '2.0.0',
      currentBuildId: 'build-100',
      baseUrl: '/Pokemon_English_Game/',
      isDev: true,
      fetchFn,
      reloadFn,
    });

    const first = await mgr1.checkAndApplyStartupUpdate();
    expect(first).toBe('reloading');
    expect(reloadFn).toHaveBeenCalledTimes(1);

    // Simulate a second boot where an upstream proxy still returned old HTML for the same target buildId
    const mgr2 = new PwaManager({
      currentVersion: '2.0.0',
      currentBuildId: 'build-100',
      baseUrl: '/Pokemon_English_Game/',
      isDev: true,
      fetchFn,
      reloadFn,
    });

    const second = await mgr2.checkAndApplyStartupUpdate();
    expect(second).toBe('update-available');
    expect(reloadFn).toHaveBeenCalledTimes(1); // Must NOT infinite-loop
    expect(mgr2.getSnapshot().updateStatus).toBe('update-available');
  });

  it('gracefully falls back to offline status on startup when network fails', async () => {
    const reloadFn = vi.fn();
    const fetchFn = vi.fn(async () => {
      throw new Error('Network offline');
    });

    const mgr = new PwaManager({
      currentVersion: '2.0.0',
      currentBuildId: 'build-100',
      baseUrl: '/',
      isDev: true,
      fetchFn,
      reloadFn,
    });

    const result = await mgr.checkAndApplyStartupUpdate();
    expect(result).toBe('offline');
    expect(reloadFn).not.toHaveBeenCalled();
    expect(mgr.getSnapshot().updateStatus).toBe('offline');
  });

  it('captures beforeinstallprompt and transitions to installed after user accepts', async () => {
    const mgr = new PwaManager({
      currentVersion: '2.0.0',
      currentBuildId: 'build-100',
      isDev: true,
    });
    mgr.init();

    expect(mgr.getSnapshot().installState).toBe('manual-guide');

    const promptMock = vi.fn(async () => undefined);
    const fakeEvent = new Event('beforeinstallprompt', { cancelable: true }) as BeforeInstallPromptEvent;
    Object.defineProperty(fakeEvent, 'prompt', { value: promptMock });
    Object.defineProperty(fakeEvent, 'userChoice', {
      value: Promise.resolve({ outcome: 'accepted' as const, platform: 'web' }),
    });

    window.dispatchEvent(fakeEvent);
    expect(fakeEvent.defaultPrevented).toBe(true);
    expect(mgr.getSnapshot().installState).toBe('prompt-ready');

    const outcome = await mgr.promptInstall();
    expect(promptMock).toHaveBeenCalledTimes(1);
    expect(outcome).toBe('accepted');
    expect(mgr.getSnapshot().installState).toBe('installed');
    expect(mgr.getSnapshot().isStandalone).toBe(true);
  });
});
