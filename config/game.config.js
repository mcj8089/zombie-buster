// config/game.config.js
// 物理 / 相机 / 世界 / 主题 / 战斗 等可调参数集中管理，方便调手感。
export const GAME_CONFIG = {
  // 逻辑分辨率（实际渲染按屏幕等比缩放）
  view: { width: 1280, height: 720, groundY: 612, fps: 60 },

  // 玩家参数
  player: {
    x: 220,                 // 初始水平位置
    speed: 340,            // 移动速度（像素/秒）
    hp: 100,               // 生命值
    magSize: 25,           // 弹匣容量
    reloadMs: 1100,        // 换弹耗时
    fireRateMs: 105,       // 射击间隔
    bulletSpeed: 980,      // 子弹速度
    bulletDamage: 14,      // 子弹伤害
    invulnMs: 700,         // 受击后无敌时间
    scale: 1.0,            // 绘制缩放
  },

  // 相机/视差（本作为单屏战斗，做轻微视差）
  camera: { parallax: 0.06 },

  // 敌人原型（4 种小怪 + Boss 在 levels 中单独定义）
  enemies: {
    walker: {
      name: 'walker', sprite: 'zombie_walker', hp: 34, speed: 58,
      damage: 9, score: 100, scale: 0.62, attackRange: 46, attackCd: 900,
      dropAmmo: 0.16, dropHealth: 0.05,
    },
    runner: {
      name: 'runner', sprite: 'zombie_runner', hp: 22, speed: 132,
      damage: 7, score: 140, scale: 0.6, attackRange: 44, attackCd: 650,
      dropAmmo: 0.12, dropHealth: 0.04,
    },
    brute: {
      name: 'brute', sprite: 'zombie_brute', hp: 130, speed: 40,
      damage: 20, score: 320, scale: 0.92, attackRange: 60, attackCd: 1300,
      dropAmmo: 0.3, dropHealth: 0.18,
    },
    spitter: {
      name: 'spitter', sprite: 'zombie_spitter', hp: 46, speed: 50,
      damage: 11, score: 220, scale: 0.66, attackRange: 360, attackCd: 1700,
      ranged: true, dropAmmo: 0.2, dropHealth: 0.08,
    },
  },

  // 战斗通用
  combat: {
    pickupMagnetRange: 120,   // 拾取吸附范围
    pickupLifeMs: 9000,       // 补给存在时间
    comboWindowMs: 2500,      // 连击窗口
    comboStep: 0.15,          // 每层连击加成
    comboMax: 2.5,            // 连击上限倍率
  },

  // 主题/风格（UI 配色，与美术统一）
  theme: {
    primary: '#ff5a1f',      // 橙红主色
    accent: '#9be564',       // 毒绿强调
    panel: '#161a21',        // 面板底色
    panelEdge: '#ff7a33',    // 面板描边
    text: '#f4f1e8',
    danger: '#ff3b30',
  },
};
