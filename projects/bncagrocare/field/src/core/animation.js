/** Optional self-driven loop. Hosts that own their own loop can ignore it and call experience.update()/render(). */
export class AnimationLoop {
  constructor(step) { this.step = step; this.raf = 0; this.running = false; this.t0 = 0; this.last = 0; }
  start(startTime = 0) {
    if (this.running) return;
    this.running = true;
    this.t0 = performance.now() - startTime * 1000; this.last = this.t0;
    const tick = (now) => {
      if (!this.running) return;
      const dt = Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
      this.step((now - this.t0) / 1000, dt);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }
  stop() { this.running = false; cancelAnimationFrame(this.raf); }
}
