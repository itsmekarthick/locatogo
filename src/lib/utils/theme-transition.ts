export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "locatogo_theme";

export type ThemeOrigin = { x: number; y: number };

function setThemeClasses(theme: Theme) {
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.setAttribute("data-theme", theme);
  root.style.colorScheme = theme;
}

/** Applies and persists a theme, expanding a radial View Transitions wave from `origin` when available. */
export function applyTheme(theme: Theme, origin?: ThemeOrigin) {
  const root = document.documentElement;

  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {}

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduceMotion) {
    setThemeClasses(theme);
    return;
  }

  if (typeof document.startViewTransition === "function") {
    const x = origin ? origin.x : window.innerWidth / 2;
    const y = origin ? origin.y : 0;
    const radius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );
    root.style.setProperty("--theme-x", `${Math.round(x)}px`);
    root.style.setProperty("--theme-y", `${Math.round(y)}px`);
    root.style.setProperty("--theme-r", `${Math.ceil(radius)}px`);
    root.classList.add("theme-vt");

    const transition = document.startViewTransition(() => setThemeClasses(theme));
    transition.finished.finally(() => {
      root.classList.remove("theme-vt");
      root.style.removeProperty("--theme-x");
      root.style.removeProperty("--theme-y");
      root.style.removeProperty("--theme-r");
    });
    return;
  }

  root.classList.add("theme-fallback");
  setThemeClasses(theme);
  window.setTimeout(() => root.classList.remove("theme-fallback"), 300);
}
