// src/core/storage.js — 本地存档（localStorage 封装，带异常兜底）
export const Storage = {
  get(k, d) {
    try { const v = localStorage.getItem('zb_' + k); return v == null ? d : JSON.parse(v); }
    catch (e) { return d; }
  },
  set(k, v) {
    try { localStorage.setItem('zb_' + k, JSON.stringify(v)); } catch (e) { /* ignore */ }
  },
};
