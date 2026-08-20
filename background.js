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
