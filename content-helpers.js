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

  const api = Object.freeze({ authorFromThreadsPostUrl, findVideoPoster, overlapScore });
  root.TackContentHelpers = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
