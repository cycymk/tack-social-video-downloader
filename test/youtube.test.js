const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { spawn } = require("node:child_process");

const utils = require("../shared.js");
const host = require("../native-host/host.js");

test("recognises YouTube video pages and canonicalises them", () => {
  const id = "dQw4w9WgXcQ";
  const canonical = `https://www.youtube.com/watch?v=${id}`;
  for (const url of [
    `https://www.youtube.com/watch?v=${id}&t=42s&list=PL123`,
    `https://m.youtube.com/watch?v=${id}`,
    `https://music.youtube.com/watch?v=${id}`,
    `https://www.youtube.com/shorts/${id}`,
    `https://youtu.be/${id}?si=abc`
  ]) {
    assert.equal(utils.youtubeVideoUrl(url), canonical, url);
    assert.equal(host.youtubeVideoId(url), id, url);
  }
  for (const url of ["https://www.youtube.com/", "https://www.youtube.com/@channel", "https://x.com/watch?v=dQw4w9WgXcQ", "https://www.youtube.com/watch?v=short"]) {
    assert.equal(utils.youtubeVideoUrl(url), "", url);
    assert.equal(host.youtubeVideoId(url), "", url);
  }
});

test("native host builds fixed yt-dlp arguments and never passes the raw URL", () => {
  const date = new Date(2026, 11, 3);
  const mp4 = host.buildDownloadArgs({ id: "dQw4w9WgXcQ", format: "mp4", outDir: "C:\Downloads", date });
  assert.ok(mp4.includes("--merge-output-format"));
  assert.ok(mp4.join(" ").includes("2026-12-03"));
  assert.deepEqual(mp4.slice(-2), ["--", "https://www.youtube.com/watch?v=dQw4w9WgXcQ"]);

  const mp3 = host.buildDownloadArgs({ id: "dQw4w9WgXcQ", format: "mp3", outDir: "C:\Downloads", date });
  assert.ok(mp3.includes("-x"));
  assert.equal(mp3[mp3.indexOf("--audio-format") + 1], "mp3");
  assert.throws(() => host.buildDownloadArgs({ id: "dQw4w9WgXcQ", format: "exe", outDir: "C:\\" }));
});

test("native host parses yt-dlp progress lines", () => {
  assert.deepEqual(host.parseProgressLine("TACKPROGRESS  42.5%|3.20MiB/s|00:12"), { percent: 42.5, speed: "3.20MiB/s", eta: "00:12" });
  assert.equal(host.parseProgressLine("[youtube] Extracting URL"), null);
});

test("native host speaks length-prefixed JSON and rejects non-YouTube URLs", async () => {
  const child = spawn(process.execPath, [path.join(__dirname, "..", "native-host", "host.js")]);
  const body = Buffer.from(JSON.stringify({ type: "download", url: "https://evil.example/x", format: "mp4" }));
  const header = Buffer.alloc(4);
  header.writeUInt32LE(body.length, 0);
  child.stdin.write(Buffer.concat([header, body]));
  const reply = await new Promise((resolve, reject) => {
    let buffer = Buffer.alloc(0);
    child.stdout.on("data", (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      if (buffer.length >= 4 && buffer.length >= 4 + buffer.readUInt32LE(0)) {
        resolve(JSON.parse(buffer.subarray(4, 4 + buffer.readUInt32LE(0)).toString("utf8")));
      }
    });
    setTimeout(() => reject(new Error("no reply")), 3000);
  });
  child.kill();
  assert.equal(reply.type, "error");
  assert.match(reply.message, /YouTube/);
});
