// src/game/input.js — 输入管理：桌面键盘/鼠标 + 移动端触控（屏幕按钮由 ui.js 注入）
import { GAME_CONFIG } from '../../config/game.config.js';
const LV = GAME_CONFIG.view;
export const Input = {
  left: false, right: false, shoot: false,
  reloadEdge: false,
  aimUp: false, aimDown: false,           // 瞄准方向调节（W/S 或 ↑/↓）
  mouse: { x: 0, y: 0, down: false, active: false, t: 0 },
  // 触控标记（由 UI 按钮设置）
  touchLeft: false, touchRight: false, touchShoot: false, touchReload: false,
  pauseEdge: false,
  _canvas: null,

  attach(canvas) {
    this._canvas = canvas;
    const now = () => performance.now();
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === 'a' || k === 'arrowleft') this.left = true;
      if (k === 'd' || k === 'arrowright') this.right = true;
      if (k === ' ' || k === 'f') this.shoot = true;
      if (k === 'r') this.reloadEdge = true;
      if (k === 'p' || k === 'escape') this.pauseEdge = true;
      if (k === 'w' || k === 'arrowup') this.aimUp = true;
      if (k === 's' || k === 'arrowdown') this.aimDown = true;
    });
    window.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      if (k === 'a' || k === 'arrowleft') this.left = false;
      if (k === 'd' || k === 'arrowright') this.right = false;
      if (k === ' ' || k === 'f') this.shoot = false;
      if (k === 'w' || k === 'arrowup') this.aimUp = false;
      if (k === 's' || k === 'arrowdown') this.aimDown = false;
    });
    const toLocal = (e) => {
      const r = canvas.getBoundingClientRect();
      const t = e.touches ? e.touches[0] : e;
      // 逻辑坐标系（与画布内部分辨率无关）
      this.mouse.x = (t.clientX - r.left) * (LV.width / r.width);
      this.mouse.y = (t.clientY - r.top) * (LV.height / r.height);
      this.mouse.active = true; this.mouse.t = now();
    };
    canvas.addEventListener('mousemove', toLocal);
    canvas.addEventListener('mousedown', (e) => { toLocal(e); this.mouse.down = true; this.shoot = true; });
    window.addEventListener('mouseup', () => { this.mouse.down = false; this.shoot = false; });
    canvas.addEventListener('touchstart', (e) => { toLocal(e); this.mouse.down = true; }, { passive: true });
    canvas.addEventListener('touchmove', toLocal, { passive: true });
    canvas.addEventListener('touchend', () => { this.mouse.down = false; }, { passive: true });
  },

  // 综合移动/射击状态
  moveLeft() { return this.left || this.touchLeft; },
  moveRight() { return this.right || this.touchRight; },
  isShooting() { return this.shoot || this.touchShoot || this.mouse.down; },
  consumeReload() { const v = this.reloadEdge || this.touchReload; this.reloadEdge = false; this.touchReload = false; return v; },
  consumePause() { const v = this.pauseEdge; this.pauseEdge = false; return v; },
  // 瞄准点（画布逻辑坐标）；返回 null 表示使用键盘/默认方向（W/S 微调或水平）
  // 仅在"鼠标近期移动过 或 按住"时生效，避免键盘玩家无法手动调方向。
  aimPoint() {
    const recent = performance.now() - this.mouse.t < 2500;
    if (this.mouse.down || (this.mouse.active && recent)) return { x: this.mouse.x, y: this.mouse.y };
    return null;
  },
};
