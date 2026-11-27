// src/core/domainlock.js — 域名授权：仅 localhost / pipygames.com 可运行，否则 3 秒跳转
import { DOMAINS } from '../../config/domains.config.js';

export function checkDomainLock() {
  const host = (location.hostname || '').toLowerCase();
  const ok = DOMAINS.allowed.some((d) => host === d || host.endsWith('.' + d));
  if (!ok) {
    // 加载完成后再等待指定时长跳转，给玩家看到页面
    setTimeout(() => { location.href = DOMAINS.redirectTo; }, DOMAINS.waitMs);
    return false;
  }
  return true;
}
