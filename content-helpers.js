(function exposeContentHelpers(root) {
  function authorFromThreadsPostUrl(url) {
    try {
      const parsed = new URL(url);
      if (!parsed.hostname.toLowerCase().includes("threads")) return "";
      const match = parsed.pathname.match(/^\/@([^/]+)\/post\//i);
      return match ? decodeURIComponent(match[1]) : "";
    } catch {
      return "";
    }
  }

  function normalizedRect(element) {
    const rect = element.getBoundingClientRect();
    const width = Number(rect.width) || Math.max(0, Number(rect.right) - Number(rect.left));
    const height = Number(rect.height) || Math.max(0, Number(rect.bottom) - Number(rect.top));
    return {
      left: Number(rect.left) || 0,
      top: Number(rect.top) || 0,
      right: Number(rect.right) || (Number(rect.left) || 0) + width,
      bottom: Number(rect.bottom) || (Number(rect.top) || 0) + height,
      width,
      height
    };
  }

  function overlapScore(first, second) {
    const intersectionWidth = Math.max(0, Math.min(first.right, second.right) - Math.max(first.left, second.left));
    const intersectionHeight = Math.max(0, Math.min(first.bottom, second.bottom) - Math.max(first.top, second.top));
    const intersection = intersectionWidth * intersectionHeight;
    const smallerArea = Math.min(first.width * first.height, second.width * second.height);
    return smallerArea > 0 ? intersection / smallerArea : 0;
  }

  function findVideoPoster(video, maxAncestorDepth = 12) {
    const directPoster = video.poster || video.getAttribute?.("poster") || "";
    if (/^https?:/i.test(directPoster)) return directPoster;

    const videoRect = normalizedRect(video);
    if (videoRect.width < 8 || videoRect.height < 8) return "";

    let ancestor = video.parentElement;
    for (let depth = 0; ancestor && depth < maxAncestorDepth; depth += 1, ancestor = ancestor.parentElement) {
      for (const image of ancestor.querySelectorAll("img")) {
        const source = image.currentSrc || image.src || "";
        if (!/^https?:/i.test(source)) continue;
        const imageRect = normalizedRect(image);
        if (imageRect.width < 80 || imageRect.height < 80) continue;
        if (overlapScore(videoRect, imageRect) >= 0.72) return source;
      }
    }
    return "";
  }

  function parsePinterestRelayPayloads(scriptText) {
    const marker = "__PWS_RELAY_REGISTER_COMPLETED_REQUEST__";
    const payloads = [];
    let cursor = 0;

    while (cursor < String(scriptText || "").length) {
      const markerIndex = scriptText.indexOf(marker, cursor);
      if (markerIndex < 0) break;
      const callStart = scriptText.indexOf("(", markerIndex + marker.length);
      if (callStart < 0) break;

      let separator = -1;
      let quote = "";
      let escaped = false;
      for (let index = callStart + 1; index < scriptText.length; index += 1) {
        const char = scriptText[index];
        if (escaped) { escaped = false; continue; }
        if (char === "\\") { escaped = true; continue; }
        if (quote) {
          if (char === quote) quote = "";
          continue;
        }
        if (char === '"' || char === "'") { quote = char; continue; }
        if (char === ",") { separator = index; break; }
      }
      if (separator < 0) break;

      const jsonStart = scriptText.indexOf("{", separator + 1);
      if (jsonStart < 0) break;
      let depth = 0;
      quote = "";
      escaped = false;
      let jsonEnd = -1;
      for (let index = jsonStart; index < scriptText.length; index += 1) {
        const char = scriptText[index];
        if (escaped) { escaped = false; continue; }
        if (char === "\\") { escaped = true; continue; }
        if (quote) {
          if (char === quote) quote = "";
          continue;
        }
        if (char === '"') { quote = char; continue; }
        if (char === "{") depth += 1;
        if (char === "}") {
          depth -= 1;
          if (depth === 0) { jsonEnd = index + 1; break; }
        }
      }

      if (jsonEnd > jsonStart) {
        try { payloads.push(JSON.parse(scriptText.slice(jsonStart, jsonEnd))); } catch {}
        cursor = jsonEnd;
      } else {
        cursor = separator + 1;
      }
    }
    return payloads;
  }

  function findPinterestPin(payload, pinId) {
    const visited = new WeakSet();
    let match = null;
    function visit(value) {
      if (match || !value || typeof value !== "object" || visited.has(value)) return;
      visited.add(value);
      if (String(value.entityId || "") === String(pinId) &&
          (value.embed || value.videos || value.images_orig || value.storyPinData || value.story_pin_data)) {
        match = value;
        return;
      }
      for (const child of Object.values(value)) visit(child);
    }
    visit(payload);
    return match;
  }

  function pinterestPoster(pin, fallback = "") {
    return pin.images_736x?.url || pin.images_564x?.url || pin.images_474x?.url || pin.images_orig?.url || fallback;
  }

  function normalizedDuration(value) {
    const duration = Number(value) || 0;
    return duration > 1000 ? Math.round(duration) / 1000 : duration;
  }

  function extractPinterestMedia(payload, pinId) {
    const pin = findPinterestPin(payload, pinId);
    if (!pin) return [];
    const author = pin.pinner?.username || pin.nativeCreator?.username || pin.originPinner?.username || "pinterest";
    const records = [];
    const seen = new Set();

    const gifUrl = pin.embed?.type === "gif" ? pin.embed.src : (/\.gif(?:[?#]|$)/i.test(pin.images_orig?.url || "") ? pin.images_orig.url : "");
    if (/^https?:/i.test(gifUrl || "")) {
      const size = pin.images_736x || pin.images_564x || pin.images_474x || pin.images_orig || {};
      records.push({
        author,
        duration: 0,
        height: Number(size.height) || 0,
        mediaType: "gif",
        poster: pinterestPoster(pin, gifUrl),
        url: gifUrl,
        width: Number(size.width) || 0
      });
      seen.add(gifUrl);
    }

    const candidates = new Map();
    const visited = new WeakSet();
    function visitVideoBranches(value, insideVideoBranch = false) {
      if (!value || typeof value !== "object" || visited.has(value)) return;
      visited.add(value);
      if (insideVideoBranch && /^https?:/i.test(value.url || "") && /\.mp4(?:[?#]|$)/i.test(value.url)) {
        candidates.set(value.url, value);
      }
      for (const [key, child] of Object.entries(value)) {
        visitVideoBranches(child, insideVideoBranch || /video/i.test(key));
      }
    }
    visitVideoBranches(pin);

    const best = [...candidates.values()]
      .sort((a, b) => {
        const resolutionDifference = ((Number(b.width) || 0) * (Number(b.height) || 0)) -
          ((Number(a.width) || 0) * (Number(a.height) || 0));
        return resolutionDifference || (Number(b.bitrate) || 0) - (Number(a.bitrate) || 0);
      })[0];
    if (best && !seen.has(best.url)) {
      const fallbackSize = pin.images_736x || pin.images_564x || pin.images_474x || pin.images_orig || {};
      records.push({
        author,
        duration: normalizedDuration(best.duration),
        height: Number(best.height) || Number(fallbackSize.height) || 0,
        mediaType: "mp4",
        poster: best.thumbnail || pinterestPoster(pin),
        url: best.url,
        width: Number(best.width) || Number(fallbackSize.width) || 0
      });
      seen.add(best.url);
    }
    return records;
  }

  function extractPinterestMediaFromHtml(html, pinId) {
    const records = [];
    const seen = new Set();
    for (const payload of parsePinterestRelayPayloads(String(html || ""))) {
      for (const record of extractPinterestMedia(payload, pinId)) {
        if (seen.has(record.url)) continue;
        seen.add(record.url);
        records.push(record);
      }
    }
    return records;
  }

  const api = Object.freeze({
    authorFromThreadsPostUrl,
    findVideoPoster,
    overlapScore,
    parsePinterestRelayPayloads,
    extractPinterestMedia,
    extractPinterestMediaFromHtml
  });
  root.TackContentHelpers = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
