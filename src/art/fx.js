// src/art/fx.js — 特效系统（基于原创位图：枪口火焰 / 爆炸 / 血溅 / 飘字）
import { Sprites } from './sprites.js';

export const FX = {
  parts: [],
  texts: [],

  clear() { this.parts.length = 0; this.texts.length = 0; },

  // 枪口火焰（size 为半尺寸，最终直径=2*size）
  muzzle(x, y, angle, scale = 1) {
    this.parts.push({ kind: 'img', name: 'muzzle_flash', x, y, angle, life: 0.09, max: 0.09, base: 34 * scale, grow: 22 });
  },
  // 爆炸
  explosion(x, y, scale = 1) {
    this.parts.push({ kind: 'img', name: 'explosion', x, y, angle: 0, life: 0.45, max: 0.45, base: 70 * scale, grow: 70 });
    this.parts.push({ kind: 'img', name: 'blood_splat', x, y, angle: 0, life: 0.6, max: 0.6, base: 26 * scale, grow: 16 });
  },
  // 血溅（僵尸受击/死亡）
  blood(x, y, scale = 1) {
    this.parts.push({ kind: 'img', name: 'blood_splat', x, y, angle: Math.random() * 6.28, life: 0.4, max: 0.4, base: 22 * scale, grow: 14 });
  },
  // 飘字（伤害/连击/提示）
  text(x, y, str, color = '#fff', size = 22) {
    this.texts.push({ x, y, str, color, size, life: 0.9, max: 0.9, vy: -40 });
  },

  update(dt) {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i]; p.life -= dt;
      if (p.life <= 0) this.parts.splice(i, 1);
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i]; t.life -= dt; t.y += t.vy * dt; t.vy *= 0.96;
      if (t.life <= 0) this.texts.splice(i, 1);
    }
  },

  draw(ctx) {
    for (const p of this.parts) {
      const k = 1 - p.life / p.max;
      const size = (p.base + p.grow * k);
      const a = p.life / p.max;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      const im = Sprites.get(p.name);
      if (im) ctx.drawImage(im, -size, -size, size * 2, size * 2);
      ctx.restore();
    }
    for (const t of this.texts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, t.life / t.max * 1.4);
      ctx.font = `bold ${t.size}px "Arial Black", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.strokeText(t.str, t.x, t.y);
      ctx.fillStyle = t.color; ctx.fillText(t.str, t.x, t.y);
      ctx.restore();
    }
  },
};
