// src/game/enemies.js — 僵尸单位（4 种小怪 + 关卡数值加成 + 精英变体）
// 走位规则：始终朝玩家推进；远程兵种在"已进入画面"时才会停下来喷酸，
// 未进画面时继续前进 —— 避免停在屏幕外导致玩家打不到、波次永远结束不了。
import { GAME_CONFIG } from '../../config/game.config.js';
import { Sprites } from '../art/sprites.js';

const V = GAME_CONFIG.view;
const BASE_H = 150;

export class Enemy {
  constructor(type, x) {
    const c = GAME_CONFIG.enemies[type];
    this.type = type; this.cfg = c;
    this.x = x != null ? x : V.width + 80;
    this.y = V.groundY;
    this.h = BASE_H * c.scale;
    this.hp = c.hp; this.maxHp = c.hp;
    this.speed = c.speed; this.damage = c.damage;
    this.attackRange = c.attackRange; this.attackCd = 0;
    this.score = c.score; this.ranged = !!c.ranged;
    this.alive = true; this.dead = false;
    this.phase = Math.random() * 6.28;
    this.hitFlash = 0;
    this.attacking = 0;   // 攻击前摇动画计时
    this.facing = -1;     // 默认朝左（玩家通常在左侧），运行时朝玩家方向更新
    this.elite = false;
  }

  // 关卡数值加成（血量 / 速度），在生成时应用一次
  applyLevelBuff(buff) {
    if (!buff) return this;
    if (buff.hp && buff.hp !== 1) {
      this.maxHp = Math.round(this.maxHp * buff.hp);
      this.hp = this.maxHp;
    }
    if (buff.speed) this.speed *= buff.speed;
    return this;
  }

  // 精英变体：更肉、更痛、更大、分数更高（用于后续关卡增加威胁层次）
  makeElite() {
    this.elite = true;
    this.maxHp = Math.round(this.maxHp * 2.2); this.hp = this.maxHp;
    this.speed *= 0.94;
    this.damage = Math.round(this.damage * 1.4);
    this.score = Math.round(this.score * 2.4);
    this.h *= 1.22;
    return this;
  }

  takeDamage(d) {
    this.hp -= d; this.hitFlash = 0.12;
    if (this.hp <= 0) { this.hp = 0; this.alive = false; this.dead = true; return true; }
    return false;
  }

  update(dt, game) {
    this.phase += dt * (this.type === 'runner' ? 14 : 7);
    if (this.hitFlash > 0) this.hitFlash -= dt;
    if (this.attacking > 0) this.attacking -= dt;
    if (this.attackCd > 0) this.attackCd -= dt;

    const px = game.player.x;
    const dist = Math.abs(this.x - px);
    // 远程兵：进画面后才停步开火；还在屏幕外就继续走（防止卡在画面外）
    const onScreen = this.x > 40 && this.x < V.width - 40;
    const stopDist = this.ranged ? (onScreen ? 300 : 0) : this.attackRange;

    // 朝玩家方向追击（左右皆可），并朝向玩家
    const dir = px > this.x ? 1 : -1;
    this.facing = dir;
    if (dist > stopDist) {
      this.x += dir * this.speed * dt;
    }
    // 限制活动范围：允许短暂在屏幕外走出入场动画，但不允许飘到无法被子弹命中的地方
    this.x = Math.max(-70, Math.min(V.width + 60, this.x));

    // 攻击判定
    if (this.attackCd <= 0) {
      if (this.ranged && dist <= this.attackRange) {
        this.attacking = 0.25;
        const m = this.getMuzzle();
        game.spawnAcid(m.x, m.y, game.player.x, game.player.y - game.player.h / 2);
        this.attackCd = this.cfg.attackCd / 1000;
      } else if (!this.ranged && dist <= this.attackRange + 6) {
        this.attacking = 0.2;
        if (game.player.hurt(this.damage)) game.onPlayerHit(false);
        this.attackCd = this.cfg.attackCd / 1000;
      }
    }
  }

  getMouth() { return { x: this.x - this.h * 0.28 * (this.facing > 0 ? -1 : 1), y: this.y - this.h * 0.62 }; }

  // 远程兵的吐酸出膛点（朝玩家一侧的嘴部）。注意：update() 里喷酸调用的是 getMuzzle()，
  // 之前只有 getMouth() 导致喷酸者一开火就抛 TypeError，主循环断开 —— 这是关卡卡死的根因。
  getMuzzle() {
    const dir = this.facing >= 0 ? 1 : -1;
    return { x: this.x + dir * this.h * 0.2, y: this.y - this.h * 0.63 };
  }

  draw(ctx) {
    const im = Sprites.get(this.cfg.sprite);
    if (!im) return;
    const s = this.h / im.height;
    const sway = Math.sin(this.phase) * (this.type === 'runner' ? 0.12 : 0.06);
    Sprites.groundShadow(ctx, this.x, this.y, this.h * 0.42);
    // 精英怪：脚下红色威压圈 + 身后红光，一眼能分辨威胁等级
    if (this.elite) {
      const R = this.h * 0.6;
      const rg = ctx.createRadialGradient(this.x, this.y, 2, this.x, this.y, R);
      rg.addColorStop(0, `rgba(255,70,40,${0.26 + 0.1 * Math.sin(this.phase * 2)})`);
      rg.addColorStop(1, 'rgba(255,70,40,0)');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.ellipse(this.x, this.y, R, R * 0.36, 0, 0, 6.28); ctx.fill();
      ctx.restore();
      Sprites.backlight(ctx, this.x, this.y, this.h * 1.1, '255,70,50', 0.42 + 0.12 * Math.sin(this.phase * 2));
    }
    ctx.save();
    if (this.hitFlash > 0 && Math.floor(this.hitFlash * 40) % 2 === 0) ctx.globalAlpha = 0.5;
    ctx.translate(this.x, this.y - this.h / 2);
    const fx = this.facing > 0 ? -1 : 1;   // 原图朝左，朝右时水平翻转
    ctx.scale(fx, 1);
    ctx.rotate(sway * fx);
    if (this.attacking > 0) ctx.scale(1.08, 0.94); // 攻击前扑
    ctx.scale(s, s);
    ctx.drawImage(im, -im.width / 2, -im.height / 2, im.width, im.height);
    ctx.restore();
    // 血条（小怪受伤时显示；精英常驻显示）
    if (this.hp < this.maxHp || this.elite) {
      const bw = this.h * (this.elite ? 0.85 : 0.7), by = this.y - this.h - 10;
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(this.x - bw / 2, by, bw, this.elite ? 6 : 5);
      ctx.fillStyle = this.elite ? '#ff6a3a' : '#9be564';
      ctx.fillRect(this.x - bw / 2, by, bw * (this.hp / this.maxHp), this.elite ? 6 : 5);
    }
  }
}
