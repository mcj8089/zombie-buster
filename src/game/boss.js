// src/game/boss.js — BOSS：变异尸王（高血量 + 砸地冲击波 / 酸液喷射 / 召唤小怪）
// 三阶段：血量 100~66% / 66~33% / 33~0，每进入下一阶段攻速更快、召唤更多。
import { GAME_CONFIG } from '../../config/game.config.js';
import { Sprites } from '../art/sprites.js';
import { BOSS } from '../../config/levels.js';
import { FX } from '../art/fx.js';
import { Audio } from '../core/audio.js';

const V = GAME_CONFIG.view;

export class Boss {
  constructor(game) {
    this.game = game;
    this.x = V.width + 220;
    this.y = V.groundY;
    this.h = 380;
    this.hp = BOSS.hp; this.maxHp = BOSS.hp;
    this.speed = BOSS.speed;
    this.standoff = V.width - 300;
    this.attackCd = BOSS.attackCd / 1000;
    this.telegraph = 0; this.teleKind = '';
    this.phase = 0; this.hitFlash = 0;
    this.alive = true; this.dead = false;
    this.state = 'approach';
    this.phaseIdx = 0;
    this.rage = 0;          // 狂暴光效强度
  }

  // 当前阶段参数（未达阈值时用基础值）
  get phaseCfg() { return BOSS.phases[this.phaseIdx - 1] || null; }
  get attackInterval() {
    const p = this.phaseCfg;
    return (p ? p.attackCd : BOSS.attackCd) / 1000;
  }
  get summonCount() {
    const p = this.phaseCfg;
    return p ? p.summon : BOSS.summonCount;
  }

  _updatePhase() {
    const r = this.hp / this.maxHp;
    let idx = 0;
    for (const p of BOSS.phases) if (r <= p.at) idx++;
    if (idx > this.phaseIdx) {
      this.phaseIdx = idx;
      this.speed = BOSS.speed * (this.phaseCfg ? this.phaseCfg.speed : 1);
      this.attackCd = Math.min(this.attackCd, this.attackInterval);
      // 阶段切换表现：震屏 + 爆发特效 + 提示
      this.game.shake(14, 0.45);
      FX.explosion(this.x - 40, this.y - this.h * 0.55, 2.4);
      FX.text(V.width / 2, V.height * 0.34, `PHASE ${this.phaseIdx + 1}`, '#ff5a1f', 42);
      Audio.play('sfx_boss');
    }
  }

  takeDamage(d) {
    this.hp -= d; this.hitFlash = 0.1;
    if (this.hp <= 0) { this.hp = 0; this.alive = false; this.dead = true; return true; }
    return false;
  }

  update(dt) {
    this.phase += dt * 4;
    if (this.hitFlash > 0) this.hitFlash -= dt;
    this.rage = this.phaseIdx > 0 ? (0.35 + 0.25 * this.phaseIdx) * (0.8 + 0.2 * Math.sin(this.phase * 3)) : 0;
    this._updatePhase();

    if (this.telegraph > 0) {
      this.telegraph -= dt;
      if (this.telegraph <= 0) this.execSkill();
      return;
    }
    if (this.state === 'approach') {
      this.x -= this.speed * dt;
      if (this.x <= this.standoff) this.state = 'fight';
      return;
    }
    // 战斗：周期性释放技能（阶段越高间隔越短）
    this.attackCd -= dt;
    if (this.attackCd <= 0) {
      const kinds = ['slam', 'spray', 'summon'];
      this.teleKind = kinds[Math.floor(Math.random() * kinds.length)];
      this.telegraph = 0.7;       // 前摇预警
      this.attackCd = this.attackInterval;
    }
    // 轻微左右游走
    this.x += Math.sin(this.phase) * 14 * dt;
    this.x = Math.max(this.standoff, Math.min(V.width - 160, this.x));
  }

  execSkill() {
    const g = this.game;
    if (this.teleKind === 'slam') {
      g.shake(16, 0.5);
      FX.explosion(this.x - 60, this.y - 30, 2.2);
      if (Math.abs(g.player.x - this.x) < 260) { if (g.player.hurt(BOSS.slamDamage)) g.onPlayerHit(true); }
    } else if (this.teleKind === 'spray') {
      const mx = this.x - this.h * 0.2, my = this.y - this.h * 0.6;
      const n = BOSS.sprayCount + this.phaseIdx;
      for (let i = 0; i < n; i++) {
        const a = Math.atan2(g.player.y - g.player.h / 2 - my, g.player.x - mx) + (i - (n - 1) / 2) * 0.18;
        g.spawnAcid(mx, my, g.player.x, g.player.y - g.player.h / 2, a, BOSS.sprayDamage);
      }
    } else if (this.teleKind === 'summon') {
      const n = this.summonCount;
      for (let i = 0; i < n; i++) {
        const t = Math.random() < 0.5 ? 'walker' : 'runner';
        const e = new (g.EnemyClass)(t, this.x - 120 - i * 50);
        e.applyLevelBuff(g.waves.level && g.waves.level.enemyBuff);
        g.addEnemy(e);
      }
    }
  }

  draw(ctx) {
    const im = Sprites.get(BOSS.sprite);
    if (!im) return;
    const s = this.h / im.height;
    Sprites.groundShadow(ctx, this.x, this.y, this.h * 0.5);
    // 狂暴阶段：身后红色威压光
    if (this.rage > 0) Sprites.backlight(ctx, this.x, this.y, this.h * 1.1, '255,60,40', this.rage * 0.5);
    ctx.save();
    if (this.hitFlash > 0 && Math.floor(this.hitFlash * 40) % 2 === 0) ctx.globalAlpha = 0.6;
    if (this.telegraph > 0) {
      // 技能前摇：脚下汇聚的红光（越接近释放越亮）
      const k = 1 - this.telegraph / 0.7;
      const a = 0.18 + 0.45 * k;
      const g = ctx.createRadialGradient(this.x, this.y - 10, 4, this.x, this.y - 10, this.h * (0.35 + 0.25 * k));
      g.addColorStop(0, `rgba(255,90,60,${a})`);
      g.addColorStop(1, 'rgba(255,60,30,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(this.x, this.y - 10, this.h * (0.4 + 0.25 * k), this.h * (0.14 + 0.1 * k), 0, 0, 6.28); ctx.fill();
    }
    ctx.translate(this.x, this.y - this.h / 2);
    const sway = Math.sin(this.phase) * 0.04;
    ctx.rotate(sway);
    ctx.scale(s, s);
    ctx.drawImage(im, -im.width / 2, -im.height / 2, im.width, im.height);
    ctx.restore();
  }
}
