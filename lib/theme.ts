export type ThemeMode = "simple" | "terminal";

const KEY = "cc_theme_mode";

export function getThemeMode(): ThemeMode {
  if (typeof window === "undefined") return "simple";
  const v = window.localStorage.getItem(KEY);
  return v === "terminal" ? "terminal" : "simple";
}

export function setThemeMode(mode: ThemeMode) {
  window.localStorage.setItem(KEY, mode);
}
