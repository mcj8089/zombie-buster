// src/game/game.js — 游戏主类：主循环 / 战斗 / 实体调度 / 渲染 / 胜负流程
import { GAME_CONFIG } from '../../config/game.config.js';
import { LEVELS, BOSS } from '../../config/levels.js';
import { Sprites } from '../art/sprites.js';
import { FX } from '../art/fx.js';
import { BackgroundFX } from '../art/background.js';
import { Audio } from '../core/audio.js';
import { SDK } from '../sdk/sdk.js';
import { Input } from './input.js';
import { Player } from './player.js';
import { Enemy } from './enemies.js';
import { Boss } from './boss.js';
import { WaveManager } from './waves.js';
import { HazardManager } from './hazard.js';
import { Tutorial } from './tutorial.js';
import { UI } from '../ui/ui.js';

const V = GAME_CONFIG.view;

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.scale = Math.min(window.devicePixelRatio || 1, 2);
    this.EnemyClass = Enemy;     // 供 WaveManager / Boss 动态创建
    this.player = new Player();
    this.enemies = [];
    this.bullets = [];
    this.acids = [];             // 敌方酸液弹
    this.pickups = [];
    this.boss = null;
    this.bg = 'bg_stage1';
    this.bgImg = null;
    this.bgfx = new BackgroundFX();
    this.state = 'menu';         // menu | playing | paused | over | victory
    this.shakeT = 0; this.shakeMag = 0;
    this.combo = 1; this.comboT = 0;
    this.firstShotDone = false;
    this.time = 0;
    this.last = 0;
    this.fps = 0; this._fpsAcc = 0; this._fpsN = 0;

    this.tutorial = new Tutorial();
    this.waves = new WaveManager(this);
    this.hazards = new HazardManager(this);   // 关卡场地机关（毒液池 / 蒸汽 / 迷雾）
    this.hurtFlash = 0;
    this.ui = new UI(this);
    Input.attach(canvas);
    this.fit(); window.addEventListener('resize', () => this.fit());
  }

  fit() {
    const dpr = this.scale;
    this.canvas.width = V.width * dpr;
    this.canvas.height = V.height * dpr;
    // CSS 等比适配窗口（letterbox）
    const ww = window.innerWidth, wh = window.innerHeight;
    const r = Math.min(ww / V.width, wh / V.height);
    this.canvas.style.width = (V.width * r) + 'px';
    this.canvas.style.height = (V.height * r) + 'px';
  }

  // ——— 对外给管理器的接口 ———
  setBackground(name) { this.bg = name; this.bgImg = Sprites.get(name); this.bgfx.setStage(name); }
  playBgm(name) { Audio.playBgm(name); }
  shake(mag, t) { this.shakeMag = Math.max(this.shakeMag, mag); this.shakeT = Math.max(this.shakeT, t); }
  addEnemy(e) { this.enemies.push(e); }
  spawnBoss() { this.boss = new Boss(this); }
  announceBoss() { this.ui.showBanner(SDK.i18n.t('bossIncoming')); Audio.play('sfx_boss'); }

  spawnAcid(x, y, tx, ty, forcedAngle, dmg) {
    let a = forcedAngle;
    if (a == null) a = Math.atan2(ty - y, tx - x);
    const sp = 360;
    this.acids.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dmg: dmg || 12, life: 4, rot: a });
  }

  // heavy=true 表示重击（BOSS/机关），震屏与红光更明显
  onPlayerHit(heavy = false) {
    Audio.play('sfx_hurt');
    this.shake(heavy ? 13 : 8, heavy ? 0.35 : 0.25);
    this.hurtFlash = heavy ? 0.5 : 0.32;
    SDK.track('player_hit');
  }

  onStageClear() {
    Audio.play('sfx_ui');
    SDK.track('stage_clear', { level: this.waves.levelIndex + 1 });
  }
  onVictory() {
    this.state = 'victory';
    Audio.stopBgm(); Audio.play('sfx_victory');
    SDK.track('victory', { score: this.player.score });
    this.saveBest();
    this.ui.showResult(true, this.player.score, this.player.kills);
  }
  gameOver() {
    if (this.state !== 'playing') return;
    this.state = 'over';
    Audio.stopBgm(); Audio.play('sfx_gameover');
    SDK.track('game_over', { score: this.player.score });
    this.saveBest();
    this.ui.showResult(false, this.player.score, this.player.kills);
  }
  saveBest() {
    const best = SDK.storage.get('best', 0);
    if (this.player.score > best) { SDK.storage.set('best', this.player.score); this._newRecord = true; }
  }

  // ——— 开始一局 ———
  beginRun() {
    this.player = new Player();
    this.enemies.length = 0; this.bullets.length = 0;
    this.acids.length = 0; this.pickups.length = 0;
    this.boss = null; this.combo = 1; this.comboT = 0;
    this.firstShotDone = false; this._newRecord = false;
    this._pendingStartWaves = false;
    this.hurtFlash = 0;
    FX.clear();
    this.state = 'playing';
    Audio.setMuted(this.ui.muted);
    this.ui.hideStageCard();
    this.ui.onRunStart();
    // 先布置首关场景（背景/音乐/HUD 进度）并清空上一局机关，但暂不刷怪
    this.waves.prepare(0);
    this.hazards.reset();
    this.setBackground(LEVELS[0].bg);
    this.playBgm(LEVELS[0].bgm);
    if (this.tutorial.shouldAutoStart()) {
      this.tutorial.start();
      this._pendingStartWaves = true;   // 引导结束后再放开场卡、真正开始刷怪
    } else {
      this.waves.startLevel(0);
    }
    SDK.track('game_start');
  }

  pause() { if (this.state === 'playing') { this.state = 'paused'; Audio.stopBgm(); this.ui.showPause(); } }
  resume() { if (this.state === 'paused') { this.state = 'playing'; this.ui.hidePause(); this.waves.level && Audio.playBgm(this.waves.level.bgm); } }
  toMenu() {
    this.state = 'menu';
    Audio.stopBgm();
    this.tutorial.active = false;
    this.ui.showTitle();
    SDK.track('to_menu');
  }

  // ——— 主循环 ———
  start() {
    const loop = (ts) => {
      // 先排下一帧：即使本帧逻辑抛异常，主循环也不会中断（避免一次报错就整机卡死）
      requestAnimationFrame(loop);
      const dt = Math.min(0.05, (ts - this.last) / 1000 || 0);
      this.last = ts; this.time += dt;
      // FPS
      this._fpsAcc += dt; this._fpsN++;
      if (this._fpsAcc >= 0.5) { this.fps = Math.round(this._fpsN / this._fpsAcc); this._fpsAcc = 0; this._fpsN = 0; }
      try {
        if (this.state === 'playing') this.update(dt);
        this.render();
      } catch (e) {
        this._errCount = (this._errCount || 0) + 1;
        if (this._errCount <= 5) console.error('[game] frame error', e);
      }
    };
    requestAnimationFrame(loop);
  }

  update(dt) {
    if (Input.consumePause()) { this.pause(); return; }
    if (this.hurtFlash > 0) this.hurtFlash -= dt;
    this.player.update(dt, Input);

    // 引导结束后：放第一关开场卡并正式开局
    if (this._pendingStartWaves && !this.tutorial.active) {
      this._pendingStartWaves = false;
      this.waves.startLevel(0);
    }
    this.waves.update(dt);   // 内部处理关卡开场卡 / 通关卡倒计时
    // combat=false：新手引导与关卡卡片演出期间，战斗、机关伤害全部冻结
    const combat = !this.tutorial.active && !this.waves.cinematic;
    this.hazards.update(dt, combat);   // 关卡机关（毒液池 / 蒸汽喷口 / 迷雾）
    this.bgfx.update(dt);   // 动态背景推进（视差 + 粒子）

    // 开火 / 空仓自动换弹（关卡卡片演出期间不接受开火）
    if (!this.waves.cinematic && Input.isShooting()) {
      if (this.player.canFire()) this.fire();
      else if (this.player.ammo === 0 && !this.player.reloading) this.player.startReload();
    }

    // 子弹
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      let hit = false;
      // 命中敌人
      for (const e of this.enemies) {
        if (this.circleHit(b.x, b.y, 10, e.x, e.y - e.h / 2, e.h * 0.4)) {
          FX.blood(b.x, b.y, e.h / 150);
          if (e.takeDamage(b.dmg)) this.killEnemy(e);
          hit = true; break;
        }
      }
      // 命中 BOSS
      if (!hit && this.boss && this.boss.alive && this.circleHit(b.x, b.y, 10, this.boss.x, this.boss.y - this.boss.h / 2, this.boss.h * 0.45)) {
        FX.blood(b.x, b.y, 1.5); this.boss.takeDamage(b.dmg); hit = true;
      }
      // 出界判定放宽到屏幕外 160px：让刚入场的敌人也能被打中
      if (hit || b.life <= 0 || b.x < -160 || b.x > V.width + 160 || b.y < -60 || b.y > V.height + 60) this.bullets.splice(i, 1);
    }

    // 敌人（引导/关卡卡片期间冻结，不进攻）
    if (combat) {
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (e.dead) { this.enemies.splice(i, 1); continue; }
        e.update(dt, this);
        // 兜底清理：只有真的飘到很远（超出入场区）才移除。
        // 注意阈值必须小于"左侧入场点 x=-70"，否则从左边管道刷出来的怪会被瞬间删掉。
        if (e.x < -120 || e.x > V.width + 220) this.enemies.splice(i, 1);
      }
    }

    // BOSS 本体更新（此前遗漏：boss 只被绘制、从不 update，
    // 导致尸王永远停在屏幕外 x=V.width+220，既不出招也打不到，最终关必然永久卡住）
    if (combat && this.boss && this.boss.alive) this.boss.update(dt);

    // BOSS 贴身碰撞伤害（站桩硬吃尸王会掉血）
    if (combat && this.boss && this.boss.alive && this.boss.state !== 'approach'
        && Math.abs(this.player.x - this.boss.x) < this.boss.h * 0.32) {
      if (this.player.hurt(BOSS.contactDamage)) this.onPlayerHit(true);
    }

    // 敌方酸液弹（引导期间不生成，这里也冻结）
    if (combat) {
      for (let i = this.acids.length - 1; i >= 0; i--) {
        const a = this.acids[i];
        a.x += a.vx * dt; a.y += a.vy * dt; a.life -= dt;
        a.vy += 120 * dt; // 轻微重力
        const px = this.player.x, py = this.player.y - this.player.h / 2;
        if (Math.abs(a.x - px) < 26 && Math.abs(a.y - py) < 40) {
          if (this.player.hurt(a.dmg)) this.onPlayerHit();
          FX.explosion(a.x, a.y, 0.7); this.acids.splice(i, 1); continue;
        }
        if (a.life <= 0 || a.y > V.height + 40) this.acids.splice(i, 1);
      }
    }

    // 补给（全屏吸附，自动飞向玩家并拾取）—— 关卡演出期间冻结
    const magnetR = Math.max(GAME_CONFIG.combat.pickupMagnetRange, V.width);
    for (let i = combat ? this.pickups.length - 1 : -1; i >= 0; i--) {
      const p = this.pickups[i];
      p.life -= dt; p.bob += dt * 4;
      const dx = this.player.x - p.x, dy = (this.player.y - 30) - p.y;
      const d = Math.hypot(dx, dy) || 0.001;
      if (d < magnetR) {
        const step = Math.min(d, 900 * dt);   // 恒定速度飞向玩家（手感更跟手）
        p.x += dx / d * step; p.y += dy / d * step;
      }
      if (d < 36) { this.collectPickup(p); this.pickups.splice(i, 1); continue; }
      if (p.life <= 0) this.pickups.splice(i, 1);
    }

    // 连击窗口
    if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 1; }

    // 震屏衰减
    if (this.shakeT > 0) { this.shakeT -= dt; if (this.shakeT <= 0) this.shakeMag = 0; }

    // 玩家死亡
    if (combat && !this.player.alive) this.gameOver();

    FX.update(dt);
  }

  fire() {
    this.player.fire();
    this.firstShotDone = true;
    const m0 = this.player.getMuzzle();
    let a;
    const aim = Input.aimPoint();
    if (aim) {
      a = Math.atan2(aim.y - m0.y, aim.x - m0.x);   // 鼠标 / 触摸：朝指针方向自由射击
    } else {
      // 键盘：aimAngle 为仰角，结合朝向得到世界发射角
      const ae = this.player.aimAngle, f = this.player.facing;
      a = Math.atan2(Math.sin(ae), f * Math.cos(ae));
    }
    if (!isFinite(a)) a = 0;
    this.player.setAimFromWorld(a);          // 同步 facing/aimAngle，避免枪口与弹道不一致
    const m = this.player.getMuzzle();       // 用更新后的真实枪口出弹
    const sp = GAME_CONFIG.player.bulletSpeed;
    this.bullets.push({ x: m.x, y: m.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dmg: GAME_CONFIG.player.bulletDamage, life: 1.2, rot: a });
    FX.muzzle(m.x + Math.cos(a) * 16, m.y + Math.sin(a) * 16, a, this.player.h / 150);
    Audio.play('sfx_shoot', { rate: 0.9 + Math.random() * 0.2 });
    SDK.track('shoot');
  }

  killEnemy(e) {
    FX.explosion(e.x, e.y - e.h / 2, e.h / 150);
    Audio.play('sfx_explosion', { volume: 0.5 });
    // 连击与计分
    this.comboT = GAME_CONFIG.combat.comboWindowMs / 1000;
    this.combo = Math.min(GAME_CONFIG.combat.comboMax, this.combo + GAME_CONFIG.combat.comboStep);
    const sc = Math.round(e.score * this.combo);
    this.player.score += sc; this.player.kills++;
    FX.text(e.x, e.y - e.h, '+' + sc, this.combo > 1.3 ? '#ffd23f' : '#fff', 20 + Math.min(14, this.combo * 4));
    // 掉落
    const c = e.cfg;
    if (Math.random() < c.dropAmmo) this.pickups.push(this.makePickup(e.x, e.y, 'ammo'));
    else if (Math.random() < c.dropHealth) this.pickups.push(this.makePickup(e.x, e.y, 'health'));
    SDK.track('kill', { type: e.type });
  }

  makePickup(x, y, type) {
    return { x, y: y - 20, type, life: GAME_CONFIG.combat.pickupLifeMs / 1000, bob: Math.random() * 6.28 };
  }
  collectPickup(p) {
    Audio.play('sfx_pickup');
    if (p.type === 'ammo') { this.player.reserve += 50; FX.text(this.player.x, this.player.y - this.player.h, '+AMMO', '#ffd23f'); }
    else { this.player.hp = Math.min(this.player.maxHp, this.player.hp + 35); FX.text(this.player.x, this.player.y - this.player.h, '+HP', '#9be564'); }
  }

  circleHit(cx, cy, cr, ex, ey, er) {
    // 近似矩形/圆碰撞
    return Math.abs(cx - ex) < er + cr && Math.abs(cy - ey) < er * 1.1 + cr;
  }

  // ——— 渲染 ———
  render() {
    const ctx = this.ctx;
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    ctx.clearRect(0, 0, V.width, V.height);
    this.drawBackground(ctx);
    // 世界（含震屏）
    ctx.save();
    if (this.shakeT > 0) { const m = this.shakeMag * (this.shakeT); ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m); }
    this.hazards.drawBack(ctx);          // 场地机关地面层（毒液池 / 蒸汽阀）
    for (const p of this.pickups) this.drawPickup(ctx, p);
    for (const e of this.enemies) e.draw(ctx);
    if (this.boss) this.boss.draw(ctx);
    if (this.state !== 'menu') this.player.draw(ctx);
    for (const b of this.bullets) this.drawBullet(ctx, b);
    for (const a of this.acids) this.drawAcid(ctx, a);
    this.hazards.drawFront(ctx);         // 机关前景层（蒸汽柱等）
    FX.draw(ctx);
    ctx.restore();
    // 关卡迷雾（森林）/ 受击红晕
    if (this.state !== 'menu') this.hazards.drawFog(ctx, this.player);
    this.drawHurt(ctx);
    // 前景动态粒子（雨/近处火星），增加纵深
    this.bgfx.drawFront(ctx);
    // 射击方向准星指示（柔光，可见当前可调方向）
    this.drawAim(ctx);
    // 实时提示（不随震屏）
    if (this.state === 'playing') this.drawHints(ctx);
    // HUD
    if (this.state !== 'menu') this.drawHUD(ctx);
    // UI 层每帧刷新（教学/换弹提示）
    this.ui.update();
  }

  drawBackground(ctx) {
    // 动态背景：基础图视差滚动 + 分层柔光雾气 + 氛围粒子（在实体之下）
    this.bgfx.drawBack(ctx);
    // 地面阴影带
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fillRect(0, V.groundY + 6, V.width, V.height - V.groundY);
    // 场景补光：轻微提亮中下区域（角色活动区），让暗背景中的角色凸显（中性光，不染色）
    const lg = ctx.createRadialGradient(V.width / 2, V.height * 0.72, 0, V.width / 2, V.height * 0.72, V.height * 0.95);
    lg.addColorStop(0, 'rgba(120,140,170,0.20)');
    lg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = lg; ctx.fillRect(0, 0, V.width, V.height); ctx.restore();
    // 暗角（仅轻微，避免压暗角色）
    const g = ctx.createRadialGradient(V.width / 2, V.height * 0.46, V.height * 0.45, V.width / 2, V.height * 0.5, V.height * 0.95);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, V.width, V.height);
    // 氛围粒子（实体之前）
    this.bgfx.drawMid(ctx);
  }

  drawBullet(ctx, b) {
    const im = Sprites.get('bullet'); if (!im) return;
    const sz = 16;
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot);
    ctx.drawImage(im, -sz / 2, -sz / 2, sz, sz);
    ctx.restore();
  }
  drawAcid(ctx, a) {
    const im = Sprites.get('acid_spit'); if (!im) return;
    const sz = 26;
    ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.rot);
    ctx.drawImage(im, -sz / 2, -sz / 2, sz, sz);
    ctx.restore();
  }
  drawPickup(ctx, p) {
    const name = p.type === 'ammo' ? 'pickup_ammo' : 'pickup_health';
    const im = Sprites.get(name); if (!im) return;
    const yy = p.y + Math.sin(p.bob) * 6;
    const s = 0.92 + 0.06 * Math.sin(p.bob * 2);
    const sz = 56 * s;
    ctx.save(); ctx.translate(p.x, yy);
    // 光圈
    ctx.globalAlpha = 0.25; ctx.fillStyle = p.type === 'ammo' ? '#ffd23f' : '#9be564';
    ctx.beginPath(); ctx.arc(0, 0, 40, 0, 6.28); ctx.fill(); ctx.globalAlpha = 1;
    ctx.drawImage(im, -sz / 2, -sz / 2, sz, sz);
    ctx.restore();
  }

  drawAim(ctx) {
    if (this.state !== 'playing') return;
    const m = this.player.getMuzzle();
    const ae = this.player.aimAngle, f = this.player.facing;
    const a = Math.atan2(Math.sin(ae), f * Math.cos(ae));   // 仰角+朝向 → 世界角
    if (!isFinite(a) || !isFinite(m.x) || !isFinite(m.y)) return;
    const len = 132;
    const ex = m.x + Math.cos(a) * len, ey = m.y + Math.sin(a) * len;
    ctx.save();
    ctx.globalAlpha = 0.55;
    const g = ctx.createRadialGradient(ex, ey, 0, ex, ey, 15);
    g.addColorStop(0, 'rgba(255,210,63,0.9)'); g.addColorStop(1, 'rgba(255,210,63,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ex, ey, 15, 0, 6.28); ctx.fill();
    const mg = ctx.createLinearGradient(m.x, m.y, ex, ey);
    mg.addColorStop(0, 'rgba(255,210,63,0)'); mg.addColorStop(1, 'rgba(255,210,63,0.35)');
    ctx.strokeStyle = mg; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.restore();
  }

  // 受击红晕：屏幕四周泛红，强化被机关 / BOSS 打中的反馈
  drawHurt(ctx) {
    if (this.hurtFlash <= 0) return;
    const a = Math.min(0.5, this.hurtFlash * 1.1);
    const g = ctx.createRadialGradient(V.width / 2, V.height / 2, V.height * 0.3, V.width / 2, V.height / 2, V.height * 0.95);
    g.addColorStop(0, 'rgba(255,20,20,0)');
    g.addColorStop(1, `rgba(255,20,20,${a})`);
    ctx.save(); ctx.fillStyle = g; ctx.fillRect(0, 0, V.width, V.height); ctx.restore();
  }

  drawHints(ctx) {
    // 首次射击前：右侧循环点击提示
    if (!this.firstShotDone) {
      const t = (Math.sin(this.time * 4) + 1) / 2;
      const x = V.width - 180, y = V.height / 2 - 40 - t * 30;
      ctx.save(); ctx.globalAlpha = 0.5 + 0.4 * t;
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath(); ctx.arc(x, y, 26 + t * 8, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#10131a'; ctx.font = 'bold 30px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('TAP', x, y + 10);
      ctx.restore();
    }
    // 补给指向箭头
    for (const p of this.pickups) {
      const t = (Math.sin(this.time * 5) + 1) / 2;
      ctx.save(); ctx.globalAlpha = 0.4 + 0.4 * t;
      ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 4;
      const ax = p.x, ay = p.y - 60 - t * 8;
      ctx.beginPath(); ctx.moveTo(ax, ay + 18); ctx.lineTo(ax, ay); ctx.lineTo(ax - 10, ay + 10);
      ctx.moveTo(ax, ay); ctx.lineTo(ax + 10, ay + 10); ctx.stroke();
      ctx.restore();
    }
  }

  drawHUD(ctx) {
    const T = SDK.i18n.t.bind(SDK.i18n);
    const P = GAME_CONFIG.theme;
    ctx.save();
    ctx.textBaseline = 'middle';
    // 左上：生命
    const hx = 24, hy = 30;
    ctx.drawImage(Sprites.get('icon_heart'), hx, hy - 12, 24, 24);
    this.bar(ctx, hx + 32, hy - 10, 220, 18, this.player.hp / this.player.maxHp, '#ff3b30', '#7a1410');
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`${Math.ceil(this.player.hp)}/${this.player.maxHp}`, hx + 40, hy);

    // 中上：关卡 / 波次 / 得分 / 击杀
    ctx.textAlign = 'center';
    const pr = this.waves.progress();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 19px "Arial Black", sans-serif';
    let mid = `${T('level')} ${pr.level}/${pr.totalLevels}  ·  ${pr.stageName}  ·  ${T('wave')} ${pr.wave}/${pr.totalWaves}`;
    // 只有真正进入 BOSS 战才把 HUD 换成尸王标题（否则第 4 关前两波也会误显示）
    const inBoss = !!this.boss || this.waves.waveState === 'bossIntro' || this.waves.waveState === 'boss';
    if (pr.boss && inBoss) mid = `${T('boss')}  ·  ${pr.stageName}`;
    ctx.fillText(mid, V.width / 2, 26);
    ctx.font = 'bold 22px "Arial Black", sans-serif';
    ctx.fillText(`${T('score')}: ${this.player.score}`, V.width / 2, 52);
    ctx.font = '14px sans-serif'; ctx.fillStyle = '#9be564';
    ctx.fillText(`${T('kills')}: ${this.player.kills}   x${this.combo.toFixed(2)}`, V.width / 2, 74);

    // 右上：弹药 + 换弹
    const ax = V.width - 24;
    ctx.textAlign = 'right';
    ctx.drawImage(Sprites.get('icon_ammo'), ax - 150, 16, 22, 22);
    ctx.fillStyle = this.player.reloading ? '#ffd23f' : '#fff';
    ctx.font = 'bold 20px "Arial Black", sans-serif';
    const ammoTxt = this.player.reloading ? T('reloading') : `${this.player.ammo} / ${this.player.magSize}`;
    ctx.fillText(ammoTxt, ax - 4, 28);
    ctx.fillStyle = '#ccc'; ctx.font = '13px sans-serif';
    ctx.fillText(`RES ${this.player.reserve}`, ax - 4, 50);
    if (this.player.ammo === 0 && !this.player.reloading) {
      ctx.fillStyle = '#ff3b30'; ctx.font = 'bold 15px sans-serif';
      ctx.fillText(T('lowAmmo'), ax - 4, 70);
    }

    // BOSS 血条
    if (this.boss && this.boss.alive) {
      const bw = V.width * 0.6, bx = (V.width - bw) / 2, by = 92;
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; this.rrect(ctx, bx - 3, by - 3, bw + 6, 20, 6); ctx.fill();
      this.bar(ctx, bx, by, bw, 14, this.boss.hp / this.boss.maxHp, '#ff5a1f', '#5a1a08');
      ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(T('boss'), V.width / 2, by - 14);
    }
    ctx.restore();
  }

  bar(ctx, x, y, w, h, ratio, color, back) {
    ratio = Math.max(0, Math.min(1, ratio));
    ctx.fillStyle = back; this.rrect(ctx, x, y, w, h, h / 2); ctx.fill();
    const g = ctx.createLinearGradient(x, y, x + w, y);
    g.addColorStop(0, color); g.addColorStop(1, '#ffd23f');
    ctx.fillStyle = g; this.rrect(ctx, x, y, w * ratio, h, h / 2); ctx.fill();
  }
  rrect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
}
