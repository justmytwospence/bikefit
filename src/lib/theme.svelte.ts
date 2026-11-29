export type ThemePref = 'system' | 'light' | 'dark';

const KEY = 'bikefit:theme';

function loadPref(): ThemePref {
  if (typeof localStorage === 'undefined') return 'system';
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

function readSystemDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export const themeState = $state<{ pref: ThemePref; systemDark: boolean }>({
  pref: loadPref(),
  systemDark: readSystemDark(),
});

if (typeof window !== 'undefined' && window.matchMedia) {
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const onChange = (e: MediaQueryListEvent) => {
    themeState.systemDark = e.matches;
  };
  mq.addEventListener?.('change', onChange);
}

export function resolvedTheme(): 'light' | 'dark' {
  if (themeState.pref === 'light' || themeState.pref === 'dark') return themeState.pref;
  return themeState.systemDark ? 'dark' : 'light';
}

export function setTheme(pref: ThemePref) {
  themeState.pref = pref;
  if (typeof document !== 'undefined') {
    if (pref === 'system') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = pref;
  }
  try {
    if (pref === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, pref);
  } catch {
    /* ignore storage failures */
  }
}

export function toggleTheme() {
  setTheme(resolvedTheme() === 'dark' ? 'light' : 'dark');
}
