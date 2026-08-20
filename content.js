(function initializeGlassGrab() {
  if (window.__glassGrabReady) return;
  window.__glassGrabReady = true;
  const utils = globalThis.GlassGrabUtils;
  const contentHelpers = globalThis.TackContentHelpers;

  function isVisible(element) {
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return style.display !== "none" &&
      style.visibility !== "hidden" &&
      rect.width > 8 &&
      rect.height > 8 &&
      rect.bottom > 0 &&
      rect.right > 0 &&
      rect.top < innerHeight &&
      rect.left < innerWidth;
  }

  function cleanHandle(value) {
    return String(value || "")
      .trim()
      .replace(/^@/, "")
      .replace(/[^\p{L}\p{N}._-]/gu, "")
      .slice(0, 64);
  }

  function findAuthor(video) {
    const container = video.closest("article") || video.closest('[data-testid="cellInnerDiv"]') || video.parentElement;
    if (!container) return "unknown";

    const xName = container.querySelector('[data-testid="User-Name"] a[href^="/"]');
    if (xName) {
      const handle = xName.getAttribute("href")?.split("/").filter(Boolean)[0];
      if (handle) return cleanHandle(handle);
    }

    const pageAuthor = contentHelpers.authorFromThreadsPostUrl(location.href);
    if (pageAuthor) return cleanHandle(pageAuthor);

    const threadLinks = [...container.querySelectorAll('a[href^="/@"], a[href^="/"]')];
    for (const link of threadLinks) {
      const part = link.getAttribute("href")?.split("/").filter(Boolean)[0];
      const handle = cleanHandle(part);
      if (handle && !["post", "search", "settings", "activity"].includes(handle.toLowerCase())) {
        return handle;
      }
    }

    return "unknown";
  }

  function findPostUrl(video) {
    const container = video.closest("article") || video.closest('[data-testid="cellInnerDiv"]') || video.parentElement;
    const link = container?.querySelector('a[href*="/status/"], a[href*="/post/"]');
    if (!link) return location.href;
    try {
      return new URL(link.getAttribute("href"), location.origin).href;
    } catch {
      return location.href;
    }
  }

  function httpSources(video) {
    return [video.currentSrc, video.src, ...[...video.querySelectorAll("source")].map((node) => node.src)]
      .filter((url) => /^https?:/i.test(url || ""));
  }

  function mediaId(url) {
    return String(url || "").match(/\/(?:amplify_video|ext_tw_video)(?:_thumb)?\/(\d+)\//i)?.[1] || "";
  }

  function xMediaRecords() {
    try {
      const raw = document.documentElement.getAttribute("data-glassgrab-x-media");
      const records = JSON.parse(raw || "[]");
      return Array.isArray(records) ? records : [];
    } catch {
      return [];
    }
  }

  function scanVisibleVideos() {
    const apiRecords = xMediaRecords();
    return [...document.querySelectorAll("video")]
      .filter(isVisible)
      .map((video, index) => {
        const poster = contentHelpers.findVideoPoster(video);
        const posterId = mediaId(poster);
        const apiRecord = apiRecords.find((record) => posterId && mediaId(record.poster || record.url) === posterId) || apiRecords[index];
        const sources = [...httpSources(video), apiRecord?.url].filter((url) => /^https?:/i.test(url || ""));
        return {
          domIndex: index,
          author: findAuthor(video),
          postUrl: findPostUrl(video),
          poster: poster || apiRecord?.poster || "",
          sources: [...new Set(sources)],
          hasBlobSource: /^blob:/i.test(video.currentSrc || video.src || ""),
          needsPageReload: /^blob:/i.test(video.currentSrc || video.src || "") && !apiRecord?.url,
          duration: Number.isFinite(video.duration) ? video.duration : (apiRecord?.duration || 0),
          width: video.videoWidth || apiRecord?.width || Math.round(video.getBoundingClientRect().width),
          height: video.videoHeight || apiRecord?.height || Math.round(video.getBoundingClientRect().height)
        };
      });
  }

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type !== "SCAN_VISIBLE_VIDEOS") return false;
    sendResponse({
      ok: true,
      site: location.hostname.includes("threads") ? "Threads" : "X",
      pageUrl: location.href,
      items: scanVisibleVideos()
    });
    return false;
  });
})();
