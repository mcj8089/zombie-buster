// src/game/waves.js — 关卡/波次管理器：关卡开场卡、刷怪、波次推进、BOSS 触发、胜负判定
import { LEVELS } from '../../config/levels.js';
import { GAME_CONFIG } from '../../config/game.config.js';
import { I18n } from '../core/i18n.js';

const V = GAME_CONFIG.view;

// 关卡卡片停留时长（秒）：开场卡、通关卡
const INTRO_TIME = 3.6;
const CLEAR_TIME = 3.4;
// 波次看门狗：active 太久说明有怪卡住（例如停在画面外），先拽进来，再不行就清掉
const WATCH_DRAG = 26;
const WATCH_CLEAR = 45;

export class WaveManager {
  constructor(game) {
    this.game = game;
    this.levelIndex = 0;
    this.waveIndex = 0;
    this.waveState = 'idle';
    this.pending = [];
    this.activeT = 0;
    this.introT = 0;
    this.clearT = 0;
    this.bossTimer = 0;
    this.stageKills0 = 0;
    this.stageScore0 = 0;
  }

  // 是否处于"演出"状态（关卡卡片/关卡切换）：此时战斗暂停
  get cinematic() {
    return this.waveState === 'intro' || this.waveState === 'clear';
  }

  // 只布置关卡信息（供 HUD 显示、背景/音乐/机关），不刷怪也不放卡片。
  // 用于新手引导展示期间：此时游戏尚未真正开始，避免僵尸在引导中进攻。
  prepare(i = 0) {
    this.levelIndex = i;
    this.level = LEVELS[i];
    this.waveIndex = 0;
    this.waveState = 'idle';
    this.pending = [];
    this.activeT = 0;
  }

  startGame() { this.startLevel(0); }

  // 进入第 i 关：换场景 / 机关 / 音乐，然后放开场卡（intro=false 时直接开打）
  startLevel(i, { intro = true } = {}) {
    const lv = LEVELS[i];
    if (!lv) return;
    this.levelIndex = i;
    this.level = lv;
    this.waveIndex = 0;
    this.pending = [];
    this.activeT = 0;
    this.game.setBackground(lv.bg);
    this.game.playBgm(lv.bgm);
    this.game.hazards.setup(lv);
    this.stageKills0 = this.game.player ? this.game.player.kills : 0;
    this.stageScore0 = this.game.player ? this.game.player.score : 0;
    // 无论上一张卡片是否还在显示，进入新关卡都要先收掉（避免通关卡盖住新关卡画面）
    this.game.ui.hideStageCard();

    if (!intro) { this.startWave(0); return; }

    this.waveState = 'intro';
    this.introT = 0;
    const hazardHint = lv.hazard
      ? `${I18n.t('hazardTip')} · ${I18n.t(lv.hintKey)}`
      : `${I18n.t('newThreat')} · ${I18n.t(lv.hintKey)}`;
    this.game.ui.showStageCard({
      kind: 'intro',
      kicker: I18n.t('stageOf').replace('{n}', String(lv.id)),
      title: I18n.t(lv.nameKey),
      desc: I18n.t(lv.descKey),
      hint: hazardHint,
      duration: INTRO_TIME,
    });
  }

  // 卡片倒计时结束（或玩家点击跳过）后真正开打
  _endIntro() {
    this.game.ui.hideStageCard();
    this.startWave(0);
  }

  startWave(wi) {
    this.waveIndex = wi;
    const wave = this.level.waves[wi];
    this.pending = [];
    this.activeT = 0;
    if (!wave) { this.completeLevel(); return; }
    if (wave.boss) {
      this.waveState = 'bossIntro'; this.bossTimer = 0;
      this.game.announceBoss();
      return;
    }

    const sides = this.level.spawnSides || ['right'];
    for (const e of wave.entries) {
      const delay = (e.delay || 0) / 1000;
      const iv = (e.interval || 1000) / 1000;
      for (let k = 0; k < e.count; k++) {
        this.pending.push({
          type: e.type,
          elite: !!e.elite,
          side: sides.length > 1 ? (Math.random() < 0.5 ? 'left' : 'right') : sides[0],
          t: delay + k * iv,
        });
      }
    }
    // 关卡精英概率：按本波数量少量投放，避免满屏都是精英
    const chance = this.level.eliteChance || 0;
    if (chance > 0) {
      const maxElite = Math.min(2, Math.floor(this.pending.length * chance));
      let marked = this.pending.filter((p) => p.elite).length;
      const pool = this.pending.filter((p) => !p.elite && p.type !== 'walker');
      for (let i = 0; i < maxElite - marked && pool.length; i++) {
        pool.splice(Math.floor(Math.random() * pool.length), 1)[0].elite = true;
      }
    }
    this.pending.sort((a, b) => a.t - b.t);
    this.waveTimer = 0; this.waveState = 'spawning';
    this.game.ui.showBanner(`${I18n.t('wave')} ${wi + 1}/${this.level.waves.length}`);
  }

  update(dt) {
    const g = this.game;

    // —— 关卡演出：开场卡 / 通关卡 ——
    if (this.waveState === 'intro') {
      this.introT += dt;
      if (this.introT >= INTRO_TIME) this._endIntro();
      return;
    }
    if (this.waveState === 'clear') {
      this.clearT += dt;
      if (this.clearT >= CLEAR_TIME) {
        this.game.ui.hideStageCard();
        this.startLevel(this.levelIndex + 1);
      }
      return;
    }

    if (this.waveState === 'spawning') {
      this.waveTimer += dt;
      while (this.pending.length && this.pending[0].t <= this.waveTimer) {
        const it = this.pending.shift();
        this._spawn(it);
      }
      if (this.pending.length === 0) this.waveState = 'active';
    } else if (this.waveState === 'active') {
      this.activeT += dt;
      // 看门狗：防止极端情况（怪停在画面外）导致波次永远结束不了
      if (this.activeT > WATCH_DRAG && g.enemies.length) {
        for (const e of g.enemies) {
          if (e.x > V.width - 40) e.x = V.width - 90;         // 拽进画面
          else if (e.x < 40) e.x = 90;
        }
      }
      if (this.activeT > WATCH_CLEAR && g.enemies.length) {
        for (const e of g.enemies) { e.dead = true; e.alive = false; }
        console.warn('[waves] watchdog cleared unreachable enemies');
      }
      if (g.enemies.length === 0) this.advanceWave();
    } else if (this.waveState === 'bossIntro') {
      this.bossTimer += dt;
      if (this.bossTimer > 2.2) { g.spawnBoss(); this.waveState = 'boss'; }
    } else if (this.waveState === 'boss') {
      if (g.boss && g.boss.dead) { this.waveState = 'victory'; g.onVictory(); }
    }
  }

  // 生成一个怪物：左右两侧入场、关卡数值加成、精英标记
  _spawn(it) {
    const g = this.game;
    const x = it.side === 'left' ? -70 : V.width + 70;
    const e = new g.EnemyClass(it.type, x);
    e.side = it.side;
    e.applyLevelBuff(this.level.enemyBuff);
    if (it.elite) e.makeElite();
    g.addEnemy(e);
  }

  // 玩家点击卡片 → 立即跳过演出
  skipCinematic() {
    if (this.waveState === 'intro') this.introT = INTRO_TIME;
    else if (this.waveState === 'clear') this.clearT = CLEAR_TIME;
  }

  advanceWave() {
    const next = this.waveIndex + 1;
    if (next < this.level.waves.length) {
      this.startWave(next);
    } else if (this.level.boss) {
      // BOSS 波为最后一波，由 boss 状态决定胜负
    } else {
      this.completeLevel();
    }
  }

  completeLevel() {
    const next = this.levelIndex + 1;
    if (next < LEVELS.length) {
      const kills = Math.max(0, (this.game.player.kills || 0) - this.stageKills0);
      const score = Math.max(0, (this.game.player.score || 0) - this.stageScore0);
      const nx = LEVELS[next];
      this.waveState = 'clear';
      this.clearT = 0;
      this.game.onStageClear();
      this.game.ui.showStageCard({
        kind: 'clear',
        kicker: I18n.t('stageClear'),
        title: I18n.t(this.level.nameKey),
        stats: [
          { label: I18n.t('kills'), value: kills },
          { label: I18n.t('score'), value: score },
          { label: I18n.t('health'), value: `${Math.ceil(this.game.player.hp)}` },
        ],
        hint: `${I18n.t('nextStage')} · ${I18n.t('stageOf').replace('{n}', String(nx.id))} ${I18n.t(nx.nameKey)}`,
        duration: CLEAR_TIME,
      });
    } else {
      this.waveState = 'victory';
      this.game.onVictory();
    }
  }

  // 当前进度（用于 HUD）；对未初始化字段做兜底，避免出现 NaN
  progress() {
    const lv = this.level;
    const wave = (Number.isFinite(this.waveIndex) ? this.waveIndex : 0) + 1;
    return {
      level: (Number.isFinite(this.levelIndex) ? this.levelIndex : 0) + 1,
      totalLevels: LEVELS.length,
      stageName: lv ? I18n.t(lv.nameKey) : '',
      wave,
      totalWaves: lv && lv.waves ? lv.waves.length : 1,
      boss: !!(lv && lv.boss),
    };
  }
}
