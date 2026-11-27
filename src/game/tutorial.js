// src/game/tutorial.js — 玩法引导：分步新手教学 + 实时提示状态（动画由 ui.js / game.js 渲染）
import { I18n } from '../core/i18n.js';
import { Storage } from '../core/storage.js';

export class Tutorial {
  constructor() {
    this.steps = [
      { title: 'tutMoveTitle', text: 'tutMove', demo: 'move' },
      { title: 'tutShootTitle', text: 'tutShoot', demo: 'shoot' },
      { title: 'tutReloadTitle', text: 'tutReload', demo: 'reload' },
      { title: 'tutPickTitle', text: 'tutPick', demo: 'pickup' },
    ];
    this.index = 0;
    this.active = false;
    this.done = Storage.get('tutorial_done', false);
  }
  shouldAutoStart() { return !this.done; }
  start() { this.active = true; this.index = 0; }
  replay() { this.active = true; this.index = 0; }
  next() {
    this.index++;
    if (this.index >= this.steps.length) this.finish();
  }
  skip() { this.finish(); }
  finish() {
    this.active = false;
    if (!this.done) { this.done = true; Storage.set('tutorial_done', true); }
  }
  current() {
    if (!this.active) return null;
    const s = this.steps[this.index];
    return { i: this.index + 1, total: this.steps.length, title: I18n.t(s.title), text: I18n.t(s.text), demo: s.demo };
  }
}
