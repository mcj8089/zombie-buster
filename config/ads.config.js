// config/ads.config.js
// 广告位预设：提前预留广告 SDK 配置位，支持后续快速接入广告账号。
// enabled=false 时全流程自动降级，不出现任何广告，也不阻断游戏。
export const ADS = {
  // 总开关（接入账号后改为 true 即可启用）
  enabled: false,
  // 默认渠道（如 admob / unity / pangle）
  defaultChannel: 'admob',
  // 广告位定义：id 占位，接入时替换为真实广告位 ID
  units: {
    banner: {
      id: 'CA-AD-BANNER-000000',     // 横幅广告位 ID
      channel: 'admob',
      enabled: false,
      showEveryWaves: 3,             // 每通关 N 波展示一次
    },
    interstitial: {
      id: 'CA-AD-INTER-000000',      // 插屏广告位 ID
      channel: 'admob',
      enabled: false,
      freq: 2,                       // 每 N 局/每 N 关展示一次
    },
    rewarded: {
      id: 'CA-AD-REWARD-000000',     // 激励视频广告位 ID（复活/加血）
      channel: 'admob',
      enabled: false,
    },
  },
  // 展示频率控制（秒）：同一类型最短间隔，避免频繁打扰
  minIntervalSec: 30,
  // 接入说明：将 enabled 置 true 并填写真实 id，SDK 会在合适时机调用 show()
  note: '接入真实广告 SDK 时，将对应 unit.enabled 置 true 并替换 id 即可。',
};
