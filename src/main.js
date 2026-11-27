// src/main.js — 启动流程：加载资源 → 域名校验 → 加载动画 → 标题 → 主循环
import { SDK } from './sdk/sdk.js';
import { Sprites } from './art/sprites.js';
import { Audio } from './core/audio.js';
import { Game } from './game/game.js';

const AUDIO_LIST = [
  'sfx_shoot', 'sfx_hit', 'sfx_explosion', 'sfx_reload', 'sfx_ui',
  'sfx_hurt', 'sfx_pickup', 'sfx_boss', 'sfx_victory', 'sfx_gameover',
  'bgm_stage1', 'bgm_stage2', 'bgm_stage3', 'bgm_stage4', 'bgm_boss',
].map((n) => [n, (window.ASSET_BASE || 'assets') + '/audio/' + n + '.wav']);

async function boot() {
  SDK.init();
  const canvas = document.getElementById('game');
  const game = new Game(canvas);
  window.__ZB = game; // 调试/自动化测试句柄
  game.ui.setProgress(0.05);

  // 域名授权校验
  SDK.checkDomain();

  try { await Sprites.loadAll(); } catch (e) { console.warn('sprites', e); }
  game.ui.setProgress(0.6);

  try { await Audio.loadAll(AUDIO_LIST); } catch (e) { console.warn('audio', e); }
  game.ui.setProgress(0.92);

  // 等待一帧确保 UI 就绪
  await new Promise((r) => requestAnimationFrame(r));
  game.ui.setProgress(1);
  SDK.track('load_complete');

  setTimeout(() => {
    game.ui.hideLoading();
    game.ui.showTitle();
    game.start();
  }, 500);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
