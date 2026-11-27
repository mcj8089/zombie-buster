// src/ui/ui.js — DOM 界面层：加载动画 / 首页 / 暂停 / 结算 / 分享面板 / 教学 / 触控
import { SDK } from '../sdk/sdk.js';
import { I18n } from '../core/i18n.js';
import { Audio } from '../core/audio.js';
import { Sprites } from '../art/sprites.js';

const B = () => (window.ASSET_BASE || 'assets') + '/images/';

export class UI {
  constructor(game) {
    this.game = game;
    this.muted = SDK.storage.get('muted', false);
    this.isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    this.build();
    this.bind();
  }

  build() {
    const root = document.createElement('div');
    root.id = 'zb-ui';
    root.innerHTML = `
      <div id="zb-loading" class="zb-overlay zb-loading">
        <div class="zb-load-card">
          <div class="zb-load-logo"><img id="zb-load-icon" alt=""></div>
          <div class="zb-load-site">pipygames.com</div>
          <div class="zb-load-warn" id="zb-load-warn">Healthy gaming reminder</div>
          <div class="zb-load-bar"><div class="zb-load-fill" id="zb-load-fill"></div></div>
          <div class="zb-load-pct" id="zb-load-pct">0%</div>
        </div>
      </div>

      <div id="zb-title" class="zb-overlay zb-title hidden">
        <div class="zb-title-bg"></div>
        <div class="zb-title-card">
          <img class="zb-title-icon" id="zb-title-icon" alt="">
          <h1 class="zb-title-name" id="zb-title-name">ZOMBIE BUSTER</h1>
          <p class="zb-title-sub" id="zb-title-sub">Crush the undead horde</p>
          <div class="zb-btn-row">
            <button class="zb-btn zb-btn-primary" id="zb-play">PLAY</button>
          </div>
          <div class="zb-btn-row zb-btn-row-sm">
            <button class="zb-btn zb-btn-ghost" id="zb-share">SHARE</button>
            <button class="zb-btn zb-btn-ghost" id="zb-settings">SETTINGS</button>
          </div>
          <div class="zb-title-site">pipygames.com</div>
        </div>
      </div>

      <div id="zb-pause" class="zb-overlay zb-pause hidden">
        <div class="zb-panel">
          <h2 id="zb-pause-h">PAUSED</h2>
          <button class="zb-btn zb-btn-primary" id="zb-resume">RESUME</button>
          <button class="zb-btn zb-btn-ghost" id="zb-replay">Replay Tutorial</button>
          <button class="zb-btn zb-btn-ghost" id="zb-tomenu">MAIN MENU</button>
        </div>
      </div>

      <div id="zb-result" class="zb-overlay zb-result hidden">
        <div class="zb-panel">
          <h2 id="zb-result-h">GAME OVER</h2>
          <div class="zb-result-stats">
            <div><span id="zb-r-score">0</span><label>SCORE</label></div>
            <div><span id="zb-r-kills">0</span><label>KILLS</label></div>
            <div><span id="zb-r-best">0</span><label>BEST</label></div>
          </div>
          <div class="zb-btn-row">
            <button class="zb-btn zb-btn-primary" id="zb-retry">RETRY</button>
          </div>
          <div class="zb-btn-row zb-btn-row-sm">
            <button class="zb-btn zb-btn-ghost" id="zb-share2">SHARE</button>
            <button class="zb-btn zb-btn-ghost" id="zb-menu2">MAIN MENU</button>
          </div>
        </div>
      </div>

      <div id="zb-share" class="zb-overlay zb-share hidden">
        <div class="zb-panel zb-panel-wide">
          <h2 id="zb-share-h">SHARE</h2>
          <input class="zb-input" id="zb-nick" placeholder="Nickname (optional)">
          <div class="zb-share-grid" id="zb-share-grid"></div>
          <div class="zb-share-card hidden" id="zb-share-card">
            <img id="zb-card-img" alt="share card">
            <a id="zb-card-dl" class="zb-btn zb-btn-ghost" download="zombie-buster.png">Download Card</a>
          </div>
          <button class="zb-btn zb-btn-ghost zb-mt" id="zb-copy">Copy Link</button>
          <button class="zb-btn zb-btn-ghost zb-mt" id="zb-share-close">CLOSE</button>
        </div>
      </div>

      <div id="zb-tut" class="zb-overlay zb-tut hidden">
        <div class="zb-tut-bubble">
          <div class="zb-tut-step" id="zb-tut-step">1/4</div>
          <h3 id="zb-tut-title">MOVE</h3>
          <p id="zb-tut-text">...</p>
          <div class="zb-btn-row zb-btn-row-sm">
            <button class="zb-btn zb-btn-ghost" id="zb-tut-skip">SKIP</button>
            <button class="zb-btn zb-btn-primary" id="zb-tut-next">NEXT</button>
          </div>
        </div>
        <div class="zb-tut-hand" id="zb-tut-hand">
          <svg viewBox="0 0 64 64" width="64" height="64"><g fill="#ffd23f" stroke="#10131a" stroke-width="3">
            <path d="M22 34V18a5 5 0 0 1 10 0v12l3-2a5 5 0 0 1 7 5l1 14a10 10 0 0 1-10 11h-6a10 10 0 0 1-9-6L11 44a5 5 0 0 1 8-6l3 4z"/></g></svg>
        </div>
      </div>

      <!-- 关卡开场 / 通关卡片：关卡之间不再"瞬间切换" -->
      <div id="zb-stage" class="zb-overlay zb-stage hidden">
        <div class="zb-stage-card">
          <div class="zb-stage-kicker" id="zb-stage-kicker">STAGE 1</div>
          <h2 class="zb-stage-name" id="zb-stage-name">RUINED CITY</h2>
          <p class="zb-stage-desc" id="zb-stage-desc"></p>
          <div class="zb-stage-stats hidden" id="zb-stage-stats"></div>
          <div class="zb-stage-hint" id="zb-stage-hint"></div>
          <div class="zb-stage-bar"><i id="zb-stage-fill"></i></div>
          <div class="zb-stage-tap" id="zb-stage-tap"></div>
        </div>
      </div>

      <div id="zb-touch" class="zb-touch hidden">
        <div class="zb-touch-left">
          <button class="zb-tbtn" id="zb-left">◀</button>
          <button class="zb-tbtn" id="zb-right">▶</button>
        </div>
        <div class="zb-touch-right">
          <button class="zb-tbtn zb-tbtn-reload" id="zb-reload">R</button>
          <button class="zb-tbtn zb-tbtn-fire" id="zb-fire">FIRE</button>
        </div>
      </div>

      <div id="zb-banner" class="zb-banner hidden"></div>
    `;
    document.body.appendChild(root);
    this.el = {
      loading: root.querySelector('#zb-loading'),
      loadFill: root.querySelector('#zb-load-fill'),
      loadPct: root.querySelector('#zb-load-pct'),
      loadWarn: root.querySelector('#zb-load-warn'),
      loadIcon: root.querySelector('#zb-load-icon'),
      title: root.querySelector('#zb-title'),
      titleName: root.querySelector('#zb-title-name'),
      titleSub: root.querySelector('#zb-title-sub'),
      titleIcon: root.querySelector('#zb-title-icon'),
      pause: root.querySelector('#zb-pause'),
      result: root.querySelector('#zb-result'),
      resultH: root.querySelector('#zb-result-h'),
      rScore: root.querySelector('#zb-r-score'),
      rKills: root.querySelector('#zb-r-kills'),
      rBest: root.querySelector('#zb-r-best'),
      share: root.querySelector('#zb-share'),
      shareGrid: root.querySelector('#zb-share-grid'),
      shareCard: root.querySelector('#zb-share-card'),
      cardImg: root.querySelector('#zb-card-img'),
      cardDl: root.querySelector('#zb-card-dl'),
      nick: root.querySelector('#zb-nick'),
      tut: root.querySelector('#zb-tut'),
      tutStep: root.querySelector('#zb-tut-step'),
      tutTitle: root.querySelector('#zb-tut-title'),
      tutText: root.querySelector('#zb-tut-text'),
      tutHand: root.querySelector('#zb-tut-hand'),
      stage: root.querySelector('#zb-stage'),
      stageKicker: root.querySelector('#zb-stage-kicker'),
      stageName: root.querySelector('#zb-stage-name'),
      stageDesc: root.querySelector('#zb-stage-desc'),
      stageStats: root.querySelector('#zb-stage-stats'),
      stageHint: root.querySelector('#zb-stage-hint'),
      stageFill: root.querySelector('#zb-stage-fill'),
      stageTap: root.querySelector('#zb-stage-tap'),
      touch: root.querySelector('#zb-touch'),
      banner: root.querySelector('#zb-banner'),
    };
    this.el.loadIcon.src = B() + 'gameicon.png';
    this.el.titleIcon.src = B() + 'gameicon.png';
    this.refreshLang();
  }

  refreshLang() {
    const T = I18n.t.bind(I18n);
    this.el.titleName.textContent = T('title');
    this.el.titleSub.textContent = T('subtitle');
    this.el.loadWarn.textContent = T('healthWarning');
    this.setText('#zb-play', T('play'));
    this.setText('#zb-share', T('share'));
    this.setText('#zb-settings', T('settings'));
    this.setText('#zb-resume', T('resume'));
    this.setText('#zb-replay', T('replayTutorial'));
    this.setText('#zb-tomenu', T('backToMenu'));
    this.setText('#zb-retry', T('retry'));
    this.setText('#zb-share2', T('share'));
    this.setText('#zb-menu2', T('backToMenu'));
    this.setText('#zb-share-h', T('share'));
    this.setText('#zb-share-close', T('close'));
    this.setText('#zb-copy', T('copyLink'));
    this.setText('#zb-tut-skip', T('skip'));
    this.setText('#zb-tut-next', T('next'));
    document.documentElement.lang = I18n.lang;
  }
  setText(sel, t) { const e = document.querySelector(sel); if (e) e.textContent = t; }

  bind() {
    const g = this.game, T = I18n.t.bind(I18n);
    document.querySelector('#zb-play').onclick = () => { SDK.track('click_play'); g.beginRun(); };
    document.querySelector('#zb-share').onclick = () => this.openShare();
    document.querySelector('#zb-settings').onclick = () => this.openSettings();
    document.querySelector('#zb-resume').onclick = () => g.resume();
    document.querySelector('#zb-replay').onclick = () => { g.resume(); g.tutorial.replay(); };
    document.querySelector('#zb-tomenu').onclick = () => g.toMenu();
    document.querySelector('#zb-retry').onclick = () => g.beginRun();
    document.querySelector('#zb-share2').onclick = () => this.openShare();
    document.querySelector('#zb-menu2').onclick = () => g.toMenu();
    document.querySelector('#zb-share-close').onclick = () => this.el.share.classList.add('hidden');
    document.querySelector('#zb-copy').onclick = async () => { await SDK.copyLink(); this.toast(T('copyLink') + ' ✓'); };
    document.querySelector('#zb-tut-skip').onclick = () => g.tutorial.skip();
    document.querySelector('#zb-tut-next').onclick = () => { g.tutorial.next(); this.renderTut(); };
    // 关卡卡片：点击/触摸立即继续
    this.el.stage.addEventListener('pointerdown', (ev) => { ev.preventDefault(); g.waves.skipCinematic(); });

    // 触控按钮
    const bindHold = (id, on, off) => {
      const e = document.querySelector(id);
      const down = (ev) => { ev.preventDefault(); on(); };
      const up = (ev) => { ev.preventDefault(); if (off) off(); };
      e.addEventListener('pointerdown', down); e.addEventListener('pointerup', up);
      e.addEventListener('pointerleave', up); e.addEventListener('pointercancel', up);
    };
    bindHold('#zb-left', () => Input_touch('left', true), () => Input_touch('left', false));
    bindHold('#zb-right', () => Input_touch('right', true), () => Input_touch('right', false));
    bindHold('#zb-fire', () => Input_touch('shoot', true), () => Input_touch('shoot', false));
    bindHold('#zb-reload', () => Input_touch('reload', true));
  }

  openSettings() {
    const T = I18n.t.bind(I18n);
    this.muted = !this.muted; SDK.storage.set('muted', this.muted);
    Audio.setMuted(this.muted);
    this.toast((this.muted ? '🔇 ' : '🔊 ') + T('mute') + ': ' + (this.muted ? 'OFF' : 'ON'));
  }

  onRunStart() {
    this.el.title.classList.add('hidden');
    this.el.result.classList.add('hidden');
    this.el.pause.classList.add('hidden');
    if (this.isTouch) this.el.touch.classList.remove('hidden');
    Audio.setMuted(this.muted);
  }

  setProgress(p) {
    const v = Math.round(p * 100);
    this.el.loadFill.style.width = v + '%';
    this.el.loadPct.textContent = v + '%';
  }
  hideLoading() { this.el.loading.classList.add('hidden'); }
  showTitle() {
    this.el.title.classList.remove('hidden');
    this.el.result.classList.add('hidden');
    this.el.pause.classList.add('hidden');
    this.el.touch.classList.add('hidden');
    this.refreshLang();
  }

  showPause() { this.el.pause.classList.remove('hidden'); this.setText('#zb-pause-h', I18n.t('pause')); }
  hidePause() { this.el.pause.classList.add('hidden'); }

  showResult(win, score, kills) {
    this.setText('#zb-result-h', I18n.t(win ? 'victory' : 'gameOver'));
    this.el.resultH.style.color = win ? '#9be564' : '#ff3b30';
    this.el.rScore.textContent = score;
    this.el.rKills.textContent = kills;
    this.el.rBest.textContent = SDK.storage.get('best', 0);
    this.el.result.classList.remove('hidden');
    this.el.touch.classList.add('hidden');
  }

  showBanner(text) {
    const b = this.el.banner;
    b.textContent = text; b.classList.remove('hidden');
    b.classList.add('show');
    clearTimeout(this._bt);
    this._bt = setTimeout(() => { b.classList.remove('show'); setTimeout(() => b.classList.add('hidden'), 400); }, 1800);
  }

  // —— 关卡卡片：开场（STAGE N / 名称 / 简介 / 新威胁）与通关（本关战绩 + 下一关）——
  // data: { kind:'intro'|'clear', kicker, title, desc, hint, stats:[{label,value}], duration }
  showStageCard(data) {
    const e = this.el;
    e.stage.classList.toggle('is-clear', data.kind === 'clear');
    e.stageKicker.textContent = data.kicker || '';
    e.stageName.textContent = data.title || '';
    e.stageDesc.textContent = data.desc || '';
    e.stageDesc.classList.toggle('hidden', !data.desc);

    if (data.stats && data.stats.length) {
      e.stageStats.innerHTML = data.stats
        .map((s) => `<div><span>${s.value}</span><label>${s.label}</label></div>`)
        .join('');
      e.stageStats.classList.remove('hidden');
    } else {
      e.stageStats.innerHTML = '';
      e.stageStats.classList.add('hidden');
    }

    e.stageHint.textContent = data.hint || '';
    e.stageHint.classList.toggle('hidden', !data.hint);
    e.stageTap.textContent = I18n.t('tickContinue');

    // 倒计时进度条（长度 = duration）
    const dur = data.duration || 3.4;
    // 卡片出现时收掉普通 banner，避免两层文字叠在一起
    this.el.banner.classList.remove('show');
    e.stageFill.style.animation = 'none';
    void e.stageFill.offsetWidth;              // 强制重排以重启动画
    e.stageFill.style.animation = `zb-stage-fill ${dur}s linear forwards`;

    e.stage.classList.remove('hidden');
    e.stage.classList.remove('show');
    void e.stage.offsetWidth;
    e.stage.classList.add('show');
  }

  hideStageCard() {
    this.el.stage.classList.add('hidden');
    this.el.stage.classList.remove('show');
  }

  // 每帧刷新：教学步骤 + 换弹提示
  update() {
    const g = this.game;
    if (g.state === 'playing' && g.tutorial.active) { this.renderTut(); }
    else if (!g.tutorial.active && !this.el.tut.classList.contains('hidden')) { this.el.tut.classList.add('hidden'); }
    // 低弹药呼吸光环
    const rb = document.querySelector('#zb-reload');
    if (rb) rb.classList.toggle('zb-hint', g.player.ammo === 0 && !g.player.reloading && g.state === 'playing');
  }

  renderTut() {
    const s = this.game.tutorial.current();
    if (!s) { this.el.tut.classList.add('hidden'); return; }
    this.el.tut.classList.remove('hidden');
    this.el.tutStep.textContent = s.i + '/' + s.total;
    this.el.tutTitle.textContent = s.title;
    this.el.tutText.textContent = s.text;
    // 指针演示位置（按动作切换）
    const pos = { move: 'left', shoot: 'right', reload: 'reload', pickup: 'center' }[s.demo] || 'center';
    this.el.tutHand.dataset.pos = pos;
    this.setText('#zb-tut-next', this.game.tutorial.index >= this.game.tutorial.steps.length - 1 ? I18n.t('close') : I18n.t('next'));
  }

  async openShare() {
    const T = I18n.t.bind(I18n);
    this.el.share.classList.remove('hidden');
    this.el.shareGrid.innerHTML = '';
    for (const p of SDK.share.platforms) {
      const btn = document.createElement('button');
      btn.className = 'zb-share-btn';
      btn.style.background = p.color;
      btn.textContent = p.label;
      btn.onclick = () => this.onSharePlatform(p);
      this.el.shareGrid.appendChild(btn);
    }
    this.el.shareCard.classList.add('hidden');
  }

  async onSharePlatform(p) {
    const T = I18n.t.bind(I18n);
    const nick = this.el.nick.value.trim();
    SDK.track('share', { platform: p.id });
    // 移动端优先原生分享
    if (p.id === 'whatsapp' || p.id === 'telegram') {
      const r = SDK.shareOpen(p.id, nick);
    }
    if (p.special) {
      const dataUrl = await SDK.shareCard(this.game.canvas, nick);
      this.showCard(dataUrl);
      const home = { youtube: 'https://www.youtube.com', tiktok: 'https://www.tiktok.com', instagram: 'https://www.instagram.com' }[p.id];
      if (home) window.open(home, '_blank');
      await SDK.copyLink();
      this.toast(T('shareVia') + ' ' + p.label + ' — ' + T('copyLink') + ' ✓');
    } else {
      const r = SDK.shareOpen(p.id, nick);
      if (r === 'card') { const dataUrl = await SDK.shareCard(this.game.canvas, nick); this.showCard(dataUrl); }
      this.toast(T('shareVia') + ' ' + p.label);
    }
  }

  showCard(dataUrl) {
    this.el.cardImg.src = dataUrl;
    this.el.cardDl.href = dataUrl;
    this.el.shareCard.classList.remove('hidden');
  }

  toast(msg) {
    let t = document.querySelector('#zb-toast');
    if (!t) { t = document.createElement('div'); t.id = 'zb-toast'; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.remove('show'), 2200);
  }
}

// 触控标志写入 Input
import { Input } from '../game/input.js';
function Input_touch(kind, val) {
  if (kind === 'left') Input.touchLeft = val;
  else if (kind === 'right') Input.touchRight = val;
  else if (kind === 'shoot') Input.touchShoot = val;
  else if (kind === 'reload') Input.touchReload = val;
}
