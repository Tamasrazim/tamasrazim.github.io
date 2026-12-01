"use strict";
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
class Field {
    constructor(root, canvas, scene, seed) {
        this.root = root;
        this.canvas = canvas;
        this.leaves = [];
        this.dots = [];
        this.w = 1;
        this.h = 1;
        this.dpr = 1;
        this.px = 0;
        this.py = 0;
        this.last = 0;
        this.raf = 0;
        this.visible = true;
        this.running = false;
        this.reduced = matchMedia("(prefers-reduced-motion: reduce)");
        const ctx = canvas.getContext("2d", { alpha: true });
        if (!ctx)
            throw new Error("Canvas 2D unavailable");
        this.ctx = ctx;
        this.seed = seed;
        const random = this.random();
        const count = scene === "ledger" ? 20 : scene === "catalogue" ? 34 : 42;
        for (let i = 0; i < count; i++)
            this.leaves.push({
                x: .32 + random() * .4, y: .1 + i / (count - 1) * .78,
                angle: (i % 2 ? -1 : 1) * (.24 + random() * .92), length: 18 + random() * 48,
                width: 5 + random() * 13, phase: random() * TAU, depth: .2 + random() * .8
            });
        const dust = scene === "ledger" ? 26 : 72;
        for (let i = 0; i < dust; i++)
            this.dots.push({ x: random(), y: random(), radius: .5 + random() * 1.8, speed: .4 + random() * 1.3, phase: random() * TAU, alpha: .1 + random() * .3 });
        this.resize();
        this.bind();
        this.draw(0);
        if (!this.reduced.matches)
            this.start();
    }
    random() {
        let s = (this.seed || 8117) >>> 0;
        return () => { s += 0x6d2b79f5; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }
    bind() {
        if (typeof ResizeObserver !== "undefined") {
            this.resizeObserver = new ResizeObserver(() => this.resize());
            this.resizeObserver.observe(this.root);
        }
        else
            window.addEventListener("resize", () => this.resize(), { passive: true });
        if (typeof IntersectionObserver !== "undefined") {
            this.intersectionObserver = new IntersectionObserver(entries => { this.visible = entries.some(e => e.isIntersecting); if (this.visible && !this.reduced.matches)
                this.start();
            else
                this.stop(); }, { rootMargin: "90px" });
            this.intersectionObserver.observe(this.root);
        }
        this.root.addEventListener("pointermove", e => { const b = this.root.getBoundingClientRect(); this.px = clamp((e.clientX - b.left) / Math.max(1, b.width) - .5, -.5, .5); this.py = clamp((e.clientY - b.top) / Math.max(1, b.height) - .5, -.5, .5); }, { passive: true });
        this.root.addEventListener("pointerleave", () => { this.px = 0; this.py = 0; }, { passive: true });
        document.addEventListener("visibilitychange", () => document.hidden ? this.stop() : this.start());
        this.reduced.addEventListener("change", () => { if (this.reduced.matches) {
            this.stop();
            this.draw(0);
        }
        else
            this.start(); });
    }
    resize() {
        const b = this.root.getBoundingClientRect();
        this.w = Math.max(1, b.width);
        this.h = Math.max(1, b.height);
        this.dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 680 ? 1.25 : 1.6);
        this.canvas.width = Math.round(this.w * this.dpr);
        this.canvas.height = Math.round(this.h * this.dpr);
        this.canvas.style.width = "100%";
        this.canvas.style.height = "100%";
        this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        this.draw(this.last * .0002);
    }
    start() { if (this.running || document.hidden || !this.visible || this.reduced.matches)
        return; this.running = true; this.raf = requestAnimationFrame(t => this.tick(t)); }
    stop() { this.running = false; if (this.raf)
        cancelAnimationFrame(this.raf); this.raf = 0; }
    tick(t) { if (!this.running)
        return; if (t - this.last < 33) {
        this.raf = requestAnimationFrame(n => this.tick(n));
        return;
    } this.last = t; this.draw(t * .0002); this.raf = requestAnimationFrame(n => this.tick(n)); }
    draw(t) {
        const c = this.ctx, w = this.w, h = this.h;
        if (w < 2 || h < 2)
            return;
        c.clearRect(0, 0, w, h);
        c.save();
        c.globalCompositeOperation = "screen";
        const glow = c.createRadialGradient(w * .75 + this.px * 20, h * .28 + this.py * 12, 0, w * .75, h * .28, Math.max(w, h) * .72);
        glow.addColorStop(0, "rgba(219,245,173,.2)");
        glow.addColorStop(.42, "rgba(142,198,122,.07)");
        glow.addColorStop(1, "rgba(142,198,122,0)");
        c.fillStyle = glow;
        c.fillRect(0, 0, w, h);
        this.grid(t);
        this.soil(t);
        this.vine(t);
        this.roots(t);
        this.canopy(t);
        this.pollen(t);
        this.reticle(t);
        c.restore();
    }
    grid(t) {
        const c = this.ctx, s = 30, off = Math.sin(t * .45) * 3 + this.px * 5;
        c.save();
        c.strokeStyle = "rgba(225,245,195,.075)";
        c.lineWidth = .55;
        for (let x = -s + off; x < this.w + s; x += s) {
            c.beginPath();
            c.moveTo(x, 0);
            c.lineTo(x, this.h);
            c.stroke();
        }
        for (let y = s * .5; y < this.h; y += s) {
            c.beginPath();
            c.moveTo(0, y);
            c.lineTo(this.w, y);
            c.stroke();
        }
        c.restore();
    }
    soil(t) {
        const c = this.ctx, base = this.h * (this.root.dataset.bncBotanical === "canopy" ? .82 : .72);
        c.save();
        for (let i = 0; i < 6; i++) {
            const y = base + i * Math.max(8, this.h * .025);
            c.beginPath();
            c.moveTo(-12, y);
            c.bezierCurveTo(this.w * .22, y - 13 + Math.sin(t + i) * 3, this.w * .58, y + 11, this.w + 12, y - 6 + Math.cos(t + i) * 3);
            c.globalAlpha = .45 + i * .07;
            c.strokeStyle = "rgba(211,239,169,.16)";
            c.lineWidth = .7 + i * .12;
            c.stroke();
        }
        c.globalAlpha = 1;
        c.restore();
    }
    vine(t) {
        const c = this.ctx, w = this.w, h = this.h, base = w * (this.root.dataset.bncBotanical === "canopy" ? .86 : .78), top = h * .08 + this.py * 5, sway = Math.sin(t * 1.2) * w * .018 + this.px * w * .035;
        c.save();
        c.lineCap = "round";
        c.lineJoin = "round";
        c.beginPath();
        c.moveTo(base, h * 1.04);
        c.bezierCurveTo(base - w * .11 + sway, h * .68, base + w * .13 + sway, h * .32, base - w * .16 + sway, top);
        c.strokeStyle = "rgba(218,241,170,.45)";
        c.lineWidth = this.root.dataset.bncBotanical === "ledger" ? 1.1 : 1.7;
        c.stroke();
        for (let b = 0; b < 7; b++) {
            const p = .18 + b * .105, x = base + (sway - w * .08) * p, y = h * (1.02 - p * .91);
            const side = b % 2 ? -1 : 1, reach = w * (.085 + (b % 3) * .025);
            c.beginPath();
            c.moveTo(x, y);
            c.quadraticCurveTo(x + side * reach * .55, y - h * .08, x + side * reach, y - h * .18);
            c.strokeStyle = "rgba(220,244,183,.36)";
            c.lineWidth = 1;
            c.stroke();
            for (let k = 0; k < 3; k++) {
                const q = (k + 1) / 4;
                this.leaf(x + side * reach * q, y - h * .08 * q, side * (.45 + k * .12), 21 + k * 5, 8 + k * 1.2, t + b + k, .54);
            }
        }
        c.restore();
    }
    roots(t) {
        if (this.root.dataset.bncBotanical === "ledger")
            return;
        const c = this.ctx, w = this.w, h = this.h, x = w * .83, y = h * .84;
        c.save();
        c.setLineDash([2, 4]);
        for (let i = 0; i < 7; i++) {
            const side = i % 2 ? 1 : -1, r = w * (.04 + (i % 4) * .025);
            c.beginPath();
            c.moveTo(x + side * i * 2, y);
            c.bezierCurveTo(x + side * r * .3, y + h * .06, x + side * r, y + h * .13, x + side * r * (1.1 + Math.sin(t + i) * .05), y + h * (.2 + (i % 3) * .045));
            c.strokeStyle = "rgba(219,240,183,.22)";
            c.lineWidth = .7;
            c.stroke();
        }
        c.setLineDash([]);
        c.restore();
    }
    canopy(t) { for (const l of this.leaves) {
        const sway = Math.sin(t * (.8 + l.depth * .35) + l.phase) * .055;
        this.leaf(l.x * this.w + this.px * l.depth * 13, l.y * this.h + this.py * l.depth * 9, l.angle + sway, l.length, l.width, t + l.phase, l.depth);
    } }
    leaf(x, y, a, len, breadth, t, depth) {
        const c = this.ctx, wave = Math.sin(t * 1.7) * .025;
        c.save();
        c.translate(x, y);
        c.rotate(a + wave);
        c.globalAlpha = .22 + depth * .52;
        const g = c.createLinearGradient(0, -breadth, len, breadth);
        g.addColorStop(0, "rgba(222,245,180,.07)");
        g.addColorStop(.48, "rgba(192,229,151,.3)");
        g.addColorStop(1, "rgba(232,248,201,.07)");
        c.beginPath();
        c.moveTo(0, 0);
        c.bezierCurveTo(len * .22, -breadth * .78, len * .62, -breadth * 1.02, len, 0);
        c.bezierCurveTo(len * .63, breadth * .96, len * .25, breadth * .74, 0, 0);
        c.closePath();
        c.fillStyle = g;
        c.fill();
        c.strokeStyle = "rgba(226,245,193,.45)";
        c.lineWidth = .65;
        c.stroke();
        c.beginPath();
        c.moveTo(0, 0);
        c.quadraticCurveTo(len * .46, wave * breadth, len, 0);
        c.strokeStyle = "rgba(242,250,218,.58)";
        c.lineWidth = .6;
        c.stroke();
        for (let v = 1; v <= 4; v++) {
            const q = v * .17, spread = breadth * (.18 + Math.sin(q * Math.PI) * .65);
            c.beginPath();
            c.moveTo(len * q, 0);
            c.quadraticCurveTo(len * q + len * .06, -spread * .2, len * (q + .15), -spread);
            c.moveTo(len * q, 0);
            c.quadraticCurveTo(len * q + len * .06, spread * .2, len * (q + .15), spread);
            c.strokeStyle = "rgba(219,242,184,.25)";
            c.lineWidth = .45;
            c.stroke();
        }
        c.restore();
    }
    pollen(t) { const c = this.ctx; for (const d of this.dots) {
        const x = (d.x * this.w + Math.sin(t * d.speed + d.phase) * 8 + this.w) % this.w, y = (d.y * this.h - t * d.speed * 2 + this.h * 2) % (this.h || 1), p = .55 + Math.sin(t * 2 + d.phase) * .25;
        c.beginPath();
        c.arc(x, y, d.radius * p, 0, TAU);
        c.globalAlpha = d.alpha * p;
        c.fillStyle = "rgba(232,247,206,.9)";
        c.fill();
        if (d.radius > 1.7) {
            c.beginPath();
            c.arc(x, y, d.radius * 3, 0, TAU);
            c.strokeStyle = "rgba(215,241,172,.18)";
            c.lineWidth = .5;
            c.stroke();
        }
        c.globalAlpha = 1;
    } }
    reticle(t) { const c = this.ctx, x = this.w * .12, y = this.h * .18, r = 10 + Math.sin(t * 1.1) * 1.2; c.save(); c.strokeStyle = "rgba(226,245,192,.25)"; c.lineWidth = .6; for (const [a, b] of [[-.8, 1.55], [2.2, 4.25]]) {
        c.beginPath();
        c.arc(x, y, r, a, b);
        c.stroke();
    } c.beginPath(); c.moveTo(x - 19, y); c.lineTo(x - 13, y); c.moveTo(x + 13, y); c.lineTo(x + 19, y); c.moveTo(x, y - 19); c.lineTo(x, y - 13); c.moveTo(x, y + 13); c.lineTo(x, y + 19); c.stroke(); c.restore(); }
}
function initBncBotanical() {
    document.querySelectorAll("[data-bnc-botanical]").forEach((root, index) => {
        if (root.dataset.bncMotionReady === "true")
            return;
        const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
        if (!ctx)
            return;
        canvas.className = "bnc-botanical-canvas";
        canvas.setAttribute("aria-hidden", "true");
        root.dataset.bncMotionReady = "true";
        root.prepend(canvas);
        new Field(root, canvas, root.dataset.bncBotanical || "canopy", 8117 + index * 997);
    });
}
if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", initBncBotanical, { once: true });
else
    initBncBotanical();
