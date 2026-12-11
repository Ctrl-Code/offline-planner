// Mirrors the inline script in index.html, which applies the theme before first paint.
export type Theme = 'light' | 'dark';
const KEY = 'planner-theme';
const COLORS: Record<Theme, string> = { light: '#F7F9FE', dark: '#101417' };

export const currentTheme = (): Theme => (document.documentElement.classList.contains('dark') ? 'dark' : 'light');

export function setTheme(theme: Theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COLORS[theme]);
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // storage unavailable: theme still applies for this session
  }
}
