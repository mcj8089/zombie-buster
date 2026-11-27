// src/core/audio.js — 原创音频管理（WebAudio 解码 + 缺失时程序化合成兜底）
export class AudioManager {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.buffers = {};
    this.muted = false;
    this.bgmSource = null;
    this.bgmName = null;
    this.ready = false;
  }
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return true;
  }
  async loadAll(list) {
    if (!this.ensure()) return;
    await Promise.all(list.map(([n, u]) => this.load(n, u)));
    this.ready = true;
  }
  async load(name, url) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error('http ' + r.status);
      const arr = await r.arrayBuffer();
      const buf = await this.ctx.decodeAudioData(arr);
      this.buffers[name] = buf;
    } catch (e) {
      this.buffers[name] = null; // 走合成兜底
    }
  }
  play(name, { volume = 1, rate = 1, loop = false } = {}) {
    if (this.muted) return;
    if (!this.ensure()) return;
    const b = this.buffers[name];
    if (b) {
      const s = this.ctx.createBufferSource();
      s.buffer = b; s.playbackRate.value = rate;
      const g = this.ctx.createGain(); g.gain.value = volume;
      s.connect(g); g.connect(this.master); s.start();
      return;
    }
    this.synth(name, volume); // 兜底合成
  }
  playBgm(name) {
    if (this.muted) return;
    if (this.bgmName === name && this.bgmSource) return;
    this.stopBgm();
    if (!this.ensure()) return;
    const b = this.buffers[name];
    if (!b) return;
    const s = this.ctx.createBufferSource();
    s.buffer = b; s.loop = true;
    const g = this.ctx.createGain(); g.gain.value = 0.4;
    s.connect(g); g.connect(this.master); s.start();
    this.bgmSource = s; this.bgmName = name;
  }
  stopBgm() {
    if (this.bgmSource) { try { this.bgmSource.stop(); } catch (e) {} this.bgmSource = null; this.bgmName = null; }
  }
  setMuted(m) { this.muted = m; if (m) this.stopBgm(); }
  // —— 程序化合成兜底（保证无音频文件时仍有反馈）——
  synth(name, vol = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.connect(g); g.connect(this.master);
    let f = 440, dur = 0.12, type = 'square';
    if (name === 'sfx_shoot') { f = 720; dur = 0.08; type = 'square'; }
    else if (name === 'sfx_hit') { f = 180; dur = 0.1; type = 'sawtooth'; }
    else if (name === 'sfx_explosion') { f = 90; dur = 0.35; type = 'sawtooth'; }
    else if (name === 'sfx_reload') { f = 300; dur = 0.18; type = 'triangle'; }
    else if (name === 'sfx_ui') { f = 880; dur = 0.06; type = 'sine'; }
    else if (name === 'sfx_hurt') { f = 140; dur = 0.18; type = 'sawtooth'; }
    else if (name === 'sfx_pickup') { f = 1040; dur = 0.12; type = 'sine'; }
    else if (name === 'sfx_boss') { f = 70; dur = 0.5; type = 'sawtooth'; }
    else if (name === 'sfx_victory') { f = 660; dur = 0.4; type = 'triangle'; }
    else if (name === 'sfx_gameover') { f = 120; dur = 0.5; type = 'sawtooth'; }
    o.type = type; o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(40, f * 0.5), t + dur);
    g.gain.setValueAtTime(vol * 0.5, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.start(t); o.stop(t + dur + 0.02);
  }
}

export const Audio = new AudioManager();
