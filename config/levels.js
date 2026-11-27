// config/levels.js
// 4 个关卡，每关有独立的场景机制、怪物组合与压迫感来源（不再只是换背景）。
//
// 关卡字段说明：
//   nameKey/descKey/hintKey : 多语言文案键（config/locales.js）
//   spawnSides              : ['right'] 只从右侧来；['right','left'] 两侧管道夹击
//   enemyBuff               : 本关小怪数值倍率（hp 血量 / speed 速度）
//   eliteChance             : 该关普通波次中额外出现精英怪的概率（0~1）
//   hazard                  : 场景机关。pool=地面毒液池，steam=蒸汽喷口；null=无
//   fog                     : 视野压迫强度 0~1（越大越看不清远处）
//   waves[].entries[]       : type 对应 game.config.enemies 的键，count 数量，
//                             interval 间隔(ms)，delay 起始延迟(ms)，elite 是否精英
export const LEVELS = [
  {
    id: 1,
    nameKey: 'stage1Name',
    descKey: 'stage1Desc',
    hintKey: 'stage1Hint',
    bg: 'bg_stage1',
    bgm: 'bgm_stage1',
    spawnSides: ['right'],
    enemyBuff: { hp: 1.0, speed: 1.0 },
    eliteChance: 0,
    hazard: null,
    fog: 0,
    waves: [
      // 第 1 关：教学，只有慢速步行尸，节奏舒缓
      { entries: [{ type: 'walker', count: 6, interval: 950 }] },
      { entries: [{ type: 'walker', count: 8, interval: 820 }, { type: 'runner', count: 2, interval: 1600, delay: 2500 }] },
      { entries: [{ type: 'walker', count: 10, interval: 700 }, { type: 'runner', count: 4, interval: 1200, delay: 1500 }] },
    ],
  },
  {
    id: 2,
    nameKey: 'stage2Name',
    descKey: 'stage2Desc',
    hintKey: 'stage2Hint',
    bg: 'bg_stage2',
    bgm: 'bgm_stage2',
    spawnSides: ['right'],
    enemyBuff: { hp: 1.0, speed: 1.08 },
    eliteChance: 0.06,
    hazard: null,
    fog: 0.62,            // 林雾压暗远景：看不清树线后面来了什么
    waves: [
      // 第 2 关：速度压迫 —— 跑尸成群冲刺，第 2 波开始出现远程喷酸者
      { entries: [{ type: 'runner', count: 6, interval: 700 }, { type: 'walker', count: 6, interval: 900, delay: 600 }] },
      { entries: [{ type: 'runner', count: 10, interval: 550 }, { type: 'spitter', count: 2, interval: 2200, delay: 1500 }] },
      { entries: [{ type: 'runner', count: 8, interval: 500 }, { type: 'spitter', count: 3, interval: 1800, delay: 900 }, { type: 'walker', count: 10, interval: 650, delay: 2600 }] },
    ],
  },
  {
    id: 3,
    nameKey: 'stage3Name',
    descKey: 'stage3Desc',
    hintKey: 'stage3Hint',
    bg: 'bg_stage3',
    bgm: 'bgm_stage3',
    spawnSides: ['right', 'left'],   // 主管道两侧同时涌出，无法只守一边
    enemyBuff: { hp: 1.12, speed: 1.0 },
    eliteChance: 0.12,
    hazard: { type: 'pool', count: 3, damage: 7, tick: 0.85 },
    fog: 0.18,
    waves: [
      { entries: [{ type: 'walker', count: 8, interval: 700 }, { type: 'spitter', count: 2, interval: 2000, delay: 1800 }] },
      { entries: [{ type: 'brute', count: 2, interval: 2600 }, { type: 'runner', count: 8, interval: 600, delay: 600 }] },
      { entries: [{ type: 'walker', count: 12, interval: 550 }, { type: 'spitter', count: 3, interval: 1400, delay: 1200 }, { type: 'brute', count: 2, interval: 3000, delay: 3000 }] },
    ],
  },
  {
    id: 4,
    nameKey: 'stage4Name',
    descKey: 'stage4Desc',
    hintKey: 'stage4Hint',
    bg: 'bg_stage4',
    bgm: 'bgm_stage4',
    spawnSides: ['right', 'left'],
    enemyBuff: { hp: 1.25, speed: 1.1 },
    eliteChance: 0.18,
    hazard: { type: 'steam', count: 3, interval: 4.2, damage: 16 },
    fog: 0.1,
    boss: true,
    waves: [
      { entries: [{ type: 'runner', count: 10, interval: 520 }, { type: 'brute', count: 2, interval: 2200, delay: 1000, elite: true }] },
      { entries: [{ type: 'spitter', count: 4, interval: 1100 }, { type: 'walker', count: 12, interval: 500, delay: 600 }, { type: 'brute', count: 3, interval: 2400, delay: 2000 }] },
      { boss: true },   // BOSS 波：由 boss 状态决定胜负
    ],
  },
];

// BOSS 数值定义：三阶段（血量 100%~66%~33% 逐渐狂暴）
export const BOSS = {
  name: 'boss',
  sprite: 'zombie_boss',
  hp: 2600,
  speed: 46,
  scale: 1.05,
  contactDamage: 26,
  score: 5000,
  // 技能
  slamDamage: 34,        // 砸地冲击波
  sprayCount: 7,         // 酸液喷射数量
  sprayDamage: 14,
  summonCount: 3,        // 召唤小怪数量
  attackCd: 3200,        // 技能间隔（第一阶段）
  // 阶段阈值与狂暴倍率
  phases: [
    { at: 0.66, attackCd: 2600, speed: 1.15, summon: 3 },
    { at: 0.33, attackCd: 2000, speed: 1.3, summon: 4 },
  ],
};
