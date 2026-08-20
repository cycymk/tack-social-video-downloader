const test = require("node:test");
const assert = require("node:assert/strict");

const theme = require("../theme.js");

test("theme control switches from the DOM's actual theme and updates accessibility state", () => {
  const root = { dataset: { theme: "light" }, style: {} };
  const attributes = new Map();
  const button = { setAttribute: (name, value) => attributes.set(name, value) };

  const next = theme.nextTheme(root.dataset.theme);
  assert.equal(next, "dark");
  assert.equal(theme.applyTheme(root, button, next), "dark");
  assert.equal(root.dataset.theme, "dark");
  assert.equal(root.style.colorScheme, "dark");
  assert.equal(attributes.get("aria-pressed"), "true");
  assert.equal(attributes.get("aria-label"), "切換為淺色模式");
});

test("invalid stored theme falls back safely", () => {
  assert.equal(theme.normalizeTheme("dark"), "dark");
  assert.equal(theme.normalizeTheme("light"), "light");
  assert.equal(theme.normalizeTheme("broken", "dark"), "dark");
});
