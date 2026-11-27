// src/art/background.js — 动态背景：基础图视差滚动 + 分层雾气 + 按关卡主题的柔光氛围粒子。
// 所有粒子均用径向渐变柔光绘制，呈现真实大气效果，禁止生硬几何占位。
import { GAME_CONFIG } from '../../config/game.config.js';
import { Sprites } from './sprites.js';

const V = GAME_CONFIG.view;
const DRIFT = 7; // 背景视差漂移速度（像素/秒，极慢，营造持续动感）

// 各关卡主题的氛围粒子配置（spawn：每秒期望生成数；颜色为 [r,g,b]）
const STAGES = {
  bg_stage1: { // 废墟夜城：上升火星、缓慢蓝雾、远处探照微光
    fog: [{ c: [40, 60, 90], a: 0.10, r: 360, sp: 5, y: 0.5 }],
    particles: [
      { kind: 'ember', rate: 5, color: [255, 150, 60], r: 7, vy: -34, vyJ: 18, vxJ: 14, life: 2.6, y0: 0.96 },
      { kind: 'spark', rate: 1.4, color: [120, 180, 255], r: 4, vy: -10, vxJ: 8, life: 3.2, y0: 0.7, blink: true },
    ],
  },
  bg_stage2: { // 幽暗森林：萤火虫、林雾、飘叶
    fog: [{ c: [30, 55, 40], a: 0.12, r: 340, sp: 4, y: 0.55 }],
    particles: [
      { kind: 'firefly', rate: 3.2, color: [180, 255, 120], r: 6, vy: -6, vyJ: 8, vxJ: 12, life: 4.0, y0: 0.85, blink: true },
      { kind: 'leaf', rate: 1.6, color: [120, 170, 90], r: 5, vy: 26, vyJ: 10, vxJ: 20, life: 5.0, y0: 0.05 },
    ],
  },
  bg_stage3: { // 地下下水道：滴水、漂浮孢子、顶灯闪烁
    fog: [{ c: [25, 50, 45], a: 0.14, r: 320, sp: 3, y: 0.6 }],
    particles: [
      { kind: 'drip', rate: 3.0, color: [90, 180, 200], r: 4, vy: 70, vyJ: 20, vxJ: 4, life: 2.4, y0: 0.15 },
      { kind: 'spore', rate: 2.4, color: [120, 220, 140], r: 5, vy: -8, vyJ: 6, vxJ: 10, life: 4.5, y0: 0.9, blink: true },
    ],
  },
  bg_stage4: { // 废弃工厂：底部火花、蒸汽、橙色闪烁灯光
    fog: [{ c: [70, 45, 30], a: 0.13, r: 340, sp: 4, y: 0.5 }],
    particles: [
      { kind: 'spark', rate: 6, color: [255, 170, 50], r: 5, vy: -46, vyJ: 22, vxJ: 22, life: 1.8, y0: 0.98 },
      { kind: 'steam', rate: 1.2, color: [200, 200, 200], r: 22, vy: -22, vyJ: 8, vxJ: 10, life: 4.0, y0: 0.95, grow: 1.4 },
    ],
  },
};

export class BackgroundFX {
  constructor() {
    this.stage = 'bg_stage1';
    this.cfg = STAGES[this.stage];
    this.time = 0;
    this.parts = [];
    this.fogBlobs = [];
    this._acc = {};     // 各粒子类型生成累加器
    this._initFog();
  }
  setStage(name) {
    if (!STAGES[name]) name = 'bg_stage1';
    this.stage = name; this.cfg = STAGES[name];
    this.parts.length = 0; this._acc = {};
    this._initFog();
  }
  _initFog() {
    this.fogBlobs = (this.cfg.fog || []).map((f, i) => ({
      c: f.c, a: f.a, r: f.r, sp: f.sp * (i % 2 ? -1 : 1),
      x: Math.random() * V.width, y: V.height * f.y + (Math.random() - 0.5) * 60,
    }));
  }
  _spawn(p) {
    const cfg = this.cfg.particles.find((q) => q.kind === p.kind);
    if (!cfg) return;
    const x = Math.random() * V.width;
    const y = V.height * p.y0 + (Math.random() - 0.5) * 40;
    this.parts.push({
      kind: p.kind, color: cfg.color, r: cfg.r * (0.7 + Math.random() * 0.6),
      x, y,
      vx: (Math.random() - 0.5) * cfg.vxJ,
      vy: cfg.vy + (Math.random() - 0.5) * cfg.vyJ,
      life: cfg.life * (0.7 + Math.random() * 0.5), max: cfg.life,
      blink: !!cfg.blink, grow: cfg.grow || 0, phase: Math.random() * 6.28,
    });
  }
  update(dt) {
    this.time += dt;
    // 生成
    for (const cfg of this.cfg.particles) {
      this._acc[cfg.kind] = (this._acc[cfg.kind] || 0) + cfg.rate * dt;
      while (this._acc[cfg.kind] >= 1) { this._acc[cfg.kind] -= 1; this._spawn(cfg); }
    }
    // 雾气漂移
    for (const f of this.fogBlobs) {
      f.x += f.sp * dt;
      if (f.x < -f.r) f.x = V.width + f.r; if (f.x > V.width + f.r) f.x = -f.r;
    }
    // 粒子更新
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; p.phase += dt * 4;
      if (p.kind === 'drip' || p.kind === 'leaf') p.vy += 18 * dt; // 轻微重力
      if (!isFinite(p.x) || !isFinite(p.y) || p.life <= 0 || p.y < -40 || p.y > V.height + 40) this.parts.splice(i, 1);
    }
  }
  _glow(ctx, x, y, r, rgb, alpha) {
    if (!isFinite(x) || !isFinite(y) || !isFinite(r) || r <= 0 || !isFinite(alpha)) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`);
    g.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.28); ctx.fill();
  }
  drawBack(ctx) {
    const img = Sprites.get(this.stage);
    if (img) {
      const scale = Math.max(V.width / img.width, V.height / img.height);
      const w = img.width * scale, h = img.height * scale;
      const baseX = (V.width - w) / 2 - (this.time * DRIFT % w);
      for (let ox = baseX; ox < V.width; ox += w) ctx.drawImage(img, ox, (V.height - h) / 2, w, h);
    } else { ctx.fillStyle = '#10131a'; ctx.fillRect(0, 0, V.width, V.height); }
    // 大块柔光雾气（在背景图之上、实体之下）
    for (const f of this.fogBlobs) this._glow(ctx, f.x, f.y, f.r, f.c, f.a);
  }
  drawMid(ctx) { // 实体之前的氛围粒子（火星/萤火/孢子/滴水/飘叶/蒸汽）
    for (const p of this.parts) {
      let a = Math.max(0, Math.min(1, p.life / p.max));
      if (p.blink) a *= 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(p.phase));
      let r = p.r; if (p.grow) r *= 1 + (1 - p.life / p.max) * p.grow;
      this._glow(ctx, p.x, p.y, r, p.color, a * 0.9);
    }
  }
  drawFront(ctx) { // 实体之上的前景（少量，增加纵深：细雨/近处火星）
    for (const p of this.parts) {
      if (p.kind === 'drip' || p.kind === 'leaf') {
        const a = Math.max(0, Math.min(1, p.life / p.max)) * 0.85;
        let r = p.r; if (p.grow) r *= 1 + (1 - p.life / p.max) * p.grow;
        this._glow(ctx, p.x, p.y, r, p.color, a);
      }
    }
  }
}
