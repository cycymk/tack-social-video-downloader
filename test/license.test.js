const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");

test("repository and release package include the standard MIT license notice", () => {
  const license = fs.readFileSync(path.join(root, "LICENSE"), "utf8");
  const packageJson = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  const packagingScript = fs.readFileSync(path.join(root, "scripts", "package-release.ps1"), "utf8");

  assert.match(license, /^MIT License/);
  assert.match(license, /Copyright \(c\) 2026 tackcrypto1031/);
  assert.match(license, /THE SOFTWARE IS PROVIDED "AS IS"/);
  assert.equal(packageJson.license, "MIT");
  assert.match(packagingScript, /'LICENSE'/);
});
