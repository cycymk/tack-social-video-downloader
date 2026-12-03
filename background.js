const mediaByTab = new Map();
const MAX_MEDIA_PER_TAB = 60;
const MAX_AGE_MS = 30 * 60 * 1000;

function configureSidePanel() {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
}

configureSidePanel();
chrome.runtime.onInstalled.addListener(configureSidePanel);
chrome.runtime.onStartup.addListener(configureSidePanel);

function looksLikeVideo(url, type) {
  if (!/^https?:/i.test(url)) return false;
  const normalized = url.toLowerCase();
  if (normalized.includes("video.twimg.com")) {
    return /\.(mp4|m4v|mov)(?:[?#]|$)/.test(normalized) &&
      !normalized.includes("/aud/") &&
      !/\/vid\/[^/]+\/\d+\/\d+\//.test(normalized);
  }
  return type === "media" || /\.(mp4|m4v|mov|gif)(?:[?#]|$)/.test(normalized);
}

function rememberMedia(details) {
  if (details.tabId < 0 || !looksLikeVideo(details.url, details.type)) return;

  const now = Date.now();
  const items = mediaByTab.get(details.tabId) || [];
  const fresh = items.filter((item) => now - item.capturedAt < MAX_AGE_MS);
  const existing = fresh.find((item) => item.url === details.url);

  if (existing) {
    existing.capturedAt = now;
  } else {
    fresh.push({ url: details.url, capturedAt: now });
  }

  mediaByTab.set(details.tabId, fresh.slice(-MAX_MEDIA_PER_TAB));
}

chrome.webRequest.onBeforeRequest.addListener(
  rememberMedia,
  {
    urls: [
      "https://*.twimg.com/*",
      "https://*.cdninstagram.com/*",
      "https://*.fbcdn.net/*",
      "https://*.threads.net/*",
      "https://*.threads.com/*"
    ]
  }
);

chrome.tabs.onRemoved.addListener((tabId) => mediaByTab.delete(tabId));

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "GET_CAPTURED_MEDIA") {
    const tabId = Number(message.tabId);
    const items = mediaByTab.get(tabId) || [];
    sendResponse({ ok: true, items });
    return false;
  }

  if (message?.type === "DOWNLOAD_MEDIA") {
    chrome.downloads.download(
      {
        url: message.url,
        filename: message.filename,
        saveAs: Boolean(message.saveAs),
        conflictAction: "uniquify"
      },
      (downloadId) => {
        const error = chrome.runtime.lastError;
        if (error) {
          sendResponse({ ok: false, error: error.message });
          return;
        }
        sendResponse({ ok: true, downloadId });
      }
    );
    return true;
  }

  return false;
});

// ---- YouTube via the local yt-dlp native messaging host ---------------------

const YT_HOST = "com.tack.ytdlp";
const ytJobs = new Map();
const ytPanels = new Set();
let ytJobCounter = 0;

function broadcastYouTube(message) {
  for (const port of ytPanels) {
    try { port.postMessage(message); } catch {}
  }
}

function hostErrorMessage(error) {
  const text = String(error?.message || error || "");
  if (/not found|not registered|forbidden/i.test(text)) {
    return { code: "HOST_MISSING", message: "尚未安裝本機 YouTube 下載元件（native-host/install.ps1）" };
  }
  if (/exited/i.test(text)) {
    return { code: "HOST_EXITED", message: "本機下載元件意外結束，請確認已安裝 Node.js" };
  }
  return { code: "HOST_ERROR", message: text || "本機下載元件發生錯誤" };
}

function ytRequest(message) {
  return new Promise((resolve) => {
    chrome.runtime.sendNativeMessage(YT_HOST, message, (response) => {
      const error = chrome.runtime.lastError;
      if (error) resolve({ type: "error", ...hostErrorMessage(error) });
      else resolve(response || { type: "error", message: "本機下載元件沒有回應" });
    });
  });
}

function startYouTubeDownload({ url, format, title }) {
  const job = { id: ++ytJobCounter, url, format, title: title || url, status: "running", percent: 0, text: "準備中…" };
  ytJobs.set(job.id, job);
  broadcastYouTube({ type: "job", job });

  let port;
  try {
    port = chrome.runtime.connectNative(YT_HOST);
  } catch (error) {
    Object.assign(job, { status: "error", ...hostErrorMessage(error) });
    broadcastYouTube({ type: "job", job });
    return job;
  }

  port.onMessage.addListener((message) => {
    if (message?.type === "progress") {
      job.percent = message.percent;
      job.text = message.stage || [message.speed, message.eta && `剩餘 ${message.eta}`].filter(Boolean).join(" · ");
    } else if (message?.type === "done") {
      Object.assign(job, { status: "done", percent: 100, file: message.file, text: "完成" });
    } else if (message?.type === "error") {
      Object.assign(job, { status: "error", message: message.message, text: "失敗" });
    }
    broadcastYouTube({ type: "job", job });
  });
  port.onDisconnect.addListener(() => {
    const error = chrome.runtime.lastError;
    if (job.status === "running") {
      Object.assign(job, { status: "error", text: "失敗", ...hostErrorMessage(error || "本機下載元件已中斷") });
      broadcastYouTube({ type: "job", job });
    }
  });
  port.postMessage({ type: "download", url, format });
  return job;
}

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== "youtube") return;
  ytPanels.add(port);
  port.postMessage({ type: "jobs", jobs: [...ytJobs.values()] });
  port.onDisconnect.addListener(() => ytPanels.delete(port));
  port.onMessage.addListener(async (message) => {
    if (message?.type === "info" || message?.type === "ping") {
      const response = await ytRequest(message.type === "info" ? { type: "info", url: message.url } : { type: "ping" });
      port.postMessage({ ...response, requestId: message.requestId });
    } else if (message?.type === "download") {
      startYouTubeDownload(message);
    }
  });
});
