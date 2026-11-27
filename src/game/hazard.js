// src/game/hazard.js — 关卡场地机关：地面毒液池 / 蒸汽喷口 / 森林迷雾
// 设计目标：让每一关的"打法"不同，而不是只换背景。
//   pool  ：下水道的毒水洼，周期性沸腾，站在里面持续掉血 → 逼玩家不断换位
//   steam ：工厂地面的蒸汽阀，周期性预警后喷发，一次性高额伤害 → 逼玩家看脚下
//   fog   ：森林的浓雾，压暗远处视野，看不清树线后涌来的怪 → 逼玩家近身应对
// 全部用柔光/粒子表现（与既有背景氛围特效同一套手法），不使用硬边几何图形。
import { GAME_CONFIG } from '../../config/game.config.js';
import { FX } from '../art/fx.js';

const V = GAME_CONFIG.view;

const rnd = (a, b) => a + Math.random() * (b - a);

export class HazardManager {
  constructor(game) {
    this.game = game;
    this.cfg = null;
    this.pools = [];
    this.vents = [];
    this.bands = [];      // 雾带
    this.fog = 0;
    this.t = 0;
    this._tint = 0;       // 毒气/蒸汽的整体屏幕染色强度
  }

  // 进入新关卡时重建机关
  setup(level) {
    this.cfg = (level && level.hazard) || null;
    this.fog = (level && level.fog) || 0;
    this.pools.length = 0;
    this.vents.length = 0;
    this.t = 0;
    this._tint = 0;
    this._buildFog();

    if (!this.cfg) return;
    const n = this.cfg.count || 3;
    // 均匀铺开并加入少量随机偏移，避免每局完全一致
    for (let i = 0; i < n; i++) {
      const slot = (i + 0.5) / n;
      const x = 180 + slot * (V.width - 360) + rnd(-50, 50);
      if (this.cfg.type === 'pool') {
        this.pools.push({
          x, w: rnd(190, 250),
          cycle: rnd(3.0, 4.0),      // 一次沸腾周期
          upRatio: 0.42,             // 周期末 42% 时间为危险期
          phase: rnd(0, 1),          // 相位错开，避免同时喷发
          erupt: 0,                  // 0~1 危险强度
          hitCd: 0,
          bubbles: Array.from({ length: 7 }, () => ({ dx: rnd(-1, 1), r: rnd(4, 11), sp: rnd(0.5, 1.4), ph: rnd(0, 6.28) })),
        });
      } else if (this.cfg.type === 'steam') {
        this.vents.push({
          x, w: 120,
          state: 'idle', timer: rnd(0.5, this.cfg.interval || 4),
          warnT: 1.0, blastT: 0.85,
          hit: false,
          puffs: Array.from({ length: 6 }, () => ({ dx: rnd(-1, 1), r: rnd(14, 30), sp: rnd(0.6, 1.5), ph: rnd(0, 6.28) })),
        });
      }
    }
  }

  _buildFog() {
    this.bands = [];
    if (!this.fog) return;
    for (let i = 0; i < 3; i++) {
      this.bands.push({
        x: rnd(0, V.width), y: rnd(V.height * 0.35, V.height * 0.8),
        r: rnd(260, 460), sp: rnd(-14, 14), a: rnd(0.05, 0.1),
      });
    }
  }

  reset() { this.setup(null); }

  // dt: 帧间隔；combat: false 时冻结伤害（关卡卡片/引导期间）
  update(dt, combat = true) {
    this.t += dt;
    // 毒液池
    for (const p of this.pools) {
      p.phase = (p.phase + dt / p.cycle) % 1;
      // 危险期：周期后段；用平滑曲线做"涨—退"
      const k = p.phase > 1 - p.upRatio ? (p.phase - (1 - p.upRatio)) / p.upRatio : 0;
      p.erupt = k > 0 ? Math.sin(k * Math.PI) : 0;
      if (p.hitCd > 0) p.hitCd -= dt;
      if (combat && p.erupt > 0.55 && p.hitCd <= 0) {
        const pl = this.game.player;
        if (Math.abs(pl.x - p.x) < p.w * 0.5) {
          const dmg = (this.cfg && this.cfg.damage) || 7;
          if (pl.hurt(dmg)) {
            this.game.onPlayerHit(false);
            FX.text(pl.x, pl.y - pl.h - 10, 'ACID', '#9be564', 18);
          }
          p.hitCd = (this.cfg && this.cfg.tick) || 0.85;
        }
      }
    }
    // 蒸汽喷口
    for (const v of this.vents) {
      v.timer -= dt;
      if (v.state === 'idle' && v.timer <= 0) { v.state = 'warn'; v.timer = v.warnT; v.hit = false; }
      else if (v.state === 'warn' && v.timer <= 0) { v.state = 'blast'; v.timer = v.blastT; this.game.shake(7, 0.2); }
      else if (v.state === 'blast' && v.timer <= 0) {
        v.state = 'idle'; v.timer = (this.cfg && this.cfg.interval) || 4.2;
      }
      if (combat && v.state === 'blast' && !v.hit) {
        const pl = this.game.player;
        if (Math.abs(pl.x - v.x) < v.w * 0.62) {
          if (pl.hurt((this.cfg && this.cfg.damage) || 16)) {
            this.game.onPlayerHit(true);
            FX.text(pl.x, pl.y - pl.h - 10, 'BURN', '#ffb03a', 20);
          }
          v.hit = true;   // 一次喷发只判定一次
        }
      }
    }
    // 雾带漂移
    for (const b of this.bands) {
      b.x += b.sp * dt;
      if (b.x < -b.r) b.x = V.width + b.r;
      if (b.x > V.width + b.r) b.x = -b.r;
    }
  }

  // —— 绘制：地面层（实体之下）——
  drawBack(ctx) {
    for (const p of this.pools) this._drawPool(ctx, p);
    for (const v of this.vents) this._drawVent(ctx, v);
  }

  _drawPool(ctx, p) {
    const cy = V.groundY + 10;
    const e = p.erupt;
    const a = 0.26 + e * 0.5;
    // 先压一层深色池底：让液体有"凹陷/深度"，从同色地面上跳出来
    ctx.save();
    const base = ctx.createRadialGradient(p.x, cy, 2, p.x, cy, p.w * 0.66);
    base.addColorStop(0, `rgba(6,26,12,${0.55 + e * 0.2})`);
    base.addColorStop(0.7, `rgba(8,32,14,${0.34 + e * 0.15})`);
    base.addColorStop(1, 'rgba(8,32,14,0)');
    ctx.fillStyle = base;
    ctx.beginPath(); ctx.ellipse(p.x, cy, p.w * 0.64, 24 + e * 12, 0, 0, 6.28); ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // 池面主体：柔和绿光
    const g = ctx.createRadialGradient(p.x, cy, 2, p.x, cy, p.w * 0.62);
    g.addColorStop(0, `rgba(198,255,150,${0.62 * a})`);
    g.addColorStop(0.42, `rgba(110,235,110,${0.4 * a})`);
    g.addColorStop(1, 'rgba(50,170,70,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(p.x, cy, p.w * 0.6, 24 + e * 14, 0, 0, 6.28);
    ctx.fill();
    // 液面高光边（沸腾时更亮，像一层鼓起的膜）
    ctx.strokeStyle = `rgba(190,255,150,${0.10 + e * 0.45})`;
    ctx.lineWidth = 2 + e * 2;
    ctx.beginPath();
    ctx.ellipse(p.x, cy, p.w * 0.56, 20 + e * 13, 0, 0, 6.28);
    ctx.stroke();
    // 气泡：随沸腾强度上浮
    for (const b of p.bubbles) {
      const ph = (this.t * b.sp + b.ph) % 1;
      const bx = p.x + b.dx * p.w * 0.42;
      const by = cy - ph * (18 + e * 58);
      const r = b.r * (0.55 + e * 1.15) * (1 - ph * 0.3);
      const al = (1 - ph) * (0.32 + e * 0.72);
      const bg = ctx.createRadialGradient(bx, by, 0, bx, by, r);
      bg.addColorStop(0, `rgba(220,255,180,${al})`);
      bg.addColorStop(0.6, `rgba(150,255,140,${al * 0.45})`);
      bg.addColorStop(1, 'rgba(120,240,120,0)');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.arc(bx, by, r, 0, 6.28); ctx.fill();
    }
    ctx.restore();
    // 危险期提示：贴地的一层青绿雾（非硬边）
    if (e > 0.35) {
      ctx.save();
      ctx.globalAlpha = (e - 0.35) * 0.55;
      const wg = ctx.createLinearGradient(0, cy - 46, 0, cy + 12);
      wg.addColorStop(0, 'rgba(140,255,120,0)');
      wg.addColorStop(1, 'rgba(140,255,120,0.5)');
      ctx.fillStyle = wg;
      ctx.fillRect(p.x - p.w * 0.56, cy - 46, p.w * 1.12, 58);
      ctx.restore();
    }
  }

  _drawVent(ctx, v) {
    const cy = V.groundY + 6;
    const warn = v.state === 'warn' ? 1 - Math.max(0, v.timer) / v.warnT : 0;
    const blast = v.state === 'blast' ? Math.min(1, Math.max(0, v.timer) / v.blastT) : 0;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // 地面受热光晕：越接近喷发越亮
    const heat = Math.max(warn * 0.75, blast);
    const g = ctx.createRadialGradient(v.x, cy, 2, v.x, cy, v.w * 0.7);
    g.addColorStop(0, `rgba(255,${150 + 80 * heat},80,${0.1 + heat * 0.55})`);
    g.addColorStop(0.5, `rgba(255,120,40,${0.05 + heat * 0.25})`);
    g.addColorStop(1, 'rgba(255,90,20,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(v.x, cy, v.w * 0.66, 18 + heat * 10, 0, 0, 6.28); ctx.fill();
    // 蒸汽柱：喷发时大量白汽，预警时少量暖汽
    const strength = v.state === 'blast' ? 1 : warn * 0.35;
    if (strength > 0.02) {
      for (const p of v.puffs) {
        const ph = ((this.t * p.sp * (0.7 + strength) + p.ph) % 1);
        const py = cy - ph * (150 + strength * 180);
        const r = p.r * (0.6 + ph * 1.6) * (0.6 + strength);
        const al = Math.sin(ph * Math.PI) * strength * 0.5;
        const pg = ctx.createRadialGradient(v.x + p.dx * 34, py, 0, v.x + p.dx * 34, py, r);
        pg.addColorStop(0, `rgba(255,255,255,${al})`);
        pg.addColorStop(0.55, `rgba(255,225,200,${al * 0.5})`);
        pg.addColorStop(1, 'rgba(255,200,160,0)');
        ctx.fillStyle = pg;
        ctx.beginPath(); ctx.arc(v.x + p.dx * 34, py, r, 0, 6.28); ctx.fill();
      }
    }
    ctx.restore();
  }

  // —— 绘制：近处层层（实体之上，如蒸汽遮罩）——
  drawFront(ctx) {
    // 目前蒸汽只做柱状白汽，已在 back 层按上浮轨迹绘制，这里留空给后续特效扩展
  }

  // —— 绘制：迷雾（整屏，实体之后）——
  drawFog(ctx, player) {
    if (this.fog <= 0) return;
    const a = this.fog;
    const cx = player ? player.x : V.width / 2;
    const cy = player ? player.y - 90 : V.height * 0.6;
    // 四周压暗，玩家附近保留一圈可见区
    const g = ctx.createRadialGradient(cx, cy, V.height * 0.16, cx, cy, V.height * 0.98);
    g.addColorStop(0, 'rgba(4,10,8,0)');
    g.addColorStop(0.45, `rgba(4,10,8,${0.22 * a})`);
    g.addColorStop(1, `rgba(2,6,5,${0.78 * a})`);
    ctx.save();
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, V.width, V.height);
    // 漂移的雾团：让远景忽隐忽现
    for (const b of this.bands) {
      const bg = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
      bg.addColorStop(0, `rgba(150,190,170,${b.a * a})`);
      bg.addColorStop(1, 'rgba(150,190,170,0)');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.28); ctx.fill();
    }
    ctx.restore();
  }
}
