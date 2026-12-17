import type { ThemePreference } from '../types/domain';

const STORAGE_KEY = 'pokeenglish_color_scheme';

export function getSavedTheme(): ThemePreference {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === 'light' || val === 'dark' || val === 'system') return val;
  } catch {
    // ignore
  }
  return 'light';
}

export function applyTheme(pref: ThemePreference): void {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  const metaContent = pref === 'system' ? 'light dark' : pref;
  if (meta) {
    meta.content = metaContent;
  }
  const themeColorMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (themeColorMeta) {
    const effective = getEffectiveTheme(pref);
    themeColorMeta.content = effective === 'dark' ? '#111318' : '#f7f4ee';
  }
  try {
    localStorage.setItem(STORAGE_KEY, pref);
  } catch {
    // ignore
  }
}

export function getEffectiveTheme(pref: ThemePreference = getSavedTheme()): 'light' | 'dark' {
  if (pref === 'light' || pref === 'dark') return pref;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function toggleQuickTheme(): ThemePreference {
  const currentEffective = getEffectiveTheme();
  const next: ThemePreference = currentEffective === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  return next;
}

export function initThemeSync(onExternalChange?: (pref: ThemePreference) => void): void {
  applyTheme(getSavedTheme());
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) {
      const next = getSavedTheme();
      applyTheme(next);
      onExternalChange?.(next);
    }
  });
}
