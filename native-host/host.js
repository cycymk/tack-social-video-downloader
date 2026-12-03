#!/usr/bin/env node
// Chrome Native Messaging host: lets the extension ask the local yt-dlp + ffmpeg
// to download a YouTube video as MP4 or extract its audio as MP3.
//
// Protocol (one JSON message per request, 4-byte little-endian length prefix):
//   { type: "ping" }                          -> { type: "pong", ytdlp, ffmpeg }
//   { type: "info", url }                     -> { type: "info", id, title, uploader, duration, thumbnail }
//   { type: "download", url, format, outDir } -> { type: "progress", percent, text }* then { type: "done", file } | { type: "error", message }
// Only YouTube video URLs are accepted, and yt-dlp arguments are built here,
// never taken from the message, so the extension cannot run arbitrary commands.

const { spawn, spawnSync } = require("node:child_process");
const os = require("node:os");
const path = require("node:path");
const fs = require("node:fs");

const YTDLP = process.env.TACK_YTDLP || "yt-dlp";
const FFMPEG = process.env.TACK_FFMPEG || "ffmpeg";
const FORMATS = new Set(["mp4", "mp3"]);

function youtubeVideoId(value) {
  let parsed;
  try {
    parsed = new URL(String(value || ""));
  } catch {
    return "";
  }
  if (!/^https?:$/.test(parsed.protocol)) return "";
  const host = parsed.hostname.toLowerCase().replace(/^www\.|^m\.|^music\./, "");
  let id = "";
  if (host === "youtu.be") id = parsed.pathname.split("/")[1] || "";
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (parsed.pathname === "/watch") id = parsed.searchParams.get("v") || "";
    else id = parsed.pathname.match(/^\/(?:shorts|live|embed|v)\/([^/?#]+)/)?.[1] || "";
  }
  return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : "";
}

function dateStamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function defaultOutDir() {
  return path.join(os.homedir(), "Downloads");
}

function buildDownloadArgs({ id, format, outDir, date = new Date() }) {
  if (!FORMATS.has(format)) throw new Error(`不支援的格式：${format}`);
  const template = path.join(outDir, `%(uploader).60B - ${dateStamp(date)} - %(title).80B.%(ext)s`);
  const common = [
    "--no-playlist",
    "--newline",
    "--progress",
    "--no-colors",
    "--encoding", "utf-8",
    "--windows-filenames",
    "--progress-template", "download:TACKPROGRESS %(progress._percent_str)s|%(progress._speed_str)s|%(progress._eta_str)s",
    "--print", "after_move:TACKFILE %(filepath)s",
    "-o", template
  ];
  const ffmpegDir = process.env.TACK_FFMPEG_DIR;
  if (ffmpegDir) common.push("--ffmpeg-location", ffmpegDir);
  const byFormat = format === "mp3"
    ? ["-f", "bestaudio/best", "-x", "--audio-format", "mp3", "--audio-quality", "0", "--embed-thumbnail", "--add-metadata"]
    : ["-f", "bv*[ext=mp4][vcodec^=avc1]+ba[ext=m4a]/bv*[ext=mp4]+ba[ext=m4a]/b[ext=mp4]/bv*+ba/b", "--merge-output-format", "mp4", "--add-metadata"];
  return [...common, ...byFormat, "--", `https://www.youtube.com/watch?v=${id}`];
}

function parseProgressLine(line) {
  const match = String(line).match(/TACKPROGRESS\s*([\d.]+)%\|([^|]*)\|(.*)$/);
  if (!match) return null;
  return {
    percent: Math.min(100, Number(match[1]) || 0),
    speed: match[2].trim(),
    eta: match[3].trim()
  };
}

// ---- Native messaging framing ----------------------------------------------

function send(message) {
  const body = Buffer.from(JSON.stringify(message), "utf8");
  const header = Buffer.alloc(4);
  header.writeUInt32LE(body.length, 0);
  process.stdout.write(Buffer.concat([header, body]));
}

function readMessages(onMessage) {
  let buffer = Buffer.alloc(0);
  process.stdin.on("data", (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    while (buffer.length >= 4) {
      const length = buffer.readUInt32LE(0);
      if (buffer.length < 4 + length) break;
      const body = buffer.subarray(4, 4 + length).toString("utf8");
      buffer = buffer.subarray(4 + length);
      try {
        onMessage(JSON.parse(body));
      } catch (error) {
        send({ type: "error", message: `無法解析訊息：${error.message}` });
      }
    }
  });
  process.stdin.on("end", () => process.exit(0));
}

// ---- Commands ---------------------------------------------------------------

const childEnv = { ...process.env, PYTHONIOENCODING: "utf-8", PYTHONUTF8: "1" };

function toolVersion(command, args) {
  const result = spawnSync(command, args, { encoding: "utf8", env: childEnv, windowsHide: true });
  if (result.error || result.status !== 0) return "";
  return String(result.stdout || "").split(/\r?\n/)[0].trim();
}

function ping() {
  send({
    type: "pong",
    ytdlp: toolVersion(YTDLP, ["--version"]),
    ffmpeg: toolVersion(FFMPEG, ["-version"])
  });
}

function info(message) {
  const id = youtubeVideoId(message.url);
  if (!id) return send({ type: "error", message: "這不是 YouTube 影片網址" });
  const child = spawn(YTDLP, ["-J", "--no-playlist", "--encoding", "utf-8", "--", `https://www.youtube.com/watch?v=${id}`], { env: childEnv, windowsHide: true });
  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (chunk) => { stdout += chunk; });
  child.stderr.on("data", (chunk) => { stderr += chunk; });
  child.on("error", (error) => send({ type: "error", message: `找不到 yt-dlp：${error.message}` }));
  child.on("close", (code) => {
    if (code !== 0) return send({ type: "error", message: lastErrorLine(stderr) || `yt-dlp 結束代碼 ${code}` });
    try {
      const data = JSON.parse(stdout);
      send({
        type: "info",
        id,
        title: data.title || "",
        uploader: data.uploader || data.channel || "",
        duration: Number(data.duration) || 0,
        thumbnail: data.thumbnail || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
        width: Number(data.width) || 0,
        height: Number(data.height) || 0
      });
    } catch (error) {
      send({ type: "error", message: `無法解析 yt-dlp 輸出：${error.message}` });
    }
  });
}

function lastErrorLine(text) {
  const lines = String(text || "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  return lines.reverse().find((line) => /^ERROR/i.test(line)) || lines[0] || "";
}

function download(message) {
  const id = youtubeVideoId(message.url);
  if (!id) return send({ type: "error", message: "這不是 YouTube 影片網址" });
  if (!FORMATS.has(message.format)) return send({ type: "error", message: "格式只能是 MP4 或 MP3" });

  const outDir = typeof message.outDir === "string" && path.isAbsolute(message.outDir) ? message.outDir : defaultOutDir();
  try {
    fs.mkdirSync(outDir, { recursive: true });
  } catch (error) {
    return send({ type: "error", message: `無法建立資料夾 ${outDir}：${error.message}` });
  }

  const child = spawn(YTDLP, buildDownloadArgs({ id, format: message.format, outDir }), { env: childEnv, windowsHide: true });
  let file = "";
  let stderr = "";
  let lastProgressAt = 0;
  const sendProgress = (progress) => {
    const now = Date.now();
    if (now - lastProgressAt < 250 && progress.percent < 100) return;
    lastProgressAt = now;
    send({ type: "progress", ...progress });
  };
  // --print implies --quiet, so yt-dlp may write progress to either stream.
  const onLine = (line) => {
    const progress = parseProgressLine(line);
    if (progress) sendProgress(progress);
    else if (line.startsWith("TACKFILE ")) file = line.slice("TACKFILE ".length).trim();
    else if (/\[(?:Merger|ExtractAudio|VideoConvertor|EmbedThumbnail)\]/.test(line)) send({ type: "progress", percent: 100, stage: "轉檔中" });
    else return false;
    return true;
  };
  const readLines = (stream, handler) => {
    let pending = "";
    stream.setEncoding("utf8");
    stream.on("data", (chunk) => {
      pending += chunk;
      const lines = pending.split(/\r?\n/);
      pending = lines.pop();
      lines.forEach(handler);
    });
  };
  readLines(child.stdout, onLine);
  readLines(child.stderr, (line) => { if (!onLine(line)) stderr += `${line}\n`; });
  child.on("error", (error) => send({ type: "error", message: `找不到 yt-dlp：${error.message}` }));
  child.on("close", (code) => {
    if (code === 0) send({ type: "done", file, outDir });
    else send({ type: "error", message: lastErrorLine(stderr) || `yt-dlp 結束代碼 ${code}` });
    setTimeout(() => process.exit(0), 50);
  });
}

if (require.main === module) {
  readMessages((message) => {
    if (message?.type === "ping") ping();
    else if (message?.type === "info") info(message);
    else if (message?.type === "download") download(message);
    else send({ type: "error", message: `未知的指令：${message?.type}` });
  });
}

module.exports = { youtubeVideoId, buildDownloadArgs, parseProgressLine, dateStamp };
