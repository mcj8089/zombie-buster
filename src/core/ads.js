// src/core/ads.js — 广告 SDK 预留接入位（enabled=false 时自动降级，不阻断游戏）
import { ADS } from '../../config/ads.config.js';

export const Ads = {
  cfg: ADS,
  canShow(unit) { return !!(ADS.enabled && ADS.units[unit] && ADS.units[unit].enabled); },
  // 真实接入点：将 SDK.show(adUnitId) 替换为对应平台调用即可
  async show(unit) {
    if (!this.canShow(unit)) return false;
    const u = ADS.units[unit];
    // TODO: 接入真实广告 SDK：AdSDK.show(u.id, u.channel)
    console.log('[ADS] 预留展示位 ->', unit, u.id, u.channel);
    return false;
  },
};
