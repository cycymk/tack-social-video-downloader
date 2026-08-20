(function exposeGlassGrabTheme(root) {
  function normalizeTheme(value, fallback = "light") {
    if (value === "dark" || value === "light") return value;
    return fallback === "dark" ? "dark" : "light";
  }

  function nextTheme(currentTheme) {
    return normalizeTheme(currentTheme) === "dark" ? "light" : "dark";
  }

  function applyTheme(documentRoot, button, requestedTheme) {
    const theme = normalizeTheme(requestedTheme, "dark");
    documentRoot.dataset.theme = theme;
    documentRoot.style.colorScheme = theme;

    if (button) {
      const isDark = theme === "dark";
      button.setAttribute("aria-pressed", String(isDark));
      button.setAttribute("aria-label", isDark ? "切換為淺色模式" : "切換為深色模式");
      button.setAttribute("title", isDark ? "切換為淺色模式" : "切換為深色模式");
    }

    return theme;
  }

  const api = Object.freeze({ normalizeTheme, nextTheme, applyTheme });
  root.GlassGrabTheme = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
