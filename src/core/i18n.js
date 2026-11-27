// src/core/i18n.js — 多语言（默认英文，?lang= 或存档可覆盖；游戏内无切换按钮）
import { LOCALES, DEFAULT_LOCALE } from '../../config/locales.js';

export const I18n = {
  lang: DEFAULT_LOCALE,
  init() {
    const p = new URLSearchParams(location.search).get('lang');
    if (p && LOCALES[p]) { this.lang = p; return; }
    try {
      const s = localStorage.getItem('zb_lang');
      if (s && LOCALES[s]) this.lang = s;
    } catch (e) { /* ignore */ }
  },
  setLang(l) { if (LOCALES[l]) { this.lang = l; try { localStorage.setItem('zb_lang', l); } catch (e) {} } },
  t(key) {
    const d = LOCALES[this.lang] || LOCALES[DEFAULT_LOCALE];
    if (d && d[key] != null) return d[key];
    return LOCALES[DEFAULT_LOCALE][key] != null ? LOCALES[DEFAULT_LOCALE][key] : key;
  },
};
