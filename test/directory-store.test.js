const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const directoryStore = require("../directory-store.js");

test("creates a non-destructive filename when the target already exists", async () => {
  const existing = new Set(["tack - 2026-08-20.mp4", "tack - 2026-08-20 (1).mp4"]);
  const directory = {
    async getFileHandle(name) {
      if (existing.has(name)) return { name };
      const error = new Error("missing");
      error.name = "NotFoundError";
      throw error;
    }
  };

  assert.equal(
    await directoryStore.availableFilename(directory, "tack - 2026-08-20.mp4"),
    "tack - 2026-08-20 (2).mp4"
  );
});

test("side panel exposes a native folder chooser instead of a typed subfolder", () => {
  const root = path.resolve(__dirname, "..");
  const html = fs.readFileSync(path.join(root, "popup.html"), "utf8");
  const script = fs.readFileSync(path.join(root, "popup.js"), "utf8");

  assert.match(html, /id="chooseFolderButton"/);
  assert.match(html, /<script src="directory-store\.js"><\/script>/);
  assert.doesNotMatch(html, /id="folderInput"/);
  assert.match(script, /directoryStore\.saveUrl\(directory, video\.url, filenameFor\(video, index\)\)/);
});

test("a fresh install downloads to Chrome's default Downloads folder without asking for filesystem permission", () => {
  const root = path.resolve(__dirname, "..");
  const html = fs.readFileSync(path.join(root, "popup.html"), "utf8");
  const script = fs.readFileSync(path.join(root, "popup.js"), "utf8");

  assert.match(html, /Chrome 預設下載資料夾/);
  assert.match(script, /directoryStore\.isSupported\(\) && state\.directoryHandle/);
  assert.match(script, /saveAs: false/);
});
