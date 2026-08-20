(function exposePixelCardEffects(root) {
  const instances = new Set();
  const prefersReducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  function clamp(value, min = 0, max = 1) {
    return Math.min(max, Math.max(min, value));
  }

  class SubtlePixelCard {
    constructor(card) {
      this.card = card;
      this.canvas = document.createElement("canvas");
      this.canvas.className = "pixel-canvas";
      this.canvas.setAttribute("aria-hidden", "true");
      this.context = this.canvas.getContext("2d", { alpha: true });
      this.pixels = [];
      this.progress = 0;
      this.direction = 0;
      this.frame = 0;
      this.previousTime = 0;
      this.focused = false;
      this.pointerInside = false;

      card.prepend(this.canvas);
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(card);
      this.resize();

      this.onPointerEnter = (event) => {
        this.pointerInside = true;
        const rect = card.getBoundingClientRect();
        this.activate(event.clientX - rect.left, event.clientY - rect.top);
      };
      this.onPointerLeave = () => {
        this.pointerInside = false;
        if (!this.focused) this.reverse();
      };
      this.onFocusIn = () => {
        this.focused = true;
        this.activate(this.width / 2, this.height / 2);
      };
      this.onFocusOut = (event) => {
        if (card.contains(event.relatedTarget)) return;
        this.focused = false;
        if (!this.pointerInside) this.reverse();
      };

      card.addEventListener("pointerenter", this.onPointerEnter);
      card.addEventListener("pointerleave", this.onPointerLeave);
      card.addEventListener("focusin", this.onFocusIn);
      card.addEventListener("focusout", this.onFocusOut);
    }

    resize() {
      const rect = this.card.getBoundingClientRect();
      this.width = Math.max(1, Math.floor(rect.width));
      this.height = Math.max(1, Math.floor(rect.height));
      const scale = Math.min(devicePixelRatio || 1, 2);
      this.canvas.width = Math.floor(this.width * scale);
      this.canvas.height = Math.floor(this.height * scale);
      this.canvas.style.width = `${this.width}px`;
      this.canvas.style.height = `${this.height}px`;
      this.context.setTransform(scale, 0, 0, scale, 0, 0);
      this.buildPixels(this.width / 2, this.height / 2);
      if (this.progress > 0) this.draw(performance.now());
    }

    colors() {
      const styles = getComputedStyle(this.card);
      return ["--pixel-color-a", "--pixel-color-b", "--pixel-color-c"].map((name) =>
        styles.getPropertyValue(name).trim() || "75, 156, 255"
      );
    }

    buildPixels(originX, originY) {
      const gap = this.width < 360 ? 14 : 16;
      const maxDistance = Math.hypot(this.width, this.height) || 1;
      this.pixels = [];
      for (let x = gap / 2; x < this.width; x += gap) {
        for (let y = gap / 2; y < this.height; y += gap) {
          const distance = Math.hypot(x - originX, y - originY);
          this.pixels.push({
            x,
            y,
            delay: clamp(distance / maxDistance) * 0.48,
            maxSize: 0.55 + Math.random() * 1.05,
            phase: Math.random() * Math.PI * 2,
            color: Math.floor(Math.random() * 3)
          });
        }
      }
    }

    activate(originX, originY) {
      if (prefersReducedMotion.matches) return;
      this.buildPixels(originX, originY);
      this.direction = 1;
      this.start();
    }

    reverse() {
      if (prefersReducedMotion.matches) return;
      this.direction = -1;
      this.start();
    }

    start() {
      if (this.frame) cancelAnimationFrame(this.frame);
      this.previousTime = performance.now();
      this.frame = requestAnimationFrame((time) => this.animate(time));
    }

    animate(time) {
      const delta = Math.min((time - this.previousTime) / 1000, 0.05);
      this.previousTime = time;
      const rate = this.direction > 0 ? 1.75 : 2.5;
      this.progress = clamp(this.progress + delta * rate * this.direction);
      this.draw(time);

      const settledHidden = this.direction < 0 && this.progress <= 0;
      if (settledHidden) {
        this.context.clearRect(0, 0, this.width, this.height);
        this.frame = 0;
        return;
      }
      this.frame = requestAnimationFrame((nextTime) => this.animate(nextTime));
    }

    draw(time) {
      this.context.clearRect(0, 0, this.width, this.height);
      const colors = this.colors();
      for (const pixel of this.pixels) {
        const local = clamp((this.progress - pixel.delay) / Math.max(0.01, 1 - pixel.delay));
        if (local <= 0) continue;
        const eased = 1 - Math.pow(1 - local, 3);
        const shimmer = 1 + Math.sin(time * 0.0022 + pixel.phase) * 0.12;
        const size = pixel.maxSize * eased * shimmer;
        this.context.fillStyle = `rgb(${colors[pixel.color]})`;
        this.context.fillRect(pixel.x - size / 2, pixel.y - size / 2, size, size);
      }
    }

    refresh() {
      if (this.progress > 0) this.draw(performance.now());
    }

    destroy() {
      if (this.frame) cancelAnimationFrame(this.frame);
      this.resizeObserver.disconnect();
      this.card.removeEventListener("pointerenter", this.onPointerEnter);
      this.card.removeEventListener("pointerleave", this.onPointerLeave);
      this.card.removeEventListener("focusin", this.onFocusIn);
      this.card.removeEventListener("focusout", this.onFocusOut);
      this.canvas.remove();
      instances.delete(this);
    }
  }

  function clear(rootElement) {
    for (const instance of [...instances]) {
      if (!instance.card.isConnected || rootElement.contains(instance.card)) instance.destroy();
    }
  }

  function attachAll(rootElement = document) {
    clear(rootElement);
    for (const card of rootElement.querySelectorAll(".video-card")) {
      instances.add(new SubtlePixelCard(card));
    }
  }

  function refreshAll() {
    for (const instance of instances) instance.refresh();
  }

  root.GlassGrabPixelEffects = Object.freeze({ attachAll, clear, refreshAll });
})(globalThis);
